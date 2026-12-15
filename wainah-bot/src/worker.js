// «وين احصل للجوالات» — Telegram bot that sends a customer's "where can I find X?" request
// to every registered shop, and sends the shops' answers back to the customer.
// Runs on Cloudflare Workers + D1. See ../README.md.

const FOLLOWUP_AFTER_SEC = 2 * 60 * 60; // ask the customer "did you find it?" after 2 hours
const MAX_OFFERS_TO_CUSTOMER = 5;
const REQUEST_COOLDOWN_SEC = 30;
const MAX_REQUESTS_PER_DAY = 10;
const MAX_PRICE_SAR = 20000;
const INACTIVE_AFTER_DAYS = 14;
const REVERIFY_EVERY_DAYS = 90;
const REVERIFY_GRACE_DAYS = 7;
const REVERIFY_MAX_MOVE_M = 150;
// asleep: 0 = normal, 1 = paused for not answering, 2 = paused until location re-verified
const RECEIVING = "status = 'active' AND phone IS NOT NULL AND COALESCE(asleep, 0) = 0 AND (paused_until IS NULL OR paused_until < ?)";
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
  'هلا فيك في «وين احصل للجوالات» 👋\n\n' +
  'تدوّر قطعة جوال أو ساعة أو إكسسوار وما لقيتها؟\n' +
  'أرسل صورتها أو اكتب اسمها هنا، ونرسل طلبك لمحلات الجوالات المشتركة، واللي عنده يرد عليك بالسعر والموقع.\n\n' +
  'صاحب محل؟ أرسل /shop عشان تسجّل محلك وتوصلك طلبات العملاء.\n' +
  'محلك مسجّل باسم غيرك؟ /claim — وللتواصل مع الإدارة: /support';

const LEGACY_NOTICE =
  'تحديث مهم 🔒 صار تسجيل المحلات يحتاج تأكيد: رقم الجوال، وصورة لوحة المحل، والموقع المباشر من داخل المحل.\n' +
  'محلك ما يستقبل طلبات لين تأكده. أرسل /shop وكمّل الخطوات (دقيقتين).';

const SHOP_HELP =
  'أنت مسجّل كمحل ✅\n' +
  '• لما يوصلك طلب، اضغط «✅ عندي» واكتب السعر، أو «❌ ما عندي».\n' +
  '• وإذا جاك زبون يدوّر شي ما عندك: أرسل صورته أو اسمه هنا، ونسأل باقي المحلات عنك.\n' +
  '• مسكّر؟ /close يوقف الطلبات، و/open يرجّعها.\n' +
  '• تغيير اسم المحل: /rename (مع صورة اللوحة الجديدة).\n' +
  '• حذف حسابك وبياناتك: /delete';

const ADMIN_HELP =
  'أوامر المدير:\n' +
  '/stats — الأرقام\n' +
  '/shops — قائمة المحلات\n' +
  '/block رقم — حظر محل أو مستخدم، و/unblock رقم لفك الحظر\n' +
  '/zone — منطقة قبول المحلات (أرسل موقعك بعدها)\n' +
  'رسائل الدعم: اضغط «رد» على الرسالة واكتب ردك (أو /reply نص للرد على آخر رسالة)\n' +
  '/log — آخر الأحداث (تسجيل، حظر، اعتراضات)\n' +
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

  // Admin answers a support message by simply replying to it in Telegram.
  if (isAdmin(env, chatId) && msg.reply_to_message && text && !text.startsWith('/')) {
    const to = await supportTarget(env, msg.reply_to_message);
    if (to) return adminReply(env, chatId, to, text);
  }

  if (text.startsWith('/start')) {
    await clearState(env, chatId);
    if (text.includes('shop')) return startShopSignup(env, msg);
    const shop = await getShop(env, chatId);
    if (shop && shop.status === 'active' && !shop.phone) return send(env, chatId, LEGACY_NOTICE);
    if (shop && shop.status === 'active') return send(env, chatId, SHOP_HELP);
    return send(env, chatId, WELCOME);
  }
  if (text === '/shop') { await clearState(env, chatId); return startShopSignup(env, msg); }
  if (text === '/close' || text === '/open' || text === '/rename') {
    const me = await getShop(env, chatId);
    if (!me || me.status !== 'active') return send(env, chatId, 'هذا الأمر للمحلات المسجّلة. للتسجيل: /shop');
    await clearState(env, chatId);
    if (text === '/close') {
      return send(env, chatId, 'توقف استقبال الطلبات لين متى؟', kb([[{ text: 'ساعة', callback_data: 'cl:60' }, { text: '3 ساعات', callback_data: 'cl:180' }], [{ text: 'لين أفتح بنفسي', callback_data: 'cl:0' }]]));
    }
    if (text === '/open') return reopenShop(env, chatId, me);
    await setState(env, chatId, 'rename_name');
    return send(env, chatId, 'وش الاسم الجديد للمحل؟ (بعدها بنطلب صورة اللوحة الجديدة)');
  }
  if (text === '/claim') { await clearState(env, chatId); return startShopSignup(env, msg, true); }
  if (text === '/delete') {
    await clearState(env, chatId);
    return send(env, chatId, 'متأكد تبي تحذف حسابك وكل بياناتك (طلباتك، ردودك، وتسجيل المحل لو عندك)؟ ما نقدر نرجعها بعد الحذف.',
      kb([[{ text: '🗑 احذف', callback_data: 'del:1' }, { text: 'لا، خلّه', callback_data: 'del:0' }]]));
  }
  if (text.startsWith('/support') && isAdmin(env, chatId)) {
    return send(env, chatId, 'أنت المدير 👍 رسائل /support من الناس توصلك هنا، وترد عليها بـ /reply رقم_الحساب نص الرد.');
  }
  if (text.startsWith('/support')) {
    await clearState(env, chatId);
    const body = text.replace('/support', '').trim();
    if (body) return supportStep(env, { ...msg, text: body });
    await setState(env, chatId, 'support', { n: 0 });
    return send(env, chatId, 'اكتب رسالتك للإدارة (مشكلة، اعتراض، أو أي ملاحظة) وبنوصلها لهم. تقدر ترسل أكثر من رسالة، ولما تخلص أرسل /cancel');
  }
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
    if (state.kind === 'shop_name') return shopNameStep(env, msg, state.data);
    if (state.kind === 'shop_sign') return shopSignStep(env, msg, state.data);
    if (state.kind === 'support') return supportStep(env, msg, state.data);
    if (state.kind === 'admin_reply' && isAdmin(env, chatId)) {
      await clearState(env, chatId);
      if (!text) return send(env, chatId, 'اكتب الرد كنص.');
      return adminReply(env, chatId, state.data.to, text);
    }
    if (state.kind === 'rename_name') return renameNameStep(env, msg);
    if (state.kind === 'rename_sign') return renameSignStep(env, msg, state.data);
    if (state.kind === 'shop_phone') return shopPhoneStep(env, msg, state.data);
    if (state.kind === 'shop_loc') return shopLocStep(env, msg, state.data);
    if (state.kind === 'zone') return zoneStep(env, msg);
    if (state.kind === 'price') return priceStep(env, msg, state.data);
  }

  // A user replying to the admin's answer continues the support conversation.
  if (!isAdmin(env, chatId) && (msg.reply_to_message?.text || '').startsWith('📩 رد من الإدارة')) {
    return supportStep(env, msg, { n: 1 });
  }

  if (msg.location) {
    const me = await getShop(env, chatId);
    if (me && me.status === 'active' && me.reverify_due) return reverifyStep(env, msg, me);
  }

  if (msg.photo || text) {
    const me = await getShop(env, chatId);
    if (me && me.status === 'blocked') return send(env, chatId, 'حسابك موقوف.');
    if (text.startsWith('/')) return send(env, chatId, 'ما عرفت الأمر. أرسل /help');
    return createRequest(env, msg);
  }
  return send(env, chatId, 'أرسل صورة القطعة أو اكتب اسمها 🙏');
}

