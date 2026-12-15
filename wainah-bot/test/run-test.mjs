// Local end-to-end test: fake D1 on node:sqlite, fake Telegram API.
// Run: node test/run-test.mjs
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { handleUpdate, runScheduled, dailyJobs } from '../src/worker.js';

const sqlite = new DatabaseSync(':memory:');
sqlite.exec(readFileSync(new URL('../schema.sql', import.meta.url), 'utf8'));
const DB = {
  prepare(sql) {
    let args = [];
    const st = {
      bind(...a) { args = a; return st; },
      async first() { return sqlite.prepare(sql).get(...args) ?? null; },
      async all() { return { results: sqlite.prepare(sql).all(...args) }; },
      async run() { const r = sqlite.prepare(sql).run(...args); return { meta: { last_row_id: Number(r.lastInsertRowid), changes: r.changes } }; },
    };
    return st;
  },
};

const calls = [];
globalThis.fetch = async (url, opts = {}) => {
  // file download: the "image bytes" are just the file_id, so the fake AI knows which photo it sees
  if (url.includes('/file/bot')) { const id = url.split('/').pop().replace(/\.jpg$/, ''); return { arrayBuffer: async () => new TextEncoder().encode(id).buffer }; }
  const method = url.split('/').pop();
  const body = opts.body instanceof FormData ? { form: true } : JSON.parse(opts.body);
  calls.push({ method, ...body });
  const result = method === 'getWebhookInfo' ? { url: '' } : method === 'getFile' ? { file_path: `photos/${body.file_id}.jpg` } : { message_id: calls.length };
  return { json: async () => ({ ok: true, result }) };
};
// Fake Workers AI: verdict per photo id. Unknown ids look like a clean phone part.
const verdicts = {};
const AI = { async run(model, input) {
  const c = input.messages[0].content;
  if (typeof c === 'string') { // text moderation
    if (c.includes('AIDOWN')) throw new Error('AI down');
    return { response: JSON.stringify({ inappropriate: /شتيمة/.test(c), is_item_request: !/مين الادارة|كيف حالك/.test(c) }) };
  }
  const url = input.messages[0].content[1].image_url.url;
  const id = Buffer.from(url.split(',')[1], 'base64').toString();
  if (verdicts[id] === 'down') throw new Error('AI down');
  if (typeof verdicts[id] === 'function') return { response: JSON.stringify(verdicts[id](model)) };
  return { response: '```json\n' + JSON.stringify(verdicts[id] || { inappropriate: false, phone_related: true }) + '\n```' };
} };
const env = { DB, AI, BOT_TOKEN: 'x', ADMIN_ID: '1', WEBHOOK_SECRET: 's', PUBLIC_URL: 'https://w.example' };
const goodSign = (text) => ({ inappropriate: false, is_shop_sign: true, phone_or_electronics_shop: true, sign_text: text, name_matches: true });
const photo = (id) => ({ photo: [{ file_id: id + '_s', width: 90, height: 90 }, { file_id: id, file_unique_id: 'u_' + id, width: 800, height: 600 }] });
const to = (id) => calls.filter((c) => String(c.chat_id) === String(id));
const last = (id) => to(id).at(-1);
const msg = (id, extra) => handleUpdate(env, { message: { chat: { id, type: 'private' }, from: { id, first_name: 'U' + id, username: 'u' + id }, ...extra } });
const cb = (id, data) => handleUpdate(env, { callback_query: { id: 'q', from: { id }, data, message: { chat: { id }, message_id: 9 } } });

