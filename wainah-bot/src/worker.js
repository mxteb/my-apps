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
  '/block رقم — حظر محل أو مستخدم، و/unblock رقم لفك الحظر\n' +
  '/zone — منطقة قبول المحلات (أرسل موقعك بعدها)\n' +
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
    await clearState(env, chatId);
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
    if (state.kind === 'shop_phone') return shopPhoneStep(env, msg, state.data);
    if (state.kind === 'shop_loc') return shopLocStep(env, msg, state.data);
    if (state.kind === 'zone') return zoneStep(env, msg);
    if (state.kind === 'price') return priceStep(env, msg, state.data);
  }

  if (msg.photo || text) {
    const me = await getShop(env, chatId);
    if (me && me.status === 'blocked') return send(env, chatId, 'حسابك موقوف.');
    if (text.startsWith('/')) return send(env, chatId, 'ما عرفت الأمر. أرسل /help');
    return createRequest(env, msg);
  }
  return send(env, chatId, 'أرسل صورة القطعة أو اكتب اسمها 🙏');
}

// ---------------------------------------------------------------- shop signup
// Fully automatic: a shop is accepted only if (1) it shares its own Saudi phone number
// through Telegram's contact button and (2) it shares a LIVE location from inside the
// shops-street zone. Everything else is rejected automatically. The admin only gets a report.

// Default zone: Dammam (wide). Tighten it with /zone (admin) or ZONE_LAT/ZONE_LON/ZONE_RADIUS_M vars.
const DEFAULT_ZONE = { lat: 26.4207, lon: 50.0888, radius: 20000 };
const MAX_SIGNUP_FAILS_PER_DAY = 5;

function distanceM(lat1, lon1, lat2, lon2) {
  const R = 6371000, rad = (d) => (d * Math.PI) / 180;
  const dLat = rad(lat2 - lat1), dLon = rad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(a)));
}

async function getZone(env) {
  const row = await env.DB.prepare("SELECT value FROM meta WHERE key = 'zone'").first();
  if (row) { try { const z = JSON.parse(row.value); if (z && z.lat != null) return z; } catch (_) { /* ignore */ } }
  return {
    lat: env.ZONE_LAT != null ? Number(env.ZONE_LAT) : DEFAULT_ZONE.lat,
    lon: env.ZONE_LON != null ? Number(env.ZONE_LON) : DEFAULT_ZONE.lon,
    radius: env.ZONE_RADIUS_M != null ? Number(env.ZONE_RADIUS_M) : DEFAULT_ZONE.radius,
  };
}
const setZone = (env, z) => env.DB.prepare("INSERT OR REPLACE INTO meta (key, value) VALUES ('zone', ?)").bind(JSON.stringify(z)).run();

