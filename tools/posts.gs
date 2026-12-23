// Rich夥伴村佈告：交友、二手書、以物易物、活動
// 和主程式放在同一個專案的另一個檔案。送審、審核後才公開，不會寄信給夥伴
const PH = ['編號', '狀態', '類別', '標題', '縣市', '私人聯絡方式', '送出時間', '審核時間', '填寫資料', '公開資料', '照片', '修改密碼'];
const PC = { id: 0, st: 1, kind: 2, title: 3, city: 4, contact: 5, sent: 6, done: 7, data: 8, pub: 9, photo: 10, token: 11 };
const PK = { love: '月下老人', book: '圖書館', flea: '跳蚤市場', act: '活動區' };
const PDAYS = 90;
function psheet_() {
const ss = sheet_().getParent();
let s = ss.getSheetByName('佈告');
if (!s) { s = ss.insertSheet('佈告', 1); s.getRange('A:L').setNumberFormat('@'); s.getRange(1, 1, 1, PH.length).setValues([PH]); s.setFrozenRows(1); }
return s;
}
// 不含照片和修改密碼；要照片用 pfind_ 讀那一筆
function prows_(s) { return s.getLastRow() < 2 ? [] : s.getRange(2, 1, s.getLastRow() - 1, 10).getDisplayValues().map(r => r.concat(['', ''])); }
function pfind_(s, id) { return at_(s, id, PH.length); }
function pput_(s, n, v) { s.getRange(n, 1, 1, PH.length).setValues([v.map(safe_)]); stale_('posts'); }
function pday_(d) { return Utilities.formatDate(d, 'Asia/Taipei', 'yyyy-MM-dd'); }
// 活動過了日期、其他類別滿 90 天，就不再顯示
function plive_(r) {
if (r[PC.st] !== LIVE || !r[PC.pub]) return false;
if (r[PC.kind] === 'act') return JSON.parse(r[PC.pub]).date >= pday_(new Date());
return r[PC.done].slice(0, 10) >= pday_(new Date(Date.now() - PDAYS * 864e5));
}
function pclean_(d) {
const k = pick_(d.kind, Object.keys(PK), '');
if (!k) throw new Error('類別不正確');
const o = {
kind: k, title: str_(d.title, 40), sub: str_(d.sub, 40), city: pick_(d.city, CITY, ''), cond: str_(d.cond, 12), desc: str_(d.desc, 300), want: str_(d.want, 120),
contact: str_(d.contact, 80), show: d.show || k === 'love' ? 1 : 0, agree: d.agree ? 1 : 0
};
if (k === 'love') { o.me = pick_(d.me, ['m', 'f'], ''); o.seek = pick_(d.seek, ['m', 'f'], ''); o.age = pick_(d.age, ['18–29 歲', '30–39 歲', '40–49 歲', '50–59 歲', '60 歲以上'], ''); }
if (k === 'act') { o.date = /^\d{4}-\d\d-\d\d$/.test(d.date || '') ? d.date : ''; o.time = /^\d\d:\d\d$/.test(d.time || '') ? d.time : ''; o.place = str_(d.place, 60); o.link = url_(d.link); }
if (!o.title) throw new Error('請填第一格');
if (!o.city) throw new Error('請選縣市');
if (k === 'love') { o.contact = o.contact.replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/[\/?].*$/, '').replace(/^@/, ''); if (!/^[a-z0-9._]{1,30}$/i.test(o.contact)) throw new Error('請填正確的 IG 帳號'); }
else if (!/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(o.contact) && !/^@?[a-z0-9._-]{2,40}$/i.test(o.contact)) throw new Error('請填正確的 LINE ID 或 Email');
if (k === 'love' && (!o.me || !o.seek || !o.age)) throw new Error('請選好你是誰、想認識誰和年齡');
if (k === 'act' && !(o.date >= pday_(new Date()))) throw new Error('請選今天以後的日期');
if (!o.agree) throw new Error('需要勾選同意');
return o;
}
// 沒選公開的聯絡方式不會出現，由客服轉達。交友一律公開 IG，讓人自己私訊
function ppub_(id, o, photo) {
const p = Object.assign({}, o, { id: id, photo: photo ? 1 : 0 });
if (!o.show) delete p.contact;
delete p.agree;
return p;
}
function postGet_(q) {
if (q.a === 'pic') { const r = pfind_(psheet_(), String(q.id || '')); return { ok: 1, photo: r && plive_(r.v) ? r.v[PC.photo] : '' }; }
const a = JSON.parse(cached_('posts', () => JSON.stringify(prows_(psheet_()).filter(plive_).map(r => JSON.parse(r[PC.pub])).reverse())));
return { ok: 1, list: a.filter(p => !q.k || p.kind === q.k) };
}
function postSet_(b) {
if (b.a === 'post') return postNew_(b);
if (b.a === 'poff') return locked_(() => {
const s = psheet_(), r = pfind_(s, String(b.id || ''));
if (!r || !b.token || r.v[PC.token] !== b.token) throw new Error('找不到這則資料');
r.v[PC.st] = OFF; r.v[PC.pub] = ''; r.v[PC.photo] = ''; pput_(s, r.n, r.v); return { ok: 1 };
});
auth_(b.key);
if (b.a === 'plist') { const s = psheet_(), a = prows_(s); a.forEach((r, i) => { if (r[PC.st] === WAIT) r[PC.photo] = s.getRange(i + 2, PC.photo + 1).getDisplayValue(); }); return { ok: 1, list: a.filter(r => r[PC.st] === WAIT || plive_(r)).map(r => ({ id: r[PC.id], st: r[PC.st], sent: r[PC.sent], d: JSON.parse(r[PC.data]), photo: r[PC.st] === WAIT ? r[PC.photo] : '' })).reverse() }; }
return locked_(() => {
const s = psheet_(), r = pfind_(s, String(b.id || ''));
if (!r) throw new Error('找不到這則資料');
const v = r.v;
v[PC.done] = now_();
if (b.act === 'ok') { v[PC.st] = LIVE; v[PC.pub] = JSON.stringify(ppub_(v[PC.id], JSON.parse(v[PC.data]), v[PC.photo])); }
else { v[PC.st] = b.act === 'back' ? BACK : OFF; v[PC.pub] = ''; v[PC.photo] = ''; }
pput_(s, r.n, v);
return { ok: 1, st: v[PC.st] };
});
}
function postNew_(b) {
const o = pclean_(b.d || {}), photo = o.kind === 'love' ? '' : String(b.photo || '');
if (photo && (photo.length > 45000 || !/^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/.test(photo))) throw new Error('照片格式不對，請換一張');
const res = locked_(() => {
const s = psheet_();
if (prows_(s).filter(r => r[PC.st] === WAIT).length >= 200) throw new Error('目前待審的太多，請晚點再試');
const v = PH.map(() => '');
v[PC.id] = Utilities.getUuid().replace(/-/g, '').slice(0, 6); v[PC.token] = Utilities.getUuid().replace(/-/g, '');
v[PC.st] = WAIT; v[PC.kind] = o.kind; v[PC.title] = o.title; v[PC.city] = CITY_NAME[CITY.indexOf(o.city)]; v[PC.contact] = o.contact; v[PC.sent] = now_(); v[PC.data] = JSON.stringify(o); v[PC.photo] = photo;
s.appendRow(v.map(safe_));
return { ok: 1, id: v[PC.id], token: v[PC.token] };
});
mail_(PK[o.kind] + '有新內容待審核：' + o.title, PK[o.kind] + '｜' + CITY_NAME[CITY.indexOf(o.city)] + '｜' + o.title + '\n\n打開審核頁，選「佈告」：\n' + adminUrl_());
return res;
}
