/* 🍻 割り勘（v805。表電卓の道具。apps/warikan/ から単独のアプリとしても開ける。はじめて開いたときに読む）
   ① 合計を 入れる → ② 人を ランク1〜4 に 分ける（ランク1が いちばん 多く 払う）→ ③ 払い方を 3つ 提案する（差 小さめ・ふつう・大きめ）。
   ・提案は 10円〜1,000円 の きりのよい 額に そろえ、かならず 合計に 足りる ように、あまりが 少なく、ランクの 順に 高く なる 組み合わせを えらぶ。
   ・「ランク1は 10,000円」のように 額を 決めると（🔒）、残りを ほかの ランクで 分けなおす。
   ・📋 コピー・📤 共有（LINE など）・▦ 表に入れる。名前（部長・先輩 など）を 付けると、コピーの 文は「ランク」ではなく その 名前に なる。
   ・ひな形の「割り勘」の 帯の「🏅 ランク」から は、表の 合計と 人数を 持って 開く（openWarikan({total,n})）。
   ・だれが 立て替えたか まで 精算するのは 💴 立て替え精算（tatekae.js）。中身は excalc_warikan（この端末の中だけ）。 */
(function(){
const KEY='excalc_warikan', UNITS=[1,10,100,500,1000], RANKS=4, MAX_N=200, MAX_AMT=1e9;
const PLANS=[['s','差 小さめ',0.2],['m','ふつう',0.4],['l','差 大きめ',0.8]];   // 1ランク 上がる ごとに、いちばん下の 人の 何割 多く 払うか
const EX=['部長','先輩','同期','後輩'];
const $=id=>document.getElementById(id);
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const line=(v,n)=>String(v==null?'':v).replace(/[\u0000-\u001F\u007F]/g,' ').trim().slice(0,n);
const num=n=>n.toLocaleString('ja-JP',{maximumFractionDigits:2});
const yen=n=>num(n)+'円';
const int=(v,lo,hi,d)=>{ v=Math.round(+v); return isFinite(v)?Math.max(lo,Math.min(hi,v)):d; };

let st=null;   // {v, total, unit, plan:'s'|'m'|'l', ranks:[{name, n:人数, fix:決めた額|null}]×4}

/* ───────── 読み書き ───────── */
function clean(o){
  o=(o&&typeof o==='object')?o:{};
  const t=+o.total, R=Array.isArray(o.ranks)?o.ranks:[];
  return {v:1, total:(isFinite(t)&&t>0)?Math.min(MAX_AMT,Math.round(t*100)/100):0, unit:UNITS.includes(+o.unit)?+o.unit:100, plan:PLANS.some(p=>p[0]===o.plan)?o.plan:'m',
    ranks:Array.from({length:RANKS},(_,i)=>{ const r=(R[i]&&typeof R[i]==='object')?R[i]:{}; return {name:line(r.name,12), n:int(r.n||0,0,MAX_N,0), fix:(typeof r.fix==='number'&&r.fix>=0)?int(r.fix,0,MAX_AMT,null):null}; })};
}
function load(){ let o=null; try{ o=JSON.parse(localStorage.getItem(KEY)||'null'); }catch(_){} st=clean(o); }
function save(){ try{ localStorage.setItem(KEY, JSON.stringify(st)); }catch(_){ toast('保存できませんでした（端末の空きが足りないかもしれません）'); } }
const people=s=>s.ranks.reduce((t,r)=>t+r.n,0);

/* ───────── 提案の 計算 ─────────
   額を 決めた ランク（🔒）を 先に 引き、残りを 重みで 分ける（重み＝1＋段の 差×gap。いちばん下の ランクが 1）。
   下の ランクは きりのよい 額を 前後 いくつか ためし、いちばん上の ランクが 残りを 受けもつ（切り上げ＝かならず 足りる）。
   その中から「あまり＋理想からの ずれ」が いちばん 小さい ものを えらぶ。ランクの 順が 入れかわる ものは 使わず、同じ額・0円は なるべく さける */
function plan(s, gap){
  const u=s.unit, amt=s.ranks.map(r=>r.n>0&&r.fix!=null?r.fix:0);
  const free=s.ranks.map((r,i)=>i).filter(i=>s.ranks[i].n>0&&s.ranks[i].fix==null);
  const left=s.total-s.ranks.reduce((t,r)=>t+(r.fix!=null?r.fix*r.n:0),0);
  if(free.length&&left>0){
    const low=free[free.length-1], w=i=>1+gap*(low-i), N=i=>s.ranks[i].n;
    const W=free.reduce((t,i)=>t+w(i)*N(i),0), ideal=i=>left*w(i)/W, top=free[0], lower=free.slice(1);
    let best=null;
    const go=(k,a,rest)=>{   // k：下の ランクから 順に 決める
      if(k<0){
        const t=Math.max(0,Math.ceil(Math.round(rest/N(top)/u*1e6)/1e6)*u), next=a.length?a[a.length-1][1]:0;
        if(t<next) return;
        const all=a.concat([[top,t]]);
        let c=(t*N(top)-rest)+0.7*all.reduce((x,[i,v])=>x+N(i)*Math.abs(v-ideal(i)),0);
        all.forEach(([,v],j)=>{ if(v===0) c+=left; if(j&&v===all[j-1][1]) c+=left*0.3; });
        if(!best||c<best.c-1e-6) best={c,all};
        return;
      }
      const i=lower[k], f=Math.floor(ideal(i)/u), min=a.length?a[a.length-1][1]:0;
      for(let q=Math.max(0,f-2);q<=f+3;q++){ const v=q*u; if(v>=min) go(k-1,a.concat([[i,v]]),rest-v*N(i)); }
    };
    go(lower.length-1,[],left);
    best.all.forEach(([i,v])=>{ amt[i]=v; });
  }
  const got=s.ranks.reduce((t,r,i)=>t+amt[i]*r.n,0);
  return {amt, got, diff:Math.round((got-s.total)*100)/100};
}
const plans=s=>PLANS.map(p=>Object.assign({id:p[0],label:p[1]},plan(s,p[2])));
const chosen=s=>plans(s).find(p=>p.id===s.plan);
const used=s=>s.ranks.map((r,i)=>i).filter(i=>s.ranks[i].n>0);

/* ───────── 画面 ───────── */
function render(){ $('wrTotal').value=st.total?num(st.total):''; renderRanks(); renderUnits(); renderPlan(); }
function renderRanks(){
  $('wrRanks').innerHTML=st.ranks.map((r,i)=>`<div class="wr-rk r${i+1}" data-i="${i}"><span class="wr-bd"><small>ランク</small>${i+1}</span>
      <input class="wr-name" data-f="name" maxlength="12" autocomplete="off" placeholder="例 ${EX[i]}" aria-label="ランク${i+1}の名前（なくてもよい）" value="${esc(r.name)}">
      <button class="wr-b st" data-a="dn" aria-label="ランク${i+1}の人数を減らす">−</button><input class="wr-n" data-f="n" inputmode="numeric" autocomplete="off" aria-label="ランク${i+1}の人数" value="${r.n}"><button class="wr-b st" data-a="up" aria-label="ランク${i+1}の人数を増やす">＋</button><span class="wr-nin">人</span></div>`).join('');
}
function renderUnits(){ $('wrUnits').innerHTML=UNITS.map(u=>`<button data-a="unit" data-v="${u}" class="${st.unit===u?'on':''}" aria-pressed="${st.unit===u}">${num(u)}円</button>`).join(''); }
const rkName=i=>st.ranks[i].name||('ランク'+(i+1));
function renderPlan(keep){   // keep：いま 打っている 額の 欄（作り直さない）
  const n=people(st), U=used(st), P=plans(st), cur=P.find(p=>p.id===st.plan), ok=st.total>0&&n>0;
  $('wrPeople').textContent=n?'（ぜんぶで '+n+'人）':'';
  const free=U.filter(i=>st.ranks[i].fix==null).length;
  $('wrPlans').innerHTML=!ok ? `<div class="wr-empty">${st.total>0?'② で ランクごとの 人数を 入れると':'① 合計と ② 人数を 入れると'}、ここに 払い方の 案が 出ます。</div>`
    : free<2 ? `<div class="wr-note">${U.length<2?'ランクが 1つ だけなので、みんな 同じ 額です。ほかの ランクにも 人を 入れると、差を つけた 案が 出ます。':'額を 決めて いない ランクが '+(free?'1つ':'ない')+'ので、案は 1つです。'}</div>`
    : `<table class="wr-t"><thead><tr><th scope="col">1人 いくら</th>${P.map(p=>`<th scope="col" class="${p.id===st.plan?'on':''}"><button data-a="plan" data-v="${p.id}" aria-pressed="${p.id===st.plan}">${p.label}</button></th>`).join('')}</tr></thead><tbody>
      ${U.map(i=>`<tr><th scope="row">${esc(rkName(i))}<small>${st.ranks[i].n}人${st.ranks[i].fix!=null?' 🔒':''}</small></th>${P.map(p=>`<td data-p="${p.id}" class="${p.id===st.plan?'on':''}">${num(p.amt[i])}</td>`).join('')}</tr>`).join('')}
      <tr class="sub"><th scope="row">あまり</th>${P.map(p=>`<td data-p="${p.id}" class="${p.id===st.plan?'on':''}">${p.diff<0?'−':''}${num(Math.abs(p.diff))}</td>`).join('')}</tr></tbody></table>
      <div class="wr-note">${P.every(p=>p.amt.join()===P[0].amt.join())?'この きりの よさ だと、3つの 案が 同じに なります。もっと 細かい 額に すると 差が つきます。':'押すと その 案に 決まります。'}</div>`;
  $('wrResSec').hidden=!ok;
  if(ok){
    if(keep) U.forEach(i=>{ const r=$('wrRes').querySelector('.wr-pay[data-i="'+i+'"]'); if(!r) return; const inp=r.querySelector('input'); if(inp!==keep) inp.value=num(cur.amt[i]); payDeco(r,i,cur.amt[i]); });
    else {
      $('wrRes').innerHTML=U.map(i=>`<div class="wr-pay r${i+1}" data-i="${i}"><span class="wr-bd">${i+1}</span><span class="wr-who">${esc(rkName(i))}<small></small></span><input class="wr-amt" data-f="fix" inputmode="decimal" autocomplete="off" aria-label="${esc(rkName(i))}の 1人の額（円）" value="${num(cur.amt[i])}"><span>円</span><button class="wr-b wr-lk" data-a="lock"></button></div>`).join('');
      U.forEach(i=>payDeco($('wrRes').querySelector('.wr-pay[data-i="'+i+'"]'),i,cur.amt[i]));
    }
    $('wrSum').innerHTML=`<div><span>集まる お金</span><b>${yen(cur.got)}</b></div>`+(cur.diff>0?`<div><span>あまり</span><b>${yen(cur.diff)}</b></div>`:cur.diff<0?`<div class="ng"><span>足りない</span><b>${yen(-cur.diff)}</b></div>`:'');
  }
  const A=U.map(i=>cur.amt[i]), hi=Math.max(...A), lo=Math.min(...A);
  $('wrNow').innerHTML=ok&&cur.diff<0 ? `足りない<b class="ng">${yen(-cur.diff)}</b>` : `1人<b>${!ok?'—':hi===lo?yen(hi):num(hi)+'〜'+yen(lo)}</b>`;
  $('wrFoot').querySelectorAll('button').forEach(b=>{ b.disabled=!ok; });
}
function payDeco(r,i,v){
  const f=st.ranks[i].fix!=null, b=r.querySelector('.wr-lk');
  r.classList.toggle('lk',f); r.querySelector('small').textContent=st.ranks[i].n>1?st.ranks[i].n+'人で '+yen(v*st.ranks[i].n):'1人';
  b.textContent=f?'🔒':'🔓'; b.setAttribute('aria-pressed',f); b.setAttribute('aria-label',rkName(i)+(f?'の額を 決めるのを やめる':'を この額に 決める')); b.title=f?'おまかせに もどす':'この額に 決める';
}

/* ───────── 操作 ───────── */
const inNum=v=>{ const a=toolNum(v); return isFinite(a)&&a>=0?Math.min(MAX_AMT,a):null; };
const rkOf=t=>{ const e=t.closest('[data-i]'); return e?st.ranks[+e.dataset.i]:null; };
function onInput(e){   // 打っている 間は 欄を 作り直さない（カーソルが とばない）
  const t=e.target, f=t.dataset.f, r=rkOf(t);
  if(t.id==='wrTotal') st.total=Math.round((inNum(t.value)||0)*100)/100;
  else if(!r) return;
  else if(f==='name') r.name=line(t.value,12);
  else if(f==='n') r.n=int(inNum(t.value)||0,0,MAX_N,0);
  else if(f==='fix'){ const a=inNum(t.value); r.fix=a==null?null:Math.round(a); }   // 額を 打つと その ランクは 決まり（🔒）。消すと おまかせに もどる
  renderPlan(f==='fix'?t:null); save();
}
function onLeave(e){   // 打ち終わったら 12,000 の 形に そろえる
  const t=e.target, f=t.dataset.f, r=rkOf(t);
  if(t.id==='wrTotal') t.value=st.total?num(st.total):'';
  else if(r&&f==='n') t.value=r.n;
  else if(r&&f==='fix'&&t.isConnected){ const c=chosen(st); t.value=num(c.amt[+t.closest('[data-i]').dataset.i]); }
}
async function onClick(e){
  const cell=e.target.closest('td[data-p]'), t=e.target.closest('button[data-a]');
  if(cell){ st.plan=cell.dataset.p; renderPlan(); save(); return; }
  if(!t){ if(e.target.matches('.wr-n,.wr-amt')) e.target.select(); return; }
  const a=t.dataset.a, v=t.dataset.v, r=rkOf(t), i=r?st.ranks.indexOf(r):-1;
  if(a==='copy'){ toolCopyText(text(), '割り勘の結果をコピーしました（LINE などに貼れます）'); return; }
  if(a==='share'){ toolShareText('割り勘', text()); return; }
  if(a==='table'){ toolPasteRows(rows(), '割り勘', closeWarikan); return; }
  if(a==='reset'){
    if((st.total||people(st)) && !await appConfirm('入れた 金額と 人数を 消して、最初から にしますか？', '最初から', 'やめる')) return;
    st=clean({unit:st.unit, plan:st.plan, ranks:st.ranks.map(x=>({name:x.name}))}); save(); render(); $('wrTotal').focus(); return;   // ランクの 名前は 次も 使うので 残す
  }
  if(a==='dn'||a==='up'){ r.n=int(r.n+(a==='up'?1:-1),0,MAX_N,0); t.parentNode.querySelector('.wr-n').value=r.n; renderPlan(); save(); return; }
  if(a==='unit'){ st.unit=+v; renderUnits(); }
  else if(a==='plan') st.plan=v;
  else if(a==='lock') r.fix=r.fix!=null?null:chosen(st).amt[i];
  else return;
  renderPlan(); save();
  const f=$('warikanOverlay').querySelector(a==='lock'?`.wr-pay[data-i="${i}"] .wr-lk`:`[data-a="${a}"][data-v="${v}"]`); if(f) f.focus();   // 描き直した あとも 同じ ボタンに
}

/* ───────── 結果を 出す ───────── */
function text(){
  const c=chosen(st), L=['🍻 割り勘', '合計 '+yen(st.total)+'（'+people(st)+'人）', ''];
  used(st).forEach(i=>L.push('・'+rkName(i)+'（'+st.ranks[i].n+'人）：'+(st.ranks[i].n>1?'1人 ':'')+yen(c.amt[i])));
  if(c.diff>0) L.push('', 'あまり '+yen(c.diff));
  if(c.diff<0) L.push('', '足りない '+yen(-c.diff));
  return L.join('\n');
}
function rows(){
  const c=chosen(st), out=[['ランク','人数','1人','計']];
  used(st).forEach(i=>out.push([rkName(i),st.ranks[i].n,c.amt[i],c.amt[i]*st.ranks[i].n]));
  out.push(['集まる お金',people(st),'',c.got],['合計','','',st.total]);
  if(c.diff) out.push([c.diff>0?'あまり':'足りない','','',Math.abs(c.diff)]);
  return out;
}

/* ───────── 見た目 ───────── */
const CSS=`
#warikanOverlay .wr-modal{ display:flex; flex-direction:column; }
.wr-body{ flex:1; min-height:0; overflow:auto; padding:10px 12px 16px; color:var(--text,#222); font-size:15px; }
.wr-wrap{ max-width:640px; margin:0 auto; }
.wr-sec{ margin:0 0 10px; padding:10px 12px 12px; border-radius:14px; border:1px solid rgba(120,132,156,.25); background:var(--modal-bg,#fff); } .wr-sec[hidden]{ display:none; }
.wr-sec h4{ margin:0 0 8px; font-size:15px; color:var(--acc-text,var(--acc)); } .wr-sec h4 small{ font-weight:normal; font-size:12.5px; color:var(--text-light,#777); }
.wr-sec input{ min-width:0; box-sizing:border-box; height:44px; padding:0 10px; font-size:17px; border:1px solid rgba(120,132,156,.5); border-radius:10px; background:var(--modal-bg,#fff); color:var(--text,#222); }
.wr-tot{ display:flex; align-items:center; gap:8px; } #wrTotal{ flex:1; height:54px; font-size:28px; font-weight:bold; text-align:right; font-variant-numeric:tabular-nums; }
.wr-b,.wr-units button{ min-height:42px; padding:0 10px; border-radius:10px; border:1px solid rgba(120,132,156,.45); background:transparent; color:var(--text,#222); font:inherit; font-size:14px; font-weight:bold; cursor:pointer; white-space:nowrap; touch-action:manipulation; }
.wr-b.pri,.wr-units button.on{ background:var(--acc); border-color:var(--acc); color:var(--on-acc,#fff); } .wr-b:disabled{ opacity:.4; cursor:default; }
.wr-b.st{ flex:none; width:44px; min-height:44px; padding:0; font-size:20px; background:var(--acc); border-color:var(--acc); color:var(--on-acc,#fff); }
.wr-rk,.wr-pay{ display:flex; align-items:center; gap:6px; padding:5px 0; } .wr-rk+.wr-rk,.wr-pay+.wr-pay{ border-top:1px solid rgba(120,132,156,.2); }
.wr-bd{ flex:none; width:44px; height:44px; border-radius:10px; display:flex; flex-direction:column; align-items:center; justify-content:center; font-size:19px; font-weight:bold; line-height:1.05; color:#fff; background:#546e7a; } .wr-bd small{ font-size:9.5px; }
.r1 .wr-bd{ background:#b71c1c; } .r2 .wr-bd{ background:#a84300; } .r3 .wr-bd{ background:#1b5e20; } .r4 .wr-bd{ background:#1f5aa6; } .wr-pay .wr-bd{ width:32px; height:32px; font-size:16px; }
.wr-rk .wr-name{ flex:1 1 0; } .wr-rk .wr-n{ flex:none; width:50px; padding:0 2px; text-align:center; font-size:21px; font-weight:bold; } .wr-nin{ flex:none; font-size:13px; }
.wr-t{ width:100%; border-collapse:separate; border-spacing:0; table-layout:fixed; font-size:16px; font-variant-numeric:tabular-nums; }
.wr-t th,.wr-t td{ padding:7px 4px; border-bottom:1px solid rgba(120,132,156,.25); text-align:right; } .wr-t td{ font-weight:bold; cursor:pointer; white-space:nowrap; }
.wr-t tbody th,.wr-t thead th:first-child{ text-align:left; font-size:13px; line-height:1.3; overflow-wrap:anywhere; } .wr-t tbody th small{ display:block; font-weight:normal; font-size:11.5px; color:var(--text-light,#666); }
.wr-t thead th{ padding:0 2px 4px; } .wr-t thead button{ width:100%; min-height:42px; padding:0 1px; border-radius:10px; border:1px solid rgba(120,132,156,.45); background:transparent; color:var(--text,#222); font:inherit; font-size:13px; font-weight:bold; cursor:pointer; white-space:nowrap; touch-action:manipulation; }
.wr-t thead .on button{ background:var(--acc); border-color:var(--acc); color:var(--on-acc,#fff); } .wr-t td.on{ background:var(--acc-weak,rgba(33,115,70,.12)); } .wr-t .sub th,.wr-t .sub td{ font-size:12.5px; font-weight:normal; border-bottom:0; }
.wr-units{ display:grid; grid-template-columns:repeat(5,1fr); gap:4px; } .wr-units button{ padding:0 2px; font-size:13.5px; } .wr-ul{ margin:12px 0 5px; font-size:12.5px; font-weight:bold; color:var(--text-light,#666); }
.wr-who{ flex:1; min-width:0; font-weight:bold; overflow-wrap:anywhere; line-height:1.3; } .wr-who small{ display:block; font-weight:normal; font-size:12px; color:var(--text-light,#666); }
.wr-pay .wr-amt{ flex:none; width:112px; text-align:right; font-size:20px; font-weight:bold; font-variant-numeric:tabular-nums; } .wr-pay.lk .wr-amt{ border:2px solid var(--acc); } .wr-lk{ flex:none; width:42px; padding:0; }
.wr-sum{ margin-top:6px; border-top:2px solid rgba(120,132,156,.35); padding-top:6px; } .wr-sum div{ display:flex; justify-content:space-between; padding:2px 0; } .ng,.ng b{ color:var(--danger,#c62828) !important; }
.wr-note{ margin-top:8px; font-size:12.5px; line-height:1.6; color:var(--text-light,#666); } .wr-empty{ padding:10px 4px; text-align:center; font-size:13.5px; line-height:1.6; color:var(--text-light,#666); }
.wr-acts{ display:flex; margin-top:10px; } .wr-acts .wr-b{ flex:1; }
.wr-foot{ flex:none; display:flex; align-items:center; gap:6px; padding:8px 12px calc(8px + var(--safe-bottom,0px)); border-top:1px solid rgba(120,132,156,.35); background:var(--modal-bg,#fff); color:var(--text,#222); }
.wr-now{ flex:1; min-width:0; font-size:12.5px; font-weight:bold; } .wr-now b{ display:block; font-size:20px; line-height:1.2; color:var(--acc-text,var(--acc)); white-space:nowrap; font-variant-numeric:tabular-nums; }
@media (max-width:360px){ .wr-body{ padding:8px 8px 12px; } .wr-sec{ padding:8px 9px 10px; } .wr-now b{ font-size:16px; } .wr-foot{ padding-left:8px; padding-right:8px; } .wr-rk{ gap:4px; } .wr-t{ font-size:14.5px; } .wr-t thead button{ font-size:12px; } .wr-pay .wr-amt{ width:96px; font-size:18px; } }
`;
function ensureDom(){
  if($('warikanOverlay')) return;
  const stl=document.createElement('style'); stl.id='wrStyle'; stl.textContent=CSS; document.head.appendChild(stl);
  const box=document.createElement('div');
  box.innerHTML=`<div class="modal-overlay" id="warikanOverlay">
  <div class="modal vol-modal wr-modal modal-full" style="position:relative">
    <div class="modal-header"><span>🍻 割り勘</span><button class="modal-close" onclick="closeWarikan()" aria-label="閉じる">✕</button></div>
    <div class="wr-body"><div class="wr-wrap">
      <section class="wr-sec"><h4>① 合計</h4><div class="wr-tot"><input id="wrTotal" inputmode="decimal" autocomplete="off" placeholder="例 20000" aria-label="合計（円）" enterkeyhint="done"><span>円</span></div></section>
      <section class="wr-sec"><h4>② 人を ランクに 分ける <small id="wrPeople"></small></h4><div id="wrRanks"></div><div class="wr-note">ランク1の 人が いちばん 多く 払います。使わない ランクは 0人の ままで だいじょうぶです。</div></section>
      <section class="wr-sec"><h4>③ 払い方の 案</h4><div id="wrPlans"></div>
        <div class="wr-ul">きりの よい 額に そろえる</div><div class="wr-units" id="wrUnits" role="group" aria-label="きりの よい 額に そろえる"></div></section>
      <section class="wr-sec" id="wrResSec" hidden><h4>💴 1人の 額 <small>（直すと 🔒 に なり、残りを 分けなおします）</small></h4><div id="wrRes"></div><div class="wr-sum" id="wrSum" aria-live="polite"></div>
        <div class="wr-acts"><button class="wr-b" data-a="table">▦ 表に入れる</button></div></section>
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
/* from：表の 割り勘から 開いた とき、その 合計と 人数。人数が 前と ちがう ときは、みんな ランク4 から 始める */
function openWarikan(from){
  ensureDom(); load();
  if(from && from.total>0){
    const o=Object.assign({}, st, {total:from.total});
    if(people(st)!==from.n) o.ranks=st.ranks.map((r,i)=>({name:r.name, n:i===RANKS-1?from.n:0}));
    st=clean(o); save();
  }
  openDlg('warikanOverlay'); render();
}
function closeWarikan(){ if($('warikanOverlay')&&isDlgOpen('warikanOverlay')) closeDlg('warikanOverlay'); }

window.WARI={ state:()=>JSON.parse(JSON.stringify(st)), plans:s=>plans(clean(s||st)), text, rows, clean };
Object.assign(window, { openWarikan, closeWarikan });
})();
