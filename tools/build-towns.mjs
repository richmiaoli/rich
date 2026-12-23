// 由苗栗村 village/index.html 產生其他縣市的村子：village/<英文名>/index.html
// 苗栗村改過之後執行一次：node tools/build-towns.mjs
import fs from 'fs';import vm from 'vm';
const root=new URL('..',import.meta.url).pathname,home=fs.readFileSync(root+'index.html','utf8'),src=fs.readFileSync(root+'village/index.html','utf8');
const ctx={window:{},SPOTS:[]};vm.createContext(ctx);
const js=home.slice(home.indexOf('const R=(x,y,w,h,f,q=0)'),home.indexOf('/* 開村時'));
vm.runInContext(js+';this.S=S;this.ART=ART;this.TOWN='+home.match(/const TOWN=(\{[^}]*\})/)[1],ctx);
const PALM='tn kh pt tt ph hl'.split(' '),PINE='al nn yi nt'.split(' '),MILL='tc ch yl ty hc ph'.split(' ');
const TREE={palm:'<ellipse cx="2" cy="92" rx="26" ry="5" fill="#1f5c48" opacity=".3"/><path d="M-4 92Q4 60-2 30H5Q11 60 6 92Z" fill="#a08258"/><g fill="none" stroke="#2f7650" stroke-width="9" stroke-linecap="round"><path d="M2 28Q-20 8-40 26M2 28Q24 8 44 26M2 28Q-16-2-32 0M2 28Q20-2 36 0M2 28Q0 4 4-10"/></g><circle cx="-4" cy="33" r="5" fill="#7a5237"/><circle cx="7" cy="34" r="5" fill="#7a5237"/>',
pine:'<ellipse cx="2" cy="92" rx="26" ry="5" fill="#1f5c48" opacity=".3"/><path d="M-4 92V66H7V92Z" fill="#7a5237"/><path d="M2-10L30 28H18L38 54H22L44 80H-40L-18 54H-34L-14 28H-26Z" fill="#2f7650"/><path d="M2-10L-26 28H-14L-34 54H-18L-40 80H-10Z" fill="#468f5d"/>'};
const once=(t,a,b)=>{const n=t.split(a).length-1;if(n!==1)throw new Error(n+'x '+a.slice(0,70));return t.replace(a,()=>b)};
const cut=(t,a,z,b)=>{const i=t.indexOf(a),j=t.indexOf(z,i);if(i<0||j<0)throw new Error('找不到 '+a.slice(0,60));return t.slice(0,i)+b+t.slice(j)};
const P=src.split('\n').filter(l=>/^\{"name": "夥伴 \d+"/.test(l)).map(l=>JSON.parse(l.replace(/,$/,'')));
const ACT=['walk','walk','shop','walk','pray','walk','market','walk','hit','hit','pick','walk'];
let n=0;
for(const s of ctx.S){const slug=ctx.TOWN[s.k];if(!slug||s.k==='ml')continue;const N=s.n;let t=src;
 const looks=P.slice(n%P.length).concat(P).slice(0,12);
 t=t.replaceAll('Rich苗栗夥伴村',`Rich${N}夥伴村`).replaceAll('我在苗栗夥伴村',`我在${N}夥伴村`).replaceAll('大湖草莓園','草莓園');
 t=once(t,'點小人，認識苗栗的夥伴',`點小人，認識${N}的夥伴`);
 t=t.replace(/<meta name="claude:search"[^\n]*\n/,'');
 t=once(t,'<path fill="#c0603c" fill-rule="evenodd" d="M34 136','@@A').replace(/@@A[\s\S]*?(?=<path d="M0 222C70 206)/,'');
 t=once(t,'214 216C280 220 340 208 390 214V250H0Z" fill="#8cc27a"/>\n',`214 216C280 220 340 208 390 214V250H0Z" fill="#8cc27a"/>\n`);
 t=once(t,'也能走進店家玩</p></header>',`也能走進店家玩</p></header>\n<svg viewBox="0 0 240 240" aria-hidden="true" style="z-index:1;left:auto;right:max(4px,calc(50% - 330px));bottom:12px;width:244px;height:244px">${ctx.ART[s.k]()}</svg>\n<a href="../../join/?city=${s.k}" style="position:absolute;z-index:2;left:max(20px,5vw);bottom:26px;height:48px;line-height:48px;padding:0 20px;border-radius:24px;background:var(--red);color:#fff;font-weight:700;text-decoration:none;box-shadow:0 4px 0 #7f1427">加入${N}村</a>`);
 const kind=PALM.includes(s.k)?'palm':PINE.includes(s.k)?'pine':'';
 t=t.replace(/<g id="tung">.*<\/g>\n/,m=>kind?`<g id="tung">${TREE[kind]}</g>\n`:m.replace(/<g fill="#fff">[\s\S]*$/,'</g>\n'));
 t=once(t,'<h2>龍騰斷橋</h2>',`<h2>${s.p}</h2>`);
 t=cut(t,'\n{"ok": 1, "public": 1, "name": "Mika','\n];','\n'+looks.map((p,i)=>JSON.stringify({...p,name:'夥伴 '+(i+1),id:'p'+(i+1),zone:i>>1,act:ACT[i]})).join(',\n'));
 t=once(t,"q.city==='ml'",`q.city==='${s.k}'`);t=once(t,"place:'苗栗'+",`place:'${N}'+`);t=once(t,'審核通過的苗栗夥伴',`審核通過的${N}夥伴`);
 t=once(t,'const tikOpen=()=>new Date()<new Date(2027,0,1);','const tikOpen=()=>false;');
 t=once(t,'href="../#ml"',`href="../../#${s.k}"`);t=once(t,'src="../config.js"','src="../../config.js"');t=once(t,'src="../figure.js"','src="../../figure.js"');t=once(t,'href="../join/"',`href="../../join/?city=${s.k}"`);t=once(t,"fetch('version.txt'","fetch('/village/version.txt'");
 if(!MILL.includes(s.k))t=t.replace(/<use href="#mill"[^>]*\/>/g,'');
 const left=t.match(/.{0,20}苗栗.{0,20}/g);if(left)throw new Error(N+' 還有苗栗：'+left.join('｜'));
 fs.mkdirSync(root+'village/'+slug,{recursive:true});fs.writeFileSync(root+'village/'+slug+'/index.html',t);n+=5}
console.log('完成',fs.readdirSync(root+'village',{withFileTypes:true}).filter(d=>d.isDirectory()).length,'個村子');
