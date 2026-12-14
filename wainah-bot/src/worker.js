// «وينه؟» — Telegram bot that sends a customer's "where can I find X?" request
// to every registered shop, and sends the shops' answers back to the customer.
// Runs on Cloudflare Workers + D1. See ../README.md.

const FOLLOWUP_AFTER_SEC = 2 * 60 * 60; // ask the customer "did you find it?" after 2 hours
const MAX_OFFERS_TO_CUSTOMER = 5;
const STATE_TTL_SEC = 60 * 60;

const now = () => Math.floor(Date.now() / 1000);

// ---------------------------------------------------------------- Telegram API
async function tg(env, method, body) {
  const res = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/${method}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  let data = null;
  try { data = await res.json(); } catch (_) { /* ignore */ }
  if (!data || !data.ok) console.log('telegram error', method, JSON.stringify(data));
  return data;
}

const send = (env, chat_id, text, extra = {}) => tg(env, 'sendMessage', { chat_id, text, ...extra });
const kb = (rows) => ({ reply_markup: { inline_keyboard: rows } });
const removeKb = { reply_markup: { remove_keyboard: true } };

function mapsLink(shop) {
  if (shop.lat != null && shop.lon != null) return `https://maps.google.com/?q=${shop.lat},${shop.lon}`;
  return shop.maps_url || null;
}

function isAdmin(env, chatId) {
  return String(chatId) === String(env.ADMIN_ID);
}

// ---------------------------------------------------------------- DB helpers
const getShop = (env, id) => env.DB.prepare('SELECT * FROM shops WHERE chat_id = ?').bind(id).first();
const getRequest = (env, id) => env.DB.prepare('SELECT * FROM requests WHERE id = ?').bind(id).first();

async function getState(env, chatId) {
  const s = await env.DB.prepare('SELECT * FROM state WHERE chat_id = ?').bind(chatId).first();
  if (!s) return null;
  if (now() - s.updated_at > STATE_TTL_SEC) { await clearState(env, chatId); return null; }
  return { kind: s.kind, data: s.data ? JSON.parse(s.data) : {} };
}
const setState = (env, chatId, kind, data = {}) =>
  env.DB.prepare('INSERT OR REPLACE INTO state (chat_id, kind, data, updated_at) VALUES (?, ?, ?, ?)')
    .bind(chatId, kind, JSON.stringify(data), now()).run();
const clearState = (env, chatId) => env.DB.prepare('DELETE FROM state WHERE chat_id = ?').bind(chatId).run();

// ---------------------------------------------------------------- texts
const WELCOME =
  'هلا فيك في «وينه؟» 👋\n\n' +
  'تدوّر قطعة جوال أو ساعة أو إكسسوار وما لقيتها؟\n' +
  'أرسل صورتها أو اكتب اسمها هنا، ونرسل طلبك لمحلات الجوالات المشتركة، واللي عنده يرد عليك بالسعر والموقع.\n\n' +
  'صاحب محل؟ أرسل /shop عشان تسجّل محلك وتوصلك طلبات العملاء.';

const SHOP_HELP =
  'أنت مسجّل كمحل ✅\n' +
  '• لما يوصلك طلب، اضغط «✅ عندي» واكتب السعر، أو «❌ ما عندي».\n' +
  '• وإذا جاك زبون يدوّر شي ما عندك: أرسل صورته أو اسمه هنا، ونسأل باقي المحلات عنك.';

const ADMIN_HELP =
  'أوامر المدير:\n' +
  '/stats — الأرقام\n' +
  '/shops — قائمة المحلات\n' +
  '/export — ملف CSV بكل الطلبات\n' +
  '/broadcast نص — رسالة لكل المحلات النشطة\n' +
  'وأي صورة أو نص ترسله يصير طلب (مفيد لطلبات الواتساب).';

