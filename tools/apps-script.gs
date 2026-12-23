/**
 * Rich夥伴村：填寫、審核、公開名單
 * 貼到 script.google.com 的新專案，部署成網頁應用程式（執行身分：我；存取權：任何人）。
 * 第一次開啟網址時，會自動建立試算表，並把審核頁連結寄到你的信箱。
 */
const SITE = 'https://imrich.tw/';
const HEAD = ['編號', '狀態', '名字', '縣市', '職業', '私人聯絡方式', '禮物', '送出時間', '審核時間', '填寫資料', '公開資料', '新照片', '公開照片', '修改密碼', '網址名稱'];
const C = { id: 0, st: 1, name: 2, city: 3, job: 4, contact: 5, gift: 6, sent: 7, done: 8, data: 9, pub: 10, photo: 11, pubPhoto: 12, token: 13, slug: 14 };
const CITY = ['ml', 'tc', 'ch', 'nn', 'yl', 'cy', 'al', 'ph', 'tn', 'kh', 'pt', 'tt', 'hl', 'yi', 'kl', 'mz', 'km', 'tp', 'nt', 'ty', 'hh', 'hc'];
const CITY_NAME = ['苗栗', '台中', '彰化', '南投', '雲林', '嘉義市', '嘉義縣', '澎湖', '台南', '高雄', '屏東', '台東', '花蓮', '宜蘭', '基隆', '馬祖', '金門', '台北', '新北', '桃園', '新竹縣', '新竹市'];
// 網站已經使用或保留的網址名稱
const KEEP = ['village', 'join', 'tools', 'home', 'index', 'admin', 'config', 'figure', 'partners', 'mika', 'olivia', 'paula', 'tom', 'judy', 'rich', 'imrich', 'login', 'api', 'www', 'help', 'about', 'search', 'taiwan', 'miaoli', 'taichung', 'changhua', 'nantou', 'yunlin', 'chiayi', 'tainan', 'kaohsiung', 'pingtung', 'taitung', 'hualien', 'yilan', 'keelung', 'taipei', 'newtaipei', 'taoyuan', 'hsinchu', 'penghu', 'kinmen', 'matsu'];
const BG = ['rose', 'peach', 'sun', 'mint', 'sky', 'lav', 'sand', 'fog'];
const WAIT = '待審核', LIVE = '已通過', EDIT = '修改待審', BACK = '退回', OFF = '已下架';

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
function adminUrl_() { return ScriptApp.getService().getUrl() + '?a=admin&key=' + props_().getProperty('KEY'); }
function mail_(subject, text) { try { MailApp.sendEmail(Session.getEffectiveUser().getEmail(), subject, text); } catch (e) { console.warn(e); } }
function locked_(fn) { const l = LockService.getScriptLock(); l.waitLock(20000); try { return fn(); } finally { l.releaseLock(); } }
function now_() { return Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyy-MM-dd HH:mm:ss'); }
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function rows_(s) { return s.getLastRow() < 2 ? [] : s.getRange(2, 1, s.getLastRow() - 1, HEAD.length).getDisplayValues(); }
function find_(s, id) { const i = rows_(s).findIndex(r => r[C.id] === id); return i < 0 ? null : { n: i + 2, v: rows_(s)[i] }; }
function put_(s, n, v) { s.getRange(n, 1, 1, HEAD.length).setValues([v.map(safe_)]); }
// 開頭是 = + - @ 的文字會被試算表當成公式，前面補一個單引號
function safe_(v) { v = String(v == null ? '' : v); return /^[=+\-@']/.test(v) ? "'" + v : v; }
function pubSlug_(r) { return isPublic_(r) ? JSON.parse(r[C.pub]).slug : ''; }
// 回傳空字串代表可以用，否則是原因
function slugBad_(s, slug, id) {
  if (!/^[a-z][a-z0-9-]{2,19}$/.test(slug)) return '網址名稱要 3 到 20 個字，英文開頭，只能用英文、數字和 -';
  if (KEEP.indexOf(slug) >= 0) return '這個網址名稱已經有人用了，換一個試試';
  const used = rows_(s).some(r => r[C.id] !== id && (pubSlug_(r) === slug || (r[C.slug] === slug && [WAIT, EDIT, LIVE].indexOf(r[C.st]) >= 0)));
  return used ? '這個網址名稱已經有人用了，換一個試試' : '';
}
function isPublic_(r) { return !!r[C.pub] && [LIVE, EDIT, BACK].indexOf(r[C.st]) >= 0; }

/* ---------- 填寫內容檢查 ---------- */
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
    ig: str_(d.ig, 60).replace(/^@/, '').replace(/[^\w.]/g, ''), fb: url_(d.fb), web: url_(d.web),
    ctype: pick_(d.ctype, ['line', 'email'], 'line'), contact: str_(d.contact, 80), cpub: d.cpub ? 1 : 0,
    gift: g.on ? { on: 1, what: str_(g.what, 80), qty: str_(g.qty, 20), until: /^\d{4}-\d\d-\d\d$/.test(g.until || '') ? g.until : '', how: str_(g.how, 60) } : { on: 0 },
    bg: pick_(d.bg, BG, 'sun'), by: str_(d.by, 20), agree: d.agree ? 1 : 0,
    look: { hair: pick_(l.hair, ['long', 'bob', 'short', 'part', 'bun', 'tail', 'curly', 'buzz'], 'short'), hc: hex_(l.hc, '#2b2320'), skin: hex_(l.skin, '#f8d3b0'), top: hex_(l.top, '#3f7fb5'), glasses: l.glasses ? 1 : 0, beard: l.beard ? 1 : 0, hat: hex_(l.hat, ''), prop: pick_(l.prop, ['', 'cup', 'book', 'camera', 'flower', 'racket', 'ball', 'orange', 'chess', 'jar'], '') }
  };
  if (!o.name) throw new Error('請填名字');
  if (!o.city) throw new Error('請選縣市');
  if (!o.job) throw new Error('請填職業');
  if (!o.contact) throw new Error('請填聯絡方式');
  if (o.ctype === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(o.contact)) throw new Error('Email 格式不對');
  if (o.ctype === 'line' && !/^[a-z0-9._@-]{2,40}$/i.test(o.contact)) throw new Error('LINE ID 只會有英文、數字和 . _ -');
  if (o.gift.on && !o.gift.what) throw new Error('請填要送什麼禮物');
  if (!o.agree) throw new Error('需要勾選同意公開');
  return o;
}
// 只有這裡列出的欄位會公開；沒勾公開的聯絡方式和推薦人不會出現
function public_(id, o, done, hasPhoto) {
  return {
    id: id, slug: o.slug, name: o.name, city: o.city, area: o.area, job: o.job, tags: o.tags, talent: o.talent, skills: o.skills, likes: o.likes, hopes: o.hopes, words: o.words,
    ig: o.ig, fb: o.fb, web: o.web, contact: o.cpub ? { t: o.ctype, v: o.contact } : null, gift: o.gift, look: o.look, bg: o.bg, photo: hasPhoto ? 1 : 0, at: done
  };
}

/* ---------- 對外入口 ---------- */
function doGet(e) {
  const q = (e && e.parameter) || {}, first = !props_().getProperty('SHEET');
  const s = first ? locked_(sheet_) : sheet_();
  if (first) mail_('Rich夥伴村審核頁（請收藏）', '這是你的審核頁，請加入書籤，不要傳給別人：\n' + adminUrl_() + '\n\n資料存在這份試算表：\n' + s.getParent().getUrl());
  if (q.a === 'admin') {
    if (!q.key || q.key !== props_().getProperty('KEY')) return HtmlService.createHtmlOutput('連結不正確。');
    return HtmlService.createHtmlOutput(ADMIN_.replace('__KEY__', q.key)).setTitle('Rich夥伴審核').addMetaTag('viewport', 'width=device-width,initial-scale=1');
  }
  if (q.a === 'one') {
    const k = String(q.id || '').toLowerCase(), v = rows_(s).find(r => isPublic_(r) && (r[C.id] === k || pubSlug_(r) === k));
    return json_(v ? { ok: 1, p: JSON.parse(v[C.pub]), photo: v[C.pubPhoto] } : { ok: 0 });
  }
  if (q.a === 'slug') return json_({ ok: 1, bad: slugBad_(s, String(q.s || '').toLowerCase(), String(q.id || '')) });
  const list = rows_(s).filter(isPublic_).map(r => JSON.parse(r[C.pub])).filter(p => !q.c || p.city === q.c);
  return json_({ ok: 1, list: list });
}

function doPost(e) {
  try {
    const b = JSON.parse(e.postData.contents);
    if (b.site) return json_({ ok: 1, id: 'x', token: 'x' }); // 隱藏欄位有填，視為機器人
    if (b.a === 'mine') return json_(mine_(b));
    if (b.a === 'off') return json_(off_(b));
    return json_(submit_(b));
  } catch (err) { return json_({ ok: 0, msg: err.message || '送出失敗，請再試一次' }); }
}
function own_(s, b) {
  const r = find_(s, String(b.id || ''));
  if (!r || !b.token || r.v[C.token] !== b.token) throw new Error('修改連結不正確');
  return r;
}
function mine_(b) { const r = own_(sheet_(), b); return { ok: 1, st: r.v[C.st], live: pubSlug_(r.v), d: JSON.parse(r.v[C.data]), photo: r.v[C.photo] }; }
function off_(b) { return locked_(() => { const s = sheet_(), r = own_(s, b), v = r.v; v[C.st] = OFF; v[C.pub] = ''; v[C.pubPhoto] = ''; v[C.done] = now_(); put_(s, r.n, v); return { ok: 1 }; }); }
function submit_(b) {
  const o = clean_(b.d || {}), photo = String(b.photo || '');
  if (photo && (photo.length > 45000 || !/^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/.test(photo))) throw new Error('照片格式不對，請換一張');
  const res = locked_(() => {
    const s = sheet_(), old = b.id ? own_(s, b) : null;
    if (!old && rows_(s).filter(r => r[C.st] === WAIT).length >= 300) throw new Error('目前待審的人太多，請晚點再試');
    const bad = slugBad_(s, o.slug, old ? old.v[C.id] : '');
    if (bad) throw new Error(bad);
    const v = old ? old.v : HEAD.map(() => '');
    if (!old) { v[C.id] = Utilities.getUuid().replace(/-/g, '').slice(0, 10); v[C.token] = Utilities.getUuid().replace(/-/g, ''); }
    v[C.st] = old && isPublic_(v) ? EDIT : WAIT;
    v[C.slug] = o.slug; v[C.name] = o.name; v[C.city] = CITY_NAME[CITY.indexOf(o.city)]; v[C.job] = o.job;
    v[C.contact] = (o.ctype === 'line' ? 'LINE ' : 'Email ') + o.contact + (o.cpub ? '（公開）' : '（不公開）');
    v[C.gift] = o.gift.on ? o.gift.what : ''; v[C.sent] = now_() + ' ' + Utilities.getUuid().slice(0, 4); v[C.data] = JSON.stringify(o); v[C.photo] = photo;
    if (old) put_(s, old.n, v); else s.appendRow(v.map(safe_));
    return { ok: 1, id: v[C.id], token: v[C.token], st: v[C.st] };
  });
  mail_('新夥伴待審核：' + o.name, o.name + '｜' + CITY_NAME[CITY.indexOf(o.city)] + '｜' + o.job + (o.gift.on ? '\n禮物：' + o.gift.what : '') + '\n\n打開審核頁：\n' + adminUrl_());
  return res;
}

/* ---------- 審核頁呼叫 ---------- */
function auth_(key) { if (!key || key !== props_().getProperty('KEY')) throw new Error('沒有權限'); }
function adminList(key) {
  auth_(key);
  return JSON.stringify(rows_(sheet_()).map(r => ({ id: r[C.id], st: r[C.st], city: r[C.city], sent: r[C.sent], live: isPublic_(r) ? 1 : 0, d: JSON.parse(r[C.data] || '{}'), photo: [WAIT, EDIT].indexOf(r[C.st]) >= 0 ? r[C.photo] : '' })).reverse());
}
function adminSet(key, id, act, sent) {
  auth_(key);
  return locked_(() => {
    const s = sheet_(), r = find_(s, id);
    if (!r) throw new Error('找不到這筆資料');
    const v = r.v;
    if (act === 'ok') { const bad = slugBad_(s, v[C.slug], id); if (bad) throw new Error(bad + '，請退回並通知夥伴換一個'); }
    if (v[C.sent] !== sent) throw new Error('夥伴剛剛又改了內容，請重新整理再看一次');
    v[C.done] = now_();
    if (act === 'ok') { v[C.pub] = JSON.stringify(public_(id, JSON.parse(v[C.data]), v[C.done], !!v[C.photo])); v[C.pubPhoto] = v[C.photo]; v[C.st] = LIVE; }
    else if (act === 'back') v[C.st] = BACK;
    else if (act === 'off') { v[C.st] = OFF; v[C.pub] = ''; v[C.pubPhoto] = ''; }
    else throw new Error('不支援的動作');
    put_(s, r.n, v);
    return v[C.st];
  });
}

const ADMIN_ = `<!DOCTYPE html><html lang="zh-Hant"><head><meta charset="utf-8"><style>
*{box-sizing:border-box}body{margin:0;background:#eef5ea;color:#1f3b33;font:17px/1.6 'Noto Sans TC','PingFang TC','Microsoft JhengHei',sans-serif}
header{position:sticky;top:0;z-index:2;background:#1f5c48;color:#fff;padding:12px 16px}h1{font-size:22px;margin:0 0 8px}
nav{display:flex;gap:8px}nav button{flex:1;height:44px;border:0;border-radius:12px;background:#17483a;color:#fff;font:inherit;font-size:16px}nav button.on{background:#fff;color:#1f5c48;font-weight:700}
main{max-width:640px;margin:auto;padding:14px}article{background:#fff;border-radius:18px;padding:16px;margin-bottom:14px}
.top{display:flex;gap:14px;align-items:center}.top img{width:84px;height:112px;object-fit:cover;border-radius:12px}h2{margin:0;font-size:23px;line-height:1.3}
dl{margin:12px 0;display:grid;grid-template-columns:92px minmax(0,1fr);gap:6px 10px}dt{color:#4b635b;font-size:15px}dd{margin:0;overflow-wrap:anywhere}
.b{display:flex;gap:10px}.b button{height:52px;border:0;border-radius:14px;font:inherit;font-weight:700;padding:0 20px;background:#e4ebe0;color:#1f3b33}.b .ok{flex:1;background:#b3203a;color:#fff}button:disabled{opacity:.5}
.st{display:inline-block;background:#ffe39a;border-radius:9px;padding:0 9px;font-size:14px}.no{text-align:center;padding:40px 0}
</style></head><body><header><h1>Rich夥伴審核</h1><nav><button data-t="w" class="on">待審核</button><button data-t="l">已上線</button><button data-t="x">其他</button></nav></header><main><p class="no">載入中</p></main><script>
var KEY='__KEY__',D=[],tab='w',main=document.querySelector('main');
function el(t,x,c){var e=document.createElement(t);if(x!=null)e.textContent=x;if(c)e.className=c;return e}
function kind(r){return r.st==='待審核'||r.st==='修改待審'?'w':r.st==='已通過'?'l':'x'}
function load(){google.script.run.withSuccessHandler(function(s){D=JSON.parse(s);draw()}).withFailureHandler(function(e){main.textContent=e.message}).adminList(KEY)}
function act(r,a,b){if(a!=='ok'&&!confirm((a==='off'?'下架':'退回')+'「'+r.d.name+'」？'))return;b.disabled=true;b.textContent='處理中';google.script.run.withSuccessHandler(load).withFailureHandler(function(e){alert(e.message);load()}).adminSet(KEY,r.id,a,r.sent)}
function draw(){main.textContent='';document.querySelectorAll('nav button').forEach(function(b){var n=D.filter(function(r){return kind(r)===b.dataset.t}).length;b.className=b.dataset.t===tab?'on':'';b.textContent={w:'待審核',l:'已上線',x:'其他'}[b.dataset.t]+' '+n});
var L=D.filter(function(r){return kind(r)===tab});if(!L.length)main.append(el('p',tab==='w'?'目前沒有待審的夥伴。':'這裡還沒有資料。','no'));
L.forEach(function(r){var d=r.d,a=el('article'),t=el('div',null,'top'),x=el('div');if(r.photo){var i=el('img');i.src=r.photo;i.alt='';t.append(i)}x.append(el('h2',d.name),el('span',r.st,'st'));t.append(x);a.append(t);var dl=el('dl');
[['地區',r.city+' '+(d.area||'')],['網址','imrich.tw/'+d.slug],['職業',d.job],['標籤',(d.tags||[]).join('、')],['天賦',d.talent],['專長',d.skills],['興趣',d.likes],['想收穫',d.hopes],['想說的話',d.words],['IG',d.ig],['Facebook',d.fb],['網站',d.web],['聯絡方式',(d.ctype==='line'?'LINE ':'')+d.contact+(d.cpub?'（公開）':'（不公開，只有你看得到）')],['禮物',d.gift&&d.gift.on?[d.gift.what,d.gift.qty&&'名額 '+d.gift.qty,d.gift.until&&'到 '+d.gift.until,d.gift.how].filter(Boolean).join('｜'):'不提供'],['推薦人',d.by],['送出時間',r.sent.slice(0,16)]].forEach(function(p){if(p[1]&&p[1].trim())dl.append(el('dt',p[0]),el('dd',p[1]))});a.append(dl);
var b=el('div',null,'b');function add(n,k,c){var z=el('button',n,c);z.onclick=function(){act(r,k,z)};b.append(z)}
if(tab==='w'){add('通過，立刻上線','ok','ok');add('退回','back')}else if(tab==='l')add('下架','off');else add('通過，立刻上線','ok','ok');a.append(b);main.append(a)})}
document.querySelector('nav').onclick=function(e){if(e.target.dataset.t){tab=e.target.dataset.t;draw()}};load();
<\/script></body></html>`;