// ---------------------------------------------------------------- AI image checks (Workers AI)
const VISION_MODEL = '@cf/mistralai/mistral-small-3.1-24b-instruct'; // fast, for customer photos
const SIGN_MODEL = '@cf/qwen/qwen3.8-27b'; // slower but reads Arabic signs better; used once per signup
const MAX_IMAGE_STRIKES = 2;

const REQUEST_PHOTO_PROMPT =
  'A customer sent this photo to a bot that asks phone shops whether they have an item. ' +
  'Reply ONLY with JSON: {"inappropriate":bool,"phone_related":bool}. ' +
  'inappropriate=true for nudity, sexual or suggestive content, gore, violence, weapons aimed at people, hate symbols, drugs, or obscene gestures/text. ' +
  'phone_related=true if it shows a phone, tablet, smartwatch, earphones, speaker, charger, cable, case, screen protector, spare part, ' +
  'any electronics accessory, its box, or a screenshot of one. ' +
  'Ordinary objects (keyboards, devices, tools, products, streets, shops, rooms, text) are NOT inappropriate.';

const signPrompt = (name) =>
  `A phone shop is registering. The owner typed the shop name: "${name.replace(/"/g, "'")}". This photo should be the shop's storefront sign. ` +
  'Reply ONLY with JSON: {"inappropriate":bool,"is_shop_sign":bool,"phone_or_electronics_shop":bool,"sign_text":string,"name_matches":bool}. ' +
  'inappropriate=true ONLY for nudity, sexual or suggestive content, gore, violence, hate symbols, drugs, or obscene gestures/text; ' +
  'ordinary objects (keyboards, devices, products, streets, rooms) are NOT inappropriate. ' +
  'is_shop_sign=true only for a real photo of a physical shop sign/storefront (not a screenshot, drawing, or a sign on a screen). ' +
  'phone_or_electronics_shop=true if the sign shows it sells or repairs phones, electronics, or accessories. ' +
  'sign_text = the main shop name written on the sign (keep the original language). ' +
  'name_matches=true if the typed name and the sign name refer to the same shop, allowing Arabic/English translation or transliteration and small spelling differences.';

function toBase64(buf) {
  const bytes = new Uint8Array(buf);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

// Picks a mid-size version of a Telegram photo (enough detail, small download).
function pickPhoto(photos) {
  const fit = photos.filter((p) => !p.width || Math.max(p.width, p.height) <= 1280);
  return (fit.length ? fit[fit.length - 1] : photos[0]).file_id;
}

// Returns the parsed JSON verdict, or null if the check could not run.
// Background work after the webhook reply is cut off after ~30 s, so every AI call has a time limit
// and the person always gets an answer.
const withTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);

async function visionCheck(env, fileId, prompt, model = VISION_MODEL, timeoutMs = 12000) {
  if (!env.AI) return null;
  try {
    return await withTimeout(visionRun(env, fileId, prompt, model), timeoutMs);
  } catch (e) {
    console.log('vision error', e && e.stack);
    await alertAdmin(env, 'ai_vision', 'فحص الصور بالذكاء الاصطناعي ما يشتغل الحين. الصور ما تنرسل للمحلات لين يرجع، والعملاء ينطلب منهم يكتبون اسم القطعة.');
    return null;
  }
}

async function visionRun(env, fileId, prompt, model) {
  {
    const f = await tg(env, 'getFile', { file_id: fileId });
    if (!f || !f.ok) return null;
    const res = await fetch(`https://api.telegram.org/file/bot${env.BOT_TOKEN}/${f.result.file_path}`);
    const ext = (f.result.file_path.split('.').pop() || 'jpg').toLowerCase();
    const mime = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';
    const url = `data:${mime};base64,${toBase64(await res.arrayBuffer())}`;
    const out = await env.AI.run(model, {
      messages: [{ role: 'user', content: [{ type: 'text', text: prompt }, { type: 'image_url', image_url: { url } }] }],
      max_tokens: model === SIGN_MODEL ? 500 : 200, temperature: 0,
    });
    const raw = String(out?.response ?? out?.choices?.[0]?.message?.content ?? '');
    const m = raw.match(/\{[\s\S]*\}/);
    return m ? JSON.parse(m[0]) : null;
  }
}

async function counter(env, key) {
  const row = await env.DB.prepare('SELECT value FROM meta WHERE key = ?').bind(key).first();
  return row ? Number(row.value) || 0 : 0;
}
async function bump(env, key) {
  const n = (await counter(env, key)) + 1;
  await env.DB.prepare('INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)').bind(key, String(n)).run();
  return n;
}

// Audit log of key actions (signups, blocks, disputes, moderation). See /log.
const audit = (env, actor, action, target, detail = '') =>
  env.DB.prepare('INSERT INTO audit (at, actor, action, target, detail) VALUES (?, ?, ?, ?, ?)')
    .bind(now(), String(actor ?? ''), action, String(target ?? ''), String(detail).slice(0, 300)).run()
    .catch((e) => console.log('audit error', e && e.message));

// Phone numbers, links and @handles are not allowed in requests (no spam/ads through the network).
function hasContactOrLink(t) {
  const d = t.replace(/[٠-٩]/g, (x) => '٠١٢٣٤٥٦٧٨٩'.indexOf(x));
  return /(https?:\/\/|www\.|t\.me\/|wa\.me\/|\.com\b|\.sa\b)/i.test(d) || /(^|\s)@\w{4,}/.test(d) || /(?:\d[\s-]?){9,}/.test(d);
}

const TEXT_PROMPT =
  'Classify this short message sent to a phone-accessories marketplace bot (Arabic, Saudi dialect, or English). ' +
  'Reply ONLY with JSON: {"inappropriate":bool,"is_item_request":bool}. inappropriate=true for profanity, insults, sexual content, threats, hate, or harassment. ' +
  'Normal product names, prices, brands, and slang that is not offensive are fine. ' +
  'is_item_request=true if the message names or describes a product, part, accessory, device, or repair the person wants to find (even one word, e.g. a charger, a screen, a case). ' +
  'is_item_request=false for greetings only, small talk, questions about the bot or its staff, complaints, or account requests.\nMessage: ';

async function textCheck(env, text) {
  if (!env.AI) return null;
  try {
    const out = await withTimeout(env.AI.run(VISION_MODEL, { messages: [{ role: 'user', content: TEXT_PROMPT + JSON.stringify(text) }], max_tokens: 60, temperature: 0 }), 8000);
    const m = String(out?.response ?? out?.choices?.[0]?.message?.content ?? '').match(/\{[\s\S]*\}/);
    return m ? JSON.parse(m[0]) : null;
  } catch (e) {
    await alertAdmin(env, 'ai_text', 'فحص النصوص بالذكاء الاصطناعي ما يشتغل الحين (النصوص تمشي بدون فحص لين يرجع).');
    return null;
  }
}