// ---------------------------------------------------------------- update router
async function handleUpdate(env, update) {
  if (update.callback_query) return handleCallback(env, update.callback_query);
  const msg = update.message;
  if (!msg || !msg.chat || msg.chat.type !== 'private') return;
  const chatId = msg.chat.id;
  const text = (msg.text || '').trim();

  if (text === '/cancel' || text === 'إلغاء') {
    await clearState(env, chatId);
    return send(env, chatId, 'تم الإلغاء.', removeKb);
  }

  if (text.startsWith('/start')) {
    await clearState(env, chatId);
    if (text.includes('shop')) return startShopSignup(env, msg);
    const shop = await getShop(env, chatId);
    if (shop && shop.status === 'active') return send(env, chatId, SHOP_HELP);
    return send(env, chatId, WELCOME);
  }
  if (text === '/shop') { await clearState(env, chatId); return startShopSignup(env, msg); }
  if (text === '/help') {
    const shop = await getShop(env, chatId);
    let t = shop && shop.status === 'active' ? SHOP_HELP : WELCOME;
    if (isAdmin(env, chatId)) t += '\n\n' + ADMIN_HELP;
    return send(env, chatId, t);
  }

  if (isAdmin(env, chatId) && text.startsWith('/')) {
    const handled = await handleAdminCommand(env, chatId, text);
    if (handled) return;
  }

  const state = await getState(env, chatId);
  if (state) {
    if (state.kind === 'shop_name') return shopNameStep(env, msg);
    if (state.kind === 'shop_loc') return shopLocStep(env, msg, state.data);
    if (state.kind === 'price') return priceStep(env, msg, state.data);
  }

  if (msg.photo || text) {
    if (text.startsWith('/')) return send(env, chatId, 'ما عرفت الأمر. أرسل /help');
    return createRequest(env, msg);
  }
  return send(env, chatId, 'أرسل صورة القطعة أو اكتب اسمها 🙏');
}

// ---------------------------------------------------------------- shop signup
async function startShopSignup(env, msg) {
  const chatId = msg.chat.id;
  const shop = await getShop(env, chatId);
  if (shop && shop.status === 'active') return send(env, chatId, SHOP_HELP);
  if (shop && shop.status === 'pending') return send(env, chatId, 'طلب تسجيل محلك وصلنا، وبنفعّله قريب إن شاء الله ⏳');
  if (shop && shop.status === 'blocked') return send(env, chatId, 'ما نقدر نسجّل هالحساب. تواصل معنا لو فيه خطأ.');
  await setState(env, chatId, 'shop_name');
  return send(env, chatId, 'حياك 🌟 وش اسم المحل؟ (مثل: عالم الجوال - شارع الملك سعود)');
}

async function shopNameStep(env, msg) {
  const chatId = msg.chat.id;
  const name = (msg.text || '').trim();
  if (!name || name.length > 80) return send(env, chatId, 'اكتب اسم المحل نص قصير لو سمحت.');
  await setState(env, chatId, 'shop_loc', { name });
  return send(env, chatId,
    'تمام. الحين أرسل موقع المحل: اضغط الزر تحت وأنت في المحل، أو الصق رابط قوقل ماب.',
    { reply_markup: { keyboard: [[{ text: '📍 أرسل موقعي الحالي', request_location: true }], [{ text: 'تخطي' }]], resize_keyboard: true, one_time_keyboard: true } });
}