// Saudi mobile in international form: 9665XXXXXXXX
function normalizeSaPhone(raw) {
  let d = String(raw || '').replace(/\D/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  return /^9665\d{8}$/.test(d) ? d : null;
}

async function signupFails(env, chatId) {
  const row = await env.DB.prepare('SELECT value FROM meta WHERE key = ?').bind(`signup_fail:${chatId}`).first();
  if (!row) return { n: 0, since: now() };
  const v = JSON.parse(row.value);
  return now() - v.since > 86400 ? { n: 0, since: now() } : v;
}
async function addSignupFail(env, chatId) {
  const v = await signupFails(env, chatId);
  await env.DB.prepare('INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)')
    .bind(`signup_fail:${chatId}`, JSON.stringify({ n: v.n + 1, since: v.since })).run();
}

const PHONE_KB = { reply_markup: { keyboard: [[{ text: '📱 أرسل رقمي', request_contact: true }], [{ text: 'إلغاء' }]], resize_keyboard: true, one_time_keyboard: true } };
const LIVE_LOC_HOWTO =
  'الحين شارك «الموقع المباشر» وأنت داخل المحل:\n' +
  '📎 (المرفقات) ← الموقع ← «مشاركة الموقع المباشر» ← اختر 15 دقيقة.\n\n' +
  'لازم يكون موقع مباشر من جوالك، ما نقبل رابط ولا موقع محوّل ولا نقطة من الخريطة.';

async function startShopSignup(env, msg) {
  const chatId = msg.chat.id;
  const shop = await getShop(env, chatId);
  if (shop && shop.status === 'active') return send(env, chatId, SHOP_HELP);
  if (shop && shop.status === 'blocked') return send(env, chatId, 'ما نقدر نسجّل هالحساب. تواصل معنا لو فيه خطأ.');
  if ((await signupFails(env, chatId)).n >= MAX_SIGNUP_FAILS_PER_DAY) {
    return send(env, chatId, 'حاولت كثير اليوم. جرّب بكرة إن شاء الله.');
  }
  await setState(env, chatId, 'shop_name');
  return send(env, chatId, 'حياك 🌟 وش اسم المحل؟ (مثل: عالم الجوال - شارع الملك سعود)');
}

async function shopNameStep(env, msg) {
  const chatId = msg.chat.id;
  const name = (msg.text || '').trim();
  if (!name || name.length > 80 || name.startsWith('/')) return send(env, chatId, 'اكتب اسم المحل نص قصير لو سمحت.');
  await setState(env, chatId, 'shop_phone', { name });
  return send(env, chatId, 'تمام. الحين اضغط «📱 أرسل رقمي» تحت عشان نتأكد من رقم المحل (لازم رقم سعودي).', PHONE_KB);
}

async function shopPhoneStep(env, msg, data) {
  const chatId = msg.chat.id;
  if (!msg.contact) return send(env, chatId, 'اضغط زر «📱 أرسل رقمي» تحت، لا تكتب الرقم.', PHONE_KB);
  if (!msg.from || msg.contact.user_id !== msg.from.id) {
    return rejectSignup(env, msg, data, 'أرسل رقمك أنت بالزر، مو رقم شخص ثاني.', 'رقم شخص ثاني');
  }
  const phone = normalizeSaPhone(msg.contact.phone_number);
  if (!phone) return rejectSignup(env, msg, data, 'نقبل أرقام الجوال السعودية بس (+966 5…).', 'رقم غير سعودي');
  const taken = await env.DB.prepare('SELECT chat_id FROM shops WHERE phone = ? AND chat_id != ?').bind(phone, chatId).first();
  if (taken) return rejectSignup(env, msg, { ...data, phone }, 'هالرقم مسجّل لمحل ثاني. كل رقم يسجّل محل واحد بس.', 'الرقم مسجّل لمحل ثاني');
  await setState(env, chatId, 'shop_loc', { ...data, phone });
  return send(env, chatId, LIVE_LOC_HOWTO, { reply_markup: { keyboard: [[{ text: 'إلغاء' }]], resize_keyboard: true } });
}

async function shopLocStep(env, msg, data) {
  const chatId = msg.chat.id;
  if (msg.forward_origin || msg.forward_date || msg.forward_from) {
    return send(env, chatId, 'لا تحوّل موقع. شارك موقعك المباشر أنت.\n\n' + LIVE_LOC_HOWTO);
  }
  if (msg.venue || !msg.location) return send(env, chatId, LIVE_LOC_HOWTO);
  if (!msg.location.live_period) {
    return send(env, chatId, 'هذا موقع ثابت. نحتاج «الموقع المباشر» عشان نتأكد إنك في المحل.\n\n' + LIVE_LOC_HOWTO);
  }
  const { latitude: lat, longitude: lon } = msg.location;
  const zone = await getZone(env);
  const dist = distanceM(lat, lon, zone.lat, zone.lon);
  if (dist > zone.radius) {
    return rejectSignup(env, msg, { ...data, lat, lon, dist },
      'موقعك برا منطقة المحلات المشتركة حاليًا، فما نقدر نسجّل المحل. لو أنت داخل المحل وصار خطأ، أرسل /shop وأنت داخله.',
      `الموقع برا المنطقة (${(dist / 1000).toFixed(1)} كم)`);
  }

  const username = msg.from && msg.from.username ? msg.from.username : null;
  await env.DB.prepare(`INSERT OR REPLACE INTO shops (chat_id, name, username, maps_url, lat, lon, status, created_at, phone, verified_at)
    VALUES (?, ?, ?, NULL, ?, ?, 'active', ?, ?, ?)`)
    .bind(chatId, data.name, username, lat, lon, now(), data.phone, now()).run();
  await clearState(env, chatId);
  await send(env, chatId, `تم تفعيل محلك «${data.name}» 🎉 (تقدر توقف مشاركة الموقع الحين)\n\n${SHOP_HELP}`, removeKb);
  return send(env, env.ADMIN_ID,
    `🏪 محل جديد تفعّل تلقائيًا ✅\n${data.name}${username ? ' (@' + username + ')' : ''}\n📱 +${data.phone}\n` +
    `📍 ${mapsLink({ lat, lon })} (${dist} م من مركز المنطقة)\nللحظر: /block ${chatId}`);
}

async function rejectSignup(env, msg, data, userText, reason) {
  const chatId = msg.chat.id;
  await clearState(env, chatId);
  await addSignupFail(env, chatId);
  await send(env, chatId, `⛔ ${userText}`, removeKb);
  const username = msg.from && msg.from.username ? msg.from.username : null;
  const loc = data.lat != null ? `\n📍 ${mapsLink(data)}` : '';
  return send(env, env.ADMIN_ID,
    `🚫 رفض تلقائي لتسجيل محل: ${reason}\n${data.name || ''}${username ? ' (@' + username + ')' : ''} — ${chatId}${data.phone ? '\n📱 +' + data.phone : ''}${loc}`);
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
async function zoneStep(env, msg) {
  const chatId = msg.chat.id;
  if (!isAdmin(env, chatId) || !msg.location) { await clearState(env, chatId); return send(env, chatId, 'ما تغيّرت المنطقة.'); }
  const z = await getZone(env);
  const nz = { lat: msg.location.latitude, lon: msg.location.longitude, radius: z.radius };
  await setZone(env, nz);
  await clearState(env, chatId);
  return send(env, chatId, `✅ مركز المنطقة صار ${mapsLink(nz)} بنصف قطر ${nz.radius} م.`);
}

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
    const lines = rows.map((s) => `${s.status === 'active' ? '🟢' : s.status === 'pending' ? '🟡' : '🔴'} ${s.name} — ${s.replies} رد — ${s.chat_id}${s.phone ? ' — +' + s.phone : ''}`);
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
  if (text.startsWith('/block') || text.startsWith('/unblock')) {
    const unblock = text.startsWith('/unblock');
    const id = Number(text.split(/\s+/)[1]);
    if (!id) { await send(env, chatId, 'اكتب الرقم بعد الأمر، مثل: /block 123456 (الأرقام تطلع في /shops)'); return true; }
    const shop = await getShop(env, id);
    if (unblock) {
      if (!shop) { await send(env, chatId, 'غير موجود.'); return true; }
      await db.prepare("UPDATE shops SET status = 'active' WHERE chat_id = ?").bind(id).run();
      await send(env, chatId, `✅ فكّيت الحظر: ${shop.name}`);
      return true;
    }
    if (shop) await db.prepare("UPDATE shops SET status = 'blocked' WHERE chat_id = ?").bind(id).run();
    else await db.prepare("INSERT INTO shops (chat_id, name, status, created_at) VALUES (?, ?, 'blocked', ?)").bind(id, 'مستخدم محظور', now()).run();
    await send(env, chatId, `⛔ حظرت: ${shop ? shop.name : id}`);
    return true;
  }
  if (text.startsWith('/zone')) {
    const z = await getZone(env);
    const parts = text.split(/\s+/).slice(1);
    if (parts.length === 1 && Number(parts[0]) > 0) {
      await setZone(env, { ...z, radius: Math.round(Number(parts[0])) });
      await send(env, chatId, `✅ نصف قطر المنطقة صار ${Math.round(Number(parts[0]))} م.`);
      return true;
    }
    await setState(env, chatId, 'zone');
    await send(env, chatId,
      `المنطقة الحالية: ${mapsLink(z)} بنصف قطر ${z.radius} م.

لتغيير المركز أرسل موقع (📎 ← الموقع) وسط شارع المحلات. ولتغيير نصف القطر: /zone 800`);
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
    ZONE_LAT: env.ZONE_LAT, ZONE_LON: env.ZONE_LON, ZONE_RADIUS_M: env.ZONE_RADIUS_M,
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