// two shops sign up automatically: name -> own Saudi phone -> live location inside the zone
const live = (lat, lon) => ({ location: { latitude: lat, longitude: lon, live_period: 900 } });
const contact = (id, phone, owner = id) => ({ contact: { phone_number: phone, user_id: owner } });
for (const [id, name, phone] of [[101, 'محل أ', '+966501111111'], [102, 'محل ب', '966502222222']]) {
  await msg(id, { text: '/shop' });
  await msg(id, { text: name });
  assert.ok(last(id).reply_markup.keyboard[0][0].request_contact);
  await msg(id, contact(id, phone));
  assert.match(last(id).text, /لوحة المحل/);
  verdicts['sign' + id] = goodSign(name);
  await msg(id, photo('sign' + id));
  assert.match(last(id).text, /الموقع المباشر/);
  await msg(id, live(26.43, 50.1));
  assert.match(last(id).text, /تم تفعيل محلك/);
}
assert.match(last(1).text, /تفعّل تلقائيًا/);
assert.match(last(1).text, /\/block 102/);
assert.ok(!to(1).some((c) => c.reply_markup?.inline_keyboard?.length), 'admin gets a report only, no buttons');
assert.equal(sqlite.prepare("SELECT phone FROM shops WHERE chat_id=101").get().phone, '966501111111');

// rejections
const status = (id) => sqlite.prepare('SELECT status FROM shops WHERE chat_id=?').get(id)?.status;
// someone else's contact
await msg(201, { text: '/shop' }); await msg(201, { text: 'س' }); await msg(201, contact(201, '+966503333333', 999));
assert.match(last(201).text, /رقمك أنت/); assert.equal(status(201), undefined);
assert.match(last(1).text, /رفض تلقائي.*رقم شخص ثاني/);
// non-Saudi number
await msg(202, { text: '/shop' }); await msg(202, { text: 'س' }); await msg(202, contact(202, '+971501234567'));
assert.match(last(202).text, /السعودية/); assert.equal(status(202), undefined);
// typed number instead of the button: asked again, not accepted
await msg(203, { text: '/shop' }); await msg(203, { text: 'س' }); await msg(203, { text: '0501234567' });
assert.match(last(203).text, /اضغط زر/);
// phone already used by another shop
await msg(203, contact(203, '+966501111111'));
assert.match(last(203).text, /مسجّل لمحل ثاني/); assert.equal(status(203), undefined);
// static location, link, forwarded location: asked again; then outside the zone: rejected
await msg(204, { text: '/shop' }); await msg(204, { text: 'س' }); await msg(204, contact(204, '+966504444444'));
verdicts.sign204 = goodSign('س'); await msg(204, photo('sign204'));
await msg(204, { location: { latitude: 26.43, longitude: 50.1 } });
assert.match(last(204).text, /موقع ثابت/);
await msg(204, { text: 'https://maps.google.com/?q=26.43,50.1' });
assert.match(last(204).text, /الموقع المباشر/);
await msg(204, { ...live(26.43, 50.1), forward_origin: { type: 'user' } });
assert.match(last(204).text, /لا تحوّل/);
assert.equal(status(204), undefined);
await msg(204, live(24.71, 46.67)); // Riyadh
assert.match(last(204).text, /برا منطقة/); assert.equal(status(204), undefined);
assert.match(last(1).text, /برا المنطقة/);
// too many failed attempts in a day
for (let i = 0; i < 5; i++) { await msg(205, { text: '/shop' }); await msg(205, { text: 'س' }); await msg(205, contact(205, '+1555')); }
await msg(205, { text: '/shop' });
assert.match(last(205).text, /حاولت كثير/);

// admin zone: send a location to move the center, then shrink the radius
await msg(1, { text: '/zone' });
assert.match(last(1).text, /المنطقة الحالية/);
await msg(1, { location: { latitude: 26.44, longitude: 50.11 } });
assert.match(last(1).text, /مركز المنطقة صار/);
await msg(1, { text: '/zone 500' });
verdicts.sign206 = goodSign('ص');
await msg(206, { text: '/shop' }); await msg(206, { text: 'ص' }); await msg(206, contact(206, '+966506666666')); await msg(206, photo('sign206'));
await msg(206, live(26.45, 50.12)); // ~1.5 km away
assert.match(last(206).text, /برا منطقة/);
await msg(206, { text: '/shop' }); await msg(206, { text: 'ص' }); await msg(206, contact(206, '+966506666666')); await msg(206, photo('sign206'));
await msg(206, live(26.4401, 50.1101));
assert.equal(status(206), 'active');
// admin manual block / unblock
await msg(1, { text: '/block 206' });
assert.equal(status(206), 'blocked');
await msg(206, { text: '/shop' });
assert.match(last(206).text, /ما نقدر نسجّل/);
await msg(206, { text: 'شاحن' });
assert.match(last(206).text, /موقوف/);
await msg(1, { text: '/unblock 206' });
assert.equal(status(206), 'active');
await msg(1, { text: '/block 206' });
await msg(1, { text: '/zone 20000' });