// AI-detected offensive photo/text: warning, and after MAX_IMAGE_STRIKES the account is blocked.
async function giveStrike(env, msg, kind) {
  const chatId = msg.chat.id;
  if (isAdmin(env, chatId)) return send(env, chatId, `🧪 (أنت المدير) ${kind === 'صورة' ? 'الصورة' : 'الكلام'} انمسك كغير لائق وما انرسل لأحد. أي مستخدم ثاني ياخذ عليه إنذار، وبعد ${MAX_IMAGE_STRIKES} يتوقف حسابه.`);
  const n = await bump(env, `strike:${chatId}`);
  await audit(env, 'ai', 'strike', chatId, `${kind} ${n}/${MAX_IMAGE_STRIKES}`);
  const who = [msg.from?.first_name, msg.from?.last_name].filter(Boolean).join(' ') || chatId;
  if (n >= MAX_IMAGE_STRIKES && !isAdmin(env, chatId)) {
    await blockAccount(env, chatId);
    await send(env, env.ADMIN_ID, `⛔ حظر تلقائي: ${who} — ${chatId} أرسل محتوى غير لائق ${n} مرات (آخرها ${kind}). ما وصل لأي أحد.\nلفك الحظر: /unblock ${chatId}`);
    return send(env, chatId, '⛔ تم إيقاف حسابك بسبب تكرار إرسال محتوى غير لائق. لو تشوفه خطأ: /support', removeKb);
  }
  await send(env, env.ADMIN_ID, `🚫 محتوى غير لائق (${kind}) من ${who} — ${chatId} (إنذار ${n}/${MAX_IMAGE_STRIKES}). ما وصل لأي أحد.`);
  return send(env, chatId, `⚠️ ${kind === 'صورة' ? 'الصورة غير لائقة' : 'الكلام غير لائق'} وما أرسلناه لأحد. هذا إنذار ${n} من ${MAX_IMAGE_STRIKES}، وبعدها يتوقف الحساب.`);
}

// ---------- 2. alerts to the admin (throttled so one problem = one message per 30 min)
async function alertAdmin(env, key, text) {
  try {
    const k = `alert:${key}`;
    if (now() - (await counter(env, k)) < 1800) return;
    await env.DB.prepare('INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)').bind(k, String(now())).run();
    await send(env, env.ADMIN_ID, `🚨 تنبيه: ${text}`);
  } catch (e) { console.log('alert error', e && e.message); }
}

async function blockAccount(env, id) {
  const shop = await getShop(env, id);
  if (shop) await env.DB.prepare("UPDATE shops SET status = 'blocked' WHERE chat_id = ?").bind(id).run();
  else await env.DB.prepare("INSERT INTO shops (chat_id, name, status, created_at) VALUES (?, ?, 'blocked', ?)").bind(id, 'مستخدم محظور', now()).run();
  return shop;
}

