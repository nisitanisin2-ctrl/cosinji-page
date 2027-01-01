/* 🍻 割り勘（v805。表電卓の道具。apps/warikan/ から単独のアプリとしても開ける。はじめて開いたときに読む）
   飲み会・食事会 などの お金を 人数で 割る。上司・先輩が 多めに 払う ときは、その分を 先に 引いて ほかの人の 1人分を 出す。
   ・👔 多めに 払う人：「この額を払う」（10,000円 出す）か「みんな＋この額」（ほかの人より 2,000円 多く）。
   ・ほかの人の 分は 1円〜1,000円 の 単位で 切り上げ。あまる お金・足りない お金も 出す。
   ・📋 コピー・📤 共有（LINE など）・▦ 表に入れる。
   ・ひな形の「割り勘」の 帯の「👔 多め」から は、表の 合計と 人数を 持って 開く（openWarikan({total,n})）。
   ・だれが 立て替えたか まで 精算するのは 💴 立て替え精算（tatekae.js）。中身は excalc_warikan（この端末の中だけ）。 */
(function(){
const KEY='excalc_warikan', UNITS=[1,10,100,500,1000], MAX_N=200, MAX_P=20, MAX_AMT=1e9;
const $=id=>document.getElementById(id);
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const line=(v,n)=>String(v==null?'':v).replace(/[\u0000-\u001F\u007F]/g,' ').trim().slice(0,n);
const num=n=>n.toLocaleString('ja-JP',{maximumFractionDigits:2});
const yen=n=>num(n)+'円';
const int=(v,lo,hi,d)=>{ v=Math.round(+v); return isFinite(v)?Math.max(lo,Math.min(hi,v)):d; };

let st=null;   // {v, total, n:ぜんぶの人数, unit:切り上げ, list:[{n:名前, m:'fix' この額を払う|'add' みんな＋この額, a:円}]}

/* ───────── 読み書き ───────── */
function clean(o){
  o=(o&&typeof o==='object')?o:{};
  const list=(Array.isArray(o.list)?o.list:[]).filter(p=>p&&typeof p==='object').slice(0,MAX_P)
    .map(p=>({n:line(p.n,20), m:p.m==='add'?'add':'fix', a:int(p.a,0,MAX_AMT,0)}));
  const t=+o.total;
  return {v:1, total:(isFinite(t)&&t>0)?Math.min(MAX_AMT,Math.round(t*100)/100):0, n:Math.max(1,list.length,int(o.n,1,MAX_N,2)), unit:UNITS.includes(+o.unit)?+o.unit:1, list};
}
function load(){ let o=null; try{ o=JSON.parse(localStorage.getItem(KEY)||'null'); }catch(_){} st=clean(o); }
function save(){ try{ localStorage.setItem(KEY, JSON.stringify(st)); }catch(_){ toast('保存できませんでした（端末の空きが足りないかもしれません）'); } }

/* ───────── 計算 ─────────
   「この額を払う」人の 分と「みんな＋」の 上乗せを 先に 引き、残りを「この額を払う」人 いがいの 人数で 割って 切り上げる */
function calc(s){
  const sum=m=>s.list.reduce((t,p)=>t+(p.m===m?p.a:0),0);
  const add=s.list.filter(p=>p.m==='add').length, rest=Math.max(0,s.n-s.list.length), share=rest+add;
  const left=s.total-sum('fix')-sum('add');
  const per=(share>0&&left>0)?Math.ceil(Math.round(left/share/s.unit*1e6)/1e6)*s.unit:0;   // 1e6：小数の 誤差で 1つ上に ならない ように
  const pay=s.list.map((p,i)=>({n:p.n||('多めの人'+(s.list.length>1?i+1:'')), pay:p.m==='fix'?p.a:per+p.a}));
  const got=pay.reduce((t,p)=>t+p.pay,0)+per*rest;
  return {per, rest, pay, got, diff:Math.round((got-s.total)*100)/100};
}

/* ───────── 画面 ───────── */
function render(){ renderHead(); renderPeople(); renderUnits(); renderRes(); }
function renderHead(){ $('wrTotal').value=st.total?num(st.total):''; $('wrN').value=st.n; }
function renderPeople(){
  $('wrList').innerHTML=st.list.map((p,i)=>`<div class="wr-row" data-i="${i}">
      <div class="wr-l1"><input class="wr-name" data-f="n" maxlength="20" autocomplete="off" placeholder="名前" aria-label="名前" value="${esc(p.n)}"><input class="wr-amt" data-f="a" inputmode="decimal" autocomplete="off" placeholder="0" aria-label="金額（円）" value="${p.a?num(p.a):''}"><span>円</span><button class="wr-b wr-x" data-a="del" aria-label="この人を外す">✕</button></div>
      <div class="wr-seg" role="group" aria-label="払い方">${[['fix','この額を払う'],['add','みんな＋この額']].map(o=>`<button data-a="mode" data-v="${o[0]}" class="${p.m===o[0]?'on':''}" aria-pressed="${p.m===o[0]}">${o[1]}</button>`).join('')}</div>
      <div class="wr-q">${[1000,5000,10000].map(v=>`<button data-a="plus" data-v="${v}">＋${num(v)}</button>`).join('')}</div>
    </div>`).join('')
    +`<div class="wr-q">${[['上司','＋ 上司'],['先輩','＋ 先輩'],['','＋ ほかの人']].map(o=>`<button class="wr-add" data-a="new" data-v="${o[0]}">${o[1]}</button>`).join('')}</div>`
    +(st.list.length?'':'<div class="wr-note">みんな 同じ 額なら、ここは 入れなくて だいじょうぶです。</div>');
}
function renderUnits(){ $('wrUnits').innerHTML=UNITS.map(u=>`<button data-a="unit" data-v="${u}" class="${st.unit===u?'on':''}" aria-pressed="${st.unit===u}">${num(u)}円</button>`).join(''); }
function renderRes(){
  const r=calc(st), has=st.list.length>0, row=(a,v,c)=>`<div class="wr-r ${c||''}"><span>${a}</span><b>${yen(v)}</b></div>`;
  const who=has?'ほかの人 1人':'1人';
  $('wrRes').innerHTML=st.total>0
    ? row('合計（'+st.n+'人）',st.total)+r.pay.map(p=>row(esc(p.n),p.pay)).join('')+(r.rest?row(has?'ほかの '+r.rest+'人（1人）':'1人',r.per,'main'):'')
      +(r.diff>0?row('あまり',r.diff):r.diff<0?row('足りない',-r.diff,'ng'):'')
      +`<div class="wr-acts"><button class="wr-b" data-a="table">▦ 表に入れる</button></div>`
    : '<div class="wr-empty">合計の 金額を 入れると、ここに 1人いくらが 出ます。</div>';
  $('wrNow').innerHTML=st.total>0&&r.diff<0 ? `足りない<b class="ng">${yen(-r.diff)}</b>` : `${who}<b>${st.total>0&&r.rest?yen(r.per):'—'}</b>`;
  $('wrFoot').querySelectorAll('button').forEach(b=>{ b.disabled=!(st.total>0); });
}

/* ───────── 操作 ───────── */
function setN(v){
  const min=Math.max(1,st.list.length);
  if(v<min && st.list.length>1) toast('多めに払う人が '+min+'人 います');
  st.n=int(v,min,MAX_N,st.n); $('wrN').value=st.n; renderRes(); save();
}
const inNum=v=>{ const a=toolNum(v); return isFinite(a)&&a>0?Math.min(MAX_AMT,a):0; };
function onInput(e){   // 打っている 間は 欄を 作り直さない（カーソルが とばない）
  const t=e.target;
  if(t.id==='wrTotal') st.total=Math.round(inNum(t.value)*100)/100;
  else if(t.id==='wrN'){ const v=toolNum(t.value); if(!(v>=Math.max(1,st.list.length)&&v<=MAX_N)) return; st.n=Math.round(v); }
  else {
    const row=t.closest('.wr-row'), p=row&&st.list[+row.dataset.i]; if(!p) return;
    if(t.dataset.f==='n') p.n=line(t.value,20); else p.a=Math.round(inNum(t.value));
  }
  renderRes(); save();
}
function onLeave(e){   // 打ち終わったら 12,000 の 形に そろえる
  const t=e.target;
  if(t.id==='wrTotal') t.value=st.total?num(st.total):'';
  else if(t.id==='wrN'){ const v=toolNum(t.value); if(isFinite(v)) setN(v); else t.value=st.n; }
  else if(t.dataset.f==='a'){ const p=st.list[+t.closest('.wr-row').dataset.i]; if(p) t.value=p.a?num(p.a):''; }
}
async function onClick(e){
  const t=e.target.closest('button[data-a]'); if(!t) return;
  const a=t.dataset.a, v=t.dataset.v, row=t.closest('.wr-row'), i=row?+row.dataset.i:-1, p=st.list[i];
  if(a==='dn'||a==='up'){ setN(st.n+(a==='up'?1:-1)); return; }
  if(a==='copy'){ toolCopyText(text(), '割り勘の結果をコピーしました（LINE などに貼れます）'); return; }
  if(a==='share'){ toolShareText('割り勘', text()); return; }
  if(a==='table'){ toolPasteRows(rows(), '割り勘', closeWarikan); return; }
  if(a==='reset'){
    if((st.total||st.list.length) && !await appConfirm('入れた 金額と 人を 消して、最初から にしますか？', '最初から', 'やめる')) return;
    st=clean({unit:st.unit}); save(); render(); $('wrTotal').focus(); return;
  }
  if(a==='unit'){ st.unit=+v; renderUnits(); }
  else if(a==='new'){
    if(st.list.length>=MAX_P){ toast('多めに払う人は '+MAX_P+'人までです'); return; }
    const same=v?st.list.filter(x=>x.n.replace(/\d+$/,'')===v).length:0;
    st.list.push({n:v+(same?same+1:''), m:'fix', a:0});
    if(st.n<st.list.length){ st.n=st.list.length; $('wrN').value=st.n; }
    renderPeople();
  }
  else if(!p) return;
  else if(a==='del'){ st.list.splice(i,1); renderPeople(); }
  else if(a==='mode'){ p.m=v; renderPeople(); }
  else if(a==='plus'){ p.a=Math.min(MAX_AMT,p.a+ +v); renderPeople(); }
  renderRes(); save();
  /* 描き直した あとも 同じ 所に（足した ときは 金額の 欄に） */
  const q=a==='unit'?`#wrUnits [data-v="${v}"]`:a==='new'?`.wr-row[data-i="${st.list.length-1}"] .${v?'wr-amt':'wr-name'}`:a==='del'?'#wrList .wr-add':`.wr-row[data-i="${i}"] [data-a="${a}"][data-v="${v}"]`;
  const f=$('warikanOverlay').querySelector(q); if(f) f.focus();
}

/* ───────── 結果を 出す ───────── */
function text(){
  const r=calc(st), L=['🍻 割り勘', '合計 '+yen(st.total)+'（'+st.n+'人）', ''];
  r.pay.forEach(p=>L.push('・'+p.n+'：'+yen(p.pay)));
  if(r.rest) L.push('・'+(r.pay.length?'ほかの '+r.rest+'人：'+(r.rest>1?'1人 ':''):'1人：')+yen(r.per));
  if(r.diff>0) L.push('', 'あまり '+yen(r.diff));
  if(r.diff<0) L.push('', '足りない '+yen(-r.diff));
  return L.join('\n');
}
function rows(){
  const r=calc(st), out=[['名前','人数','1人','計']];
  r.pay.forEach(p=>out.push([p.n,1,p.pay,p.pay]));
  if(r.rest) out.push([r.pay.length?'ほかの人':'みんな',r.rest,r.per,r.per*r.rest]);
  out.push(['集まる お金',st.n,'',r.got],['合計','','',st.total]);
  if(r.diff) out.push([r.diff>0?'あまり':'足りない','','',Math.abs(r.diff)]);
  return out;
}

/* ───────── 見た目 ───────── */
const CSS=`
#warikanOverlay .wr-modal{ display:flex; flex-direction:column; }
.wr-body{ flex:1; min-height:0; overflow:auto; padding:10px 12px 16px; color:var(--text,#222); font-size:15px; }
.wr-wrap{ max-width:640px; margin:0 auto; }
.wr-sec{ margin:0 0 10px; padding:10px 12px 12px; border-radius:14px; border:1px solid rgba(120,132,156,.25); background:var(--modal-bg,#fff); }
.wr-sec h4{ margin:0 0 8px; font-size:15px; color:var(--acc-text,var(--acc)); } .wr-sec h4 small{ font-weight:normal; font-size:12.5px; color:var(--text-light,#777); }
.wr-sec input{ min-width:0; box-sizing:border-box; height:44px; padding:0 10px; font-size:17px; border:1px solid rgba(120,132,156,.5); border-radius:10px; background:var(--modal-bg,#fff); color:var(--text,#222); }
.wr-line{ display:flex; align-items:center; gap:8px; } .wr-line+.wr-line{ margin-top:8px; } .wr-line>label{ flex:none; width:3.2em; font-weight:bold; font-size:14px; }
#wrTotal{ flex:1; height:52px; font-size:26px; font-weight:bold; text-align:right; font-variant-numeric:tabular-nums; }
#wrN{ width:76px; text-align:center; font-size:22px; font-weight:bold; }
.wr-b,.wr-seg button,.wr-q button,.wr-units button{ min-height:42px; padding:0 10px; border-radius:10px; border:1px solid rgba(120,132,156,.45); background:transparent; color:var(--text,#222); font:inherit; font-size:14px; font-weight:bold; cursor:pointer; white-space:nowrap; touch-action:manipulation; }
.wr-b.st{ width:48px; min-height:44px; padding:0; font-size:20px; background:var(--acc); border-color:var(--acc); color:var(--on-acc,#fff); }
.wr-b.pri,.wr-seg button.on,.wr-units button.on{ background:var(--acc); border-color:var(--acc); color:var(--on-acc,#fff); } .wr-b:disabled{ opacity:.4; cursor:default; }
.wr-row{ display:flex; flex-direction:column; gap:6px; padding:8px; margin:0 0 8px; border-radius:12px; border:1px solid rgba(120,132,156,.35); }
.wr-l1{ display:flex; align-items:center; gap:6px; } .wr-name{ flex:1 1 0; } .wr-amt{ flex:1.25 1 0; text-align:right; font-weight:bold; font-variant-numeric:tabular-nums; } .wr-x{ flex:none; width:42px; padding:0; }
.wr-seg{ display:grid; grid-template-columns:1fr 1fr; gap:5px; } .wr-q{ display:grid; grid-template-columns:repeat(3,1fr); gap:5px; } .wr-units{ display:grid; grid-template-columns:repeat(5,1fr); gap:4px; }
.wr-seg button,.wr-q button,.wr-units button{ padding:0 2px; font-size:13.5px; } .wr-q .wr-add{ border-style:dashed; color:var(--acc-text,var(--acc)); }
.wr-note{ margin-top:8px; font-size:12.5px; line-height:1.6; color:var(--text-light,#666); } .wr-empty{ padding:10px 4px; text-align:center; font-size:13.5px; line-height:1.6; color:var(--text-light,#666); }
.wr-r{ display:flex; justify-content:space-between; align-items:baseline; gap:10px; padding:5px 0; } .wr-r+.wr-r{ border-top:1px solid rgba(120,132,156,.2); } .wr-r span{ overflow-wrap:anywhere; } .wr-r b{ white-space:nowrap; font-size:17px; font-variant-numeric:tabular-nums; }
.wr-r.main b{ font-size:26px; color:var(--acc-text,var(--acc)); } .wr-r.ng,.wr-now .ng{ color:var(--danger,#c62828) !important; }
.wr-acts{ display:flex; margin-top:10px; } .wr-acts .wr-b{ flex:1; }
.wr-foot{ flex:none; display:flex; align-items:center; gap:6px; padding:8px 12px calc(8px + var(--safe-bottom,0px)); border-top:1px solid rgba(120,132,156,.35); background:var(--modal-bg,#fff); color:var(--text,#222); }
.wr-now{ flex:1; min-width:0; font-size:12.5px; font-weight:bold; } .wr-now b{ display:block; font-size:24px; line-height:1.2; color:var(--acc-text,var(--acc)); white-space:nowrap; font-variant-numeric:tabular-nums; }
@media (max-width:360px){ .wr-body{ padding:8px 8px 12px; } .wr-sec{ padding:8px 9px 10px; } .wr-now b{ font-size:20px; } }
`;
function ensureDom(){
  if($('warikanOverlay')) return;
  const stl=document.createElement('style'); stl.id='wrStyle'; stl.textContent=CSS; document.head.appendChild(stl);
  const box=document.createElement('div');
  box.innerHTML=`<div class="modal-overlay" id="warikanOverlay">
  <div class="modal vol-modal wr-modal modal-full" style="position:relative">
    <div class="modal-header"><span>🍻 割り勘</span><button class="modal-close" onclick="closeWarikan()" aria-label="閉じる">✕</button></div>
    <div class="wr-body"><div class="wr-wrap">
      <section class="wr-sec">
        <div class="wr-line"><label for="wrTotal">合計</label><input id="wrTotal" inputmode="decimal" autocomplete="off" placeholder="例 20000" enterkeyhint="done"><span>円</span></div>
        <div class="wr-line"><label for="wrN">人数</label><button class="wr-b st" data-a="dn" aria-label="人数を減らす">−</button><input id="wrN" inputmode="numeric" autocomplete="off" enterkeyhint="done"><button class="wr-b st" data-a="up" aria-label="人数を増やす">＋</button><span>人</span></div>
      </section>
      <section class="wr-sec"><h4>👔 多めに払う人 <small>（人数に 入れて 数えます）</small></h4><div id="wrList"></div></section>
      <section class="wr-sec"><h4>切り上げ <small>（ほかの人の 分を 集めやすく）</small></h4><div class="wr-units" id="wrUnits" role="group" aria-label="切り上げ"></div></section>
      <section class="wr-sec"><h4>💴 だれが いくら</h4><div id="wrRes" aria-live="polite"></div></section>
      <button class="wr-b" data-a="reset">🧹 最初から</button>
    </div></div>
    <div class="wr-foot" id="wrFoot"><div class="wr-now" id="wrNow"></div><button class="wr-b" data-a="share">📤 共有</button><button class="wr-b pri" data-a="copy">📋 コピー</button></div>
  </div></div>`;
  while(box.firstElementChild) document.body.appendChild(box.firstElementChild);
  const ov=$('warikanOverlay');
  ov.addEventListener('input', onInput); ov.addEventListener('focusout', onLeave); ov.addEventListener('click', onClick);
  ov.addEventListener('keydown', e=>{ if(e.target.tagName!=='INPUT'||e.key==='Escape') return; e.stopPropagation(); if(e.key==='Enter'&&!e.isComposing){ e.preventDefault(); e.target.blur(); } });
  if(typeof applyNpToolFull==='function') applyNpToolFull();
}
/* from：表の 割り勘から 開いた とき、その 合計と 人数（多めに 払う人と 切り上げは 前に 入れた もの） */
function openWarikan(from){
  ensureDom(); load();
  if(from && from.total>0){ st=clean(Object.assign({}, st, {total:from.total, n:from.n})); save(); }
  openDlg('warikanOverlay'); render();
}
function closeWarikan(){ if($('warikanOverlay')&&isDlgOpen('warikanOverlay')) closeDlg('warikanOverlay'); }

window.WARI={ state:()=>JSON.parse(JSON.stringify(st)), calc:s=>calc(clean(s||st)), text, rows, clean };
Object.assign(window, { openWarikan, closeWarikan });
})();