// sign photo checks
const signFlow = async (id, name, phone, v) => { verdicts['sign' + id] = v; await msg(id, { text: '/shop' }); await msg(id, { text: name }); await msg(id, contact(id, phone)); await msg(id, photo('sign' + id)); };
await signFlow(301, 'محل ج', '+966507000001', { ...goodSign('Bakery'), phone_or_electronics_shop: false });
assert.match(last(301).text, /مو محل جوالات|ما تبين/); assert.equal(status(301), undefined);
await signFlow(302, 'محل د', '+966507000002', { ...goodSign('X'), is_shop_sign: false });
assert.match(last(302).text, /ما بانت لوحة/);
await signFlow(303, 'محل هـ', '+966507000003', { ...goodSign('عالم آخر'), name_matches: false });
assert.match(last(303).text, /ما يطابق اللوحة/);
await signFlow(304, 'محل و', '+966507000004', 'down');
assert.match(last(304).text, /ما قدرنا نفحص/);
await msg(304, { text: 'كذا' });
assert.match(last(304).text, /أرسل صورة لوحة/);

// impersonation: someone registers "محل ب" again -> dispute, owner decides with 2 buttons
await signFlow(305, 'محلّ  ب', '+966507000005', goodSign('محل ب'));
await msg(305, live(26.43, 50.1));
assert.equal(status(305), undefined, 'duplicate is not auto-accepted');
assert.match(last(305).text, /مسجّل عندنا من حساب ثاني/);
assert.match(last(1).text, /اعتراض/);
assert.deepEqual(last(1).reply_markup.inline_keyboard[0].map((b) => b.callback_data), ['dk:305', 'dt:305']);
await msg(305, { text: '/shop' });
assert.match(last(305).text, /قيد المراجعة/);
await cb(1, 'dk:305');
assert.equal(status(305), undefined); assert.equal(status(102), 'active');
assert.match(last(305).text, /يبقى مع المسجّل الحالي/);
// /claim by the real owner -> transfer
await msg(306, { text: '/claim' }); await msg(306, { text: 'محل ب' }); await msg(306, contact(306, '+966507000006'));
verdicts.sign306 = goodSign('محل ب'); await msg(306, photo('sign306')); await msg(306, live(26.43, 50.1));
await cb(1, 'dt:306');
assert.equal(status(306), 'active'); assert.equal(status(102), 'blocked');
assert.match(last(102).text, /تم إيقاف تسجيل/);
await msg(1, { text: '/unblock 102' });
assert.equal(status(102), 'active');
await msg(1, { text: '/block 306' }); // keep the rest of the scenario at 2 shops