// Arabic/Latin name normalization for duplicate detection.
function normName(t) {
  return String(t || '').toLowerCase()
    .replace(/[ً-ْـ]/g, '')
    .replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
    .replace(/(^|\s)(محل|محلات|مؤسسة|موسسه|shop|store)(?=\s|$)/g, ' ')
    .replace(/[^\p{L}\p{N}]/gu, '');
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

async function startShopSignup(env, msg, claim = false) {
  const chatId = msg.chat.id;
  if (await env.DB.prepare('SELECT 1 FROM meta WHERE key = ?').bind(`claim:${chatId}`).first()) {
    return send(env, chatId, 'عندك اعتراض قيد المراجعة عند الإدارة ⏳');
  }
  const shop = await getShop(env, chatId);
  if (shop && shop.status === 'active' && shop.phone) return send(env, chatId, SHOP_HELP);
  if (shop && shop.status === 'blocked') return send(env, chatId, 'ما نقدر نسجّل هالحساب. تواصل معنا لو فيه خطأ.');
  if ((await signupFails(env, chatId)).n >= MAX_SIGNUP_FAILS_PER_DAY) {
    return send(env, chatId, 'حاولت كثير اليوم. جرّب بكرة إن شاء الله.');
  }
  await setState(env, chatId, 'shop_name', { claim });
  if (claim) await send(env, chatId, 'محلك مسجّل باسم غيرك؟ بنتحقق إنك صاحبه بنفس خطوات التسجيل (رقمك، وصورة اللوحة، وموقعك المباشر من المحل)، وبعدها الإدارة تقرر.');
  return send(env, chatId, 'حياك 🌟 وش اسم المحل؟ (مثل: عالم الجوال - شارع الملك سعود)');
}

async function shopNameStep(env, msg, prev = {}) {
  const chatId = msg.chat.id;
  const name = (msg.text || '').trim();
  if (!name || name.length > 80 || name.startsWith('/')) return send(env, chatId, 'اكتب اسم المحل نص قصير لو سمحت.');
  await setState(env, chatId, 'shop_phone', { ...prev, name });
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
  await setState(env, chatId, 'shop_sign', { ...data, phone });
  return send(env, chatId, '📸 الحين صوّر لوحة المحل من برا (اللوحة اللي عليها اسم المحل) وأرسلها هنا. لازم تكون صورة حقيقية مو من النت.',
    { reply_markup: { keyboard: [[{ text: 'إلغاء' }]], resize_keyboard: true } });
}

async function shopSignStep(env, msg, data) {
  const chatId = msg.chat.id;
  if (!msg.photo) return send(env, chatId, 'أرسل صورة لوحة المحل (كصورة، مو ملف).');
  if (msg.forward_origin || msg.forward_date || msg.forward_from) return send(env, chatId, 'لا تحوّل صورة. صوّر اللوحة بنفسك وأرسلها.');
  const big = msg.photo[msg.photo.length - 1];
  const v = await signCheck(env, msg, data.name);
  if (!v) return send(env, chatId, 'ما قدرنا نفحص الصورة الحين. أرسلها مرة ثانية بعد شوي.');
  const d = { ...data, sign_file_id: big.file_id, sign_unique_id: big.file_unique_id || null, sign_text: String(v.sign_text || '').slice(0, 120) };
  if (v.inappropriate && (await confirmInappropriate(env, msg, VISION_MODEL))) return rejectSignup(env, msg, d, 'الصورة غير لائقة.', 'صورة لوحة غير لائقة');
  if (!v.is_shop_sign) return rejectSignup(env, msg, d, 'ما بانت لوحة محل في الصورة. صوّر لوحة المحل من برا وجرّب /shop مرة ثانية.', 'الصورة مو لوحة محل');
  if (!v.phone_or_electronics_shop) return rejectSignup(env, msg, d, 'اللوحة ما تبين إنه محل جوالات أو إلكترونيات.', `اللوحة مو محل جوالات («${d.sign_text}»)`);
  if (!v.name_matches) return rejectSignup(env, msg, d, `اسم المحل اللي كتبته ما يطابق اللوحة («${d.sign_text}»). اكتب الاسم زي ما هو على اللوحة وجرّب /shop.`, `الاسم ما يطابق اللوحة («${d.sign_text}»)`);

  // Same shop already registered by another account? -> dispute (owner decides), not auto-accept.
  const shops = (await env.DB.prepare("SELECT chat_id, name, sign_text, sign_unique_id FROM shops WHERE status = 'active' AND chat_id != ?").bind(chatId).all()).results;
  const keys = [normName(d.name), normName(d.sign_text)].filter(Boolean);
  const dup = shops.find((s) => (d.sign_unique_id && s.sign_unique_id === d.sign_unique_id) ||
    [normName(s.name), normName(s.sign_text)].some((k) => k && keys.includes(k)));
  if (dup) d.dupOf = dup.chat_id;

  await setState(env, chatId, 'shop_loc', d);
  return send(env, chatId, LIVE_LOC_HOWTO, { reply_markup: { keyboard: [[{ text: 'إلغاء' }]], resize_keyboard: true } });
}

// Sign photo check: the better Arabic reader first, the fast model if it is slow or down.
async function signCheck(env, msg, name) {
  await send(env, msg.chat.id, '⏳ لحظة، نفحص الصورة...');
  const f = pickPhoto(msg.photo);
  return (await visionCheck(env, f, signPrompt(name), SIGN_MODEL, 15000)) || (await visionCheck(env, f, signPrompt(name), VISION_MODEL, 9000));
}

// A strike or an "inappropriate" rejection needs a second model to agree (one model alone
// sometimes flags ordinary photos).
async function confirmInappropriate(env, msg, model) {
  const v2 = await visionCheck(env, pickPhoto(msg.photo), REQUEST_PHOTO_PROMPT, model, model === SIGN_MODEL ? 15000 : 9000);
  return !!(v2 && v2.inappropriate);
}

async function openDispute(env, msg, data) {
  const chatId = msg.chat.id;
  await audit(env, chatId, 'dispute_opened', data.dupOf, data.name);
  const old = await getShop(env, data.dupOf);
  await env.DB.prepare('INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)').bind(`claim:${chatId}`, JSON.stringify({ ...data, username: msg.from?.username || null, at: now() })).run();
  await clearState(env, chatId);
  await send(env, chatId, 'هالمحل مسجّل عندنا من حساب ثاني. رفعنا طلبك للإدارة تراجعه، وبنرد عليك قريب إن شاء الله.', removeKb);
  const line = (s, tag) => `${tag}: ${s.name}${s.username ? ' (@' + s.username + ')' : ''} — ${s.chat_id ?? chatId}\n📱 +${s.phone || '—'}\n📍 ${mapsLink(s) || '—'}${s.created_at ? '\n🗓 ' + new Date(s.created_at * 1000).toISOString().slice(0, 10) : ''}`;
  if (old && old.sign_file_id) await tg(env, 'sendPhoto', { chat_id: env.ADMIN_ID, photo: old.sign_file_id, caption: 'لوحة المسجّل الحالي' });
  if (data.sign_file_id) await tg(env, 'sendPhoto', { chat_id: env.ADMIN_ID, photo: data.sign_file_id, caption: 'لوحة صاحب الاعتراض' });
  return send(env, env.ADMIN_ID,
    `⚖️ اعتراض على محل مسجّل\n\n${line(old || { name: '?' , chat_id: data.dupOf }, '1️⃣ المسجّل الحالي')}\n\n${line({ ...data, username: msg.from?.username, chat_id: chatId }, '2️⃣ صاحب الاعتراض')}\n\nالاثنين عدّوا فحص الرقم والموقع واللوحة. مين صاحب المحل؟`,
    kb([[{ text: '1️⃣ أبقِ الحالي', callback_data: `dk:${chatId}` }, { text: '2️⃣ انقله للمعترض', callback_data: `dt:${chatId}` }]]));
}

async function activateShop(env, chatId, d, username) {
  await audit(env, chatId, 'shop_active', chatId, `${d.name} | +${d.phone} | ${d.sign_text || ''}`);
  await env.DB.prepare(`INSERT OR REPLACE INTO shops (chat_id, name, username, maps_url, lat, lon, status, created_at, phone, verified_at, sign_text, sign_file_id, sign_unique_id)
    VALUES (?, ?, ?, NULL, ?, ?, 'active', ?, ?, ?, ?, ?, ?)`)
    .bind(chatId, d.name, username, d.lat, d.lon, now(), d.phone, now(), d.sign_text || null, d.sign_file_id || null, d.sign_unique_id || null).run();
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

  if (data.dupOf) return openDispute(env, msg, { ...data, lat, lon });
  const username = msg.from && msg.from.username ? msg.from.username : null;
  await activateShop(env, chatId, { ...data, lat, lon }, username);
  await clearState(env, chatId);
  await send(env, chatId, `تم تفعيل محلك «${data.name}» 🎉 (تقدر توقف مشاركة الموقع الحين)\n\n${SHOP_HELP}`, removeKb);
  return send(env, env.ADMIN_ID,
    `🏪 محل جديد تفعّل تلقائيًا ✅\n${data.name}${username ? ' (@' + username + ')' : ''}\n📱 +${data.phone}\n` +
    `🪧 اللوحة: ${data.sign_text || '—'}\n📍 ${mapsLink({ lat, lon })} (${dist} م من مركز المنطقة)\nللحظر: /block ${chatId}`);
}

async function rejectSignup(env, msg, data, userText, reason) {
  const chatId = msg.chat.id;
  await audit(env, chatId, 'signup_rejected', chatId, `${data.name || ''} | ${reason}`);
  await clearState(env, chatId);
  await addSignupFail(env, chatId);
  await send(env, chatId, `⛔ ${userText}`, removeKb);
  const username = msg.from && msg.from.username ? msg.from.username : null;
  const loc = data.lat != null ? `\n📍 ${mapsLink(data)}` : '';
  return send(env, env.ADMIN_ID,
    `🚫 رفض تلقائي لتسجيل محل: ${reason}\n${data.name || ''}${username ? ' (@' + username + ')' : ''} — ${chatId}${data.phone ? '\n📱 +' + data.phone : ''}${loc}`);
}

// ---------------------------------------------------------------- shop self-service
async function reopenShop(env, chatId, me) {
  if (me.asleep === 2) return send(env, chatId, 'محلك موقوف لين تجدد التحقق. ' + REVERIFY_HOWTO);
  await env.DB.prepare('UPDATE shops SET paused_until = NULL, asleep = 0 WHERE chat_id = ?').bind(chatId).run();
  await audit(env, chatId, 'shop_open', chatId);
  return send(env, chatId, '✅ رجعت تستقبل الطلبات.');
}

const REVERIFY_HOWTO = 'شارك «الموقع المباشر» وأنت داخل المحل: 📎 ← الموقع ← «مشاركة الموقع المباشر».';

async function reverifyStep(env, msg, me) {
  const chatId = msg.chat.id;
  if (msg.forward_origin || msg.forward_date || msg.forward_from || !msg.location.live_period) {
    return send(env, chatId, 'لازم «الموقع المباشر» من جوالك، مو موقع ثابت أو محوّل. ' + REVERIFY_HOWTO);
  }
  const { latitude: lat, longitude: lon } = msg.location;
  const zone = await getZone(env);
  const moved = me.lat != null ? distanceM(lat, lon, me.lat, me.lon) : 0;
  if (distanceM(lat, lon, zone.lat, zone.lon) > zone.radius || moved > REVERIFY_MAX_MOVE_M) {
    await audit(env, chatId, 'reverify_failed', chatId, `moved ${moved} m`);
    return send(env, chatId, `ما تطابق الموقع مع موقع محلك المسجّل (الفرق ${moved} م). أرسله وأنت داخل المحل. لو انتقل المحل لمكان ثاني: /support`);
  }
  await env.DB.prepare('UPDATE shops SET verified_at = ?, reverify_due = NULL, asleep = CASE WHEN asleep = 2 THEN 0 ELSE asleep END WHERE chat_id = ?').bind(now(), chatId).run();
  await audit(env, chatId, 'reverified', chatId);
  return send(env, chatId, '✅ تم تجديد التحقق، شكرًا! (تقدر توقف مشاركة الموقع الحين)');
}

async function renameNameStep(env, msg) {
  const chatId = msg.chat.id;
  const name = (msg.text || '').trim();
  if (!name || name.length > 80 || name.startsWith('/')) return send(env, chatId, 'اكتب الاسم الجديد نص قصير لو سمحت.');
  await setState(env, chatId, 'rename_sign', { name });
  return send(env, chatId, '📸 صوّر لوحة المحل اللي عليها الاسم الجديد وأرسلها هنا.');
}

async function renameSignStep(env, msg, data) {
  const chatId = msg.chat.id;
  if (!msg.photo) return send(env, chatId, 'أرسل صورة اللوحة (كصورة، مو ملف).');
  if (msg.forward_origin || msg.forward_date || msg.forward_from) return send(env, chatId, 'لا تحوّل صورة. صوّر اللوحة بنفسك.');
  const big = msg.photo[msg.photo.length - 1];
  const v = await signCheck(env, msg, data.name);
  if (!v) return send(env, chatId, 'ما قدرنا نفحص الصورة الحين. أرسلها مرة ثانية بعد شوي.');
  const signText = String(v.sign_text || '').slice(0, 120);
  const fail = async (why) => { await clearState(env, chatId); await audit(env, chatId, 'rename_rejected', chatId, `${data.name} | ${why}`); return send(env, chatId, `⛔ ${why} ما تغيّر الاسم.`); };
  if ((v.inappropriate && (await confirmInappropriate(env, msg, VISION_MODEL))) || !v.is_shop_sign || !v.phone_or_electronics_shop) return fail('الصورة ما تبين لوحة محل جوالات.');
  if (!v.name_matches) return fail(`الاسم الجديد ما يطابق اللوحة («${signText}»).`);
  const others = (await env.DB.prepare("SELECT name, sign_text, sign_unique_id FROM shops WHERE status = 'active' AND chat_id != ?").bind(chatId).all()).results;
  const keys = [normName(data.name), normName(signText)].filter(Boolean);
  if (others.some((s) => (big.file_unique_id && s.sign_unique_id === big.file_unique_id) || [normName(s.name), normName(s.sign_text)].some((k) => k && keys.includes(k)))) {
    return fail('هالاسم مسجّل لمحل ثاني.');
  }
  const old = await getShop(env, chatId);
  await env.DB.prepare('UPDATE shops SET name = ?, sign_text = ?, sign_file_id = ?, sign_unique_id = ? WHERE chat_id = ?')
    .bind(data.name, signText, big.file_id, big.file_unique_id || null, chatId).run();
  await clearState(env, chatId);
  await audit(env, chatId, 'renamed', chatId, `${old.name} -> ${data.name}`);
  await send(env, env.ADMIN_ID, `✏️ محل غيّر اسمه (بعد فحص اللوحة): «${old.name}» ← «${data.name}» — ${chatId}`);
  return send(env, chatId, `✅ صار اسم محلك «${data.name}».`);
}

// ---------------------------------------------------------------- support (user -> admin)
const MAX_SUPPORT_PER_DAY = 10;
// Support stays open (until /cancel, another command, or STATE_TTL_SEC of silence) so follow-up
// messages also reach the admin instead of becoming requests to the shops.
async function supportStep(env, msg, data = {}) {
  const chatId = msg.chat.id;
  const body = (msg.text || msg.caption || '').trim().slice(0, 1500);
  if (!body) return send(env, chatId, 'أرسل رسالتك كنص لو سمحت. ولما تخلص: /cancel');
  const key = `support:${chatId}:${new Date().toISOString().slice(0, 10)}`;
  if ((await counter(env, key)) >= MAX_SUPPORT_PER_DAY) {
    await clearState(env, chatId);
    return send(env, chatId, 'وصلنا منك رسائل كثيرة اليوم، بنرد عليها إن شاء الله.', removeKb);
  }
  await bump(env, key);
  const n = (data.n || 0) + 1;
  await setState(env, chatId, 'support', { n });
  const shop = await getShop(env, chatId);
  const who = [msg.from?.first_name, msg.from?.last_name].filter(Boolean).join(' ') || chatId;
  const r = await send(env, env.ADMIN_ID,
    `📨 رسالة دعم من ${who}${msg.from?.username ? ' (@' + msg.from.username + ')' : ''} — ${chatId}${shop ? `\n🏪 ${shop.name} (${shop.status})` : ''}\n\n${body}\n\n↩️ للرد: اضغط «رد» على هالرسالة واكتب ردك.`);
  if (r && r.ok && r.result) await setMeta(env, `sup_msg:${r.result.message_id}`, chatId);
  await setMeta(env, 'last_support_from', chatId);
  if (n === 1) return send(env, chatId, 'وصلت رسالتك للإدارة ✅ تقدر تكمل كتابة هنا وتوصلهم، ولما تخلص أرسل /cancel');
  return send(env, chatId, 'وصلت ✅');
}

const setMeta = (env, key, value) =>
  env.DB.prepare('INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)').bind(key, String(value)).run();

// Which account a replied-to admin message belongs to (support message the admin is answering).
async function supportTarget(env, replied) {
  const row = await env.DB.prepare('SELECT value FROM meta WHERE key = ?').bind(`sup_msg:${replied.message_id}`).first();
  if (row) return Number(row.value);
  const m = (replied.text || '').match(/^📨 رسالة دعم .*? — (\d+)/);
  return m ? Number(m[1]) : null;
}

async function adminReply(env, adminId, to, text) {
  const r = await send(env, to, `📩 رد من الإدارة:\n${text.trim()}\n\n(للرد اضغط «رد» على هالرسالة)`);
  await audit(env, adminId, 'support_reply', to, text);
  return send(env, adminId, r && r.ok ? 'وصل الرد ✅' : 'ما وصل الرد (يمكن الحساب قافل البوت).');
}

// ---------- delete my account (user's own request)
async function deleteAccount(env, chatId, who) {
  const db = env.DB;
  const shop = await getShop(env, chatId);
  await db.prepare('DELETE FROM offers WHERE shop_id = ? OR request_id IN (SELECT id FROM requests WHERE customer_id = ?)').bind(chatId, chatId).run();
  await db.prepare('DELETE FROM requests WHERE customer_id = ?').bind(chatId).run();
  await db.prepare('DELETE FROM state WHERE chat_id = ?').bind(chatId).run();
  for (const k of ['last_req', 'signup_fail', 'claim']) await db.prepare('DELETE FROM meta WHERE key = ?').bind(`${k}:${chatId}`).run();
  await db.prepare('DELETE FROM meta WHERE key LIKE ?').bind(`support:${chatId}:%`).run();
  if (shop && shop.status === 'blocked') {
    // A blocked account keeps only the block itself, so deleting can't be used to get around it.
    await db.prepare(`UPDATE shops SET name = 'مستخدم محظور', username = NULL, maps_url = NULL, lat = NULL, lon = NULL, phone = NULL,
      sign_text = NULL, sign_file_id = NULL, sign_unique_id = NULL WHERE chat_id = ?`).bind(chatId).run();
  } else if (shop) {
    await db.prepare('DELETE FROM shops WHERE chat_id = ?').bind(chatId).run();
  }
  await audit(env, chatId, 'account_deleted', chatId, shop ? 'shop' : 'customer');
  await send(env, env.ADMIN_ID, `🗑 ${who} — ${chatId} حذف حسابه وبياناته${shop && shop.status !== 'blocked' ? ` (كان محل: ${shop.name})` : ''}.`);
}

// ---------------------------------------------------------------- requests
const GREETING = /^(هاي|هلا|هلا والله|اهلا|أهلا|مرحبا|مرحبًا|السلام عليكم|السلام عليكم ورحمة الله|سلام|صباح الخير|مساء الخير|hi|hello|hey)[\s!.،؟?]*$/i;
const NOT_ITEM_REPLY =
  'هلا 👋 أنا أسأل محلات الجوالات عن القطعة اللي تدوّرها.\n' +
  'اكتب اسمها (مثل: شاحن آيفون 20 واط) أو أرسل صورتها.\n' +
  'ولو عندك سؤال أو مشكلة للإدارة: /support';

async function createRequest(env, msg) {
  const chatId = msg.chat.id;
  const photo = msg.photo ? msg.photo[msg.photo.length - 1].file_id : null;
  const text = ((msg.caption || msg.text || '')).trim().slice(0, 500);
  if (!photo && text.length < 2) return send(env, chatId, 'اكتب اسم القطعة بشكل أوضح أو أرسل صورتها.');
  if (!photo && GREETING.test(text)) return send(env, chatId, NOT_ITEM_REPLY);

  // Rate limits: no flooding the shops.
  if (!isAdmin(env, chatId)) {
    const last = await counter(env, `last_req:${chatId}`);
    if (now() - last < REQUEST_COOLDOWN_SEC) return send(env, chatId, 'لحظة 🙏 انتظر شوي قبل الطلب الجاي.');
    const today = (await env.DB.prepare('SELECT COUNT(*) AS c FROM requests WHERE customer_id = ? AND created_at > ?').bind(chatId, now() - 86400).first()).c;
    if (today >= MAX_REQUESTS_PER_DAY) return send(env, chatId, `وصلت الحد اليومي (${MAX_REQUESTS_PER_DAY} طلبات). جرّب بكرة إن شاء الله.`);
  }

  // Text: no phone numbers/links/handles; AI checks for offensive content.
  if (text) {
    if (hasContactOrLink(text)) return send(env, chatId, 'اكتب اسم القطعة بس، بدون أرقام جوال أو روابط أو معرّفات 🙏');
    const t = await textCheck(env, text);
    if (t && t.inappropriate) return giveStrike(env, msg, 'نص');
    if (!photo && t && t.is_item_request === false) return send(env, chatId, NOT_ITEM_REPLY);
  }

  // Every photo is checked by AI before it reaches any shop.
  if (photo) {
    const v = await visionCheck(env, pickPhoto(msg.photo), REQUEST_PHOTO_PROMPT);
    if (!v) return send(env, chatId, 'ما قدرنا نفحص الصورة الحين 🙏 اكتب اسم القطعة بدالها، أو أرسل الصورة بعد شوي.');
    if (v.inappropriate) {
      if (await confirmInappropriate(env, msg, SIGN_MODEL)) return giveStrike(env, msg, 'صورة');
      return send(env, chatId, 'ما قدرنا نتأكد من الصورة 🤔 اكتب اسم القطعة بدالها، أو صوّرها بشكل أوضح.');
    }
    if (!v.phone_related) return send(env, chatId, 'الصورة ما يبان فيها قطعة جوال أو إكسسوار 🤔 أرسل صورة القطعة نفسها، أو اكتب اسمها.');
  }

  const requester = await getShop(env, chatId);
  const fromShop = requester && requester.status === 'active' ? 1 : 0;
  const name = [msg.from?.first_name, msg.from?.last_name].filter(Boolean).join(' ') || null;

  await env.DB.prepare('INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)').bind(`last_req:${chatId}`, String(now())).run();
  const res = await env.DB.prepare('INSERT INTO requests (customer_id, customer_name, from_shop, text, photo_file_id, created_at) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(chatId, name, fromShop, text || null, photo, now()).run();
  const reqId = res.meta.last_row_id;

  const shops = (await env.DB.prepare(`SELECT chat_id FROM shops WHERE ${RECEIVING} AND chat_id != ?`).bind(now(), chatId).all()).results;
  const caption = `🔎 طلب #${reqId}${fromShop ? ' (من محل زميل)' : ''}\n${text || '(القطعة في الصورة)'}\n\nعندك؟`;
  const rows = [[{ text: '✅ عندي', callback_data: `y:${reqId}` }, { text: '❌ ما عندي', callback_data: `n:${reqId}` }]];
  if (photo) rows.push([{ text: '🚩 إخفاء الصورة', callback_data: `h:${reqId}` }]);
  const buttons = kb(rows);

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
  const num = Number((price.replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).match(/\d+(\.\d+)?/) || [])[0]);
  if (!num || num > MAX_PRICE_SAR) return send(env, chatId, 'اكتب السعر برقم واضح بالريال (مثل: 35 ريال).', { reply_markup: { force_reply: true } });
  if (hasContactOrLink(price)) return send(env, chatId, 'اكتب السعر وملاحظة قصيرة بس، بدون أرقام جوال أو روابط.', { reply_markup: { force_reply: true } });
  const t = await textCheck(env, price);
  if (t && t.inappropriate) { await clearState(env, chatId); return giveStrike(env, msg, 'نص'); }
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
    `✅ لقيناها! طلب #${reqId}\n🏪 ${shop.name}\n💰 ${price}${link ? '\n📍 ' + link : ''}${contact}\n\nقل لهم إنك جاي من «وين احصل للجوالات»`);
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

  if (action === 'del') {
    await clearButtons();
    if (!id) { await answer('تمام'); return send(env, chatId, 'ما حذفنا شي 👍'); }
    await answer('تم');
    const who = [cq.from.first_name, cq.from.last_name].filter(Boolean).join(' ') || chatId;
    await deleteAccount(env, chatId, who);
    return send(env, chatId, 'تم حذف حسابك وبياناتك ✅ لو حبيت ترجع، أرسل أي رسالة أو /shop للمحلات.', removeKb);
  }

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

  if (action === 'cl') {
    const me = await getShop(env, chatId);
    if (!me || me.status !== 'active') { await answer(''); return; }
    const until = id > 0 ? now() + id * 60 : 9999999999;
    await env.DB.prepare('UPDATE shops SET paused_until = ? WHERE chat_id = ?').bind(until, chatId).run();
    await audit(env, chatId, 'shop_close', chatId, id ? `${id} min` : 'until open');
    await clearButtons();
    await answer('تم');
    return send(env, chatId, id > 0 ? `⏸ وقفنا الطلبات ${id >= 60 ? id / 60 + ' ساعة' : id + ' دقيقة'}، وبعدها ترجع تلقائي. /open يرجّعها قبل.` : '⏸ وقفنا الطلبات لين ترسل /open');
  }
  if (action === 'wk') {
    const me = await getShop(env, chatId);
    await clearButtons();
    await answer('');
    if (me && me.status === 'active') return reopenShop(env, chatId, me);
    return;
  }

  if (action === 'h') {
    // Hides the photo for this shop only. Nobody gets blocked by shop flags.
    await audit(env, chatId, 'hide_photo', id);
    if (cq.message) await tg(env, 'deleteMessage', { chat_id: cq.message.chat.id, message_id: cq.message.message_id });
    await answer('انخفت الصورة عندك');
    return;
  }

  if ((action === 'dk' || action === 'dt') && isAdmin(env, chatId)) {
    const row = await env.DB.prepare('SELECT value FROM meta WHERE key = ?').bind(`claim:${id}`).first();
    if (!row) { await answer('الاعتراض انتهى'); await clearButtons(); return; }
    const c = JSON.parse(row.value);
    await env.DB.prepare('DELETE FROM meta WHERE key = ?').bind(`claim:${id}`).run();
    await clearButtons();
    await audit(env, chatId, action === 'dk' ? 'dispute_keep' : 'dispute_transfer', id, c.name);
    if (action === 'dk') {
      await answer('بقى الحالي');
      await send(env, id, `بعد المراجعة، محل «${c.name}» يبقى مع المسجّل الحالي. لو عندك إثبات: /support`);
      return send(env, chatId, `1️⃣ أبقيت المسجّل الحالي لـ «${c.name}».`);
    }
    const old = await getShop(env, c.dupOf);
    if (old) await env.DB.prepare("UPDATE shops SET status = 'blocked' WHERE chat_id = ?").bind(c.dupOf).run();
    await activateShop(env, id, c, c.username || null);
    await answer('تم النقل');
    await send(env, id, `تم تفعيل محلك «${c.name}» 🎉\n\n${SHOP_HELP}`);
    if (old) await send(env, c.dupOf, `تم إيقاف تسجيل «${old.name}» بعد مراجعة اعتراض من صاحب المحل. لو تشوفه خطأ: /support`);
    return send(env, chatId, `2️⃣ نقلت «${c.name}» لصاحب الاعتراض، وأوقفت الحساب القديم.`);
  }

  if (action === 'f1' || action === 'f0') {
    const req = await getRequest(env, id);
    if (!req || req.customer_id !== chatId || req.outcome) { await answer(''); await clearButtons(); return; }
    await env.DB.prepare("UPDATE requests SET outcome = ?, status = 'closed' WHERE id = ?")
      .bind(action === 'f1' ? 'bought' : 'not_found', id).run();
    // Shops that said «عندي» but the customer didn't find it: a point shown to the admin only. Never blocks.
    if (action === 'f0') {
      await env.DB.prepare('UPDATE shops SET misses = COALESCE(misses, 0) + 1 WHERE chat_id IN (SELECT shop_id FROM offers WHERE request_id = ? AND available = 1)').bind(id).run();
    }
    await clearButtons();
    await answer('شكرًا');
    return send(env, chatId, action === 'f1' ? 'الله يهنيك فيها 🎉 شكرًا لاستخدامك «وين احصل للجوالات»' : 'نعتذر 🙏 بنحاول نكبّر الشبكة عشان نلقاها لك المرة الجاية.');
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
async function missesReport(db) {
  const rows = (await db.prepare(`SELECT s.name, s.misses, (SELECT COUNT(*) FROM offers o WHERE o.shop_id = s.chat_id AND o.available = 1) AS yes
    FROM shops s WHERE COALESCE(s.misses, 0) > 0 ORDER BY s.misses DESC LIMIT 5`).all()).results;
  if (!rows.length) return '';
  return '\n\n⚠️ قالوا «عندي» والعميل ما لقاها (لك بس):\n' + rows.map((r) => `• ${r.name}: ${r.misses} من ${r.yes}`).join('\n');
}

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
    const shops = (await db.prepare(`SELECT SUM(${RECEIVING}) AS a, SUM(status='pending') AS p FROM shops`).bind(now()).first());
    const avg = (await db.prepare(`SELECT AVG(first - r.created_at) AS s FROM requests r
        JOIN (SELECT request_id, MIN(created_at) AS first FROM offers WHERE available = 1 GROUP BY request_id) f ON f.request_id = r.id`).first()).s;
    const responsive = (await db.prepare('SELECT COUNT(DISTINCT shop_id) AS c FROM offers WHERE created_at > ?').bind(now() - 7 * 86400).first()).c;
    const total = r.total || 0;
    await send(env, chatId,
      `📊 الأرقام\nالطلبات: ${total} (آخر 7 أيام: ${r.last7 || 0})\n` +
      `لقيناها: ${found} (${total ? Math.round(100 * found / total) : 0}%)\n` +
      `العميل أكّد إنه اشترى: ${r.bought || 0}\n` +
      `متوسط وقت أول رد: ${avg ? Math.round(avg / 60) + ' دقيقة' : '—'}\n` +
      `المحلات: ${shops.a || 0} تستقبل الحين، ${shops.p || 0} ينتظر التفعيل\n` +
      `محلات ردّت آخر 7 أيام: ${responsive}` + (await missesReport(db)));
    return true;
  }
  if (text === '/shops') {
    const rows = (await db.prepare(`SELECT s.*, (SELECT COUNT(*) FROM offers o WHERE o.shop_id = s.chat_id) AS replies
      FROM shops s ORDER BY status, created_at`).all()).results;
    if (!rows.length) { await send(env, chatId, 'ما فيه محلات مسجّلة للحين. أرسل للمحلات رابط البوت مع /shop'); return true; }
    const icon = (s) => s.status !== 'active' ? (s.status === 'pending' ? '🟡' : '🔴') : !s.phone ? '⚠️' : s.asleep ? '💤' : s.paused_until > now() ? '⏸' : '🟢';
    const lines = rows.map((s) => `${icon(s)} ${s.name} — ${s.replies} رد${s.misses ? ` (${s.misses} ما صدقت)` : ''} — ${s.chat_id}${s.phone ? ' — +' + s.phone : ''}`);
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
      if (shop.phone) await db.prepare("UPDATE shops SET status = 'active' WHERE chat_id = ?").bind(id).run();
      else await db.prepare('DELETE FROM shops WHERE chat_id = ?').bind(id).run(); // was a blocked customer, not a shop
      await db.prepare('DELETE FROM meta WHERE key = ?').bind(`strike:${id}`).run();
      await audit(env, chatId, 'unblock', id);
      await send(env, chatId, `✅ فكّيت الحظر: ${shop.name}`);
      return true;
    }
    await blockAccount(env, id);
    await audit(env, chatId, 'block', id);
    await send(env, chatId, `⛔ حظرت: ${shop ? shop.name : id}`);
    return true;
  }
  if (text === '/log') {
    const rows = (await db.prepare('SELECT * FROM audit ORDER BY id DESC LIMIT 25').all()).results;
    const t = (x) => new Date((x + 3 * 3600) * 1000).toISOString().slice(5, 16).replace('T', ' ');
    await send(env, chatId, rows.length ? rows.map((r) => `${t(r.at)} ${r.action} ${r.target} ${r.detail || ''}`).join('\n').slice(0, 4000) : 'السجل فاضي.');
    return true;
  }
  if (text.startsWith('/reply')) {
    // /reply 123 نص  |  /reply 123  |  /reply نص (آخر رسالة دعم)  |  /reply
    const m = text.match(/^\/reply(?:\s+(\d{5,}))?(?:\s+([\s\S]+))?$/);
    const last = await env.DB.prepare("SELECT value FROM meta WHERE key = 'last_support_from'").first();
    const to = m && m[1] ? Number(m[1]) : last ? Number(last.value) : null;
    if (!to) { await send(env, chatId, 'ما وصلتك رسائل دعم للحين.'); return true; }
    if (m && m[2]) { await adminReply(env, chatId, to, m[2]); return true; }
    await setState(env, chatId, 'admin_reply', { to });
    const who = await getShop(env, to);
    await send(env, chatId, `اكتب ردك على ${who ? who.name + ' — ' : ''}${to}:\n(أو اضغط «رد» على رسالة الدعم نفسها)`);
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
  await legacyNotice(env);
  await dailyJobs(env);
}

