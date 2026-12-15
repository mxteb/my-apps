// Local end-to-end test: fake D1 on node:sqlite, fake Telegram API.
// Run: node test/run-test.mjs
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { handleUpdate, runScheduled } from '../src/worker.js';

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
globalThis.fetch = async (url, opts) => {
  const method = url.split('/').pop();
  const body = opts.body instanceof FormData ? { form: true } : JSON.parse(opts.body);
  calls.push({ method, ...body });
  const result = method === 'getWebhookInfo' ? { url: '' } : { message_id: calls.length };
  return { json: async () => ({ ok: true, result }) };
};
const env = { DB, BOT_TOKEN: 'x', ADMIN_ID: '1', WEBHOOK_SECRET: 's', PUBLIC_URL: 'https://w.example' };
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
await msg(206, { text: '/shop' }); await msg(206, { text: 'س' }); await msg(206, contact(206, '+966506666666'));
await msg(206, live(26.45, 50.12)); // ~1.5 km away
assert.match(last(206).text, /برا منطقة/);
await msg(206, { text: '/shop' }); await msg(206, { text: 'س' }); await msg(206, contact(206, '+966506666666'));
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

// follow-ups: make requests old, run cron
sqlite.exec('UPDATE requests SET created_at = created_at - 10000');
await runScheduled(env);
assert.match(last(500).text, /لقيت القطعة/);
assert.match(to(101).filter((c) => c.method === 'sendMessage').at(-1).text, /ما رد أي محل/);
await cb(500, 'f1:1');
assert.equal(sqlite.prepare('SELECT outcome FROM requests WHERE id=1').get().outcome, 'bought');
assert.ok(calls.some((c) => c.method === 'setWebhook' && c.url === 'https://w.example/webhook'));

// admin
await msg(1, { text: '/stats' });
assert.match(last(1).text, /الطلبات: 2/);
assert.match(last(1).text, /لقيناها: 1 \(50%\)/);
await msg(1, { text: '/shops' });
assert.match(last(1).text, /محل ب — 1 رد — 102 — \+966502222222/);
await msg(1, { text: '/export' });
assert.ok(calls.at(-1).form);
// request closed -> shop late answer
await cb(101, 'y:1');
assert.equal(calls.filter((c) => c.method === 'answerCallbackQuery').at(-1).text, 'الطلب انتهى');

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
assert.match(last(777).text, /وينه/);
console.log('DEFAULTS TESTS PASSED');