// support: stays open, admin answers by replying to the message
const reqCount = () => sqlite.prepare('SELECT COUNT(*) c FROM requests').get().c;
const rc0 = reqCount();
await msg(400, { text: '/support' });
await msg(400, { text: 'محلي انسرق اسمه' });
assert.match(last(1).text, /رسالة دعم/); assert.match(last(1).text, /اضغط «رد»/);
assert.match(last(400).text, /\/cancel/);
await msg(400, { text: 'مين الادارة' }); // follow-up is still support, not a request
assert.match(last(1).text, /مين الادارة/); assert.equal(last(400).text, 'وصلت ✅'); assert.equal(reqCount(), rc0);
const supId = calls.findLastIndex((c) => String(c.chat_id) === '1' && /^📨/.test(c.text || '')) + 1;
await msg(1, { text: 'بنشوفها', reply_to_message: { message_id: supId, text: 'x' } });
assert.match(last(400).text, /رد من الإدارة:\nبنشوفها/); assert.match(last(1).text, /وصل الرد/);
await msg(1, { text: '/reply' }); assert.match(last(1).text, /اكتب ردك على .*400/);
await msg(1, { text: 'تم الحل' }); assert.match(last(400).text, /تم الحل/);
await msg(1, { text: '/reply خلاص' }); assert.match(last(400).text, /خلاص/);
await msg(1, { text: '/reply 400 بنشوفها' }); assert.match(last(400).text, /بنشوفها/);
await msg(400, { text: '/cancel' });
await msg(400, { text: 'شكرا', reply_to_message: { message_id: 9, text: '📩 رد من الإدارة:\nتم الحل' } }); // replying to admin reopens support
assert.match(last(1).text, /رسالة دعم[\s\S]*شكرا/); assert.equal(reqCount(), rc0);
await msg(400, { text: '/cancel' });
for (let i = 0; i < 8; i++) await msg(400, { text: '/support مرة ' + i });
assert.match(last(400).text, /رسائل كثيرة/);
// greetings and non-item text don't reach the shops
await msg(401, { text: 'هاي' }); assert.match(last(401).text, /اكتب اسمها/);
await msg(401, { text: 'مين الادارة؟' }); assert.match(last(401).text, /\/support/);
assert.equal(reqCount(), rc0);
await msg(1, { text: '/log' });
assert.match(last(1).text, /dispute_transfer/);

// /help clears a half-finished signup
await msg(207, { text: '/shop' }); await msg(207, { text: '/help' });
assert.equal(sqlite.prepare('SELECT COUNT(*) c FROM state WHERE chat_id=207').get().c, 0);

