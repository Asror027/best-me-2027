// Rejani index.html ichidan oladi va botdan eslatma yuboradi.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash, createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
const { BOT_TOKEN, SLOT = 'sinov', DRY } = process.env;
const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
const js = html.slice(html.indexOf('/* ---------- Reja'), html.indexOf("/* ---------- Ko‘rinish"));
const UZ = 5 * 36e5, now = Number(process.env.NOW || Date.now()), local = new Date(now + UZ);
const day = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()) / 864e5;
const app = new Function('window', 'Telegram', 'location', 'localStorage', js +
  '\nreturn {autoPlan,byPart,text,fmt,icon};')({}, undefined, { search: '' }, { getItem: () => null, setItem() {} });
// Toshkentda quyosh chiqishi (mahalliy vaqt, daqiqada)
export function sunrise(n) {
  const rad = Math.PI / 180, d = new Date(n * 864e5), N = Math.floor((d - Date.UTC(d.getUTCFullYear(), 0, 0)) / 864e5);
  const g = 2 * Math.PI / 365 * (N - 1 + .25);
  const eq = 229.18 * (.000075 + .001868 * Math.cos(g) - .032077 * Math.sin(g) - .014615 * Math.cos(2 * g) - .040849 * Math.sin(2 * g));
  const dec = .006918 - .399912 * Math.cos(g) + .070257 * Math.sin(g) - .006758 * Math.cos(2 * g) + .000907 * Math.sin(2 * g) - .002697 * Math.cos(3 * g) + .00148 * Math.sin(3 * g);
  const lat = 41.31 * rad, h = Math.acos(Math.cos(90.833 * rad) / (Math.cos(lat) * Math.cos(dec)) - Math.tan(lat) * Math.tan(dec)) / rad;
  return Math.round(720 - 4 * (69.28 + h) - eq + 300);
}
// Egasining chat raqami birinchi ishga tushganda aniqlanadi va kalit bilan shifrlab saqlanadi
async function owner() {
  const file = new URL('./chat.enc', import.meta.url), key = createHash('sha256').update('bm27' + BOT_TOKEN).digest();
  if (existsSync(file)) {
    const b = Buffer.from(readFileSync(file, 'utf8').trim(), 'base64'), d = createDecipheriv('aes-256-gcm', key, b.subarray(0, 12));
    d.setAuthTag(b.subarray(12, 28)); return d.update(b.subarray(28), undefined, 'utf8') + d.final('utf8');
  }
  const api = async m => (await fetch(`https://api.telegram.org/bot${BOT_TOKEN.trim()}/${m}`)).json();
  const me = await api('getMe');
  if (!me.ok) throw new Error(`Kalit noto‘g‘ri (${me.error_code}). Uzunligi ${BOT_TOKEN.length}, shakli ${/^\d+:[\w-]{30,}$/.test(BOT_TOKEN.trim()) ? 'to‘g‘ri' : 'xato'}`);
  console.log('Bot: @' + me.result.username);
  if (me.result.username !== 'BestMe2027Bot') throw new Error('Bu boshqa botning kaliti');
  const j = await api('getUpdates');
  console.log('getUpdates:', j.ok, j.error_code || '', j.description || '', (j.result || []).length, 'ta yangilanish');
  const m = (j.result || []).map(u => u.message).find(m => m && m.chat.type === 'private' && m.text?.startsWith('/start'));
  if (!m) throw new Error('Botga /start yuborilmagan');
  const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', key, iv), e = Buffer.concat([c.update(String(m.chat.id), 'utf8'), c.final()]);
  writeFileSync(file, Buffer.concat([iv, c.getAuthTag(), e]).toString('base64') + '\n');
  return m.chat.id;
}
const hm = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
const AT = { bomdod: sunrise(day) - 60, ertalab: 480, kunduzi: 780, kechqurun: 1110, yakun: 1395 };
const parts = app.byPart(app.autoPlan(day)), list = l => l.map(i => app.icon(i) + ' ' + app.text(i, day)).join('\n');
const MSG = {
  bomdod: () => `🌙 Bomdod vaqti. Quyosh ${hm(sunrise(day))} da chiqadi.\n\nTuring, birinchi zarba sizniki!`,
  ertalab: () => `☀️ Ertalabki vazifalar\n\n${list(parts[0].filter(i => i !== 0))}`,
  kunduzi: () => `⚡️ Kunduzgi vazifalar\n\n${list(parts[1])}`,
  kechqurun: () => `🌆 Kechki vazifalar\n\n${list(parts[2])}`,
  yakun: () => `🏁 Kunni yoping. Bajarganlaringizni belgilang, boss kutyapti.`,
  sinov: () => `✅ Eslatmalar ulandi.\n\nBomdod: quyosh chiqishidan 1 soat oldin (bugun ${hm(AT.bomdod)})\nErtalab 08:00, kunduzi 13:00, kechqurun 18:30, yakun 23:15`,
};
if (!MSG[SLOT]) throw new Error('Noma’lum qism');
const body = { text: MSG[SLOT](), reply_markup: { inline_keyboard: [[{ text: 'Ilovani ochish', web_app: { url: 'https://asror027.github.io/best-me-2027/' } }]] } };
if (DRY) { console.log(app.fmt(day), SLOT, AT[SLOT] ? hm(AT[SLOT]) : '', '\n' + body.text + '\n'); }
else {
  if (!BOT_TOKEN) throw new Error('BOT_TOKEN kiritilmagan');
  body.chat_id = await owner();
  if (SLOT !== 'sinov') { const wait = AT[SLOT] * 6e4 - (now + UZ - day * 864e5); if (wait > 130 * 6e4) throw new Error('Juda erta'); if (wait < -90 * 6e4) { console.log('Juda kech, yuborilmadi'); process.exit(0) } if (wait > 0) await new Promise(r => setTimeout(r, wait)); }
  let ok = false;
  for (let i = 0; i < 4 && !ok; i++) {
    try { const r = await fetch(`https://api.telegram.org/bot${BOT_TOKEN.trim()}/sendMessage`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); ok = r.ok; if (!ok) console.log('Telegram javobi', r.status) }
    catch { console.log('Tarmoq xatosi') }
    if (!ok) await new Promise(r => setTimeout(r, 5000));
  }
  if (!ok) process.exit(1);
  console.log('Yuborildi');
}