// Shops registered before verification existed: tell them once to verify (they stop receiving until then).
async function legacyNotice(env) {
  if (await env.DB.prepare("SELECT 1 FROM meta WHERE key = 'legacy_notice_v1'").first()) return;
  await setMeta(env, 'legacy_notice_v1', '1');
  const rows = (await env.DB.prepare("SELECT chat_id FROM shops WHERE status = 'active' AND phone IS NULL").all()).results;
  for (const r of rows) await send(env, r.chat_id, LEGACY_NOTICE);
  if (rows.length) await send(env, env.ADMIN_ID, `⚠️ ${rows.length} محل مسجّل قبل نظام التأكيد. وقفت عنهم الطلبات لين يأكدون بـ /shop (وصلتهم رسالة).`);
}

const riyadh = (t = now()) => new Date((t + 3 * 3600) * 1000);

// Runs once a day after 8 AM Riyadh time: sleepy shops, re-verification, morning summary.
async function dailyJobs(env, force = false) {
  const r = riyadh();
  const key = `daily:${r.toISOString().slice(0, 10)}`;
  if (!force && (r.getUTCHours() < 8 || await env.DB.prepare('SELECT 1 FROM meta WHERE key = ?').bind(key).first())) return;
  await env.DB.prepare('INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)').bind(key, String(now())).run();
  const db = env.DB, day = 86400;

  // 3. shops that got requests for 14 days but never answered -> stop sending, with a button to come back
  const since = now() - INACTIVE_AFTER_DAYS * day;
  const gotRequests = (await db.prepare('SELECT COUNT(*) AS c FROM requests WHERE created_at > ?').bind(since).first()).c;
  let slept = 0;
  if (gotRequests > 0) {
    const idle = (await db.prepare(`SELECT chat_id, name FROM shops WHERE status = 'active' AND COALESCE(asleep, 0) = 0 AND created_at < ?
      AND NOT EXISTS (SELECT 1 FROM offers o WHERE o.shop_id = shops.chat_id AND o.created_at > ?)`).bind(since, since).all()).results;
    for (const s of idle) {
      await db.prepare('UPDATE shops SET asleep = 1 WHERE chat_id = ?').bind(s.chat_id).run();
      await audit(env, 'system', 'shop_sleep', s.chat_id, s.name);
      await send(env, s.chat_id, `💤 وقفنا إرسال الطلبات لمحلك لأنك ما رديت على أي طلب من ${INACTIVE_AFTER_DAYS} يوم. تبي ترجع؟`,
        kb([[{ text: '✅ رجّعني', callback_data: 'wk:0' }]]));
      slept++;
    }
  }

  // 6. re-verify location every 90 days (7 days to do it, then paused until done)
  const due = (await db.prepare(`SELECT chat_id FROM shops WHERE status = 'active' AND reverify_due IS NULL AND COALESCE(verified_at, created_at) < ?`)
    .bind(now() - REVERIFY_EVERY_DAYS * day).all()).results;
  for (const s of due) {
    await db.prepare('UPDATE shops SET reverify_due = ? WHERE chat_id = ?').bind(now() + REVERIFY_GRACE_DAYS * day, s.chat_id).run();
    await send(env, s.chat_id, `🔄 تجديد التحقق (كل 3 شهور): ${REVERIFY_HOWTO}\nعندك ${REVERIFY_GRACE_DAYS} أيام، وبعدها تتوقف الطلبات لين تجدده.`);
  }
  const late = (await db.prepare("SELECT chat_id, name FROM shops WHERE status = 'active' AND reverify_due < ? AND COALESCE(asleep, 0) != 2").bind(now()).all()).results;
  for (const s of late) {
    await db.prepare('UPDATE shops SET asleep = 2 WHERE chat_id = ?').bind(s.chat_id).run();
    await audit(env, 'system', 'reverify_late', s.chat_id, s.name);
    await send(env, s.chat_id, `⏸ وقفنا الطلبات لمحلك لين تجدد التحقق. ${REVERIFY_HOWTO}`);
  }

  // 2. morning summary for the admin (last 24h)
  const d = now() - day;
  const n = async (sql, ...a) => (await db.prepare(sql).bind(...a).first()).c || 0;
  const ev = async (action) => n('SELECT COUNT(*) AS c FROM audit WHERE action = ? AND at > ?', action, d);
  const reqs = await n('SELECT COUNT(*) AS c FROM requests WHERE created_at > ?', d);
  const found = await n('SELECT COUNT(DISTINCT o.request_id) AS c FROM offers o JOIN requests r ON r.id = o.request_id WHERE o.available = 1 AND r.created_at > ?', d);
  await send(env, env.ADMIN_ID,
    `☀️ ملخص أمس\nطلبات: ${reqs} (لقينا ${found})\nمحلات جديدة: ${await ev('shop_active')}، ورفض تلقائي: ${await ev('signup_rejected')}\n` +
    `اعتراضات: ${await ev('dispute_opened')}، وإنذارات محتوى: ${await ev('strike')}، وحظر: ${await ev('block')}\n` +
    `محلات توقفت لعدم الرد: ${slept}، وتأخرت بتجديد التحقق: ${late.length}`);
}

