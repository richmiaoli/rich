// Rich夥伴村：填寫、審核、公開名單
// 貼到 script.google.com，部署成網頁應用程式（執行身分：我；存取權：任何人）
// 第一次開啟網址時，會自動建立試算表，並把審核頁連結寄到你的信箱
const SITE = 'https://imrich.tw/';
const HEAD = ['編號', '狀態', '名字', '縣市', '職業', '私人聯絡方式', '禮物', '送出時間', '審核時間', '填寫資料', '公開資料', '新照片', '公開照片', '修改密碼', '網址名稱', '要改哪一筆', '原名片'];
const C = { id: 0, st: 1, name: 2, city: 3, job: 4, contact: 5, gift: 6, sent: 7, done: 8, data: 9, pub: 10, photo: 11, pubPhoto: 12, token: 13, slug: 14, to: 15, base: 16 };
const CITY = ['ml', 'tc', 'ch', 'nn', 'yl', 'cy', 'al', 'ph', 'tn', 'kh', 'pt', 'tt', 'hl', 'yi', 'kl', 'mz', 'km', 'tp', 'nt', 'ty', 'hh', 'hc'];
const CITY_NAME = ['苗栗', '台中', '彰化', '南投', '雲林', '嘉義市', '嘉義縣', '澎湖', '台南', '高雄', '屏東', '台東', '花蓮', '宜蘭', '基隆', '馬祖', '金門', '台北', '新北', '桃園', '新竹縣', '新竹市'];
// 網站已經使用或保留的網址名稱
const KEEP = ['village', 'join', 'tools', 'home', 'index', 'admin', 'edit', 'card', 'config', 'figure', 'partners', 'mika', 'olivia', 'paula', 'tom', 'judy', 'rich', 'imrich', 'login', 'api', 'www', 'help', 'about', 'search', 'taiwan', 'miaoli', 'taichung', 'changhua', 'nantou', 'yunlin', 'chiayi', 'tainan', 'kaohsiung', 'pingtung', 'taitung', 'hualien', 'yilan', 'keelung', 'taipei', 'newtaipei', 'taoyuan', 'hsinchu', 'penghu', 'kinmen', 'matsu'];
KEEP.push('play', 'spots', 'chiayicity', 'hsinchucity', 'town', 'towns');
// 最早直接做好的名片，資料在網站上，不在試算表
const ORIG = ['mika', 'olivia', 'paula', 'tom', '01', '02', '03', '04', '05', '06'];
const STYLE = ['club', 'simple', 'tarot'];
// 夥伴可以選擇不顯示的欄位
const HIDE = ['photo', 'area', 'job', 'tags', 'talent', 'skills', 'likes', 'hopes', 'words', 'ig', 'fb', 'web', 'email', 'line'];
const BG = ['rose', 'peach', 'sun', 'mint', 'sky', 'lav', 'sand', 'fog'];
const WAIT = '待審核', LIVE = '已通過', EDIT = '修改待審', BACK = '退回', OFF = '已下架', DONE = '已併入';
function props_() { return PropertiesService.getScriptProperties(); }
function sheet_() {
const p = props_();
let id = p.getProperty('SHEET');
if (!id) {
const ss = SpreadsheetApp.create('Rich夥伴資料（審核用，請勿公開）');
const s = ss.getSheets()[0].setName('夥伴');
s.appendRow(HEAD); s.setFrozenRows(1);
s.getRange('A:O').setNumberFormat('@');
id = ss.getId();
p.setProperties({ SHEET: id, KEY: (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '') });
}
return SpreadsheetApp.openById(id).getSheets()[0];
}
function adminUrl_() { return SITE + 'admin/#' + props_().getProperty('KEY'); }
// 只會寄給管理者自己。這個程式不會寄任何信給夥伴
function mail_(subject, text) { try { MailApp.sendEmail(Session.getEffectiveUser().getEmail(), subject, text); } catch (e) { console.warn(e); } }
function locked_(fn) { const l = LockService.getScriptLock(); l.waitLock(20000); try { return fn(); } finally { l.releaseLock(); } }
function now_() { return Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyy-MM-dd HH:mm:ss'); }
function text_(t) { return ContentService.createTextOutput(t).setMimeType(ContentService.MimeType.JSON); }
function json_(o) { return text_(JSON.stringify(o)); }
// 整份名單，不含照片（照片很大，第 12、13 欄留空）。要照片用 find_ 讀那一筆
function rows_(s) {
const n = s.getLastRow() - 1;
if (n < 1) return [];
const a = s.getRange(2, 1, n, 11).getDisplayValues(), b = s.getRange(2, 14, n, 4).getDisplayValues();
return a.map((r, i) => r.concat(['', ''], b[i]));
}
function at_(s, id, w) {
const n = s.getLastRow() - 1, i = n < 1 ? -1 : s.getRange(2, 1, n, 1).getDisplayValues().findIndex(r => r[0] === id);
return i < 0 ? null : { n: i + 2, v: s.getRange(i + 2, 1, 1, w).getDisplayValues()[0] };
}
function find_(s, id) { return at_(s, id, HEAD.length); }
function put_(s, n, v) { s.getRange(n, 1, 1, HEAD.length).setValues([v.map(safe_)]); stale_('list'); }
// 公開名單先存 5 分鐘，大家共用；資料一有更新就作廢重讀
function stale_(k) { SpreadsheetApp.flush(); const c = CacheService.getScriptCache(); c.put(k + '_gen', Utilities.getUuid(), 600); c.remove(k + '_n'); }
function cached_(k, make) {
const c = CacheService.getScriptCache(), n = c.get(k + '_n');
if (n) {
const p = n.split(':'), ks = Array.from({ length: +p[1] }, (_, i) => k + '_' + p[0] + '_' + i), m = c.getAll(ks);
if (ks.every(x => m[x] != null)) return ks.map(x => m[x]).join('');
}
const gen = c.get(k + '_gen'), t = make().replace(/[\ud800-\udfff]/g, x => '\\u' + x.charCodeAt(0).toString(16)), id = Utilities.getUuid().slice(0, 8), o = {};
let i = 0;
for (let j = 0; j < t.length; j += 30000) o[k + '_' + id + '_' + i++] = t.slice(j, j + 30000);
try { if (c.get(k + '_gen') === gen) { c.putAll(o, 330); c.put(k + '_n', id + ':' + i, 300); } } catch (e) { console.warn(e); }
return t;
}
// 開頭是 = + - @ 的文字會被試算表當成公式，前面補一個單引號
function safe_(v) { v = String(v == null ? '' : v); return /^[=+\-@']/.test(v) ? "'" + v : v; }
function pubSlug_(r) { return isPublic_(r) ? JSON.parse(r[C.pub]).slug : ''; }
// 回傳空字串代表可以用，否則是原因
function slugBad_(s, slug, ids, base) {
if (base && slug === base) return '';
if (!/^[a-z][a-z0-9-]{2,19}$/.test(slug)) return '網址名稱要 3 到 20 個字，英文開頭，只能用英文、數字和 -';
if (KEEP.indexOf(slug) >= 0) return '這個網址名稱已經有人用了，換一個試試';
const used = rows_(s).some(r => ids.indexOf(r[C.id]) < 0 && !(r[C.to] && ids.indexOf(r[C.to]) >= 0) && !(base && r[C.base] === base) && (pubSlug_(r) === slug || (r[C.slug] === slug && [WAIT, EDIT, LIVE].indexOf(r[C.st]) >= 0)));
return used ? '這個網址名稱已經有人用了，換一個試試' : '';
}
function isPublic_(r) { return !!r[C.pub] && [LIVE, EDIT, BACK].indexOf(r[C.st]) >= 0; }
function str_(v, max) { return String(v == null ? '' : v).replace(/[\u0000-\u0008\u000b-\u001f<>]/g, '').trim().slice(0, max); }
function url_(v) { v = str_(v, 300); return /^https:\/\/[^\s"'\\]+$/i.test(v) ? v : ''; }
function hex_(v, d) { return /^#[0-9a-f]{6}$/i.test(v || '') ? v : d; }
function pick_(v, list, d) { return list.indexOf(v) >= 0 ? v : d; }
function clean_(d) {
const l = d.look || {}, g = d.gift || {};
const o = {
name: str_(d.name, 20), slug: str_(d.slug, 20).toLowerCase(), city: pick_(d.city, CITY, ''), area: str_(d.area, 12), job: str_(d.job, 30),
tags: (Array.isArray(d.tags) ? d.tags : []).map(t => str_(t, 18).replace(/^#+/, '')).filter(String).slice(0, 3),
talent: str_(d.talent, 12), skills: str_(d.skills, 120), likes: str_(d.likes, 120), hopes: str_(d.hopes, 160), words: str_(d.words, 120),
ig: str_(d.ig, 80).replace(/[^\w.]+/g, ' ').trim().split(' ').slice(0, 2).join(' '), fb: url_(d.fb), web: url_(d.web),
mood: str_(d.mood, 20), email: str_(d.email, 80), line: str_(d.line, 40).replace(/^@(?=.)/, '@'), base: pick_(d.base, ORIG, ''),
gift: g.on ? { on: 1, what: str_(g.what, 80), qty: str_(g.qty, 20), until: /^\d{4}-\d\d-\d\d$/.test(g.until || '') ? g.until : '', how: str_(g.how, 60) } : { on: 0 },
bg: pick_(d.bg, BG, 'sun'), style: pick_(d.style, STYLE, 'tarot'), hide: HIDE.filter(k => (Array.isArray(d.hide) ? d.hide : []).indexOf(k) >= 0), by: str_(d.by, 20), agree: d.agree ? 1 : 0,
look: { hair: pick_(l.hair, ['long', 'bob', 'short', 'part', 'bun', 'tail', 'curly', 'buzz'], 'short'), hc: hex_(l.hc, '#2b2320'), skin: hex_(l.skin, '#f8d3b0'), top: hex_(l.top, '#3f7fb5'), own: l.own ? 1 : 0, glasses: l.glasses ? 1 : 0, beard: l.beard ? 1 : 0, hat: hex_(l.hat, ''), prop: pick_(l.prop, ['', 'cup', 'book', 'camera', 'flower', 'racket', 'ball', 'orange', 'chess', 'jar'], '') }
};
if (!o.name) throw new Error('請填名字');
if (!o.city) throw new Error('請選縣市');
if (!o.job) throw new Error('請填職業');
if (!/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(o.email)) throw new Error('請填正確的 Email');
if (o.line && !/^[a-z0-9._@-]{2,40}$/i.test(o.line)) throw new Error('LINE ID 只會有英文、數字和 . _ -');
if (o.gift.on && !o.gift.what) throw new Error('請填要送什麼禮物');
if (!o.agree) throw new Error('需要勾選同意公開');
return o;
}
// 只有這裡列出的欄位會公開；沒勾公開的聯絡方式和推薦人不會出現
function public_(id, o, done, hasPhoto) {
const h = o.hide || [], see = k => h.indexOf(k) < 0 ? o[k] || '' : '';
return {
id: id, slug: o.slug, base: o.base || '', mood: o.mood || '', name: o.name, city: o.city, area: see('area'), job: see('job'), tags: see('tags') || [], talent: see('talent'), skills: see('skills'), likes: see('likes'), hopes: see('hopes'), words: see('words'),
ig: see('ig'), fb: see('fb'), web: see('web'), email: see('email'), line: see('line'), hide: h, style: o.style || 'tarot', gift: o.gift, look: o.look, bg: o.bg, photo: hasPhoto ? 1 : 0, at: done
};
}
function savePub_(t, data, photo, done) {
const o = JSON.parse(data), ph = (o.hide || []).indexOf('photo') < 0 ? photo : '';
t[C.pub] = JSON.stringify(public_(t[C.id], o, done, !!ph)); t[C.pubPhoto] = ph;
}
function doGet(e) {
const q = (e && e.parameter) || {}, first = !props_().getProperty('SHEET');
if (!first && q.a === 'list') return text_(cached_('list', () => list_(sheet_())));
if (!first && (q.a === 'posts' || q.a === 'pic')) return json_(postGet_(q)); // 在 posts.gs
const s = first ? locked_(sheet_) : sheet_();
if (first) mail_('Rich夥伴村審核頁（請收藏）', '這是你的審核頁，請加入書籤，不要傳給別人：\n' + adminUrl_() + '\n\n資料存在這份試算表：\n' + s.getParent().getUrl());
if (q.a === 'one') {
const k = String(q.id || '').toLowerCase(), v = rows_(s).find(r => isPublic_(r) && (r[C.id] === k || pubSlug_(r) === k || r[C.base] === k));
return json_(v ? { ok: 1, p: JSON.parse(v[C.pub]), photo: find_(s, v[C.id]).v[C.pubPhoto] } : { ok: 0 });
}
if (q.a === 'slug') return json_({ ok: 1, bad: slugBad_(s, String(q.s || '').toLowerCase(), [String(q.id || '')], pick_(q.base, ORIG, '')) });
return text_(list_(s));
}
function list_(s) { return JSON.stringify({ ok: 1, list: rows_(s).filter(isPublic_).map(r => JSON.parse(r[C.pub])) }); }
function doPost(e) {
try {
const b = JSON.parse(e.postData.contents);
if (b.site) return json_({ ok: 1, id: 'x', token: 'x' }); // 隱藏欄位有填，視為機器人
if (['post', 'poff', 'plist', 'pset'].indexOf(b.a) >= 0) return json_(postSet_(b)); // 在 posts.gs
if (b.a === 'slugset') return json_(slugSet_(b));
if (b.a === 'mood') return json_(moodSet_(b));
if (b.a === 'mine') return json_(mine_(b));
if (b.a === 'off') return json_(off_(b));
if (b.a === 'alist') return json_({ ok: 1, list: adminList_(b.key) });
if (b.a === 'aset') return json_({ ok: 1, st: adminSet_(b.key, b.id, b.act, b.sent) });
return json_(submit_(b));
} catch (err) { return json_({ ok: 0, msg: err.message || '送出失敗，請再試一次' }); }
}
function own_(s, b) {
const r = find_(s, String(b.id || ''));
if (!r || !b.token || r.v[C.token] !== b.token) throw new Error('修改連結不正確');
return r.v[C.st] === DONE ? find_(s, r.v[C.to]) || r : r;
}
function mine_(b) { const r = own_(sheet_(), b); return { ok: 1, st: r.v[C.st], live: pubSlug_(r.v), d: JSON.parse(r.v[C.data]), photo: r.v[C.photo] }; }
function off_(b) { return locked_(() => { const s = sheet_(), r = own_(s, b), v = r.v; v[C.st] = OFF; v[C.pub] = ''; v[C.pubPhoto] = ''; v[C.done] = now_(); put_(s, r.n, v); return { ok: 1 }; }); }
function live_(s, base, id) { const r = rows_(s).find(r => r[C.base] === base && r[C.id] !== id && isPublic_(r)); return r ? find_(s, r[C.id]) : null; }
function submit_(b) {
const o = clean_(b.d || {}); let photo = String(b.photo || '');
if (photo && (photo.length > 45000 || !/^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/.test(photo))) throw new Error('照片格式不對，請換一張');
const res = locked_(() => {
const s = sheet_(), old = b.id ? own_(s, b) : null;
if (s.getLastColumn() < HEAD.length) { s.getRange('A:Q').setNumberFormat('@'); s.getRange(1, 1, 1, HEAD.length).setValues([HEAD]); }
// 沒有修改連結也能申請修改：另存一筆，通過後才蓋過原本的
let to = !old && b.edit ? find_(s, String(b.edit)) : null;
if (to && !isPublic_(to.v)) to = null;
if (!old && !to && o.base) to = live_(s, o.base, '');
// 不顯示的欄位在修改頁看不到，留空就沿用原本的內容
if (to) {
const was = JSON.parse(to.v[C.data]);
(was.hide || []).forEach(k => { if (k === 'photo') photo = photo || to.v[C.photo]; else if (!String(o[k] || '') || o[k] === '（不變）') o[k] = was[k]; });
}
o.base = old ? old.v[C.base] : to ? to.v[C.base] : o.base;
o.slug = lockSlug_(o, old, to);
const now = lookNow_(s, o, old, to, photo);
if (now === 2) return { ok: 1, id: b.id || '', token: b.token || '', st: LIVE, now: 2 };
if (!old && rows_(s).filter(r => r[C.st] === WAIT || r[C.st] === EDIT).length >= 300) throw new Error('目前待審的人太多，請晚點再試');
const bad = slugBad_(s, o.slug, [old ? old.v[C.id] : '', old ? old.v[C.to] : '', to ? to.v[C.id] : ''].filter(String), o.base);
if (bad) throw new Error(bad);
const v = old ? old.v : HEAD.map(() => '');
if (!old) { v[C.id] = Utilities.getUuid().replace(/-/g, '').slice(0, 10); v[C.token] = Utilities.getUuid().replace(/-/g, ''); }
v[C.st] = (old && (isPublic_(v) || v[C.to])) || to || o.base ? EDIT : WAIT;
if (!old) { v[C.to] = to ? to.v[C.id] : ''; v[C.base] = o.base; }
v[C.slug] = o.slug; v[C.name] = o.name; v[C.city] = CITY_NAME[CITY.indexOf(o.city)]; v[C.job] = o.job;
v[C.contact] = o.email + (o.line ? '｜LINE ' + o.line : '');
v[C.gift] = o.gift.on ? o.gift.what : ''; v[C.sent] = now_() + ' ' + Utilities.getUuid().slice(0, 4); v[C.data] = JSON.stringify(o); v[C.photo] = photo;
if (old) put_(s, old.n, v); else s.appendRow(v.map(safe_));
return { ok: 1, id: v[C.id], token: v[C.token], st: v[C.st], now: now };
});
if (res.now !== 2) mail_((res.st === EDIT ? '名片修改待審核：' : '新夥伴待審核：') + o.name, o.name + '｜' + CITY_NAME[CITY.indexOf(o.city)] + '｜' + o.job + (o.gift.on ? '\n禮物：' + o.gift.what : '') + '\n\n打開審核頁：\n' + adminUrl_());
return res;
}
function auth_(key) { if (!key || key !== props_().getProperty('KEY')) throw new Error('沒有權限'); }
function adminList_(key) {
auth_(key);
const s = sheet_(), all = rows_(s);
all.forEach((r, i) => { if ([WAIT, EDIT].indexOf(r[C.st]) >= 0) r[C.photo] = s.getRange(i + 2, C.photo + 1).getDisplayValue(); });
const prev = r => { const t = r[C.to] && all.find(x => x[C.id] === r[C.to]); return t ? JSON.parse(t[C.data] || 'null') : r[C.st] === EDIT && r[C.pub] ? JSON.parse(r[C.pub]) : null; };
return all.filter(r => r[C.st] !== DONE).map(r => ({ old: prev(r), open: r[C.st] === EDIT && !isPublic_(r) ? 1 : 0, was: (all.find(x => x[C.id] === r[C.to]) || [])[C.contact] || '', base: r[C.base], id: r[C.id], st: r[C.st], city: r[C.city], sent: r[C.sent], live: isPublic_(r) ? 1 : 0, d: JSON.parse(r[C.data] || '{}'), photo: [WAIT, EDIT].indexOf(r[C.st]) >= 0 ? r[C.photo] : '' })).reverse();
}
function adminSet_(key, id, act, sent) {
auth_(key);
return locked_(() => {
const s = sheet_(), r = find_(s, id);
if (!r) throw new Error('找不到這筆資料');
const v = r.v;
const to = act !== 'ok' || isPublic_(v) ? null : v[C.to] ? find_(s, v[C.to]) : v[C.base] ? live_(s, v[C.base], id) : null;
if (to) keepSlug_(v, to.v);
if (act === 'ok') { const bad = slugBad_(s, v[C.slug], [id, to ? to.v[C.id] : ''].filter(String), v[C.base]); if (bad) throw new Error(bad + '，請退回並通知夥伴換一個'); }
if (v[C.sent] !== sent) throw new Error('夥伴剛剛又改了內容，請重新整理再看一次');
v[C.done] = now_();
if (to) {
const t = to.v;
[C.name, C.city, C.job, C.contact, C.gift, C.sent, C.done, C.data, C.photo, C.slug].forEach(k => t[k] = v[k]);
savePub_(t, v[C.data], v[C.photo], v[C.done]); t[C.st] = LIVE;
put_(s, to.n, t);
v[C.to] = t[C.id]; v[C.photo] = ''; v[C.st] = DONE;
put_(s, r.n, v);
return LIVE;
}
if (act === 'ok') { savePub_(v, v[C.data], v[C.photo], v[C.done]); v[C.st] = LIVE; }
else if (act === 'back') v[C.st] = BACK;
else if (act === 'off') { v[C.st] = OFF; v[C.pub] = ''; v[C.pubPhoto] = ''; }
else throw new Error('不支援的動作');
put_(s, r.n, v);
return v[C.st];
});
}
// 上線過的名片，夥伴不能自己改網址名稱，只有管理者能在審核頁改
function lockSlug_(o, old, to) {
if (to) return to.v[C.slug];
if (old) return old.v[C.pub] || old.v[C.base] || old.v[C.to] || old.v[C.st] === OFF ? old.v[C.slug] : o.slug;
return o.base || o.slug;
}
// 版型、背景色、小人造型、心情便利貼不用審核，送出就生效。沒有修改連結的，Email 要和登記的一樣
// 回傳 2：只改造型，不用送審；1：造型已生效，其他內容送審；0：全部一起送審
const LK = ['look', 'style', 'bg', 'mood'];
function lookNow_(s, o, old, to, photo) {
const r = old || to;
if (!r || !isPublic_(r.v)) return 0;
const d = JSON.parse(r.v[C.data]), p = JSON.parse(r.v[C.pub]), me = String(d.email || '').toLowerCase() === o.email.toLowerCase();
if (!old && !me) return 0;
if (me) o.email = d.email;
const rest = x => JSON.stringify(Object.keys(x).filter(k => LK.concat('agree', 'by', 'looked').indexOf(k) < 0).sort().map(k => [k, x[k]]));
const only = rest(o) === rest(d) && photo === r.v[C.photo];
LK.forEach(k => { d[k] = o[k]; p[k] = o[k]; });
o.looked = 1;
r.v[C.data] = JSON.stringify(d); r.v[C.pub] = JSON.stringify(p);
put_(s, r.n, r.v);
return only ? 2 : 1;
}
// 在村子裡點開小人直接換心情便利貼，不用審核。Email 要和登記的一樣，10 分鐘內最多錯 8 次
function moodSet_(b) {
const id = str_(b.id, 10), c = CacheService.getScriptCache(), k = 'try_' + id;
return locked_(() => {
const n = Number(c.get(k)) || 0;
if (n >= 8) throw new Error('試太多次了，請 10 分鐘後再試');
const s = sheet_(), r = find_(s, id);
if (!r || !isPublic_(r.v)) throw new Error('找不到這位夥伴，請重新整理再試');
const d = JSON.parse(r.v[C.data]), p = JSON.parse(r.v[C.pub]), m = str_(b.email, 80).toLowerCase();
if (!m || String(d.email || '').toLowerCase() !== m) { c.put(k, String(n + 1), 600); throw new Error('Email 和登記的不一樣，只有本人可以貼'); }
d.mood = p.mood = str_(b.mood, 20);
r.v[C.data] = JSON.stringify(d); r.v[C.pub] = JSON.stringify(p);
put_(s, r.n, r.v);
return { ok: 1, mood: d.mood };
});
}
function keepSlug_(v, t) { const d = JSON.parse(v[C.data]), was = JSON.parse(t[C.data]); if (d.looked) LK.forEach(k => { d[k] = was[k]; }); d.slug = t[C.slug]; v[C.slug] = d.slug; v[C.data] = JSON.stringify(d); }
function slugSet_(b) {
auth_(b.key);
return locked_(() => {
const s = sheet_(), r = find_(s, String(b.id || '')), slug = str_(b.slug, 20).toLowerCase();
if (!r) throw new Error('找不到這筆資料');
const v = r.v, bad = slugBad_(s, slug, [v[C.id]], v[C.base]);
if (bad) throw new Error(bad);
v[C.slug] = slug;
[C.data, C.pub].forEach(k => { if (v[k]) { const d = JSON.parse(v[k]); d.slug = slug; v[k] = JSON.stringify(d); } });
put_(s, r.n, v);
return { ok: 1 };
});
}