async function shopLocStep(env, msg, data) {
  const chatId = msg.chat.id;
  let lat = null, lon = null, maps = null;
  if (msg.location) { lat = msg.location.latitude; lon = msg.location.longitude; }
  else if (msg.text && /https?:\/\//.test(msg.text)) { maps = msg.text.trim().slice(0, 300); }
  else if (msg.text && msg.text.trim() === 'تخطي') { /* no location */ }
  else return send(env, chatId, 'أرسل الموقع بالزر، أو رابط قوقل ماب، أو اكتب «تخطي».');

  const username = msg.from && msg.from.username ? msg.from.username : null;
  await env.DB.prepare('INSERT OR REPLACE INTO shops (chat_id, name, username, maps_url, lat, lon, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(chatId, data.name, username, maps, lat, lon, 'pending', now()).run();
  await clearState(env, chatId);
  await send(env, chatId, 'وصلنا طلب تسجيل محلك ✅ بنفعّله قريب، وبعدها توصلك طلبات العملاء هنا.', removeKb);

  const link = mapsLink({ lat, lon, maps_url: maps });
  return send(env, env.ADMIN_ID,
    `🏪 محل جديد يبي يسجّل:\n${data.name}${username ? ' (@' + username + ')' : ''}\n${link || 'بدون موقع'}`,
    kb([[{ text: '✅ تفعيل', callback_data: `ap:${chatId}` }, { text: '⛔ رفض', callback_data: `rj:${chatId}` }]]));
}

// ---------------------------------------------------------------- requests
async function createRequest(env, msg) {
  const chatId = msg.chat.id;
  const photo = msg.photo ? msg.photo[msg.photo.length - 1].file_id : null;
  const text = ((msg.caption || msg.text || '')).trim().slice(0, 500);
  if (!photo && text.length < 2) return send(env, chatId, 'اكتب اسم القطعة بشكل أوضح أو أرسل صورتها.');

  const requester = await getShop(env, chatId);
  const fromShop = requester && requester.status === 'active' ? 1 : 0;
  const name = [msg.from?.first_name, msg.from?.last_name].filter(Boolean).join(' ') || null;

  const res = await env.DB.prepare('INSERT INTO requests (customer_id, customer_name, from_shop, text, photo_file_id, created_at) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(chatId, name, fromShop, text || null, photo, now()).run();
  const reqId = res.meta.last_row_id;

  const shops = (await env.DB.prepare("SELECT chat_id FROM shops WHERE status = 'active' AND chat_id != ?").bind(chatId).all()).results;
  const caption = `🔎 طلب #${reqId}${fromShop ? ' (من محل زميل)' : ''}\n${text || '(القطعة في الصورة)'}\n\nعندك؟`;
  const buttons = kb([[{ text: '✅ عندي', callback_data: `y:${reqId}` }, { text: '❌ ما عندي', callback_data: `n:${reqId}` }]]);

  let sent = 0;
  for (const s of shops) {
    const r = photo
      ? await tg(env, 'sendPhoto', { chat_id: s.chat_id, photo, caption, ...buttons })
      : await send(env, s.chat_id, caption, buttons);
    if (r && r.ok) sent++;
  }
  await env.DB.prepare('UPDATE requests SET sent_to = ? WHERE id = ?').bind(sent, reqId).run();

  if (!isAdmin(env, chatId)) {
    await send(env, env.ADMIN_ID, `📥 طلب جديد #${reqId} من ${name || chatId}${fromShop ? ' (محل)' : ''}: ${text || '(صورة)'} — وصل لـ ${sent} محل`);
  }
  if (sent === 0) return send(env, chatId, `استلمنا طلبك #${reqId} 👍 ما فيه محلات متاحة الحين، بنرجع لك أول ما يرد أحد.`);
  return send(env, chatId, `استلمنا طلبك #${reqId} 👍 وصل لـ ${sent} محل. أول ما يرد أحد بأرسلك السعر والموقع هنا.`);
}

async function priceStep(env, msg, data) {
  const chatId = msg.chat.id;
  const price = (msg.text || '').trim().slice(0, 100);
  if (!price) return send(env, chatId, 'اكتب السعر (مثل: 35 ريال).');
  await clearState(env, chatId);
  return recordOffer(env, chatId, data.reqId, 1, price);
}

async function recordOffer(env, shopId, reqId, available, price) {
  const req = await getRequest(env, reqId);
  if (!req) return send(env, shopId, 'الطلب هذا ما عاد موجود.');
  const shop = await getShop(env, shopId);
  if (!shop || shop.status !== 'active') return send(env, shopId, 'حسابك كمحل غير مفعّل.');

  const existing = await env.DB.prepare('SELECT id FROM offers WHERE request_id = ? AND shop_id = ?').bind(reqId, shopId).first();
  if (existing) return send(env, shopId, `رديت على الطلب #${reqId} قبل 👍`);

  await env.DB.prepare('INSERT INTO offers (request_id, shop_id, available, price, created_at) VALUES (?, ?, ?, ?, ?)')
    .bind(reqId, shopId, available, price, now()).run();
  if (!available) return;

  if (req.status === 'closed') return send(env, shopId, `شكرًا! العميل قفل الطلب #${reqId} قبل ردّك.`);
  const count = (await env.DB.prepare('SELECT COUNT(*) AS c FROM offers WHERE request_id = ? AND available = 1').bind(reqId).first()).c;
  if (req.status === 'open') await env.DB.prepare("UPDATE requests SET status = 'found' WHERE id = ?").bind(reqId).run();
  if (count > MAX_OFFERS_TO_CUSTOMER) return send(env, shopId, `شكرًا! وصل العميل ${MAX_OFFERS_TO_CUSTOMER} ردود قبلك على الطلب #${reqId}.`);

  const link = mapsLink(shop);
  const contact = shop.username ? `\n💬 @${shop.username}` : '';
  await send(env, req.customer_id,
    `✅ لقيناها! طلب #${reqId}\n🏪 ${shop.name}\n💰 ${price}${link ? '\n📍 ' + link : ''}${contact}\n\nقل لهم إنك جاي من «وينه؟»`);
  if (shop.lat != null && shop.lon != null) {
    await tg(env, 'sendLocation', { chat_id: req.customer_id, latitude: shop.lat, longitude: shop.lon });
  }
  return send(env, shopId, `وصل ردّك للعميل على الطلب #${reqId} ✅`);
}

// ---------------------------------------------------------------- callbacks
async function handleCallback(env, cq) {
  const chatId = cq.from.id;
  const [action, idStr] = (cq.data || '').split(':');
  const id = Number(idStr);
  const answer = (text) => tg(env, 'answerCallbackQuery', { callback_query_id: cq.id, text });
  const clearButtons = () => cq.message && tg(env, 'editMessageReplyMarkup', {
    chat_id: cq.message.chat.id, message_id: cq.message.message_id, reply_markup: { inline_keyboard: [] },
  });

  if (action === 'y' || action === 'n') {
    const req = await getRequest(env, id);
    if (!req) { await answer('الطلب غير موجود'); return; }
    if (req.status === 'closed') { await answer('الطلب انتهى'); await clearButtons(); return; }
    await clearButtons();
    if (action === 'n') { await answer('تمام، شكرًا'); return recordOffer(env, chatId, id, 0, null); }
    await answer('اكتب السعر');
    await setState(env, chatId, 'price', { reqId: id });
    return send(env, chatId, `كم سعرها عندك؟ (طلب #${id})\nاكتب السعر وأي ملاحظة، مثل: 35 ريال - أصلي`, { reply_markup: { force_reply: true } });
  }

  if (action === 'f1' || action === 'f0') {
    const req = await getRequest(env, id);
    if (!req || req.customer_id !== chatId) { await answer(''); return; }
    await env.DB.prepare("UPDATE requests SET outcome = ?, status = 'closed' WHERE id = ?")
      .bind(action === 'f1' ? 'bought' : 'not_found', id).run();
    await clearButtons();
    await answer('شكرًا');
    return send(env, chatId, action === 'f1' ? 'الله يهنيك فيها 🎉 شكرًا لاستخدامك «وينه؟»' : 'نعتذر 🙏 بنحاول نكبّر الشبكة عشان نلقاها لك المرة الجاية.');
  }

  if ((action === 'ap' || action === 'rj') && isAdmin(env, chatId)) {
    const shop = await getShop(env, id);
    if (!shop) { await answer('غير موجود'); return; }
    await env.DB.prepare('UPDATE shops SET status = ? WHERE chat_id = ?').bind(action === 'ap' ? 'active' : 'blocked', id).run();
    await clearButtons();
    await answer(action === 'ap' ? 'تم التفعيل' : 'تم الرفض');
    if (action === 'ap') await send(env, id, `تم تفعيل محلك «${shop.name}» 🎉\n\n${SHOP_HELP}`);
    return send(env, chatId, `${action === 'ap' ? '✅ فعّلت' : '⛔ رفضت'}: ${shop.name}`);
  }

  await answer('');
}

// ---------------------------------------------------------------- admin
async function handleAdminCommand(env, chatId, text) {
  const db = env.DB;
  if (text === '/stats') {
    const r = await db.prepare(`SELECT COUNT(*) AS total,
        SUM(CASE WHEN status != 'open' OR EXISTS (SELECT 1 FROM offers o WHERE o.request_id = requests.id AND o.available = 1) THEN 1 ELSE 0 END) AS found,
        SUM(CASE WHEN outcome = 'bought' THEN 1 ELSE 0 END) AS bought,
        SUM(CASE WHEN created_at > ? THEN 1 ELSE 0 END) AS last7
      FROM requests`).bind(now() - 7 * 86400).first();
    const found = (await db.prepare('SELECT COUNT(DISTINCT request_id) AS c FROM offers WHERE available = 1').first()).c;
    const shops = (await db.prepare("SELECT SUM(status='active') AS a, SUM(status='pending') AS p FROM shops").first());
    const avg = (await db.prepare(`SELECT AVG(first - r.created_at) AS s FROM requests r
        JOIN (SELECT request_id, MIN(created_at) AS first FROM offers WHERE available = 1 GROUP BY request_id) f ON f.request_id = r.id`).first()).s;
    const responsive = (await db.prepare('SELECT COUNT(DISTINCT shop_id) AS c FROM offers WHERE created_at > ?').bind(now() - 7 * 86400).first()).c;
    const total = r.total || 0;
    await send(env, chatId,
      `📊 الأرقام\nالطلبات: ${total} (آخر 7 أيام: ${r.last7 || 0})\n` +
      `لقيناها: ${found} (${total ? Math.round(100 * found / total) : 0}%)\n` +
      `العميل أكّد إنه اشترى: ${r.bought || 0}\n` +
      `متوسط وقت أول رد: ${avg ? Math.round(avg / 60) + ' دقيقة' : '—'}\n` +
      `المحلات: ${shops.a || 0} نشط، ${shops.p || 0} ينتظر التفعيل\n` +
      `محلات ردّت آخر 7 أيام: ${responsive}`);
    return true;
  }
  if (text === '/shops') {
    const rows = (await db.prepare(`SELECT s.*, (SELECT COUNT(*) FROM offers o WHERE o.shop_id = s.chat_id) AS replies
      FROM shops s ORDER BY status, created_at`).all()).results;
    if (!rows.length) { await send(env, chatId, 'ما فيه محلات مسجّلة للحين. أرسل للمحلات رابط البوت مع /shop'); return true; }
    const lines = rows.map((s) => `${s.status === 'active' ? '🟢' : s.status === 'pending' ? '🟡' : '🔴'} ${s.name} — ${s.replies} رد`);
    await send(env, chatId, lines.join('\n').slice(0, 4000));
    return true;
  }
  if (text === '/export') {
    const rows = (await db.prepare(`SELECT r.*,
        (SELECT COUNT(*) FROM offers o WHERE o.request_id = r.id AND o.available = 1) AS yes,
        (SELECT COUNT(*) FROM offers o WHERE o.request_id = r.id AND o.available = 0) AS no,
        (SELECT MIN(o.created_at) FROM offers o WHERE o.request_id = r.id AND o.available = 1) AS first_yes,
        (SELECT s.name FROM offers o JOIN shops s ON s.chat_id = o.shop_id WHERE o.request_id = r.id AND o.available = 1 ORDER BY o.created_at LIMIT 1) AS first_shop,
        (SELECT o.price FROM offers o WHERE o.request_id = r.id AND o.available = 1 ORDER BY o.created_at LIMIT 1) AS first_price
      FROM requests r ORDER BY r.id`).all()).results;
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const iso = (t) => (t ? new Date(t * 1000).toISOString().replace('T', ' ').slice(0, 16) : '');
    const header = ['id', 'date_utc', 'customer', 'from_shop', 'item', 'photo', 'sent_to', 'yes', 'no', 'first_reply_min', 'first_shop', 'first_price', 'status', 'outcome'];
    const lines = rows.map((r) => [r.id, iso(r.created_at), r.customer_name, r.from_shop, r.text, r.photo_file_id ? 1 : 0, r.sent_to, r.yes, r.no,
      r.first_yes ? Math.round((r.first_yes - r.created_at) / 60) : '', r.first_shop, r.first_price, r.status, r.outcome].map(esc).join(','));
    const csv = '﻿' + [header.join(','), ...lines].join('\n');
    const form = new FormData();
    form.append('chat_id', String(chatId));
    form.append('document', new Blob([csv], { type: 'text/csv' }), `wainah_requests_${new Date().toISOString().slice(0, 10)}.csv`);
    await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/sendDocument`, { method: 'POST', body: form });
    return true;
  }
  if (text.startsWith('/broadcast')) {
    const body = text.replace('/broadcast', '').trim();
    if (!body) { await send(env, chatId, 'اكتب الرسالة بعد الأمر: /broadcast نص الرسالة'); return true; }
    const shops = (await db.prepare("SELECT chat_id FROM shops WHERE status = 'active'").all()).results;
    let n = 0;
    for (const s of shops) { const r = await send(env, s.chat_id, `📢 ${body}`); if (r && r.ok) n++; }
    await send(env, chatId, `وصلت الرسالة لـ ${n} محل.`);
    return true;
  }
  return false;
}

// ---------------------------------------------------------------- scheduled jobs
async function runScheduled(env) {
  const due = (await env.DB.prepare('SELECT * FROM requests WHERE followup_sent = 0 AND status != \'closed\' AND created_at < ? LIMIT 50')
    .bind(now() - FOLLOWUP_AFTER_SEC).all()).results;
  for (const r of due) {
    await env.DB.prepare('UPDATE requests SET followup_sent = 1 WHERE id = ?').bind(r.id).run();
    const yes = (await env.DB.prepare('SELECT COUNT(*) AS c FROM offers WHERE request_id = ? AND available = 1').bind(r.id).first()).c;
    if (yes > 0) {
      await send(env, r.customer_id, `بخصوص طلبك #${r.id}: لقيت القطعة؟`,
        kb([[{ text: '✅ لقيتها', callback_data: `f1:${r.id}` }, { text: '❌ لا', callback_data: `f0:${r.id}` }]]));
    } else {
      await env.DB.prepare("UPDATE requests SET status = 'closed', outcome = 'not_found' WHERE id = ?").bind(r.id).run();
      await send(env, r.customer_id, `للأسف ما رد أي محل بتوفر طلبك #${r.id} 😔 بنحاول نضيف محلات أكثر.`);
    }
  }
  await env.DB.prepare('DELETE FROM state WHERE updated_at < ?').bind(now() - STATE_TTL_SEC).run();
  await ensureWebhook(env);
}

async function ensureWebhook(env) {
  if (!env.BOT_TOKEN || !env.PUBLIC_URL) return { ok: false, reason: 'BOT_TOKEN or PUBLIC_URL missing' };
  const want = `${env.PUBLIC_URL.replace(/\/$/, '')}/webhook`;
  const info = await tg(env, 'getWebhookInfo', {});
  if (info && info.ok && info.result.url === want) return { ok: true, already: true };
  const r = await tg(env, 'setWebhook', {
    url: want, secret_token: env.WEBHOOK_SECRET, allowed_updates: ['message', 'callback_query'], drop_pending_updates: true,
  });
  if (r && r.ok) {
    await tg(env, 'setMyCommands', { commands: [
      { command: 'start', description: 'البداية' },
      { command: 'shop', description: 'سجّل محلك' },
      { command: 'help', description: 'المساعدة' },
      { command: 'cancel', description: 'إلغاء' },
    ] });
  }
  return r;
}

// ---------------------------------------------------------------- entry points
// Only BOT_TOKEN (secret) and the DB binding are required; everything else has a default.
const DEFAULT_ADMIN_ID = '810323055';
async function withDefaults(env, origin) {
  let secret = env.WEBHOOK_SECRET;
  if (!secret && env.BOT_TOKEN) {
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('wainah:' + env.BOT_TOKEN));
    secret = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('').slice(0, 40);
  }
  return {
    DB: env.DB,
    BOT_TOKEN: env.BOT_TOKEN,
    ADMIN_ID: env.ADMIN_ID || DEFAULT_ADMIN_ID,
    PUBLIC_URL: env.PUBLIC_URL || origin || null,
    WEBHOOK_SECRET: secret,
  };
}

