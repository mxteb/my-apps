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

// two shops sign up
for (const [id, name] of [[101, 'محل أ'], [102, 'محل ب']]) {
  await msg(id, { text: '/shop' });
  await msg(id, { text: name });
  await msg(id, { location: { latitude: 26.43, longitude: 50.1 } });
}
assert.match(last(1).text, /محل جديد/);
await cb(1, 'ap:101');
await cb(1, 'ap:102');
assert.match(last(101).text, /تم تفعيل/);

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
assert.match(last(1).text, /محل ب — 1 رد/);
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
