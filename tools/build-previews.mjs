// 讓後來加入的夥伴，把名片傳到 LINE 時會出現自己的名字、職業和照片。
// GitHub 會定時執行（.github/workflows/previews.yml）：讀公開名單，替每位夥伴產生
//   <網址名稱>/index.html   只有分享用的標題和圖片網址，內容仍由 card.js 即時讀取
//   previews 分支的圖片      每次整個覆蓋，不留舊照片；夥伴下架後，下次執行就會刪掉
// 用法：node tools/build-previews.mjs <圖片資料夾>
import fs from 'fs';import vm from 'vm';import path from 'path';import crypto from 'crypto';import os from 'os';import {execFileSync} from 'child_process';
const root=path.resolve(import.meta.dirname,'..'),out=path.resolve(process.argv[2]),MARK='<!-- 自動產生：tools/build-previews.mjs -->',IMG='https://raw.githubusercontent.com/richmiaoli/rich/previews/',VER='2';
const ctx={};ctx.window=ctx;vm.createContext(ctx);vm.runInContext(fs.readFileSync(root+'/config.js','utf8'),ctx);vm.runInContext(fs.readFileSync(root+'/figure.js','utf8'),ctx);
const API=process.env.RICH_API||ctx.window.RICH_API,{fig,CARD_BG}=ctx.window;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt()+';'),get=async q=>{for(let i=0;;i++)try{const r=await fetch(API+q,{signal:AbortSignal.timeout(60000)}),j=await r.json();if(!j||!j.ok&&q.startsWith('?a=list'))throw new Error('後台沒有回應名單');return j}catch(e){if(i>2)throw e;await new Promise(r=>setTimeout(r,5000))}};
const {list}=await get('?a=list');if(!Array.isArray(list))throw new Error('名單格式不對');
const mine=d=>{try{return fs.readFileSync(path.join(root,d,'index.html'),'utf8').includes(MARK)}catch{return false}};
const old=fs.readdirSync(root,{withFileTypes:true}).filter(d=>d.isDirectory()&&!d.name.startsWith('.')&&mine(d.name)).map(d=>d.name);
const keep=new Set,tmp=fs.mkdtempSync(path.join(os.tmpdir(),'pv-'));fs.mkdirSync(out,{recursive:true});
const RAY=(n,a,b)=>Array.from({length:n},(_,i)=>`<path transform="rotate(${i*360/n})" d="M-${i%2?3:9} -1100L0 -${a}L${i%2?3:9} -1100Z"/>`).join('');
const page=(p,ph)=>{const G=CARD_BG[p.bg]||CARD_BG.sun,f=fig(p.look||{},!(p.look&&p.look.prop)),nm=[...p.name].length;return`<!DOCTYPE html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none';style-src 'unsafe-inline';img-src data:"><style>*{box-sizing:border-box;margin:0}body{position:relative;width:1200px;height:630px;overflow:hidden;background:${G[1]};color:#40222b;font-family:'Noto Serif CJK TC','Noto Serif TC',serif;font-weight:700}
.r{position:absolute;left:-820px;top:-785px;width:2200px;color:${G[2]}}.c{position:absolute;left:76px;top:43px;width:400px;height:544px;padding:11px;border-radius:26px;background:#fffaf3;transform:rotate(-4deg);box-shadow:0 24px 48px -12px #40222b70}.i{height:100%;border:1.5px solid #a97a2a;border-radius:17px;padding:5px}.j{height:100%;border:1px solid #d9bd85;border-radius:12px;padding:16px 26px}.m{display:block;height:30px;margin:0 auto 12px;color:#a97a2a}
.p{height:440px;padding:5px;border:1.5px solid #a97a2a;border-radius:160px 160px 10px 10px/125px 125px 10px 10px}.p>*{display:block;width:100%;height:100%;object-fit:cover;border-radius:154px 154px 6px 6px/119px 119px 6px 6px}
.t{position:absolute;left:560px;right:56px;top:0;height:630px;display:flex;flex-direction:column;justify-content:center;gap:16px}h1{font-size:${nm>12?46:nm>7?58:76}px;line-height:1.25;overflow-wrap:anywhere}h2{font-size:34px;line-height:1.4;font-weight:500;overflow-wrap:anywhere}li{font-size:29px;line-height:1.5;overflow-wrap:anywhere}ul{list-style:none;padding:0;display:grid;gap:4px}</style>
<svg class="r" viewBox="-1100 -1100 2200 2200" fill="currentColor">${RAY(36,150)}</svg><div class="c"><div class="i"><div class="j"><svg class="m" viewBox="0 0 170 30" fill="currentColor"><path d="M16 5A10 10 0 1 0 16 25A13 13 0 0 1 16 5ZM154 5A10 10 0 1 1 154 25A13 13 0 0 0 154 5Z"/><path d="M50 6A9 9 0 0 0 50 24ZM120 6A9 9 0 0 1 120 24Z"/><path d="M85 0L88.500 11.500L100 15L88.500 18.500L85 30L81.500 18.500L70 15L81.500 11.500Z"/></svg><div class="p">${ph?`<img src="${ph}">`:`<svg viewBox="0 0 300 400" preserveAspectRatio="xMidYMid slice"><path d="M0 0H300V400H0Z" fill="${G[3]}"/><g fill="#fff" opacity=".28" transform="translate(150 200)">${RAY(24,120)}</g><circle cx="150" cy="200" r="119" fill="#fff" opacity=".35"/><circle cx="150" cy="200" r="106" fill="${G[4]}"/><path d="M0 330C10 306 40 306 48 326C66 312 92 322 92 346C120 336 140 344 150 352C164 342 186 336 208 346C210 322 236 312 254 326C262 306 290 308 300 330V400H0Z" fill="#fff3e6"/><g transform="translate(73 150) scale(2.4)">${f}</g></svg>`}</div></div></div></div>
<div class="t"><h1>${esc(p.name)}</h1>${p.job?`<h2>${esc(p.job)}</h2>`:''}<ul>${(p.tags||[]).slice(0,3).map(t=>`<li>#${esc(t)}</li>`).join('')}</ul></div>`};
const shell=(p,sg)=>{const n=esc(p.name),d=esc(p.job||'點開認識這位夥伴'),u='https://imrich.tw/'+p.slug+'/';return`<!DOCTYPE html>
<html lang="zh-Hant">
<head>
${MARK}<!-- sig:${sg} -->
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${n}</title>
<meta name="robots" content="noindex,nofollow"><meta name="description" content="${d}"><meta property="og:title" content="${n}"><meta property="og:description" content="${d}"><meta property="og:url" content="${u}"><meta property="og:image" content="${IMG}${p.slug}.png?v=${sg}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">
${fs.readFileSync(root+'/404.html','utf8').match(/<link rel="preconnect"[\s\S]*?<\/style>|<link rel="stylesheet"[\s\S]*?<\/style>|<style>[\s\S]*?<\/style>/)[0]}
</head>
<body><p id="wait">名片打開中</p>
<script src="/config.js"></script><script src="/figure.js"></script><script src="/card.js" data-base=""></script>
</body></html>
`};
let made=0,same=0,bad=0;
for(const p of list){
  if(p.base||!/^[a-z][a-z0-9-]{2,19}$/.test(p.slug||'')||!p.name)continue;            // 最早 10 位有自己的固定頁
  const dir=path.join(root,p.slug);if(fs.existsSync(dir)&&!mine(p.slug)||fs.existsSync(dir+'.html')){console.log('略過（和網站資料夾同名）');continue}
  const sg=crypto.createHash('sha256').update(JSON.stringify([VER,p.name,p.job,p.tags,p.bg,p.look,p.photo,p.at])).digest('hex').slice(0,12),png=path.join(out,p.slug+'.png'),f=path.join(dir,'index.html');
  keep.add(p.slug);
  if(fs.existsSync(png)&&fs.existsSync(f)&&fs.readFileSync(f,'utf8').includes('sig:'+sg)){same++;continue}
  try{let ph='';if(p.photo){const j=await get('?a=one&id='+p.slug);if(j.ok&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(j.photo||''))ph=j.photo}
    const h=path.join(tmp,'c.html'),t=path.join(tmp,'c.png');fs.writeFileSync(h,page(p,ph));fs.rmSync(t,{force:true});
    execFileSync(process.env.CHROME||'google-chrome',['--headless=new','--no-sandbox','--disable-gpu','--hide-scrollbars','--window-size=1200,630','--user-data-dir='+path.join(tmp,'u'),'--screenshot='+t,'file://'+h],{stdio:'ignore',timeout:60000});
    fs.copyFileSync(t,png);fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(f,shell(p,sg));made++}catch(e){bad++;console.log('有一位這次沒做成，下次再試：'+String(e.message).slice(0,80))}
}
let gone=0;for(const d of old)if(!keep.has(d)){fs.rmSync(path.join(root,d),{recursive:true});gone++}
for(const f of fs.readdirSync(out))if(f.endsWith('.png')&&!keep.has(f.slice(0,-4)))fs.rmSync(path.join(out,f));
fs.rmSync(tmp,{recursive:true,force:true});if(made||gone)fs.writeFileSync(out+'.changed','1');
console.log(`公開名片 ${list.length} 張；新做 ${made}、沒變 ${same}、失敗 ${bad}、下架刪除 ${gone}`);