// Follow-ups also run from incoming updates, at most every 5 minutes, so a cron trigger is optional.
async function maybeRunScheduled(env) {
  const row = await env.DB.prepare("SELECT value FROM meta WHERE key = 'last_run'").first();
  if (row && now() - Number(row.value) < 300) return;
  await env.DB.prepare("INSERT OR REPLACE INTO meta (key, value) VALUES ('last_run', ?)").bind(String(now())).run();
  await runScheduled(env);
}

export default {
  async fetch(request, rawEnv, ctx) {
    const url = new URL(request.url);
    if (!rawEnv.BOT_TOKEN) return new Response('BOT_TOKEN secret is not set yet', { status: 503 });
    const env = await withDefaults(rawEnv, url.origin);

    if (url.pathname === '/webhook' && request.method === 'POST') {
      if (request.headers.get('X-Telegram-Bot-Api-Secret-Token') !== env.WEBHOOK_SECRET) {
        return new Response('forbidden', { status: 403 });
      }
      const update = await request.json();
      ctx.waitUntil(handleUpdate(env, update).catch((e) => console.log('handler error', e && e.stack)));
      ctx.waitUntil(maybeRunScheduled(env).catch((e) => console.log('followup error', e && e.stack)));
      return new Response('ok');
    }
    if (url.pathname === '/setup') {
      const r = await ensureWebhook(env);
      return new Response(r && r.ok ? '✅ البوت شغّال' : '❌ ' + JSON.stringify(r), { headers: { 'content-type': 'text/plain; charset=utf-8' } });
    }
    return new Response('وينه؟ bot', { headers: { 'content-type': 'text/plain; charset=utf-8' } });
  },
  async scheduled(event, rawEnv, ctx) {
    if (!rawEnv.BOT_TOKEN) return;
    const env = await withDefaults(rawEnv, null);
    ctx.waitUntil(runScheduled(env));
  },
};

export { handleUpdate, runScheduled, withDefaults, maybeRunScheduled };