// customer asks with text
await msg(500, { text: 'شاحن هواوي باند 11 برو' });
assert.match(last(500).text, /وصل لـ 2 محل/);
assert.match(last(101).text, /طلب #1/);
// shop A: no; shop B: yes + price
await cb(101, 'n:1');
await cb(102, 'y:1');
assert.match(last(102).text, /كم سعرها/);
await msg(102, { text: 'ببلاش' });
assert.match(last(102).text, /برقم واضح/);
await msg(102, { text: '999999 ريال' });
assert.match(last(102).text, /برقم واضح/);
await msg(102, { text: '35 ريال' });
const toCustomer = to(500).filter((c) => c.method === 'sendMessage').at(-1);
assert.match(toCustomer.text, /لقيناها/);
assert.match(toCustomer.text, /محل ب/);
assert.match(toCustomer.text, /35 ريال/);
assert.ok(to(500).some((c) => c.method === 'sendLocation'));
// double answer blocked
await cb(102, 'y:1'); await msg(102, { text: '30' });
assert.match(last(102).text, /قبل/);

// shop A asks network on behalf of a walk-in customer, with photo
await msg(101, { photo: [{ file_id: 'small' }, { file_id: 'big' }], caption: 'كفر S24' });
const photoToB = to(102).find((c) => c.method === 'sendPhoto');
assert.equal(photoToB.photo, 'big');
assert.match(photoToB.caption, /محل زميل/);
assert.ok(!to(101).some((c) => c.method === 'sendPhoto'), 'requester shop should not get its own request');

// photo moderation (customer 600)
const shopPhotos = () => calls.filter((c) => c.method === 'sendPhoto' && String(c.chat_id) !== '1').length;
let before = shopPhotos();
verdicts.selfie = { inappropriate: false, phone_related: false };
await msg(600, photo('selfie'));
assert.match(last(600).text, /ما يبان فيها قطعة/);
verdicts.bad1 = { inappropriate: true, phone_related: false };
await msg(600, photo('bad1'));
assert.match(last(600).text, /إنذار 1/);
assert.match(last(1).text, /غير لائق/);
verdicts.down1 = 'down';
await msg(600, photo('down1'));
assert.match(last(600).text, /ما قدرنا نفحص/);
verdicts.bad2 = { inappropriate: true, phone_related: true };
await msg(600, photo('bad2'));
assert.match(last(600).text, /إيقاف حسابك/);
assert.equal(status(600), 'blocked');
assert.equal(shopPhotos(), before, 'no bad photo reached a shop');
await msg(600, { text: 'شاحن' });
assert.match(last(600).text, /موقوف/);
// hide button: only deletes the message for that shop
const hidden = to(102).find((c) => c.method === 'sendPhoto');
assert.equal(hidden.reply_markup.inline_keyboard[1][0].callback_data, 'h:2');
await cb(102, 'h:2');
assert.ok(calls.some((c) => c.method === 'deleteMessage' && c.chat_id === 102));
assert.equal(status(101), 'active', 'hiding never blocks anyone');
// rate limit: cooldown
await msg(700, { text: 'كفر ايفون' }); await msg(700, { text: 'كفر سامسونج' });
assert.match(last(700).text, /انتظر شوي/);

// follow-ups: make requests old, run cron
sqlite.exec('UPDATE requests SET created_at = created_at - 10000');
await runScheduled(env);
assert.match(last(500).text, /لقيت القطعة/);
assert.match(to(101).filter((c) => c.method === 'sendMessage').at(-1).text, /ما رد أي محل/);
await cb(500, 'f1:1');
assert.equal(sqlite.prepare('SELECT outcome FROM requests WHERE id=1').get().outcome, 'bought');
assert.ok(calls.some((c) => c.method === 'setWebhook' && c.url === 'https://w.example/webhook'));
assert.equal(calls.filter((c) => c.method === 'setMyName' && c.name === 'وين احصل للجوالات').length, 1);

// admin
await msg(1, { text: '/stats' });
assert.match(last(1).text, /الطلبات: 3/);
assert.match(last(1).text, /لقيناها: 1 \(33%\)/);
await msg(1, { text: '/shops' });
assert.match(last(1).text, /محل ب — 1 رد — 102 — \+966502222222/);
await msg(1, { text: '/export' });
assert.ok(calls.at(-1).form);
// request closed -> shop late answer
await cb(101, 'y:1');
assert.equal(calls.filter((c) => c.method === 'answerCallbackQuery').at(-1).text, 'الطلب انتهى');

// ---------- text moderation
const adminAlerts = () => to(1).filter((c) => /تنبيه/.test(c.text || '')).length;
await msg(800, { text: 'شاحن كلمني 0501234567' });
assert.match(last(800).text, /بدون أرقام/);
await msg(800, { text: 'كفر t.me/spam' });
assert.match(last(800).text, /بدون أرقام/);
await msg(800, { text: 'شتيمة' });
assert.match(last(800).text, /إنذار 1/);
const alertsBefore = adminAlerts();
await msg(800, { text: 'AIDOWN كفر' });
assert.match(last(800).text, /استلمنا طلبك/, 'text check down -> request still goes');
await msg(801, { text: 'AIDOWN شاحن' });
assert.equal(adminAlerts(), alertsBefore + 1, 'one alert per 30 min, not per message');
const reqId = sqlite.prepare('SELECT MAX(id) m FROM requests').get().m;
// price text: no contacts, no offensive words
await cb(101, `y:${reqId}`);
await msg(101, { text: '35 كلمني 0501234567' });
assert.match(last(101).text, /بدون أرقام جوال/);
await msg(101, { text: '35 ريال - أصلي' });
assert.match(last(101).text, /وصل ردّك/);

// ---------- /close and /open
await msg(102, { text: '/close' });
await cb(102, 'cl:60');
assert.match(last(102).text, /وقفنا الطلبات/);
await msg(900, { text: 'سماعة ابل' });
assert.match(last(900).text, /وصل لـ 1 محل/);
await msg(102, { text: '/open' });
await msg(901, { text: 'ساعة هواوي' });
assert.match(last(901).text, /وصل لـ 2 محل/);

// ---------- «عندي» that wasn't true: admin-only point
const r901 = sqlite.prepare('SELECT MAX(id) m FROM requests').get().m;
await cb(101, `y:${r901}`); await msg(101, { text: '20' });
sqlite.exec(`UPDATE requests SET created_at = created_at - 10000 WHERE id = ${r901}`);
await runScheduled(env);
await cb(901, `f0:${r901}`); await cb(901, `f0:${r901}`);
assert.equal(sqlite.prepare('SELECT misses FROM shops WHERE chat_id=101').get().misses, 1, 'double press counts once');
assert.equal(status(101), 'active', 'never blocks');
await msg(1, { text: '/stats' });
assert.match(last(1).text, /محل أ: 1 من/);
assert.ok(!to(101).some((c) => /ما صدقت|ما لقاها/.test(c.text || '')), 'shop is not told');

// ---------- daily jobs: sleepy shop, re-verification, morning summary
sqlite.exec(`UPDATE shops SET created_at = created_at - 30*86400 WHERE chat_id IN (101,102)`);
sqlite.exec(`UPDATE offers SET created_at = created_at - 20*86400 WHERE shop_id = 102`);
sqlite.exec(`UPDATE shops SET verified_at = verified_at - 100*86400 WHERE chat_id = 101`);
await dailyJobs(env, true);
const sh = (id) => sqlite.prepare('SELECT * FROM shops WHERE chat_id=?').get(id);
assert.equal(sh(102).asleep, 1);
assert.equal(sh(101).asleep, 0);
assert.match(last(102).text, /ما رديت/);
assert.ok(sh(101).reverify_due > 0);
assert.match(to(101).filter((c) => c.method === 'sendMessage').at(-1).text, /تجديد التحقق/);
assert.match(last(1).text, /ملخص أمس/);
await msg(902, { text: 'قلم ايباد' });
assert.match(last(902).text, /وصل لـ 1 محل/, 'sleepy shop gets nothing');
await cb(102, 'wk:0');
assert.equal(sh(102).asleep, 0);
sqlite.exec(`UPDATE shops SET reverify_due = 1 WHERE chat_id = 101`);
await dailyJobs(env, true);
assert.equal(sh(101).asleep, 2);
await msg(101, { location: { latitude: 26.43, longitude: 50.1 } });
assert.match(last(101).text, /موقع ثابت|المباشر/);
await msg(101, live(26.44, 50.1)); // ~1.1 km away from the shop
assert.match(last(101).text, /ما تطابق/);
await msg(101, live(26.4301, 50.1001));
assert.match(last(101).text, /تم تجديد التحقق/);
assert.equal(sh(101).asleep, 0); assert.equal(sh(101).reverify_due, null);

// ---------- /rename with a new sign
await msg(101, { text: '/rename' }); await msg(101, { text: 'محل ب' });
verdicts.ren1 = goodSign('محل ب'); await msg(101, photo('ren1'));
assert.match(last(101).text, /مسجّل لمحل ثاني/);
await msg(101, { text: '/rename' }); await msg(101, { text: 'عالم الجوال' });
verdicts.ren2 = { ...goodSign('Mobile World') }; await msg(101, photo('ren2'));
assert.equal(sh(101).name, 'عالم الجوال');
assert.match(last(1).text, /غيّر اسمه/);
await msg(500, { text: '/rename' });
assert.match(last(500).text, /للمحلات المسجّلة/);
await msg(1, { text: '/support' });
assert.match(last(1).text, /أنت المدير/);
// delete my account
await msg(902, { text: 'شاحن سامسونج' });
assert.ok(sqlite.prepare('SELECT COUNT(*) c FROM requests WHERE customer_id=902').get().c > 0);
await msg(902, { text: '/delete' }); assert.match(last(902).text, /متأكد/);
await cb(902, 'del:1');
assert.equal(sqlite.prepare('SELECT COUNT(*) c FROM requests WHERE customer_id=902').get().c, 0);
assert.match(last(1).text, /حذف حسابه/);
await msg(102, { text: '/delete' }); await cb(102, 'del:0'); assert.ok(sh(102));
const blockedId = 306; await cb(blockedId, 'del:1'); assert.equal(status(blockedId), 'blocked'); assert.equal(sh(blockedId).phone, null);
await cb(101, 'del:1'); assert.equal(sh(101), undefined);
// shops from before verification: stop receiving and get told once
sqlite.prepare("INSERT INTO shops (chat_id, name, status, created_at) VALUES (950, 'قديم', 'active', 1)").run();
sqlite.exec("DELETE FROM meta WHERE key='legacy_notice_v1'"); await runScheduled(env); await runScheduled(env);
assert.equal(to(950).filter((c) => /تحديث مهم/.test(c.text || '')).length, 1);
await msg(903, { text: 'كفر ايفون 15' });
assert.equal(to(950).filter((c) => /طلب #/.test(c.text || c.caption || '')).length, 0);
await msg(950, { text: '/shop' }); assert.match(last(950).text, /وش اسم المحل/);
// one model flagging an ordinary photo is not enough for a strike
verdicts.fp = (m) => ({ inappropriate: /mistral/.test(m), phone_related: false });
sqlite.exec("DELETE FROM meta WHERE key LIKE 'last_req:%'");
await msg(905, photo('fp'));
assert.equal(sqlite.prepare("SELECT COUNT(*) c FROM meta WHERE key='strike:905'").get().c, 0);
assert.match(last(905).text, /ما قدرنا نتأكد/);
// the admin can test limits without getting strikes
await msg(1, { text: 'شتيمة' }); await msg(1, { text: 'شتيمة' });
assert.match(last(1).text, /أنت المدير/);
assert.equal(sqlite.prepare("SELECT COUNT(*) c FROM meta WHERE key='strike:1'").get().c, 0);
assert.notEqual(status(1), 'blocked');
console.log('OPS TESTS PASSED');

console.log('ALL TESTS PASSED,', calls.length, 'telegram calls');

// defaults: only BOT_TOKEN + DB given
const { withDefaults } = await import('../src/worker.js');
const d = await withDefaults({ DB, BOT_TOKEN: 'abc' }, 'https://wainah-bot.x.workers.dev');
assert.equal(d.ADMIN_ID, '810323055');
assert.equal(d.PUBLIC_URL, 'https://wainah-bot.x.workers.dev');
assert.match(d.WEBHOOK_SECRET, /^[0-9a-f]{40}$/);
// full fetch path through default export
const worker = (await import('../src/worker.js')).default;
const waits = [];
const ctx = { waitUntil: (p) => waits.push(p) };
let r = await worker.fetch(new Request('https://wainah-bot.x.workers.dev/setup'), { DB, BOT_TOKEN: 'abc' }, ctx);
assert.match(await r.text(), /شغّال/);
r = await worker.fetch(new Request('https://wainah-bot.x.workers.dev/webhook', { method: 'POST', body: '{}' }), { DB, BOT_TOKEN: 'abc' }, ctx);
assert.equal(r.status, 403);
r = await worker.fetch(new Request('https://wainah-bot.x.workers.dev/webhook', { method: 'POST', body: JSON.stringify({ message: { chat: { id: 777, type: 'private' }, from: { id: 777 }, text: '/start' } }), headers: { 'X-Telegram-Bot-Api-Secret-Token': d.WEBHOOK_SECRET } }), { DB, BOT_TOKEN: 'abc' }, ctx);
assert.equal(r.status, 200);
await Promise.all(waits);
assert.match(last(777).text, /وين احصل للجوالات/);
console.log('DEFAULTS TESTS PASSED');