const BOT_COMMANDS = [
      { command: 'start', description: 'البداية' },
      { command: 'shop', description: 'سجّل محلك' },
      { command: 'help', description: 'المساعدة' },
      { command: 'support', description: 'تواصل مع الإدارة' },
      { command: 'claim', description: 'محلي مسجّل باسم غيري' },
      { command: 'close', description: 'للمحل: وقف الطلبات مؤقتًا' },
      { command: 'open', description: 'للمحل: رجّع الطلبات' },
      { command: 'delete', description: 'حذف حسابي وبياناتي' },
      { command: 'cancel', description: 'إلغاء' },
];

const BOT_NAME = 'وين احصل للجوالات';

// Sets the bot's display name once; retried on the next run if Telegram refuses (e.g. rate limit).
async function ensureBotName(env) {
  const key = 'bot_name_v1';
  if (await env.DB.prepare('SELECT 1 FROM meta WHERE key = ?').bind(key).first()) return;
  const r = await tg(env, 'setMyName', { name: BOT_NAME });
  if (r && r.ok) await env.DB.prepare("INSERT OR REPLACE INTO meta (key, value) VALUES (?, '1')").bind(key).run();
}

async function ensureWebhook(env) {
  if (!env.BOT_TOKEN || !env.PUBLIC_URL) return { ok: false, reason: 'BOT_TOKEN or PUBLIC_URL missing' };
  const want = `${env.PUBLIC_URL.replace(/\/$/, '')}/webhook`;
  const info = await tg(env, 'getWebhookInfo', {});
  if (info && info.ok && info.result.last_error_date && now() - info.result.last_error_date < 3600) {
    await alertAdmin(env, 'webhook', `تيليجرام ما قدر يوصل للبوت: ${info.result.last_error_message || ''}`);
  }
  if (info && info.ok && info.result.url === want) {
    if (!(await env.DB.prepare("SELECT 1 FROM meta WHERE key = 'commands_v3'").first())) {
      await tg(env, 'setMyCommands', { commands: BOT_COMMANDS });
      await env.DB.prepare("INSERT OR REPLACE INTO meta (key, value) VALUES ('commands_v3', '1')").run();
    }
    await ensureBotName(env);
    return { ok: true, already: true };
  }
  const r = await tg(env, 'setWebhook', {
    url: want, secret_token: env.WEBHOOK_SECRET, allowed_updates: ['message', 'callback_query'], drop_pending_updates: true,
  });
  if (r && r.ok) {
    await tg(env, 'setMyCommands', { commands: BOT_COMMANDS });
    await ensureBotName(env);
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
    AI: env.AI,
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
      ctx.waitUntil(handleUpdate(env, update).catch(async (e) => {
        console.log('handler error', e && e.stack);
        await alertAdmin(env, 'handler', `خطأ في البوت: ${String(e && e.message).slice(0, 200)}`);
      }));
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
    ctx.waitUntil(runScheduled(env).catch(async (e) => {
      console.log('scheduled error', e && e.stack);
      await alertAdmin(env, 'scheduled', `خطأ في المهام المجدولة: ${String(e && e.message).slice(0, 200)}`);
    }));
  },
};

export { handleUpdate, runScheduled, withDefaults, maybeRunScheduled, dailyJobs };
