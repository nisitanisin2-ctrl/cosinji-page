/* 東鉢ガイド：3Dマップの プログラム（v726〜。index.html から 分けた。マップの 画面を 開いた ときだけ 読みこむので、はじめの 表示が 速い）
   index.html の load3D() が「map3d.js?v=しるし」で 読み、window.tohachi3D(ページの 名前) → build3D を もらう。
   ページの 名前：かわらない もの（$・store・GEO3D・COURSES3D・toast など）は 下で 受けとる。
   かわる 値（ENV3D・MY3D・NAME3D・curShow・curTab・full3d・ovr3d・selected）は PAGE.名前 で いつも 今の 値を 読む（3D から ページの 名前は 書きかえない）。
   中身を かえたら node tests/tohachi-imgver.js --write で しるしを 書きなおす */
window.tohachi3D=function(PAGE){
"use strict";
const {$,$$,C3D,COURSES,COURSES3D,COURSE_IDS,GEO3D,LIFTS3D,LVC,LVS,LVSH,MAPS,MAXPARK,MAXTREE,ORIGN,RC3D,RUN3D,SEED3D,SHOW3D,SV3D_LIFTS,SV_ORDER,course3d,deleteMy3d,envClean,findItem,icoLab,img3D,isMy,okPts,pickCourse,reduce,resetCourse3d,rng,saveCourse3d,saveEnv,saveMy3d,saveNames,setFull3d,sideOf,store,svCourses3D,toast}=PAGE;
// 地図のように動かす：
//  1本指・左ドラッグ＝移動（地面をつかんで動かす。はなすと少しすべる）
//  2本指＝ピンチで拡大・縮小、ひねって回転（どちらも指の間を中心に）、2本指をそろえて上下＝傾き
//  右ドラッグ（または Ctrl・Shift・⌥ を押しながらドラッグ）＝回転と傾き、ホイール＝カーソルの所へ拡大
//  ダブルタップ・ダブルクリック＝その場所へ拡大（Shift＋ダブルクリックで縮小）
function mapControls3D(THREE,camera,dom,o){
  const target=new THREE.Vector3(), UP=new THREE.Vector3(0,1,0), ptr=new Map(), fns=[], rc=new THREE.Raycaster(), ndc=new THREE.Vector2();
  const sph=new THREE.Spherical(), off=new THREE.Vector3(), dir=new THREE.Vector3(), rx=new THREE.Vector3(), fw=new THREE.Vector3();
  let one=null, two=null, inert=null, zanim=null, lastTap=null, multi=false, vel=[], rect=null, rpT=0, lastType="mouse";
  const C={target, enabled:true, tapZoom:true, paint:false, addEventListener(t,f){ if(t==="start") fns.push(f); }, update, stop, clamp, repivot};
  function fire(){ fns.forEach(f=>f()); }
  function wrap(a){ return Math.atan2(Math.sin(a),Math.cos(a)); }
  function setRay(cx,cy){ rect=dom.getBoundingClientRect(); ndc.set((cx-rect.left)/rect.width*2-1,-((cy-rect.top)/rect.height)*2+1); rc.setFromCamera(ndc,camera); return rc; }
  function ground(cx,cy){ return o.groundRay(setRay(cx,cy)); }
  function onPlane(cx,cy,h){ setRay(cx,cy); const d=rc.ray.direction, p=rc.ray.origin; if(Math.abs(d.y)<1e-4) return null; const t=(h-p.y)/d.y; return t>0?p.clone().addScaledVector(d,t):null; }
  function dist(){ return camera.position.distanceTo(target); }
  function size(){ return [Math.max(320,rect?rect.width:dom.clientWidth),Math.max(320,rect?rect.height:dom.clientHeight)]; }
  function move(dx,dz){ target.x+=dx; target.z+=dz; camera.position.x+=dx; camera.position.z+=dz; }
  function limit(dx,dz){ const lim=dist()*.4, l=Math.hypot(dx,dz); return l>lim?[dx*lim/l,dz*lim/l]:[dx,dz]; }
  function zoomAt(P,f){ const r=dist(); f=Math.max(o.minR/r,Math.min(o.maxR/r,f)); camera.position.sub(P).multiplyScalar(f).add(P); target.sub(P).multiplyScalar(f).add(P); }
  function rotAt(P,a){ camera.position.sub(P).applyAxisAngle(UP,a).add(P); target.sub(P).applyAxisAngle(UP,a).add(P); }
  function orbit(dth,dphi){ off.copy(camera.position).sub(target); sph.setFromVector3(off); sph.theta+=dth; sph.phi=Math.max(o.minPhi,Math.min(o.maxPhi,sph.phi+dphi)); off.setFromSpherical(sph); camera.position.copy(target).add(off); }
  // 地形の外へ出ない・地面の下にもぐらない
  function clamp(){ const b=o.bounds; let dx=0, dz=0;
    if(target.x<b.x0) dx=b.x0-target.x; else if(target.x>b.x1) dx=b.x1-target.x;
    if(target.z<b.z0) dz=b.z0-target.z; else if(target.z>b.z1) dz=b.z1-target.z;
    if(dx||dz) move(dx,dz);
    const g=o.heightAt(camera.position.x,camera.position.z)+o.clear; if(camera.position.y<g) camera.position.y=g; }
  // 回す・近づくときの中心を、画面のまん中に見えている地面にする
  function repivot(){ dir.copy(target).sub(camera.position).normalize(); rc.set(camera.position,dir); const g=o.groundRay(rc); if(g&&g.distanceTo(camera.position)>o.minR*.6) target.copy(g); }
  function stop(){ inert=null; zanim=null; }
  function animZoom(P,f,ms){ inert=null; zanim={P:P.clone(),f,ms:ms||320,t0:performance.now(),e:0}; fire(); }
  function startOne(p){ let A=ground(p.x,p.y); if(!A) A=onPlane(p.x,p.y,target.y); one={A,h:A?A.y:target.y,rot:p.rot,lx:p.x,ly:p.y}; vel=[[performance.now(),0,0]]; }
  function startTwo(){ const [a,b]=[...ptr.values()]; one=null; multi=true;
    two={a0:[a.x,a.y],b0:[b.x,b.y],d0:Math.hypot(a.x-b.x,a.y-b.y)||1,g0:Math.atan2(b.y-a.y,b.x-a.x),m0:[(a.x+b.x)/2,(a.y+b.y)/2],mode:null}; }
  function moveTwo(){ const [a,b]=[...ptr.values()], d=Math.hypot(a.x-b.x,a.y-b.y)||1, g=Math.atan2(b.y-a.y,b.x-a.x), m=[(a.x+b.x)/2,(a.y+b.y)/2], T=two;
    if(!T.mode){ // 動きはじめで、傾けるのか（2本指をそろえて上下）、それ以外（ピンチ・ひねる・動かす）かを決める
      const dya=a.y-T.a0[1], dyb=b.y-T.b0[1], dxa=a.x-T.a0[0], dxb=b.x-T.b0[0], dd=Math.abs(d-T.d0), dg=Math.abs(wrap(g-T.g0)), dm=Math.hypot(m[0]-T.m0[0],m[1]-T.m0[1]);
      if(Math.abs(dya)>9&&Math.abs(dyb)>9&&dya*dyb>0&&dd<T.d0*.12&&dg<.12&&Math.abs(dxa+dxb)<Math.abs(dya+dyb)*.7) T.mode="tilt";
      else if(dd>12||dg>.1||dm>14) T.mode="move";
      else return;
      T.Q=ground(m[0],m[1])||target.clone(); T.pd=d; T.pg=g; T.pm=m; return; }
    if(T.mode==="tilt") orbit(0,-(m[1]-T.pm[1])*1.6/size()[1]);
    else { rotAt(T.Q,wrap(g-T.pg)); zoomAt(T.Q,T.pd/d);
      const R=onPlane(m[0],m[1],T.Q.y); if(R){ const [dx,dz]=limit(T.Q.x-R.x,T.Q.z-R.z); move(dx,dz); } }
    T.pd=d; T.pg=g; T.pm=m; clamp(); }
  dom.addEventListener("pointerdown",e=>{ if(!C.enabled) return; if(e.pointerType==="mouse"&&e.button>2) return;
    try{ dom.setPointerCapture(e.pointerId); }catch(_){}
    lastType=e.pointerType; inert=null; zanim=null; clearTimeout(rpT);
    const p={x:e.clientX,y:e.clientY,x0:e.clientX,y0:e.clientY,t0:performance.now(),type:e.pointerType,rot:e.pointerType==="mouse"&&(e.button===2||e.ctrlKey||e.shiftKey||e.metaKey||e.altKey)};
    ptr.set(e.pointerId,p);
    if(ptr.size===1){ multi=false; startOne(p); } else if(ptr.size===2) startTwo();
    fire(); });
  dom.addEventListener("pointermove",e=>{ const p=ptr.get(e.pointerId); if(!p||!C.enabled) return;
    p.x=e.clientX; p.y=e.clientY;
    if(ptr.size>=2){ if(two) moveTwo(); return; }
    if(!one) return;
    const [W,H]=size();
    if(one.rot){ orbit(-(p.x-one.lx)*Math.PI/W,-(p.y-one.ly)*1.3/H); one.lx=p.x; one.ly=p.y; clamp(); return; }
    if(C.paint){ one.lx=p.x; one.ly=p.y; return; } // ぬる・植えるときは、1本指では地図を動かさない
    let dx, dz;
    if(one.A){ const R=onPlane(p.x,p.y,one.h); if(!R){ one.lx=p.x; one.ly=p.y; return; } dx=one.A.x-R.x; dz=one.A.z-R.z; }
    else { // 空をつかんだとき：画面の上での動きの分だけ
      const k=2*dist()*Math.tan(camera.fov*Math.PI/360)/H; camera.updateMatrixWorld(); rx.setFromMatrixColumn(camera.matrixWorld,0); rx.y=0; rx.normalize(); fw.copy(target).sub(camera.position); fw.y=0; fw.normalize();
      const sx=p.x-one.lx, sy=p.y-one.ly; dx=(-sx*rx.x+sy*fw.x)*k; dz=(-sx*rx.z+sy*fw.z)*k; }
    [dx,dz]=limit(dx,dz); move(dx,dz); clamp();
    const now=performance.now(); vel.push([now,dx,dz]); while(vel.length&&now-vel[0][0]>100) vel.shift();
    one.lx=p.x; one.ly=p.y; });
  function up(e){ const p=ptr.get(e.pointerId); if(!p) return; ptr.delete(e.pointerId);
    const now=performance.now();
    if(ptr.size===2){ startTwo(); return; }
    if(ptr.size===1){ two=null; const q=[...ptr.values()][0]; q.rot=false; startOne(q); return; }
    const tap=e.type==="pointerup"&&!multi&&!p.rot&&Math.hypot(p.x-p.x0,p.y-p.y0)<9&&now-p.t0<350;
    if(tap&&p.type!=="mouse"&&C.tapZoom){ // ダブルタップで、その場所へ拡大
      if(lastTap&&now-lastTap.t<330&&Math.hypot(p.x-lastTap.x,p.y-lastTap.y)<34){ lastTap=null; const P=ground(p.x,p.y); if(P) animZoom(P,.45); }
      else lastTap={t:now,x:p.x,y:p.y}; }
    if(one&&!one.rot&&!multi&&!tap){ // はなしたあと、少しすべる
      const lt=vel.length?vel[vel.length-1][0]:0, v=vel.filter(q=>lt-q[0]<120);
      if(v.length>=2&&now-lt<110){ let sx=0, sz=0; v.forEach(q=>{ sx+=q[1]; sz+=q[2]; }); const t=Math.max(16,lt-v[0][0]+16); let vx=sx/t, vz=sz/t;
        const sp=Math.hypot(vx,vz), r=dist(), mx=r*.0025; if(sp>r*.00025){ if(sp>mx){ vx*=mx/sp; vz*=mx/sp; } inert={vx,vz}; } } }
    one=null; two=null; multi=false;
    if(!inert&&!zanim) repivot(); }
  ["pointerup","pointercancel","lostpointercapture"].forEach(t=>dom.addEventListener(t,up));
  dom.addEventListener("wheel",e=>{ if(!C.enabled) return; e.preventDefault(); inert=null; zanim=null; fire();
    const dy=e.deltaMode===1?e.deltaY*35:(e.deltaMode===2?e.deltaY*400:e.deltaY);
    const P=ground(e.clientX,e.clientY)||target.clone(); zoomAt(P,Math.exp(Math.max(-1,Math.min(1,dy*(e.ctrlKey?.012:.0016))))); clamp();
    clearTimeout(rpT); rpT=setTimeout(repivot,180); },{passive:false});
  dom.addEventListener("dblclick",e=>{ e.preventDefault(); if(!C.enabled||!C.tapZoom||lastType!=="mouse") return; const P=ground(e.clientX,e.clientY); if(P) animZoom(P,e.shiftKey?2.2:.45); });
  dom.addEventListener("contextmenu",e=>e.preventDefault());
  dom.addEventListener("gesturestart",e=>e.preventDefault());
  function update(dt){ dt=dt||0;
    if(inert&&dt){ const ms=dt*1000; move(inert.vx*ms,inert.vz*ms); clamp(); const k=Math.exp(-dt*5.5); inert.vx*=k; inert.vz*=k;
      if(Math.hypot(inert.vx,inert.vz)<dist()*.00003){ inert=null; repivot(); } }
    if(zanim){ const t=Math.min(1,(performance.now()-zanim.t0)/zanim.ms), e=1-Math.pow(1-t,3); zoomAt(zanim.P,Math.pow(zanim.f,e-zanim.e)); zanim.e=e; clamp(); if(t>=1){ zanim=null; repivot(); } }
    camera.lookAt(target); }
  return C;
}
function build3D(THREE,img,litImg,forImg,treImg){
  const G=GEO3D, box=$("#map3d"), EX=1.35, M=G.mpp, W2=G.w/2, H2=G.h/2;
  let needDraw=true, vw=1, vh=1; // 描きなおしが要るとき true（動いていなければ描かない）
  // 標高（PNGの赤・緑に 0.1m 単位で入れてある）
  const hc=document.createElement("canvas"); hc.width=G.gw; hc.height=G.gh;
  const hx=hc.getContext("2d",{willReadFrequently:true}); hx.drawImage(img,0,0);
  const px=hx.getImageData(0,0,G.gw,G.gh).data, HGT=new Float32Array(G.gw*G.gh); let hmin=1e9;
  for(let i=0;i<HGT.length;i++){ const v=(px[i*4]*256+px[i*4+1])/10; HGT[i]=v; if(v<hmin) hmin=v; }
  // 山の影と 谷の暗さ（標高から前もって計算：赤=日なた〜影、緑=空の見え方）。読めなければ、ぜんぶ日なた
  function readLit(im,nx,ny){ const L=new Float32Array(nx*ny*2).fill(1); if(!im) return L;
    const c=document.createElement("canvas"); c.width=nx; c.height=ny; const x=c.getContext("2d",{willReadFrequently:true}); x.drawImage(im,0,0);
    const d=x.getImageData(0,0,nx,ny).data; for(let i=0;i<nx*ny;i++){ L[i*2]=d[i*4]/255; L[i*2+1]=d[i*4+1]/255; } return L; }
  const LIT=readLit(litImg,G.gw,G.gh);
  // 林と開けた所（航空写真から分けた地図。1マス＝約3.9m、明るさ＝林らしさ）
  const FW=920, FH=480; let FOR=null, TRE=null;
  // 木の場所（航空写真で見つけた こずえ）：1マス（約3.9m）に1本まで。R＝大きさ（0＝なし）、G・B＝マスの中の位置
  if(treImg){ const c=document.createElement("canvas"); c.width=FW; c.height=FH; const x=c.getContext("2d",{willReadFrequently:true}); x.drawImage(treImg,0,0,FW,FH); TRE=x.getImageData(0,0,FW,FH).data; }
  if(forImg){ const c=document.createElement("canvas"); c.width=FW; c.height=FH; const x=c.getContext("2d",{willReadFrequently:true}); x.drawImage(forImg,0,0,FW,FH); const d=x.getImageData(0,0,FW,FH).data; FOR=new Uint8Array(FW*FH); for(let i=0;i<FW*FH;i++) FOR[i]=d[i*4]; }
  // 高さと 光の 表：はじめは まんなか（東鉢・スカイバレイ）だけ。まわり（ハチ北・ハチ高原・氷ノ山）を 読みこんだら、まわりも 入った 表に かわる（まんなかの 数は 同じ）
  //  ox,oy＝表の 左上の 点の 地図の 座標（px）。点の 間は 2px（約7.8m）
  let EG={H:HGT,gw:G.gw,gh:G.gh,ox:0,oy:0}, LG={L:LIT,gw:G.gw,gh:G.gh,ox:0,oy:0,s:1};
  const elev=(x,y)=>{ const E=EG, gx=Math.max(0,Math.min(E.gw-1.001,(x-E.ox)/G.step)), gy=Math.max(0,Math.min(E.gh-1.001,(y-E.oy)/G.step)), i=Math.floor(gx), j=Math.floor(gy), fx=gx-i, fy=gy-j, w=E.gw, k=j*w+i, H=E.H;
    return H[k]*(1-fx)*(1-fy)+H[k+1]*fx*(1-fy)+H[k+w]*(1-fx)*fy+H[k+w+1]*fx*fy; };
  const P3=(x,y,up=0)=>new THREE.Vector3((x-W2)*M,(elev(x,y)-hmin)*EX+up,(y-H2)*M);
  // 3Dの座標での地面の高さと、光線が地面に当たる所
  const XB=W2*M, ZB=H2*M, BB={x0:-XB,x1:XB,z0:-ZB,z1:ZB}, hAt=(x,z)=>(elev(x/M+W2,z/M+H2)-hmin)*EX, qv=new THREE.Vector3(); // BB＝すべれる 地形の はし（まわりを 読みこむと 広がる）
  // まわりの山の高さ（読みこんだあと）
  let outerH=null;
  function hGrid(L,x,z){ const gx=(x-L.x0)/L.cell, gy=(z-L.z0)/L.cell; if(gx<0||gy<0||gx>L.nx-1||gy>L.ny-1) return null;
    const i=Math.min(L.nx-2,Math.floor(gx)), j=Math.min(L.ny-2,Math.floor(gy)), fx=gx-i, fy=gy-j, k=j*L.nx+i, H=L.H;
    return ((H[k]*(1-fx)+H[k+1]*fx)*(1-fy)+(H[k+L.nx]*(1-fx)+H[k+L.nx+1]*fx)*fy-hmin)*EX; }
  function hOut(x,z){ if(!outerH) return null; let h=hGrid(outerH.near,x,z); if(h==null) h=hGrid(outerH.mid,x,z); return h==null?hGrid(outerH.far,x,z):h; }
  const outside=(x,z)=>x<BB.x0||x>BB.x1||z<BB.z0||z>BB.z1, hAny=(x,z)=>{ if(!outside(x,z)) return hAt(x,z); const h=hOut(x,z); return h==null?hAt(x,z):h; },
    hIn=(x,z)=>{ if(!outside(x,z)) return hAt(x,z); const h=hOut(x,z); return h==null?-1e9:h; };
  function groundRay(r){ const o=r.ray.origin, d=r.ray.direction; let a=0, step=4;
    for(let t=step;t<42000;t+=step){ qv.copy(o).addScaledVector(d,t);
      if(qv.y<=hIn(qv.x,qv.z)){ let lo=a, hi=t; for(let k=0;k<22;k++){ const m=(lo+hi)/2; qv.copy(o).addScaledVector(d,m); if(qv.y<=hIn(qv.x,qv.z)) hi=m; else lo=m; }
        return qv.copy(o).addScaledVector(d,hi).clone(); }
      a=t; step=Math.min(t<6000?36:160,step*1.05); if(qv.y<-1000||(d.y>=0&&qv.y>2600)) break; }
    return null; }

  const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true,stencil:true,powerPreference:"high-performance"});
  let pr=Math.min(devicePixelRatio||1,2), prCeil=pr, prT=0, prUpT=-1e9; renderer.setPixelRatio(pr);
  renderer.domElement.className="m3d-canvas"; box.prepend(renderer.domElement);
  const vig=document.createElement("div"); vig.className="m3d-vig"; renderer.domElement.after(vig);
  const scene=new THREE.Scene();
  const FOV0=42, camera=new THREE.PerspectiveCamera(FOV0,1,5,30000);
  const ctlOpt={groundRay,heightAt:hAny,bounds:{x0:-XB+80,x1:XB-80,z0:-ZB+60,z1:ZB-60},minR:60,maxR:6000,minPhi:.04,maxPhi:1.4,clear:14};
  const controls=mapControls3D(THREE,camera,renderer.domElement,ctlOpt);
  scene.fog=new THREE.Fog(0xdfeaf5,2500,24000);
  const SUNV=new THREE.Vector3(-.3766,.454,.8075).normalize(); // 太陽の向き（山の影の計算と同じ：南南西、高さ27°）
  // 物の 影（木・建物・ジャンプ台・リフトの 支柱・人）の 長さは、日を 45° の 高さに して 決める：高さの 約1倍（27° の ままだと 約2倍で 長すぎた）。向きと 山の 影・明るさは そのまま
  const SHV=new THREE.Vector3(SUNV.x,0,SUNV.z).normalize().multiplyScalar(Math.SQRT1_2).setY(Math.SQRT1_2), SHT=1, SHR=.51; // SHT＝tan45°、SHR＝前の 長さに かける 数
  const hemi=new THREE.HemisphereLight(0xc9dcf2,0x626a72,2.4); scene.add(hemi);
  const sun=new THREE.DirectionalLight(0xffeedd,3.3); sun.position.copy(SUNV).multiplyScalar(2000); scene.add(sun);

  // ===== 地形 =====
  // まんなか（スキー場のまわり）：くわしい高さ（5m）と写真。近づいた所は、もっと細かい写真（z18、約0.5m）に入れかえる
  const gw=G.gw, gh=G.gh, pos=new Float32Array(gw*gh*3), uv=new Float32Array(gw*gh*2);
  for(let j=0;j<gh;j++) for(let i=0;i<gw;i++){ const k=j*gw+i, x=i*G.step, y=j*G.step;
    pos[k*3]=(x-W2)*M; pos[k*3+1]=(HGT[k]-hmin)*EX; pos[k*3+2]=(y-H2)*M; uv[k*2]=x/G.w; uv[k*2+1]=1-y/G.h; }
  const idx=new Uint32Array((gw-1)*(gh-1)*6); let n=0;
  for(let j=0;j<gh-1;j++) for(let i=0;i<gw-1;i++){ const a=j*gw+i,b=a+1,c=a+gw,d=c+1; idx[n++]=a; idx[n++]=c; idx[n++]=b; idx[n++]=b; idx[n++]=c; idx[n++]=d; }
  const tg=new THREE.BufferGeometry(); tg.setAttribute("position",new THREE.BufferAttribute(pos,3)); tg.setAttribute("uv",new THREE.BufferAttribute(uv,2)); tg.setIndex(new THREE.BufferAttribute(idx,1)); tg.computeVertexNormals();
  const nor=tg.attributes.normal.array, ANISO=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  // 写真（テクスチャ）も img3D で 読む（しるしつきの URL・大きさの たしかめ。古い 控えの 写真だと 山と 写真が ずれる）
  const texL=(src,onLoad,onErr)=>{ const t=new THREE.Texture(); img3D(src).then(im=>{ if(!im){ if(onErr) onErr(); return; } t.image=im; t.needsUpdate=true; if(onLoad) onLoad(t); }); return t; };
  const tex=texL("img/sat3d.jpg",()=>{ needDraw=true; }); tex.colorSpace=THREE.SRGBColorSpace; tex.anisotropy=ANISO;
  // 地図の 見た目：snow ❄ 雪 → photo ☀ 写真（航空写真 そのまま）→ photoT 🌲 写真＋木（航空写真に 3D の 木・ジブ・ジャンプ台・建物）。この 端末に 覚える（前の "snow3d" も 読む）
  let look3d=(()=>{ const v=store.get("look3d",""); return v==="snow"||v==="photo"||v==="photoT"?v:store.get("snow3d",true)?"snow":"photo"; })();
  const snowU={value:look3d==="snow"?1:0}; let edTrees=false; // エディターの 間は、地面が 写真でも 林の 木を 立てる
  const show3d=()=>snowU.value>.5||edTrees||look3d==="photoT"; // 3D の 木（林・植えた 木）・建物・ジャンプ台・ジブを 出すか（☀ 写真は 写真そのまま）
  // 冬の色（すべての地形で同じ式）：写真の草地・平らな所（田んぼ・町）は雪に、森は高い所ほど白っぽく、海はそのまま。
  // ふち（外がわの地形との境め）は、外がわの写真へ なめらかに つなぐ
  function winterOBC(sh){ Object.assign(sh.uniforms,this.userData.U);
    sh.vertexShader="uniform float uEX;\nuniform float uHmin;\nuniform vec4 uPar;\nattribute vec2 lit;\nvarying vec2 vLit;\nvarying float vHm;\nvarying float vNy;\nvarying vec2 vWxz;\nvarying vec2 vPar;\nvarying vec2 vNxz;\n"+sh.vertexShader.replace("#include <begin_vertex>",
      "#include <begin_vertex>\n vLit=lit; vHm=transformed.y/uEX+uHmin; vNy=objectNormal.y; vNxz=objectNormal.xz; vWxz=transformed.xz; vPar=vec2((transformed.x-uPar.x)/uPar.z,1.0-(transformed.z-uPar.y)/uPar.w);");
    sh.fragmentShader="uniform float uSnow;\nuniform vec4 uOwn;\nuniform vec4 uFad;\nuniform float uBlend;\nuniform sampler2D uParTex;\nuniform float uParOn;\nuniform sampler2D uMask;\nuniform float uMaskOn;\nuniform vec2 uMsz;\nuniform sampler2D uLand;\nuniform float uLandOn;\nuniform vec2 uLmap;\nuniform sampler2D uTSh;\nuniform float uTShOn;\nuniform sampler2D uPiste;\nuniform float uPisteOn;\nvarying vec2 vLit;\nvarying float vHm;\nvarying float vNy;\nvarying vec2 vWxz;\nvarying vec2 vPar;\nvarying vec2 vNxz;\nfloat sgH2(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }\nfloat sgN2(vec2 x){ vec2 i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return mix(mix(sgH2(i),sgH2(i+vec2(1,0)),f.x),mix(sgH2(i+vec2(0,1)),sgH2(i+vec2(1,1)),f.x),f.y); }\n"+sh.fragmentShader
      .replace("#include <lights_fragment_begin>",THREE.ShaderChunk.lights_fragment_begin.replace("getDirectionalLightInfo( directionalLight, directLight );","getDirectionalLightInfo( directionalLight, directLight ); directLight.color*=vLit.x*(1.-.86*tShd);"))
      .replace("#include <lights_fragment_end>","#if defined( RE_IndirectDiffuse )\n irradiance*=mix(mix(.3,1.,vLit.y),1.12,snowAmt*.8);\n#endif\n#include <lights_fragment_end>")
      .replace("#include <tonemapping_fragment>","{ vec3 c=gl_FragColor.rgb; float m=max(max(c.r,c.g),c.b); if(m>.78){ gl_FragColor.rgb=c*((.78+.22*(1.-exp(-(m-.78)/.22)))/m); } }")
      .replace("#include <map_fragment>",`#include <map_fragment>
    float snowAmt=0., tShd=0.;
    { vec3 c=diffuseColor.rgb;
      if(uParOn>.5){ float e=min(min(vWxz.x-uOwn.x,uOwn.z-vWxz.x),min(vWxz.y-uOwn.y,uOwn.w-vWxz.y)); float wg=1.-smoothstep(0.,uBlend,e); if(wg>.001) c=mix(c,texture2D(uParTex,vPar).rgb,wg); }
      float l=dot(c,vec3(.2126,.7152,.0722)), gr=c.g-max(c.r,c.b), sea=1.-step(2.,vHm);
      float fl=smoothstep(.93,.99,vNy)*smoothstep(.025,.06,l);
      float open=max(smoothstep(.09,.24,l)*(1.-smoothstep(.06,.16,gr)),fl*.85)*(1.-sea);
      float lcF=0.;
      if(uLandOn>.5){ vec2 q2=vec2((vWxz.x-uOwn.x)/(uOwn.z-uOwn.x),(vWxz.y-uOwn.y)/(uOwn.w-uOwn.y)); float fz=texture2D(uLand,q2*uLmap).r, ed=min(min(vWxz.x-uFad.x,uFad.z-vWxz.x),min(vWxz.y-uFad.y,uFad.w-vWxz.y)), wl=smoothstep(30.,300.,ed), lc=smoothstep(.38,.62,fz);
        open=mix(open,max((1.-lc)*(1.-sea),open*.7),wl); lcF=lc*wl; tShd=texture2D(uTSh,q2*uLmap).r*uTShOn*uSnow; }
      if(uMaskOn>.5){ vec2 q=vec2((vWxz.x-uOwn.x)/(uOwn.z-uOwn.x),(vWxz.y-uOwn.y)/(uOwn.w-uOwn.y)); open=max(open,texture2D(uMask,vec2((q.x*(uMsz.x-1.)+.5)/uMsz.x,1.-(q.y*(uMsz.y-1.)+.5)/uMsz.y)).a*(1.-sea)); }
      // ゲレンデ（圧雪）：明るく なめらか。圧雪車の レーン（約4.6m）と 細かい すじ。ゲレンデの外は 少し青く、新雪の むら
      float pst=0.; if(uPisteOn>.5){ vec2 qp=vec2((vWxz.x-uOwn.x)/(uOwn.z-uOwn.x),(vWxz.y-uOwn.y)/(uOwn.w-uOwn.y))*uLmap; pst=texture2D(uPiste,qp).r*(1.-sea); }
      vec3 snow=vec3(.9,.93,.98)*(.95+.05*smoothstep(.04,.35,l));
      snow=mix(snow*vec3(.965,.98,1.012),snow*1.03,pst);
      { float vd=length(vViewPosition), far=mix(170.,340.,pst); if(vd<far){ float g1=sgN2(vWxz*.33)*.6+sgN2(vWxz*1.1)*.4, g2=sgN2(vWxz*4.7)*.55+sgN2(vWxz*11.)*.45, fs=length(vNxz);
        float gm=((g1-.5)*mix(.1,.05,pst)+(g2-.5)*.07*smoothstep(45.,8.,vd))*smoothstep(far,far*.35,vd);
        gm+=(sgN2(vWxz*.21)-.5)*.07*(1.-pst)*smoothstep(far,60.,vd); // 新雪の むら（ゲレンデの外）
        if(fs>.05){ vec2 dn=vNxz/fs, pp=vec2(-dn.y,dn.x); float ac=dot(vWxz,pp), al=dot(vWxz,dn), sl=smoothstep(.05,.2,fs);
          float sc=ac/.55, rib=sin(sc*6.2832+sgN2(vec2(al*.08,sc*.05))*2.)*.5+.5; // 細かい すじ（近く）
          gm+=(rib-.5)*mix(.03,.07,pst)*smoothstep(1.,.3,fwidth(sc))*smoothstep(mix(40.,160.,pst),12.,vd)*sl;
          float ln=ac/4.6, lane=sin(ln*6.2832+sgN2(vec2(al*.02,ln*.3))*1.6); // 圧雪車の レーン（遠くからも 見える）
          gm+=lane*.022*pst*smoothstep(1.,.3,fwidth(ln))*smoothstep(far,30.,vd)*sl; }
        snow*=1.+gm; } }
      snow*=1.-.07*pst*(1.-pst)*4.; // ゲレンデの ふち
      float hi=smoothstep(450.,1250.,vHm);
      vec3 fo=mix(c,vec3(l)*vec3(1.12,.98,.88)*1.25,.6*(1.-sea)); fo=mix(fo,vec3(.72,.76,.82),(.05+.14*hi)*(1.-sea));
      fo=mix(fo,vec3(.6,.64,.7)*(.9+.1*smoothstep(.02,.2,l)),.62*lcF*smoothstep(2000.,1100.,length(vViewPosition)));
      vec3 w=mix(fo,snow,open);
      diffuseColor.rgb=mix(c,w,uSnow); snowAmt=open*uSnow; }`); }
  const winterMat=(map,U)=>{ const m=new THREE.MeshStandardMaterial({map,roughness:1,metalness:0}); m.userData.U=U; m.onBeforeCompile=winterOBC; return m; };
  const blankTex=new THREE.DataTexture(new Uint8Array([214,224,236,255]),1,1); blankTex.needsUpdate=true;
  const IX0=pos[0], IZ0=pos[2], IX1=pos[(gw-1)*3], IZ1=pos[(gh-1)*gw*3+2];
  // 雪をぬった所（地形の1マス＝約7.8mごと。透明度が雪の強さ）
  const maskCv=document.createElement("canvas"); maskCv.width=gw; maskCv.height=gh; const mctx=maskCv.getContext("2d",{willReadFrequently:true});
  const maskTex=new THREE.CanvasTexture(maskCv); maskTex.generateMipmaps=false; maskTex.minFilter=THREE.LinearFilter; let maskDirty=false;
  const FORT=FOR?FOR.slice():null, landTex=FOR?new THREE.DataTexture(FORT,FW,FH,THREE.RedFormat):null; // 雪の色わけ用（ゲレンデで木を立てなかった所は 雪に）
  if(landTex){ landTex.minFilter=landTex.magFilter=THREE.LinearFilter; landTex.needsUpdate=true; } // 林と 雪の さかいを なめらかに
  const innerU={uSnow:snowU,uEX:{value:EX},uHmin:{value:hmin},uOwn:{value:new THREE.Vector4(IX0,IZ0,IX1,IZ1)},uFad:{value:new THREE.Vector4(IX0,IZ0,IX1,IZ1)},uBlend:{value:170},uPar:{value:new THREE.Vector4(0,0,1,1)},uParTex:{value:blankTex},uParOn:{value:0},uMask:{value:maskTex},uMaskOn:{value:1},uMsz:{value:new THREE.Vector2(gw,gh)},uLand:{value:landTex||blankTex},uLandOn:{value:landTex?1:0},uLmap:{value:new THREE.Vector2(918/920,478/480)},uTSh:{value:blankTex},uTShOn:{value:0},uPiste:{value:blankTex},uPisteOn:{value:0}};
  const baseMat=winterMat(tex,innerU);
  // 64x64 マスずつに分ける（細かい写真は、この1つ分ずつ読みこむ）
  const CW=64, BPX=CW*G.step, chunks=[];
  for(let cy=0;cy*CW<gh-1;cy++) for(let cx=0;cx*CW<gw-1;cx++){
    const i0=cx*CW, i1=Math.min(i0+CW,gw-1), j0=cy*CW, j1=Math.min(j0+CW,gh-1), nx=i1-i0+1, ny=j1-j0+1, bx0=cx*BPX, by0=cy*BPX, bw=Math.min(BPX,G.w-bx0), bh=Math.min(BPX,G.h-by0);
    const P=new Float32Array(nx*ny*3), N=new Float32Array(nx*ny*3), U0=new Float32Array(nx*ny*2), U1=new Float32Array(nx*ny*2), LT=new Float32Array(nx*ny*2), I=[];
    for(let j=j0;j<=j1;j++) for(let i=i0;i<=i1;i++){ const k=j*gw+i, q=(j-j0)*nx+(i-i0);
      for(let t=0;t<3;t++){ P[q*3+t]=pos[k*3+t]; N[q*3+t]=nor[k*3+t]; } LT[q*2]=LIT[k*2]; LT[q*2+1]=LIT[k*2+1];
      U0[q*2]=uv[k*2]; U0[q*2+1]=uv[k*2+1]; U1[q*2]=(i*G.step-bx0)/bw; U1[q*2+1]=1-(j*G.step-by0)/bh; }
    for(let j=0;j<ny-1;j++) for(let i=0;i<nx-1;i++){ const a=j*nx+i,b=a+1,c=a+nx,d=c+1; I.push(a,c,b,b,c,d); }
    const g=new THREE.BufferGeometry(); g.setAttribute("position",new THREE.BufferAttribute(P,3)); g.setAttribute("normal",new THREE.BufferAttribute(N,3));
    g.setAttribute("uv",new THREE.BufferAttribute(U0,2)); g.setAttribute("uv1",new THREE.BufferAttribute(U1,2)); g.setAttribute("lit",new THREE.BufferAttribute(LT,2)); g.setIndex(I); g.computeBoundingBox(); g.computeBoundingSphere();
    const mesh=new THREE.Mesh(g,baseMat); scene.add(mesh);
    chunks.push({mesh,box:g.boundingBox.clone(),cx,cy,i0,j0,nx,ny,url:`img/d18/${cx}_${cy}.jpg`,base:baseMat,U:innerU,det:null,loading:false,failed:false,d:1e9,vis:false});
  }
  // 細かい写真の読みこみ：画面に見えていて、近い所から（同時に2つまで）。遠くなったら手ばなす
  const DCAP=matchMedia("(pointer: coarse)").matches?8:16, TFD=DCAP===8?1250:2050, TFX=TFD+950, tThin=d=>Math.max(.22,Math.min(1,1-(d-500)/(TFD-550)*.78)), frusD=new THREE.Frustum(), mPVD=new THREE.Matrix4(), mInvD=new THREE.Matrix4(); let detBusy=0, detT=0;
  function dropDetail(c){ c.mesh.material=c.base; c.det.tex.dispose(); c.det.mat.dispose(); c.det=null; needDraw=true; }
  function loadDetail(c){ c.loading=true; detBusy++;
    texL(c.url,t=>{ detBusy--; c.loading=false; t.colorSpace=THREE.SRGBColorSpace; t.channel=1; t.anisotropy=ANISO;
      const m=winterMat(t,c.U); c.det={tex:t,mat:m}; c.mesh.material=m; needDraw=true; },()=>{ detBusy--; c.loading=false; c.failed=true; }); }
  function updateDetail(now){ if(now-detT<180) return; detT=now;
    const hDev=renderer.domElement.height||800, LOAD=1.13*hDev, DROP=LOAD*1.7;
    camera.updateMatrixWorld(); mPVD.multiplyMatrices(camera.projectionMatrix,mInvD.copy(camera.matrixWorld).invert()); frusD.setFromProjectionMatrix(mPVD);
    const ALL=XC.length&&extBase&&extBase.visible?chunks.concat(XC):chunks; // まわりの かたまりも（写真が 出てから）
    for(const c of ALL){ c.d=c.box.distanceToPoint(camera.position); c.vis=frusD.intersectsBox(c.box); if(c.det&&c.d>DROP) dropDetail(c); }
    if(ALL!==chunks) xcLod(); if(XT.n) xtUpd(frusD);
    if(EXTon&&!xtReq){ const p=FR.on?FR:controls.target, mx=p.x/M+W2, my=p.z/M+H2, m=25; if(mx<m||my<m||mx>G.w-2-m||my>G.h-2-m) xtLoad(); } // 東鉢の はし（約100m）まで 来たら
    const cp=camera.position;
    for(const c of AF.chunks){ const d=c.box.isEmpty()?1e9:c.box.distanceToPoint(cp), v=show3d()&&d<TFD&&frusD.intersectsBox(c.box);
      const dx=Math.max(Math.abs(cp.x-c.box.min.x),Math.abs(cp.x-c.box.max.x)), dy=Math.max(Math.abs(cp.y-c.box.min.y),Math.abs(cp.y-c.box.max.y)), dz=Math.max(Math.abs(cp.z-c.box.min.z),Math.abs(cp.z-c.box.max.z)), dM=Math.sqrt(dx*dx+dy*dy+dz*dz);
      const v2=v&&dM>SG.mid*.84; if(c.im.visible!==v2){ c.im.visible=v2; needDraw=true; }
      if(v){ const k=Math.max(1,Math.round(c.n*tThin(d))); if(c.im.count!==k){ c.im.count=k; needDraw=true; } } }
    const want=ALL.filter(c=>c.vis&&c.d<LOAD&&!c.det&&!c.loading&&!c.failed).sort((a,b)=>a.d-b.d);
    for(const c of want){ if(detBusy>=2) break;
      if(ALL.filter(x=>x.det||x.loading).length>=DCAP){ const far=ALL.filter(x=>x.det).sort((a,b)=>b.d-a.d)[0]; if(far&&far.d>c.d*1.3) dropDetail(far); else break; }
      loadDetail(c); } }
  // まわりの側面（模型の台）：まわりの山を読みこめなかったときだけ見える
  const BASE=-60, sidePos=[], sideIdx=[];
  const edge=(list)=>{ const s=sidePos.length/3; list.forEach(k=>{ sidePos.push(pos[k*3],pos[k*3+1],pos[k*3+2], pos[k*3],BASE,pos[k*3+2]); });
    for(let q=0;q<list.length-1;q++){ const a=s+q*2; sideIdx.push(a,a+1,a+2, a+2,a+1,a+3); } };
  edge([...Array(gw).keys()].map(i=>i)); edge([...Array(gw).keys()].map(i=>(gh-1)*gw+i).reverse());
  edge([...Array(gh).keys()].map(j=>j*gw).reverse()); edge([...Array(gh).keys()].map(j=>j*gw+gw-1));
  const sg=new THREE.BufferGeometry(); sg.setAttribute("position",new THREE.Float32BufferAttribute(sidePos,3)); sg.setIndex(sideIdx); sg.computeVertexNormals();
  const sideMat=new THREE.MeshStandardMaterial({color:0x8b98a8,roughness:1,side:THREE.DoubleSide}), sideMesh=new THREE.Mesh(sg,sideMat);
  scene.add(sideMesh);

  // ===== まわりの山：近く（±4km、写真 約4m）・中くらい（±8km、約8m）・遠く（±30km、日本海まで）。境めは すき間なく つなぐ =====
  const OUT={near:{nx:289,ny:289,cell:8*M,px:2304,py:2304,sc:M},mid:{nx:257,ny:225,cell:16*M,px:2048,py:1792,sc:2*M},far:{nx:241,ny:241,cell:64*M,px:1920,py:1920,sc:8*M}};
  const imgP=(src,w,h)=>img3D(src,w,h).then(im=>{ if(!im) throw new Error(src); return im; }); // 大きさが ちがう 絵（古い 控えなど）は 使わない
  function readH(im,nx,ny){ const c=document.createElement("canvas"); c.width=nx; c.height=ny; const x=c.getContext("2d",{willReadFrequently:true}); x.drawImage(im,0,0);
    const d=x.getImageData(0,0,nx,ny).data, H=new Float32Array(nx*ny); for(let i=0;i<H.length;i++) H[i]=(d[i*4]*256+d[i*4+1])/10; return H; }
  function outLevel(key,H,LT){ const o=OUT[key]; return {H,LT,nx:o.nx,ny:o.ny,cell:o.cell,x0:-(o.px/2)*o.sc,z0:-(o.py/2)*o.sc,w:(o.nx-1)*o.cell,h:(o.ny-1)*o.cell}; }
  function gridMesh(L,hole,mat){ const nx=L.nx, ny=L.ny, P=new Float32Array(nx*ny*3), UV=new Float32Array(nx*ny*2), I=[];
    for(let j=0;j<ny;j++) for(let i=0;i<nx;i++){ const k=j*nx+i; P[k*3]=L.x0+i*L.cell; P[k*3+1]=(L.H[k]-hmin)*EX; P[k*3+2]=L.z0+j*L.cell; UV[k*2]=i/(nx-1); UV[k*2+1]=1-j/(ny-1); }
    for(let j=0;j<ny-1;j++) for(let i=0;i<nx-1;i++){ if(hole&&i>=hole.I0&&i<hole.I1&&j>=hole.J0&&j<hole.J1) continue; const a=j*nx+i,b=a+1,c=a+nx,d=c+1; I.push(a,c,b,b,c,d); }
    const g=new THREE.BufferGeometry(); g.setAttribute("position",new THREE.BufferAttribute(P,3)); g.setAttribute("uv",new THREE.BufferAttribute(UV,2)); g.setAttribute("lit",new THREE.BufferAttribute(L.LT,2)); g.setIndex(I); g.computeVertexNormals();
    const m=new THREE.Mesh(g,mat); m.frustumCulled=false; scene.add(m); return {P,N:g.attributes.normal.array,L:L.LT}; }
  const holeOf=(L,x0,z0,x1,z1,mg)=>({I0:Math.max(1,Math.floor((x0-mg-L.x0)/L.cell)),I1:Math.min(L.nx-2,Math.ceil((x1+mg-L.x0)/L.cell)),J0:Math.max(1,Math.floor((z0-mg-L.z0)/L.cell)),J1:Math.min(L.ny-2,Math.ceil((z1+mg-L.z0)/L.cell))});
  // 長方形のふち（上・右・下・左の順、どれも同じ回り方）
  function loopOf(nx,ny,I0,I1,J0,J1,P,N,LT){ const v=(i,j)=>{ const k=(j*nx+i)*3, q=(j*nx+i)*2; return {p:[P[k],P[k+1],P[k+2]],n:[N[k],N[k+1],N[k+2]],l:[LT[q],LT[q+1]]}; }, r=(a,b)=>{ const o=[]; if(a<=b) for(let t=a;t<=b;t++) o.push(t); else for(let t=a;t>=b;t--) o.push(t); return o; };
    return [r(I0,I1).map(i=>v(i,J0)), r(J0,J1).map(j=>v(I1,j)), r(I1,I0).map(i=>v(i,J1)), r(J1,J0).map(j=>v(I0,j))]; }
  // 内がわのふちと外がわのふちを、三角形で ジッパーのように つなぐ
  function ringMesh(A,B,uvf,mat){ const P=[], N=[], UV=[], LT=[], I=[];
    const add=v=>{ P.push(...v.p); N.push(...v.n); LT.push(v.l[0],v.l[1]); const t=uvf(v.p[0],v.p[2]); UV.push(t[0],t[1]); return P.length/3-1; };
    for(let s=0;s<4;s++){ const a=A[s], b=B[s], ia=a.map(add), ib=b.map(add); let i=0, j=0;
      while(i<a.length-1||j<b.length-1){ let t;
        if(j>=b.length-1||(i<a.length-1&&(i+1)/(a.length-1)<=(j+1)/(b.length-1))){ t=[ia[i],ib[j],ia[i+1]]; i++; } else { t=[ia[i],ib[j],ib[j+1]]; j++; }
        const p0=t[0]*3,p1=t[1]*3,p2=t[2]*3, ux=P[p1]-P[p0], uz=P[p1+2]-P[p0+2], vx=P[p2]-P[p0], vz=P[p2+2]-P[p0+2];
        if(uz*vx-ux*vz>=0) I.push(t[0],t[1],t[2]); else I.push(t[0],t[2],t[1]); } }
    const g=new THREE.BufferGeometry(); g.setAttribute("position",new THREE.Float32BufferAttribute(P,3)); g.setAttribute("normal",new THREE.Float32BufferAttribute(N,3)); g.setAttribute("uv",new THREE.Float32BufferAttribute(UV,2)); g.setAttribute("lit",new THREE.Float32BufferAttribute(LT,2)); g.setIndex(I);
    const m=new THREE.Mesh(g,mat); m.frustumCulled=false; scene.add(m); }
  // ===== まわりの スキー場（ハチ北・ハチ高原・氷ノ山国際・氷ノ山）：すべれる 広い 地形（リフトは なし）=====
  //  箱（地図 x -640..918、y -384..1344）の 高さ・光・写真・林・木。まんなか（東鉢・スカイバレイ）は 前のまま
  //  かたまりごとに、遠いほど あらい 網（ふちは いつも 細かく：となりと すき間なく つながる）。近い 所は 細かい 写真（約1m）
  const BXo={x:-640,y:-384,w:780,h:865}, XC=[], XOFF=1<<24, _xv=new THREE.Vector3(); let XT={n:0}, XF=null, EXTon=false, extBase=null, miniBgX=null;
  const xcCols=[-640,-512,-256,0,256,512,768,918], xcRows=[-384,-256,0,256,478,702,926,1150,1344];
  // 箱の 点(i,j) の 法線（three.js の computeVertexNormals と 同じ 三角形の 足し方。まんなかの 網と ぴったり 同じに なる）
  function bNor(i,j,o,q){ const E=EG, w=E.gw, h=E.gh, H=E.H, s=2*M; let nx=0, ny=0, nz=0; const Y=(a,b)=>H[b*w+a]*EX;
    if(i<w-1&&j<h-1){ const a=Y(i,j); nx+=a-Y(i+1,j); nz+=a-Y(i,j+1); ny+=s; }
    if(i>0&&j<h-1){ const a=Y(i-1,j), b=Y(i,j), c=Y(i-1,j+1), d=Y(i,j+1); nx+=a-b+c-d; nz+=a-c+b-d; ny+=2*s; }
    if(i<w-1&&j>0){ const a=Y(i,j-1), b=Y(i+1,j-1), c=Y(i,j), d=Y(i+1,j); nx+=a-b+c-d; nz+=a-c+b-d; ny+=2*s; }
    if(i>0&&j>0){ const b=Y(i,j-1), c=Y(i-1,j), d=Y(i,j); nx+=c-d; nz+=b-d; ny+=s; }
    const l=Math.hypot(nx,ny,nz)||1; o[q]=nx/l; o[q+1]=ny/l; o[q+2]=nz/l; }
  // 高さ・光の 絵を 読んで、表を 箱の 大きさに する（まんなかは 前の 表を 入れる）
  function extInit(hI,lI){ const w=BXo.w, h=BXo.h, N=w*h;
    const rd=im=>{ const c=document.createElement("canvas"); c.width=w; c.height=h; const x=c.getContext("2d",{willReadFrequently:true}); x.drawImage(im,0,0); return x.getImageData(0,0,w,h).data; };
    const dh=rd(hI), dl=rd(lI), H=new Float32Array(N), L=new Uint8Array(N*2), I0=-BXo.x/2, J0=-BXo.y/2;
    for(let k=0;k<N;k++){ H[k]=(dh[k*4]*256+dh[k*4+1])/10; L[k*2]=dl[k*4]; L[k*2+1]=dl[k*4+1]; }
    for(let j=0;j<gh;j++) for(let i=0;i<gw;i++){ const k=(j+J0)*w+i+I0, q=j*gw+i; H[k]=HGT[q]; L[k*2]=Math.round(LIT[q*2]*255); L[k*2+1]=Math.round(LIT[q*2+1]*255); }
    let bad=0; for(let k=0;k<N;k+=97) if(!(H[k]>50&&H[k]<2500)) bad++; if(bad>N/97*.01){ console.warn("3D ext: heights?"); return false; } // 読めていない
    EG={H,gw:w,gh:h,ox:BXo.x,oy:BXo.y}; LG={L,gw:w,gh:h,ox:BXo.x,oy:BXo.y,s:1/255};
    Object.assign(BB,{x0:(BXo.x-W2)*M,x1:(BXo.x+2*(w-1)-W2)*M,z0:(BXo.y-H2)*M,z1:(BXo.y+2*(h-1)-H2)*M});
    for(const c of chunks){ const A=c.mesh.geometry.attributes.normal; let q=0; // まんなかの ふちの 明るさを、となりと 同じに
      for(let j=c.j0;j<c.j0+c.ny;j++) for(let i=c.i0;i<c.i0+c.nx;i++){ bNor(i+I0,j+J0,A.array,q*3); q++; } A.needsUpdate=true; }
    for(let j=0;j<gh;j++) for(let i=0;i<gw;i++) bNor(i+I0,j+J0,nor,(j*gw+i)*3);
    EXTon=true; return true; }
  // かたまりの 網（s＝何点ごと。1＝ぜんぶ）。ふちは いつも ぜんぶの 点
  function xcGeo(c,s){ const ni=c.i1-c.i0, nj=c.j1-c.j0, idx=new Map(), P=[], NN=[], UV=[], U1=[], LT=[], I=[], nv=[0,0,0], E=EG, w=E.gw, Lr=c.L;
    const V=(i,j)=>{ const key=j*4096+i; let v=idx.get(key); if(v!==undefined) return v; v=P.length/3; idx.set(key,v);
      const ii=c.i0+i, jj=c.j0+j, k=jj*w+ii, mx=BXo.x+2*ii, my=BXo.y+2*jj, X=(mx-W2)*M, Z=(my-H2)*M;
      P.push(X,(E.H[k]-hmin)*EX,Z); bNor(ii,jj,nv,0); NN.push(nv[0],nv[1],nv[2]); UV.push((X-Lr.x0)/Lr.w,1-(Z-Lr.z0)/Lr.h); U1.push((mx-c.x0)/(c.x1-c.x0),1-(my-c.y0)/(c.y1-c.y0)); LT.push(LG.L[k*2]/255,LG.L[k*2+1]/255); return v; };
    const tri=(a,b,d)=>{ const ux=P[b*3]-P[a*3], uz=P[b*3+2]-P[a*3+2], vx=P[d*3]-P[a*3], vz=P[d*3+2]-P[a*3+2]; if(uz*vx-ux*vz>=0) I.push(a,b,d); else I.push(a,d,b); };
    if(s===1){ for(let j=0;j<=nj;j++) for(let i=0;i<=ni;i++) V(i,j);
      for(let j=0;j<nj;j++) for(let i=0;i<ni;i++){ const a=V(i,j), b=V(i+1,j), cc=V(i,j+1), d=V(i+1,j+1); I.push(a,cc,b,b,cc,d); } }
    else { const ix=[], jx=[]; for(let t=s;t<ni;t+=s) ix.push(t); for(let t=s;t<nj;t+=s) jx.push(t);
      for(let b=0;b<jx.length-1;b++) for(let a=0;a<ix.length-1;a++){ const p=V(ix[a],jx[b]), q=V(ix[a+1],jx[b]), r=V(ix[a],jx[b+1]), t=V(ix[a+1],jx[b+1]); I.push(p,r,q,q,r,t); }
      const rg=(a,b)=>{ const o=[]; if(a<=b) for(let t=a;t<=b;t++) o.push(t); else for(let t=a;t>=b;t--) o.push(t); return o; }, i0=ix[0], j0=jx[0], iL=ix[ix.length-1], jL=jx[jx.length-1];
      const A4=[rg(0,ni).map(i=>V(i,0)),rg(0,nj).map(j=>V(ni,j)),rg(ni,0).map(i=>V(i,nj)),rg(nj,0).map(j=>V(0,j))];
      const B4=[ix.map(i=>V(i,j0)),jx.map(j=>V(iL,j)),ix.slice().reverse().map(i=>V(i,jL)),jx.slice().reverse().map(j=>V(i0,j))];
      for(let sd=0;sd<4;sd++){ const A=A4[sd], B=B4[sd]; let a=0, b=0; // ふち（細かい）と 内がわの ふち（あらい）を ジッパーのように
        while(a<A.length-1||b<B.length-1){ if(b>=B.length-1||(a<A.length-1&&(a+1)/(A.length-1)<=(b+1)/(B.length-1))){ tri(A[a],B[b],A[a+1]); a++; } else { tri(A[a],B[b],B[b+1]); b++; } } } }
    const g=new THREE.BufferGeometry(); g.setAttribute("position",new THREE.Float32BufferAttribute(P,3)); g.setAttribute("normal",new THREE.Float32BufferAttribute(NN,3)); g.setAttribute("uv",new THREE.Float32BufferAttribute(UV,2)); g.setAttribute("uv1",new THREE.Float32BufferAttribute(U1,2)); g.setAttribute("lit",new THREE.Float32BufferAttribute(LT,2));
    g.setIndex(I); g.computeBoundingSphere(); return g; }
  function xcSet(c,s){ const g=c.g[s]||(c.g[s]=xcGeo(c,s)); c.mesh.geometry=g; c.s=s; for(const k of [1,2,4]) if(k!==s&&c.g[k]){ c.g[k].dispose(); c.g[k]=null; } needDraw=true; }
  // 近い ほど 細かく（600m・1.4km・3km）。かわる ときは 少し よゆう（行ったり来たりしない）。1回に 3つまで
  function xcLod(){ const L=[], k=1.12; for(const c of XC){ const d=c.d, s=d<600*(c.s<=1?k:1)?1:d<1400*(c.s<=2?k:1)?2:d<3000*(c.s<=4?k:1)?4:8; if(s!==c.s) L.push([c,s]); }
    L.sort((a,b)=>a[0].d-b[0].d); for(let i=0;i<Math.min(3,L.length);i++) xcSet(L[i][0],L[i][1]); }
  // 箱の ふち（上・右・下・左。loopOf と 同じ 回り方）
  function boxLoop(){ const w=BXo.w, h=BXo.h, E=EG, v=(i,j)=>{ const k=j*w+i, mx=BXo.x+2*i, my=BXo.y+2*j, n=[0,0,0]; bNor(i,j,n,0); return {p:[(mx-W2)*M,(E.H[k]-hmin)*EX,(my-H2)*M],n,l:[LG.L[k*2]/255,LG.L[k*2+1]/255]}; },
      r=(a,b)=>{ const o=[]; if(a<=b) for(let t=a;t<=b;t++) o.push(t); else for(let t=a;t>=b;t--) o.push(t); return o; };
    return [r(0,w-1).map(i=>v(i,0)),r(0,h-1).map(j=>v(w-1,j)),r(w-1,0).map(i=>v(i,h-1)),r(h-1,0).map(j=>v(0,j))]; }
  // かたまりを 作る・林と 木を 読む・名前
  function extBuild(LN,nearTex){ const R=new THREE.Vector4(BB.x0,BB.z0,BB.x1,BB.z1);
    const U={uSnow:snowU,uEX:{value:EX},uHmin:{value:hmin},uOwn:{value:R},uFad:{value:R.clone()},uBlend:{value:1},uPar:{value:new THREE.Vector4(0,0,1,1)},uParTex:{value:blankTex},uParOn:{value:0},uMask:{value:blankTex},uMaskOn:{value:0},uMsz:{value:new THREE.Vector2(1,1)},uLand:{value:blankTex},uLandOn:{value:0},uLmap:{value:new THREE.Vector2(1,1)},uTSh:{value:blankTex},uTShOn:{value:0},uPiste:{value:blankTex},uPisteOn:{value:0}};
    extBase=winterMat(nearTex,U); extBase.visible=false; // 近くの 写真が 出たら 見せる
    for(let b=0;b<xcRows.length-1;b++) for(let a=0;a<xcCols.length-1;a++){ if((b===2||b===3)&&a>=3) continue; // まんなかは のぞく
      const x0=xcCols[a], x1=xcCols[a+1], y0=xcRows[b], y1=xcRows[b+1], c={x0,y0,x1,y1,i0:(x0-BXo.x)/2,i1:(x1-BXo.x)/2,j0:(y0-BXo.y)/2,j1:(y1-BXo.y)/2,L:LN,g:{},s:0,url:`img/ext/d17/${a}_${b}.jpg`,base:extBase,U,det:null,loading:false,failed:false,d:1e9,vis:false};
      let lo=1e9, hi=-1e9; for(let j=c.j0;j<=c.j1;j++) for(let i=c.i0;i<=c.i1;i++){ const v=EG.H[j*BXo.w+i]; if(v<lo) lo=v; if(v>hi) hi=v; }
      c.box=new THREE.Box3(new THREE.Vector3((x0-W2)*M,(lo-hmin)*EX,(y0-H2)*M),new THREE.Vector3((x1-W2)*M,(hi-hmin)*EX,(y1-H2)*M));
      c.mesh=new THREE.Mesh(new THREE.BufferGeometry(),extBase); scene.add(c.mesh); xcSet(c,8); XC.push(c); }
    imgQ("img/ext/ext_f.png",BXo.w*2-2,BXo.h*2-2).then(im=>{ if(!im) return; const W=BXo.w*2-2, H=BXo.h*2-2, c=document.createElement("canvas"); c.width=W; c.height=H; const x=c.getContext("2d",{willReadFrequently:true}); x.drawImage(im,0,0); const d=x.getImageData(0,0,W,H).data;
      XF=new Uint8Array(W*H); for(let i=0;i<W*H;i++) XF[i]=d[i*4];
      const t=new THREE.DataTexture(XF,W,H,THREE.RedFormat); t.unpackAlignment=1; t.minFilter=t.magFilter=THREE.LinearFilter; t.needsUpdate=true; U.uLand.value=t; U.uLandOn.value=1; miniBgX=null; needDraw=true; }); // 林と 雪の 色わけ
    [["ハチ北",300,-230],["ハチ高原",-120,250],["氷ノ山国際",-150,1000]].forEach(([t,x,y])=>LABELS.push({d:mk(t,"area"),p:P3(x,y,45)}));
    innerU.uFad.value.set(IX0-1e5,IZ0-1e5,IX1,IZ1+1e5); innerU.uBlend.value=60; } // まんなかは 東の はしだけ 林の 色わけを うすく。写真の つなぎは みじかく
  // 林らしさ（地図の 座標）
  const xForestAt=(x,y)=>{ if(!XF) return 0; const W=BXo.w*2-2, H=BXo.h*2-2, i=Math.floor(x-BXo.x), j=Math.floor(y-BXo.y); return i<0||j<0||i>=W||j>=H?0:XF[j*W+i]/255; };
  // 木：地図 1px に 1本まで（R＝大きさ、G・B＝マスの 中の 位置）。16px の マスごとに ならべる。8×8 マスごとの かたまりは 近づいたら 作る
  let xtReq=false; // 広げた所の 木の データは、東鉢の はしに 近づいた ときに はじめて 読みこむ（東鉢だけなら 読まない）
  function xtLoad(){ if(xtReq||XT.n||!EXTon) return; xtReq=true; imgQ("img/ext/ext_t.png",BXo.w*2-2,BXo.h*2-2).then(im=>{ if(im) xtInit(im); else setTimeout(()=>{ xtReq=false; },30000); }); }
  function xtInit(im){ const W=BXo.w*2-2, H=BXo.h*2-2, c=document.createElement("canvas"); c.width=W; c.height=H; const x=c.getContext("2d",{willReadFrequently:true}); x.drawImage(im,0,0); const d=x.getImageData(0,0,W,H).data;
    const NCX=Math.ceil(W/16), NCY=Math.ceil(H/16), cs=new Uint32Array(NCX*NCY+1); let n=0;
    for(let j=0;j<H;j++) for(let i=0;i<W;i++) if(d[(j*W+i)*4]){ cs[(j>>4)*NCX+(i>>4)+1]++; n++; }
    for(let k=1;k<cs.length;k++) cs[k]+=cs[k-1];
    const X=new Float32Array(n), Y=new Float32Array(n), S=new Float32Array(n), C=new Float32Array(n), f=cs.slice(0,NCX*NCY);
    for(let j=0;j<H;j++) for(let i=0;i<W;i++){ const q=(j*W+i)*4, v=d[q]; if(!v) continue; const p=f[(j>>4)*NCX+(i>>4)]++; X[p]=BXo.x+i+d[q+1]/255; Y[p]=BXo.y+j+d[q+2]/255; S[p]=.5+(v-1)/254; }
    for(let p=0;p<n;p++){ const r=Math.abs(Math.sin(X[p]*12.9898+Y[p]*78.233)*43758.5453)%1; C[p]=(.78+r*.3)*(.55+.45*litAt((X[p]-W2)*M,(Y[p]-H2)*M)); }
    const ch=[]; for(let b=0;b<NCY;b+=8) for(let a=0;a<NCX;a+=8){ const t={a,b,n:0,im:null,box:new THREE.Box3()};
      for(let gy=b;gy<Math.min(NCY,b+8);gy++) for(let gx=a;gx<Math.min(NCX,a+8);gx++){ const k=gy*NCX+gx; for(let p=cs[k];p<cs[k+1];p++){ t.n++; t.box.expandByPoint(_xv.set((X[p]-W2)*M,(elev(X[p],Y[p])-hmin)*EX,(Y[p]-H2)*M)); } }
      if(t.n){ t.box.expandByScalar(30); ch.push(t); } }
    XT={n,x:X,y:Y,s:S,c:C,cs,ncx:NCX,ncy:NCY,ch}; nearDirty=true; detT=0; needDraw=true; }
  const xtEach=(cx,cy,r,f)=>{ const T=XT; if(!T.n) return false; const a0=Math.max(0,Math.floor((cx-r-BXo.x)/16)), a1=Math.min(T.ncx-1,Math.floor((cx+r-BXo.x)/16)), b0=Math.max(0,Math.floor((cy-r-BXo.y)/16)), b1=Math.min(T.ncy-1,Math.floor((cy+r-BXo.y)/16));
    for(let b=b0;b<=b1;b++) for(let a=a0;a<=a1;a++){ const k=b*T.ncx+a; for(let p=T.cs[k];p<T.cs[k+1];p++) if(f(p)) return true; } return false; };
  function xtBuild(t){ const T=XT, L=[]; for(let gy=t.b;gy<Math.min(T.ncy,t.b+8);gy++) for(let gx=t.a;gx<Math.min(T.ncx,t.a+8);gx++){ const k=gy*T.ncx+gx; for(let p=T.cs[k];p<T.cs[k+1];p++) L.push(p); }
    const R=rng(t.a*1013+t.b*7+11); for(let i=L.length-1;i>0;i--){ const j=Math.floor(R()*(i+1)); const v=L[i]; L[i]=L[j]; L[j]=v; } // 遠くで 数を へらすときに むらなく
    const im=sgFar(L.length); im.count=L.length; im.userData.sg="chunk";
    L.forEach((p,k)=>{ sgMatrix(T.x[p],T.y[p],T.s[p],_fm); im.setMatrixAt(k,_fm); im.setColorAt(k,_fc.setRGB(T.c[p],T.c[p],T.c[p])); });
    im.instanceMatrix.needsUpdate=true; im.instanceColor.needsUpdate=true; im.visible=false; scene.add(im); t.im=im; }
  function xtUpd(fr){ const cp=camera.position, on=show3d(); let built=0;
    for(const t of XT.ch){ const d=t.box.distanceToPoint(cp), v=on&&d<TFD&&fr.intersectsBox(t.box);
      if(v&&!t.im){ if(built>=2) continue; xtBuild(t); built++; }
      if(!t.im) continue;
      if(!v&&d>TFX){ scene.remove(t.im); t.im.dispose(); t.im=null; continue; } // 遠くなったら 手ばなす
      const dx=Math.max(Math.abs(cp.x-t.box.min.x),Math.abs(cp.x-t.box.max.x)), dy=Math.max(Math.abs(cp.y-t.box.min.y),Math.abs(cp.y-t.box.max.y)), dz=Math.max(Math.abs(cp.z-t.box.min.z),Math.abs(cp.z-t.box.max.z)), dM=Math.sqrt(dx*dx+dy*dy+dz*dz);
      const v2=v&&dM>SG.mid*.84; if(t.im.visible!==v2){ t.im.visible=v2; needDraw=true; }
      if(v){ const k=Math.max(1,Math.round(t.n*tThin(d))); if(t.im.count!==k){ t.im.count=k; needDraw=true; } } } }
  const imgQ=(src,w,h)=>img3D(src,w,h); // なくてもよい 絵（影・まわりの スキー場）。読めない・大きさが ちがう ときは null
  let outerDone; const outerReady=new Promise(r=>{ outerDone=r; });
  const oS=k=>[OUT[k].nx,OUT[k].ny]; // 高さ・光の 絵は 網の 点の 数と 同じ 大きさ（ちがえば 古い 控え。使わない）
  Promise.all([imgP("img/near3d_h.png",...oS("near")),imgP("img/mid3d_h.png",...oS("mid")),imgP("img/far3d_h.png",...oS("far")),imgQ("img/near3d_l.png",...oS("near")),imgQ("img/mid3d_l.png",...oS("mid")),imgQ("img/far3d_l.png",...oS("far")),imgQ("img/ext/ext_h.png",BXo.w,BXo.h),imgQ("img/ext/ext_l.png",BXo.w,BXo.h)]).then(([ni,mi,fi,nl,ml,fl,xh,xl])=>{
    const ext=!!(xh&&xl)&&extInit(xh,xl); // まわりの スキー場まで 広げる（読めなければ 前と 同じ）
    const LN=outLevel("near",readH(ni,289,289),readLit(nl,289,289)), LM=outLevel("mid",readH(mi,257,225),readLit(ml,257,225)), LF=outLevel("far",readH(fi,241,241),readLit(fl,241,241));
    let texN=0; const texDone=()=>{ if(++texN>=3) outerDone(); };
    const ldTex=(src,fn)=>{ const t=texL(src,()=>{ fn(); needDraw=true; texDone(); },texDone); t.colorSpace=THREE.SRGBColorSpace; t.anisotropy=ANISO; return t; };
    const nearTex=ldTex("img/near3d.jpg",()=>{ innerU.uParOn.value=1; nearMat.visible=true; sideMesh.visible=false; if(extBase){ extBase.visible=true; detT=0; } }), midTex=ldTex("img/mid3d.jpg",()=>{ nearU.uParOn.value=1; midMat.visible=true; }), farTex=ldTex("img/far3d.jpg",()=>{ midU.uParOn.value=1; farMat.visible=true; });
    innerU.uParTex.value=nearTex; innerU.uPar.value.set(LN.x0,LN.z0,LN.w,LN.h);
    const nearU={uSnow:snowU,uEX:{value:EX},uHmin:{value:hmin},uOwn:{value:new THREE.Vector4(LN.x0,LN.z0,LN.x0+LN.w,LN.z0+LN.h)},uFad:{value:new THREE.Vector4(LN.x0,LN.z0,LN.x0+LN.w,LN.z0+LN.h)},uBlend:{value:900},uPar:{value:new THREE.Vector4(LM.x0,LM.z0,LM.w,LM.h)},uParTex:{value:midTex},uParOn:{value:0},uMask:{value:blankTex},uMaskOn:{value:0},uMsz:{value:new THREE.Vector2(1,1)},uLand:{value:blankTex},uLandOn:{value:0},uLmap:{value:new THREE.Vector2(1,1)},uTSh:{value:blankTex},uTShOn:{value:0},uPiste:{value:blankTex},uPisteOn:{value:0}};
    const midU={uSnow:snowU,uEX:{value:EX},uHmin:{value:hmin},uOwn:{value:new THREE.Vector4(LM.x0,LM.z0,LM.x0+LM.w,LM.z0+LM.h)},uFad:{value:new THREE.Vector4(LM.x0,LM.z0,LM.x0+LM.w,LM.z0+LM.h)},uBlend:{value:1500},uPar:{value:new THREE.Vector4(LF.x0,LF.z0,LF.w,LF.h)},uParTex:{value:farTex},uParOn:{value:0},uMask:{value:blankTex},uMaskOn:{value:0},uMsz:{value:new THREE.Vector2(1,1)},uLand:{value:blankTex},uLandOn:{value:0},uLmap:{value:new THREE.Vector2(1,1)},uTSh:{value:blankTex},uTShOn:{value:0},uPiste:{value:blankTex},uPisteOn:{value:0}};
    const farU={uSnow:snowU,uEX:{value:EX},uHmin:{value:hmin},uOwn:{value:new THREE.Vector4(LF.x0,LF.z0,LF.x0+LF.w,LF.z0+LF.h)},uFad:{value:new THREE.Vector4(LF.x0,LF.z0,LF.x0+LF.w,LF.z0+LF.h)},uBlend:{value:1},uPar:{value:new THREE.Vector4(0,0,1,1)},uParTex:{value:blankTex},uParOn:{value:0},uMask:{value:blankTex},uMaskOn:{value:0},uMsz:{value:new THREE.Vector2(1,1)},uLand:{value:blankTex},uLandOn:{value:0},uLmap:{value:new THREE.Vector2(1,1)},uTSh:{value:blankTex},uTShOn:{value:0},uPiste:{value:blankTex},uPisteOn:{value:0}};
    const nearMat=winterMat(nearTex,nearU), midMat=winterMat(midTex,midU), farMat=winterMat(farTex,farU); nearMat.visible=midMat.visible=farMat.visible=false;
    const hN=ext?holeOf(LN,BB.x0,BB.z0,BB.x1,BB.z1,15):holeOf(LN,IX0,IZ0,IX1,IZ1,15), near=gridMesh(LN,hN,nearMat);
    const hM=holeOf(LM,LN.x0,LN.z0,LN.x0+LN.w,LN.z0+LN.h,40), mid=gridMesh(LM,hM,midMat);
    const hF=holeOf(LF,LM.x0,LM.z0,LM.x0+LM.w,LM.z0+LM.h,60), far=gridMesh(LF,hF,farMat);
    // まんなか ↔ 近く、近く ↔ 中くらい、中くらい ↔ 遠く
    ringMesh(ext?boxLoop():loopOf(gw,gh,0,gw-1,0,gh-1,pos,nor,LIT),loopOf(LN.nx,LN.ny,hN.I0,hN.I1,hN.J0,hN.J1,near.P,near.N,near.L),(x,z)=>[(x-LN.x0)/LN.w,1-(z-LN.z0)/LN.h],nearMat);
    if(ext) extBuild(LN,nearTex);
    ringMesh(loopOf(LN.nx,LN.ny,0,LN.nx-1,0,LN.ny-1,near.P,near.N,near.L),loopOf(LM.nx,LM.ny,hM.I0,hM.I1,hM.J0,hM.J1,mid.P,mid.N,mid.L),(x,z)=>[(x-LM.x0)/LM.w,1-(z-LM.z0)/LM.h],midMat);
    ringMesh(loopOf(LM.nx,LM.ny,0,LM.nx-1,0,LM.ny-1,mid.P,mid.N,mid.L),loopOf(LF.nx,LF.ny,hF.I0,hF.I1,hF.J0,hF.J1,far.P,far.N,far.L),(x,z)=>[(x-LF.x0)/LF.w,1-(z-LF.z0)/LF.h],farMat);
    outerH={near:LN,mid:LM,far:LF};
    Object.assign(ctlOpt.bounds,{x0:-6300,x1:6300,z0:-5400,z1:5400}); ctlOpt.maxR=8000;
    LABELS.push({d:mk("氷ノ山 1,510m","peak"),p:ext?P3(-494,1292,30):new THREE.Vector3(-467*2*M,(1510-hmin)*EX+30,527*2*M)});
    needDraw=true;
  }).catch(e=>{ console.warn("3D outer:",e); outerDone(); });

  // ===== 空（上は青く、地平線は かすみの色。うすい雲と、日の光） =====
  const skyU={uTop:{value:new THREE.Color(0x5d9ad9)},uHor:{value:new THREE.Color(0xdfeaf5)},uSunDir:{value:SUNV.clone()},uSun:{value:1},uCloud:{value:.75},uCC:{value:new THREE.Color(0xf4f7fb)}};
  const sky=new THREE.Mesh(new THREE.SphereGeometry(20000,32,16),new THREE.ShaderMaterial({uniforms:skyU,side:THREE.BackSide,depthWrite:false,depthTest:false,fog:false,
    vertexShader:"varying vec3 vD;\nvoid main(){ vD=position; vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.0); gl_Position=p.xyww; }",
    fragmentShader:`uniform vec3 uTop;
uniform vec3 uHor;
uniform vec3 uSunDir;
uniform float uSun;
uniform float uCloud;
uniform vec3 uCC;
varying vec3 vD;
float hs(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float ns(vec2 p){ vec2 i=floor(p), f=fract(p), u=f*f*(3.-2.*f); return mix(mix(hs(i),hs(i+vec2(1.,0.)),u.x),mix(hs(i+vec2(0.,1.)),hs(i+vec2(1.,1.)),u.x),u.y); }
float fbm(vec2 p){ float v=0., a=.5; for(int i=0;i<5;i++){ v+=a*ns(p); p=p*2.03+vec2(1.7,9.2); a*=.5; } return v; }
void main(){ vec3 d=normalize(vD); float h=d.y;
  vec3 col=mix(uHor,uTop,1.-exp(-max(h,0.)*5.));
  float s=max(dot(d,uSunDir),0.); col+=uSun*(vec3(1.,.96,.88)*pow(s,700.)*1.6+vec3(1.,.92,.8)*pow(s,12.)*.22);
  if(h>0.){ vec2 p=d.xz/(h+.1); float n=fbm(p*.9+vec2(4.,2.)); float cl=smoothstep(.52,.82,n)*smoothstep(0.,.2,h)*uCloud; col=mix(col,uCC,cl); }
  gl_FragColor=vec4(col,1.);
  #include <colorspace_fragment>
}`}));
  sky.frustumCulled=false; sky.renderOrder=-1000; scene.add(sky);

  // 線をなめらかに（画素で約3pxごと）
  const smooth=(pts)=>{ const out=[]; for(let i=0;i<pts.length-1;i++){ const p0=pts[Math.max(0,i-1)],p1=pts[i],p2=pts[i+1],p3=pts[Math.min(pts.length-1,i+2)];
      const m=Math.max(2,Math.ceil(Math.hypot(p2[0]-p1[0],p2[1]-p1[1])/1.5));
      for(let k=0;k<m;k++){ const t=k/m,t2=t*t,t3=t2*t; out.push([0,1].map(q=>.5*((2*p1[q])+(-p0[q]+p2[q])*t+(2*p0[q]-5*p1[q]+4*p2[q]-p3[q])*t2+(-p0[q]+3*p1[q]-3*p2[q]+p3[q])*t3))); } }
    out.push(pts[pts.length-1]); return out; };
  // 斜面にそわせた帯（コース）
  function ribbon(sp,wM,color,op,up){
    const L=sp.length, p=new Float32Array(L*6), ix=[];
    for(let i=0;i<L;i++){ const a=sp[Math.max(0,i-1)], b=sp[Math.min(L-1,i+1)]; let tx=b[0]-a[0], ty=b[1]-a[1]; const tl=Math.hypot(tx,ty)||1; tx/=tl; ty/=tl;
      const hw=wM/2/M; [-1,1].forEach((s,o)=>{ const v=P3(sp[i][0]-ty*hw*s, sp[i][1]+tx*hw*s, up); p.set([v.x,v.y,v.z],(i*2+o)*3); });
      if(i<L-1){ const q=i*2; ix.push(q,q+2,q+1, q+1,q+2,q+3); } }
    const g=new THREE.BufferGeometry(); g.setAttribute("position",new THREE.BufferAttribute(p,3)); g.setIndex(ix);
    const m=new THREE.MeshBasicMaterial({color,transparent:true,opacity:op,depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4});
    return new THREE.Mesh(g,m);
  }
  // コースの線：半透明の細い帯（下の斜面が見える）＋ どの距離でも同じ太さに見える中心の線
  const courseRoot=new THREE.Group(); scene.add(courseRoot);
  // コースの ルートの 表示：0＝帯・線・矢印・ゲート、1＝細い線だけ、2＝なし（この端末に 覚える。前の ON/OFF は 0/2 に）。すべって いる 間は 0・1 とも 雪の 上の 細い ガイドの 線だけ。🛠 エディター は べつ
  let routeMode=(()=>{ const m=store.get("routeMode",null); return m===0||m===1||m===2?m:(store.get("route3d",true)!==false?0:2); })(), routeFull=true, routeKey="";
  const courseObj={}, cW=c=>c.id==="centerB"?14:(c.route?5:7), CIDX={}; COURSES3D.forEach((c,i)=>{ CIDX[c.id]=i; });
  const dispose=g=>g.traverse(o=>{ if(o.geometry) o.geometry.dispose(); if(o.material) o.material.dispose(); });
  const LK={value:.001}; // カメラから距離1の所で、画面の1pxが何mか（大きさが変わるたびに計算）
  // 帯や線が折れて重なっても、そこだけ濃くならないように
  const stencil=(m,ref)=>{ m.stencilWrite=true; m.stencilRef=ref; m.stencilFunc=THREE.NotEqualStencilFunc; m.stencilZPass=THREE.ReplaceStencilOp; return m; };
  const lineMat=(color,halfPx,op)=>new THREE.ShaderMaterial({
    uniforms:{uColor:{value:new THREE.Color(color)},uOp:{value:op},uHalf:{value:halfPx},uK:LK},
    vertexShader:"attribute float side;\nattribute vec3 perp;\nuniform float uHalf;\nuniform float uK;\nvoid main(){ vec4 wp=modelMatrix*vec4(position,1.0); float d=max(1.0,-(viewMatrix*wp).z); wp.xyz+=perp*side*uHalf*uK*d; gl_Position=projectionMatrix*viewMatrix*wp; }",
    fragmentShader:"uniform vec3 uColor;\nuniform float uOp;\nvoid main(){ gl_FragColor=vec4(uColor,uOp);\n#include <colorspace_fragment>\n}",
    transparent:true,depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-6,polygonOffsetUnits:-6});
  function lineGeo(sp,up){ const L=sp.length, pos=new Float32Array(L*6), prp=new Float32Array(L*6), sd=new Float32Array(L*2), ix=[];
    for(let i=0;i<L;i++){ const a=sp[Math.max(0,i-1)], b=sp[Math.min(L-1,i+1)]; let tx=b[0]-a[0], ty=b[1]-a[1]; const tl=Math.hypot(tx,ty)||1; tx/=tl; ty/=tl;
      const v=P3(sp[i][0],sp[i][1],up);
      for(let o=0;o<2;o++){ const k=i*2+o; pos[k*3]=v.x; pos[k*3+1]=v.y; pos[k*3+2]=v.z; prp[k*3]=-ty; prp[k*3+2]=tx; sd[k]=o?1:-1; }
      if(i<L-1){ const q=i*2; ix.push(q,q+2,q+1, q+1,q+2,q+3); } }
    const g=new THREE.BufferGeometry(); g.setAttribute("position",new THREE.BufferAttribute(pos,3)); g.setAttribute("perp",new THREE.BufferAttribute(prp,3)); g.setAttribute("side",new THREE.BufferAttribute(sd,1)); g.setIndex(ix); return g; }
  function routeLine(sp,col,up,ref,ro){ const g=lineGeo(sp,up), grp=new THREE.Group();
    const cas=new THREE.Mesh(g,stencil(lineMat(0xffffff,2,.8),ref)), ln=new THREE.Mesh(g,lineMat(col,1.1,.95));
    cas.frustumCulled=ln.frustumCulled=false; cas.renderOrder=ro; ln.renderOrder=ro+1; grp.add(cas,ln); return {grp,cas,ln}; }
  // ===== すべって いる 間の ガイド：雪の 上に 細い 線（ルートが 🗺・〰 の とき）=====
  //  描いて いる 地形と 同じ 三角形（1マスを a,c,b と b,c,d に 分ける。ななめは b–c）の 高さに のせ、三角形の へりを こえる 所ごとに 点を 足す（雪に もぐらず、うかない）
  const elevT=(x,y)=>{ const E=EG, gx=Math.max(0,Math.min(E.gw-1.001,(x-E.ox)/G.step)), gy=Math.max(0,Math.min(E.gh-1.001,(y-E.oy)/G.step)), i=Math.floor(gx), j=Math.floor(gy), fx=gx-i, fy=gy-j, w=E.gw, k=j*w+i, H=E.H;
    return fx+fy<=1?H[k]+(H[k+1]-H[k])*fx+(H[k+w]-H[k])*fy:H[k+w+1]+(H[k+w]-H[k+w+1])*(1-fx)+(H[k+1]-H[k+w+1])*(1-fy); };
  function guideDrape(sp){ const E=EG, s=G.step, P=[], T=[]; let pd=null;
    for(let n=0;n<sp.length-1;n++){ const x0=sp[n][0], y0=sp[n][1], dx=sp[n+1][0]-x0, dy=sp[n+1][1]-y0, l=Math.hypot(dx,dy), gl=l/s; if(gl<1e-3) continue;
      const tx=dx/l, ty=dy/l, gx=(x0-E.ox)/s, gy=(y0-E.oy)/s, ts=[];
      const cut=(a,d)=>{ if(Math.abs(d)<1e-9) return; for(let v=Math.floor(Math.min(a,a+d))+1;v<Math.max(a,a+d);v++){ const t=(v-a)/d; if(t*gl>1e-3&&(1-t)*gl>1e-3) ts.push(t); } };
      cut(gx,dx/s); cut(gy,dy/s); cut(gx+gy,(dx+dy)/s); ts.sort((a,b)=>a-b); // たて・よこ・ななめの へり
      let T0=[tx,ty]; if(pd){ const bx=pd[0]+tx, by=pd[1]+ty, bl=Math.hypot(bx,by); if(bl>.2) T0=[bx/bl,by/bl]; } // 曲がり角は 前と 後の 向きの まんなか
      P.push([x0,y0]); T.push(T0); let lt=0;
      for(const t of ts){ if((t-lt)*gl<1e-3) continue; lt=t; P.push([x0+dx*t,y0+dy*t]); T.push([tx,ty]); } pd=[tx,ty]; }
    const e=sp[sp.length-1]; P.push([e[0],e[1]]); T.push(pd||[1,0]); return {P,T}; }
  function guideGeo(sp){ const {P,T}=guideDrape(sp), L=P.length, pos=new Float32Array(L*6), prp=new Float32Array(L*6), sd=new Float32Array(L*2), ix=[];
    for(let i=0;i<L;i++){ const x=P[i][0], y=P[i][1], X=(x-W2)*M, Y=(elevT(x,y)-hmin)*EX, Z=(y-H2)*M;
      for(let o=0;o<2;o++){ const k=i*2+o; pos[k*3]=X; pos[k*3+1]=Y; pos[k*3+2]=Z; prp[k*3]=-T[i][1]; prp[k*3+2]=T[i][0]; sd[k]=o?1:-1; }
      if(i<L-1){ const q=i*2; ix.push(q,q+2,q+1, q+1,q+2,q+3); } }
    const g=new THREE.BufferGeometry(); g.setAttribute("position",new THREE.BufferAttribute(pos,3)); g.setAttribute("perp",new THREE.BufferAttribute(prp,3)); g.setAttribute("side",new THREE.BufferAttribute(sd,1)); g.setIndex(ix); return g; }
  //  太さ：遠くは 画面で halfPx（どこでも 細い 線）、近くは 雪の 上で minW m（近くで 糸のように 細く ならない）。
  //  遠い 所ほど 少し 上げる（画面で 約1.6px：斜面を 横切る 所や 遠くの 深さの あらさで 雪に うもれない）。足もと（2〜5m）は うすく
  const guideMat=(color,halfPx,minW,op)=>new THREE.ShaderMaterial({
    uniforms:{uColor:{value:new THREE.Color(color)},uOp:{value:op},uHalf:{value:halfPx},uMinW:{value:minW},uK:LK},
    vertexShader:"attribute float side;\nattribute vec3 perp;\nuniform float uHalf;\nuniform float uMinW;\nuniform float uK;\nvarying float vD;\nvoid main(){ vec4 wp=modelMatrix*vec4(position,1.0); float d=max(.2,-(viewMatrix*wp).z); wp.xyz+=perp*side*max(uHalf*uK*d,uMinW); wp.y+=.05+1.6*uK*d; vD=d; gl_Position=projectionMatrix*viewMatrix*wp; }",
    fragmentShader:"uniform vec3 uColor;\nuniform float uOp;\nvarying float vD;\nvoid main(){ float a=uOp*smoothstep(2.0,5.0,vD); if(a<.01) discard; gl_FragColor=vec4(uColor,a);\n#include <colorspace_fragment>\n}",
    transparent:true,depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-6,polygonOffsetUnits:-6});
  function guideLine(sp,col,ref,ro){ const g=guideGeo(sp), grp=new THREE.Group();
    const cas=new THREE.Mesh(g,stencil(guideMat(0xffffff,1.6,.05,.55),ref)), ln=new THREE.Mesh(g,guideMat(col,.85,.025,.95));
    cas.frustumCulled=ln.frustumCulled=false; cas.renderOrder=ro; ln.renderOrder=ro+1; grp.add(cas,ln); grp.visible=false; return {grp,cas,ln}; }
  // ===== ゲレンデ（コースの まわりの 開けた帯）：林の地図で、線の 左右 それぞれ 林が はじまる所まで（8m より 小さな 木の島は こえる）=====
  const forAt=(x,y)=>{ if(!FOR) return 0; const gx=Math.max(0,Math.min(FW-1.001,x-.5)), gy=Math.max(0,Math.min(FH-1.001,y-.5)), i=Math.floor(gx), j=Math.floor(gy), fx=gx-i, fy=gy-j, k=j*FW+i;
    return ((FOR[k]*(1-fx)+FOR[k+1]*fx)*(1-fy)+(FOR[k+FW]*(1-fx)+FOR[k+FW+1]*fx)*fy)/255; };
  const isTrail=c=>!!c&&(c.lv==="道"||c.id==="sv_gezan");
  function pisteOf(sp,c){ const tr=isTrail(c), minW=tr?4:6, maxW=tr?6:20, n=sp.length, L=new Float32Array(n), R=new Float32Array(n);
    for(let i=0;i<n;i++){ const a=sp[Math.max(0,i-1)], b=sp[Math.min(n-1,i+1)]; let tx=b[0]-a[0], ty=b[1]-a[1]; const tl=Math.hypot(tx,ty)||1; tx/=tl; ty/=tl;
      for(const s of [-1,1]){ let last=0, run=0; for(let r=2;r<=maxW+8;r+=2){ const f=forAt(sp[i][0]-ty*s*r/M,sp[i][1]+tx*s*r/M); if(f>.6){ run+=2; if(run>=8) break; } else { run=0; if(r<=maxW) last=r; } }
        (s<0?L:R)[i]=Math.max(minW,Math.min(maxW,last+1)); } }
    for(let it=0;it<3;it++) for(const A of [L,R]){ const c0=A.slice(); for(let i=1;i<n-1;i++) A[i]=(c0[i-1]+2*c0[i]+c0[i+1])/4; }
    return {L,R}; }
  const pAt=(sp,i,o)=>{ const a=sp[Math.max(0,i-1)], b=sp[Math.min(sp.length-1,i+1)]; let tx=b[0]-a[0], ty=b[1]-a[1]; const tl=Math.hypot(tx,ty)||1; return [sp[i][0]-ty/tl*o/M, sp[i][1]+tx/tl*o/M]; }; // 線から 横へ o m（左が －）
  // 帯：ゲレンデの はばで。ふちを 濃く、まん中は うすく、外がわへ ぼかす
  function pisteBand(sp,pw,color){ const n=sp.length, K=6, pos=new Float32Array(n*K*3), col=new Float32Array(n*K*4), ix=[];
    for(let i=0;i<n;i++){ const wl=pw.L[i], wr=pw.R[i], offs=[-(wl+1.4),-wl,-Math.max(.6,wl-2.4),Math.max(.6,wr-2.4),wr,wr+1.4], al=[0,.62,.15,.15,.62,0];
      for(let k=0;k<K;k++){ const q=pAt(sp,i,offs[k]), v=P3(q[0],q[1],1.3), j=i*K+k; pos.set([v.x,v.y,v.z],j*3); col.set([color.r,color.g,color.b,al[k]],j*4); }
      if(i<n-1) for(let k=0;k<K-1;k++){ const a=i*K+k, b=a+1, c=a+K, d=c+1; ix.push(a,c,b, b,c,d); } }
    const g=new THREE.BufferGeometry(); g.setAttribute("position",new THREE.BufferAttribute(pos,3)); g.setAttribute("color",new THREE.BufferAttribute(col,4)); g.setIndex(ix);
    return new THREE.Mesh(g,new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4})); }
  // くだる向きの 矢印（白い くの字が 流れる）
  const flowT={value:0};
  function flowArrows(sp,color){ const n=sp.length, pos=new Float32Array(n*6), au=new Float32Array(n*2), av=new Float32Array(n*2), ix=[]; let d=0;
    for(let i=0;i<n;i++){ if(i) d+=Math.hypot(sp[i][0]-sp[i-1][0],sp[i][1]-sp[i-1][1])*M;
      for(let k=0;k<2;k++){ const q=pAt(sp,i,k?1.5:-1.5), v=P3(q[0],q[1],1.7); pos.set([v.x,v.y,v.z],(i*2+k)*3); au[i*2+k]=d; av[i*2+k]=k?1:-1; }
      if(i<n-1){ const q=i*2; ix.push(q,q+2,q+1, q+1,q+2,q+3); } }
    const g=new THREE.BufferGeometry(); g.setAttribute("position",new THREE.BufferAttribute(pos,3)); g.setAttribute("au",new THREE.BufferAttribute(au,1)); g.setAttribute("av",new THREE.BufferAttribute(av,1)); g.setIndex(ix);
    const m=new THREE.ShaderMaterial({uniforms:{uT:flowT,uOp:{value:1},uCol:{value:color.clone()},uLen:{value:d}},
      vertexShader:"attribute float au;\nattribute float av;\nvarying float vU;\nvarying float vV;\nvoid main(){ vU=au; vV=av; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
      fragmentShader:"uniform float uT;\nuniform float uOp;\nuniform vec3 uCol;\nuniform float uLen;\nvarying float vU;\nvarying float vV;\nvoid main(){ float t=fract(vU/16.0-uT*.42), c=.55-abs(vV)*.3, d=abs(t-c), m=1.0-smoothstep(.03,.055,d);\n m*=smoothstep(4.0,14.0,vU)*smoothstep(4.0,14.0,uLen-vU); if(m<.02) discard; gl_FragColor=vec4(mix(uCol,vec3(1.0),.8),m*.9*uOp);\n#include <colorspace_fragment>\n}",
      transparent:true,depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-8,polygonOffsetUnits:-8});
    const me=new THREE.Mesh(g,m); me.renderOrder=4; me.frustumCulled=false; return me; }
  // スタート・ゴールの ゲート（コースの色の 横断幕）
  const gatePoleG=new THREE.CylinderGeometry(.09,.11,5.4,8); gatePoleG.translate(0,2.7,0); const gatePoleM=new THREE.MeshLambertMaterial({color:0xdfe3e8});
  function gate(sp,c,goal){ const n=sp.length; let d=0, i=goal?n-1:0; const step=goal?-1:1; // はしから 約9m 内がわ
    while(i>0&&i<n-1&&d<9){ const j=i+step; d+=Math.hypot(sp[j][0]-sp[i][0],sp[j][1]-sp[i][1])*M; i=j; }
    const cv=document.createElement("canvas"); cv.width=512; cv.height=112; const x=cv.getContext("2d"), col=C3D[c.lv]||"#2a8fd6";
    x.fillStyle=col; x.fillRect(0,0,512,112); x.fillStyle="#fff"; x.fillRect(0,0,512,7); x.fillRect(0,105,512,7); x.textAlign="center"; x.textBaseline="middle";
    x.font="900 58px sans-serif"; x.fillText(goal?"GOAL":"START",150,58); x.font="800 30px sans-serif"; const nm=c.short||c.name; let fs=30; while(x.measureText(nm).width>220&&fs>16){ fs-=2; x.font=`800 ${fs}px sans-serif`; } x.fillText(nm,385,58);
    const t=new THREE.CanvasTexture(cv); t.colorSpace=THREE.SRGBColorSpace; t.anisotropy=4;
    const a=sp[Math.max(0,i-1)], b=sp[Math.min(n-1,i+1)], g=new THREE.Group(), ground=P3(sp[i][0],sp[i][1],0); g.position.copy(ground); g.rotation.y=Math.atan2(b[0]-a[0],b[1]-a[1]);
    for(const sx of [-4.6,4.6]){ const q=pAt(sp,i,sx), p=new THREE.Mesh(gatePoleG,gatePoleM); p.position.set(sx,P3(q[0],q[1],0).y-ground.y-.3,0); g.add(p); }
    const bm=new THREE.MeshLambertMaterial({map:t,side:THREE.FrontSide}); for(const r of [0,Math.PI]){ const pl=new THREE.Mesh(new THREE.PlaneGeometry(9.2,2),bm); pl.position.y=4.4; pl.rotation.y=r+Math.PI; g.add(pl); }
    return g; }
  function buildCourse(c){ const old=courseObj[c.id], raw=G.courses[c.id]; if(old){ courseRoot.remove(old.grp); dispose(old.grp); delete courseObj[c.id]; }
    if(!raw||raw.length<2) return;
    if(CIDX[c.id]==null) CIDX[c.id]=Math.min(124,Object.keys(CIDX).length);
    const sp=smooth(raw), col=new THREE.Color(C3D[c.lv]||"#2a8fd6"), grp=new THREE.Group(), ref=1+CIDX[c.id]*2;
    const pw=pisteOf(sp,c), band=pisteBand(sp,pw,col); stencil(band.material,ref); band.renderOrder=2;
    const L=routeLine(sp,col,1.8,ref+1,3), Gd=guideLine(sp,col,ref+1,3), flow=flowArrows(sp,col), gates=new THREE.Group(); gates.add(gate(sp,c,false),gate(sp,c,true));
    grp.add(band,L.grp,Gd.grp,flow,gates); grp.visible=old?old.grp.visible:false; courseRoot.add(grp);
    const o={c,sp,pw,grp,band,flow,gates,L,Gd,op:old?old.op:1,set:(v)=>{ o.op=v; band.material.opacity=v; flow.material.uniforms.uOp.value=v; gates.visible=v>.6&&routeFull; L.cas.material.uniforms.uOp.value=.8*v; L.ln.material.uniforms.uOp.value=.95*v; Gd.cas.material.uniforms.uOp.value=.55*v; Gd.ln.material.uniforms.uOp.value=.95*v; }}; o.set(o.op); courseObj[c.id]=o; routeKey=""; }
  COURSES3D.forEach(buildCourse); PAGE.MY3D.forEach(buildCourse);
  // ===== スタートの看板：コースの色の板に 名前と レベル（公式の コース）=====
  const signG=new THREE.Group(); scene.add(signG);
  function buildSigns(){ signG.children.slice().forEach(k=>{ signG.remove(k); dispose(k); });
    const postM=new THREE.MeshLambertMaterial({color:0x6b6f76});
    COURSES3D.forEach(c=>{ const sp=courseObj[c.id]&&courseObj[c.id].sp; if(!sp||sp.length<3||c.lv==="道") return;
      const cv=document.createElement("canvas"); cv.width=256; cv.height=128; const x=cv.getContext("2d"), col=C3D[c.lv]||"#2a8fd6";
      x.fillStyle="#fff"; x.fillRect(0,0,256,128); x.fillStyle=col; x.fillRect(6,6,244,116); x.fillStyle="#fff"; x.textAlign="center"; x.textBaseline="middle";
      const nm=c.short||c.name; let fs=46; x.font=`900 ${fs}px sans-serif`; while(x.measureText(nm).width>230&&fs>20){ fs-=2; x.font=`900 ${fs}px sans-serif`; } x.fillText(nm,128,52);
      x.font="700 26px sans-serif"; x.fillText(c.lv,128,100);
      const t=new THREE.CanvasTexture(cv); t.colorSpace=THREE.SRGBColorSpace; t.anisotropy=4;
      const i=Math.min(sp.length-1,4), tx=sp[i][0]-sp[0][0], ty=sp[i][1]-sp[0][1], tl=Math.hypot(tx,ty)||1, nx=-ty/tl, ny=tx/tl, px=sp[0][0]+nx*9/M, py=sp[0][1]+ny*9/M, g=P3(px,py,0);
      const s=new THREE.Group(); s.position.copy(g); s.rotation.y=Math.atan2(-tx,-ty); // 板は 上（スタートより 上）を 向く
      const board=new THREE.Mesh(new THREE.PlaneGeometry(1.8,.9),new THREE.MeshLambertMaterial({map:t,side:THREE.DoubleSide})); board.position.y=2.1; s.add(board);
      for(const sx of [-.7,.7]){ const p=new THREE.Mesh(new THREE.CylinderGeometry(.05,.05,2.6,6),postM); p.position.set(sx,1.1,-.03); s.add(p); }
      signG.add(s); }); needDraw=true; }
  buildSigns();
  // ルートの 出し方（メニューの 3つの ボタン）：帯と 矢印／細い 線／出さない
  const rtBs=$$("#mmRoute [data-v]");
  function routeBtnShow(){ rtBs.forEach(b=>b.setAttribute("aria-pressed",String(+b.dataset.v===routeMode))); }
  routeBtnShow();
  rtBs.forEach(b=>b.onclick=()=>{ const m=+b.dataset.v; if(m===routeMode) return; routeMode=m; store.set("routeMode",routeMode); routeBtnShow(); needDraw=true; });
  // 表示の しかたが 変わったら、帯・矢印・ゲートを 出す／かくし、線の 太さを 切りかえる（毎フレーム よぶ。変わった ときだけ）
  //  sk＝すべって いる 間：雪の 上の 細い ガイドの 線だけ（帯・矢印・ゲート・うかせた 線は 出さない）
  function routeLook(eye,sk){ const full=routeMode===0||ed.on, key=(sk?"s":full?"f":"t")+(eye?"e":""); if(key===routeKey) return; routeKey=key; routeFull=full&&!sk;
    Object.values(courseObj).forEach(o=>{ o.band.visible=o.flow.visible=full&&!eye&&!sk; o.gates.visible=routeFull&&o.op>.6; o.L.grp.visible=!sk; o.Gd.grp.visible=!!sk; o.L.cas.material.uniforms.uHalf.value=full?2:1.5; o.L.ln.material.uniforms.uHalf.value=full?1.1:.9; }); needDraw=true; }
  function removeCourse(id){ const o=courseObj[id]; if(!o) return; courseRoot.remove(o.grp); dispose(o.grp); delete courseObj[id]; needDraw=true; afLater(); }
  // 長さ（斜面にそって）・平均と最大の斜度（約30mの区間ごと）。標高は本当の高さで
  function courseStats(pts){ const sp=smooth(pts), H=sp.map(p=>elev(p[0],p[1])), D=[0]; let len=0;
    for(let i=1;i<sp.length;i++){ const d=Math.hypot(sp[i][0]-sp[i-1][0],sp[i][1]-sp[i-1][1])*M; D.push(D[i-1]+d); len+=Math.hypot(d,H[i]-H[i-1]); }
    let mx=0, j=0; for(let i=0;i<sp.length;i++){ while(j<sp.length-1&&D[j]-D[i]<30) j++; const dd=D[j]-D[i]; if(dd>=15) mx=Math.max(mx,Math.atan(Math.abs(H[j]-H[i])/dd)); }
    const hl=D[D.length-1]||1, deg=r=>Math.round(r*180/Math.PI);
    return {len:Math.max(10,Math.round(len/10)*10),avg:deg(Math.atan(Math.abs(H[H.length-1]-H[0])/hl)),max:deg(mx)}; }

  // ===== リフト（ペアリフト）：本物に近い形 =====
  //  支柱：くつ（コンクリート）・柱・腕・点検の足場・はしご・滑車（両はしに4こずつ）
  //  ワイヤー：上りと下りの2本（4.8m はなれている）。支柱のあいだで少したるむ
  //  駅：大きな滑車（ブルホイール）・機械のはこ・屋根・係員の小屋・乗り場
  //  いす：2人乗り（つり棒・座面・背もたれ・ひじかけ・安全バー・足のせ）。色はリフトごと。上りには人が乗っている
  const GAUGE=4.8, HR=GAUGE/2, SAG=.022, CH_GAP=14.4, LIFT_V=2.3, HB=3.6;
  const CHAIR_COL=0x8d3a2e; // 写真のいす：こい灰色のわく、えんじ色の座面
  const mSteel=new THREE.MeshStandardMaterial({color:0x808b97,roughness:.5,metalness:.45}), mSteelD=new THREE.MeshStandardMaterial({color:0x3e454e,roughness:.55,metalness:.5});
  const mConc=new THREE.MeshStandardMaterial({color:0xb9bdc2,roughness:.95}), mWall=new THREE.MeshStandardMaterial({color:0xece4d3,roughness:.9}), mRoof=new THREE.MeshStandardMaterial({color:0x8a2f25,roughness:.75});
  const mDeck=new THREE.MeshStandardMaterial({color:0x8e7657,roughness:.95}), mGlass=new THREE.MeshStandardMaterial({color:0x1f2c38,roughness:.25,metalness:.3});
  const mBrown=new THREE.MeshStandardMaterial({color:0x6e3324,roughness:.7,metalness:.2}), mCanopy=new THREE.MeshStandardMaterial({color:0x5a3d30,roughness:.55,metalness:.15,side:THREE.DoubleSide}), mPad=new THREE.MeshStandardMaterial({color:0xe3922b,roughness:.9});
  const mOrange=new THREE.MeshStandardMaterial({color:0xd58a2c,roughness:.85}), mBlueR=new THREE.MeshStandardMaterial({color:0x2f68ad,roughness:.6}), mHut=new THREE.MeshStandardMaterial({color:0x3b2a22,roughness:.9});
  const mToilet=new THREE.MeshStandardMaterial({color:0x3f9a5c,roughness:.7}), mSnowW=new THREE.MeshStandardMaterial({color:0xf1f4f8,roughness:1}), mWood=new THREE.MeshStandardMaterial({color:0xc6ad86,roughness:.95}), mWheelB=new THREE.MeshStandardMaterial({color:0x6b3a28,roughness:.6,metalness:.3});
  const HALFC=new THREE.CylinderGeometry(1,1,1,18,1,true,-Math.PI/2,Math.PI), ARC=new THREE.TorusGeometry(1,.025,4,18,Math.PI), DISC=new THREE.CylinderGeometry(1,1,1,32);
  const UPV=new THREE.Vector3(0,1,0), BX=new THREE.BoxGeometry(1,1,1), POLE=new THREE.CylinderGeometry(.3,.42,1,12), CYL=new THREE.CylinderGeometry(1,1,1,10);
  const WHEEL=new THREE.CylinderGeometry(.27,.27,.1,8), BULL=new THREE.TorusGeometry(HR,.14,8,48), SPH=new THREE.SphereGeometry(1,8,6);
  const batch=new Map(), _q=new THREE.Quaternion(), _e=new THREE.Euler(), _m=new THREE.Matrix4(), _l=new THREE.Matrix4(), _p=new THREE.Vector3(), _s=new THREE.Vector3();
  function frameAt(x,y,z,yaw){ return new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),new THREE.Quaternion().setFromAxisAngle(UPV,yaw),new THREE.Vector3(1,1,1)); }
  function part(geo,p,s,r){ const g=geo.clone(); _e.set(r?r[0]:0,r?r[1]:0,r?r[2]:0);
    _l.compose(_p.set(p[0],p[1],p[2]),_q.setFromEuler(_e),_s.set(s?s[0]:1,s?s[1]:1,s?s[2]:1)); return g.applyMatrix4(_l); }
  function put(mat,geo,F,p,s,r){ const g=part(geo,p,s,r).applyMatrix4(F); if(!batch.has(mat)) batch.set(mat,[]); batch.get(mat).push(g); }
  function merge(list,withColor){ let n=0, ni=0; list.forEach(g=>{ n+=g.attributes.position.count; ni+=g.index?g.index.count:g.attributes.position.count; });
    const pos=new Float32Array(n*3), nor=new Float32Array(n*3), col=withColor?new Float32Array(n*3):null, idx=new Uint32Array(ni); let o=0, oi=0;
    list.forEach(g=>{ const c=g.attributes.position.count; pos.set(g.attributes.position.array,o*3); nor.set(g.attributes.normal.array,o*3); if(col) for(let i=0;i<c;i++) col.set(g.userData.col,(o+i)*3);
      if(g.index){ const a=g.index.array; for(let i=0;i<a.length;i++) idx[oi+i]=a[i]+o; oi+=a.length; } else { for(let i=0;i<c;i++) idx[oi+i]=o+i; oi+=c; }
      o+=c; g.dispose(); });
    const out=new THREE.BufferGeometry(); out.setAttribute("position",new THREE.BufferAttribute(pos,3)); out.setAttribute("normal",new THREE.BufferAttribute(nor,3)); if(col) out.setAttribute("color",new THREE.BufferAttribute(col,3)); out.setIndex(new THREE.BufferAttribute(idx,1)); return out; }
  const gLocal=(F,lx,lz)=>{ _p.set(lx,0,lz).applyMatrix4(F); return hAt(_p.x,_p.z)-F.elements[13]; }; // 駅の部品の下の地面の高さ（駅の足もとから）
  const shB=[], shS=[], SUN=[.4226,-.9063]; // 影：まるい影／支柱の 影（柱と 腕。日の光と同じ向き）
  const litAt=(x,z)=>{ const E=LG, gx=Math.max(0,Math.min(E.gw-1.001,(x/M+W2-E.ox)/G.step)), gy=Math.max(0,Math.min(E.gh-1.001,(z/M+H2-E.oy)/G.step)), i=Math.floor(gx), j=Math.floor(gy), fx=gx-i, fy=gy-j, w=E.gw, k=j*w+i, L=E.L;
    return ((L[k*2]*(1-fx)+L[k*2+2]*fx)*(1-fy)+(L[(k+w)*2]*(1-fx)+L[(k+w)*2+2]*fx)*fy)*E.s; }; // 日なた=1、山の影=0
  // 支柱：柱の 上に 腕（ワイヤーより 上）。腕の はしから 内がわを 下りる 金具で、ワイヤーの 下の 滑車（4こずつ）を つる。
  //  いすと 乗っている人は ワイヤーの 外がわ・下を 通るので、腕・金具・足場は その 通り道に 出ない（いすの 目線で ぶつからない）
  function tower(x,z,g,h,yaw,sIn,sOut){ const F=frameAt(x,g,z,yaw), aw=GAUGE-.44, ay=h+.62; // 滑車の はりは 2つに 分かれ、来る がわ・行く がわの ワイヤーの 坂に そう
    put(mSteel,POLE,F,[0,(ay+.2-1.2)/2,0],[1,ay+.2+1.2,1]); // 基礎は雪の下（柱は 雪から 出る）
    put(mSteel,BX,F,[0,ay,0],[aw,.4,.44]); // 腕
    put(mSteelD,BX,F,[0,ay-.36,.6],[aw-.5,.05,.7]); // 点検の 足場（内がわだけ）
    put(mSteelD,BX,F,[0,(ay-.36)/2,.4],[.05,ay-.36,.3]); // はしご
    for(const sd of [-1,1]){ put(mSteel,BX,F,[sd*(HR-.26),(ay+h-.36)/2,0],[.18,ay-h+.36,.2]); put(mSteel,BX,F,[sd*(HR-.13),h-.37,0],[.34,.08,.24]); // 下りる 金具と、はりを 上から つる 板
      for(const hf of [-1,1]){ const al=-Math.atan((hf<0?sIn:sOut)||0), ca=Math.cos(al), sa=Math.sin(al), c=hf*.86; // 滑車の はり（ワイヤーの 真下）
        put(mSteelD,BX,F,[sd*HR,h-.45-c*sa,c*ca],[.16,.14,1.72],[al,0,0]);
        for(const sz of [hf*.42,hf*1.25]) put(mSteelD,WHEEL,F,[sd*HR,h-.45+.18*ca-sz*sa,.18*sa+sz*ca],null,[0,0,Math.PI/2]); } }
    shB.push([x,z,1.2]); if(litAt(x,z)>.5) shS.push([x,z,ay+.2,ay,aw,yaw]); }
  // 駅（写真に合わせて）。ワイヤーは -z がわから来る。HB＝ワイヤーの高さ
  //  下：滑車の上に 茶色の かまぼこ屋根、赤茶の はり と 柱（下は オレンジの クッション）、手前に 灰色の 滑車の わく、白い 小屋（青い 屋根）、乗り場の オレンジの 板
  //  上：大きな 茶色の 平たい 滑車を 1本の 柱と ななめの 支えで、焦げ茶の 小屋（かた屋根）と 緑の トイレ、降り場の 雪の 台
  function sheaveFrame(F,lz,h,al){ const b=gLocal(F,0,lz), ay=h+.5, ca=Math.cos(al||0), sa=Math.sin(al||0); put(mBrown,POLE,F,[0,(b+ay)/2,lz],[1.3,ay-b,1.3]); put(mPad,CYL,F,[0,b+.8,lz],[.62,1.6,.62]);
    put(mSteel,BX,F,[0,ay,lz],[GAUGE-.44,.35,.4]); // はりは ワイヤーより 上・内がわだけ（いすの 通り道に 出ない）
    for(const sd of [-1,1]){ put(mSteel,BX,F,[sd*(HR-.24),(ay+h-.1)/2,lz],[.14,ay-h+.1,.14]); put(mSteel,BX,F,[sd*(HR-.12),h-.1,lz],[.3,.08,.2]); put(mSteelD,BX,F,[sd*HR,h-.1,lz],[.16,.14,3],[al||0,0,0]);
      for(const sz of [-1.1,-.37,.37,1.1]) put(mSteelD,WHEEL,F,[sd*HR,h-.1+.1*ca-sz*sa,lz+.1*sa+sz*ca],null,[0,0,Math.PI/2]); } }
  // スカイバレイの 駅（ストリートビューの 写真から）：red＝くまさん の 上と 下（赤茶の 長い はこを 鉄の 柱で 持ち上げ、上に 雪。下に クリーム色の 小屋）、
  //  cap＝登降の 上（茶色の はこの ふた・灰色の 小屋・青い 看板）、san＝山頂の 下（こげ茶の 大きな 機械室・白い 看板・茶色の 小屋）
  const SVST={svl_bear:["red","red"],svl_touko:[null,"cap"],svl_sanchou:["san",null]};
  const mRedS=new THREE.MeshStandardMaterial({color:0x8e3a2b,roughness:.7}), mRedD=new THREE.MeshStandardMaterial({color:0x672619,roughness:.75}), mCream=new THREE.MeshStandardMaterial({color:0xe2d9ad,roughness:.9});
  const mSlat=new THREE.MeshStandardMaterial({color:0x7d5c43,roughness:.9}), mGrayW=new THREE.MeshStandardMaterial({color:0xd7dad5,roughness:.9}), mCapB=new THREE.MeshStandardMaterial({color:0x5c3b2b,roughness:.6,metalness:.2});
  function svTerminal(F,kind,top,sg,al,x,z){
    put(mSteelD,BULL,F,[0,HB,0],null,[Math.PI/2,0,0]); put(mSteel,BX,F,[0,HB,0],[GAUGE-.1,.09,.14]); put(mSteel,BX,F,[0,HB,0],[GAUGE-.1,.09,.14],[0,Math.PI/2,0]); put(mSteelD,CYL,F,[0,HB+.55,0],[.22,1.1,.22]);
    sheaveFrame(F,-6,HB+.25,al);
    if(kind==="red"){ const y0=HB+1.1, y1=HB+3.6, zf=-6.6, zb=6.2, w=3.9, zc=(zf+zb)/2, ln=zb-zf;
      put(mRedS,BX,F,[0,(y0+y1)/2,zc],[2*w,y1-y0,ln]); put(mRedS,BX,F,[0,y1-.55,zf-.7],[2*w,1.1,1.4]); put(mRedS,BX,F,[0,y1-1.45,zf-.3],[2*w,.7,.6]); // 長い はこ（前は 上ほど 出る）
      for(let i=1;i<6;i++){ const y=y0+(y1-y0)*i/6; for(const s of [-1,1]) put(mRedD,BX,F,[s*(w+.015),y,zc-.35],[.03,.05,ln+1.4]); } // 横の すじ
      put(mSnowW,BX,F,[0,y1+.15,zc-.35],[2*w+.2,.3,ln+1.6]);
      if(top) for(let i=0;i<4;i++) for(const s of [-1,1]) put(mGlass,BX,F,[s*(w+.03),y1-.9,zf+1+i*1.2],[.04,.55,.8]); // 上の 駅：横の 小さな まど
      for(const sx of [-w+.45,w-.45]) for(const sz of [zf+.8,zb-.8]){ const b=gLocal(F,sx,sz); put(mSteel,BX,F,[sx,(b+y0)/2,sz],[.32,y0-b,.32]);
        const dz=sz<0?1.6:-1.6, l=Math.hypot(y0-b-.6,dz); put(mSteel,BX,F,[sx,(b+.6+y0)/2,sz+dz/2],[.16,l,.16],[Math.atan2(dz,y0-b-.6),0,0]); } // 柱と ななめの 支え
      const hz=4.75, hd=2.9, hb=gLocal(F,0,hz); put(mCream,BX,F,[0,hb+1.3,hz],[3.8,2.6,hd]); put(mSnowW,BX,F,[0,hb+2.68,hz],[4,.16,hd+.2]); // クリーム色の 小屋
      put(mGlass,BX,F,[0,hb+1.6,hz-hd/2-.02],[1.6,.8,.04]); put(mGlass,BX,F,[sg*1.92,hb+1.6,hz],[.04,.8,1.4]);
      for(let i=0;i<9;i++){ const sz=-1.2+i*.62, sb=gLocal(F,-sg*(w-.3),sz); put(mSlat,BX,F,[-sg*(w-.3),(sb+y0)/2,sz],[.08,y0-sb,.3]); } // 板の かべ
      if(top){ const rb=gLocal(F,sg*HR,-4); put(mSnowW,BX,F,[sg*HR,rb+.12,-4],[2.8,.5,6],[.06,0,0]); } // 降り場の 雪の 台
      shB.push([x,z,7]); return; }
    if(kind==="cap"){ // 茶色の ふた（滑車の 上）を 鉄の わくで、横に 灰色の 小屋と 青い 看板
      put(mCapB,BX,F,[0,HB+1.05,.4],[2*HR+1.3,1.0,2*HR+1.6]); put(mCapB,BX,F,[0,HB+1.7,.4],[2*HR+.7,.4,2*HR+1.0]); put(mSnowW,BX,F,[0,HB+1.95,.4],[2*HR+.5,.12,2*HR+.8]);
      put(mSteel,BX,F,[0,HB+.6,3.6],[2*HR+1.4,.3,.3]); for(const sx of [-HR-.7,HR+.7]){ const b=gLocal(F,sx,3.6); put(mSteel,BX,F,[sx,(b+HB+.6)/2,3.6],[.3,HB+.6-b,.3]); }
      const hx=sg*5.6, hz=-1.2, hb=gLocal(F,hx,hz); put(mGrayW,BX,F,[hx,hb+1.25,hz],[2.8,2.5,3.4]); for(const s of [-1,1]) put(mGrayW,BX,F,[hx+s*.75,hb+2.68,hz],[1.75,.12,3.8],[0,0,-s*.26]);
      put(mGlass,BX,F,[hx-sg*1.42,hb+1.55,hz],[.04,.8,2.2]); put(mGlass,BX,F,[hx,hb+1.55,hz-1.72],[1.6,.8,.04]);
      put(mBlueR,BX,F,[hx,hb+3.4,hz-1.9],[1.7,.9,.08]); put(mSteel,BX,F,[hx,hb+2.6,hz-1.86],[.08,1.2,.08]);
      const rb=gLocal(F,sg*HR,-4); put(mSnowW,BX,F,[sg*HR,rb+.12,-4],[2.8,.5,6],[.06,0,0]);
      shB.push([x,z,6]); return; }
    if(kind==="san"){ // こげ茶の 大きな 機械室（白い 看板・青い 板）と、横に 茶色の 小屋
      const y0=HB+.9, y1=HB+4.4, zf=-HR-.8, zb=HR+3.4; put(mHut,BX,F,[0,(y0+y1)/2,(zf+zb)/2],[2*HR+2.6,y1-y0,zb-zf]); put(mSnowW,BX,F,[0,y1+.12,(zf+zb)/2],[2*HR+2.8,.24,zb-zf+.2]);
      put(mWall,BX,F,[1.2,y1-1.0,zf-.04],[2.6,1.0,.06]); put(mBlueR,BX,F,[-2.2,y1-1.0,zf-.04],[1.3,.8,.06]);
      for(const sx of [-HR-1.0,HR+1.0]) for(const sz of [zf+.4,zb-.4]){ const b=gLocal(F,sx,sz); put(mSteelD,BX,F,[sx,(b+y0)/2,sz],[.34,y0-b,.34]); }
      const hx=sg*6.4, hz=-1.6, hb=gLocal(F,hx,hz); put(mHut,BX,F,[hx,hb+1.2,hz],[3.4,2.4,3.0]); put(mGlass,BX,F,[hx,hb+1.1,hz-1.52],[2.6,1.6,.04]);
      for(const s of [-1,1]){ put(mCapB,BX,F,[hx+s*.95,hb+2.75,hz],[2.05,.14,3.6],[0,0,-s*.36]); put(mSnowW,BX,F,[hx+s*.95,hb+2.88,hz],[1.8,.1,3.3],[0,0,-s*.36]); }
      shB.push([x,z,6]); return; } }
  function terminal(x,z,g,yaw,top,sl,kind){ const F=frameAt(x,g,z,yaw), sg=top?1:-1, al=top?-Math.atan(sl||0):Math.atan(sl||0); // al：駅の 前の 滑車を ワイヤーの 坂に そわせる
    if(kind){ svTerminal(F,kind,top,sg,al,x,z); return; }
    if(!top){ // ふもと（乗り場）
      put(mSteelD,BULL,F,[0,HB,0],null,[Math.PI/2,0,0]); put(mSteel,BX,F,[0,HB,0],[GAUGE-.1,.09,.14]); put(mSteel,BX,F,[0,HB,0],[GAUGE-.1,.09,.14],[0,Math.PI/2,0]);
      put(mSteelD,CYL,F,[0,HB+.8,0],[.2,1.6,.2]);
      put(mBrown,BX,F,[0,HB+1.75,.6],[9.4,.55,.8]); // はり
      for(const sx of [-4.3,4.3]){ const pb=gLocal(F,sx,.6); put(mBrown,BX,F,[sx,(pb+HB+1.5)/2,.6],[.75,HB+1.5-pb,.75]); put(mPad,BX,F,[sx,pb+.75,.6],[1.05,1.5,1.05]); }
      put(mCanopy,HALFC,F,[0,HB+2,0],[3.3,6.4,3.3],[-Math.PI/2,0,0]); // かまぼこ屋根
      for(const rz of [-3.1,-1.05,1.05,3.1]) put(mBrown,ARC,F,[0,HB+2,rz],[3.32,3.32,1]);
      sheaveFrame(F,-6.5,HB+.25,al);
      const hx=sg*5.8, hz=-2.6, hb=gLocal(F,hx,hz); // 白い 小屋
      put(mWall,BX,F,[hx,hb+1.2,hz],[2.6,2.6,3]); put(mGlass,BX,F,[hx-sg*1.31,hb+1.5,hz],[.04,.8,2]); put(mGlass,BX,F,[hx,hb+1.5,hz-1.51],[1.6,.8,.04]);
      for(const s of [-1,1]) put(mBlueR,BX,F,[hx+s*.75,hb+2.75,hz],[1.75,.14,3.5],[0,0,-s*.42]);
      for(const s of [-1,1]){ const fx=s*(HR+1.1), fb=Math.min(gLocal(F,fx,-2.2),gLocal(F,fx,-8.6)); put(mOrange,BX,F,[fx,fb+.55,-5.4],[.1,1.1,6.6]); } // 乗り場の オレンジの 板（つづいた かべ）
      shB.push([x,z,6]); _p.set(hx,0,hz).applyMatrix4(F); shB.push([_p.x,_p.z,2.5]); return; }
    // 山頂（降り場）
    put(mWheelB,DISC,F,[0,HB+.12,0],[HR+.25,.32,HR+.25]); put(mSteelD,DISC,F,[0,HB+.32,0],[.55,.12,.55]);
    for(let k=0;k<6;k++) put(mBrown,BX,F,[0,HB+.3,0],[HR*2,.05,.1],[0,k*Math.PI/6,0]);
    const cb=gLocal(F,0,1); put(mBrown,CYL,F,[0,(cb+HB)/2,1],[.42,HB-cb,.42]); put(mWood,CYL,F,[0,cb+.8,1],[.62,1.6,.62]);
    { const sb=gLocal(F,0,4.2), dy=HB-.2-sb, dz=-3.2; put(mBrown,BX,F,[0,sb+dy/2,4.2+dz/2],[.35,Math.hypot(dy,dz),.35],[Math.atan2(dz,dy),0,0]); }
    sheaveFrame(F,-5.5,HB+.25,al);
    const hx=sg*5.2, hz=-1, hb=gLocal(F,hx,hz);
    put(mHut,BX,F,[hx,hb+1.3,hz],[2.6,2.6,3.2]); put(mWall,BX,F,[hx-sg*1.31,hb+1.6,hz],[.05,.9,1.5]); put(mGlass,BX,F,[hx-sg*1.34,hb+1.6,hz],[.04,.75,1.35]);
    put(mHut,BX,F,[hx,hb+2.8,hz],[3.2,.16,3.7],[0,0,sg*.18]);
    const tx=sg*7.2, tb=gLocal(F,tx,hz+.5); put(mToilet,BX,F,[tx,tb+1.15,hz+.5],[1,2.3,1]); put(mWall,BX,F,[tx,tb+2.35,hz+.5],[1.08,.12,1.08]);
    const rb=gLocal(F,sg*HR,-4); put(mSnowW,BX,F,[sg*HR,rb+.12,-4],[2.8,.5,6],[.06,0,0]); // 降り場の 雪の 台
    shB.push([x,z,6]); _p.set(hx,0,hz).applyMatrix4(F); shB.push([_p.x,_p.z,3]); }
  // 画面の上で同じ太さに見える線（ワイヤー）。どの向きから見ても細い線のまま
  const RES={value:new THREE.Vector2(1,1)};
  const ropeMat=(color,half,op)=>new THREE.ShaderMaterial({uniforms:{uColor:{value:new THREE.Color(color)},uOp:{value:op},uHalf:{value:half},uRes:RES},
    vertexShader:"attribute vec3 nxt;\nattribute float side;\nuniform vec2 uRes;\nuniform float uHalf;\nvoid main(){ mat4 m=projectionMatrix*modelViewMatrix; vec4 a=m*vec4(position,1.0), b=m*vec4(nxt,1.0); vec2 d=(b.xy/max(b.w,1e-3)-a.xy/max(a.w,1e-3))*uRes; float l=length(d); d=l>1e-5?d/l:vec2(1.0,0.0); a.xy+=vec2(-d.y,d.x)*side*uHalf*2.0/uRes*a.w; gl_Position=a; }",
    fragmentShader:"uniform vec3 uColor;\nuniform float uOp;\nvoid main(){ gl_FragColor=vec4(uColor,uOp);\n#include <colorspace_fragment>\n}",
    transparent:true,depthWrite:false,side:THREE.DoubleSide});
  function ropeGeo(P){ const m=P.length, pos=new Float32Array(m*6), nx=new Float32Array(m*6), sd=new Float32Array(m*2), ix=[];
    for(let i=0;i<m;i++){ const a=P[i], b=P[(i+1)%m], j=(i+1)%m;
      for(let k=0;k<2;k++){ const q=(i*2+k)*3; pos[q]=a.x; pos[q+1]=a.y; pos[q+2]=a.z; nx[q]=b.x; nx[q+1]=b.y; nx[q+2]=b.z; sd[i*2+k]=k?1:-1; }
      ix.push(i*2,j*2,i*2+1, i*2+1,j*2,j*2+1); }
    const g=new THREE.BufferGeometry(); g.setAttribute("position",new THREE.BufferAttribute(pos,3)); g.setAttribute("nxt",new THREE.BufferAttribute(nx,3)); g.setAttribute("side",new THREE.BufferAttribute(sd,1)); g.setIndex(ix); return g; }
  const liftObj={}, lifts=[], chairs=[], liftParts=[], LSET={};
  // 支柱の間隔（リフトごと）。決めていなければ 約55mごと。支柱の 高さは 写真に 合わせて ワイヤーが 雪から 約8.6m（前に 保存した 高さは つかわない）
  { const L=PAGE.ENV3D.lifts&&PAGE.ENV3D.lifts.L; if(L) Object.assign(LSET,JSON.parse(JSON.stringify(L))); }
  function liftLen(id){ const ab=G.lifts[id]; if(!ab) return 0; const p=P3(ab[0][0],ab[0][1],0), q=P3(ab[1][0],ab[1][1],0); return Math.hypot(q.x-p.x,q.z-p.z); }
  const hasTowers=id=>!!(G.towers&&G.towers[id]&&G.towers[id].length);
  const TOWER_H=8.6;
  function liftDef(id){ const l=liftLen(id); return {gap:Math.round(l/Math.max(2,Math.round(l/55))),h:TOWER_H}; }
  function liftSet(id){ const d=liftDef(id), e=LSET[id]||{}; return {gap:e.gap||d.gap,h:d.h,even:!hasTowers(id)||!!e.even}; }
  function buildLifts(){
    liftParts.forEach(m=>{ scene.remove(m); m.geometry.dispose(); if(m.userData.ownMat) m.material.dispose(); }); liftParts.length=0;
    Object.keys(liftObj).forEach(k=>{ delete liftObj[k]; }); lifts.length=0; chairs.length=0; batch.clear(); shB.length=0; shS.length=0;
  LIFTS3D.forEach(Lf=>{ const ab=G.lifts[Lf.id]; if(!ab) return; const [a,b]=ab, ST=liftSet(Lf.id);
    const ga=P3(a[0],a[1],0), gb=P3(b[0],b[1],0), d=new THREE.Vector3(gb.x-ga.x,0,gb.z-ga.z), lenH=d.length(); d.normalize();
    const n=new THREE.Vector3(-d.z,0,d.x), yawL=Math.atan2(d.x,d.z);
    // 支柱の場所（0＝下の駅、1＝上の駅）：航空写真で見える位置。「等間隔」のときは間隔から
    const TS=ST.even?null:G.towers[Lf.id].map(m=>m/lenH).filter(f=>f>.004&&f<.996), nT=TS?TS.length+1:Math.max(2,Math.round(lenH/ST.gap)), tAt=k=>k===0?0:(k===nT?1:(TS?TS[k-1]:k/nT));
    // 支え（駅と支柱）の場所と、ワイヤーの高さ：支柱は どれも 地面から 同じ 高さ（写真の 支柱は 低く、いすは 雪の 上 4〜6m を 通る）
    const sup=[]; for(let k=0;k<=nT;k++){ const t=tAt(k), x=ga.x+(gb.x-ga.x)*t, z=ga.z+(gb.z-ga.z)*t, g=hAt(x,z);
      sup.push({x,z,g,t,st:k===0||k===nT,y:k===0?ga.y+HB:(k===nT?gb.y+HB:g+ST.h)}); }
    // ワイヤーの 雪からの 高さ（支柱の あいだ f の 所。たるみ込み）と、いるだけの 高さ（雪から 5.6m。駅の 近くは 低くてよい）
    const clrAt=(p,q,f)=>{ const sg=Math.hypot(q.x-p.x,q.z-p.z)*SAG; return p.y+(q.y-p.y)*f-4*sg*f*(1-f)-hAt(p.x+(q.x-p.x)*f,p.z+(q.z-p.z)*f); };
    const reqAt=(p,q,f)=>{ const t=p.t+(q.t-p.t)*f, dS=Math.min(t,1-t)*lenH; return dS<10?3.4:(dS<25?3.4+(dS-10)/15*2.2:5.6); };
    // 支柱の 間が 長くて、雪の もり上がり（山頂の 駅の 手前の 急な 所など）で 支柱を 2m より 高く しないと いけない 所や、くぼみで ワイヤーが 12.5m より 高くなる 所には 支柱を 足す
    //  （駅の となりの あいだは、駅の 近くを 上げるには 遠い 支柱を うんと 高く しないと いけない）
    for(let it=0;it<16;it++){ let w=null;
      for(let k=0;k+1<sup.length;k++){ const p=sup[k], q=sup[k+1]; if(Math.hypot(q.x-p.x,q.z-p.z)<20) continue;
        for(let f=.1;f<.95;f+=.05){ const c=clrAt(p,q,f), lev=p.st&&q.st?0:(p.st?f:(q.st?1-f:1)), def=reqAt(p,q,f)-c, up=def<=0?0:(lev>0?def/lev:99), bad=Math.max(up-2,c-12.5);
          if(bad>0&&(!w||bad>w.bad)) w={k,f,bad}; } }
      if(!w) break;
      const p=sup[w.k], q=sup[w.k+1], f=Math.max(.3,Math.min(.7,w.f)), t=p.t+(q.t-p.t)*f, x=ga.x+(gb.x-ga.x)*t, z=ga.z+(gb.z-ga.z)*t, g=hAt(x,z);
      sup.splice(w.k+1,0,{x,z,g,t,y:g+(Math.min(t,1-t)*lenH<22?6.8:ST.h)}); }
    const nS=sup.length-1;
    // 残りの 少し 足りない 所は、となりの 支柱を 少し 高くする
    for(let it=0;it<6;it++) for(let k=0;k<nS;k++){ const p=sup[k], q=sup[k+1];
      for(let f=.1;f<.95;f+=.1){ const need=reqAt(p,q,f)-clrAt(p,q,f);
        if(need>.05){ if(k>0) p.y+=need*(k+1<nS?.55:1); if(k+1<nS) q.y+=need*(k>0?.55:1); } } }
    const chord=k=>(sup[k+1].y-sup[k].y)/(Math.hypot(sup[k+1].x-sup[k].x,sup[k+1].z-sup[k].z)||1); // 支柱の あいだの ワイヤーの 坂
    for(let k=1;k<nS;k++) tower(sup[k].x,sup[k].z,sup[k].g,sup[k].y-sup[k].g,yawL,chord(k-1)+4*SAG,chord(k)-4*SAG);
    const sv=SVST[Lf.id]||[]; terminal(ga.x,ga.z,ga.y,yawL+Math.PI,false,chord(0)-4*SAG,sv[0]); terminal(gb.x,gb.z,gb.y,yawL,true,chord(nS-1)+4*SAG,sv[1]);
    // ワイヤーの通り道：上り → 山頂の滑車 → 下り → ふもとの滑車（ひと回り）
    const side=sgn=>{ const pts=[]; for(let k=0;k<nS;k++){ const p=sup[k], q=sup[k+1], span=Math.hypot(q.x-p.x,q.z-p.z), m=Math.max(6,Math.ceil(span/3)), sag=span*SAG;
        for(let i=0;i<m;i++){ const f=i/m; pts.push(new THREE.Vector3(p.x+(q.x-p.x)*f+n.x*HR*sgn,p.y+(q.y-p.y)*f-4*sag*f*(1-f),p.z+(q.z-p.z)*f+n.z*HR*sgn)); } }
      const e=sup[nS]; pts.push(new THREE.Vector3(e.x+n.x*HR*sgn,e.y,e.z+n.z*HR*sgn)); return pts; };
    const upP=side(-1), loop=upP.slice(), ct=sup[nS], cb=sup[0];
    for(let i=1;i<24;i++){ const th=Math.PI*i/24; loop.push(new THREE.Vector3(ct.x+HR*(-Math.cos(th)*n.x+Math.sin(th)*d.x),ct.y,ct.z+HR*(-Math.cos(th)*n.z+Math.sin(th)*d.z))); }
    loop.push(...side(1).reverse());
    for(let i=1;i<24;i++){ const th=Math.PI*i/24; loop.push(new THREE.Vector3(cb.x+HR*(Math.cos(th)*n.x-Math.sin(th)*d.x),cb.y,cb.z+HR*(Math.cos(th)*n.z-Math.sin(th)*d.z))); }
    const cum=[0]; for(let i=1;i<=loop.length;i++) cum.push(cum[i-1]+loop[i%loop.length].distanceTo(loop[i-1]));
    let upLen=0; for(let i=1;i<upP.length;i++) upLen+=upP[i].distanceTo(upP[i-1]);
    const rope=new THREE.Mesh(ropeGeo(loop),ropeMat(0x2b3138,.7,.9)); rope.frustumCulled=false; rope.renderOrder=6; rope.userData.ownMat=true; scene.add(rope); liftParts.push(rope);
    const curve=new THREE.CatmullRomCurve3(upP.filter((p,i)=>i%3===0||i===upP.length-1),false,"centripetal");
    const o={Lf,a,b,lenM:lenH,curve,side:new THREE.Vector3(),pts:loop,cum,L:cum[cum.length-1],upLen,off:0,mul:1,
      set:on=>{ const u=rope.material.uniforms; u.uColor.value.set(on?0x2a7bd6:0x2b3138); u.uHalf.value=on?1.15:.7; u.uOp.value=on?1:.9; }};
    const N=Math.max(8,Math.floor(o.L/CH_GAP)), sx=Lf.seats===3?1.45:1; for(let i=0;i<N;i++) chairs.push({o,base:i*o.L/N,col:CHAIR_COL,riders:[],sx});
    o.tw=sup.slice(1,nS).map(p=>[p.x,p.z]); o.sup=sup; liftObj[Lf.id]=o; lifts.push(o); });
  // 支柱・駅は動かないので、材料ごとに1つにまとめる
  batch.forEach((list,mat)=>{ const mesh=new THREE.Mesh(merge(list),mat); mesh.frustumCulled=false; scene.add(mesh); liftParts.push(mesh); }); batch.clear();
  liftShadows(); }
  // 影（雪の上に、地面の形にそわせて）
  const shadowMat=draw=>{ const c=document.createElement("canvas"); c.width=c.height=64; draw(c.getContext("2d")); const t=new THREE.CanvasTexture(c);
    return new THREE.MeshBasicMaterial({map:t,color:0x0e1822,transparent:true,depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4}); };
  //  地形の 網（5m ごとの 三角形）と 同じ 高さ。hAt は なめらかな 補間で、網とは 少し ちがう（前は その ずれの ぶん 0.9m 上に 置いて いて、影が 浮いて 見えた）
  const hMesh=(x,z)=>{ const E=EG, gx=Math.max(0,Math.min(E.gw-1.001,(x/M+W2-E.ox)/G.step)), gy=Math.max(0,Math.min(E.gh-1.001,(z/M+H2-E.oy)/G.step)), i=Math.floor(gx), j=Math.floor(gy), fx=gx-i, fy=gy-j, w=E.gw, k=j*w+i, H=E.H;
    const h=fx+fy<=1?H[k]+(H[k+1]-H[k])*fx+(H[k+w]-H[k])*fy:H[k+w+1]+(H[k+w]-H[k+w+1])*(1-fx)+(H[k+1]-H[k+w+1])*(1-fy); return (h-hmin)*EX; };
  function drape(list,mat){ const P=[],U=[],I=[];
    list.forEach(q=>{ const b0=P.length/3; for(let j=0;j<=q.nj;j++) for(let i=0;i<=q.ni;i++){ const [x,z]=q.at(i/q.ni,j/q.nj); P.push(x,hMesh(x,z)+.05,z); U.push(i/q.ni,1-j/q.nj); }
      for(let j=0;j<q.nj;j++) for(let i=0;i<q.ni;i++){ const a=b0+j*(q.ni+1)+i; I.push(a,a+q.ni+1,a+1,a+1,a+q.ni+1,a+q.ni+2); } });
    const g=new THREE.BufferGeometry(); g.setAttribute("position",new THREE.Float32BufferAttribute(P,3)); g.setAttribute("uv",new THREE.Float32BufferAttribute(U,2)); g.setIndex(I);
    const m=new THREE.Mesh(g,mat); m.renderOrder=1; m.frustumCulled=false; scene.add(m); return m; }
  const shMatB=shadowMat(x=>{ const g=x.createRadialGradient(32,32,1,32,32,31); g.addColorStop(0,"rgba(255,255,255,.5)"); g.addColorStop(1,"rgba(255,255,255,0)"); x.fillStyle=g; x.fillRect(0,0,64,64); });
  const shMatS=shadowMat(x=>{ const im=x.createImageData(64,64); for(let j=0;j<64;j++) for(let i=0;i<64;i++){ const u=Math.abs(i/63-.5)*2, k=(j*64+i)*4; im.data[k]=im.data[k+1]=im.data[k+2]=255; im.data[k+3]=255*(1-u*u*u)*(.42-.12*j/63); } x.putImageData(im,0,0); });
  // 支柱の 影：柱の 根もとから 日と 反対へ（坂に 合わせて 長さが かわる：日に 向いた 坂は 短く、反対の 坂は 長く）、先に 腕の 影。長さは 45° の 日（SHT）
  const shMatA=shadowMat(x=>{ const im=x.createImageData(64,64); for(let j=0;j<64;j++) for(let i=0;i<64;i++){ const u=Math.abs(j/63-.5)*2, k=(j*64+i)*4; im.data[k]=im.data[k+1]=im.data[k+2]=255; im.data[k+3]=255*.32*(1-u*u*u); } x.putImageData(im,0,0); }); // 腕の 影（はばの はしを ぼかす）
  function liftShadows(){ const sl=(x,z)=>{ const g=(hAt(x+SUN[0]*2,z+SUN[1]*2)-hAt(x-SUN[0]*2,z-SUN[1]*2))/4; return 1/Math.max(.17,SHT+g); }, P=[], A=[];
    shS.forEach(([x,z,ht,ay,aw,yaw])=>{ const f=sl(x,z), L=ht*f, La=ay*f, ax=Math.cos(yaw)*aw/2, az=-Math.sin(yaw)*aw/2, cx=x+SUN[0]*La, cz=z+SUN[1]*La;
      P.push({ni:1,nj:Math.max(2,Math.ceil(L/.8)),at:(u,v)=>[x+SUN[0]*L*v-SUN[1]*(u-.5)*.7,z+SUN[1]*L*v+SUN[0]*(u-.5)*.7]}); // 柱（はば 0.7m）
      A.push({ni:Math.max(2,Math.ceil(aw/.8)),nj:1,at:(u,v)=>[cx+ax*(2*u-1)+SUN[0]*(v-.5)*.5,cz+az*(2*u-1)+SUN[1]*(v-.5)*.5]}); }); // 腕（はば 0.5m）
    liftParts.push(drape(shB.map(([x,z,r])=>({ni:8,nj:8,at:(u,v)=>[x+(u-.5)*2*r,z+(v-.5)*2*r]})),shMatB),drape(P,shMatS),drape(A,shMatA)); }
  buildLifts();
  // ===== サンキッド（チビッコパークの スノーエスカレーター）=====
  //  公式サイト・Google の 航空写真・パークの 写真から：チビッコゲレンデの 西がわを 林に そって 北北西へ 約37m（a＝ふもとの 乗り場、b＝上の 降り場。地図の 座標）。
  //  ベルト（はば 0.8m。雪から 0.16m 上で、上へ 流れる）・両がわの 低い わく・オレンジの ネットの さく・下と 上の 板・上の 係員の 小屋と 黄色い かんばん、
  //  パークの 出入口の 青い アーチ（チビッコパーク。上に カエル）と、乗り場の 右から アーチ・林までの さく
  //  フリーランでは 下の 乗り場に 上り向きで 入ると 乗れて、上まで 運ばれる（ベルト・さく・小屋・アーチの 柱に ぶつかると 転ぶ）
  const SK={a:[732.8,357.3],b:[730.3,348.1],arch:[734.6,358.6],W:.8,V:1.5,T:.16,TL:1};
  const SKG=(()=>{ const A=P3(SK.a[0],SK.a[1],0), B=P3(SK.b[0],SK.b[1],0), dx=B.x-A.x, dz=B.z-A.z, L=Math.hypot(dx,dz), fx=dx/L, fz=dz/L;
    return {ax:A.x,az:A.z,L,fx,fz,rx:-fz,rz:fx,h:Math.atan2(fx,fz),cx:A.x+dx/2,cz:A.z+dz/2,u0:-1.5,du:.25,yb:null,raw:null,F:[],C:[]}; })();
  const skW=(u,v)=>[SKG.ax+SKG.fx*u+SKG.rx*v,SKG.az+SKG.fz*u+SKG.rz*v]; // ベルトに そって 上へ u・右へ v（m）→ 3D の x,z
  const skLoc=(X,Z)=>{ const dx=X-SKG.ax, dz=Z-SKG.az; return [dx*SKG.fx+dz*SKG.fz,dx*SKG.rx+dz*SKG.rz]; };
  const skI=(A,u)=>{ const f=Math.max(0,Math.min(A.length-1.001,(u-SKG.u0)/SKG.du)), i=Math.floor(f); return A[i]+(A[i+1]-A[i])*(f-i); };
  // ベルトの 上の 高さ：雪（ベルトの 両はしの 高い ほう）を 前後 1.5m で ならした 上に 0.16m。下と 上の はしの 板（0.8m）は 雪へ 下がる
  function skY(u){ const L=SKG.L; if(u>=0&&u<=L) return skI(SKG.yb,u)+SK.T;
    const e=u<0?0:L, t=Math.max(0,Math.min(1,1-Math.abs(u-e)/.8)), g=skI(SKG.raw,u); return g+(skI(SKG.yb,e)+SK.T-g)*t; }
  function skProfile(){ const n=Math.ceil((SKG.L+4-SKG.u0)/SKG.du)+1, raw=new Float32Array(n), y=new Float32Array(n), k=Math.round(1.5/SKG.du);
    for(let i=0;i<n;i++){ const u=SKG.u0+i*SKG.du; let m=-1e9; for(const v of [-.62,0,.62]){ const p=skW(u,v); m=Math.max(m,hMesh(p[0],p[1])); } raw[i]=m; }
    for(let i=0;i<n;i++){ let s=0, c=0; for(let j=Math.max(0,i-k);j<=Math.min(n-1,i+k);j++){ s+=raw[j]; c++; } y[i]=Math.max(raw[i],s/c); }
    SKG.raw=raw; SKG.yb=y; }
  // 点から 線分 [x0,z0,x1,z1] までの きょりと、いちばん 近い 点
  const segQ=(X,Z,s)=>{ const dx=s[2]-s[0], dz=s[3]-s[1], t=Math.max(0,Math.min(1,((X-s[0])*dx+(Z-s[1])*dz)/(dx*dx+dz*dz||1e-9))), qx=s[0]+t*dx, qz=s[1]+t*dz; return [Math.hypot(X-qx,Z-qz),qx,qz]; };
  // 木を 立てない 所（地図の 座標）：ベルト・さく・小屋・かんばんの まわりと、さく・アーチの 近く
  function skNear(x,y){ const X=(x-W2)*M, Z=(y-H2)*M, dx=X-SKG.cx, dz=Z-SKG.cz; if(dx*dx+dz*dz>3600) return false; const k=skLoc(X,Z);
    if(k[0]>-3.5&&k[0]<SKG.L+3.5&&k[1]>-6.2&&k[1]<3.6) return true;
    for(const s of SKG.F) if(segQ(X,Z,s)[0]<2.4) return true; for(const c of SKG.C) if(Math.hypot(X-c[0],Z-c[1])<c[2]+2.2) return true; return false; }
  const mSkRail=new THREE.MeshStandardMaterial({color:0xc8cdd3,roughness:.5,metalness:.35}), mSkPost=new THREE.MeshStandardMaterial({color:0xd9661f,roughness:.6}), mSkHut=new THREE.MeshStandardMaterial({color:0xe9ecef,roughness:.75}),
    mSkYel=new THREE.MeshStandardMaterial({color:0xf2c230,roughness:.6}), mSkArch=new THREE.MeshStandardMaterial({color:0x2a78d4,roughness:.38,metalness:.05}), mSkDoor=new THREE.MeshStandardMaterial({color:0x8d98a4,roughness:.6,metalness:.2}), mSkRed=new THREE.MeshStandardMaterial({color:0xd8322c,roughness:.5});
  function skCanvas(w,h,draw){ const c=document.createElement("canvas"); c.width=w; c.height=h; draw(c.getContext("2d"),w,h); const t=new THREE.CanvasTexture(c); t.anisotropy=4; return t; }
  // ベルト：こい 灰色に 横の すじ（12.5cm ごと）と 雪の つぶ。上へ 流す
  const skBeltTex=()=>{ const t=skCanvas(32,128,(x,w,h)=>{ x.fillStyle="#59616a"; x.fillRect(0,0,w,h); for(let j=0;j<h;j+=16){ x.fillStyle="#3a4047"; x.fillRect(0,j,w,6); x.fillStyle="#78808a"; x.fillRect(0,j+6,w,1); }
      const R=rng(77); x.fillStyle="rgba(236,242,248,.6)"; for(let i=0;i<46;i++) x.fillRect(Math.floor(R()*w),Math.floor(R()*h),1+Math.floor(R()*2),1); }); t.wrapS=t.wrapT=THREE.RepeatWrapping; return t; };
  // ネットの さく：オレンジの あみ（すきまは 透明。遠くでは オレンジの 帯に 見える）
  const skNetTex=()=>{ const t=skCanvas(64,64,(x,w)=>{ x.fillStyle="#f27a2c"; x.fillRect(0,0,w,w); x.globalCompositeOperation="destination-out";
      for(let j=0;j<8;j++) for(let i=0;i<9;i++){ const ox=(j%2?4:0)+i*8-8; x.beginPath(); if(x.roundRect) x.roundRect(ox+1.3,j*8+1.6,5.4,4.8,2); else x.rect(ox+1.3,j*8+1.6,5.4,4.8); x.fill(); } }); t.wrapS=t.wrapT=THREE.RepeatWrapping; return t; };
  // アーチの 字（白い 板に 青い 字）
  const skArchTex=()=>skCanvas(512,96,(x,w,h)=>{ x.fillStyle="#ffffff"; x.fillRect(0,0,w,h); x.fillStyle="#1d5fc4"; x.textAlign="center"; x.textBaseline="middle";
    x.font='900 62px "Hiragino Maru Gothic ProN","Hiragino Sans","Yu Gothic","Meiryo","Noto Sans JP",sans-serif'; x.fillText("チビッコパーク",w/2,h/2+3,w-28); });
  // アーチの 上の カエル（白い ふちの 板）
  const skFrogTex=()=>skCanvas(128,160,x=>{
    const shape=f=>{ x.beginPath(); x.ellipse(64,108,34,32,0,0,6.2832); f(); x.beginPath(); x.ellipse(64,66,44,30,0,0,6.2832); f(); // 体・頭
      for(const ex of [42,86]){ x.beginPath(); x.arc(ex,40,17,0,6.2832); f(); } // 目の ふくらみ
      for(const fx of [40,88]){ x.beginPath(); x.ellipse(fx,144,16,9,0,0,6.2832); f(); } // 足
      x.beginPath(); x.ellipse(24,90,9,16,-.6,0,6.2832); f(); x.beginPath(); x.ellipse(104,90,9,16,.6,0,6.2832); f(); }; // 手
    x.fillStyle=x.strokeStyle="#ffffff"; x.lineWidth=12; x.lineJoin="round"; shape(()=>{ x.fill(); x.stroke(); });
    x.fillStyle="#4cae4c"; shape(()=>x.fill()); x.fillStyle="#d9f0b8"; x.beginPath(); x.ellipse(64,112,22,22,0,0,6.2832); x.fill(); // おなか
    for(const ex of [42,86]){ x.fillStyle="#fff"; x.beginPath(); x.arc(ex,40,12,0,6.2832); x.fill(); x.fillStyle="#1b1b1b"; x.beginPath(); x.arc(ex+2,42,5.5,0,6.2832); x.fill(); x.fillStyle="#fff"; x.beginPath(); x.arc(ex+4,39,1.8,0,6.2832); x.fill(); } // 目
    x.fillStyle="#f29bb0"; for(const cx of [30,98]){ x.beginPath(); x.ellipse(cx,74,7,4.5,0,0,6.2832); x.fill(); } // ほお
    x.fillStyle="#c0392b"; x.beginPath(); x.moveTo(44,68); x.quadraticCurveTo(64,96,84,68); x.quadraticCurveTo(64,78,44,68); x.fill(); // 口
    x.strokeStyle="#2e7d32"; x.lineWidth=3; x.beginPath(); x.moveTo(40,66); x.quadraticCurveTo(64,98,88,66); x.stroke(); });
  // さく：ネット（地面に そって 高さ 1m）と 約2.4m ごとの 柱。ぶつかる 線も 入れる
  function skFence(G,pts){ let s=0, pv=-1;
    for(let k=0;k+1<pts.length;k++){ const a=pts[k], b=pts[k+1], l=Math.hypot(b[0]-a[0],b[1]-a[1]), n=Math.max(1,Math.ceil(l/.8)), np=Math.max(1,Math.round(l/2.4));
      for(let i=k?1:0;i<=n;i++){ const f=i/n, x=a[0]+(b[0]-a[0])*f, z=a[1]+(b[1]-a[1])*f, g=hMesh(x,z), q=G.P.length/3, su=(s+l*f)/.6;
        G.P.push(x,g-.06,z,x,g+1,z); G.U.push(su,0,su,1.06/.6); if(pv>=0) G.I.push(pv,q,pv+1,pv+1,q,q+1); pv=q; }
      for(let i=k?1:0;i<=np;i++){ const f=i/np, x=a[0]+(b[0]-a[0])*f, z=a[1]+(b[1]-a[1])*f; put(mSkPost,CYL,frameAt(x,hMesh(x,z)+.38,z,0),[0,0,0],[.024,1.36,.024]); }
      s+=l; SKG.F.push([a[0],a[1],b[0],b[1]]); } }
  const skParts=[]; let skTex=null;
  function buildSunKid(){ skParts.forEach(m=>{ scene.remove(m); m.geometry.dispose(); }); skParts.length=0; batch.clear(); SKG.F.length=0; SKG.C.length=0; skProfile();
    const L=SKG.L, hw=SK.W/2, fv=hw+.55, yaw=SKG.h, Fr=(u,v,y)=>{ const p=skW(u,v); return frameAt(p[0],y,p[1],yaw); }, gAt=(u,v)=>{ const p=skW(u,v); return hMesh(p[0],p[1]); }, shad=[];
    const add=(g,mat)=>{ const m=new THREE.Mesh(g,mat); m.frustumCulled=false; scene.add(m); skParts.push(m); return m; };
    // ベルト（テクスチャが 上へ 流れる）
    { const P=[], U=[], I=[], n=Math.max(2,Math.ceil(L/.5));
      for(let i=0;i<=n;i++){ const u=L*i/n, y=skY(u); for(const s of [-1,1]){ const p=skW(u,s*hw); P.push(p[0],y,p[1]); U.push(s<0?0:1,u/SK.TL); } }
      for(let i=0;i<n;i++){ const a=i*2; I.push(a,a+1,a+2,a+1,a+3,a+2); }
      const g=new THREE.BufferGeometry(); g.setAttribute("position",new THREE.Float32BufferAttribute(P,3)); g.setAttribute("uv",new THREE.Float32BufferAttribute(U,2)); g.setIndex(I); g.computeVertexNormals();
      if(!skTex) skTex=skBeltTex(); add(g,new THREE.MeshStandardMaterial({map:skTex,roughness:.85,side:THREE.DoubleSide})); }
    // わく（ベルトより 5cm 上。下は 雪の 中まで）・下と 上の 板（雪から ベルトへ）
    const seg=(u0,u1,v,w,top,mat,dn)=>{ const y0=skY(u0)+top, y1=skY(u1)+top, gb=Math.min(gAt(u0,v),gAt(u1,v))-dn, h=Math.max(.1,(y0+y1)/2-gb), pt=Math.atan2(y1-y0,u1-u0);
      put(mat,BX,Fr((u0+u1)/2,v,(y0+y1)/2-h/2),[0,0,0],[w,h,Math.hypot(u1-u0,y1-y0)+.03],[-pt,0,0]); };
    { const n=Math.max(2,Math.ceil(L)); for(let i=0;i<n;i++) for(const s of [-1,1]) seg(L*i/n,L*(i+1)/n,s*(hw+.07),.14,.05,mSkRail,.15); }
    seg(-.8,0,0,SK.W+.34,0,mSteel,.08); seg(L,L+.8,0,SK.W+.34,0,mSteel,.08);
    { const u=L-.5, v=-(hw+.36), p=skW(u,v); put(mSteelD,BX,Fr(u,v,gAt(u,v)),[0,.2,0],[.34,.7,1.2]); SKG.C.push([p[0],p[1],.5,"sk"]); } // 上の はしの 機械の はこ
    { const u=-.5, v=-(fv+.05), p=skW(u,v), F=Fr(u,v,gAt(u,v)); put(mSteel,BX,F,[0,.45,0],[.16,1.2,.12]); put(mSkRed,BX,F,[0,.98,-.07],[.1,.1,.03]); SKG.C.push([p[0],p[1],.3,"sign"]); } // 乗り場の 止める ボタン
    // さく：ベルトの 両がわ・アーチから 林へ（アーチと 乗り場の 間は あけておく）
    const C=P3(SK.arch[0],SK.arch[1],0), cAt=lx=>[C.x-SKG.rx*lx,C.z-SKG.rz*lx], NG={P:[],U:[],I:[]}; // lx＝アーチの 左（ベルトの がわ）が ＋
    skFence(NG,[skW(0,-fv),skW(L+.3,-fv)]); skFence(NG,[skW(0,fv),skW(L+.3,fv)]); skFence(NG,[cAt(-2.7),cAt(-6.2)]);
    { const g=new THREE.BufferGeometry(); g.setAttribute("position",new THREE.Float32BufferAttribute(NG.P,3)); g.setAttribute("uv",new THREE.Float32BufferAttribute(NG.U,2)); g.setIndex(NG.I); g.computeVertexNormals();
      add(g,new THREE.MeshStandardMaterial({map:skNetTex(),alphaTest:.45,side:THREE.DoubleSide,roughness:.9})); }
    // 上の 係員の 小屋（ベルトの 左。下に 向いた 窓・ベルトに 向いた 窓・左に 戸）と 黄色い かんばん
    { const u=L-.9, v=-(fv+1.45), cs=[[-.95,-.85],[.95,-.85],[-.95,.85],[.95,.85]].map(([a,b])=>gAt(u+b,v+a)), gb=Math.max(...cs)+.12, F=Fr(u,v,gb), lo=Math.min(...cs)-gb-.25, p=skW(u,v);
      put(mSkHut,BX,F,[0,(2.3+lo)/2,0],[1.8,2.3-lo,1.6]); put(mDeck,BX,F,[0,-.06,-1.05],[2.1,.12,.5]);
      put(mSteel,BX,F,[0,2.37,0],[2.05,.14,1.85]); put(mSnowW,BX,F,[0,2.47,0],[1.95,.08,1.75]);
      put(mGlass,BX,F,[0,1.5,-.81],[1.15,.75,.04]); put(mSkRail,BX,F,[0,1.08,-.87],[1.3,.06,.18]); put(mGlass,BX,F,[-.91,1.5,.15],[.04,.7,.85]); put(mSkDoor,BX,F,[.91,.95,.1],[.04,1.9,.75]);
      SKG.C.push([p[0],p[1],1.3,"bld"]); shad.push([p[0],p[1],1.9]); }
    { const u=L-1.1, v=-(fv+3.6), F=Fr(u,v,gAt(u,v)), p=skW(u,v); put(mSteelD,CYL,F,[0,.75,0],[.035,1.8,.035]); put(mSkYel,BX,F,[0,1.45,-.04],[.95,.55,.05]); SKG.C.push([p[0],p[1],.3,"sign"]); }
    // パークの 出入口の 青い アーチ：ふくらんだ 柱 2本と 上の はり（字の 板は 前と うしろ）・上に カエル
    { const top=2.75, cl=cAt(2.25), cr=cAt(-2.25), yA=Math.min(hMesh(cl[0],cl[1]),hMesh(cr[0],cr[1])), Fa=frameAt(C.x,yA,C.z,yaw);
      for(const lx of [2.25,-2.25]){ const p=cAt(lx), g=hMesh(p[0],p[1])-yA, b=g-.12; put(mSkArch,CYL,Fa,[lx,(b+top)/2,0],[.36,top-b,.36]); put(mSkArch,SPH,Fa,[lx,top,0],[.37,.37,.37]); put(mWood,BX,Fa,[lx,g+.03,0],[1,.07,1]); SKG.C.push([p[0],p[1],.5,"arch"]); shad.push([p[0],p[1],.75]); }
      put(mSkArch,BX,Fa,[0,top+.4,0],[4.5,.8,.74]); for(const lx of [2.25,-2.25]) put(mSkArch,CYL,Fa,[lx,top+.4,0],[.4,.74,.4],[Math.PI/2,0,0]);
      const mt=new THREE.MeshStandardMaterial({map:skArchTex(),roughness:.55});
      for(const sd of [-1,1]){ const m=add(new THREE.PlaneGeometry(3.6,.62),mt); m.position.set(0,top+.4,sd*.375).applyMatrix4(Fa); m.rotation.y=yaw+(sd<0?Math.PI:0); }
      const fm=add(new THREE.PlaneGeometry(1.05,1.31),new THREE.MeshStandardMaterial({map:skFrogTex(),alphaTest:.5,side:THREE.DoubleSide,roughness:.7})); fm.position.set(0,top+.8+.66,0).applyMatrix4(Fa); fm.rotation.y=yaw+Math.PI; }
    batch.forEach((list,mat)=>add(merge(list),mat)); batch.clear();
    if(shad.length) skParts.push(drape(shad.map(([x,z,r])=>({ni:8,nj:8,at:(u,v)=>[x+(u-.5)*2*r,z+(v-.5)*2*r]})),shMatB)); }
  buildSunKid();
  // ===== ふもとの 建物：航空写真の 屋根の 場所・大きさ・向き・色から。かべ と 切妻屋根（冬なので 雪が のる）=====
  //  [x,y（地図）, 長さm, はばm, 向き（地図の上で 長い辺の 角度）, 屋根の色]
  const BLDS=[[730.62,390.0,29.2,26.8,0.436,"#766c68"],[707.0,405.25,24.3,19.5,0.524,"#78463c"],[708.25,400.0,32.1,14.6,0.524,"#d6d6d2"],[760.0,360.25,24.3,17.0,0.611,"#c8c8c3"],[759.18,385.57,24.2,16.8,2.231,"#bd857d"],[722.49,380.13,22.8,17.6,1.784,"#ca9585"],[694.0,355.0,30.2,12.7,-0.524,"#96b9aa"],[767.36,393.93,26.7,13.6,1.775,"#b48d7b"],[729.13,381.17,24.2,14.6,-3.002,"#bb988c"],[716.5,416.25,21.9,14.6,2.094,"#dcdcda"],[786.62,410.0,19.5,14.6,0.349,"#965a46"],[746.69,382.13,19.5,13.5,2.163,"#a8827b"],[778.75,403.75,20.4,12.2,-0.349,"#787a80"],[786.88,398.75,20.4,12.2,-0.349,"#6e7076"],[748.25,397.5,17.0,14.6,0.349,"#7d5546"],[775.0,400.0,19.5,12.2,1.745,"#78787d"],[755.11,391.2,19.7,10.9,2.317,"#759eb6"],[739.25,388.8,19.5,11.0,0.87,"#ba9489"],[736.88,416.88,17.0,12.2,0.0,"#e1e1e1"],[715.75,378.32,14.1,12.9,1.163,"#c88877"],[764.5,368.12,14.6,12.2,0.349,"#dededa"],[718.12,405.62,14.6,12.2,0.175,"#808082"],[767.0,401.88,14.6,12.2,1.745,"#505258"],[770.75,400.0,14.6,12.2,1.745,"#7d5546"],[736.25,377.5,12.7,12.7,0.262,"#6e7378"],[720.13,394.62,17.6,9.1,-2.802,"#a38177"],[772.5,390.25,21.9,7.3,2.793,"#e1e1e1"],
    [732.62,375.73,8.6,7,0.168,"#4a4d52"],[736.44,363.6,14.4,7.4,1.738,"#4a3a32"],
    [694.0,355.0,30.2,13.6,-0.51,"#96b9aa"],[704.15,330.88,26.8,15.0,0.575,"#c7d6cb"],[705.6,327.6,12,5.5,0.71,"#9a5a45"],[706.06,325.22,11.4,4.3,1.76,"#4f8fb5"],
    [626.85,234.55,8.6,8.6,-0.48,"#7a7f86"],[685.96,145.96,6.5,5,1.47,"#9a5040"],[602.81,127.07,14.2,10,1.571,"#e8e8e4"],[617.75,123.0,6.5,4,0.0,"#6a3b33"],[610.4,122.35,12,5.8,0.0,"#8a8a86"],
    [739.5,377.6,12,9,1.82,"#4a4f55"],[756.0,382.0,12,8,1.69,"#b0473c"]];
  // 27・28：ふもとの 2かいだて・こげ茶の 骨組みの 家（ストリートビューの 写真から。フライングフォックスは エディターで 足した 建物を その 形に）
  //  29〜37（2026年12月の 写真から）：ホワイトピラミッド荘・山荘と うらの 小屋 2つ・フライングフォックスの 南の 電波の 鉄塔・スカイバレイの みどりの 休けい所の 横の 小屋・
  //  白い テントの 倉庫・小さな 物置・灰色の 小屋
  //  38・39（2026年12月の 写真 2つめ）：受付の 東の 無料休憩所（灰色の 小屋）・ロッヂ…山荘の 前の 赤い 屋根の 小屋
  const TRI=(()=>{ const g=new THREE.BufferGeometry(), p=[]; for(const e of [-.5,.5]) p.push(e,0,-.5, e,0,.5, e,1,0);
    g.setAttribute("position",new THREE.Float32BufferAttribute(p,3)); g.setIndex([0,1,2, 3,5,4]); g.computeVertexNormals(); return g; })();
  // ===== 写真（ストリートビュー）に 合わせた 建物：建物の まん中が この 点の 近くに あれば、その 形で 作る（エディターで 少し 動かしても そのまま）=====
  //  chalet＝シルバーホルン（2かいだて＋A字の 屋根）、lodge＝フライングフォックス（丸太の かべ・みどりの 屋根・デッキ）、
  //  patrol＝パトロール（白い 平屋・赤い 十字）、office＝受付（白い かべに 赤茶の わくの 2かいだて・温度計）、tudor＝白い かべに こげ茶の 骨組みの 家、
  //  hchalet＝ホワイトピラミッド荘、sansou＝山荘、tower＝電波の 鉄塔、conchut＝コンクリートの 小屋、
  //  スカイバレイ：svcenter＝センターハウス（ピンク）、svrest＝レストハウス（水色・ガラス）、svgreen＝みどりの 休けい所、tent＝白い テントの 倉庫、hangar＝みどりの 車庫、
  //  svchalet＝山小屋ふう（こげ茶の 屋根に 黄色の ふち）、yellowlong＝黄色い 屋根の 平屋
  //  ふもとの 宿と 店（2026年12月の 写真 2つめ）：kyukei＝無料休憩所、redhut＝赤い 屋根の 小屋、snowland＝スノーランド、sansou3＝ロッヂ…山荘、
  //  seiwa＝清和荘、hachi＝ロッヂ鉢、royal＝ロイヤルハイツ、chisato＝ちさと山荘
  const BLD_STY=[{x:719.4,y:347.9,r:2.2,s:"chalet"},{x:630.98,y:229.8,r:3,s:"lodge"},{x:735.8,y:377.5,r:1.6,s:"office"},{x:732.62,y:375.73,r:1.3,s:"patrol"},{x:736.44,y:363.6,r:2,s:"tudor"},
    {x:694.0,y:355.0,r:2.5,s:"hchalet"},{x:704.15,y:330.88,r:2.5,s:"sansou"},{x:626.85,y:234.55,r:1.2,s:"tower"},
    {x:887.06,y:37.31,r:3,s:"svcenter"},{x:665.03,y:168.67,r:3,s:"svrest"},{x:680.92,y:148.17,r:2.5,s:"svgreen"},{x:685.96,y:145.96,r:1,s:"conchut"},
    {x:602.81,y:127.07,r:1.5,s:"tent"},{x:607.5,y:127.1,r:1.8,s:"hangar"},{x:613.21,y:124.65,r:1.8,s:"svchalet"},{x:623.45,y:124.75,r:3,s:"yellowlong"},
    {x:617.75,y:123.0,r:1,s:"conchut"},{x:610.4,y:122.35,r:1,s:"conchut"},
    {x:739.5,y:377.6,r:1.2,s:"kyukei"},{x:756.0,y:382.0,r:1.2,s:"redhut"},{x:746.69,y:382.13,r:2.5,s:"snowland"},{x:759.18,y:385.57,r:2.5,s:"sansou3"},
    {x:755.11,y:391.2,r:2.5,s:"seiwa"},{x:739.25,y:388.8,r:2.5,s:"hachi"},{x:722.49,y:380.13,r:2.5,s:"royal"},{x:729.13,y:381.17,r:2.5,s:"chisato"}];
  const bldStyle=(x,y)=>{ let s=null, bd=1e9; for(const q of BLD_STY){ const d=Math.hypot(x-q.x,y-q.y); if(d<q.r&&d<bd){ bd=d; s=q.s; } } return s; };
  // 形を 作る 道具（その 建物の むき・大きさで）。高さは 世界の 高さ（g＝足もとの いちばん 高い 地面）
  function bldKit(F,L,W,gl,g,list,lc,rch){ const cc=new Map(), C=h=>{ if(Array.isArray(h)) return h; if(!cc.has(h)) cc.set(h,lc(h)); return cc.get(h); }, _v=new THREE.Vector3();
    const add=(geo,p,s,r,col)=>{ const q=part(geo,p,s,r).applyMatrix4(F); q.userData={col:C(col)}; list.push(q); };
    const k={L,W,g,gl,base:gl-.6,X:u=>-L/2+u*L,Z:v=>-W/2+v*W, GLASS:0x26313d, SNOW:0xeef2f7, rc:(((rch>>16&255)*.6|0)<<16)|(((rch>>8&255)*.6|0)<<8)|((rch&255)*.6|0),
      gy:(x,z)=>{ _v.set(x,0,z).applyMatrix4(F); return hAt(_v.x,_v.z); },
      box:(x0,x1,y0,y1,z0,z1,col,r)=>add(BX,[(x0+x1)/2,(y0+y1)/2,(z0+z1)/2],[Math.abs(x1-x0),Math.abs(y1-y0),Math.abs(z1-z0)],r||null,col),
      // ななめの 棒（a から b へ。太さ t）
      bar:(a,b,t,col)=>{ const dx=b[0]-a[0], dy=b[1]-a[1], dz=b[2]-a[2], ln=Math.hypot(dx,dy,dz); if(ln<1e-4) return;
        add(BX,[(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2],[t,ln,t],[Math.atan2(dz,dy),0,-Math.asin(Math.max(-1,Math.min(1,dx/ln)))],col); },
      // まど：わく（少し 大きい）と ガラス。dir＝外の 向き（±1）
      winZ:(x,y,z,dir,w,h,fc,gc)=>{ add(BX,[x,y,z+dir*.03],[w+.24,h+.24,.06],null,fc); add(BX,[x,y,z+dir*.07],[w,h,.06],null,gc); },
      winX:(x,y,z,dir,w,h,fc,gc)=>{ add(BX,[x+dir*.03,y,z],[.06,h+.24,w+.24],null,fc); add(BX,[x+dir*.07,y,z],[.06,h,w],null,gc); },
      // 平らな 多角形（ローカルの 点 [x,y,z] の じゅん。とつの 形）：かたちの ちがう 妻（片流れ・腰折れの 屋根）など
      poly:(pts,col)=>{ const p=[]; for(let i=1;i<pts.length-1;i++) p.push(...pts[0],...pts[i],...pts[i+1]); const g=new THREE.BufferGeometry(); g.setAttribute("position",new THREE.Float32BufferAttribute(p,3)); g.computeVertexNormals(); add(g,[0,0,0],null,null,col); },
      // かたむいた 板：x0〜x1 の はばで (zA,yA) から (zB,yB) へ（屋根の 面・ひさし・階段）。slabX は z0〜z1 の はばで (xA,yA) から (xB,yB) へ
      slab:(x0,x1,zA,yA,zB,yB,t,col)=>{ const dz=zB-zA, dy=yB-yA; add(BX,[(x0+x1)/2,(yA+yB)/2,(zA+zB)/2],[Math.abs(x1-x0),t,Math.hypot(dz,dy)],[Math.atan2(-dy,dz),0,0],col); },
      // 字（線の あつまり）：G＝字ごとの [u0,v0,u1,v1] の ならび（0〜1）、(x,y,z)＝1字めの 左下、d＝読む 向き [dx,dz]、s＝字の 大きさ、a＝字の 間、t＝線の ふとさ
      glyph:(G,x,y,z,d,s,a,t,col)=>G.forEach((st,i)=>{ for(const [u0,v0,u1,v1] of st) k.bar([x+d[0]*(i*a+u0*s),y+v0*s,z+d[1]*(i*a+u0*s)],[x+d[0]*(i*a+u1*s),y+v1*s,z+d[1]*(i*a+u1*s)],t,col); }),
      slabX:(z0,z1,xA,yA,xB,yB,t,col)=>{ const dx=xB-xA, dy=yB-yA; add(BX,[(xA+xB)/2,(yA+yB)/2,(z0+z1)/2],[Math.hypot(dx,dy),t,Math.abs(z1-z0)],[0,0,Math.atan2(dy,dx)],col); },
      // 切妻屋根：むねが x の 向き（妻は ±x）。pt＝屋根の かたむき、ov＝のきの 出、sn＝雪（0〜1）
      roofX:(x0,x1,z0,z1,yE,pt,rc,gc,ov,sn)=>{ const b=(z1-z0)/2, cz=(z0+z1)/2, cx=(x0+x1)/2, rh=b*Math.tan(pt), sl=b/Math.cos(pt)+ov, len=x1-x0+2*ov;
        add(TRI,[cx,yE,cz],[x1-x0,rh,z1-z0],null,gc);
        for(const sd of [-1,1]){ const r=[sd*pt,0,0], y=yE+rh/2+.14-ov*Math.sin(pt)/2, z=cz+sd*(b/2+ov*Math.cos(pt)/2); add(BX,[cx,y,z],[len,.26,sl],r,rc);
          if(sn) add(BX,[cx,y+.2*Math.cos(pt),z+sd*.2*Math.sin(pt)],[len-.5,.12,sl*sn],r,k.SNOW); } },
      // 切妻屋根：むねが z の 向き（妻は ±z）
      roofZ:(x0,x1,z0,z1,yE,pt,rc,gc,ov,sn)=>{ const b=(x1-x0)/2, cx=(x0+x1)/2, cz=(z0+z1)/2, rh=b*Math.tan(pt), sl=b/Math.cos(pt)+ov, len=z1-z0+2*ov;
        add(TRI,[cx,yE,cz],[z1-z0,rh,x1-x0],[0,Math.PI/2,0],gc);
        for(const sd of [-1,1]){ const r=[0,0,-sd*pt], y=yE+rh/2+.14-ov*Math.sin(pt)/2, x=cx+sd*(b/2+ov*Math.cos(pt)/2); add(BX,[x,y,cz],[sl,.26,len],r,rc);
          if(sn) add(BX,[x+sd*.2*Math.sin(pt),y+.2*Math.cos(pt),cz],[sl*sn,.12,len-.5],r,k.SNOW); } } };
    return k; }
  const BSTY={
    // シルバーホルン：東に クリーム色の 2かいだて（むねは 南北・西に ベランダ）、西の 南がわに 地面まで とどく A字の 屋根（正面に 白い 看板と 赤い 入り口）、前に のぼり
    chalet(k){ const {X,Z,g,gl,base,box,winX,winZ,roofX,roofZ,gy}=k, cream=0xe8dcc3, roofC=0x4b3d36, wood=0x7a4a2c, woodD=0x4a2c1c, red=0xb3322a;
      const mx0=X(.36), mx1=X(1), H2=g+6.1;
      box(mx0,mx1,base,H2,Z(0),Z(1),cream); box(mx0-.06,mx1+.06,g+2.95,g+3.15,Z(0)-.06,Z(1)+.06,woodD);
      roofZ(mx0,mx1,Z(0),Z(1),H2,.5,roofC,cream,.7,.55);
      const nw=Math.max(2,Math.round(k.W/3.1)); for(const fy of [g+1.6,g+4.4]) for(let i=0;i<nw;i++){ const z=Z((i+.5)/nw); if(z<Z(.5)) winX(mx0,fy,z,-1,1.25,1.15,woodD,k.GLASS); winX(mx1,fy,z,1,1.25,1.15,woodD,k.GLASS); } // 西の 南がわは A字に かくれる
      winZ((mx0+mx1)/2,g+4.4,Z(0),-1,1.4,1.1,woodD,k.GLASS); winZ((mx0+mx1)/2,g+1.6,Z(0),-1,1.4,1.1,woodD,k.GLASS);
      box(mx0-1.3,mx0,g+3.0,g+3.18,Z(.04),Z(.46),wood); box(mx0-1.32,mx0-1.2,g+3.18,g+4.15,Z(.04),Z(.46),woodD); // ベランダ
      for(const zz of [Z(.04),Z(.46)]) box(mx0-1.32,mx0,g+3.95,g+4.15,zz-.06,zz+.06,woodD);
      const ax0=X(0), ax1=X(.55), az0=Z(.5), az1=Z(1), zc=(az0+az1)/2, ab=(az1-az0)/2, ye=g+.2, ah=7.4, apt=Math.atan2(ah,ab);
      roofX(ax0,ax1,az0,az1,ye,apt,0x5a3424,wood,.35,0);
      for(let i=-2;i<=2;i++) box(ax0-.04,ax0+.02,ye,ye+ah*(1-Math.abs(i)*.36)-.15,zc+i*ab*.36-.04,zc+i*ab*.36+.04,woodD); // 妻の たて板の すじ（三角の 中だけ）
      box(ax0-.1,ax0-.03,ye+ah*.55,ye+ah*.55+.85,zc-1.25,zc+1.25,0xf4f2ea); box(ax0-.13,ax0-.1,ye+ah*.55+.32,ye+ah*.55+.54,zc-.95,zc+.95,0x2a2a2e); // 看板
      box(ax0-.14,ax0-.03,g,g+2.4,zc-.85,zc+.85,red); box(ax0-.17,ax0-.12,g+.05,g+2.2,zc-.65,zc+.65,0x3a2418); // 入り口
      for(const s of [-1,1]) winX(ax0,ye+ah*.3,zc+s*1.35,-1,.75,.9,woodD,k.GLASS);
      [0xc8302a,0xe8b630,0x2e7d4f,0xc8302a].forEach((cl,i)=>{ const x=ax0-2.4, z=az0+.4+i*1.4, y0=gy(x,z); box(x-.04,x+.04,y0-.3,y0+3.6,z-.04,z+.04,0x8a8f96); box(x-.02,x+.02,y0+1.7,y0+3.5,z+.05,z+.6,cl); }); },
    // フライングフォックス：コンクリートの 台の 上に 丸太の 平屋（みどりの 屋根・白い わくの 大きな まど）、うしろに 台所、北の はしに デッキと 階段、照明の 柱、スキーの 台
    lodge(k){ const {X,Z,g,base,box,winX,winZ,roofX,gy}=k, logC=0x6a3a2a, logD=0x4a281c, grn=0x3f6e4c, conc=0x8e9196, deckC=0x8a6a48, white=0xf1f1ec;
      const bx0=X(0), bx1=X(.8), bz0=Z(0), bz1=Z(.7), fl=g+.9, eave=fl+3.1, zc=(bz0+bz1)/2, b=(bz1-bz0)/2, pt=.46, rh=b*Math.tan(pt);
      box(bx0,bx1,base,fl,bz0,bz1,conc); box(bx0,bx1,fl,eave,bz0,bz1,logC);
      for(let i=1;i<5;i++){ const y=fl+i*.62; box(bx0-.04,bx1+.04,y-.05,y+.05,bz0-.04,bz1+.04,logD); } // 丸太の すじ
      roofX(bx0,bx1,bz0,bz1,eave,pt,grn,logC,.9,.3);
      const nw=Math.max(3,Math.round((bx1-bx0)/3.3)); for(let i=0;i<nw;i++){ const x=bx0+(i+.5)/nw*(bx1-bx0); winZ(x,fl+1.75,bz0,-1,1.8,1.5,white,k.GLASS); box(x-.05,x+.05,fl+1.0,fl+2.5,bz0-.12,bz0-.09,white); }
      winZ(X(.73),fl+1.8,bz1,1,1.2,1.1,white,k.GLASS); // うしろ（台所の ない 所）
      winX(bx0,fl+1.8,zc,-1,1.6,1.2,white,k.GLASS);
      const kx0=X(.12), kx1=X(.66), kz1=Z(1); box(kx0,kx1,base,fl+2.6,bz1,kz1,logC); roofX(kx0,kx1,bz1,kz1,fl+2.6,.22,0x6b6f74,logC,.3,.6); // 台所
      box(bx1+.02,bx1+.1,eave+rh*.18,eave+rh*.18+.8,zc-1.9,zc+1.9,0x2a1f1a); box(bx1+.1,bx1+.14,eave+rh*.18+.3,eave+rh*.18+.5,zc-1.5,zc+1.5,0xe8e2d0); // 看板
      const dx0=bx1, dx1=X(1);
      box(dx0,dx1,fl-.25,fl,bz0,bz1,deckC); // デッキ
      for(const [px,pz] of [[dx1-.15,bz0+.15],[dx1-.15,bz1-.15],[dx1-.15,zc],[dx0+.3,bz1-.15]]) box(px-.1,px+.1,gy(px,pz)-.4,fl-.25,pz-.1,pz+.1,deckC);
      const rail=(x0,x1,z0,z1)=>{ box(x0,x1,fl+.95,fl+1.05,z0,z1,grn); box(x0,x1,fl+.48,fl+.54,z0,z1,grn); const n=Math.max(2,Math.round(Math.max(x1-x0,z1-z0)/1.1)); for(let i=0;i<=n;i++){ const t=i/n; box(x0+(x1-x0)*t-.05,x0+(x1-x0)*t+.05,fl,fl+1.05,z0+(z1-z0)*t-.05,z0+(z1-z0)*t+.05,grn); } };
      rail(dx1-.08,dx1,bz0,bz1); rail(dx0,dx1,bz1-.08,bz1); rail(dx0+1.5,dx1,bz0,bz0+.08); // てすり（−z の はしは 階段の ぶん あける）
      const sg=gy(dx0+.75,bz0-1.4), ns=Math.max(2,Math.round((fl-sg)/.3)), sh=(fl-sg)/ns;
      for(let i=0;i<ns;i++) box(dx0+.1,dx0+1.4,fl-(i+1)*sh-.15,fl-i*sh,bz0-(i+1)*.32,bz0-i*.32,deckC); // 階段
      const lx=dx1+.7, lz=bz0-.9, ly=gy(lx,lz); box(lx-.12,lx+.12,ly-.3,ly+9,lz-.12,lz+.12,0x8f949a); box(lx-.08,lx+.08,ly+8.55,ly+8.7,lz-.95,lz+.95,0x6b7078);
      for(const s of [-1,1]) box(lx-.28,lx+.06,ly+8.7,ly+9.2,lz+s*.62-.3,lz+s*.62+.3,0xdfe3e7); // 照明
      const rx=X(.32), rz=bz0-2.3, ry=gy(rx,rz); box(rx-1.6,rx+1.6,ry+.75,ry+.85,rz-.06,rz+.06,0x9aa0a6); for(const s of [-1,1]) box(rx+s*1.55-.05,rx+s*1.55+.05,ry-.2,ry+.85,rz-.06,rz+.06,0x9aa0a6);
      [0xc8302a,0x2a6bd1,0xe8b630,0x26272b,0xc8302a,0x2aa6a0].forEach((cl,i)=>{ const sx=rx-1.25+i*.5; box(sx-.05,sx+.05,ry-.1,ry+1.65,rz+.06,rz+.13,cl); }); }, // スキーを 立てた 台
    // パトロール：白い 平屋・グレーの 屋根（雪）・正面に アルミの まどと 入り口・白い 看板に 赤い 十字・青い 看板・トイレ
    patrol(k){ const {X,Z,g,base,box,winX,winZ,roofX,L}=k, wh=0xf1f0eb, alu=0xb9bec4, fl=g+.15, eave=g+3.0, f0=Z(0);
      box(X(0),X(1),base,eave,Z(0),Z(1),wh); roofX(X(0),X(1),Z(0),Z(1),eave,.22,0x5f6e68,wh,.55,.75);
      const nw=Math.max(3,Math.round(L/2.6)), dk=Math.floor(nw*.62); for(let i=0;i<nw;i++){ const x=X((i+.5)/nw);
        if(i===dk){ box(x-.75,x+.75,fl,fl+2.25,f0-.08,f0-.02,alu); box(x-.62,x+.62,fl+.08,fl+2.12,f0-.11,f0-.06,k.GLASS); } else winZ(x,fl+1.55,f0,-1,1.5,1.1,alu,k.GLASS); }
      const sy=eave-.55, sx=X(.5), q=Math.min(1,L/11.3); box(sx-1.7*q,sx+1.7*q,sy-.42,sy+.42,f0-.1,f0-.04,0xf7f7f4); // 白い 看板（小さな 小屋では 看板も 小さく）
      box(sx-1.45*q,sx-.75*q,sy-.12,sy+.12,f0-.14,f0-.1,0xd2232a); box(sx-1.22*q,sx-.98*q,sy-.35,sy+.35,f0-.14,f0-.1,0xd2232a); // 赤い 十字
      box(sx-.45*q,sx+1.45*q,sy-.11,sy+.11,f0-.14,f0-.1,0x1c2c5a); // PATROL の 字の かわり
      const bx=X(.8); box(bx-1.2*q,bx+1.2*q,sy-.36,sy+.36,f0-.1,f0-.04,0x173a7a); box(bx-1*q,bx+1*q,sy-.06,sy+.06,f0-.13,f0-.1,0xffffff); // 青い 看板
      const tx=X(.12); box(tx-.6,tx+.6,sy-.3,sy+.3,f0-.1,f0-.04,0xf7f7f4); box(tx-.42,tx+.42,sy-.07,sy+.07,f0-.13,f0-.1,0xd2232a); // トイレ
      for(let i=0;i<3;i++) winZ(X((i+.5)/3),fl+1.6,Z(1),1,1.2,.9,alu,k.GLASS);
      winX(X(0),fl+1.6,0,-1,1.1,.9,alu,k.GLASS); winX(X(1),fl+1.6,0,1,1.1,.9,alu,k.GLASS); },
    // 受付（ふもとの 2かいだて・2026年12月の 写真）：白い かべに 赤茶の 柱と はり、2かいは 大きな まどの ならび、ゆるい 灰色の 屋根。
    //  正面（北 Z0）の 東に 温度計の 看板、西に 時計の ついた 切妻の 入り口と 窓口、東の 1かいに ひさしと 入り口
    office(k){ const {X,Z,g,base,box,winX,winZ,roofX,roofZ,slab,L}=k, wh=0xf3f1ea, br=0x6e2f26, gr=0x45484d, H=g+5.9, y2=g+2.9, f0=Z(0), f1=Z(1), np=Math.max(3,Math.round(L/3)), px=X(.375);
      box(X(0),X(1),base,H,f0,f1,wh); roofX(X(0),X(1),f0,f1,H,.3,gr,wh,.7,.75);
      for(let i=0;i<=np;i++){ const x=X(i/np); for(const zz of [f0,f1]) box(x-.11,x+.11,base,H,zz-.1,zz+.1,br); } // 柱
      for(const yy of [g+.2,y2,H-.12]) box(X(0)-.07,X(1)+.07,yy-.11,yy+.11,f0-.07,f1+.07,br); // はり
      for(let i=0;i<np;i++){ const a=X(i/np), b=X((i+1)/np), x=(a+b)/2, w=b-a-.6; winZ(x,y2+1.5,f0,-1,w,1.25,0x3a3f45,k.GLASS); winZ(x,y2+1.5,f1,1,w,1.25,0x3a3f45,k.GLASS); winZ(x,g+1.55,f1,1,w*.7,1.0,0xb8bcc0,k.GLASS);
        if(Math.abs(x-px)>1.8&&x<X(.66)) winZ(x,g+1.6,f0,-1,w,1.05,0xd8dbde,k.GLASS); }
      for(const xx of [X(0),X(1)]) for(const yy of [g+1.55,y2+1.5]) for(const zz of [Z(.27),Z(.73)]) winX(xx,yy,zz,xx<0?-1:1,1.1,1.05,0x3a3f45,k.GLASS);
      const tx=X(1)-1.4; box(tx-.45,tx+.45,y2+.25,y2+2.6,f0-.2,f0-.12,0xf7f7f4); box(tx-.06,tx+.06,y2+.6,y2+2.25,f0-.23,f0-.19,0xd2232a); box(tx-.15,tx+.15,y2+.38,y2+.66,f0-.24,f0-.19,0xd2232a); // 温度計
      for(let i=0;i<6;i++) box(tx-.34,tx-.15,y2+.75+i*.27,y2+.78+i*.27,f0-.22,f0-.2,0x30343a); // めもり
      roofZ(px-1.7,px+1.7,f0-1.7,f0+.3,g+2.6,.55,gr,wh,.25,.5); for(const s of [-1,1]) box(px+s*1.58-.08,px+s*1.58+.08,g,g+2.6,f0-1.66,f0-1.5,br); // 切妻の 入り口
      winZ(px,g+1.35,f0,-1,2.5,.95,br,k.GLASS); box(px-1.3,px+1.3,g+.8,g+.88,f0-.4,f0,0xe8e4da); // 窓口と 台
      box(px-.24,px+.24,g+2.03,g+2.5,f0-.1,f0-.05,0x2c2c30); box(px-.19,px+.19,g+2.08,g+2.45,f0-.12,f0-.09,0xf6f6f2); // 時計
      const ex0=X(.66), ex1=X(1)+.2, dx=X(.84); slab(ex0,ex1,f0+.1,g+2.75,f0-1.5,g+2.35,.14,gr); slab(ex0+.2,ex1-.2,f0-.05,g+2.88,f0-1.3,g+2.52,.1,k.SNOW); // 東の ひさし
      box(dx-.75,dx+.75,g,g+2.2,f0-.09,f0-.03,0xe4e6e8); box(dx-.62,dx+.62,g+.08,g+2.08,f0-.12,f0-.07,k.GLASS); },
    // 白い かべに こげ茶の 骨組み（すみ・ゆか・のき・たての 柱・2かいの すじかい）の 2かいだて。屋根は 雪
    tudor(k){ const {X,Z,g,base,box,winX,winZ,roofX,L}=k, wh=0xf2eee4, tb=0x3a2a20, H=g+6.0, y2=g+3.0, nb=Math.max(3,Math.round(L/2.3));
      box(X(0),X(1),base,H,Z(0),Z(1),wh);
      for(const xx of [X(0),X(1)]) for(const zz of [Z(0),Z(1)]) box(xx-.16,xx+.16,base,H,zz-.16,zz+.16,tb);
      for(const yy of [g+.3,y2,H-.2]) box(X(0)-.06,X(1)+.06,yy-.12,yy+.12,Z(0)-.06,Z(1)+.06,tb);
      for(let i=1;i<nb;i++){ const x=X(i/nb); for(const zz of [Z(0),Z(1)]) box(x-.1,x+.1,g+.3,H,zz-.08,zz+.08,tb); }
      for(let i=0;i<nb;i+=2){ const x0=X(i/nb), x1=X((i+1)/nb), cx=(x0+x1)/2, w=x1-x0, hh=H-.2-y2, ln=Math.hypot(w,hh), an=Math.atan2(hh,w), cy=(y2+H-.2)/2;
        for(const zz of [Z(0),Z(1)]) box(cx-ln/2,cx+ln/2,cy-.07,cy+.07,zz-.07,zz+.07,tb,[0,0,(i/2%2?1:-1)*an]); } // すじかい
      roofX(X(0),X(1),Z(0),Z(1),H,.62,0x4a3a32,wh,.6,.9); const rh=k.W/2*Math.tan(.62); for(const [xx,s] of [[X(0),-1],[X(1),1]]){ box(xx+s*.02,xx+s*.1,H,H+rh*.85,-.09,.09,tb); box(xx+s*.02,xx+s*.1,H+rh*.3-.08,H+rh*.3+.08,-k.W*.3,k.W*.3,tb); } // 妻の 骨組み
      for(let i=0;i<nb;i++){ const x=X((i+.5)/nb); for(const zz of [[Z(0),-1],[Z(1),1]]){ winZ(x,g+1.6,zz[0],zz[1],1.0,1.1,0xf2f2ee,k.GLASS); if(i%2) winZ(x,g+4.5,zz[0],zz[1],1.0,1.1,0xf2f2ee,k.GLASS); } }
      for(const s of [-1,1]){ winX(s<0?X(0):X(1),g+4.5,0,s,1.2,1.1,0xf2f2ee,k.GLASS); winX(s<0?X(0):X(1),g+1.6,Z(.3),s,1.0,1.1,0xf2f2ee,k.GLASS); } },
    // ホワイトピラミッド荘（1号リフトの 西）：2かいだて。1かいは オレンジの 板張りに 大きな まど、2かいは 白い かべに こげ茶の 柱と ×の すじかい、
    //  間に 白い 看板。リフトがわ（東）の はしは 棟が 横むきの 2かいだて（看板の 面）、その 北に 白い 平屋。屋根は 雪
    hchalet(k){ const {X,Z,g,base,box,bar,winX,winZ,roofX,roofZ}=k, wood=0xc4834a, wh=0xf2efe6, tb=0x46301f, rC=0x8ea49a, cur=0xd9dde0, y1=g+2.9, H=g+5.8;
      const htZ=(x0,x1,zz,d,n)=>{ const z=zz+d*.07; box(x0,x1,y1-.06,y1+.14,zz,zz+d*.1,tb); box(x0,x1,H-.2,H,zz,zz+d*.1,tb);
          for(let i=0;i<=n;i++){ const x=x0+(x1-x0)*i/n; box(x-.1,x+.1,y1,H,zz,zz+d*.1,tb); }
          for(let i=0;i<n;i++){ const xa=x0+(x1-x0)*i/n, xb=x0+(x1-x0)*(i+1)/n; if(i%2){ bar([xa+.1,y1+.14,z],[xb-.1,H-.2,z],.13,tb); bar([xa+.1,H-.2,z],[xb-.1,y1+.14,z],.13,tb); } else winZ((xa+xb)/2,g+4.35,zz,d,Math.min(1.5,(xb-xa)*.62),1.15,0xf2f2ee,cur); } },
        htX=(z0,z1,xx,d,n)=>{ const x=xx+d*.07; box(xx,xx+d*.1,y1-.06,y1+.14,z0,z1,tb); box(xx,xx+d*.1,H-.2,H,z0,z1,tb);
          for(let i=0;i<=n;i++){ const z=z0+(z1-z0)*i/n; box(xx,xx+d*.1,y1,H,z-.1,z+.1,tb); }
          for(let i=0;i<n;i++){ const za=z0+(z1-z0)*i/n, zb=z0+(z1-z0)*(i+1)/n; if(i%2){ bar([x,y1+.14,za+.1],[x,H-.2,zb-.1],.13,tb); bar([x,H-.2,za+.1],[x,y1+.14,zb-.1],.13,tb); } else winX(xx,g+4.35,(za+zb)/2,d,Math.min(1.5,(zb-za)*.62),1.15,0xf2f2ee,cur); } };
      // 母屋（西へ のびる。棟は 長い 向き）
      const mx0=X(0), mx1=X(.72), mz0=Z(.1), mz1=Z(.9), nb=Math.max(3,Math.round((mx1-mx0)/2.7));
      box(mx0,mx1,base,y1,mz0,mz1,wood); box(mx0,mx1,y1,H,mz0,mz1,wh); roofX(mx0,mx1,mz0,mz1,H,.62,rC,wh,.8,.92);
      htZ(mx0,mx1,mz0,-1,nb); htZ(mx0,mx1,mz1,1,nb); htX(mz0,mz1,mx0,-1,4);
      for(let i=0;i<nb;i++){ const x=mx0+(i+.5)/nb*(mx1-mx0); winZ(x,g+1.45,mz0,-1,1.5,1.35,0x3a2a1e,k.GLASS); winZ(x,g+1.45,mz1,1,1.5,1.35,0x3a2a1e,k.GLASS); }
      { const b=(mz1-mz0)/2, rh=b*Math.tan(.62), zc=(mz0+mz1)/2; box(mx0-.1,mx0,H,H+rh*.85,zc-.09,zc+.09,tb); box(mx0-.1,mx0,H+rh*.35-.08,H+rh*.35+.08,zc-b*.6,zc+b*.6,tb);
        bar([mx0-.06,H+.05,zc-b*.9],[mx0-.06,H+rh*.35,zc-b*.3],.12,tb); bar([mx0-.06,H+.05,zc+b*.9],[mx0-.06,H+rh*.35,zc+b*.3],.12,tb); } // 西の 妻の 骨組み
      // 東の はし：棟が 横むきの 2かいだて。リフトがわの 面に 看板と 1かいの 大きな まど 4つ
      const cx0=X(.7), cx1=X(1), cz0=Z(.3), cz1=Z(1), cxc=(cx0+cx1)/2, crh=(cx1-cx0)/2*Math.tan(.62);
      box(cx0,cx1,base,y1,cz0,cz1,wood); box(cx0,cx1,y1,H,cz0,cz1,wh); roofZ(cx0,cx1,cz0,cz1,H,.62,rC,wh,.8,.92);
      htX(cz0,cz1,cx1,1,5); htZ(cx0,cx1,cz0,-1,3); htZ(cx0,cx1,cz1,1,3);
      for(const [zz,d] of [[cz0,-1],[cz1,1]]){ box(cxc-.09,cxc+.09,H,H+crh*.85,zz,zz+d*.1,tb); bar([cx0+.25,H+.05,zz+d*.06],[cxc,H+crh*.8,zz+d*.06],.12,tb); bar([cx1-.25,H+.05,zz+d*.06],[cxc,H+crh*.8,zz+d*.06],.12,tb); }
      box(cx1,cx1+.13,g+2.95,g+3.55,Z(.34),Z(.97),0xf5f5f1); for(let i=0;i<10;i++){ const z=Z(.38)+(Z(.93)-Z(.38))*i/9; box(cx1+.13,cx1+.16,g+3.08,g+3.42,z-.16,z+.16,0x2b2b30); } // 看板
      for(let i=0;i<4;i++){ const z=Z(.36)+(Z(.96)-Z(.36))*(i+.5)/4; winX(cx1,g+1.35,z,1,1.75,2.05,0x2e241c,k.GLASS); }
      // 北の 白い 平屋（平らな 屋根に 雪）
      const ax0=X(.8), ax1=X(1), az0=Z(0), az1=Z(.3), ay=g+3.0;
      box(ax0,ax1,base,ay,az0,az1,0xf0efea); box(ax0-.25,ax1+.25,ay,ay+.3,az0-.25,az1,0xc9cdd1); box(ax0-.1,ax1+.1,ay+.3,ay+.55,az0-.1,az1,k.SNOW);
      for(const z of [Z(.08),Z(.22)]) winX(ax1,g+1.6,z,1,1.1,.9,0x9aa0a6,k.GLASS); winZ((ax0+ax1)/2,g+1.6,az0,-1,1.3,.9,0x9aa0a6,k.GLASS); },
    // 山荘（1号リフトの 上の 林の 中）：白い 3かいだて（2・3かいの まどに 赤い 飾り）、正面（南）の 1かいに ガラスの サンルーム（赤い ふち）、
    //  かべに 赤い 字。西の はしは 赤い 屋根の 2かいだて、前に 看板
    sansou(k){ const {X,Z,g,base,box,bar,winX,winZ,roofX,gy}=k, wh=0xefe9dc, red=0xb53a2e, fr=0xf4f1ea, H=g+8.6;
      const mx0=X(.2), mx1=X(1), mz0=Z(0), mz1=Z(.82), ml=mx1-mx0, nw=Math.max(4,Math.round(ml/3.1));
      box(mx0,mx1,base,H,mz0,mz1,wh); roofX(mx0,mx1,mz0,mz1,H,.3,0x93ab9f,wh,.7,.85);
      for(const fy of [g+4.5,g+7.2]) for(let i=0;i<nw;i++){ const x=mx0+(i+.5)/nw*ml; winZ(x,fy,mz0,-1,1.2,1.1,fr,k.GLASS); if(fy>g+7&&nw>5&&(i===2||i===3)) continue;
        winZ(x,fy,mz1,1,1.35,1.15,fr,k.GLASS); bar([x-.98,fy+.7,mz1+.09],[x,fy+.95,mz1+.09],.14,red); bar([x,fy+.95,mz1+.09],[x+.98,fy+.7,mz1+.09],.14,red); } // 赤い まゆの 飾り
      for(let i=0;i<nw;i++) winZ(mx0+(i+.5)/nw*ml,g+1.7,mz0,-1,1.2,1.1,fr,k.GLASS);
      if(nw>5) for(let j=0;j<4;j++){ const x=mx0+(2.15+j*.57)/nw*ml, y=g+7.2, z=mz1+.06; box(x-.3,x+.3,y+.12,y+.24,z,z+.05,red); box(x-.06,x+.06,y-.42,y+.42,z,z+.05,red); bar([x-.28,y-.36,z+.02],[x-.04,y,z+.02],.1,red); bar([x+.04,y,z+.02],[x+.3,y-.36,z+.02],.1,red); } // 赤い 字
      for(const fy of [g+1.7,g+4.5,g+7.2]) for(const zz of [Z(.25),Z(.6)]) winX(mx1,fy,zz,1,1.2,1.1,fr,k.GLASS);
      // サンルーム（ガラス・白い わく・赤い ふち・屋根に 雪）
      const sx0=X(.27), sx1=X(.93), sz0=mz1, sz1=Z(1), sy=g+3.1, np=Math.max(6,Math.round((sx1-sx0)/1.5));
      box(sx0,sx1,base,sy,sz0,sz1-.12,0xe6e1d4); box(sx0+.1,sx1-.1,g+.55,sy-.3,sz1-.12,sz1-.04,k.GLASS); box(sx0,sx1,base,g+.55,sz1-.12,sz1,0xd8d2c4);
      for(let i=0;i<=np;i++){ const x=sx0+i/np*(sx1-sx0); box(x-.07,x+.07,g+.55,sy-.25,sz1-.04,sz1+.03,fr); } box(sx0,sx1,g+2.15,g+2.25,sz1-.04,sz1+.03,fr);
      for(const xx of [sx0,sx1]) box(xx-.04,xx+.04,g+.55,sy-.3,sz0,sz1-.05,k.GLASS);
      box(sx0-.15,sx1+.15,sy-.3,sy+.1,sz0,sz1+.18,red); box(sx0,sx1,sy+.1,sy+.35,sz0,sz1+.08,k.SNOW);
      // 西の 2かいだて（赤い 屋根）
      const wx0=X(0), wx1=X(.21), wz0=Z(.06), wz1=Z(.8), wH=g+5.6;
      box(wx0,wx1,base,wH,wz0,wz1,wh); roofX(wx0,wx1,wz0,wz1,wH,.42,0xa8452f,wh,.6,.6);
      for(const fy of [g+1.7,g+4.3]){ winZ((wx0+wx1)/2,fy,wz1,1,1.3,1.1,fr,k.GLASS); winZ((wx0+wx1)/2,fy,wz0,-1,1.3,1.1,fr,k.GLASS); winX(wx0,fy,(wz0+wz1)/2,-1,1.3,1.1,fr,k.GLASS); }
      { const px=X(.6), pz=Z(1)+2.2, py=gy(px,pz); for(const sd of [-.62,.62]) box(px+sd-.05,px+sd+.05,py-.3,py+2.9,pz-.05,pz+.05,0x8a2a22);
        box(px-.85,px+.85,py+1.9,py+2.9,pz-.04,pz+.04,0xf6f6f2); for(let j=0;j<4;j++) box(px-.56+j*.37-.1,px-.56+j*.37+.1,py+2.15,py+2.65,pz+.04,pz+.07,red); } }, // 看板
    // 電波の 鉄塔（フライングフォックスの 南・金あみの さくの 中）：4本足の 鉄骨（上へ 細く）、横の わくと ×の すじかい、上に 足場と アンテナ。さくの 角に 写真の 看板
    tower(k){ const {X,Z,g,gl,box,bar,gy}=k, st=0x4f555c, H=g+30, n=9, b0=2.3, b1=.75, hw=t=>b0+(b1-b0)*t;
      for(const [sx,sz] of [[-1,-1],[1,-1],[1,1],[-1,1]]) bar([sx*b0,gl-.4,sz*b0],[sx*b1,H,sz*b1],.24,st);
      for(let i=1;i<=n;i++){ const t=i/n, y=gl+(H-gl)*t, w=hw(t); box(-w,w,y-.06,y+.06,-w-.04,-w+.04,st); box(-w,w,y-.06,y+.06,w-.04,w+.04,st); box(-w-.04,-w+.04,y-.06,y+.06,-w,w,st); box(w-.04,w+.04,y-.06,y+.06,-w,w,st); }
      for(let i=0;i<n;i++){ const y0=gl+(H-gl)*i/n, y1=gl+(H-gl)*(i+1)/n, w0=hw(i/n), w1=hw((i+1)/n);
        for(const s of [-1,1]){ bar([-w0,y0,s*w0],[w1,y1,s*w1],.09,st); bar([w0,y0,s*w0],[-w1,y1,s*w1],.09,st); bar([s*w0,y0,-w0],[s*w1,y1,w1],.09,st); bar([s*w0,y0,w0],[s*w1,y1,-w1],.09,st); } }
      box(-b1-.5,b1+.5,H-.1,H+.06,-b1-.5,b1+.5,st); bar([0,H,0],[0,H+5.5,0],.16,st); bar([0,H+1.6,0],[1.3,H+1.6,0],.08,st); bar([0,H+3.2,0],[0,H+3.2,-1.3],.08,st); // 足場と アンテナ
      box(b1+.05,b1+.25,H-3.4,H-1.6,-.4,.4,0xdadee2); box(-.4,.4,H-6,H-4.3,-b1-.25,-b1-.05,0xdadee2); // 上の 機械
      const f=(x0,z0,x1,z1)=>{ const m=Math.max(2,Math.round(Math.hypot(x1-x0,z1-z0)/2.2));
        for(let i=0;i<=m;i++){ const x=x0+(x1-x0)*i/m, z=z0+(z1-z0)*i/m, y=gy(x,z); box(x-.05,x+.05,y-.2,y+2.1,z-.05,z+.05,0x878d94); }
        for(let i=0;i<m;i++){ const xa=x0+(x1-x0)*i/m, za=z0+(z1-z0)*i/m, xb=x0+(x1-x0)*(i+1)/m, zb=z0+(z1-z0)*(i+1)/m, ya=gy(xa,za), yb=gy(xb,zb);
          for(const h of [.15,1.05,2.0]) bar([xa,ya+h,za],[xb,yb+h,zb],.04,0x9aa0a6);
          for(let j=1;j<6;j++){ const u=j/6, x=xa+(xb-xa)*u, z=za+(zb-za)*u, y=ya+(yb-ya)*u; box(x-.012,x+.012,y+.15,y+2.0,z-.012,z+.012,0xa9afb5); } } };
      const e=X(1)-.3, w=X(0)+.3, nz=Z(0)+.3, sz=Z(1)-.3; f(w,nz,e,nz); f(e,nz,e,sz); f(e,sz,w,sz); f(w,sz,w,nz);
      const bx=X(.2), bz=Z(0)-.5, by=gy(bx,bz); box(bx-1.6,bx+1.6,by+.4,by+2.4,bz-.05,bz+.05,0xf2f0ea); box(bx-1.4,bx-.1,by+.6,by+2.2,bz-.08,bz-.05,0x5f86b5); box(bx+.1,bx+1.4,by+.6,by+2.2,bz-.08,bz-.05,0xc76b5a);
      for(const sd of [-1.5,1.5]) box(bx+sd-.06,bx+sd+.06,by-.2,by+.4,bz-.06,bz+.06,0x6b6f74); },
    // コンクリートの 小屋（灰色の かべ・ひくい 切妻の 屋根は その 建物の 色）
    conchut(k){ const {X,Z,g,base,box,winZ,roofX}=k, conc=0xa3a49e, H=g+2.6; box(X(0),X(1),base,H,Z(0),Z(1),conc); roofX(X(0),X(1),Z(0),Z(1),H,.2,k.rc,conc,.35,.6);
      box(X(.3)-.45,X(.3)+.45,g,g+1.9,Z(1),Z(1)+.06,0x5b4d44); winZ(X(.72),g+1.5,Z(1),1,.8,.6,0x6b6f72,k.GLASS); },
    // スカイバレイ センターハウス：ピンクの かべに 白い 雪の 結晶の 絵、こい灰色の 大きな 切妻屋根（妻が 正面・南西。白い のき板）、
    //  正面に 大きな まど・ガラスの 入り口（三角の 屋根）・左に デッキと 手すり。うしろ（北東）に 平らな 屋根の 機械室
    svcenter(k){ const {X,Z,g,base,box,bar,winX,winZ,roofZ,gy}=k, pink=0xe8b4ad, pinkD=0xd39a93, wf=0xf4f4f2, rC=0x464b53, H=g+5.4, pt=.27, ov=1.3;
      const x0=X(0), x1=X(1), z0=Z(.3), z1=Z(1), cx=(x0+x1)/2, b=(x1-x0)/2, rh=b*Math.tan(pt), sl=b/Math.cos(pt)+ov;
      box(x0,x1,base,H,z0,z1,pink); box(x0-.04,x1+.04,base,g+1.0,z0-.04,z1+.04,pinkD); roofZ(x0,x1,z0,z1,H,pt,rC,pink,ov,.45);
      for(const sd of [-1,1]) for(const zz of [z0-ov-.02,z1+ov+.02]){ const y=H+rh/2+.14-ov*Math.sin(pt)/2-.3, x=cx+sd*(b/2+ov*Math.cos(pt)/2); box(x-sl/2,x+sl/2,y-.2,y+.2,zz-.06,zz+.06,wf,[0,0,-sd*pt]); } // 白い のき板
      for(let i=0;i<5;i++){ const x=X(.08)+(X(.5)-X(.08))*(i+.5)/5; box(x-.95,x+.95,g+2.1,g+4.3,z1,z1+.08,0xe9e9e6); box(x-.85,x+.85,g+2.2,g+4.2,z1+.08,z1+.12,k.GLASS); } // 大きな まど
      for(let i=0;i<2;i++) winZ(X(.74)+(X(.94)-X(.74))*(i+.5)/2,g+3.3,z1,1,1.8,1.3,wf,k.GLASS);
      for(const zz of [Z(.45),Z(.7),Z(.9)]){ winX(x0,g+3.3,zz,-1,1.6,1.2,wf,k.GLASS); winX(x1,g+3.3,zz,1,1.6,1.2,wf,k.GLASS); }
      const ex0=X(.53), ex1=X(.7), ez1=z1+3.0, eH=g+4.2; // ガラスの 入り口
      box(ex0+.05,ex1-.05,g+1.0,eH,z1,ez1-.05,0x33414e); for(const xx of [ex0,ex1]) for(const zz of [z1+.1,ez1]) box(xx-.08,xx+.08,g+1.0,eH,zz-.08,zz+.08,wf);
      box(ex0,ex1,eH-.12,eH,ez1-.1,ez1,wf); roofZ(ex0,ex1,z1,ez1,eH,.75,0x7a4b40,0x56697a,.15,0); box((ex0+ex1)/2-.8,(ex0+ex1)/2+.8,g+1.0,g+3.2,ez1,ez1+.05,0x26313d);
      const flake=(fx,fy,r)=>{ const zz=z1+.06; for(let i=0;i<6;i++){ const a=i*Math.PI/3, ca=Math.cos(a), sa=Math.sin(a); bar([fx,fy,zz],[fx+ca*r,fy+sa*r,zz],.15,wf);
          const px=fx+ca*r*.58, py=fy+sa*r*.58; for(const t of [-1,1]) bar([px,py,zz],[px+Math.cos(a+t*.8)*r*.32,py+Math.sin(a+t*.8)*r*.32,zz],.11,wf); } };
      flake(X(.36),g+6.4,1.5); flake(X(.77),g+5.9,.85); // 雪の 結晶
      const dia=(x,y,sz,c)=>box(x-sz,x+sz,y-sz,y+sz,z1+.05,z1+.09,c,[0,0,Math.PI/4]); dia(X(.22),g+6.0,.25,0x58c2d4); dia(X(.6),g+6.7,.22,0xf0cf45); dia(X(.88),g+5.8,.2,0x58c2d4); dia(X(.3),g+1.6,.2,0xf0cf45);
      const dz1=z1+2.2, dy=g+1.9; box(X(0),X(.5),dy-.25,dy,z1,dz1,0x8f8a84); for(const xx of [X(0)+.1,X(.25),X(.5)-.1]){ const yb=gy(xx,dz1-.1); box(xx-.1,xx+.1,yb-.3,dy,dz1-.2,dz1,0x7d7873); } // デッキ
      box(X(0),X(.5),dy+.95,dy+1.05,dz1-.06,dz1,0x6f767d); for(let i=0;i<=14;i++){ const x=X(0)+(X(.5)-X(0))*i/14; box(x-.03,x+.03,dy,dy+1.0,dz1-.05,dz1-.01,0x6f767d); }
      const ax0=X(.22), ax1=X(.88), az0=Z(0), aH=g+4.4; box(ax0,ax1,base,aH,az0,z0,0xd9cfc8); // うしろの 機械室（平らな 屋根）
      box(ax0,X(.46),aH,aH+.2,az0,z0,0xaab4be); box(X(.46),X(.66),aH,aH+.35,az0,z0,0x7a4a38); box(X(.66),ax1,aH,aH+.2,az0,z0,0xaab4be);
      for(let i=0;i<4;i++) winZ(ax0+(i+.5)/4*(ax1-ax0),g+2.4,az0,-1,1.3,1.0,0x9aa0a6,k.GLASS); },
    // スカイバレイ レストハウス：水色の かべ・正面（南東）は 1かい ぜんぶ ガラス（白い わく）、下に 青い 帯、こい灰色の 大きな 切妻屋根（棟は 正面と 平行）、
    //  北の うしろに 2つめの 棟。入り口の 前に ピンクの のぼり
    svrest(k){ const {X,Z,g,base,box,winX,winZ,roofX,gy}=k, blue=0x9cc9e0, blueD=0x4f9bd0, wf=0xf2f4f5, rC=0x3d4248, H=g+4.3;
      const x0=X(0), x1=X(.86), z0=Z(.1), z1=Z(1), np=Math.max(8,Math.round((x1-x0)/1.7));
      box(x0,x1,base,H,z0,z1,blue); box(x0-.05,x1+.05,base,g+.55,z0-.05,z1+.05,blueD); roofX(x0,x1,z0,z1,H,.3,rC,blue,1.0,.5);
      box(x0+.4,x1-.4,g+.6,H-.35,z1,z1+.06,k.GLASS); for(let i=0;i<=np;i++){ const x=x0+.4+(x1-x0-.8)*i/np; box(x-.06,x+.06,g+.6,H-.35,z1+.06,z1+.12,wf); }
      box(x0+.4,x1-.4,g+.55,g+.68,z1+.04,z1+.12,wf); box(x0+.4,x1-.4,H-.42,H-.3,z1+.04,z1+.12,wf); box(x0+.4,x1-.4,g+2.6,g+2.68,z1+.06,z1+.11,wf);
      { const b=(z1-z0)/2, rh=b*Math.tan(.3), zc=(z0+z1)/2, sl=b/Math.cos(.3)+1.0; for(const sd of [-1,1]){ const y=H+rh/2+.14-Math.sin(.3)/2-.3, z=zc+sd*(b/2+Math.cos(.3)/2); box(x0-1.06,x0-.94,y-.2,y+.2,z-sl/2,z+sl/2,wf,[sd*.3,0,0]); } } // 白い のき板（西の 妻）
      winX(x0,g+2.2,Z(.4),-1,1.6,1.2,wf,k.GLASS); winX(x0,g+2.2,Z(.75),-1,1.6,1.2,wf,k.GLASS); box(x0-.08,x0-.02,g+.6,g+2.9,Z(.9)-.7,Z(.9)+.7,0x2e3b47);
      const wx0=X(.5), wx1=X(1), wz0=Z(0), wz1=Z(.5); box(wx0,wx1,base,g+4.0,wz0,wz1,blue); roofX(wx0,wx1,wz0,wz1,g+4.0,.34,rC,blue,.8,.5); // うしろの 棟
      for(let i=0;i<4;i++) winZ(wx0+(i+.5)/4*(wx1-wx0),g+2.2,wz0,-1,1.5,1.1,wf,k.GLASS); winX(wx1,g+2.2,Z(.2),1,1.5,1.1,wf,k.GLASS);
      [0xe0457a,0xd8344f,0xe0457a].forEach((c,i)=>{ const x=X(.04+i*.05), z=z1+3.2, y=gy(x,z); box(x-.04,x+.04,y-.3,y+4.2,z-.04,z+.04,0xd6d8dc); box(x+.05,x+.75,y+1.4,y+4.0,z-.02,z+.02,c); }); }, // のぼり
    // スカイバレイ みどりの 休けい所：灰色の コンクリートの 1かいの 上に うすい 黄みどりの 2かい（妻が 南。まどが 6つ）、こい みどりの 屋根、
    //  西がわは ガラスの まどが ならび、東の 南はしに 階段
    // みどりの 休けい所（むねは 南北）。北の 妻：まど 6つ・下は コンクリート。西：南より 6わりが サンルームの ガラス（南の 妻の 西半分へ まわりこむ）、北よりに 戸と 青い 看板。
    //  南の 妻：まん中より 東に みどりの ひさしの 入り口、東へ おりる 階段・黄色の 箱・室外機
    svgreen(k){ const {X,Z,g,base,box,bar,winX,winZ,roofZ,gy}=k, conc=0x9c9d96, lg=0xcfe3a2, gr=0x2f6a47, wf=0x5d6658, dk=0x3b3f42, H=g+4.4, y1=g+1.4;
      const x0=X(0), x1=X(1), z0=Z(0), z1=Z(1), pt=.2, b=(x1-x0)/2, cx=(x0+x1)/2;
      box(x0,x1,base,y1,z0,z1,conc); box(x0,x1,y1,H,z0,z1,lg); roofZ(x0,x1,z0,z1,H,pt,gr,lg,.7,.62);
      for(let i=0;i<9;i++){ const t=(i-4)/4.6, x=cx+t*(b+.55), y=H+(b-Math.abs(x-cx))*Math.tan(pt)-.12; box(x-.09,x+.09,y-.2,y,z0-.62,z0-.5,0x2b302c); } // 北の 妻：屋根の はしに 出た けたの 先
      for(const [xc,w] of [[.845,2.3],[.70,1.9],[.57,1.6],[.44,1.6],[.31,1.6],[.11,1.9]]) winZ(X(xc),y1+1.75,z0,-1,w,1.25,dk,k.GLASS); // 北の 妻：まど 6つ（東から）
      box(X(.77)-.3,X(.77)+.3,y1+1.3,y1+2.2,z0-.06,z0,0xf2f2ee); // 白い はり紙
      winZ(X(.695),base+(y1-base)*.55,z0,-1,1.6,.9,0x55585a,0x2c3034); box(X(.935)-.25,X(.935)+.25,y1-.95,y1-.55,z0-.05,z0,0x6b6f72); // コンクリートの まど・通気口
      // 西：サンルーム（ガラス 5まい）・戸・青い 看板
      const gy0=y1+.45, gy1=H-.2, gm=(gy0+gy1)/2, gh=gy1-gy0;
      for(let i=0;i<5;i++){ const za=Z(.4)+(Z(.995)-Z(.4))*i/5, zb=Z(.4)+(Z(.995)-Z(.4))*(i+1)/5; winX(x0,gm,(za+zb)/2,-1,zb-za-.3,gh,wf,k.GLASS); box(x0-.14,x0-.02,gy0+.5,gy0+.58,za+.1,zb-.1,wf); }
      box(x0-.08,x0,y1-.2,y1+2.0,Z(.315)-.45,Z(.315)+.45,0x6e6a5e); box(x0-.12,x0-.06,y1+1.0,y1+1.1,Z(.315)+.22,Z(.315)+.32,0x2b2b2b);
      box(x0-.08,x0,y1+1.9,y1+2.6,Z(.1)-.75,Z(.1)+.75,0x24508f); box(x0-.1,x0-.07,y1+2.2,y1+2.3,Z(.1)-.45,Z(.1)+.45,0xffffff); // 看板（白い やじるし）
      // 南の 妻：ガラス 4まい（西半分）・入り口・まど・階段・黄色の 箱・室外機
      for(let i=0;i<4;i++){ const xa=X(.005)+(X(.44)-X(.005))*i/4, xb=X(.005)+(X(.44)-X(.005))*(i+1)/4; winZ((xa+xb)/2,gm,z1,1,xb-xa-.3,gh,wf,k.GLASS); box(xa+.1,xb-.1,gy0+.5,gy0+.58,z1+.02,z1+.14,wf); }
      winZ(X(.82),y1+1.6,z1,1,1.0,1.1,dk,k.GLASS);
      const dx=X(.6); box(dx-.55,dx+.55,y1,y1+2.1,z1,z1+.06,0x3a4a5c); box(dx-.45,dx+.45,y1+.15,y1+1.95,z1+.06,z1+.1,0x26313d);
      box(X(.52),X(.71),y1+2.35,y1+2.5,z1,z1+1.4,gr); box(X(.52)+.1,X(.71)-.1,y1+2.5,y1+2.62,z1+.1,z1+1.3,k.SNOW); // みどりの ひさし
      { const za=z1+.1, zb=z1+1.35, xs=X(.68), xe=X(.88), y0=gy(xe+.6,(za+zb)/2), n=Math.max(3,Math.round((y1-y0)/.2));
        box(dx-.7,xs,y1-.15,y1,za,zb,0x6b6258); // おどり場
        for(let i=0;i<n;i++){ const y=y1-(y1-y0)*(i+1)/n, x=xs+(xe-xs)*i/n; box(x,x+(xe-xs)/n,y-.12,y,za,zb,0x6b6258); }
        bar([xs,y1+.95,zb],[xe,y0+.95,zb],.05,0x3f3a36); for(const x of [xs,xe]) bar([x,gy(x,zb)-.2,zb],[x,(x===xs?y1:y0)+.95,zb],.05,0x3f3a36);
        box(X(.62),X(.68),gy(X(.65),z1+.6)-.3,gy(X(.65),z1+.6)+.9,za+.1,zb-.15,0xe7b52c); } // 黄色の 箱
      box(X(.47)-.45,X(.47)+.45,gy(X(.47),z1+.4)-.1,gy(X(.47),z1+.4)+.7,z1+.05,z1+.4,0xd9dad4); // 室外機
      for(let i=0;i<3;i++) winX(x1,y1+1.75,Z(.15)+(Z(.6)-Z(.15))*(i+.5)/3,1,1.3,1.0,dk,k.GLASS); }, // 東（写真なし）
    // 白い テントの 倉庫：白い まく（たての ほね）・ひくい 切妻、南の 妻に 灰色の シャッター
    tent(k){ const {X,Z,g,base,box,roofX}=k, wh=0xf1f1ee, rib=0xd9dcdf, H=g+3.6, n=Math.max(4,Math.round(k.L/2));
      box(X(0),X(1),base,H,Z(0),Z(1),wh); roofX(X(0),X(1),Z(0),Z(1),H,.42,0xe9eaec,wh,.15,.8);
      for(let i=0;i<=n;i++){ const x=X(i/n); for(const [zz,d] of [[Z(0),-1],[Z(1),1]]) box(x-.06,x+.06,base,H,zz+d*.02,zz+d*.07,rib); }
      const x1=X(1), sw=k.W*.55; box(x1,x1+.1,g,g+3.3,-sw/2-.25,sw/2+.25,0x9a9fa5); box(x1+.1,x1+.16,g,g+3.0,-sw/2,sw/2,0x7d8288);
      for(let i=1;i<14;i++){ const y=g+3.0*i/14; box(x1+.16,x1+.18,y-.02,y+.02,-sw/2,sw/2,0x6c7177); } box(x1+.1,x1+.3,g+3.0,g+3.35,-sw/2-.3,sw/2+.3,0x8e939a); },
    // みどりの 大きな 車庫（とがった 屋根の テント）：南の 妻に 大きな 入り口（中は くらい）
    hangar(k){ const {X,Z,g,base,box,roofX}=k, gr=0x3f9468, grD=0x2f7550, H=g+3.4, pt=.88, n=Math.max(4,Math.round(k.L/3));
      box(X(0),X(1),base,H,Z(0),Z(1),gr); roofX(X(0),X(1),Z(0),Z(1),H,pt,grD,gr,.12,.25);
      for(let i=1;i<n;i++){ const x=X(i/n); for(const [zz,d] of [[Z(0),-1],[Z(1),1]]) box(x-.05,x+.05,base,H,zz+d*.02,zz+d*.06,grD); }
      const x1=X(1), ow=k.W*.78, rh=k.W/2*Math.tan(pt); box(x1-.02,x1+.06,g,g+4.6,-ow/2,ow/2,0x8e959c); box(x1+.06,x1+.1,g,g+4.45,-ow/2+.15,ow/2-.15,0x1d2126);
      box(x1+.02,x1+.08,H+rh*.45,H+rh*.45+1.1,-.55,.55,0x9fb7a8); },
    // スカイバレイの 山小屋ふう：けわしい 切妻（こげ茶の 屋根に 黄色の ふち）、妻（南）は こげ茶の 板に まど 3つと 白い 看板、
    //  1かいは 白い かべ、前に こげ茶の 手すりの デッキ。西に オレンジ茶の かた屋根の 平屋
    svchalet(k){ const {X,Z,g,base,box,bar,winX,winZ,roofX}=k, wh=0xf2f0e9, br=0x4e3424, brD=0x3a271b, yel=0xe2b53a, H=g+3.1, pt=.66, ov=1.0;
      const x0=X(0), x1=X(1), z0=Z(0), z1=Z(.64), b=(z1-z0)/2, zc=(z0+z1)/2, rh=b*Math.tan(pt), sl=b/Math.cos(pt)+ov;
      box(x0,x1,base,H,z0,z1,wh); roofX(x0,x1,z0,z1,H,pt,br,br,ov,.55);
      for(const sd of [-1,1]) for(const xx of [x0-ov-.02,x1+ov+.02]){ const y=H+rh/2+.14-ov*Math.sin(pt)/2-.3, z=zc+sd*(b/2+ov*Math.cos(pt)/2); box(xx-.06,xx+.06,y-.2,y+.2,z-sl/2,z+sl/2,yel,[sd*pt,0,0]); } // 黄色の のき板
      for(const [xx,d] of [[x1,1],[x0,-1]]){ for(let i=-4;i<=4;i++){ const z=zc+i*b*.22, hh=rh*(1-Math.abs(i)*.22)-.1; if(hh>.2) box(xx,xx+d*.05,H,H+hh,z-.03,z+.03,brD); } // 妻の たて板
        for(let i=-1;i<=1;i++) winX(xx,H+1.1,zc+i*1.7,d,1.2,1.1,0xf1f1ec,k.GLASS); }
      box(x1+.02,x1+.1,H+2.35,H+2.95,zc-1.35,zc+1.35,0xf6f6f2); box(x1+.1,x1+.13,H+2.5,H+2.8,zc-1.05,zc+1.05,0x2f5f9a); // 看板
      box(x1,x1+.08,g,g+2.3,zc-.7,zc+.7,0x5a3b28); for(const sd of [-1,1]) winX(x1,g+1.6,zc+sd*2.9,1,1.5,1.0,0x5a3b28,k.GLASS);
      for(let i=0;i<3;i++){ winZ(x0+(i+.5)/3*(x1-x0),g+1.6,z0,-1,1.2,1.0,0x5a3b28,k.GLASS); }
      const dx1=x1+2.4, dy=g+.5; box(x1,dx1,dy-.2,dy,z0+.3,z1-.2,0x6e4a33); // デッキと 手すり
      for(let i=0;i<=10;i++){ const z=z0+.3+(z1-.5-z0)*i/10; box(dx1-.08,dx1,dy,dy+1.0,z-.04,z+.04,brD); } box(dx1-.1,dx1,dy+.95,dy+1.05,z0+.3,z1-.2,brD);
      const wz0=z1, wz1=Z(1), wH=g+2.6, ln=wz1-wz0+.6, an=Math.atan2(.8,ln); box(x0+.5,x1-.5,base,wH,wz0,wz1,wh); // 西の 平屋
      box(x0+.3,x1-.3,wH+.27,wH+.53,wz0-.1,wz1+.5,0xa7603a,[an,0,0]); winZ((x0+x1)/2,g+1.5,wz1,1,1.4,1.0,0x5a3b28,k.GLASS); },
    // スカイバレイの 黄色い 屋根の 平屋：クリーム色の かべ、黄色の 切妻屋根、正面（南）に まどが ならび、入り口の ひさし（白い 柱）、屋根に えんとつ
    yellowlong(k){ const {X,Z,g,base,box,winX,winZ,roofX}=k, cr=0xf2ebc6, yel=0xe3b62e, wf=0xf6f6f2, H=g+3.4, z1=Z(1);
      box(X(0),X(1),base,H,Z(0),z1,cr); roofX(X(0),X(1),Z(0),z1,H,.42,yel,cr,.7,.45);
      for(let i=0;i<8;i++) winZ(X(.52)+(X(.97)-X(.52))*(i+.5)/8,g+1.9,z1,1,1.1,1.3,wf,k.GLASS);
      winZ(X(.12),g+1.9,z1,1,1.2,1.1,wf,k.GLASS); box(X(.22)-.5,X(.22)+.5,g+2.0,g+2.8,z1,z1+.05,0x3d6fb3); // 青い 看板
      const ex=X(.36); box(ex-.8,ex+.8,g,g+2.3,z1,z1+.06,0x6b7076); box(ex-1.5,ex+1.5,g+2.55,g+2.75,z1,z1+1.8,wf); for(const sd of [-1,1]) box(ex+sd*1.35-.08,ex+sd*1.35+.08,g,g+2.55,z1+1.6,z1+1.76,wf); // 入り口と ひさし
      for(let i=0;i<6;i++) winZ(X((i+.5)/6),g+1.9,Z(0),-1,1.1,1.1,wf,k.GLASS); winX(X(0),g+1.9,0,-1,1.1,1.0,wf,k.GLASS); winX(X(1),g+1.9,0,1,1.1,1.0,wf,k.GLASS);
      const rh=k.W/2*Math.tan(.42), cx=X(.4), cz=Z(.35); box(cx-.4,cx+.4,H+rh*.4,H+rh+1.0,cz-.4,cz+.4,0x8a8d90); box(cx-.5,cx+.5,H+rh+1.0,H+rh+1.15,cz-.5,cz+.5,0x5f6266); }, // えんとつ
    // 無料休憩所：うすい 灰色の なみ板の 小屋（こい 灰色の 切妻。むねは 南北 X）。北の 妻（−X）が 正面で 看板・まど・地図・青い 腰板と ベンチ、東（Z0）に 前の あいた 車庫の さしかけ
    kyukei(k){ const {X,Z,g,base,box,winX,roofX,slab}=k, gw=0xc9ccce, gd=0x4a4f55, x0=X(0), x1=X(1), zL=Z(0), zm=Z(.34), z1=Z(1), H=g+3.1, hL=g+2.55, f=x0;
      box(x0,x1,base,H,zm,z1,gw); roofX(x0,x1,zm,z1,H,.42,gd,gw,.45,.5);
      for(let i=1;i<10;i++){ const z=zm+(z1-zm)*i/10; box(f-.04,f-.01,g+.75,H,z-.03,z+.03,0xb2b6b9); } // なみ板の すじ
      box(x0,x1,base,hL,zL,zL+.16,gw); box(x0+.4,x1,base,hL-.1,zL+.16,zm,0x2a2c30); box(x0,x0+.4,g+2.1,hL,zL+.16,zm,0xf2f2ef); slab(x0-.3,x1+.3,zm+.1,H-.2,zL-.35,hL-.1,.16,gd); // 車庫
      box(f-.08,f-.02,g+2.2,g+2.95,Z(.37),Z(.62),0x7a6a4e); box(f-.08,f-.02,g+2.2,g+2.95,Z(.63),Z(.8),0xf4f4f0); // 上の 看板
      box(f-.08,f-.02,g+1.3,g+1.95,Z(.37),Z(.55),0xf6f6f2); box(f-.1,f-.07,g+1.47,g+1.75,Z(.39),Z(.53),0xc8302a); // 「無料休憩所」
      winX(f,g+1.6,Z(.66),-1,.8,.65,0xb4b8bb,k.GLASS);
      box(f-.08,f-.02,g+1.15,g+2.05,Z(.73),Z(.97),0xc8302a); box(f-.1,f-.07,g+1.22,g+1.98,Z(.74),Z(.94),0x5f86b8); box(f-.12,f-.09,g+1.35,g+1.85,Z(.77),Z(.9),0xe6e9ee); // 地図
      box(f-.05,f-.01,g,g+.75,Z(.36),Z(.98),0x3f78a8); box(f-.6,f-.02,g+.42,g+.5,Z(.38),Z(.96),0x8a6a48); for(const zz of [Z(.4),Z(.94)]) box(f-.55,f-.45,g,g+.42,zz-.05,zz+.05,0x3f78a8); }, // 青い 腰板と ベンチ
    // 赤い 屋根の 小屋：灰色の かべ（下は 明るい 灰色）、赤い 切妻（むねは 南北 X）。道の がわ（西 Z1）と 南の 妻に 木の とびら、みどりの 看板
    redhut(k){ const {X,Z,g,base,box,winZ,roofX}=k, gw=0x7d848b, wd=0x8a6a48, H=g+2.9, f1=Z(1), e=X(1);
      box(X(0),X(1),base,H,Z(0),f1,gw); box(X(0)-.02,X(1)+.02,base,g+.9,Z(0)-.02,f1+.02,0xa9aeb2); roofX(X(0),X(1),Z(0),f1,H,.52,0xb0473c,gw,.55,.25);
      box(X(.5),X(.8),g,g+2.4,f1+.02,f1+.08,wd); box(X(.65)-.03,X(.65)+.03,g,g+2.4,f1+.08,f1+.1,0x5a4632); // とびら
      box(X(.1),X(.45),g+2.0,g+2.45,f1+.02,f1+.08,0x3c8a4a); box(X(.13),X(.42),g+2.08,g+2.37,f1+.08,f1+.1,0xf2f2ee); winZ(X(.28),g+1.3,f1,1,1.2,.9,0xd8d8d4,k.GLASS); // 看板・まど
      box(e+.02,e+.08,g,g+2.5,Z(.2),Z(.8),wd); box(e+.08,e+.1,g,g+2.5,Z(.5)-.03,Z(.5)+.03,0x5a4632); }, // 南の 妻の とびら
    // スノーランド：道（南東 Z0）の がわは 1かいが 車庫の 3かいだて（2かいと 3かいの 間に 「スノーランド」の 字・ふかい のき・横に 赤い 鉄の 階段）。
    //  山（北西 Z1）の がわは 地面が 高く、2かいに 入り口（切妻・まるい まど・木の 階段）と 屋根の 小さな 屋根まど 2つ。むねは 道に 近く、むねに 赤い 屋根の 明かりとり
    snowland(k){ const {X,Z,base,box,bar,winZ,roofX,roofZ,slab,poly,gy,glyph}=k, wh=0xeef0ee, rc=0x7a3a32, wd=0x9a7350, x0=X(0), x1=X(1), z0=Z(0), z1=Z(1);
      const y1=Math.max(gy(x0,z0),gy(x1,z0),gy(X(.5),z0))+.05, F2=y1+3.6, F3=F2+2.7, e0=F3+2.8, e1=F3+.45, zr=z0+4.6, p=(e0-e1)/((z1-zr)-(zr-z0)), yr=e0+(zr-z0)*p;
      box(x0,x1,F2,e1,z0,z1,wh); box(x0,x1,e1-.01,e0,z0,z0+.3,wh); for(const x of [x0,x1]) poly([[x,e1,z0],[x,e1,z1],[x,yr,zr],[x,e0,z0]],wh); // 2・3かい と 妻
      const zc=Z(.46); box(x0,x1,base,F2,zc,z1,wh); box(x0,x1,base,y1,z0,zc,0x9c9b96); box(x0+.1,x1-.1,y1,F2-.4,zc-.06,zc-.01,0x55524c); for(const x of [x0,x1-.2]) box(x,x+.2,y1,F2,z0+.4,zc,wh); // 1かいの 車庫
      for(let i=0;i<=4;i++){ const x=X(.015+i*.2425); box(x-.22,x+.22,y1,F2,z0+.06,z0+.5,0x8f8d87); } box(x0-.05,x1+.05,F2-.55,F2+.05,z0-.05,z0+.45,0xa8a69e); // 柱と はり
      for(const [u,w] of [[.88,1.5],[.63,2.7],[.37,2.7],[.11,2.7]]){ winZ(X(u),F2+1.35,z0,-1,w,1.25,0x5d5d58,0x3b434c); winZ(X(u),F3+1.5,z0,-1,w,1.05,0x5d5d58,0x3b434c); }
      for(let i=0;i<6;i++){ const x=X(.55-i*.076); box(x-.52,x+.52,F2+2.2,F2+3.2,z0-.08,z0-.02,0xefe2d8); } // 「スノーランド」の 板と 字（外から 見て 左が +X）
      glyph([[[.15,.85,.8,.85],[.8,.85,.2,.1],[.48,.42,.85,.1]],[[.75,.9,.2,.1]],[[.1,.5,.9,.5]],[[.25,.9,.75,.9],[.15,.62,.85,.62],[.85,.62,.4,.08]],[[.15,.8,.35,.65],[.2,.15,.85,.75]],[[.35,.95,.35,.05],[.35,.6,.7,.42],[.68,.95,.75,.8],[.85,.95,.92,.8]]],X(.55)+.4,F2+2.32,z0-.12,[-1,0],.8,.076*k.L,.11,0x1f2a44);
      const ov=1.1; slab(x0-.6,x1+.6,zr,yr+.12,z0-ov,e0-ov*p+.12,.24,rc); slab(x0-.6,x1+.6,zr,yr+.12,z1+ov,e1-ov*p+.12,.24,rc); // 屋根
      slab(x0-.3,x1+.3,zr-.2,yr+.3,z0-ov*.6,e0-ov*.6*p+.3,.12,k.SNOW); slab(x0-.3,x1+.3,zr+.2,yr+.3,z1+ov*.5,e1-ov*.5*p+.3,.12,k.SNOW); box(x0-.6,x1+.6,yr+.05,yr+.42,zr-.25,zr+.25,rc);
      for(const [z,e,sd] of [[z0,e0,-1],[z1,e1,1]]){ const ye=e-ov*p; box(x0-.6,x1+.6,ye-.04,ye+.04,Math.min(z,z+sd*ov),Math.max(z,z+sd*ov),0xf4f4f0); box(x0-.6,x1+.6,ye-.06,ye+.36,z+sd*(ov+.06)-.04,z+sd*(ov+.06)+.04,0xf4f4f0); } // のきうらと 白い はなかくし
      for(const u of [.08,.2,.32,.68,.8,.92]) winZ(X(u),F2+1.5,z1,1,1.25,1.15,0x8a8a84,k.GLASS); // 山の がわの まど
      const px=X(.5), ze=z1+2.2, sg=gy(px,ze+1.5); box(px-2.5,px+2.5,Math.min(sg,F2)-.5,F2+2.9,z1,ze,wh); roofZ(px-2.5,px+2.5,z1-3.3,ze,F2+2.9,.62,rc,wh,.35,.6); // 入り口
      box(px-.36,px+.36,F2+3.3,F2+3.98,ze+.02,ze+.06,0xf6f6f2); box(px-.27,px+.27,F2+3.38,F2+3.9,ze+.06,ze+.09,0x5b8fb0); // まるい まど
      box(px-.95,px+.95,F2,F2+2.3,ze+.02,ze+.07,0x7a5236); for(const s of [-1,1]){ box(px+s*.45-.3,px+s*.45+.3,F2+.9,F2+2.1,ze+.07,ze+.1,k.GLASS); winZ(px+s*1.75,F2+1.5,ze,1,.7,1.2,0x7a5236,k.GLASS); }
      if(F2>sg+.15){ const ns=Math.max(1,Math.round((F2-sg)/.2)), sh=(F2-sg)/ns, zt=ze+1+ns*.3; box(px-1.4,px+1.4,F2-.3,F2,ze,ze+1,wd); // 木の 階段と てすり
        for(let i=0;i<ns;i++){ const z=ze+1+i*.3, y=F2-(i+1)*sh; box(px-1.3,px+1.3,y-.3,y,z,z+.3,wd); }
        for(const s of [-1,1]){ const x=px+s*1.38; bar([x,F2+.9,ze],[x,F2+.9,ze+1],.08,wd); bar([x,F2+.9,ze+1],[x,sg+.9,zt],.08,wd); for(const [y,z] of [[F2,ze+1],[sg,zt]]) box(x-.05,x+.05,y-.2,y+.95,z-.05,z+.05,wd); } }
      for(const u of [.25,.75]){ const x=X(u), zd=z1-3.4, yd=e1+(z1-zd)*p; box(x-.85,x+.85,yd-.6,yd+.95,zd-3.4,zd,wh); roofZ(x-.85,x+.85,zd-3.4,zd+.25,yd+.95,.75,rc,wh,.2,.7); box(x-.3,x+.3,yd+.05,yd+.7,zd+.01,zd+.05,0x5b8fb0); } // 屋根まど
      { const lx0=X(.39), lx1=X(.61), lz0=zr-1.3, lz1=zr+1.3, ly=yr+1.1; box(lx0,lx1,yr-.6,ly,lz0,lz1,wh); roofX(lx0,lx1,lz0,lz1,ly,.4,0x9a3a30,wh,.35,.4); // むねの 明かりとり
        for(let i=0;i<3;i++){ const x=lx0+(i+.5)*(lx1-lx0)/3; winZ(x,yr+.62,lz0,-1,.8,.45,0xd8d8d4,k.GLASS); winZ(x,yr+.62,lz1,1,.8,.45,0xd8d8d4,k.GLASS); } }
      { const sx0=x1+.2, sx1=x1+1.3, za=Z(.06), zb=Z(.42), zl=Z(.52), st=0xc8562e; slab(sx0,sx1,za,y1+.1,zb,F2,.14,st); box(sx0,sx1,F2-.15,F2,zb,zl,st); // 赤い 鉄の 階段
        for(const xx of [sx0,sx1]){ bar([xx,y1+1,za],[xx,F2+.95,zb],.06,st); box(xx-.04,xx+.04,y1,F2+.95,zl-.04,zl+.04,st); } box(sx1-.05,sx1+.05,y1,F2,zb-.05,zb+.05,st); } },
    // ロッヂ…山荘：白い 3かいだて（正面は 道の がわ 北西 Z1）。まん中に 赤い たての 帯と 看板、ゆるい 赤い 屋根と のきの ななめの つっかい、
    //  1かいに 茶色の 店（赤い ひさし）と ベージュの 入り口、東（−X）に 外の 鉄の 階段、西（+X）に 2かいだての 横の 建物。うらは 地面が ひくく 1かい 下まで 見える
    sansou3(k){ const {X,Z,base,box,bar,winX,winZ,roofX,slab,gy}=k, wh=0xf2f0ea, red=0xb83a30, x0=X(0), xm=X(.74), x1=X(1), z0=Z(0), z1=Z(1), wf=0xb8bcc0, dk=0x2a2a2e;
      const F1=Math.max(gy(X(.3),z1),gy(X(.6),z1))+.6, F2=F1+2.8, F3=F2+2.8, E=F3+2.8, xs0=x0+(xm-x0)*.36, xs1=x0+(xm-x0)*.6, xc=(xs0+xs1)/2;
      box(x0,xm,base,E,z0,z1,wh); box(x0-.02,xm+.02,F1-.8,F1-.1,z0+3,z1+.02,0x9a9890); roofX(x0,xm,z0,z1,E,.26,red,wh,1.1,.35);
      box(xs0,xs1,F1+2.6,E-.1,z1,z1+.02,0xc8695e); // 赤い たての 帯
      for(let i=0;i<8;i++){ const x=x0+(xm-x0)*(i+.5)/8; for(const yy of [F2+1.45,F3+1.45]){ winZ(x,yy,z1,1,1.4,1.15,wf,k.GLASS); winZ(x,yy,z0,-1,1.4,1.15,wf,k.GLASS); } winZ(x,F1+1.45,z0,-1,1.4,1.15,wf,k.GLASS); if(gy(x,z0)<F1-2.6) winZ(x,F1-1.4,z0,-1,1.4,1.0,wf,k.GLASS); }
      for(let i=0;i<3;i++) box(xs0-2.5+i*.72,xs0-2.5+i*.72+.52,E-.62,E-.14,z1+.02,z1+.06,dk); for(let i=0;i<2;i++) box(xs1+.5+i*1.05,xs1+.5+i*1.05+.75,E-.72,E-.12,z1+.02,z1+.06,dk); // 「ロッヂ」「山荘」
      box(xc-.45,xc+.45,E-1.05,E-.15,z1+.02,z1+.06,0xf4f0ea); box(xc-.3,xc+.3,E-.9,E-.3,z1+.06,z1+.08,0xc0392b); // まるい しるし
      for(let i=0;i<=6;i++){ const x=x0+.4+(xm-x0-.8)*i/6; bar([x,E-1.8,z1+.02],[x,E-.12,z1+.95],.12,0x6e2a24); bar([x,E-1.8,z0-.02],[x,E-.12,z0-.95],.12,0x6e2a24); } // のきの つっかい
      for(const x of [x0+(xm-x0)*.2,xc+.2,x0+(xm-x0)*.8]) box(x-.4,x+.4,F2+.05,F2+.65,z1+.02,z1+.32,0xe6e6e2); // エアコン
      const sx0=X(.3), sx1=X(.56); box(sx0,sx1,F1-.2,F1+2.6,z1,z1+.9,0x6a4a32); for(let i=0;i<4;i++) winZ(sx0+(i+.5)*(sx1-sx0)/4,F1+1.45,z1+.9,1,1.1,1.3,0x4a3424,k.GLASS); slab(sx0-.2,sx1+.2,z1+.85,F1+2.85,z1+1.9,F1+2.55,.12,red); // 店
      const vx0=X(.56), vx1=X(.64); box(vx0,vx1,F1-.2,F1+2.7,z1,z1+1.5,0xe4d6bc); box(vx0+.35,vx1-.35,F1,F1+2.1,z1+1.5,z1+1.55,k.GLASS); slab(vx0-.3,vx1+.6,z1,F1+3.05,z1+2.4,F1+2.7,.12,red); // 入り口
      { const sg=gy((vx0+vx1)/2,z1+2.6), ns=Math.max(1,Math.round((F1-sg)/.2)); for(let i=0;i<ns;i++){ const y=F1-(i+1)*(F1-sg)/ns; box(vx0+.2,vx1-.2,y-.3,y,z1+1.5+i*.3,z1+1.8+i*.3,0xa9aaa6); } }
      { const st=0x8a9096, sx=x0-2.3, a=Z(.5), b=Z(.8); for(const [xx,zz] of [[sx,a],[sx,b],[x0-.1,a],[x0-.1,b]]) box(xx-.08,xx+.08,F1-.5,E-.2,zz-.08,zz+.08,st); // 東の 外の 鉄の 階段
        for(const yy of [F2,F3]) box(sx,x0,yy-.12,yy,a,b,st); slab(sx+.15,x0-.15,a+.2,F1,b-.2,F2,.1,st); slab(sx+.15,x0-.15,b-.2,F2,a+.2,F3,.1,st);
        for(const yy of [F2,F3,E-.3]) box(sx-.03,sx+.03,yy+.85,yy+.95,a,b,st); }
      box(xm,x1,base,F3+.2,Z(.08),Z(.95),wh); box(xm-.05,x1+.05,F3+.2,F3+.55,Z(.08)-.05,Z(.95)+.05,0x8a8a86); // 西の 2かいだて
      for(const yy of [F1+1.45,F2+1.45]){ for(const u of [.3,.7]){ const x=xm+(x1-xm)*u; winZ(x,yy,Z(.95),1,1.4,1.1,wf,k.GLASS); winZ(x,yy,Z(.08),-1,1.4,1.1,wf,k.GLASS); } for(const v of [.3,.7]) winX(x1,yy,Z(v),1,1.4,1.1,wf,k.GLASS); } },
    // 清和荘：白い よこ板の 2かいだて、青い 屋根。正面（道の がわ 北西 Z1）の 両はしに 前へ 出た 切妻（2かい ぶんの 大きな こうしまど）、
    //  まん中は 2かいに アーチの まど、入り口の 上に 黄色い アーチの 看板。うらは 地面が ひくい
    seiwa(k){ const {X,Z,base,box,winX,winZ,roofX,roofZ,gy}=k, wh=0xf4f3ef, bl=0x2f62b8, ln=0xd6d9dc, x0=X(0), x1=X(1), z0=Z(0), zf=Z(.86), z1=Z(1), gs=X(.26), ge=X(.74);
      const F1=Math.max(gy(x0,z1),gy(X(.5),z1),gy(x1,z1))+.1, F2=F1+3.0, E=F2+2.8;
      box(x0,x1,base,E,z0,zf,wh); roofX(x0,x1,z0,zf,E,.55,bl,wh,.6,.2); box(x0-.03,x1+.03,base,F1-.05,z0-.03,z1+.03,0xa4a6a2); // 本体・土台
      for(const [a,b] of [[x0,gs],[ge,x1]]){ const c=(a+b)/2, ww=(b-a)*.62, y0=F1+.35, y1=E-.25; box(a,b,base,E,Z(.45),z1,wh); roofZ(a,b,Z(.45),z1,E,.82,bl,wh,.45,.2); // 前の 切妻
        for(let i=1;i<=12;i++) if(F1+i*.48<y0||F1+i*.48>y1) box(a,b,F1+i*.48,F1+i*.48+.04,z1,z1+.03,ln); else { box(a,c-ww/2-.15,F1+i*.48,F1+i*.48+.04,z1,z1+.03,ln); box(c+ww/2+.15,b,F1+i*.48,F1+i*.48+.04,z1,z1+.03,ln); } // よこ板の すじ
        box(c-ww/2-.14,c+ww/2+.14,y0,y1,z1,z1+.06,0xe6dfcc); for(let i=0;i<3;i++) for(let j=0;j<4;j++){ const pw=ww/3, ph=(y1-y0)/4; box(c-ww/2+i*pw+.09,c-ww/2+(i+1)*pw-.09,y0+j*ph+.09,y0+(j+1)*ph-.09,z1+.06,z1+.09,j===0&&i===1?0x3a2c26:0x4a4e55); } // こうしまど
        for(const yy of [F1+1.5,F2+1.5]) winX(a===x0?x0:x1,yy,Z(.72),a===x0?-1:1,1.2,1.1,0xe6dfcc,k.GLASS); }
      for(let i=0;i<5;i++){ const x=gs+(ge-gs)*(i+.5)/5; box(x-.42,x+.42,F2+.6,F2+1.75,zf,zf+.05,0xe6dfcc); box(x-.3,x+.3,F2+.72,F2+1.65,zf+.05,zf+.08,0x4a4e55); box(x-.24,x+.24,F2+1.75,F2+1.95,zf,zf+.05,0xe6dfcc); box(x-.13,x+.13,F2+1.95,F2+2.05,zf,zf+.05,0xe6dfcc); } // アーチの まど
      const xc=(gs+ge)/2; box(xc-1.3,xc+1.3,F1,F1+2.3,zf,zf+.05,0xc8ccd0); box(xc-1.15,xc+1.15,F1+.08,F1+2.2,zf+.05,zf+.08,k.GLASS); for(const s of [-1,1]) winZ(xc+s*2.6,F1+1.4,zf,1,1.5,1.3,0xe6dfcc,k.GLASS); // 入り口
      for(let i=-3;i<=3;i++){ const x=xc+i*.55, y=F1+2.55+.42*Math.cos(i/3.2*1.25); box(x-.3,x+.3,y-.16,y+.16,zf+.05,zf+.12,0xe8c23a); } // 黄色い アーチの 看板
      for(let i=0;i<6;i++){ const x=X((i+.5)/6); winZ(x,F2+1.5,z0,-1,1.3,1.1,0xd8d8d4,k.GLASS); winZ(x,F1+1.5,z0,-1,1.3,1.1,0xd8d8d4,k.GLASS); if(gy(x,z0)<F1-2.6) winZ(x,F1-1.4,z0,-1,1.3,1.0,0xd8d8d4,k.GLASS); } },
    // ロッヂ鉢：白い 1かい（大きな ガラス・れんがの 入り口）の 上に こげ茶の 大きな 屋根（下は 急・上は ゆるい。屋根まど 5つずつ）と ふかい のき。
    //  南（+X）の 妻に たての 看板、北（−X）に 1かいだての レンタルの 小屋。下は 石の 土台
    hachi(k){ const {X,Z,base,box,winX,winZ,slab,poly,gy}=k, wh=0xf1efe9, rf=0x4a3f39, fas=0x5a4030, x0=X(.22), x1=X(1), z0=Z(0), z1=Z(1), zc=Z(.5), wfr=0x2e2a28;
      const F1=Math.max(gy(X(.6),z0),gy(X(.6),zc))+.15, E=F1+3.0, bk=2.3, dy=5.2, yB=E+dy, yR=yB+1.1;
      box(x0,x1,base,E,z0,z1,wh); box(x0-.02,x1+.02,base,F1-.1,z0-.02,z1+.02,0x7d766a); // 1かい・石の 土台
      for(const [zs,sd] of [[z0,1],[z1,-1]]){ slab(x0-.5,x1+.5,zs,E,zs+sd*bk,yB,.26,rf); slab(x0-.5,x1+.5,zs+sd*bk,yB,zc,yR,.26,rf); slab(x0-.3,x1+.3,zs+sd*(bk+.3),yB+.25,zc,yR+.2,.1,k.SNOW); // 屋根
        box(x0-.5,x1+.5,E-.5,E,Math.min(zs,zs-sd*1.1),Math.max(zs,zs-sd*1.1),fas); // ふかい のき
        for(let i=0;i<5;i++){ const x=x0+(x1-x0)*(.12+i*.19), zd=zs+sd*1.0, yd=E+dy/bk; box(x-.95,x+.95,yd-.25,yd+1.35,Math.min(zd,zd+sd*1.3),Math.max(zd,zd+sd*1.3),rf); slab(x-1.05,x+1.05,zd-sd*.15,yd+1.38,zd+sd*1.3,yd+1.62,.1,rf); winZ(x,yd+.6,zd,-sd,1.4,.85,0xe8e6e0,k.GLASS); } } // 屋根まど
      for(const x of [x0,x1]) poly([[x,E,z0],[x,yB,z0+bk],[x,yR,zc],[x,yB,z1-bk],[x,E,z1]],rf); // 妻（屋根と 同じ 色）
      box(x1-.05,x1+.03,yB-2.7,yB-.5,Z(.36),Z(.64),wh); winX(x1+.03,yB-1.6,zc,1,1.6,1.0,0x5a4a40,k.GLASS); for(const v of [.3,.7]) winX(x1,F1+1.5,Z(v),1,1.5,1.1,wfr,k.GLASS);
      for(const u of [.68,.87]){ const x=X(u); box(x-1.6,x+1.6,F1+.3,F1+2.5,z0-.06,z0,wfr); box(x-1.5,x+1.5,F1+.4,F1+2.4,z0-.09,z0-.05,0xbfc8cf); box(x-.04,x+.04,F1+.4,F1+2.4,z0-.11,z0-.08,wfr); box(x-1.5,x+1.5,F1+1.62,F1+1.68,z0-.11,z0-.08,wfr); } // 大きな ガラス
      box(X(.5)-.45,X(.5)+.45,F1,F1+2.1,z0-.06,z0,0xd8d6d0); box(X(.3),X(.4),F1-.1,E-.5,z0-.25,z0,0x7a3e2c); box(X(.32),X(.38),F1,F1+2.3,z0-.3,z0-.24,k.GLASS); // とびら・れんがの 入り口
      for(const u of [.32,.5,.68,.86]) winZ(X(u),F1+1.5,z1,1,1.6,1.1,wfr,k.GLASS);
      { const sx=x1+.15, sz=Z(.16); box(sx,sx+.9,F1+3.2,F1+6.0,sz-.09,sz+.09,0xf6f5f0); box(sx,sx+.9,F1+3.2,F1+3.85,sz-.1,sz+.1,0xc8302a); for(let i=0;i<3;i++) box(sx+.25,sx+.65,F1+4.15+i*.6,F1+4.55+i*.6,sz-.11,sz+.11,0x26262a); box(sx-.15,sx,F1+3.4,F1+5.8,sz-.05,sz+.05,0x6a6e74); } // たての 看板
      { const a0=X(0), az0=z0-.8, az1=Z(.75), H=F1+2.9; box(a0,x0+.3,base,H,az0,az1,wh); box(a0-.1,x0+.3,H,H+.25,az0-.1,az1+.1,0x6a5a4e); // レンタルの 小屋
        box(a0+.6,x0-.6,F1+.1,F1+2.2,az0-.06,az0,0xdfe3e6); box(a0+.75,x0-.75,F1+.2,F1+2.1,az0-.09,az0-.05,k.GLASS); box(a0+.7,x0-.7,F1+2.3,F1+2.75,az0-.08,az0-.02,0xf6f6f2); box(a0+.9,x0-.9,F1+2.4,F1+2.62,az0-.1,az0-.07,0x2a4fa0);
        winX(a0,F1+1.5,(az0+az1)/2,-1,1.4,1.0,0xd8d8d4,k.GLASS); } },
    // ロイヤルハイツ：白い 3かいだて＋屋根うら（むねは 南北 X。下が 急で 上が ゆるい 屋根、赤茶の ふちと のきの つっかい）。白い 箱の ベランダ、
    //  北（−X）の 妻と 東（Z0）の かどに 赤い ながい ひさし（入り口）、東に 小さな 赤い ひさし、石の 花だん、南の はしに えんとつ。西は 地面が 高い
    royal(k){ const {X,Z,base,box,bar,winX,winZ,slab,slabX,poly,gy}=k, wh=0xf1eee6, rb=0x8a3428, rd=0xc0392b, x0=X(0), x1=X(1), z0=Z(0), z1=Z(1), zc=Z(.5), wf=0xd8d4cc;
      const F1=Math.max(gy(x0,z0),gy(X(.3),z0))+.1, FH=2.9, E=F1+3*FH, bk=1.3, yB=E+3.0, yR=yB+2.4, L1=Math.hypot(bk,yB-E);
      box(x0,x1,base,E,z0,z1,wh); box(x0-.02,x1+.02,base,F1-.05,z0-.02,z1+.02,0x8c8478);
      for(const [zs,sd] of [[z0,1],[z1,-1]]){ const ez=zs-sd*.6*bk/L1, ey=E-.6*(yB-E)/L1; slab(x0-.7,x1+.7,ez,ey,zs+sd*bk,yB,.24,0xa0503e); slab(x0-.7,x1+.7,zs+sd*bk,yB,zc,yR,.24,0xa0503e); slab(x0-.4,x1+.4,zs+sd*(bk+.3),yB+.24,zc,yR+.2,.1,k.SNOW); // 屋根
        box(x0-.7,x1+.7,ey-.3,ey+.05,ez-.2,ez+.2,rb); for(let i=0;i<=9;i++){ const x=x0+.6+(x1-x0-1.2)*i/9; bar([x,E-1.3,zs-sd*.02],[x,ey+.05,ez+sd*.05],.13,rb); } } // のきの ふちと つっかい
      for(const x of [x0,x1]){ const xo=x+(x<0?-.12:.12); poly([[x,E,z0],[x,yB,z0+bk],[x,yR,zc],[x,yB,z1-bk],[x,E,z1]],wh); // 妻と 赤茶の ふち
        bar([xo,E-.55,z0-.25],[xo,yB,z0+bk],.24,rb); bar([xo,yB,z0+bk],[xo,yR+.05,zc],.24,rb); bar([xo,yR+.05,zc],[xo,yB,z1-bk],.24,rb); bar([xo,yB,z1-bk],[xo,E-.55,z1+.25],.24,rb);
        for(const v of [.4,.6]) winX(x,yB-.6,Z(v),x<0?-1:1,.9,1.0,wf,k.GLASS); }
      const bc=0xdcd8cf, bu=0x8f8a80, balc=(x,z,sd,ax)=>{ for(const fl of [F1+FH,F1+2*FH]){ if(ax){ box(x-1.2,x+1.2,fl-.15,fl,Math.min(z,z-sd*1.0),Math.max(z,z-sd*1.0),bu); box(x-1.2,x+1.2,fl,fl+1.0,Math.min(z-sd*.85,z-sd*1.0),Math.max(z-sd*.85,z-sd*1.0),bc); for(const s of [-1,1]) box(x+s*1.12,x+s*1.2,fl,fl+1.0,Math.min(z,z-sd*1.0),Math.max(z,z-sd*1.0),bc); box(x-.75,x+.75,fl,fl+2.1,z-sd*.06,z-sd*.01,k.GLASS); }
          else { box(Math.min(x,x-sd*1.0),Math.max(x,x-sd*1.0),fl-.15,fl,z-1.2,z+1.2,bu); box(Math.min(x-sd*.85,x-sd*1.0),Math.max(x-sd*.85,x-sd*1.0),fl,fl+1.0,z-1.2,z+1.2,bc); for(const s of [-1,1]) box(Math.min(x,x-sd*1.0),Math.max(x,x-sd*1.0),fl,fl+1.0,z+s*1.12-.04,z+s*1.12+.04,bc); box(x-sd*.06,x-sd*.01,fl,fl+2.1,z-.75,z+.75,k.GLASS); } } }; // 白い 箱の ベランダ
      for(const u of [.32,.62]){ balc(X(u),z0,1,1); balc(X(u),z1,-1,1); } for(const v of [.3,.72]) balc(x0,Z(v),1,0); balc(x1,Z(.5),-1,0);
      for(let f=0;f<3;f++){ const yy=F1+f*FH+1.5; for(const u of [.1,.2,.45,.77,.9]){ winZ(X(u),yy,z0,-1,1.2,1.15,wf,k.GLASS); winZ(X(u),yy,z1,1,1.2,1.15,wf,k.GLASS); } if(f) for(const v of [.12,.51,.9]) winX(x0,yy,Z(v),-1,1.0,1.1,wf,k.GLASS); for(const v of [.2,.8]) winX(x1,yy,Z(v),1,1.0,1.1,wf,k.GLASS); }
      const cy=F1+2.75; slabX(z0-1.6,Z(.62),x0+.1,cy+.25,x0-1.75,cy-.1,.14,rd); slab(x0-1.6,X(.3),z0+.1,cy+.25,z0-1.75,cy-.1,.14,rd); // 赤い ながい ひさし（北と 東の かど）
      for(const zz of [Z(.15),Z(.4),Z(.6)]) bar([x0-.02,cy-.95,zz],[x0-1.5,cy-.05,zz],.1,rb); for(const xx of [X(.1),X(.27)]) bar([xx,cy-.95,z0-.02],[xx,cy-.05,z0-1.5],.1,rb);
      box(x0-.08,x0-.02,F1,F1+2.3,Z(.06),Z(.2),0x3a2c26); box(x0-.1,x0-.07,F1+.08,F1+2.2,Z(.07),Z(.19),k.GLASS); winX(x0,F1+1.4,Z(.36),-1,2.2,1.6,0x6a5040,k.GLASS); winX(x0,F1+1.4,Z(.6),-1,1.6,1.6,0x6a5040,k.GLASS); // 入り口・1かいの まど
      box(x0-.7,x0,F1-.3,F1+.55,Z(.26),Z(.7),0x8a7a66); // 石の 花だん
      { const ax=X(.8); slab(ax-1.0,ax+1.0,z0+.1,F1+2.7,z0-1.1,F1+2.3,.14,rd); box(ax-.6,ax+.6,F1,F1+2.2,z0-.07,z0-.01,0x6a5040); box(ax-1.3,ax+1.3,F1,F1+.7,z0-.12,z0,0x8a7a66); } // 東の 小さな ひさし
      box(X(.93)-.35,X(.93)+.35,yB-1,yR+1.4,Z(.36)-.35,Z(.36)+.35,0x8a4a3a); }, // えんとつ
    // ちさと山荘：白い 2かいだて＋屋根うら（ゆるい 切妻・むねは 東西 X）。東（−X）の 妻に 大きな 看板と 屋根うらの まど、北（Z1）の 東の はしに れんがの かべ、
    //  北に 入り口の 茶色の ひさし。東の 南に 2かいだての 横の 建物（ゆるい 切妻・1かいは 赤い 柱の ポーチ）
    chisato(k){ const {X,Z,base,box,winX,winZ,roofX,slab,gy,glyph}=k, wh=0xf2f0ea, rf=0x7a3a30, wf=0xe8e6e0, x0=X(.12), x1=X(1), z0=Z(0), z1=Z(1);
      const F1=Math.max(gy(X(0),z0),gy(X(0),z1))+.1, F2=F1+2.8, E=F2+2.9;
      box(x0,x1,base,E,z0,z1,wh); box(x0-.02,x1+.02,base,F1-.05,z0-.02,z1+.02,0x9a9890); roofX(x0,x1,z0,z1,E,.33,rf,wh,.9,.3);
      box(x0-.1,x0-.03,F2+.22,F2+2.08,Z(.34),Z(.8),0x8a9096); box(x0-.14,x0-.1,F2+.34,F2+1.96,Z(.36),Z(.78),0xf8f6f0); // 看板「ちさと山荘」（銀の わくに 白い 板）
      glyph([[[.15,.75,.8,.75],[.45,.95,.3,.4],[.3,.4,.7,.5],[.7,.5,.75,.25],[.75,.25,.35,.05]],[[.15,.72,.85,.78],[.45,.95,.72,.38],[.3,.25,.7,.05]],[[.35,.95,.45,.55],[.75,.75,.3,.35],[.3,.35,.4,.1],[.4,.1,.85,.1]],[[.5,.95,.5,.1],[.15,.7,.15,.1],[.85,.7,.85,.1],[.15,.1,.85,.1]],[[.1,.85,.9,.85],[.3,.95,.3,.72],[.7,.95,.7,.72],[.2,.6,.1,.35],[.25,.25,.1,.1],[.55,.6,.55,.1],[.35,.4,.8,.4],[.3,.1,.85,.1]]],x0-.2,F2+.5,Z(.38)+.1,[0,1],1.05,1.15,.13,0x7a2222);
      for(const v of [.42,.58]) winX(x0,E+.8,Z(v),-1,.5,.7,wf,k.GLASS); winX(x0,F2+1.3,Z(.2),-1,1.2,1.1,wf,k.GLASS); // 屋根うら・2かいの まど
      box(x0-.08,x0-.02,F1,F1+2.2,Z(.47),Z(.57),0xd8d6d0); box(x0-.1,x0-.07,F1+.08,F1+2.1,Z(.48),Z(.56),k.GLASS); winX(x0,F1+1.4,Z(.68),-1,1.0,1.0,wf,k.GLASS); box(x0-.18,x0-.02,F1+1.2,F1+1.9,Z(.86),Z(.92),0xc8302a); // とびら・赤い 箱
      const bx0=x0+.2, bx1=x0+2.4, bc=(bx0+bx1)/2; box(bx0,bx1,base,E-.1,z1-.05,z1+.35,0x8a5a44); for(const yy of [F1+1.4,F2+1.5]){ box(bc-.6,bc+.6,yy-.55,yy+.55,z1+.35,z1+.6,wh); box(bc-.42,bc+.42,yy-.4,yy+.4,z1+.6,z1+.63,k.GLASS); } // れんがの かべ
      for(let i=0;i<6;i++){ const x=X(.3+i*.13); for(const zz of [z1,z0]) winZ(x,F2+1.5,zz,zz>0?1:-1,1.2,1.1,wf,k.GLASS); if(i>1) winZ(x,F1+1.4,z1,1,1.2,1.1,wf,k.GLASS); winZ(x,F1+1.4,z0,-1,1.2,1.1,wf,k.GLASS); }
      const cx0=X(.27), cx1=X(.45); slab(cx0,cx1,z1-.1,F1+2.75,z1+2.1,F1+2.45,.16,0x7a2e28); box(cx0,cx1,F1+2.32,F1+2.48,z1+2.0,z1+2.15,wh); for(const x of [cx0+.15,cx1-.15]) box(x-.08,x+.08,F1,F1+2.4,z1+1.9,z1+2.06,0xe0ded8); // 入り口の ひさし
      box(X(.31),X(.41),F1,F1+2.3,z1+.01,z1+.06,0xd8d6d0); box(X(.315),X(.405),F1+.1,F1+2.2,z1+.06,z1+.09,k.GLASS);
      for(const x of [x1]) for(const yy of [F1+1.4,F2+1.5]) for(const v of [.3,.7]) winX(x,yy,Z(v),1,1.2,1.1,wf,k.GLASS);
      { const a0=X(0), a1=x0+.2, az1=Z(.42), H=F2+2.5, pc=a0+1.6; box(pc,a1,base,H,z0,az1,wh); box(a0,pc,F2-.1,H,z0,az1,wh); box(a0,pc,F2-.35,F2-.1,z0,az1,0xe0ddd5); roofX(a0,a1,z0,az1,H,.3,rf,wh,.5,.3); // 横の 建物
        for(const z of [z0+.2,az1-.2]) box(a0+.08,a0+.28,F1,F2-.35,z-.1,z+.1,0xa83a30); winX(a0,F2+1.2,(z0+az1)/2,-1,1.8,1.0,wf,k.GLASS); winX(pc,F1+1.4,(z0+az1)/2,-1,1.6,1.2,wf,k.GLASS); box(pc-.06,pc,F1,F1+2.1,Z(.08),Z(.16),0xd8d6d0); } },
  };
  // 編集できる 建物と ジャンプ台：いま 出している 一覧（🛠 エディターで 変えている 間は その 下書き）
  let bldEdit=null, jmpEdit=null, bldCur=[], bldVer=0, frBld=[], bldMesh=null, afReady=false, objTT=0; const bldMat=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
  function bldList(){ const E=bldEdit||PAGE.ENV3D.blds||{d:[],a:[]}, del=new Set(E.d||[]), out=[]; BLDS.forEach((b,i)=>{ if(!del.has(i)) out.push([b[0],b[1],b[2],b[3],b[4],b[5],i]); }); (E.a||[]).forEach((b,i)=>out.push([b[0],b[1],b[2],b[3],b[4],b[5],"a"+i])); return out; }
  function bldBuild(){ const list=[], lc=h=>new THREE.Color().setHex(h,THREE.SRGBColorSpace).toArray(), WALLS=[0xe6dfd0,0xf0eee8,0x8a6448,0xc9ccd0,0xe2d3b4,0xa5835f].map(lc), DARK=lc(0x1d2733), FRAME=lc(0x5b4636), SNOW=lc(0xeef2f7), PITCH=.42;
    const add=(geo,p,sc,r,col,F)=>{ const g=part(geo,p,sc,r).applyMatrix4(F); g.userData={col}; list.push(g); }; // clone は userData を 共有するので 新しく
    bldCur=bldList(); bldCur.forEach(([x,y,L,W,a,rc])=>{ const c=P3(x,y,0), F=frameAt(c.x,0,c.z,-a), ca=Math.cos(-a), sa=Math.sin(-a), hs=((x*7.13+y*3.31)%1+1)%1;
      let gmin=1e9, gmax=-1e9; for(const [u,v] of [[1,1],[1,-1],[-1,1],[-1,-1]]){ const lx=u*L/2, lz=v*W/2, wx=c.x+lx*ca+lz*sa, wz=c.z-lx*sa+lz*ca, h=hAt(wx,wz); gmin=Math.min(gmin,h); gmax=Math.max(gmax,h); }
      const st=bldStyle(x,y); if(st){ BSTY[st](bldKit(F,L,W,gmin,gmax,list,lc,parseInt(rc.slice(1),16)||0x8a5a48)); return; } // 写真に 合わせた 建物
      const area=L*W, H=area>300?7.4:(area>110?5.8:3.4), base=gmin-.6, eave=gmax+H, wc=WALLS[Math.floor(hs*WALLS.length)], rh=W/2*Math.tan(PITCH);
      add(BX,[0,(base+eave)/2,0],[L,eave-base,W],null,wc,F);
      const nw=Math.max(1,Math.floor(L/3.2)); for(let k=0;k<(H>5?2:1);k++) for(const sd of [-1,1]) for(let w=0;w<nw;w++){ const wx=(w+.5)/nw*L-L/2; add(BX,[wx,gmax+1.6+k*2.7,sd*(W/2+.04)],[1.5,1.25,.07],null,DARK,F); } // まど
      for(const ex of [-1,1]) add(BX,[ex*(L/2+.03),(base+eave)/2,0],[.08,eave-base,.35],null,FRAME,F); // すみの 柱
      add(TRI,[0,eave,0],[L,rh,W],null,wc,F); // 妻（三角）
      const sl=W/2/Math.cos(PITCH)+.7, roof=lc(parseInt(rc.slice(1),16)).map(v=>v*.55); // 写真の屋根は 明るく 写るので 少し 暗く
      const snowy=((x*3.7+y*1.3)%1+1)%1<.55; for(const sd of [-1,1]){ const r=[sd*PITCH,0,0], ry=eave+rh/2+.15, z=sd*W/4;
        add(BX,[0,ry,z],[L+1.2,.3,sl],r,roof,F); if(snowy) add(BX,[0,ry+.22,z*.75],[L-1.6,.14,sl*.5],r,SNOW,F); } }); // 屋根（雪が 少し 残る 屋根も）
    if(bldMesh){ scene.remove(bldMesh); bldMesh.geometry.dispose(); bldMesh=null; }
    if(list.length){ bldMesh=new THREE.Mesh(merge(list,true),bldMat); bldMesh.frustumCulled=false; scene.add(bldMesh); bldMesh.visible=show3d(); if(/[?&]dbg3d/.test(location.search)) window.__bld=bldMesh; }
    frBld=bldCur.map(([x,y,L,W,a])=>{ const c=P3(x,y,0); return [c.x,c.z,Math.cos(-a),Math.sin(-a),L/2+.45,W/2+.45]; }); objTreesLater(); bldVer++; needDraw=true; } // ぶつかる 所も
  bldBuild();
  // ===== ジャンプ台（キッカー）：雪を 盛った 台。h＝すべる 向き（台の はじまり → ふち）、大きさ 0 小・1 中・2 大。ふちに 青い 線と、両わきに 赤い 目じるし =====
  //  パーク（v722）：同じ 道具で ジブ（ボックス・レール 4種）と ハーフパイプも 置ける。データ [x, y（地図。入口）, 進む 向き, 大きさ, 種類]
  //   種類 0 ジャンプ台・1 ボックス・2 フラットレール・3 ダウンレール・4 キンクレール・5 レインボーレール・6 ハーフパイプ
  const JSZ=[{L:4,H:.7,W:3},{L:6,H:1.3,W:4},{L:8,H:2,W:5}], jumpG=new THREE.Group(); scene.add(jumpG); let jmpCur=[], wedCur=[], jibCur=[], pipeCur=[], pkCur=[], pkFoot=[];
  const jSnow=new THREE.MeshLambertMaterial({color:0xf3f6fa,emissive:0x6a7588,side:THREE.DoubleSide}), jLip=new THREE.MeshStandardMaterial({color:0x2f6bff,roughness:.55}), jPole=new THREE.MeshStandardMaterial({color:0xe5484d,roughness:.6});
  const pSnow=new THREE.MeshLambertMaterial({color:0xe6ecf4,emissive:0x323c4e,side:THREE.DoubleSide}); // ハーフパイプの 雪（日の 当たる 壁と かげの 壁が わかる ように 少し おさえる）
  const jibMat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.4,metalness:.3,side:THREE.DoubleSide}), ss3=x=>{ x=Math.max(0,Math.min(1,x)); return x*x*(3-2*x); };
  const jProf=(u,J)=>J.H*Math.pow(Math.max(0,Math.min(1,u/J.L)),1.6); // 台の 高さ（はじまりから u m）
  const PK_NAME=["ジャンプ台","ボックス","フラットレール","ダウンレール","キンクレール","レインボーレール","ハーフパイプ"];
  // ジブ：[レールの 長さ, はじめの 高さ, おわりの 高さ, ボックスの はば]（小・中・大）。入口の 雪の 坂（Lr）を のぼると レール。高さは 雪（はじめと おわりの 雪を むすぶ 線）から
  const JIB={1:[[4,.35,.35,.5],[6,.5,.5,.6],[9,.65,.65,.75]],2:[[4,.45,.45,0],[6,.6,.6,0],[9,.8,.8,0]],3:[[5,.9,.35,0],[7,1.2,.4,0],[10,1.6,.5,0]],4:[[5,.65,.35,0],[7,.85,.4,0],[10,1.05,.5,0]],5:[[5,.45,.45,0],[7,.55,.55,0],[10,.65,.65,0]]}, RB=[.45,.65,.85]; // RB＝レインボーの もり上がり
  function jibDim(t,z){ const A=JIB[t]||JIB[2], q=A[z]||A[1], box=t===1, Lr=Math.round(Math.max(1.4,q[1]*(t===3?2.8:3.2))*10)/10; return {Lj:q[0],h0:q[1],h1:q[2],wb:q[3],Lr,L:Lr+q[0],W:box?q[3]+.9:1.5,ww:box?q[3]+.6:1.3,box}; }
  // ハーフパイプ：壁の 高さ H・アール（半径）R・底の はばの 半分 F・長さ L・デッキの はば D。雪を 盛って 作る（底は 地形より 少し 上）。壁の 上は 80°（リップ）
  const PIPE=[{H:2.4,R:2.2,F:2,L:50,D:2.5},{H:4,R:3.6,F:3,L:80,D:3},{H:6.7,R:6,F:4,L:120,D:3.5}], S80=.9848, C80=.1736, T80=5.671, PS=2;
  const pipeLip=(P,w)=>P.F+P.R*w*S80+(P.H-P.R*(1-C80))*w/T80; // まん中から リップ（壁の いちばん 上）まで
  function pkDim(t,z){ if(!t){ const J=JSZ[z]||JSZ[1]; return {L:J.L,W:J.W}; } if(t===6){ const P=PIPE[z]||PIPE[1]; return {L:P.L,W:2*(pipeLip(P,1)+P.D+P.H+2.5),Wc:2*pipeLip(P,1)}; } return jibDim(t,z); }
  // 雪の 台（上の 面・横の かべ・うしろの かべ）：prof(u)＝雪からの 高さ
  function snowBody(X,Z,h,L,W,prof,nu){ const fx=Math.sin(h), fz=Math.cos(h), lx=Math.cos(h), lz=-Math.sin(h), Pp=[], I=[];
    const at=(u,v,top)=>{ const x=X+fx*u+lx*v, z=Z+fz*u+lz*v; Pp.push(x,hAt(x,z)+(top?prof(u):-.3),z); return Pp.length/3-1; };
    const T=[]; for(let i=0;i<=nu;i++){ const u=L*i/nu; T.push([at(u,-W/2,1),at(u,W/2,1)]); } for(let i=0;i<nu;i++){ const [p,q]=T[i], [r,t]=T[i+1]; I.push(p,r,q, q,r,t); } // 上の 面
    for(const sd of [-1,1]){ const Bw=[]; for(let i=0;i<=nu;i++){ const u=L*i/nu; Bw.push([at(u,sd*W/2,1),at(u,sd*W/2,0)]); } for(let i=0;i<nu;i++){ const [p,q]=Bw[i], [r,t]=Bw[i+1]; I.push(p,q,r, r,q,t); } } // 横の かべ
    { const p=at(L,-W/2,1), q=at(L,W/2,1), r=at(L,-W/2,0), t=at(L,W/2,0); I.push(p,q,r, q,t,r); } // うしろの かべ
    const g=new THREE.BufferGeometry(); g.setAttribute("position",new THREE.Float32BufferAttribute(Pp,3)); g.setIndex(I); g.computeVertexNormals();
    const m=new THREE.Mesh(g,jSnow); m.frustumCulled=false; return m; }
  function jumpMesh(X,Z,h,J){ const fx=Math.sin(h), fz=Math.cos(h), lx=Math.cos(h), lz=-Math.sin(h), grp=new THREE.Group(); grp.add(snowBody(X,Z,h,J.L,J.W,u=>jProf(u,J),12));
    const lipX=X+fx*J.L, lipZ=Z+fz*J.L, lip=new THREE.Mesh(new THREE.BoxGeometry(J.W,.07,.16),jLip); lip.position.set(lipX,hAt(lipX,lipZ)+J.H+.02,lipZ); lip.rotation.y=h; grp.add(lip); // ふちの 青い 線
    for(const sd of [-1,1]){ const px=lipX+lx*sd*(J.W/2+.4), pz=lipZ+lz*sd*(J.W/2+.4), p=new THREE.Mesh(new THREE.CylinderGeometry(.04,.04,1.4,8),jPole); p.position.set(px,hAt(px,pz)+.7,pz); grp.add(p); } // 赤い 目じるし
    return grp; }
  // ===== ジブ（v722）：ボックス（白い 板・青い 横）と 銀の レール（足つき）。入口の 雪の 坂から 乗る =====
  //  レールの はじめから u m の [上の 面の 高さ, 雪の 線の 坂, レールの 雪からの 坂]（見た目の 高さ。坂は 1m あたり）
  function jibTop(o,u){ const q=o.q, Lj=q.Lj, k=Math.max(0,Math.min(1,u/Lj)), s=(o.hE-o.hS)/Lj; let p=q.h0, ps=0;
    if(o.t===3){ p=q.h0+(q.h1-q.h0)*k; ps=(q.h1-q.h0)/Lj; }
    else if(o.t===4){ const kL=.45*Lj; if(u>kL){ p=q.h0+(q.h1-q.h0)*Math.min(1,(u-kL)/(Lj-kL)); ps=(q.h1-q.h0)/(Lj-kL); } }
    else if(o.t===5){ const B=RB[o.zs]||RB[1]; p=q.h0+(q.h1-q.h0)*k+B*Math.sin(Math.PI*k); ps=(q.h1-q.h0)/Lj+B*Math.PI/Lj*Math.cos(Math.PI*k); }
    return [o.hS+s*Math.max(0,Math.min(Lj,u))+p,s,ps]; }
  const colG=(g,c)=>{ g.userData={col:c}; return g; };
  function quadG(Q,c){ const P=[]; Q.forEach(([a,b,d,e])=>P.push(...a,...b,...d, ...a,...d,...e)); const g=new THREE.BufferGeometry(); g.setAttribute("position",new THREE.Float32BufferAttribute(P,3)); g.computeVertexNormals(); return colG(g,c); } // 平らな 四角の 面
  // 丸い 棒（レール）：点を むすぶ。横の 向きは いつも 水平（たての 面の 中の 線）。はしは ふたを する
  function tubeG(pts,r,n,c){ const P=[], I=[], N=pts.length;
    for(let i=0;i<N;i++){ const a=pts[Math.max(0,i-1)], b=pts[Math.min(N-1,i+1)]; let tx=b[0]-a[0], ty=b[1]-a[1], tz=b[2]-a[2]; const tl=Math.hypot(tx,ty,tz)||1; tx/=tl; ty/=tl; tz/=tl;
      let sx=-tz, sz=tx; const sl=Math.hypot(sx,sz)||1; sx/=sl; sz/=sl; const ux=-sz*ty, uy=sz*tx-sx*tz, uz=sx*ty; // 横（水平）と 上がわ
      for(let j=0;j<n;j++){ const an=j/n*Math.PI*2, c1=Math.cos(an)*r, s1=Math.sin(an)*r; P.push(pts[i][0]+sx*c1+ux*s1,pts[i][1]+uy*s1,pts[i][2]+sz*c1+uz*s1); } }
    for(let i=0;i<N-1;i++) for(let j=0;j<n;j++){ const a=i*n+j, b=i*n+(j+1)%n, d=a+n, e=b+n; I.push(a,d,b, b,d,e); }
    for(const i of [0,N-1]){ const ci=P.length/3; P.push(...pts[i]); for(let j=0;j<n;j++) I.push(ci,i*n+j,i*n+(j+1)%n); }
    const g=new THREE.BufferGeometry(); g.setAttribute("position",new THREE.Float32BufferAttribute(P,3)); g.setIndex(I); g.computeVertexNormals(); return colG(g,c); }
  function jibMake(X,Z,h,z,t,i){ const q=jibDim(t,z), fx=Math.sin(h), fz=Math.cos(h), lx=Math.cos(h), lz=-Math.sin(h), sx=X+fx*q.Lr, sz=Z+fz*q.Lr, ex=sx+fx*q.Lj, ez=sz+fz*q.Lj;
    const o={t,zs:z,i,h,x:X,z:Z,fx,fz,lx,lz,q,sx,sz,hS:hAt(sx,sz),hE:hAt(ex,ez),tol:q.box?q.wb/2+.22:.34,mu:q.box?.075:.05}, grp=new THREE.Group(), L=[], G=[.24,.26,.29], SV=[.8,.83,.87];
    grp.add(snowBody(X,Z,h,q.Lr,q.ww,u=>q.h0*ss3(u/(q.Lr*(t===3?.7:1))),8)); // 入口の 雪の 坂（ダウンレールは 上が 平らな デッキ）
    const at=u=>{ const r=jibTop(o,u); return [sx+fx*u,r[0],sz+fz*u]; };
    if(!q.box){ const R=.035, U=t===5?[...Array(17)].map((_,k)=>q.Lj*k/16):t===4?[0,.45*q.Lj,q.Lj]:[0,q.Lj]; L.push(tubeG(U.map(u=>{ const p=at(u); p[1]-=R; return p; }),R,10,SV)); // 銀の レール
      const nL=Math.max(2,Math.round(q.Lj/1.8)+1); for(let k=0;k<nL;k++){ const u=.3+(q.Lj-.6)*k/(nL-1), p=at(u), g=hAt(p[0],p[2]), top=p[1]-2*R, len=top-g+.15; if(len<.06) continue;
        L.push(colG(part(CYL,[p[0],(top+g-.15)/2,p[2]],[.032,len,.032]),G),colG(part(BX,[p[0],g+.015,p[2]],[.44,.05,.26],[0,h,0]),G)); } } // 足と 雪の 上の 板
    else { const w=q.wb/2, n=6, T=[]; for(let k=0;k<=n;k++){ const p=at(q.Lj*k/n); T.push([p[0],p[1],p[2],hAt(p[0],p[2])]); }
      const E=(p,sd,y)=>[p[0]+lx*w*sd,y,p[2]+lz*w*sd], Qt=[], Qs=[];
      for(let k=0;k<n;k++){ const a=T[k], b=T[k+1]; Qt.push([E(a,-1,a[1]),E(a,1,a[1]),E(b,1,b[1]),E(b,-1,b[1])]); for(const sd of [-1,1]) Qs.push([E(a,sd,a[1]),E(b,sd,b[1]),E(b,sd,b[3]-.3),E(a,sd,a[3]-.3)]); }
      for(const e of [T[0],T[n]]) Qs.push([E(e,-1,e[1]),E(e,1,e[1]),E(e,1,e[3]-.3),E(e,-1,e[3]-.3)]);
      L.push(quadG(Qt,[.95,.96,.97]),quadG(Qs,[.16,.42,1])); // 白い 板と 青い 横
      for(const sd of [-1,1]) L.push(tubeG(T.map(p=>E(p,sd,p[1]-.012)),.014,6,SV)); } // ふちの 金具
    const m=new THREE.Mesh(merge(L,true),jibMat); m.frustumCulled=false; grp.add(m); o.mesh=grp; return o; }
  // ===== ハーフパイプ（v722）：雪の 面（外の 坂 → デッキ → リップ → 壁 → 底 → 反対がわ）。入口と 出口は 壁が 低く なって 消える =====
  function pipeFl(o,u){ const t=Math.max(0,Math.min(o.n-1.0001,u/PS)), k=Math.floor(t), f=t-k; return [o.fl[k]+(o.fl[k+1]-o.fl[k])*f,(o.fl[k+1]-o.fl[k])/PS]; } // 底の 高さと 坂
  const pipeW=(o,u)=>ss3(u/o.Lt)*ss3((o.L-u)/o.Lt);
  // 底の まん中から 横へ d の [雪の 高さ（底から）, 坂（横へ 1m あたり）, リップの 位置]
  function pipeProf(o,d,w){ const H=o.H*w, R=o.R*w, f=o.F, d1=f+R*S80, y1=R*(1-C80), dl=d1+(H-y1)/T80;
    if(d<=f) return [0,0,dl]; if(d<=d1){ const e=d-f, q=Math.sqrt(Math.max(1e-6,R*R-e*e)); return [R-q,Math.min(T80,e/q),dl]; }
    if(d<=dl) return [y1+(d-d1)*T80,T80,dl]; if(d<=dl+o.D) return [H,0,dl]; return [H-(d-dl-o.D),-1,dl]; }
  function pipeAt(X,Z){ for(const o of pipeCur){ const dx=X-o.x, dz=Z-o.z, u=dx*o.ax+dz*o.az; if(u<0||u>o.L) continue; const v=dx*o.cx+dz*o.cz, d=Math.abs(v); if(d>o.half) continue;
      const w=pipeW(o,u), F=pipeFl(o,u), q=pipeProf(o,d,w), y=F[0]+q[0]; if(hAt(X,Z)>=y) continue; // 地形の ほうが 高い 所は 地形
      return {o,u,v,d,w,y,gu:F[1],gv:v<0?-q[1]:q[1],lip:q[2],out:d>q[2]+o.D}; } return null; }
  function pipeMake(X,Z,h,z,i){ const P=PIPE[z]||PIPE[1], ax=Math.sin(h), az=Math.cos(h), cx=Math.cos(h), cz=-Math.sin(h), n=Math.round(P.L/PS)+1, raw=new Float32Array(n), mid=new Float32Array(n), fl=new Float32Array(n), dm=pipeLip(P,1)+1, Lt=Math.max(6,1.4*P.H), EB=12;
    for(let k=0;k<n;k++){ const u=Math.min(P.L,k*PS); let m=-1e9; for(let du=-1;du<=1;du++) for(let j=-6;j<=6;j++){ const v=dm*j/6, x=X+ax*(u+du)+cx*v, zz=Z+az*(u+du)+cz*v; m=Math.max(m,hAt(x,zz)); } raw[k]=m; mid[k]=hAt(X+ax*u,Z+az*u); }
    for(let k=0;k<n;k++){ let s=0; for(let j=-2;j<=2;j++) s+=raw[Math.max(0,Math.min(n-1,k+j))]; const u=Math.min(P.L,k*PS), e=ss3(u/Lt)*ss3((P.L-u)/Lt); fl[k]=mid[k]+(Math.max(raw[k],s/5)-mid[k])*e+.12; } // 底：地形より 少し 上で なめらかに（入口と 出口は 地形の 高さへ）
    const o={t:6,zs:z,i,h,x:X,z:Z,ax,az,cx,cz,H:P.H,R:P.R,F:P.F,D:P.D,L:P.L,Lt,n,fl,half:pipeLip(P,1)+P.D+P.H+EB}; // 外がわの 雪の 坂は 45° で 地面まで（坂の 下がわでも 浮かない）
    const Pp=[], I=[], LP=[], LI=[]; let nc=0, lk=-1;
    for(let k=0;k<n;k++){ const u=Math.min(o.L,k*PS), w=pipeW(o,u), H=o.H*w, R=o.R*w, f=o.F, d1=f+R*S80, y1=R*(1-C80), dl=d1+(H-y1)/T80, Fk=fl[k], bx=X+ax*u, bz=Z+az*u;
      const sd=[[0,0],[f,0]]; for(let j=1;j<=9;j++){ const th=j/9*80*Math.PI/180; sd.push([f+R*Math.sin(th),R*(1-Math.cos(th))]); } sd.push([dl,H],[dl,H],[dl+o.D,H],[dl+o.D+H+EB,-EB]); // リップは 2つ（面の 向きを 分ける）
      const cs=[]; for(let j=sd.length-1;j>0;j--) cs.push([-sd[j][0],sd[j][1]]); cs.push(...sd); nc=cs.length;
      for(const [v,y] of cs) Pp.push(bx+cx*v,Fk+y,bz+cz*v);
      if(w>.4){ for(const s of [-1,1]) for(const e of [0,.35]){ const v=s*(dl+e); LP.push(bx+cx*v,Fk+H+.015,bz+cz*v); } if(lk>=0) for(let s=0;s<2;s++){ const a=lk*4+s*2, b=a+1, c=a+4, d=c+1; LI.push(a,c,b, b,c,d); } lk++; } } // リップの 青い 線
    for(let k=0;k<n-1;k++) for(let j=0;j<nc-1;j++){ const a=k*nc+j, b=a+1, c=a+nc, d=c+1; I.push(a,c,b, b,c,d); }
    for(const k of [0,n-1]){ const base=Pp.length/3; for(let j=0;j<nc;j++){ const q=(k*nc+j)*3, x0=Pp[q], y0=Pp[q+1], z0=Pp[q+2]; Pp.push(x0,y0,z0, x0,Math.min(y0,hAt(x0,z0)-.4),z0); } // 入口と 出口の 下の かべ（地面まで）
      for(let j=0;j<nc-1;j++){ const a=base+j*2, b=a+2; I.push(a,a+1,b, b,a+1,b+1); } }
    const g=new THREE.BufferGeometry(); g.setAttribute("position",new THREE.Float32BufferAttribute(Pp,3)); g.setIndex(I); g.computeVertexNormals();
    const grp=new THREE.Group(), m=new THREE.Mesh(g,pSnow); m.frustumCulled=false; grp.add(m);
    if(LI.length){ const lg=new THREE.BufferGeometry(); lg.setAttribute("position",new THREE.Float32BufferAttribute(LP,3)); lg.setIndex(LI); lg.computeVertexNormals(); const lm=new THREE.Mesh(lg,jLip); lm.frustumCulled=false; grp.add(lm); }
    o.mesh=grp; return o; }
  // パークの データ（編集中は 下書き、なければ 共有・この端末の データ。前の ジャンプ台だけの データも 読む）
  const parkList=()=>jmpEdit?jmpEdit.p:PAGE.ENV3D.park?PAGE.ENV3D.park.p:((PAGE.ENV3D.jumps||{}).j||[]).map(b=>[b[0],b[1],b[2],b[3],0]);
  function jmpBuild(){ jumpG.children.slice().forEach(k=>{ jumpG.remove(k); k.traverse(o=>{ if(o.geometry) o.geometry.dispose(); }); });
    jmpCur=[]; wedCur=[]; jibCur=[]; pipeCur=[]; pkFoot=[];
    pkCur=parkList().map((b,i)=>{ const [x,y,h,z]=b, t=b[4]||0, c=P3(x,y,0), D=pkDim(t,z); let o;
      if(!t){ const J=JSZ[z]||JSZ[1]; jumpG.add(jumpMesh(c.x,c.z,h,J)); o={x:c.x,z:c.z,h,J,i,lip:Math.atan(1.6*J.H/J.L)}; jmpCur.push(o); }
      else if(t===6){ o=pipeMake(c.x,c.z,h,z,i); jumpG.add(o.mesh); pipeCur.push(o); }
      else { o=jibMake(c.x,c.z,h,z,t,i); jumpG.add(o.mesh); jibCur.push(o); wedCur.push({x:c.x,z:c.z,h,J:{L:o.q.Lr,W:o.q.ww,H:o.q.h0},i,jib:o,dk:t===3?.7:1}); }
      pkFoot.push({x:c.x,z:c.z,h,J:{L:D.L,W:D.W}});
      return {t,zs:z,x:c.x,z:c.z,h,L:D.L,W:t===6?D.Wc:D.W,o}; });
    jumpG.visible=show3d(); objTreesLater(); bldVer++; needDraw=true; }
  jmpBuild();
  // ある 場所が ジャンプ台（または ジブの 入口の 雪の 坂）の 上なら、台の 高さと 坂（すべる 向きに）
  function rampAt(X,Z){ for(const r of jmpCur){ const dx=X-r.x, dz=Z-r.z, u=dx*Math.sin(r.h)+dz*Math.cos(r.h), v=dx*Math.cos(r.h)-dz*Math.sin(r.h);
      if(u>=0&&u<=r.J.L&&Math.abs(v)<=r.J.W/2) return {r,u,y:jProf(u,r.J),k:1.6*r.J.H/r.J.L*Math.pow(Math.max(.02,u/r.J.L),.6)}; }
    for(const r of wedCur){ const dx=X-r.x, dz=Z-r.z, u=dx*Math.sin(r.h)+dz*Math.cos(r.h), v=dx*Math.cos(r.h)-dz*Math.sin(r.h);
      if(u>=0&&u<=r.J.L&&Math.abs(v)<=r.J.W/2){ const Lc=r.J.L*r.dk, e=Math.min(1,u/Lc), H=r.J.H; return {r,u,y:H*e*e*(3-2*e),k:u<Lc?6*H*e*(1-e)/Lc:0}; } }
    return null; }
  // 雪の 上の 面の 高さ（地形・ジャンプ台・ジブの 入口の 坂・ハーフパイプ。レールは のぞく）
  function hTop(x,z){ const g=hAt(x,z); if(!pkCur.length) return g; const pp=pipeAt(x,z); if(pp) return pp.y; const rp=rampAt(x,z); return rp?g+rp.y:g; }
  // いす（2人乗り）と、乗っている人
  const shape=(parts,withColor)=>merge(parts.map(([geo,p,s,r,col])=>{ const g=part(geo,p,s,r); g.userData={col}; return g; }),withColor);
  const HOOK=new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0,-.03,0],[.1,-.16,-.01],[.16,-.42,-.04],[.18,-.74,-.08],[.3,-1,-.13],[.48,-1.16,-.16],[.61,-1.31,-.16],[.56,-1.48,-.16]].map(p=>new THREE.Vector3(...p))),10,.045,5,false);
  const gFrame=shape([[BX,[0,-.04,0],[.14,.18,.42]],[HOOK,[0,0,0]],[BX,[0,-1.48,-.16],[1.17,.05,.05]],
    [BX,[-.56,-1.9,-.16],[.05,.84,.05]],[BX,[.56,-1.9,-.16],[.05,.84,.05]],[BX,[-.56,-2.02,.07],[.05,.05,.48]],[BX,[.56,-2.02,.07],[.05,.05,.48]],
    [BX,[-.56,-2.17,.3],[.05,.3,.05]],[BX,[.56,-2.17,.3],[.05,.3,.05]],[BX,[0,-2.37,-.14],[1.12,.05,.05]],[BX,[0,-2.37,.28],[1.12,.05,.05]]]);
  const gSeat=shape([[BX,[0,-2.32,.07],[1.1,.07,.48]],[BX,[0,-2.13,-.165],[1.08,.11,.035]],[BX,[0,-1.93,-.165],[1.08,.11,.035]]]);
  // いすに 乗った 人：色は 頂点の 色。tint 1＝上着の 色（1人ずつ）、2＝ズボンの 色（1人ずつ）をかける、0＝そのまま
  function mergeT(list){ let n=0, ni=0; list.forEach(g=>{ n+=g.attributes.position.count; ni+=g.index?g.index.count:g.attributes.position.count; });
    const pos=new Float32Array(n*3), nor=new Float32Array(n*3), col=new Float32Array(n*3), tin=new Float32Array(n), idx=new Uint32Array(ni); let o=0, oi=0;
    list.forEach(g=>{ const c=g.attributes.position.count; pos.set(g.attributes.position.array,o*3); nor.set(g.attributes.normal.array,o*3); for(let i=0;i<c;i++){ col.set(g.userData.col,(o+i)*3); tin[o+i]=g.userData.t||0; }
      if(g.index){ const a=g.index.array; for(let i=0;i<a.length;i++) idx[oi+i]=a[i]+o; oi+=a.length; } else { for(let i=0;i<c;i++) idx[oi+i]=o+i; oi+=c; } o+=c; g.dispose(); });
    const out=new THREE.BufferGeometry(); out.setAttribute("position",new THREE.BufferAttribute(pos,3)); out.setAttribute("normal",new THREE.BufferAttribute(nor,3)); out.setAttribute("color",new THREE.BufferAttribute(col,3)); out.setAttribute("tint",new THREE.BufferAttribute(tin,1)); out.setIndex(new THREE.BufferAttribute(idx,1)); return out; }
  const LC=h=>new THREE.Color(h).toArray(), pT=(geo,p,s,r,col,t)=>{ const g=part(geo,p,s,r); g.userData={col:Array.isArray(col)?col:LC(col),t}; return g; };
  const W=[1,1,1], PNT=[1,1,1], HEL=LC(0xe9e9e6), SKI=LC(0xc8302a), BOOT=LC(0x2b2e35);
  // 遠くの 人（箱）
  const gRider=mergeT([pT(BX,[0,.36,-.04],[.42,.6,.28],[-.08,0,0],W,1),pT(BX,[0,.33,.12],[.56,.13,.3],null,W,1),pT(BX,[0,.8,-.02],[.25,.27,.27],null,HEL,0),
    pT(BX,[0,.08,.22],[.38,.15,.48],null,PNT,2),pT(BX,[0,-.2,.44],[.34,.5,.14],null,PNT,2),pT(BX,[0,-.47,.5],[.36,.14,.3],null,BOOT,0),
    pT(BX,[-.1,-.56,.6],[.09,.03,1.6],[-.05,0,0],SKI,0),pT(BX,[.1,-.56,.6],[.09,.03,1.6],[-.05,0,0],SKI,0)]);
  const gRiderB=mergeT([pT(BX,[0,.36,-.04],[.46,.6,.3],[-.08,0,0],W,1),pT(BX,[0,.33,.12],[.6,.13,.3],null,W,1),pT(BX,[0,.8,-.02],[.25,.27,.27],null,LC(0x8f969e),0),
    pT(BX,[0,.08,.22],[.4,.15,.48],null,PNT,2),pT(BX,[0,-.2,.44],[.36,.5,.14],null,PNT,2),pT(BX,[0,-.47,.5],[.38,.14,.3],null,BOOT,0),
    pT(BX,[.02,-.5,.64],[.28,.04,1.45],[-.35,.62,-.18],LC(0x17a39a),0)]); // 遠くの スノボの 人（板 1枚）
  // 近くの 人：すわった 形（腰・もも・ひざ・すね・ブーツ・上着・うで・手袋・首・ヘルメット・ゴーグル）。スキー（ストックつき）2通りと スノボ
  const segP=(a,b,r,col,t,seg)=>{ const d=new THREE.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]), L=d.length(), q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize()), e=new THREE.Euler().setFromQuaternion(q);
    return pT(seg||new THREE.CapsuleGeometry(r,Math.max(.01,L),3,10),[(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2],seg?[1,L,1]:null,[e.x,e.y,e.z],col,t); };
  function seated(V){ const L=[], sph=(r,p,sc,col,t)=>L.push(pT(new THREE.SphereGeometry(r,12,9),p,sc,null,col,t));
    sph(1,[0,.1,-.05],[.17,.1,.15],PNT,2); // 腰
    for(const sd of [-1,1]){ const hp=[sd*.09,.11,-.03], kn=[sd*.1,.12,.37], an=[sd*.11,-.3,.46], sh=[sd*.2,.53,-.04], el=[sd*.25,.33,.09], hd=[sd*.16,.25,.31];
      L.push(segP(hp,kn,.078,PNT,2)); sph(.075,kn,null,PNT,2); L.push(segP(kn,an,.063,PNT,2)); // もも・ひざ・すね
      L.push(pT(BX,[sd*.11,-.36,.52],[.12,.2,V.bd?.32:.3],[-.22,0,0],V.boot,0)); // ブーツ（スノボは 2本とも 板の 上）
      L.push(segP(sh,el,.056,W,1)); L.push(segP(el,hd,.05,W,1)); sph(.05,hd,[1,1.2,.9],V.glove,0); // うで・手袋
      if(!V.bd){ L.push(pT(BX,[sd*.11,-.49,.66],[.085,.024,1.66],[-.1,0,0],V.ski,0)); L.push(segP([sd*.16,.24,.33],[sd*.25,-.92,.43],0,LC(0xb9c0c8),0,new THREE.CylinderGeometry(.009,.008,1,6))); } } // スキー・ストック
    if(V.bd){ // スノボ（v718）：足の 下で 先を ななめ前へ 下げる。厚みと 丸い 先、ビンディング 2つ（前の 足は 入れた まま、後ろの 足は 板の 上）
      const mi=V.mir?-1:1, bq=new THREE.Quaternion().setFromEuler(new THREE.Euler(BDP[0],mi*BDP[1],mi*BDP[2],"YXZ")), bm=new THREE.Matrix4().compose(new THREE.Vector3(mi*BDP[3],BDP[4],BDP[5]),bq,new THREE.Vector3(1,1,1)), // mir：板の 先を 反対の 横へ（いすの 外がわへ 向ける）
        pB=(geo,p,sc,r,col)=>{ const g=part(geo,p,sc,r).applyMatrix4(bm); g.userData={col,t:0}; L.push(g); };
      pB(BX,[0,0,0],[.27,.03,1.2],null,V.board); for(const e of [-1,1]) pB(new THREE.CylinderGeometry(.135,.135,.03,18),[0,0,e*.6],null,null,V.board); // 板と 丸い 先
      pB(BX,[0,.006,0],[.2,.03,.5],null,V.board2||V.board); // 板の 上の 色の ちがう 帯
      for(const [z,a] of [[.26,.3],[-.26,-.1]]) pB(BX,[0,.035,z],[.17,.05,.26],[0,a,0],V.bind); } // ビンディング
    L.push(pT(new THREE.LatheGeometry([[.15,.06],[.172,.13],[.168,.3],[.178,.45],[.17,.53],[.14,.6],[.07,.645]].map(([r,y])=>new THREE.Vector2(r,y)),14),[0,0,-.04],V.bd?[1.34,1.02,.94]:[1.25,1,.86],null,W,1)); // 上着（スノボは だぼっと）
    L.push(pT(new THREE.CylinderGeometry(.068,.078,.1,12),[0,.67,-.03],null,null,V.gaiter,0)); // ネックウォーマー
    sph(.094,[0,.77,-.02],[.95,1.05,1.05],LC(0xd7a184),0); // 顔
    if(V.beanie){ L.push(pT(new THREE.SphereGeometry(.112,14,9,0,Math.PI*2,0,Math.PI*.6),[0,.79,-.03],[1,1.12,1.08],null,V.beanie,0)); L.push(pT(new THREE.CylinderGeometry(.116,.118,.05,14),[0,.8,-.03],[1,1,1.08],null,V.beanie2||V.beanie,0)); sph(.035,[0,.92,-.03],null,V.beanie2||V.beanie,0); } // ニット帽（折り返しと ぼんぼり）
    else L.push(pT(new THREE.SphereGeometry(.118,14,8,0,Math.PI*2,0,Math.PI*.56),[0,.783,-.03],[1,.98,1.12],null,V.helmet,0)); // ヘルメット
    L.push(pT(new THREE.CylinderGeometry(.123,.123,.066,14,1,true,-1.1,2.2),[0,.772,-.01],null,null,V.lens,0)); // ゴーグル
    return mergeT(L); }
  const BDP=[-.35,.62,-.18,.02,-.47,.64]; // スノボの 板の 置き方（v719：前を 上げ、うしろを いすの 下へ 下げる・横へ 回す・ころがす、まん中の 位置）
  const RIDERV=[{ski:LC(0xc8302a),boot:LC(0xeeeeea),helmet:LC(0xf2f2f0),lens:LC(0xff7a1a),glove:LC(0x15161a),gaiter:LC(0x1a1b1f)},
    {ski:LC(0x1b1d22),boot:LC(0x2b2e35),helmet:LC(0x1d1e22),lens:LC(0x3d7bff),glove:LC(0x2a2c31),gaiter:LC(0x26282d)},
    {bd:1,board:LC(0x17a39a),board2:LC(0xf2f2ee),bind:LC(0x1a1c20),boot:LC(0x3a3f47),helmet:LC(0x8f969e),lens:LC(0x8ff0ff),glove:LC(0x1d2638),gaiter:LC(0x1d2638)},
    {bd:1,board:LC(0xee7a2a),board2:LC(0x23262d),bind:LC(0x24262b),boot:LC(0x5a4636),beanie:LC(0x7a2e3b),beanie2:LC(0xe8d6b0),lens:LC(0xffb24a),glove:LC(0x2b2b2b),gaiter:LC(0x2b2b2b)}];
  const gSeated=RIDERV.concat(RIDERV.filter(v=>v.bd).map(v=>Object.assign({},v,{mir:1}))).map(seated); // 4・5＝2・3 の 板を 反対がわへ
  const PANTS=[0x1c1e23,0x2f3b4a,0x4a4f57,0x23324d,0x3b2f2a,0x22402f,0x1c1e23,0x2b2e35];
  const JK=[0xd83a34,0x2c6fd1,0xf08c1a,0x2e9b57,0x7b4bc4,0x1d2530,0xf2f2f2,0xf2c61f,0xe25c9a,0x16a3b3]; let rCount=0;
  const JKB=[0xc99a1c,0x6b7b3a,0x1f8a8a,0x7a2e3b,0x8a8f98,0x2a2f3a,0xd8d2c4,0x5b4a8a,0xc4572a], PANTSB=[0x2a2f3a,0x3d4a3a,0x5a5f66,0x23324d,0x4a3f35,0x1c1e23]; // スノボの 人：マスタード・オリーブ・ティール・えんじ など、ズボンは だぼっと 地味な 色
  function seatRiders(){ const R=rng(20261125); rCount=0;
  chairs.forEach(c=>{ const r=R(), tri=c.sx>1, k=tri?(r<.3?0:(r<.6?1:(r<.85?2:3))):(r<.38?0:(r<.72?1:2)), pool=tri?[-.42,0,.42]:[-.28,.28];
    for(let i=pool.length-1;i>0;i--){ const j=Math.floor(R()*(i+1)); [pool[i],pool[j]]=[pool[j],pool[i]]; } const slots=pool.slice(0,k);
    slots.forEach(x=>{ const r2=R(), kind=r2<.32?0:(r2<.6?1:(r2<.8?2:3)), lc=new THREE.Matrix4().makeRotationY((R()-.5)*.24).setPosition(x,-2.285,.05), J=kind>1?JKB:JK, P=kind>1?PANTSB:PANTS; // スキー 6割・スノボ 4割
      c.riders.push({x,kind:kind>1&&x<-.01?kind+2:kind,col:new THREE.Color(J[Math.floor(R()*J.length)]),col2:new THREE.Color(P[Math.floor(R()*P.length)]),idx:rCount++,local:lc}); }); }); }
  seatRiders();
  const mSeat=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.6}), mRider=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.74,vertexColors:true});
  mRider.onBeforeCompile=sh=>{ sh.vertexShader=sh.vertexShader.replace("#include <common>","#include <common>\nattribute float tint;\nattribute vec3 iCol2;")
    .replace("#include <color_vertex>","vColor=color;\n#ifdef USE_INSTANCING_COLOR\nif(tint>.5&&tint<1.5) vColor*=instanceColor;\n#endif\nif(tint>1.5) vColor*=iCol2;"); }; // 上着と ズボンの 色を 1人ずつ
  // いすの数は 支柱を変えると少し変わるので、余裕をもって
  const CHCAP=Math.ceil(chairs.length*1.6)+40, NEARCAP=120, frameIM=new THREE.InstancedMesh(gFrame,mSteel,CHCAP), seatIM=new THREE.InstancedMesh(gSeat,mSeat,CHCAP);
  const riderIMs=[gRider,gRiderB,...gSeated].map((g,i)=>{ const cap=i>1?NEARCAP:CHCAP*3; g.setAttribute("iCol2",new THREE.InstancedBufferAttribute(new Float32Array(cap*3).fill(1),3).setUsage(THREE.DynamicDrawUsage)); const m=new THREE.InstancedMesh(g,mRider,cap); m.userData.cap=cap; return m; }), riderIM=riderIMs[0];
  const cTmp=new THREE.Color(); for(let i=0;i<CHCAP;i++) seatIM.setColorAt(i,cTmp.set(CHAIR_COL)); riderIMs.forEach(m=>{ for(let i=0;i<m.userData.cap;i++) m.setColorAt(i,cTmp.set(0xffffff)); });
  [frameIM,seatIM,...riderIMs].forEach(m=>{ m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled=false; scene.add(m); });
  // いすを動かす（ワイヤーにそって進み、駅では滑車のまわりを回る。人が乗っているのは上りだけ）
  let rideChair=null; const tP=new THREE.Vector3(), tT=new THREE.Vector3(), qC=new THREE.Quaternion(), ONE=new THREE.Vector3(1,1,1), mCh=new THREE.Matrix4(), mRd=new THREE.Matrix4(), ZERO=new THREE.Matrix4().makeScale(0,0,0);
  function atS(o,s,P,T){ const c=o.cum; let lo=0, hi=c.length-1; while(hi-lo>1){ const m=(lo+hi)>>1; if(c[m]<=s) lo=m; else hi=m; }
    const a=o.pts[lo], b=o.pts[(lo+1)%o.pts.length], f=(s-c[lo])/((c[lo+1]-c[lo])||1); P.lerpVectors(a,b,f); if(T) T.subVectors(b,a); }
  const sOf=c=>((c.base+c.o.off)%c.o.L+c.o.L)%c.o.L;
  const S3=new THREE.Vector3(1.45,1,1), mChS=new THREE.Matrix4(), frus=new THREE.Frustum(), mPV=new THREE.Matrix4(), mInv=new THREE.Matrix4(), bsph=new THREE.Sphere(new THREE.Vector3(),5);
  function moveChairs(){
    camera.updateMatrixWorld(); mPV.multiplyMatrices(camera.projectionMatrix,mInv.copy(camera.matrixWorld).invert()); frus.setFromProjectionMatrix(mPV);
    const withRiders=camera.position.distanceTo(controls.target)<1700||!!rideChair, cnt=[0,0,0,0,0,0,0,0]; let n=0;
    chairs.forEach(c=>{ if(n>=CHCAP) return; const o=c.o, s=sOf(c); atS(o,s,tP,tT); bsph.center.copy(tP); if(!frus.intersectsSphere(bsph)) return; // 画面の外は とばす
      qC.setFromAxisAngle(UPV,Math.atan2(tT.x,tT.z)); mCh.compose(tP,qC,ONE);
      if(c.sx>1){ mChS.compose(tP,qC,S3); frameIM.setMatrixAt(n,mChS); seatIM.setMatrixAt(n,mChS); } else { frameIM.setMatrixAt(n,mCh); seatIM.setMatrixAt(n,mCh); }
      n++;
      if(withRiders&&s>3&&s<o.upLen-2&&c!==rideChair){ const nearC=tP.distanceToSquared(camera.position)<75*75; // 近くの いすは 形の ある 人
        c.riders.forEach(r=>{ const far=r.kind>1?1:0; let li=nearC?2+r.kind:far; if(cnt[li]>=riderIMs[li].userData.cap) li=far; const m=riderIMs[li], j=cnt[li]; if(j>=m.userData.cap) return;
          m.setMatrixAt(j,mRd.multiplyMatrices(mCh,r.local)); m.setColorAt(j,r.col); m.geometry.attributes.iCol2.setXYZ(j,r.col2.r,r.col2.g,r.col2.b); cnt[li]++; }); } });
    frameIM.count=seatIM.count=n; frameIM.instanceMatrix.needsUpdate=seatIM.instanceMatrix.needsUpdate=true;
    riderIMs.forEach((m,i)=>{ m.count=cnt[i]; m.instanceMatrix.needsUpdate=true; if(m.instanceColor) m.instanceColor.needsUpdate=true; m.geometry.attributes.iCol2.needsUpdate=true; }); }
  // 支柱の間隔・高さを変えたら、リフトを作りなおす（乗っている途中なら おりる）
  function rebuildLifts(){ if(anim&&anim.kind==="ride"){ anim=null; endFollow(); } stopRide(); buildLifts(); seatRiders(); if(chairs.length>CHCAP) chairs.length=CHCAP;
    LABELS.forEach(L=>{ if(L.lift&&liftObj[L.lift]) L.p.copy(liftObj[L.lift].curve.getPoint(.5)).add(new THREE.Vector3(0,10,0)); });
    Object.entries(liftObj).forEach(([lid,o])=>o.set(ed.on&&ed.tool==="lift"?lid===edLiftSel.value:lid===PAGE.selected)); needDraw=true; }
  // ===== 杉（スギ）の木：葉の かたまり（いつもカメラを向く小さな絵）＋暗い芯＋幹。高さ 18m（大きさ 1 のとき）=====
  //  カメラから 約100m までは くわしく、約260m までは中くらい、その先は かんたんに（木ごとに少しずつ ずらして切りかえる）
  const SG={H:18,cb:.19,rm:.135,near:100,mid:260}, sgLin=h=>{ const c=new THREE.Color(h); return [c.r,c.g,c.b]; }, sgMix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t), sgMul=(a,k)=>a.map(v=>v*k);
  // 葉の絵：512×512 に 4しゅるい。R＝明るさ、G＝雪、A＝形（なわのような細い枝に、とがった葉が らせんに ならぶ。先は少したれる）
  function sugiTexture(){ const R=rng(5), S=512, cA=document.createElement("canvas"), cS=document.createElement("canvas"); cA.width=cA.height=cS.width=cS.height=S;
    const a=cA.getContext("2d",{willReadFrequently:true}), s=cS.getContext("2d",{willReadFrequently:true}); a.lineCap="round";
    const needle=(x,y,dir,k,f)=>{ for(const sd of [-1,1]){ const na=dir+sd*(.75+R()*.3), nl=(9+R()*5)*(1-.35*f)*k, b=Math.round(255*Math.min(1,.28+.5*f+(R()-.5)*.22));
      a.strokeStyle=`rgb(${b},${b},${b})`; a.lineWidth=(2.6+R()*1.2)*k; a.beginPath(); a.moveTo(x,y); a.lineTo(x+Math.cos(na)*nl,y+Math.sin(na)*nl); a.stroke(); } };
    for(let v=0;v<4;v++){ const ox=(v%2)*256, oy=(v>>1)*256, cx=ox+128, cy=oy+150, nSh=10+Math.floor(R()*4);
      for(let k=0;k<nSh;k++){ const ang=-Math.PI/2+(k/(nSh-1)-.5)*Math.PI*1.25+(R()-.5)*.35, L=62+R()*48, bend=(R()-.5)*.9+(Math.abs(ang+Math.PI/2)>.9?.5:0)*Math.sign(Math.cos(ang)), st=Math.ceil(L/3);
        let x=cx+(R()-.5)*14, y=cy+(R()-.5)*12, dir=ang;
        for(let t=0;t<st;t++){ const f=t/st; dir+=bend/st; x+=Math.cos(dir)*3; y+=Math.sin(dir)*3+f*.9; if(x<ox+10||x>ox+246||y<oy+10||y>oy+246) break;
          needle(x,y,dir,1,f); const b2=Math.round(255*(.22+.35*f)); a.fillStyle=`rgb(${b2},${b2},${b2})`; a.beginPath(); a.arc(x,y,3.2*(1-.4*f),0,6.2832); a.fill();
          if(Math.abs(Math.cos(dir))>.5&&R()<.3){ const r=2.5+R()*4.5; s.fillStyle="#fff"; s.beginPath(); s.ellipse(x+(R()-.5)*4,y-r*.55-2,r*1.4,r*.8,dir*.3,0,6.2832); s.fill(); } // 雪：横むきの枝の上に
          if(f>.35&&R()<.12){ let x2=x, y2=y, d2=dir+(R()<.5?-1:1)*(.5+R()*.4); const n2=L*(.25+R()*.25)/3; for(let q=0;q<n2;q++){ x2+=Math.cos(d2)*3; y2+=Math.sin(d2)*3+.4; needle(x2,y2,d2,.8,.3+.5*q/n2); } } } } }
    const A=a.getImageData(0,0,S,S).data, SN=s.getImageData(0,0,S,S).data, out=new Uint8Array(S*S*4);
    for(let i=0;i<S*S;i++){ const al=A[i*4+3], sn=SN[i*4+3]; out[i*4]=al?A[i*4]:0; out[i*4+1]=sn; out[i*4+3]=Math.max(al,Math.round(sn*.85)); }
    const t=new THREE.DataTexture(out,S,S,THREE.RGBAFormat); t.generateMipmaps=true; t.minFilter=THREE.LinearMipmapLinearFilter; t.magFilter=THREE.LinearFilter; t.anisotropy=Math.min(4,ANISO); t.needsUpdate=true; return t; }
  // 形：lod 0＝近く（かたまり 170こ）、1＝中くらい（44こ）、2＝遠く（12こ）。下の枝は 横に広がって少したれ、上へは 細い円すい
  function sugiGeo(lod,seed){ const R=rng(seed), H=SG.H, CB=SG.cb*H, RM=SG.rm*H, Lc=H-CB;
    const cCore=sgLin(0x14251a), cMid=sgLin(0x24392a), cBronze=sgLin(0x4a4430), cBark=sgLin(0x4a3f37), cBarkD=sgLin(0x2e2620);
    const env=u=>u<.12?RM*(.8+.2*Math.pow(u/.12,.6)):RM*Math.pow((1-u)/.88,.92);
    const P=[], NO=[], C=[], CO=[], SZ=[], UV=[], SP=[], SW=[], I=[];
    const vtx=(p,n,c,co,sz,uv,sp,sw)=>{ P.push(...p); NO.push(...n); C.push(...c); CO.push(...co); SZ.push(sz); UV.push(...uv); SP.push(sp); SW.push(sw); };
    const lathe=(prof,ns,colf)=>{ const st=P.length/3; prof.forEach(([y,r],j)=>{ for(let i=0;i<ns;i++){ const th=i/ns*6.2832; vtx([r*Math.sin(th),y,r*Math.cos(th)],[Math.sin(th),.3,Math.cos(th)],colf(j),[0,0],0,[0,0],0,0); } });
      for(let j=0;j<prof.length-1;j++){ const A=st+j*ns, B=A+ns; for(let i=0;i<ns;i++){ const i1=(i+1)%ns; I.push(A+i,A+i1,B+i, A+i1,B+i1,B+i); } } };
    const nr=[5,3,2][lod], core=[]; for(let j=0;j<=nr;j++){ const u=j/nr*.98; core.push([CB+u*Lc,Math.max(.04,env(u)*[.42,.4,.6][lod])]); }
    lathe(core,[7,5,4][lod],()=>cCore); lathe(lod===2?[[-1,.34],[CB+1.2,.2]]:[[-1,.36],[.5,.3],[CB+1.6,.19]],[7,3,3][lod],j=>(lod===2?[cBarkD,cBark]:[cBarkD,cBark,sgMul(cBark,.55)])[j]);
    const n=[170,44,12][lod], k0=[1,1.7,2.6][lod], cl=[]; let g=0;
    while(cl.length<n&&g++<50000){ const u=R()*.985; if(R()>Math.pow(env(u)/RM,.7)*.85+.15) continue; cl.push(u); }
    cl.forEach(u=>{ const th=R()*6.2832, re=env(u), dep=.6+.4*R(), r=re*dep, y=CB+u*Lc-.15-.25*R(), sz=k0*(.5+.3*R())*(.55+.45*Math.min(1,re/RM*1.3)), nn=new THREE.Vector3(Math.sin(th),.35+.5*u,Math.cos(th)).normalize();
      const col=sgMul(sgMix(cMid,cBronze,R()*.4),.6+.45*(dep-.6)/.4), cell=Math.floor(R()*4), cu=(cell%2)*.5, cv=(cell>>1)*.5, flip=R()<.5, rot=(R()-.5)*.6, cs=Math.cos(rot), sn=Math.sin(rot), sw=.55+.45*R(), p=[r*Math.sin(th),y,r*Math.cos(th)], b=P.length/3;
      [[-1,-1],[1,-1],[1,1],[-1,1]].forEach(([x,yy])=>vtx(p,[nn.x,nn.y,nn.z],col,[x*cs-yy*sn,x*sn+yy*cs],sz,[cu+((flip?-x:x)*.5+.5)*.5,cv+(.5-yy*.5)*.5],1,sw)); I.push(b,b+1,b+2, b,b+2,b+3); });
    const geo=new THREE.BufferGeometry(), F=(v,k)=>new THREE.Float32BufferAttribute(v,k);
    geo.setAttribute("position",F(P,3)); geo.setAttribute("normal",F(NO,3)); geo.setAttribute("color",F(C,3)); geo.setAttribute("corner",F(CO,2)); geo.setAttribute("csz",F(SZ,1)); geo.setAttribute("cuv",F(UV,2)); geo.setAttribute("spr",F(SP,1)); geo.setAttribute("snw",F(SW,1)); geo.setIndex(I); return geo; }
  // シェーダー：カメラからの距離で、その木を この くわしさで描くか決める。かたまりは カメラのほうを向く。雪は 上を向いた所に
  const sgU={uLR:{value:new THREE.Vector2(SG.near,SG.mid)},uSnowT:snowU,uTex:{value:null}};
  function sugiMat(lod){ const m=new THREE.MeshLambertMaterial({vertexColors:true}), keep=["step(dd,r0)","step(r0,dd)*step(dd,r1)","step(r1,dd)*smoothstep(2000.,1100.,dd)"][lod];
    m.onBeforeCompile=sh=>{ Object.assign(sh.uniforms,sgU);
      sh.vertexShader="uniform vec2 uLR;\nattribute vec2 corner;\nattribute float csz;\nattribute vec2 cuv;\nattribute float spr;\nattribute float snw;\nvarying vec2 vCuv;\nvarying float vSpr;\nvarying float vSnw;\nvarying float vNy;\nvarying float vInB;\n"+sh.vertexShader
        .replace("#include <begin_vertex>",`#include <begin_vertex>
        float kp; { vec4 ip=modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.); float hs=fract(sin(dot(ip.xz*.01,vec2(12.9898,78.233)))*43758.5453), dd=distance(ip.xyz,cameraPosition), r0=uLR.x*(.85+.3*hs), r1=uLR.y*(.85+.3*hs);
          kp=${keep}; transformed*=kp; vCuv=cuv; vSpr=spr; vSnw=snw; vNy=normalize(mat3(instanceMatrix)*objectNormal).y; vInB=1.;
          #ifdef USE_INSTANCING_COLOR
          vInB=dot(instanceColor,vec3(.3333));
          #endif
        }`)
        .replace("#include <project_vertex>","vec4 mvPosition=modelViewMatrix*(instanceMatrix*vec4(transformed,1.)); mvPosition.xy+=corner*csz*length(instanceMatrix[0].xyz)*kp; gl_Position=projectionMatrix*mvPosition;");
      sh.fragmentShader="uniform float uSnowT;\nuniform sampler2D uTex;\nvarying vec2 vCuv;\nvarying float vSpr;\nvarying float vSnw;\nvarying float vNy;\nvarying float vInB;\n"+sh.fragmentShader
        .replace("#include <color_fragment>",`#include <color_fragment>
        { float snM=0.; if(vSpr>.5){ vec4 tx=texture2D(uTex,vCuv); if(tx.a<${[.45,.38,.3][lod]}) discard; diffuseColor.rgb*=.22+1.25*tx.r; snM=tx.g/max(tx.a,.01); }
          float s=smoothstep(.25,.75,snM)*vSnw*smoothstep(-.2,.35,vNy)*uSnowT; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.88,.91,.96)*vInB,s); }`); };
    m.customProgramCacheKey=()=>"sugi"+lod; return m; }
  const sgGeo=[[sugiGeo(0,11),sugiGeo(0,23),sugiGeo(0,37)],sugiGeo(1,12),sugiGeo(2,13)], sgMat=[0,1,2].map(sugiMat); sgU.uTex.value=sugiTexture();
  // 1本の木の置き方（向き・はば・高さは 場所から決める）。地面より 0.7m 下から
  const _sq=new THREE.Quaternion(), _ss=new THREE.Vector3(), sgH1=(x,y)=>((x*7.13+y*3.31)%1+1)%1, sgH2=(x,y)=>((x*1.71+y*5.37)%1+1)%1;
  function sgMatrix(x,y,sc,m){ _sq.setFromAxisAngle(UPV,(x*12.9898+y*78.233)%6.2832); const w=sc*(.85+.3*sgH2(x,y)); _ss.set(w,sc*(.85+.35*sgH1(x,y)),w); return m.compose(P3(x,y,-.7),_sq,_ss); }
  // 遠くの形の木（林のまとまり・植えた木）。近く・中くらいは カメラのまわりだけ 別に入れる
  function sgFar(n){ const a=new THREE.InstancedMesh(sgGeo[2],sgMat[2],n); a.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(n*3),3); a.frustumCulled=false; return a; }
  // ===== 植えた木（地図の座標で [x,y,大きさ]）=====
  let treeArr=[]; const _tm=new THREE.Matrix4(), _tc=new THREE.Color();
  const plantIM=sgFar(MAXTREE); plantIM.userData.sg="plant"; plantIM.count=0; plantIM.visible=show3d(); scene.add(plantIM);
  // 冬／写真・エディターの 出入りで：3D の 木・建物・ジャンプ台を 出す／かくす（ふつうの 写真モードは 写真そのまま。木は 林の かたまりと 近くの くわしい 木も）
  function vis3d(){ const on=show3d(); plantIM.visible=on; if(bldMesh) bldMesh.visible=on; jumpG.visible=on; if(!on){ AF.chunks.forEach(c=>{ c.im.visible=false; }); if(XT.n) XT.ch.forEach(t=>{ if(t.im) t.im.visible=false; }); } nearDirty=true; detT=0; needDraw=true; }
  function treesUpd(){ const n=Math.min(MAXTREE,Math.floor(treeArr.length/3)), A=plantIM;
    for(let i=0;i<n;i++){ const x=treeArr[i*3], y=treeArr[i*3+1], k=treeArr[i*3+2]; sgMatrix(x,y,plantOff(x,y)?0:k,_tm); A.setMatrixAt(i,_tm); const lt=.55+.45*litAt(_tm.elements[12],_tm.elements[14]); A.setColorAt(i,_tc.setRGB(lt,lt,lt)); }
    A.count=n; A.instanceMatrix.needsUpdate=true; A.instanceColor.needsUpdate=true; nearDirty=true; shadowLater(); needDraw=true; }
  // ===== 林の木：航空写真で林と分けた所に、自動で植える（近くだけ見せる。遠くは写真の林のまま）=====
  //  コース・リフトの近く、雪をぬった所、「木を消す」でなぞった所には生えない
  const AF={n:0,x:null,y:null,s:null,gone:null,ch:null,li:null,ob:null,grid:new Map(),chunks:[]}; afReady=true;
  // 建物・パーク（台・ジブ・ハーフパイプ）の 上と まわり 2m には 木を 立てない（植えた 木も 林の 木も）
  const inB=(b,X,Z)=>{ const dx=X-b[0], dz=Z-b[1], lx=dx*b[2]-dz*b[3], lz=dx*b[3]+dz*b[2]; return Math.abs(lx)<b[4]+2&&Math.abs(lz)<b[5]+2; },
    inJ=(r,X,Z)=>{ const dx=X-r.x, dz=Z-r.z, u=dx*Math.sin(r.h)+dz*Math.cos(r.h), v=dx*Math.cos(r.h)-dz*Math.sin(r.h); return u>-2&&u<r.J.L+2&&Math.abs(v)<r.J.W/2+2; };
  function inObj(x,y){ const X=(x-W2)*M, Z=(y-H2)*M;
    for(const b of frBld){ const dx=X-b[0], dz=Z-b[1], R=b[4]+b[5]+3; if(dx*dx+dz*dz<R*R&&inB(b,X,Z)) return true; }
    for(const r of pkFoot){ const dx=X-r.x, dz=Z-r.z, R=r.J.L+r.J.W+3; if(dx*dx+dz*dz<R*R&&inJ(r,X,Z)) return true; }
    return false; }
  const plantOff=(x,y)=>onPiste(x,y)||inObj(x,y)||skNear(x,y); // サンキッドの まわりも
  function afObjMark(){ if(!AF.n||!AF.ob) return; AF.ob.fill(0); const mark=(X,Z,R,f)=>{ const cx=X/M+W2, cy=Z/M+H2, rp=R/M;
      for(let gx=Math.floor((cx-rp)/16);gx<=Math.floor((cx+rp)/16);gx++) for(let gy=Math.floor((cy-rp)/16);gy<=Math.floor((cy+rp)/16);gy++){ const a=AF.grid.get(gx+","+gy); if(a) for(const i of a) if(!AF.ob[i]&&f((AF.x[i]-W2)*M,(AF.y[i]-H2)*M)) AF.ob[i]=1; } };
    for(const b of frBld) mark(b[0],b[1],b[4]+b[5]+3,(X,Z)=>inB(b,X,Z)); for(const r of pkFoot) mark(r.x+Math.sin(r.h)*r.J.L/2,r.z+Math.cos(r.h)*r.J.L/2,r.J.L+r.J.W+3,(X,Z)=>inJ(r,X,Z)); }
  // 建てた・置いた・動かした・消した あと（ドラッグ中は 止まってから）：木と かげを 入れなおす
  function objTreesLater(){ clearTimeout(objTT); objTT=setTimeout(()=>{ if(!afReady) return; if(AF.n){ afObjMark(); afAll(); } if(treeArr.length) treesUpd(); shadowLater(); },250); }
  // 木を消した所（絵。1マス＝地図の1px＝約3.9m）。保存は PNG。前の形（丸の一覧）も読める
  const eraseCv=document.createElement("canvas"); eraseCv.width=FW; eraseCv.height=FH; const ectx=eraseCv.getContext("2d",{willReadFrequently:true}); let eraseA=new Uint8Array(FW*FH);
  function eraseRead(x0,y0,w,h){ x0=Math.max(0,Math.floor(x0)); y0=Math.max(0,Math.floor(y0)); w=Math.min(FW-x0,Math.ceil(w)+1); h=Math.min(FH-y0,Math.ceil(h)+1); if(w<=0||h<=0) return;
    const d=ectx.getImageData(x0,y0,w,h).data; for(let j=0;j<h;j++) for(let i=0;i<w;i++) eraseA[(y0+j)*FW+x0+i]=d[(j*w+i)*4+3]; }
  function eraseDot(x,y,r){ ectx.fillStyle="#000"; ectx.beginPath(); ectx.arc(x,y,Math.max(.75,r),0,6.2832); ectx.fill(); eraseRead(x-r-1,y-r-1,2*r+3,2*r+3); }
  function eraseLoad(v,done){ ectx.clearRect(0,0,FW,FH); eraseA=new Uint8Array(FW*FH);
    if(v&&v.e) for(let i=0;i<v.e.length;i+=3) eraseDot(v.e[i],v.e[i+1],v.e[i+2]); // 前の形
    if(v&&v.em){ const im=new Image(); im.onload=()=>{ ectx.drawImage(im,0,0,FW,FH); eraseRead(0,0,FW,FH); if(done) done(); }; im.onerror=()=>{ if(done) done(); }; im.src=v.em; return; }
    if(done) done(); }
  const eraseEmpty=()=>{ for(let i=0;i<eraseA.length;i++) if(eraseA[i]>60) return false; return true; };
  const forestAt=(x,y)=>{ if(!FOR) return 0; const gx=Math.max(0,Math.min(FW-1.001,x-.5)), gy=Math.max(0,Math.min(FH-1.001,y-.5)), i=Math.floor(gx), j=Math.floor(gy), fx=gx-i, fy=gy-j, k=j*FW+i;
    return ((FOR[k]*(1-fx)+FOR[k+1]*fx)*(1-fy)+(FOR[k+FW]*(1-fx)+FOR[k+FW+1]*fx)*fy)/255; };
  // コースの上には木を立てない（片がわ m）：core＝線の近くは必ず、outer＝その外も 開けた所に立つ木は のぞく（林のふちは のこす）
  const clearW=id=>{ const c=course3d(id); if(c&&(c.route||c.lv==="道")) return {core:5,ski:80}; if(id==="sv_gezan") return {core:6,ski:80}; if(id==="centerB") return {core:10,ski:80}; return {core:7,ski:80}; };
  function clearBand(wide,which){ const c=document.createElement("canvas"); c.width=FW; c.height=FH; const x=c.getContext("2d"); x.strokeStyle="#000"; x.lineCap=x.lineJoin="round";
    Object.keys(G.courses).forEach(id=>{ const p=G.courses[id]; if(!p||p.length<2) return; x.lineWidth=(wide?26:2*clearW(id)[which||"core"])/M; x.beginPath(); x.moveTo(p[0][0],p[0][1]); for(const q of p) x.lineTo(q[0],q[1]); x.stroke(); });
    x.lineWidth=(which==="ski"?160:22)/M; Object.values(G.lifts).forEach(ab=>{ x.beginPath(); x.moveTo(ab[0][0],ab[0][1]); x.lineTo(ab[1][0],ab[1][1]); x.stroke(); });
    const d=x.getImageData(0,0,FW,FH).data, m=new Uint8Array(FW*FH); for(let i=0;i<FW*FH;i++) m[i]=d[i*4+3]>60?1:0; return m; }
  let openCache=null;
  function openArea(){ if(openCache) return openCache; const m=new Uint8Array(FW*FH); if(!FOR){ openCache=m; return m; }
    const H1=new Float32Array(FW*FH), R2=2; // 5×5 マス（約20m）の平均（よこ → たて）
    for(let j=0;j<FH;j++){ let s=0; for(let i=-R2;i<=R2;i++) s+=FOR[j*FW+Math.max(0,Math.min(FW-1,i))]; for(let i=0;i<FW;i++){ H1[j*FW+i]=s; const a=Math.min(FW-1,i+R2+1), b=Math.max(0,i-R2); s+=FOR[j*FW+a]-FOR[j*FW+b]; } }
    for(let i=0;i<FW;i++){ let s=0; for(let j=-R2;j<=R2;j++) s+=H1[Math.max(0,Math.min(FH-1,j))*FW+i]; for(let j=0;j<FH;j++){ m[j*FW+i]=s/25/255<.5?1:0; const a=Math.min(FH-1,j+R2+1), b=Math.max(0,j-R2); s+=H1[a*FW+i]-H1[b*FW+i]; } }
    openCache=m; return m; }
  const inErase=(x,y)=>{ const i=Math.floor(x), j=Math.floor(y); return i>=0&&j>=0&&i<FW&&j<FH&&eraseA[j*FW+i]>60; };
  let maskA=null; function maskSnap(){ const d=mctx.getImageData(0,0,gw,gh).data; maskA=new Uint8Array(gw*gh); for(let i=0;i<gw*gh;i++) maskA[i]=d[i*4+3]; }
  function maskRect(X,Y,r){ if(!maskA){ maskSnap(); return; } const x0=Math.max(0,Math.floor((X-r)/G.step)), y0=Math.max(0,Math.floor((Y-r)/G.step)), x1=Math.min(gw,Math.ceil((X+r)/G.step)+1), y1=Math.min(gh,Math.ceil((Y+r)/G.step)+1); if(x1<=x0||y1<=y0) return;
    const w=x1-x0, d=mctx.getImageData(x0,y0,w,y1-y0).data; for(let j=y0;j<y1;j++) for(let i=x0;i<x1;i++) maskA[j*gw+i]=d[((j-y0)*w+(i-x0))*4+3]; }
  const maskAt=(x,y)=>{ if(!maskA) return 0; const i=Math.max(0,Math.min(gw-1,Math.floor(x/G.step))), j=Math.max(0,Math.min(gh-1,Math.floor(y/G.step))); return maskA[j*gw+i]; };
  const afGone=i=>maskAt(AF.x[i],AF.y[i])>110||inErase(AF.x[i],AF.y[i])||(AF.ob!==null&&AF.ob[i]===1)||skNear(AF.x[i],AF.y[i]);
  const _fm=new THREE.Matrix4(), _fc=new THREE.Color();
  function afSet(i){ const ch=AF.chunks[AF.ch[i]], k=AF.li[i];
    if(AF.gone[i]) _fm.makeScale(0,0,0); else sgMatrix(AF.x[i],AF.y[i],AF.s[i],_fm);
    ch.im.setMatrixAt(k,_fm); ch.dirty=true; }
  // ゲレンデの中の 林の地面：木が こんでいる所だけ（木を消したら 雪に）
  //  木の こみぐあい：1本ごとに まわり ±3マス（約12m）へ、まん中ほど重く（ピラミッド形）。少ない所ほど雪（木の影がある）
  let skiM=null, openM=null, treeN=null, floorDirty=false, FORS=null;
  function floorCell(q){ FORT[q]=skiM[q]?(openM[q]?0:Math.round(FORS[q]*Math.max(0,Math.min(1,(treeN[q]-24)/32)))):FOR[q]; }
  function treeMark(i,d){ if(!treeN) return; const x=Math.floor(AF.x[i]), y=Math.floor(AF.y[i]);
    for(let j=Math.max(0,y-3);j<=Math.min(FH-1,y+3);j++) for(let k=Math.max(0,x-3);k<=Math.min(FW-1,x+3);k++){ const q=j*FW+k; treeN[q]+=d*(4-Math.abs(k-x))*(4-Math.abs(j-y)); floorCell(q); } floorDirty=true; }
  function afFlush(){ let ch=false; AF.chunks.forEach(c=>{ if(c.dirty){ c.im.instanceMatrix.needsUpdate=true; c.dirty=false; ch=true; } }); if(floorDirty&&landTex){ landTex.needsUpdate=true; floorDirty=false; }
    if(ch){ nearDirty=true; shadowLater(); } needDraw=true; }
  function afArea(X,Y,r){ if(!AF.n) return; const r2=r*r;
    for(let gx=Math.floor((X-r)/16);gx<=Math.floor((X+r)/16);gx++) for(let gy=Math.floor((Y-r)/16);gy<=Math.floor((Y+r)/16);gy++){ const a=AF.grid.get(gx+","+gy); if(!a) continue;
      for(const i of a){ const dx=AF.x[i]-X, dy=AF.y[i]-Y; if(dx*dx+dy*dy>r2) continue; const g=afGone(i)?1:0; if(g!==AF.gone[i]){ AF.gone[i]=g; afSet(i); treeMark(i,g?-1:1); } } }
    afFlush(); }
  function afAll(){ if(!AF.n) return; maskSnap(); for(let i=0;i<AF.n;i++){ const g=afGone(i)?1:0; if(g!==AF.gone[i]){ AF.gone[i]=g; afSet(i); treeMark(i,g?-1:1); } } afFlush(); }
  function genForest(){ AF.chunks.forEach(c=>{ scene.remove(c.im); c.im.dispose(); }); AF.chunks=[]; AF.grid.clear(); AF.n=0; nearDirty=true; buildPiste(); if(treeArr.length) treesUpd(); if(!FOR) return;
    const R=rng(424242), X=[], Y=[], S=[], C=[];
    if(TRE){ // 航空写真の こずえの場所に（本当に木がある所だけ。コース・リフトの上は のぞく）
      const band=clearBand(false,"core"), ski=clearBand(false,"ski"), open=openArea();
      skiM=FORT?ski:null; openM=open; // 林の地面は、木を立てたあとで決める
      for(let j=0;j<FH;j++) for(let i=0;i<FW;i++){ const k=(j*FW+i)*4, v=TRE[k]; if(!v) continue; const x=i+TRE[k+1]/255, y=j+TRE[k+2]/255, q=Math.floor(y)*FW+Math.floor(x);
        if(band[q]||pisteTreeM[q]||(ski[q]&&(open[q]||forestAt(x,y)<.5))) continue; X.push(x); Y.push(y); S.push(.5+(v-1)/254); C.push(R()); } } // ゲレンデの中は 立てない
    else { const SP=15/M, band=clearBand(true); // 予備：林の地図から（コース・リフトの上は のぞく）
      for(let gy=0;gy<FH;gy+=SP) for(let gx=0;gx<FW;gx+=SP){ const x=gx+R()*SP, y=gy+R()*SP, f=forestAt(x,y), r1=R(), r2=R(), r3=R();
        if(f<.5||r1>Math.min(1,(f-.42)*2.5)||x<2||y<2||x>FW-2||y>FH-2||band[Math.floor(y)*FW+Math.floor(x)]||onPiste(x,y)) continue; X.push(x); Y.push(y); S.push(.85+r2*.5); C.push(r3); } }
    const n=X.length; AF.n=n; AF.x=Float32Array.from(X); AF.y=Float32Array.from(Y); AF.s=Float32Array.from(S); AF.gone=new Uint8Array(n); AF.ch=new Uint16Array(n); AF.li=new Uint32Array(n); AF.c=new Float32Array(n); AF.ob=new Uint8Array(n);
    const CS=128, ncx=Math.ceil(FW/CS), ncy=Math.ceil(FH/CS), lists=[]; for(let i=0;i<ncx*ncy;i++) lists.push([]);
    for(let i=0;i<n;i++){ const ci=Math.min(ncy-1,Math.floor(AF.y[i]/CS))*ncx+Math.min(ncx-1,Math.floor(AF.x[i]/CS)); AF.ch[i]=ci; AF.li[i]=lists[ci].length; lists[ci].push(i);
      const gk=Math.floor(AF.x[i]/16)+","+Math.floor(AF.y[i]/16); let a=AF.grid.get(gk); if(!a) AF.grid.set(gk,a=[]); a.push(i); }
    afObjMark(); maskSnap();
    lists.forEach(L=>{ for(let i=L.length-1;i>0;i--){ const j=Math.floor(R()*(i+1)); [L[i],L[j]]=[L[j],L[i]]; } L.forEach((i,k)=>{ AF.li[i]=k; });
      const im=sgFar(Math.max(1,L.length)); im.count=L.length; im.userData.sg="chunk"; const box=new THREE.Box3(), ch={im,box,dirty:false,n:L.length}; AF.chunks.push(ch);
      L.forEach((i,k)=>{ AF.gone[i]=afGone(i)?1:0; const v=P3(AF.x[i],AF.y[i],0); box.expandByPoint(v); const t=(.78+C[i]*.3)*(.55+.45*litAt(v.x,v.z)); AF.c[i]=t; im.setColorAt(k,_fc.setRGB(t,t,t)); afSet(i); });
      if(!L.length) box.makeEmpty(); else box.expandByScalar(30); im.instanceMatrix.needsUpdate=true; im.instanceColor.needsUpdate=true; im.visible=false; scene.add(im); });
    if(skiM&&FORT&&landTex){ treeN=new Uint16Array(FW*FH); // 見えている木の こみぐあい → 林の地面
      if(!FORS){ FORS=new Uint8Array(FW*FH); for(let j=0;j<FH;j++) for(let i=0;i<FW;i++){ let t=0, c=0; for(let b=-1;b<=1;b++) for(let a=-1;a<=1;a++){ const y=j+b, x=i+a; if(x>=0&&y>=0&&x<FW&&y<FH){ t+=FOR[y*FW+x]; c++; } } FORS[j*FW+i]=t/c; } } // 林らしさを少しなめらかに
      for(let i=0;i<n;i++) if(!AF.gone[i]){ const x=Math.floor(AF.x[i]), y=Math.floor(AF.y[i]); for(let j=Math.max(0,y-3);j<=Math.min(FH-1,y+3);j++) for(let k=Math.max(0,x-3);k<=Math.min(FW-1,x+3);k++) treeN[j*FW+k]+=(4-Math.abs(k-x))*(4-Math.abs(j-y)); }
      for(let q=0;q<FW*FH;q++) floorCell(q); landTex.needsUpdate=true; }
    shadowLater(); needDraw=true; }
  let afT=0; const afLater=()=>{ clearTimeout(afT); afT=setTimeout(genForest,600); };
  // ゲレンデの 絵：木（＋2m）用は 地図の 1px ごと、雪の 見た目用は 2倍の 細かさ
  let pisteTreeM=null; const PSK=2, pisteCv=document.createElement("canvas"); pisteCv.width=FW*PSK; pisteCv.height=FH*PSK;
  const pisteTex=new THREE.DataTexture(new Uint8Array(FW*PSK*FH*PSK),FW*PSK,FH*PSK,THREE.RedFormat); pisteTex.minFilter=pisteTex.magFilter=THREE.LinearFilter;
  function pistePolys(ctx,k,pad){ for(const id in courseObj){ const o=courseObj[id]; if(!o.pw) continue; const sp=o.sp, n=sp.length; ctx.beginPath();
      for(let i=0;i<n;i++){ const q=pAt(sp,i,-(o.pw.L[i]+pad)); i?ctx.lineTo(q[0]*k,q[1]*k):ctx.moveTo(q[0]*k,q[1]*k); }
      for(let i=n-1;i>=0;i--){ const q=pAt(sp,i,o.pw.R[i]+pad); ctx.lineTo(q[0]*k,q[1]*k); } ctx.closePath(); ctx.fill(); } }
  function buildPiste(){ innerU.uPiste.value=pisteTex; const x=pisteCv.getContext("2d",{willReadFrequently:true}); x.clearRect(0,0,pisteCv.width,pisteCv.height); x.fillStyle="#fff"; pistePolys(x,PSK,0);
    const d=x.getImageData(0,0,pisteCv.width,pisteCv.height).data, o=pisteTex.image.data; for(let i=0;i<o.length;i++) o[i]=d[i*4+3]; pisteTex.needsUpdate=true; innerU.uPisteOn.value=1;
    const c=document.createElement("canvas"); c.width=FW; c.height=FH; const y=c.getContext("2d",{willReadFrequently:true}); y.fillStyle="#000"; pistePolys(y,1,2);
    const e=y.getImageData(0,0,FW,FH).data; pisteTreeM=new Uint8Array(FW*FH); for(let i=0;i<FW*FH;i++) pisteTreeM[i]=e[i*4+3]>100?1:0; }
  const onPiste=(x,y)=>{ if(!pisteTreeM) return false; const i=Math.floor(x), j=Math.floor(y); return i>=0&&j>=0&&i<FW&&j<FH&&pisteTreeM[j*FW+i]===1; };
  // 近く・中くらいの木：カメラのまわりの木だけを、くわしい形で入れなおす（近く＝約160m 以内・3しゅるい、中くらい＝約360m 以内）。カメラが 30m・50m 動いたら 入れなおす
  let nearDirty=true;
  const sgSet=(lod,geos,cap,R,mv)=>({R,mv,cap,pos:new THREE.Vector3(1e9,0,0),ims:geos.map(g=>{ const im=new THREE.InstancedMesh(g,sgMat[lod],cap); im.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(cap*3),3); im.count=0; im.frustumCulled=false; im.userData.sg=lod?"mid":"near"; scene.add(im); return im; })});
  const SGS=[sgSet(0,sgGeo[0],1600,SG.near*1.15+45,30),sgSet(1,[sgGeo[1]],6000,SG.mid*1.15+60,50)];
  function setRefresh(S){ const cp=camera.position, nv=S.ims.length, L=S.ims.map(()=>[]); S.pos.copy(cp);
    if(cp.y-hAt(cp.x,cp.z)<S.R+40){ const R2=S.R*S.R, cx=cp.x/M+W2, cy=cp.z/M+H2, rp=S.R/M;
      if(show3d()&&AF.n) for(let gx=Math.floor((cx-rp)/16);gx<=Math.floor((cx+rp)/16);gx++) for(let gy=Math.floor((cy-rp)/16);gy<=Math.floor((cy+rp)/16);gy++){ const a=AF.grid.get(gx+","+gy); if(!a) continue;
        for(const i of a){ if(AF.gone[i]) continue; const dx=(AF.x[i]-cx)*M, dz=(AF.y[i]-cy)*M; if(dx*dx+dz*dz<R2) L[i%nv].push(i); } }
      if(show3d()&&XT.n) xtEach(cx,cy,rp,p=>{ const dx=(XT.x[p]-cx)*M, dz=(XT.y[p]-cy)*M; if(dx*dx+dz*dz<R2) L[p%nv].push(XOFF+p); }); // まわりの スキー場の 木
      const np=show3d()?Math.min(MAXTREE,Math.floor(treeArr.length/3)):0; for(let i=0;i<np;i++){ const dx=(treeArr[i*3]-cx)*M, dz=(treeArr[i*3+1]-cy)*M; if(dx*dx+dz*dz<R2&&!plantOff(treeArr[i*3],treeArr[i*3+1])) L[i%nv].push(-1-i); } }
    L.forEach((list,v)=>{ const im=S.ims[v], n=Math.min(S.cap,list.length);
      for(let k=0;k<n;k++){ const i=list[k]; let t;
        if(i>=XOFF){ const p=i-XOFF; sgMatrix(XT.x[p],XT.y[p],XT.s[p],_tm); t=XT.c[p]; } else if(i>=0){ sgMatrix(AF.x[i],AF.y[i],AF.s[i],_tm); t=AF.c[i]; } else { const q=(-1-i)*3; sgMatrix(treeArr[q],treeArr[q+1],treeArr[q+2],_tm); t=.55+.45*litAt(_tm.elements[12],_tm.elements[14]); }
        im.setMatrixAt(k,_tm); im.setColorAt(k,_tc.setRGB(t,t,t)); }
      if(n||im.count){ im.count=n; im.instanceMatrix.needsUpdate=true; im.instanceColor.needsUpdate=true; } }); }
  function setsUpdate(){ const cp=camera.position; for(const S of SGS) if(nearDirty||cp.distanceToSquared(S.pos)>S.mv*S.mv) setRefresh(S); nearDirty=false; }
  // 木の影：日と反対へ のびる しずく形（幹の細い影＋葉の影）。地面の かたむきに合わせる。地図の3倍（1こ 約1.3m）の絵にかいて、地形の色の計算で 日の光を弱める
  const TSK=3, TSW=FW*TSK, TSH=FH*TSK; let tsCv=null, tsTex=null, shT=0, shGen=0;
  if(FOR){ tsTex=new THREE.DataTexture(new Uint8Array(TSW*TSH),TSW,TSH,THREE.RedFormat); tsTex.generateMipmaps=true; tsTex.minFilter=THREE.LinearMipmapLinearFilter; tsTex.magFilter=THREE.LinearFilter; innerU.uTSh.value=tsTex; }
  function shadowLater(){ clearTimeout(shT); shT=setTimeout(drawShadows,450); }
  // 少しずつ（3,000本ずつ）描いて、とちゅうで画面が止まらないように。描きおわってから 地形に わたす
  // 建てた 建物と ジャンプ台の かげ（元からの 建物は 写真に かげが 写っている）
  function objShadows(x,k){ const poly=pts=>{ x.beginPath(); pts.forEach((q,i)=>i?x.lineTo(q[0],q[1]):x.moveTo(q[0],q[1])); x.closePath(); x.fill(); };
    const sunOff=(wx,wz)=>{ const gx=(hAt(wx+2,wz)-hAt(wx-2,wz))/4, gz=(hAt(wx,wz+2)-hAt(wx,wz-2))/4, D=Math.max(.12,SHV.y-(gx*SHV.x+gz*SHV.z)); return [-SHV.x/D*k,-SHV.z/D*k]; };
    const T=(wx,wz,hh,o)=>[(wx/M+W2)*TSK+o[0]*hh,(wz/M+H2)*TSK+o[1]*hh];
    for(const r of jmpCur){ const J=r.J, fx=Math.sin(r.h), fz=Math.cos(r.h), lx=Math.cos(r.h), lz=-Math.sin(r.h), o=sunOff(r.x+fx*J.L/2,r.z+fz*J.L/2), P=(u,v,hh)=>T(r.x+fx*u+lx*v,r.z+fz*u+lz*v,hh,o), pts=[P(0,-J.W/2,0)];
      for(let i=1;i<=8;i++){ const u=J.L*i/8; pts.push(P(u,-J.W/2,jProf(u,J))); } for(let i=8;i>=1;i--){ const u=J.L*i/8; pts.push(P(u,J.W/2,jProf(u,J))); } pts.push(P(0,J.W/2,0)); poly(pts); }
    for(const r of wedCur){ const J=r.J, fx=Math.sin(r.h), fz=Math.cos(r.h), lx=Math.cos(r.h), lz=-Math.sin(r.h), o=sunOff(r.x+fx*J.L/2,r.z+fz*J.L/2), P=(u,v,hh)=>T(r.x+fx*u+lx*v,r.z+fz*u+lz*v,hh,o), pf=u=>J.H*ss3(u/(J.L*r.dk)), pts=[P(0,-J.W/2,0)]; // ジブの 入口の 坂
      for(let i=1;i<=8;i++){ const u=J.L*i/8; pts.push(P(u,-J.W/2,pf(u))); } for(let i=8;i>=1;i--){ const u=J.L*i/8; pts.push(P(u,J.W/2,pf(u))); } pts.push(P(0,J.W/2,0)); poly(pts);
      const b=r.jib, q=b.q, o2=sunOff(b.sx+b.fx*q.Lj/2,b.sz+b.fz*q.Lj/2), R=(u,v)=>{ const x0=b.sx+b.fx*u+b.lx*v, z0=b.sz+b.fz*u+b.lz*v; return T(x0,z0,Math.max(0,jibTop(b,u)[0]-hAt(x0,z0)),o2); };
      if(q.box){ const w=q.wb/2, a=[]; for(let i=0;i<=6;i++) a.push(R(q.Lj*i/6,-w)); for(let i=6;i>=0;i--) a.push(R(q.Lj*i/6,w)); poly(a); } // ボックス
      else { x.save(); x.lineWidth=Math.max(.8,.09*k); x.beginPath(); for(let i=0;i<=12;i++){ const p=R(q.Lj*i/12,0); i?x.lineTo(p[0],p[1]):x.moveTo(p[0],p[1]); } x.stroke(); x.restore(); } } // レール
    bldCur.forEach(([bx,by,L,W,a,,ref])=>{ if(typeof ref!=="string") return; const c=P3(bx,by,0), ca=Math.cos(-a), sa=Math.sin(-a), area=L*W, hs=(area>300?7.4:(area>110?5.8:3.4))+.6*W/2*Math.tan(.42), o=sunOff(c.x,c.z);
      const B=[[1,1],[1,-1],[-1,-1],[-1,1]].map(([u,v])=>{ const lx=u*L/2, lz=v*W/2; return [c.x+lx*ca+lz*sa,c.z-lx*sa+lz*ca]; }), lo=B.map(q=>T(q[0],q[1],0,o)), hi=B.map(q=>T(q[0],q[1],hs,o));
      poly(lo); poly(hi); for(let i=0;i<4;i++){ const j=(i+1)%4; poly([lo[i],lo[j],hi[j],hi[i]]); } }); }
  function drawShadows(){ if(!tsTex) return; if(!tsCv){ tsCv=document.createElement("canvas"); tsCv.width=TSW; tsCv.height=TSH; }
    const gen=++shGen, x=tsCv.getContext("2d",{willReadFrequently:true}), k=TSK/M; x.clearRect(0,0,TSW,TSH); x.fillStyle=x.strokeStyle="#000"; x.lineCap="round"; x.lineWidth=Math.max(.7,.55*k);
    const one=(mx,my,sc)=>{ const sx=sc*(.85+.3*sgH2(mx,my)), sy=sc*(.85+.35*sgH1(mx,my)), wx=(mx-W2)*M, wz=(my-H2)*M, gx=(hAt(wx+2,wz)-hAt(wx-2,wz))/4, gz=(hAt(wx,wz+2)-hAt(wx,wz-2))/4;
      const D=Math.max(.12,SHV.y-(gx*SHV.x+gz*SHV.z)), ox=-SHV.x/D*k, oz=-SHV.z/D*k, bx=mx*TSK, bz=my*TSK, h=SG.H*sy-.7, cb=SG.cb*SG.H*sy-.7, yw=cb+.12*(h-cb), rr=SG.rm*SG.H*sx*k;
      const c1x=bx+ox*yw, c1z=bz+oz*yw, c2x=bx+ox*h, c2z=bz+oz*h, dx=c2x-c1x, dz=c2z-c1z, d=Math.hypot(dx,dz);
      x.beginPath(); x.moveTo(bx,bz); x.lineTo(bx+ox*cb,bz+oz*cb); x.stroke(); x.beginPath();
      if(d<=rr) x.arc(c1x,c1z,rr,0,6.2832); else { const ph=Math.atan2(dz,dx), al=Math.acos(rr/d); x.moveTo(c2x,c2z); x.arc(c1x,c1z,rr,ph+al,ph+6.2832-al); x.closePath(); } x.fill(); };
    const L=[]; for(let i=0;i<AF.n;i++) if(!AF.gone[i]) L.push(AF.x[i],AF.y[i],AF.s[i]); for(let i=0;i+2<treeArr.length;i+=3) if(!plantOff(treeArr[i],treeArr[i+1])) L.push(treeArr[i],treeArr[i+1],treeArr[i+2]);
    let p=0; const step=()=>{ if(gen!==shGen) return; const e=Math.min(L.length,p+9000); for(;p<e;p+=3) one(L[p],L[p+1],L[p+2]); if(p<L.length){ setTimeout(step,0); return; }
      objShadows(x,k); const d=x.getImageData(0,0,TSW,TSH).data, o=tsTex.image.data; for(let i=0;i<o.length;i++) o[i]=d[i*4+3]; tsTex.needsUpdate=true; innerU.uTShOn.value=1; needDraw=true; };
    step(); }

  // 文字（画面の上に重ねる）
  const lab=$("#m3dLabels"); lab.innerHTML="";
  const mk=(t,cls)=>{ const d=document.createElement("div"); d.className="m3d-lab "+(cls||""); d.textContent=t; lab.appendChild(d); return d; };
  const rnd10=v=>Math.round(v/10)*10, mk2=G.marks;
  const LABELS=[
    {d:mk(`山頂 ${rnd10(elev(...mk2.summit)).toLocaleString()}m`),p:P3(...mk2.summit,22)},
    {d:mk("カフェテリア"),p:P3(...mk2.cafe,14)},
    {d:mk("オープンバーン"),p:P3(...mk2.open,16)},
    {d:mk(`ふもと ${rnd10(elev(...mk2.base)).toLocaleString()}m`),p:P3(...mk2.base,14)},
    {d:mk("鉢伏山 1,221m","peak"),p:P3(...mk2.hachibuse,30)},
    {d:mk("スカイバレイ側","sv"),p:P3(...mk2.sv,24)},
  ];
  if(mk2.svbase) LABELS.push({d:mk("スカイバレイのふもと"),p:P3(...mk2.svbase,14)});
  LIFTS3D.forEach(Lf=>{ const o=liftObj[Lf.id]; if(!o) return; const m=o.curve.getPoint(.5); LABELS.push({d:mk(String(Lf.n||Lf.ch),"lift"+(Lf.n?"":" sv")),p:m.clone().add(new THREE.Vector3(0,10,0)),lift:Lf.id}); });
  const selLab=mk("","sel"); selLab.hidden=true; let selP=null, selP2=null; const compass=$("#m3dCompass");
  // 画面の上で、いつも同じ大きさ（px）に見える丸
  function pxSize(sp,px){ sp.userData.px=px; const v=px*LK.value; sp.scale.set(v,v,1); }
  // 滑る人（どの距離でも同じ大きさで見える点）
  const dot=(col)=>{ const c=document.createElement("canvas"); c.width=c.height=64; const x=c.getContext("2d"); x.beginPath(); x.arc(32,32,24,0,6.283); x.fillStyle="#fff"; x.fill(); x.beginPath(); x.arc(32,32,17,0,6.283); x.fillStyle=col; x.fill();
    const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; const s=new THREE.Sprite(new THREE.SpriteMaterial({map:t,depthTest:false,sizeAttenuation:false})); pxSize(s,20); s.renderOrder=10; s.visible=false; scene.add(s); return s; };
  const skier=dot("#ff4d4f"), rider=dot("#2a7bd6");
  // いまここ（GPS。v726〜）：青い 点（どの 距離でも 同じ 大きさ）と、位置の ずれの 輪（地面に そわせる）。山の 向こうでも 見える
  const HERE={on:false,mx:0,my:0,acc:0,dot:null,disc:null,edge:null}, hereSp=[], HN=40;
  function hereMk(){ if(HERE.dot) return;
    const c=document.createElement("canvas"); c.width=c.height=64; const x=c.getContext("2d");
    x.beginPath(); x.arc(32,32,30,0,6.283); x.fillStyle="rgba(8,30,70,.25)"; x.fill();
    x.beginPath(); x.arc(32,32,27,0,6.283); x.fillStyle="#fff"; x.fill();
    x.beginPath(); x.arc(32,32,19,0,6.283); x.fillStyle="#1a73e8"; x.fill();
    const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace;
    const s=new THREE.Sprite(new THREE.SpriteMaterial({map:t,depthTest:false,depthWrite:false,sizeAttenuation:false})); pxSize(s,22); s.renderOrder=13; s.visible=false; scene.add(s); hereSp.push(s); HERE.dot=s;
    const g=new THREE.BufferGeometry(), ix=[]; g.setAttribute("position",new THREE.BufferAttribute(new Float32Array((HN*2+1)*3),3));
    for(let i=0;i<HN;i++){ const j=(i+1)%HN; ix.push(0,1+i,1+j, 1+i,1+HN+i,1+j, 1+j,1+HN+i,1+HN+j); } g.setIndex(ix);
    HERE.disc=new THREE.Mesh(g,new THREE.MeshBasicMaterial({color:0x1a73e8,transparent:true,opacity:.17,depthTest:false,depthWrite:false,side:THREE.DoubleSide}));
    const e=new THREE.BufferGeometry(); e.setAttribute("position",new THREE.BufferAttribute(new Float32Array(HN*3),3));
    HERE.edge=new THREE.LineLoop(e,new THREE.LineBasicMaterial({color:0x1a73e8,transparent:true,opacity:.6,depthTest:false,depthWrite:false}));
    for(const m of [HERE.disc,HERE.edge]){ m.frustumCulled=false; m.renderOrder=12; m.visible=false; scene.add(m); } }
  function hereVis(){ if(!HERE.dot) return; const v=HERE.on&&!follow&&!FR.on&&!RPL.on; if(HERE.dot.visible!==v) needDraw=true; HERE.dot.visible=v; HERE.disc.visible=HERE.edge.visible=v&&HERE.acc>0; }
  function here(mx,my,acc){ hereMk(); Object.assign(HERE,{on:true,mx,my,acc:acc||0});
    const p=P3(mx,my,0), r=Math.max(4,Math.min(250,acc||0))/M, A=HERE.disc.geometry.attributes.position, E=HERE.edge.geometry.attributes.position; // r：地図の px
    HERE.dot.position.set(p.x,p.y+3,p.z); A.setXYZ(0,p.x,p.y+1,p.z);
    for(let i=0;i<HN;i++){ const a=i/HN*Math.PI*2, cx=Math.cos(a)*r, cy=Math.sin(a)*r, q1=P3(mx+cx*.5,my+cy*.5,1), q2=P3(mx+cx,my+cy,1); A.setXYZ(1+i,q1.x,q1.y,q1.z); A.setXYZ(1+HN+i,q2.x,q2.y,q2.z); E.setXYZ(i,q2.x,q2.y,q2.z); }
    A.needsUpdate=E.needsUpdate=true; hereVis(); needDraw=true; }
  function hereOff(){ HERE.on=false; hereVis(); needDraw=true; }
  function hereFocus(id,ms){ if(!HERE.on||FR.on) return; if(follow) endFollow(); const A=id?azOf(id):AZ; flyTo(aimAt(P3(HERE.mx,HERE.my,0),640,A,.95),640,A,.95,ms); }
  // ===== スキー板・スノーボード・ブーツ・ビンディング（目線の 足もと と、後ろから見る人で 共通）=====
  const GK=(()=>{
    const std=(h,r,m,map)=>new THREE.MeshStandardMaterial({color:new THREE.Color(h),roughness:r,metalness:m||0,map:map||null});
    const texOf=(w,h,draw)=>{ const c=document.createElement("canvas"); c.width=w; c.height=h; draw(c.getContext("2d"),w,h); const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; t.anisotropy=Math.min(8,ANISO); return t; };
    // 板の 上の 絵（絵の 上＝板の 先）
    //  v731：地の 色を 設定で かえられる（c＝[グラデーションの 色…, 帯, 白い 所]。はじめの 色は いつもの 絵を そのまま 使う）
    const skiDraw=c=>(x,w,h)=>{ const g=x.createLinearGradient(0,0,0,h); g.addColorStop(0,c[0]); g.addColorStop(.18,c[1]); g.addColorStop(.55,c[2]); g.addColorStop(.9,c[3]); g.addColorStop(1,c[4]); x.fillStyle=g; x.fillRect(0,0,w,h);
      x.fillStyle=c[5]; x.beginPath(); x.moveTo(0,h*.55); x.lineTo(w,h*.47); x.lineTo(w,h*.53); x.lineTo(0,h*.61); x.fill();
      x.fillStyle=c[6]; x.fillRect(w*.42,h*.62,w*.16,h*.3); x.fillRect(0,h*.07,w,h*.008);
      x.save(); x.translate(w*.5,h*.28); x.rotate(-Math.PI/2); x.fillStyle=c[6]; x.font="900 24px sans-serif"; x.textAlign="center"; x.textBaseline="middle"; x.fillText("TOHACHI",0,0); x.restore();
      x.fillStyle="#c9ced6"; x.fillRect(0,0,w,7); x.fillRect(0,h-6,w,6); };
    const boardDraw=c=>(x,w,h)=>{ const g=x.createLinearGradient(0,0,0,h); g.addColorStop(0,c[0]); g.addColorStop(.5,c[1]); g.addColorStop(1,c[0]); x.fillStyle=g; x.fillRect(0,0,w,h);
      x.fillStyle=c[2]; x.beginPath(); x.moveTo(0,h*.2); x.bezierCurveTo(w*.9,h*.3,w*.1,h*.7,w,h*.82); x.lineTo(w,h*.9); x.bezierCurveTo(0,h*.78,w*.8,h*.4,0,h*.28); x.fill();
      x.save(); x.translate(w*.5,h*.58); x.rotate(-Math.PI/2); x.fillStyle=c[3]; x.font="900 34px sans-serif"; x.textAlign="center"; x.textBaseline="middle"; x.fillText("HACHIBUSE",0,0); x.restore(); };
    const skiTop=texOf(64,512,skiDraw(["#7a1d17","#c8302a","#d9402f","#a92620","#5c1612","#17181c","#f2efe8"])), boardTop=texOf(128,512,boardDraw(["#0f1830","#1d2a48","#2aa6a0","#e9e6df"]));
    const rgbOf=h=>{ const n=parseInt(h.slice(1),16); return [n>>16&255,n>>8&255,n&255]; }, lumOf=h=>{ const c=rgbOf(h); return (.299*c[0]+.587*c[1]+.114*c[2])/255; };
    const shd=(h,k)=>"rgb("+rgbOf(h).map(v=>Math.round(k<0?v*(1+k):v+(255-v)*k)).join(",")+")"; // k＜0：暗く、k＞0：明るく
    function skiTex(h){ if(h.toLowerCase()==="#c8302a") return skiTop; const L=lumOf(h), t=texOf(64,512,skiDraw([shd(h,-.39),h,shd(h,.1),shd(h,-.16),shd(h,-.54),L<.16?"#d6d8dc":"#17181c",L>.62?"#1d1e22":"#f2efe8"])); t.userData.own=1; return t; }
    function boardTex(h){ if(h.toLowerCase()==="#1d2a48") return boardTop; const L=lumOf(h), t=texOf(128,512,boardDraw([shd(h,-.45),h,"#2aa6a0",L>.62?"#1d1e22":"#e9e6df"])); t.userData.own=1; return t; }
    const mSide=std(0x2a2c31,.45), mEdge=std(0xc6ccd4,.28,.85), mBase=std(0x141518,.35);
    // 板の 形：rows＝{z, w（はば）, y（そり）, th（あつさ）}。上・横・金属の エッジ・下 を 別の 頂点で（角を はっきり）
    function plank(rows,topMat){ const P=[], UV=[], I=[], grp=[];
      const strip=(fn,m)=>{ const st=I.length, b=P.length/3; let k=0; rows.forEach(r=>{ const pts=fn(r); k=pts.length; pts.forEach(v=>{ P.push(v[0],v[1],v[2]); UV.push(v[3],r.v); }); });
        for(let i=0;i<rows.length-1;i++) for(let j=0;j<k-1;j++){ const a=b+i*k+j, c=a+k; I.push(a,c,a+1, a+1,c,c+1); } grp.push([st,I.length-st,m]); };
      strip(r=>{ const o=[]; for(let j=0;j<=4;j++){ const s=j/4, cr=.0025*Math.sin(Math.PI*s); o.push([r.w*(s-.5),r.y+r.th+cr,r.z,s]); } return o; },0); // 上（少し ふくらむ）
      strip(r=>[[r.w/2,r.y+r.th,r.z,0],[r.w/2,r.y+.003,r.z,1]],1); strip(r=>[[-r.w/2,r.y+.003,r.z,0],[-r.w/2,r.y+r.th,r.z,1]],1);
      strip(r=>[[r.w/2,r.y+.003,r.z,0],[r.w/2,r.y,r.z,1]],2); strip(r=>[[-r.w/2,r.y,r.z,0],[-r.w/2,r.y+.003,r.z,1]],2);
      strip(r=>[[r.w/2,r.y,r.z,0],[-r.w/2,r.y,r.z,1]],3);
      const g=new THREE.BufferGeometry(); g.setAttribute("position",new THREE.Float32BufferAttribute(P,3)); g.setAttribute("uv",new THREE.Float32BufferAttribute(UV,2)); g.setIndex(I);
      grp.forEach(([s,c,m])=>g.addGroup(s,c,m)); g.computeVertexNormals();
      const mesh=new THREE.Mesh(g,[topMat,mSide,mEdge,mBase]); mesh.frustumCulled=false; return mesh; }
    // スキー板：長さ L。先 12.2cm・まん中 8.4cm・後ろ 10.8cm。先は 丸く そり上がり、後ろも 少し
    function ski(L){ const N=56, rows=[]; for(let i=0;i<=N;i++){ const u=i/N, z=-L/2+L*u, t=z/(L/2);
        let w=t>0?.084+(.122-.084)*t*t:.084+(.108-.084)*t*t; const tu=(u-.9)/.1, tl=(.045-u)/.045;
        if(tu>0) w*=Math.sqrt(Math.max(0,1-tu*tu))*.96+.04; if(tl>0) w*=Math.sqrt(Math.max(0,1-tl*tl))*.85+.15;
        const y=u>.8?.07*Math.pow((u-.8)/.2,2):(u<.07?.025*Math.pow((.07-u)/.07,2):0), th=.007+.012*Math.sin(Math.PI*Math.min(1,Math.max(0,(u-.03)/.94)));
        rows.push({z,w,y,th,v:u}); }
      return plank(rows,std(0xffffff,.3,.12,skiTop)); }
    // スノーボード：長さ 1.55m、まん中 25cm、先と後ろ 29cm、両はしが 丸く そり上がる
    function board(){ const N=60, H=.775, rows=[]; for(let i=0;i<=N;i++){ const u=i/N, z=-H+2*H*u, a=Math.abs(z);
        let w=.25+(.29-.25)*Math.min(1,(a/.6)**2); const e=(a-.6)/(H-.6); if(e>0) w=.29*Math.sqrt(Math.max(0,1-e*e))*.97+.008;
        const y=a>.52?.065*Math.pow((a-.52)/(H-.52),1.8):0; rows.push({z,w,y,th:.012,v:u}); }
      return plank(rows,std(0xffffff,.35,.1,boardTop)); }
    // スキーの ビンディング（板の 上、まん中）
    function skiBinding(){ const g=new THREE.Group(), mBk=std(0x1b1c20,.45,.1), mWh=std(0xebeae6,.32), mRd=std(0xc8312a,.4), mMt=std(0xb9bfc7,.28,.8);
      const bx=(m,p,s,r)=>{ const k=new THREE.Mesh(BX,m); k.position.set(...p); k.scale.set(...s); if(r) k.rotation.set(...r); k.frustumCulled=false; g.add(k); return k; };
      bx(mBk,[0,.026,0],[.07,.012,.62]); bx(mWh,[0,.05,.19],[.074,.036,.075]); bx(mBk,[0,.06,.226],[.06,.024,.022]); bx(mMt,[0,.072,.2],[.05,.006,.04]);
      bx(mWh,[0,.055,-.19],[.076,.048,.1]); bx(mRd,[0,.085,-.21],[.05,.018,.08],[-.25,0,0]); bx(mBk,[0,.04,-.255],[.07,.03,.03]);
      for(const s of [-1,1]) bx(mMt,[s*.048,.034,-.11],[.006,.006,.12],[.35,0,0]);
      return g; }
    // スキーブーツ（つま先が +z）
    //  足首から 上（すねを つつむ 筒・上の ベルト・上の バックル）は 足首の ちょうつがい（cuff）で 曲がり、すねと いっしょに 動く（r0＝まっすぐの ときの 筒の 向き）。
    //  bt＝ブーツが 曲がれる はんい（前へ f0〜f1、横へ ±s。rad）。スキーの ブーツは かたいので 前へ 約7〜34°、横へ 約6°
    function skiBoot(shellC,toeOnly){ const g=new THREE.Group(), mS=std(shellC,.28,.05), mBk=std(0x1d1e22,.5), mMt=std(0xc4c9d0,.25,.8), mL=std(0x2b2d33,.6); g.userData.shell=mS; // 殻の 色は 設定で かわる
      const add=(geo,m,p,r,s,par)=>{ const k=new THREE.Mesh(geo,m); k.position.set(...p); if(r) k.rotation.set(...r); if(s) k.scale.set(...s); k.frustumCulled=false; (par||g).add(k); return k; };
      add(BX,mBk,[0,.075,0],null,[.1,.03,.31]);
      add(new THREE.CapsuleGeometry(.052,.19,4,12),mS,[0,.125,.01],[Math.PI/2,0,0],[1,1.12,.95]); if(toeOnly) return g;
      const c=new THREE.Group(), P=[0,.12,-.092], cp=(x,y,z)=>[x-P[0],y-P[1],z-P[2]]; c.position.set(...P); g.add(c); // P＝足首（筒の 中心線の 上。すねは ここから）
      add(new THREE.CylinderGeometry(.064,.07,.24,14),mS,cp(0,.265,-.05),[.28,0,0],null,c);
      add(new THREE.CylinderGeometry(.06,.064,.06,14),mL,cp(0,.4,-.085),[.28,0,0],null,c);
      for(let k=0;k<4;k++) add(BX,mMt,k?cp(.066,.14+k*.065,.03-k*.04):[.066,.14,.03],[.28,0,0],[.014,.014,.05],k?c:g);
      g.userData.cuff=c; g.userData.r0=new THREE.Vector3(0,Math.cos(.28),Math.sin(.28)); g.userData.bt={fw:[0,0,1],f0:.12,f1:.6,s:.1};
      return g; }
    // スノーボードの ビンディング（つま先が -x）：台・ハイバック・2本の ストラップ
    function boardBinding(){ const g=new THREE.Group(), mBk=std(0x16171a,.5), mT=std(0x2aa6a0,.45), mMt=std(0xb9bfc7,.3,.8);
      const add=(geo,m,p,r,s)=>{ const k=new THREE.Mesh(geo,m); k.position.set(...p); if(r) k.rotation.set(...r); if(s) k.scale.set(...s); k.frustumCulled=false; g.add(k); return k; };
      add(new THREE.CylinderGeometry(.065,.065,.01,20),mMt,[0,.017,0]); add(BX,mBk,[0,.028,0],null,[.27,.014,.12]);
      add(new THREE.CylinderGeometry(.078,.078,.23,16,1,true,0,Math.PI),mBk,[.06,.15,0],[0,0,.22]);          // ハイバック（かかとの 後ろ）
      add(new THREE.TorusGeometry(.068,.014,6,14,Math.PI),mT,[-.01,.085,0],[0,Math.PI/2,0]);                    // 足首の ストラップ
      add(new THREE.TorusGeometry(.055,.011,6,14,Math.PI),mBk,[-.11,.05,0],[0,Math.PI/2,0]);                    // つま先の ストラップ
      return g; }
    // スノーボードの ブーツ（やわらかい。つま先が -x）
    //  足首から 上は 足首で 曲がる（やわらかい ブーツ）。前へは 約6〜43°（うしろは ハイバックで 止まる）、横へ 約15°
    function boardBoot(toeOnly){ const g=new THREE.Group(), mB=std(0x3a3f47,.78), mBk=std(0x16171a,.6), mL=std(0xd8d4c8,.7); g.userData.shell=mB; // 色は 設定で かわる
      const add=(geo,m,p,r,s,par)=>{ const k=new THREE.Mesh(geo,m); k.position.set(...p); if(r) k.rotation.set(...r); if(s) k.scale.set(...s); k.frustumCulled=false; (par||g).add(k); return k; };
      add(BX,mBk,[-.02,.042,0],null,[.3,.024,.112]); add(new THREE.CapsuleGeometry(.054,.17,4,12),mB,[-.02,.085,0],[0,0,Math.PI/2],[1.1,1,1]); if(toeOnly) return g;
      const c=new THREE.Group(); c.position.set(.062,.106,0); g.add(c); // 足首（筒の 中心線の 上。すねは ここから）
      add(new THREE.CylinderGeometry(.064,.07,.21,14),mB,[-.017,.094,0],[0,0,.18],null,c); add(BX,mL,[-.07,.094,0],[0,0,.18],[.012,.15,.05],c);
      g.userData.cuff=c; g.userData.r0=new THREE.Vector3(-Math.sin(.18),Math.cos(.18),0); g.userData.bt={fw:[-1,0,0],f0:.1,f1:.9,s:.26};
      return g; }
    return {std,ski,board,skiBinding,skiBoot,boardBinding,boardBoot,skiTex,boardTex}; })();
  // ===== すべる 向き・目線の 高さ・人の 影 =====
  const skFwd=new THREE.Vector3(0,0,1); // すべる 向き（目線の かたむき・速さの 演出）
  let gear=store.get("povGear",0)===1?1:0; // 0＝スキー、1＝スノーボード
  const EYE=1.6, EYE_P=.19; // 目線の 目の 高さ（ひざを 曲げた 構えで 雪から 約1.6m）と、坂に そった 向きより 下を 見る 角度（tan 約11°）
  // 影の 絵：足もと（下の はし）が いちばん こく、先へ いくほど うすく ぼやける 人の 影（形が 決まった 人の 影は 姿勢が 変わらず 不自然なので 使わない）。
  //  ぼかしは 1点ずつ 計算する（canvas の filter（ぼかし）は iPhone の Safari などで 効かず、ふちの くっきりした 細長い 形が スキー板の 影の ように 見えた）
  const meTex=[0,1].map(bd=>{ const W=64, H=256, cv=document.createElement("canvas"); cv.width=W; cv.height=H; const x=cv.getContext("2d"), im=x.createImageData(W,H), d=im.data;
    const ss=(a,b,t)=>{ t=Math.max(0,Math.min(1,(t-a)/(b-a))); return t*t*(3-2*t); }, s0=bd?.19:.13; // 足もとの はば（スノボは 横向きの 足で 広い）
    for(let j=0;j<H;j++){ const v=1-j/(H-1); // 0＝足もと（絵の 下）→ 1＝影の 先
      const sg=s0+(.16-s0)*ss(0,.35,v)-.06*ss(.62,1,v), A=ss(0,.05,v)*(1-ss(.45,1,v))*(.8+.2*(1-ss(0,.3,v))); // はば（足もと → 体 → 頭）・こさ
      for(let i=0;i<W;i++){ const u=(i+.5)/W-.5, k=(j*W+i)*4; d[k]=d[k+1]=d[k+2]=255; d[k+3]=Math.round(255*Math.min(1,A*Math.exp(-u*u/(2*sg*sg)))); } }
    x.putImageData(im,0,0); return new THREE.CanvasTexture(cv); });
  // 影は 雪から 少し 上（6cm）に あるので、そのままだと 板・ブーツ・人の 上にも 重なって 描かれる（板の 上に 細長い 影が のる）。
  //  人と 道具を 描いた 所に 印（ステンシル 254。コースの 帯は 1〜252 を 使う）を つけ、影は 印の ない 所だけに 描く
  const SHM=254, shMask=o=>o.traverse(m=>{ if(!m.isMesh) return; (Array.isArray(m.material)?m.material:[m.material]).forEach(t=>{ t.stencilWrite=true; t.stencilRef=SHM; t.stencilFunc=THREE.AlwaysStencilFunc; t.stencilZPass=THREE.ReplaceStencilOp; }); }),
    shUnder=t=>{ t.stencilWrite=true; t.stencilRef=SHM; t.stencilFunc=THREE.NotEqualStencilFunc; t.stencilWriteMask=0; return t; };
  // 後ろから 見る 人の 影：日と 反対へ のびる 人の 形の 影と、足もとの うすい 影（雪の 形に そう。とんでいる 間も 雪の 上）
  const rSh=(()=>{ const g=new THREE.BufferGeometry(), uv=[], idx=[]; g.setAttribute("position",new THREE.Float32BufferAttribute(new Float32Array(14*3),3));
    for(let j=0;j<7;j++){ uv.push(0,j/6,1,j/6); if(j<6){ const a=j*2; idx.push(a,a+1,a+2, a+1,a+3,a+2); } } g.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2)); g.setIndex(idx);
    const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({map:meTex[gear],color:0x0e1822,transparent:true,opacity:.34,depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4}));
    m.frustumCulled=false; m.visible=false; m.renderOrder=1; scene.add(m); return m; })();
  const rBlob=(()=>{ const g=new THREE.BufferGeometry(), uv=[], idx=[]; g.setAttribute("position",new THREE.Float32BufferAttribute(new Float32Array(9*3),3));
    for(let j=0;j<3;j++) for(let i=0;i<3;i++){ uv.push(i/2,j/2); if(i<2&&j<2){ const a=j*3+i; idx.push(a,a+3,a+1, a+1,a+3,a+4); } } g.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2)); g.setIndex(idx);
    const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({map:shMatB.map,color:0x0e1822,transparent:true,opacity:.7,depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-5,polygonOffsetUnits:-5}));
    m.frustumCulled=false; m.visible=false; m.renderOrder=1; scene.add(m); return m; })();
  [rSh,rBlob].forEach(m=>shUnder(m.material));
  // 後ろから 見る 人と 板の 上にも 影を 描かない（はじめて 影を 出す ときに 人の 形に 印を つける）
  var rShH=0; // 影の 向き（リプレイに 記録）
  function riderShadow(x,z,hd){ rShH=hd; if(!riderM.userData.shm){ riderM.userData.shm=1; shMask(riderM); } const L=2.8*SHR, Wd=.95, a=rSh.geometry.attributes.position, fx=Math.sin(hd), fz=Math.cos(hd);
    for(let j=0;j<7;j++){ const cx=x+SUN[0]*L*j/6, cz=z+SUN[1]*L*j/6; for(let k=0;k<2;k++){ const sd=k?1:-1, px=cx-SUN[1]*sd*Wd/2, pz=cz+SUN[0]*sd*Wd/2; a.setXYZ(j*2+k,px,hTop(px,pz)+.06,pz); } } a.needsUpdate=true;
    const b=rBlob.geometry.attributes.position; for(let j=0;j<3;j++) for(let i=0;i<3;i++){ const u=(i-1)*.42, v=(j-1)*1.0, px=x+fz*u+fx*v, pz=z-fx*u+fz*v; b.setXYZ(j*3+i,px,hTop(px,pz)+.05,pz); } b.needsUpdate=true;
    if(!rSh.visible) rSh.visible=rBlob.visible=true; }
  const skF=new THREE.Vector3(); let skTurn=0, skHd=null;
  // ===== 目線の 空気：まわりを 舞う 雪の つぶ（速いと 横を 流れて いく）・速さで ふちが 暗く なる・速いと 小さく ゆれる =====
  const WSN=170, wsP=new Float32Array(WSN*3), wsG=new THREE.BufferGeometry(); wsG.setAttribute("position",new THREE.BufferAttribute(wsP,3));
  const wsTex=(()=>{ const c=document.createElement("canvas"); c.width=c.height=32; const x=c.getContext("2d"), g=x.createRadialGradient(16,16,0,16,16,16); g.addColorStop(0,"rgba(255,255,255,1)"); g.addColorStop(.45,"rgba(255,255,255,.75)"); g.addColorStop(1,"rgba(255,255,255,0)"); x.fillStyle=g; x.fillRect(0,0,32,32); return new THREE.CanvasTexture(c); })();
  const wsPts=new THREE.Points(wsG,new THREE.PointsMaterial({map:wsTex,color:0xffffff,size:.055,transparent:true,opacity:.9,depthWrite:false,sizeAttenuation:true})); wsPts.frustumCulled=false; wsPts.visible=false; wsPts.renderOrder=6; scene.add(wsPts);
  let wsInit=false; const wsF=new THREE.Vector3(), wsR=new THREE.Vector3(), wsD=new THREE.Vector3();
  function wsSpawn(i,near){ const cp=camera.position, a=near?2+Math.random()*30:26+Math.random()*10, b=(Math.random()-.5)*16, c=-2+Math.random()*7;
    wsP[i*3]=cp.x+wsF.x*a+wsR.x*b; wsP[i*3+1]=cp.y+c; wsP[i*3+2]=cp.z+wsF.z*a+wsR.z*b; }
  function windSnow(on,dt){ if(wsPts.visible!==on){ wsPts.visible=on; wsInit=false; needDraw=true; } if(!on) return;
    const cp=camera.position; wsF.copy(controls.target).sub(cp); wsF.y=0; if(wsF.lengthSq()<1e-6) wsF.set(0,0,1); wsF.normalize(); wsR.set(-wsF.z,0,wsF.x);
    if(!wsInit){ for(let i=0;i<WSN;i++) wsSpawn(i,true); wsInit=true; }
    const t=performance.now()/1000;
    for(let i=0;i<WSN;i++){ const k=i*3; wsP[k]+=Math.sin(t*.7+i)*.25*dt; wsP[k+1]-=(.45+(i%5)*.08)*dt; wsP[k+2]+=Math.cos(t*.6+i*1.3)*.25*dt; // ゆっくり 落ちて ゆれる
      wsD.set(wsP[k]-cp.x,wsP[k+1]-cp.y,wsP[k+2]-cp.z); const fw=wsD.x*wsF.x+wsD.z*wsF.z, sd=wsD.x*wsR.x+wsD.z*wsR.z;
      if(fw<1||fw>40||Math.abs(sd)>11||wsD.y<-3||wsD.y>6) wsSpawn(i,false); }
    wsG.attributes.position.needsUpdate=true; }
  const spdFx=document.createElement("div"); spdFx.className="spdfx"; spdFx.setAttribute("aria-hidden","true"); box.append(spdFx); let spdV=-1;
  function spdFxSet(v){ const q=Math.round(v*20)/20; if(q!==spdV){ spdV=q; spdFx.style.opacity=q; } }
  // 速いと 見る 先が 小さく ふるえる（雪の 細かい でこぼこ）。v：秒速
  // 速さの 演出（v718：時速60kmを こえると 少しずつ。目線・近くの カメラ）：画面の ふちを 白い 風の すじが 流れる
  //  （目線の 細かい ゆれ＝ブルブルは やめた。かわりに これと、見える はばを 少し 広げる・ふちを 少し 暗く・風の 音を 少し 強く）
  //  すじの 向きは すべる 向きから 決める（その 向きへ 進むと、まわりの 景色が 画面の 上を 流れる 向き）。
  //  カメラの 向きへ 進めば 進む 先から 外へ ひろがり、横へ 進めば 反対の 横へ 流れ、カメラの 方へ 来れば 内へ 流れる。
  //  ターンで すべる 向きが かわると、すじの 向きも いっしょに かわる（前は 進む 先が 画面の 外だと まん中から 外へ 出て いた）
  const spdLn=document.createElement("div"), spdCv=document.createElement("canvas"); spdLn.className="spdln"; spdLn.setAttribute("aria-hidden","true"); spdLn.hidden=true; spdLn.append(spdCv); box.append(spdLn); const slx=spdCv.getContext("2d"); // キャンバスは 枠の 中に（3Dの 画面の じかの 子は 3Dの キャンバス 1つの まま）
  const SL=[], slNew=L=>{ L.x=Math.random(); L.y=Math.random(); L.t=0; L.T=1.2+Math.random()*.8; L.s=.75+Math.random()*.6; L.w=.8+Math.random()*1; L.l=.16+Math.random()*.22; return L; }; // x,y＝画面の 上の 位置（0〜1）、t＝出てからの 時間
  for(let i=0;i<46;i++) SL.push(slNew({}));
  let spdK=0; const slC=new THREE.Vector3(), spdDir=new THREE.Vector3();
  function speedFx(kT,dt,dir){ spdK+=(kT-spdK)*(1-Math.exp(-dt*(kT>spdK?2:4))); const on=spdK>.02&&!reduce; if(spdLn.hidden===on) spdLn.hidden=!on; if(!on) return;
    const dpr=Math.min(2,window.devicePixelRatio||1), W=Math.max(1,Math.round(box.clientWidth*dpr)), H=Math.max(1,Math.round(box.clientHeight*dpr)); if(spdCv.width!==W||spdCv.height!==H){ spdCv.width=W; spdCv.height=H; }
    let tx=0, ty=0, tz=1; if(dir&&dir.lengthSq()>.5){ slC.copy(dir).transformDirection(camera.matrixWorldInverse); tx=slC.x; ty=slC.y; tz=-slC.z; } // すべる 向きを カメラから 見て（x＝右、y＝上、z＝前）
    const f=H/2*camera.zoom/Math.tan(camera.fov*Math.PI/360), cx=W/2, cy=H/2, R=Math.hypot(W,H)/2, sp=.55+.9*spdK; slx.clearRect(0,0,W,H); slx.lineCap="round"; // f＝画面の 焦点距離（px）、R＝画面の 対角の 半分
    for(const L of SL){ let px=L.x*W, py=L.y*H; const x=(px-cx)/f, y=(cy-py)/f; let ux=x*tz-tx, uy=ty-y*tz; // その 場所で 景色が 流れる 向き（画面の y は 下 向き）
      const n=Math.hypot(ux,uy)||1e-6, m=Math.min(1,n*f/R); ux/=n; uy/=n; // m＝流れの 速さ（進む 先の 近くは おそく、遠いほど 速い。横へ 進むと どこも 同じ）
      L.t+=dt; const d=dt*L.s*(.35+1.9*m)*sp*R; px+=ux*d; py+=uy*d; L.x=px/W; L.y=py/H; // 外へ 行くほど 速く（近くを 通りすぎる ように）
      if(L.t>L.T||px<-.06*W||px>1.06*W||py<-.06*H||py>1.06*H){ slNew(L); continue; } // 画面の 外へ 出たら（内へ 流れる ときは 時間で）また 新しく
      const a=spdK*.58*sst(.28,.45,Math.hypot(px-cx,py-H*.45)/R)*sst(.08,.26,m)*sst(0,.2,L.t)*(1-sst(L.T-.3,L.T,L.t)); if(a<.01) continue; // 画面の まん中（人・進む 先）は あけて おく
      const ln=R*m*L.l*(.6+.8*spdK), x1=px+ux*ln, y1=py+uy*ln;
      slx.strokeStyle=`rgba(40,58,84,${(a*.3).toFixed(3)})`; slx.lineWidth=L.w*3*dpr; slx.beginPath(); slx.moveTo(px,py); slx.lineTo(x1,y1); slx.stroke(); // 雪の 上でも 見える よう 少し 影を
      slx.strokeStyle=`rgba(255,255,255,${a.toFixed(3)})`; slx.lineWidth=L.w*1.3*dpr; slx.beginPath(); slx.moveTo(px,py); slx.lineTo(x1,y1); slx.stroke(); } }
  // ===== 雪けむり（ターンで 板の 外がわから。目線・後ろから 共通）=====
  const SPN2=320, spP=new Float32Array(SPN2*3), spL=new Float32Array(SPN2).fill(1), spSz=new Float32Array(SPN2), spVel2=new Float32Array(SPN2*3), spAge=new Float32Array(SPN2), spMax=new Float32Array(SPN2); let spHead=0, spAny=false;
  const spG2=new THREE.BufferGeometry(); spG2.setAttribute("position",new THREE.BufferAttribute(spP,3)); spG2.setAttribute("life",new THREE.BufferAttribute(spL,1)); spG2.setAttribute("psize",new THREE.BufferAttribute(spSz,1));
  const spMat2=new THREE.ShaderMaterial({uniforms:{uScale:{value:500}},transparent:true,depthWrite:false,
    vertexShader:"attribute float life;\nattribute float psize;\nvarying float vL;\nuniform float uScale;\nvoid main(){ vL=life; vec4 mv=modelViewMatrix*vec4(position,1.0); gl_PointSize=life<1.0?min(56.0,psize*uScale/max(.3,-mv.z)):0.0; gl_Position=projectionMatrix*mv; }",
    fragmentShader:"varying float vL;\nvoid main(){ vec2 d=gl_PointCoord-.5; float r=dot(d,d); if(r>.25) discard; float a=(1.0-smoothstep(.02,.25,r))*(1.0-vL)*(1.0-vL)*.85; gl_FragColor=vec4(.97,.98,1.0,a);\n#include <colorspace_fragment>\n}"});
  const spPts2=new THREE.Points(spG2,spMat2); spPts2.frustumCulled=false; spPts2.renderOrder=7; scene.add(spPts2);
  function sprayEmit(n,p,vx,vy,vz,spread,size){ for(let k=0;k<n;k++){ const i=spHead; spHead=(spHead+1)%SPN2;
      spP[i*3]=p.x+(Math.random()-.5)*spread; spP[i*3+1]=p.y+Math.random()*.05; spP[i*3+2]=p.z+(Math.random()-.5)*spread;
      const j=.6+Math.random()*.8; spVel2[i*3]=vx*j+(Math.random()-.5)*1.4; spVel2[i*3+1]=vy*(.5+Math.random())+.3; spVel2[i*3+2]=vz*j+(Math.random()-.5)*1.4;
      spAge[i]=0; spMax[i]=.4+Math.random()*.55; spSz[i]=size*(.55+Math.random()*.9); spL[i]=0; } spAny=true; }
  function sprayTick(dt){ if(!spAny) return; let any=false; const dr=Math.exp(-dt*2.4);
    for(let i=0;i<SPN2;i++){ if(spL[i]>=1) continue; spAge[i]+=dt; const l=spAge[i]/spMax[i]; if(l>=1){ spL[i]=1; continue; } any=true; spL[i]=l;
      spVel2[i*3+1]-=7*dt; spVel2[i*3]*=dr; spVel2[i*3+2]*=dr; spP[i*3]+=spVel2[i*3]*dt; spP[i*3+1]+=spVel2[i*3+1]*dt; spP[i*3+2]+=spVel2[i*3+2]*dt; }
    spG2.attributes.position.needsUpdate=spG2.attributes.life.needsUpdate=spG2.attributes.psize.needsUpdate=true; spMat2.uniforms.uScale.value=renderer.domElement.height/(2*Math.tan(camera.fov*Math.PI/360)); spAny=any; needDraw=true; }
  // ===== 目線の ターンの 速さ：すべる 向きの かわり方（目線の かたむき＝体重移動 と、止まる ときの 向きに 使う）=====
  //  v719：目線も 本物の 人（体・板・手は 人の 形の まま 2回目に 描く）。前の 目線だけの 板・ストック・手袋の 絵は なし
  function skiTurn(on,dt){ if(!on){ skHd=null; skTurn=0; bnkR=bnkV=0; return; }
    const f=skF.copy(skFwd); if(f.lengthSq()<1e-8) return; f.normalize(); // 進む向き（坂にそって）
    const hd=Math.atan2(f.x,f.z); if(skHd!=null){ const dh=Math.atan2(Math.sin(hd-skHd),Math.cos(hd-skHd)); skTurn+=(Math.max(-1.2,Math.min(1.2,dh/Math.max(dt,.001)))-skTurn)*(1-Math.exp(-dt*4)); } skHd=hd; }

  // カメラ
  let tw=null, intro=false, flyEnd=0; const ease=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2, v3=new THREE.Vector3();
  function flyTo(target,dist,az,pol,ms=1100){ controls.stop();
    const end=new THREE.Vector3(target.x+dist*Math.sin(pol)*Math.cos(az), target.y+dist*Math.cos(pol), target.z+dist*Math.sin(pol)*Math.sin(az));
    if(reduce||ms===0){ intro=false; camera.position.copy(end); controls.target.copy(target); controls.clamp(); controls.update(); tw=null; needDraw=true; return; }
    if(intro){ intro=false; // 遠く・低い所から、回りこみながら近づく
      const s0=new THREE.Spherical().setFromVector3(v3.copy(camera.position).sub(controls.target)), s1=new THREE.Spherical().setFromVector3(v3.copy(end).sub(target)), d=Math.atan2(Math.sin(s1.theta-s0.theta),Math.cos(s1.theta-s0.theta));
      tw={arc:true,wait:2,t0:performance.now(),ms:2800,q0:controls.target.clone(),q1:target.clone(),s0:{r:s0.radius,th:s0.theta,phi:s0.phi},s1:{r:s1.radius,th:s0.theta+d,phi:s1.phi}}; flyEnd=tw.t0+tw.ms+300; return; }
    { const s0=new THREE.Spherical().setFromVector3(v3.copy(camera.position).sub(controls.target)), s1=new THREE.Spherical().setFromVector3(v3.copy(end).sub(target)), d=Math.atan2(Math.sin(s1.theta-s0.theta),Math.cos(s1.theta-s0.theta));
      if(Math.abs(d)>.35){ // 見る 向きが 大きく かわる（東鉢 ⇔ スカイバレイ）ときは、山の まわりを 回りこむ（まっすぐ 動くと 山に ぶつかる ことが ある）
        tw={arc:true,t0:performance.now(),ms:Math.max(ms,1500),q0:controls.target.clone(),q1:target.clone(),s0:{r:s0.radius,th:s0.theta,phi:s0.phi},s1:{r:s1.radius,th:s0.theta+d,phi:s1.phi}}; flyEnd=tw.t0+tw.ms; return; } }
    tw={t0:performance.now(),ms,p0:camera.position.clone(),p1:end,q0:controls.target.clone(),q1:target.clone()}; flyEnd=tw.t0+ms; }
  function introPose(){ if(reduce) return; const s=new THREE.Spherical().setFromVector3(v3.copy(camera.position).sub(controls.target));
    s.radius=Math.min(7800,s.radius*1.9); s.phi=1.24; s.theta+=.85; camera.position.copy(controls.target).add(v3.setFromSpherical(s)); controls.clamp(); controls.update(); intro=true; needDraw=true; }
  // いまの中心のまわりで、なめらかに 近づく・回す・傾ける
  function orbitTo(mulR,dth,phi,ms=450){ controls.stop(); follow=false; 
    const s=new THREE.Spherical().setFromVector3(v3.copy(camera.position).sub(controls.target));
    const s1={r:Math.max(60,Math.min(6000,s.radius*mulR)),th:s.theta+dth,phi:phi==null?s.phi:Math.max(.04,Math.min(1.4,phi))};
    if(reduce){ camera.position.copy(controls.target).add(v3.setFromSphericalCoords(s1.r,s1.phi,s1.th)); controls.clamp(); controls.update(); needDraw=true; return; }
    tw={sph:true,t0:performance.now(),ms,s0:{r:s.radius,th:s.theta,phi:s.phi},s1,q:controls.target.clone()}; }
  const AZ=Math.atan2(549+66,1071+86); // ふもと（南東）から山頂を見上げる向き
  // 画面の縦横の比も考えて、全体が入るきょりにする
  //  fr：下の ボタンに かくれない 高さの わりあい（ボタンが ない ときは 1）
  function fitDist(ext,fr){ const tv=Math.tan(FOV0*Math.PI/360), t=Math.min(tv*(fr||1),tv*camera.aspect); return ext*.52/t+180; }
  // v727：地図の 下に ボタン（すべる人を 見る など）が かさなる。かくれない 上の 部分の まん中に 映す（見る 点を カメラの 方へ ずらす）
  function insetPx(){ const vh=box.clientHeight||1, b=Math.max(0,Math.min(vh*.6,+(PAGE.viewInset||{}).b||0)); return [b,vh]; }
  function aimAt(target,dist,az,pol){ const [b,vh]=insetPx(); if(!b) return target; const tf=Math.tan(FOV0*Math.PI/360), dn=vh*Math.cos(pol)-b*tf*Math.sin(pol); if(dn<=vh*.05) return target;
    const d=b*tf*dist/dn; return target.clone().add(new THREE.Vector3(Math.cos(az)*d,0,Math.sin(az)*d)); }
  // スカイバレイ側を えらんだ ときは、スカイバレイの ふもと（北東）から 山頂を 見上げる 向き（スカイバレイの リフトの 上の駅 → 下の駅の 向きの 平均）
  function azSV(){ let x=0, z=0; ["svl_sanchou","svl_bear","svl_rabbit","svl_touko"].forEach(id=>{ const ab=G.lifts[id]; if(!ab) return; const A=P3(...ab[0],0), B=P3(...ab[1],0), dx=A.x-B.x, dz=A.z-B.z, l=Math.hypot(dx,dz)||1; x+=dx/l; z+=dz/l; }); return x||z?Math.atan2(z,x):-.5; }
  const azOf=id=>{ const f=findItem(id); return id==="skyvalley"||(f&&f.map==="sv")?azSV():AZ; };
  function frameXY(list,ms,minD,az){ let x1=1e9,y1=1e9,x2=-1e9,y2=-1e9; list.forEach(([x,y])=>{ x1=Math.min(x1,x); y1=Math.min(y1,y); x2=Math.max(x2,x); y2=Math.max(y2,y); });
    const cx=(x1+x2)/2, cy=(y1+y2)/2, ext=Math.max(x2-x1,y2-y1)*M, [b,vh]=insetPx(), A=az==null?AZ:az, D=Math.min(5800,Math.max(minD||420,fitDist(ext,1-b/vh)));
    flyTo(aimAt(P3(cx,cy,0),D,A,.98),D,A,.98,ms); }
  function home(ms){ follow=false; frameXY([[415,170],[800,380]],ms,1600); }

  // 動き：コースを滑る／リフトに乗る
  let anim=null, follow=false, lastMove=null, seq=null, replayFn=null;
  // いくつかの動きを続けて（リフト → コース など）。カメラは ぜんぶが入る所へ
  function playSeq(legs){ if(FR.on) frStop(true); const pts=[];
    legs.forEach(l=>{ if(l.lift&&liftObj[l.lift]) pts.push(liftObj[l.lift].a,liftObj[l.lift].b); (l.ski||[]).forEach(id=>{ if(courseObj[id]) pts.push(...courseObj[id].sp); }); });
    anim=null; stopRide(); endFollow(); skier.visible=rider.visible=false; replayFn=()=>playSeq(legs);
    Object.entries(liftObj).forEach(([lid,o])=>o.set(legs.some(l=>l.lift===lid)));
    if(pts.length) frameXY(pts,1100); seq={legs:legs.slice(),i:0}; needDraw=true;
    setTimeout(nextSeq,reduce?0:Math.max(0,flyEnd-performance.now()+80)); }
  function nextSeq(){ if(!seq||anim) return; const l=seq.legs[seq.i++];
    if(!l){ seq=null; Object.entries(liftObj).forEach(([lid,o])=>o.set(lid===PAGE.selected)); needDraw=true; return; }
    if(l.lift) startRide(l.lift); else startSki(l.ski); }
  function along(sp,up){ const cum=[0]; for(let i=1;i<sp.length;i++) cum.push(cum[i-1]+Math.hypot(sp[i][0]-sp[i-1][0],sp[i][1]-sp[i-1][1])); return {sp,cum,len:cum[cum.length-1],up}; }
  function ahead(A,u,d){ const s=u*A.len+d; if(s<=A.len){ const q=at(A,s/A.len); return [q.x,q.y]; }
    const n=A.sp.length, p=A.sp[n-1], o=A.sp[Math.max(0,n-4)], l=Math.hypot(p[0]-o[0],p[1]-o[1])||1, x=s-A.len; return [p[0]+(p[0]-o[0])/l*x,p[1]+(p[1]-o[1])/l*x]; }
  function at(A,u){ const d=u*A.len; let i=1; while(i<A.cum.length-1&&A.cum[i]<d) i++; const k=(d-A.cum[i-1])/((A.cum[i]-A.cum[i-1])||1), p=A.sp[i-1], q=A.sp[i];
    return {x:p[0]+(q[0]-p[0])*k, y:p[1]+(q[1]-p[1])*k, dx:q[0]-p[0], dy:q[1]-p[1]}; }
  // ===== 滑りの 道すじ：ゲレンデの はばの中で S字に ターンする。坂が きついほど 速く・小さく、ゆるい所は 大きく ゆっくり =====
  //  1m ごとの 点。x,y＝走る所、cx,cy＝コースの線、T＝時間の わりあい（0〜1）、v＝速さの もと（m/秒）
  function runPlan(ids,mult){ const C=[], HL=[], HR=[], TR=[];
    ids.forEach(id=>{ const o=courseObj[id]; if(!o) return; const f=C.length?1:0, t=isTrail(o.c)?1:0; for(let i=f;i<o.sp.length;i++){ C.push(o.sp[i]); HL.push(o.pw?o.pw.L[i]:4); HR.push(o.pw?o.pw.R[i]:4); TR.push(t); } });
    if(C.length<2) return null;
    const cum=[0]; for(let i=1;i<C.length;i++) cum.push(cum[i-1]+Math.hypot(C[i][0]-C[i-1][0],C[i][1]-C[i-1][1])*M);
    const Len=cum[cum.length-1], n=Math.max(3,Math.ceil(Len)+1), F=k=>new Float32Array(k), cx=F(n), cy=F(n), nx=F(n), ny=F(n), hw=F(n), ce=F(n), tr=F(n), z=F(n);
    let j=1; for(let k=0;k<n;k++){ const sk=Math.min(Len,k); while(j<C.length-1&&cum[j]<sk) j++; const a=C[j-1], b=C[j], t=Math.max(0,Math.min(1,(sk-cum[j-1])/((cum[j]-cum[j-1])||1)));
      cx[k]=a[0]+(b[0]-a[0])*t; cy[k]=a[1]+(b[1]-a[1])*t; const L=HL[j-1]+(HL[j]-HL[j-1])*t, R=HR[j-1]+(HR[j]-HR[j-1])*t; hw[k]=(L+R)/2; ce[k]=(R-L)/2; tr[k]=TR[j]; z[k]=elev(cx[k],cy[k]); }
    { const smS=(A,r)=>{ const o=F(A.length), p=new Float64Array(A.length+1); for(let i=0;i<A.length;i++) p[i+1]=p[i]+A[i]; for(let i=0;i<A.length;i++){ const q=Math.min(r,i,A.length-1-i); o[i]=(p[i+q+1]-p[i-q])/(2*q+1); } return o; };
      for(let it=0;it<2;it++){ cx.set(smS(cx,3)); cy.set(smS(cy,3)); } } // まん中の 線を 少し なめらかに（線の 小さな 角で すべる 向きが ピクッと しない。両はしは 動かさない）
    for(let k=0;k<n;k++){ const a=Math.max(0,k-4), b=Math.min(n-1,k+4); const tx=cx[b]-cx[a], ty=cy[b]-cy[a], l=Math.hypot(tx,ty)||1; nx[k]=-ty/l; ny[k]=tx/l; }
    const sm=(A,r)=>{ const o=F(A.length), p=new Float64Array(A.length+1); for(let i=0;i<A.length;i++) p[i+1]=p[i]+A[i]; for(let i=0;i<A.length;i++){ const a=Math.max(0,i-r), b=Math.min(A.length-1,i+r); o[i]=(p[b+1]-p[a])/(b-a+1); } return o; };
    const th=F(n); for(let k=0;k<n;k++){ const a=Math.max(0,k-12), b=Math.min(n-1,k+12); th[k]=Math.atan2(z[a]-z[b],Math.max(1,b-a)); } // 下りが ＋
    const ths=sm(th,15), lam=F(n), a0=F(n);
    // 速さ（坂で 決まる）。v×vs ＝ 見える 速さ（m/秒。mult＝目線の 速さの 倍率：目線の ふつう＝0.6）
    const v0=F(n); for(let k=0;k<n;k++) v0[k]=Math.max(6,Math.min(24,9+30*Math.sin(ths[k])));
    const v=sm(v0,30), T=F(n); for(let k=1;k<n;k++) T[k]=T[k-1]+1/v[k]; const tot=T[n-1]||1; for(let k=0;k<n;k++) T[k]/=tot;
    const vs=tot/(Math.min(100,Math.max(14,Len/24))/(mult||.6));
    // ターンの リズム：見える 速さで ターン 1回が 約1.3〜1.55秒（急で 速い 所でも せかせか 切りかえない）。ふくらみは 横の 力が 1.4G を こえない くらい
    for(let k=0;k<n;k++){ const vp=Math.max(3,v[k]*vs), ts=1.55-.5*Math.max(0,Math.min(.5,ths[k])); lam[k]=Math.max(24,Math.min(120,2*vp*ts)); const w=2*Math.PI*vp/lam[k];
      a0[k]=Math.max(0,Math.min(hw[k]-3.5,.09*lam[k],tr[k]>.5?1:6,10/(w*w))); } // v710：横の 力は 1G くらいまで（小さな ターンで 体を たおしすぎない）
    const amp=sm(a0,15), cen=sm(ce.map(v=>Math.max(-6,Math.min(6,v))),25), x=F(n), y=F(n);
    let ph=0; for(let k=0;k<n;k++){ if(k) ph+=2*Math.PI/lam[k]; const ramp=Math.max(0,Math.min(1,k/20,(n-1-k)/30)), o=(cen[k]+amp[k]*Math.sin(ph))*ramp; x[k]=cx[k]+nx[k]*o/M; y[k]=cy[k]+ny[k]*o/M; }
    // 曲がり（1mごと。左が ＋）：前もって 計算して なめらかに（すべる 間に 1mごとに 値が とんで 手や 体が ピクピク しない）
    const K=F(n); if(n>7){ for(let k=3;k<n-3;k++){ const ax=x[k]-x[k-3], ay=y[k]-y[k-3], bx=x[k+3]-x[k], by=y[k+3]-y[k], d=Math.atan2(bx,by)-Math.atan2(ax,ay); K[k]=Math.atan2(Math.sin(d),Math.cos(d))/Math.max(.5,(Math.hypot(ax,ay)+Math.hypot(bx,by))/2*M); } for(let k=0;k<3;k++){ K[k]=K[3]; K[n-1-k]=K[n-4]; } }
    // v737：コースの 大きな 曲がり（まん中の 線。1mごと、左が ＋）：上から 見る 早送りでは 体の かたむきと 手を これだけで 決める（道の 小さな 切りかえで 左右に とばない）
    const Kc=F(n); if(n>13){ for(let k=6;k<n-6;k++){ const ax=cx[k]-cx[k-6], ay=cy[k]-cy[k-6], bx=cx[k+6]-cx[k], by=cy[k+6]-cy[k], d=Math.atan2(bx,by)-Math.atan2(ax,ay); Kc[k]=Math.atan2(Math.sin(d),Math.cos(d))/Math.max(.5,(Math.hypot(ax,ay)+Math.hypot(bx,by))/2*M); } for(let k=0;k<6;k++){ Kc[k]=Kc[6]; Kc[n-1-k]=Kc[n-7]; } }
    return {n,x,y,cx,cy,T,v,tot,lam,K:sm(K,2),Kc:sm(Kc,10)}; }
  function wIdx(W,u){ let lo=0, hi=W.n-1; if(u<=0) return 0; if(u>=1) return W.n-1; while(hi-lo>1){ const m=(lo+hi)>>1; if(W.T[m]<u) lo=m; else hi=m; } return lo+Math.max(0,Math.min(1,(u-W.T[lo])/((W.T[hi]-W.T[lo])||1))); }
  function wAt(W,sM,X,Y){ const k=Math.max(0,Math.min(W.n-1.0001,sM)), i=Math.floor(k), t=k-i, a=Math.max(0,i-1), b=Math.min(W.n-1,i+1), c=Math.min(W.n-1,i+2), t2=t*t, t3=t2*t; // 点の 間は なめらかな 曲線で（向きが 1mごとに カクッと しない）
    const cr=(p0,p1,p2,p3)=>.5*(2*p1+(p2-p0)*t+(2*p0-5*p1+4*p2-p3)*t2+(3*p1-p0-3*p2+p3)*t3); return [cr(X[a],X[i],X[b],X[c]), cr(Y[a],Y[i],Y[b],Y[c])]; }
  const wLin=(W,A,sM)=>{ const k=Math.max(0,Math.min(W.n-1.0001,sM)), i=Math.floor(k), f=k-i; return A[i]+(A[Math.min(W.n-1,i+1)]-A[i])*f; }; // 1mごとの 値の 間を 補う
  // シュプール（自分の すべった あと）：スキーは 2本、スノボは 1本。次に すべるまで のこる
  const trackS={value:0}; let trackMesh=null;
  function buildTrack(W){ if(trackMesh){ scene.remove(trackMesh); trackMesh.geometry.dispose(); trackMesh.material.dispose(); trackMesh=null; } trackS.value=0; if(!W) return;
    const offs=gear===1?[[0,.13]]:[[-.17,.045],[.17,.045]], n=W.n, P=[], S=[], I=[];
    offs.forEach(([o,h])=>{ const b=P.length/3; for(let k=0;k<n;k++){ const a=Math.max(0,k-1), c=Math.min(n-1,k+1), tx=W.x[c]-W.x[a], ty=W.y[c]-W.y[a], l=Math.hypot(tx,ty)||1, ex=-ty/l, ey=tx/l;
        for(const sd of [-1,1]){ const d=(o+sd*h)/M, p=P3(W.x[k]+ex*d,W.y[k]+ey*d,.16); P.push(p.x,p.y,p.z); S.push(k); }
        if(k<n-1){ const q=b+k*2; I.push(q,q+2,q+1, q+1,q+2,q+3); } } });
    const g=new THREE.BufferGeometry(); g.setAttribute("position",new THREE.Float32BufferAttribute(P,3)); g.setAttribute("ts",new THREE.Float32BufferAttribute(S,1)); g.setIndex(I);
    const m=new THREE.ShaderMaterial({uniforms:{uS:trackS},vertexShader:"attribute float ts;\nvarying float vS;\nvoid main(){ vS=ts; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
      fragmentShader:"uniform float uS;\nvarying float vS;\nvoid main(){ if(vS>uS-1.2) discard; gl_FragColor=vec4(.55,.62,.75,.62);\n#include <colorspace_fragment>\n}",
      transparent:true,depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-6,polygonOffsetUnits:-6});
    trackMesh=new THREE.Mesh(g,m); trackMesh.frustumCulled=false; trackMesh.renderOrder=1; scene.add(trackMesh); }
  // 滑る人（後ろから 見るとき）：関節つき。スキーは 赤×黒の レーシングジャケット・黒の パンツ・白い ヘルメットに 炎色の ミラーゴーグル、
  //  スノボは マスタード×ネイビーの だぼっとした 服・フード・バックパック・黒い ヘルメットに 青い ミラーゴーグル。顔は ネックウォーマーで おおう。
  //  構え：足首と ひざを 曲げ、手は 体の 前で 広く。ターンでは 体ごと 内へ たおれ、内足を たたみ（板は 雪の 面に）、上体は 外へ 起こす（アンギュレーション）。内スキーが 少し 前。
  //  上（加速）で クラウチング、下（減速）で ハの字／横すべり、空中は ひざを 引きつける（スノボは 後ろの 手で グラブ）。スノボの 深い ターンでは 手で 雪を なでる
  const riderM=new THREE.Group(); riderM.visible=false; scene.add(riderM);
  const sst=(a,b,x)=>{ const t=Math.max(0,Math.min(1,(x-a)/(b-a))); return t*t*(3-2*t); };
  // スケーティング（クロスカントリーの V2：1歩ごとに 両手で ストックを つく）。ph 0〜1＝左の 板で すべり、終わりに 左足で けり出す。1〜2＝右
  //  足の 通り道（u＝その 足の 位相 0〜2）：体の 下で すべる → 外・うしろへ のびきるまで けり出す（内エッジ）→ 少しだけ 上げて 体の 下へ もどす → 置く
  //  [u, 腰から 外へ, 前へ, 上へ, 板の 外向き, 内エッジ]（すべる 足は 腰の 真下、けり出しで 腰から 0.5m 外へ）
  const XCK=[[0,.08,.12,0,.15,0],[.4,.06,.05,0,.17,0],[.75,.12,-.05,0,.2,.08],[1,.36,-.2,0,.25,.3],[1.12,.5,-.3,.01,.27,.33],[1.3,.42,-.36,.05,.22,.1],[1.6,.2,-.16,.06,.11,0],[1.85,.1,.06,.03,.12,0]];
  //  手と ストック（両手 いっしょ、左右 同じ 形）。q＝1歩の 位相：0＝胸の 前で つく → 上体を まるめながら 下・うしろへ おす → .36 で 腰の うしろまで のばしきる → はなす → ゆるく 前へ もどす
  //  [q, 手（それぞれの 肩から：外, 上, 前）, ストックの 向き（外, 上, 前）]。つく あいだ（xcPl）は 先を 雪の 上に のせる（体が 進むので 先は うしろへ ずれる）
  const XCA=[[0,.07,-.22,.37,.1,-.9,-.42],[.12,.09,-.33,.22,.1,-.8,-.6],[.24,.1,-.42,.02,.1,-.7,-.72],[.36,.12,-.38,-.42,.09,-.6,-.8],[.48,.12,-.3,-.48,.08,-.42,-.9],[.62,.1,-.53,-.08,.07,-.5,-.86],[.78,.08,-.44,.2,.07,-.6,-.8],[.9,.07,-.27,.34,.08,-.75,-.6]];
  const xcPl=q=>q<.38?1:(q<.47?1-sst(.38,.47,q):(q>.95?sst(.95,1,q):0));
  function pInterp(K,u,P){ u=((u%P)+P)%P; const n=K.length; let i=0; for(let k=0;k<n;k++){ if(K[k][0]<=u) i=k; } // くりかえす 点の あいだを なめらかに
    const a=K[(i-1+n)%n], b=K[i], c=K[(i+1)%n], d=K[(i+2)%n], t1=c[0]>b[0]?c[0]:c[0]+P, t=(u-b[0])/(t1-b[0]), out=[];
    for(let j=1;j<b.length;j++){ const p0=a[j], p1=b[j], p2=c[j], p3=d[j]; out.push(.5*(2*p1+(p2-p0)*t+(2*p0-5*p1+4*p2-p3)*t*t+(3*p1-p0-3*p2+p3)*t*t*t)); } return out; }
  const xcFoot=u=>pInterp(XCK,u,2), xcHipX=ph=>.14*Math.sin(Math.PI*(ph-.15)); // 腰は すべる 板の 上へ（左が ＋）
  const xcBump=(q,c,w)=>{ let d=Math.abs(q-c); d=Math.min(d,1-d); return d<w/2?Math.cos(Math.PI*d/w)**2:0; };
  // スノボの スケーティング（スケートボードの ように 後ろの 足で ける）：q 0＝前の 足の 横に 置く → .45 で うしろへ おしきる → 少し 浮かせて 前へ もどす。bdPk＝おした 量（0〜1）
  const bdPk=q=>q<.45?sst(0,.45,q):1-sst(.45,1,q), bdUp=q=>q<.45?0:.075*Math.sin(Math.PI*(q-.45)/.55), bdToe=q=>q<.45?.45*sst(.28,.45,q):.45*(1-sst(.45,.62,q));
  const SKP=.96; // ストックの 長さ（にぎりから 先まで）
  const LUA=.28, LFA=.25, ARK=(LUA+LFA)/.56; // v739：腕を 少し 短く（上の 腕 29→28cm・下の 腕 27→25cm。人の 下の 腕は 上の 約8割）。スキーの 手の 位置も 肩から 同じ わりあいで 寄せる（ひじの 曲がり かたは かえない）
  // 腕の 形（6つ。💪 の ボタンで 押すたびに かわり、この 端末に 覚える。ボタンの 番号は 1〜6 の じゅん。no＝くらべた ときの 案の 番号で、覚えた 形を さがす ためだけに のこす）。bogen＝ハの字で すべる（板・体・速さも かわる）。
  //  v735（技術選の コツ）：手は いつも 体の 前（肩より 前）で 左右 そろえ、ひじは 軽く 曲げて 下へ（うしろ・横へ はねない）。速くても 横へ 広げない。[ゆっくり, 速い] の あいだを 速さで まぜる：
  //  v736（写真から）：腕は 体の 横へ 広げ（ひじも 少し 外）、手は 肩の 前 約20cm・腰〜おへその 高さ。両手の はばは 約70cm（肩の 関節 34cm ＋ 両がわ w 15〜22cm）。ターンでは 外の 手を むねの 高さ・前へ（o）、内の 手は 腰の 高さで 内がわの 外へ（i。上体の ひねりで 体の まん中へ 寄せない・ひざの 前まで のばさない）。
  //  f＝手を 肩から 前へ、d＝肩から 下へ、w＝肩から 外へ（m。上体の ひねり・起こしに ついていく）、el＝ひじを 向ける 向き、pd＝ストックの 向き（外, 上, 前）、
  //  o・i＝ターンの 外・内の 手の ずらし（外, 上, 前）、yw＝上体の ひねりに ついていく 量
  const ARMS=[
    {no:2,n:"スタンダード（手は体の前）",f:[.22,.23],d:[.32,.33],w:[.27,.27],el:[[.925,-.268,.053],[.939,-.243,.029]],pd:[[.15,-.62,-.77],[.2,-.5,-.84]],o:[.05,.09,.06],i:[.05,-.05,-.1],yw:.85},
    {no:3,n:"技術選（大回り・前で少し広め）",f:[.28,.3],d:[.24,.27],w:[.29,.31],el:[[.956,-.118,-.06],[.954,-.109,-.074]],pd:[[.24,-.6,-.76],[.3,-.45,-.84]],o:[.06,.1,.08],i:[.05,-.06,-.09],yw:.75},
    {no:4,n:"小回りデモ（前でコンパクト）",f:[.25,.27],d:[.2,.21],w:[.15,.15],el:[[.782,-.543,-.122],[.834,-.458,-.13]],pd:[[.15,-.7,-.7],[.18,-.62,-.76]],o:[.05,.07,.05],i:[.05,-.03,-.09],yw:.95},
    {no:7,n:"レーサー（低く前）",f:[.3,.33],d:[.3,.33],w:[.26,.27],el:[[.959,-.164,-.026],[.942,-.14,-.054]],pd:[[.16,-.5,-.85],[.19,-.35,-.92]],o:[.05,.06,.07],i:[.05,-.04,-.1],yw:.7},
    {no:8,n:"リラックス（力をぬいて前）",f:[.18,.19],d:[.38,.39],w:[.26,.27],el:[[.939,-.33,.033],[.94,-.324,.034]],pd:[[.18,-.8,-.57],[.21,-.68,-.7]],o:[.06,.06,.04],i:[.04,-.03,-.07],yw:.7},
    {no:11,n:"ボーゲン（ハの字ですべる）",bogen:1,f:[.22,.22],d:[.18,.18],w:[.19,.19],el:[[.681,-.618,-.274],[.681,-.618,-.274]],pd:[[.16,-.55,-.82],[.16,-.5,-.85]],o:[.06,.04,.03],i:[.05,-.02,-.05],yw:.5}
  ]; let armIdx=0;
  // v739：腕の 位置の 案（👐 の ボタンで えらぶ。フォームごとに 0〜15、この 端末に 覚える）。番号は くらべた 絵と 同じ：0＝もとの 形（v736）、1〜15＝ひじ・手を ずらした 案。
  //  [f（前） ゆっくり・速い, d（下）, w（外）, el（ひじの 向き） 左 3つ・右 3つ, 名前]。えらんで いない ときは 前に えらんだ 案（ARMP0：1＝12・2＝14・3＝8・4＝14・5＝12・6＝8）
  const ARMP={
    2:[ // 1 スタンダード
      [.22,.23,.25,.26,.18,.18,.5,-.8,-.2,.52,-.78,-.25,"もとの 形"],
      [.22,.23,.25,.26,.18,.18,.673,-.665,-.188,.708,-.625,-.222,"ひじ 外へ 各5cm・手は そのまま"],
      [.22,.23,.32,.33,.18,.18,.682,-.664,-.152,.724,-.62,-.18,"ひじ 外へ 各5cm・手を 低く"],
      [.22,.23,.18,.19,.18,.18,.675,-.652,-.222,.706,-.614,-.258,"ひじ 外へ 各5cm・手を 高く"],
      [.29,.3,.25,.26,.18,.18,.716,-.62,-.179,.755,-.571,-.21,"ひじ 外へ 各5cm・手を 前へ"],
      [.16,.17,.25,.26,.18,.18,.64,-.695,-.193,.675,-.659,-.228,"ひじ 外へ 各5cm・手を 後ろへ"],
      [.22,.23,.25,.26,.18,.18,.846,-.454,-.09,.897,-.363,-.074,"ひじ 外へ 各10cm・手は そのまま"],
      [.22,.23,.32,.33,.18,.18,.864,-.425,.048,.906,-.335,.085,"ひじ 外へ 各10cm・手を 低く"],
      [.22,.23,.18,.19,.18,.18,.85,-.421,-.176,.892,-.339,-.177,"ひじ 外へ 各10cm・手を 高く"],
      [.29,.3,.25,.26,.27,.27,.954,-.133,-.047,.96,-.118,-.073,"ひじ 外へ 各10cm・手を 前へ（手も 外へ 各9cm）"],
      [.16,.17,.25,.26,.18,.18,.78,-.552,-.128,.83,-.486,-.129,"ひじ 外へ 各10cm・手を 後ろへ"],
      [.22,.23,.25,.26,.27,.27,.952,-.155,-.021,.959,-.14,-.042,"ひじ 外へ 各15cm・手は そのまま（手も 外へ 各9cm）"],
      [.22,.23,.32,.33,.27,.27,.925,-.268,.053,.939,-.243,.029,"ひじ 外へ 各15cm・手を 低く（手も 外へ 各9cm）"],
      [.22,.23,.18,.19,.27,.27,.952,-.052,-.143,.956,-.046,-.156,"ひじ 外へ 各15cm・手を 高く（手も 外へ 各9cm）"],
      [.29,.3,.25,.26,.27,.27,.954,-.133,-.047,.96,-.118,-.073,"ひじ 外へ 各15cm・手を 前へ（手も 外へ 各9cm）"],
      [.16,.17,.25,.26,.27,.27,.945,-.191,0,.954,-.177,-.016,"ひじ 外へ 各15cm・手を 後ろへ（手も 外へ 各9cm）"]],
    3:[ // 2 技術選
      [.21,.23,.24,.27,.2,.22,.56,-.76,-.2,.6,-.71,-.25,"もとの 形"],
      [.21,.23,.24,.27,.2,.22,.728,-.606,-.184,.793,-.508,-.198,"ひじ 外へ 各5cm・手は そのまま"],
      [.21,.23,.31,.34,.2,.22,.736,-.607,-.143,.82,-.487,-.131,"ひじ 外へ 各5cm・手を 低く"],
      [.21,.23,.17,.2,.2,.22,.73,-.59,-.224,.786,-.499,-.244,"ひじ 外へ 各5cm・手を 高く"],
      [.28,.3,.24,.27,.2,.22,.77,-.554,-.174,.849,-.42,-.171,"ひじ 外へ 各5cm・手を 前へ"],
      [.15,.17,.24,.27,.2,.22,.695,-.642,-.191,.757,-.557,-.21,"ひじ 外へ 各5cm・手を 後ろへ"],
      [.21,.23,.24,.27,.29,.31,.931,-.232,-.108,.953,-.13,-.044,"ひじ 外へ 各10cm・手は そのまま（手も 外へ 各9cm）"],
      [.21,.23,.31,.34,.29,.31,.932,-.248,.042,.936,-.223,.017,"ひじ 外へ 各10cm・手を 低く（手も 外へ 各9cm）"],
      [.21,.23,.17,.2,.2,.22,.901,-.308,-.159,.953,-.115,-.07,"ひじ 外へ 各10cm・手を 高く"],
      [.28,.3,.24,.27,.29,.31,.956,-.118,-.06,.954,-.109,-.074,"ひじ 外へ 各10cm・手を 前へ（手も 外へ 各9cm）"],
      [.15,.17,.24,.27,.2,.22,.829,-.481,-.112,.913,-.304,-.01,"ひじ 外へ 各10cm・手を 後ろへ"],
      [.21,.23,.24,.27,.29,.31,.955,-.136,-.032,.953,-.13,-.044,"ひじ 外へ 各15cm・手は そのまま（手も 外へ 各9cm）"],
      [.21,.23,.31,.34,.29,.31,.932,-.248,.042,.936,-.223,.017,"ひじ 外へ 各15cm・手を 低く（手も 外へ 各9cm）"],
      [.21,.23,.17,.2,.29,.31,.952,-.037,-.155,.951,-.043,-.143,"ひじ 外へ 各15cm・手を 高く（手も 外へ 各9cm）"],
      [.28,.3,.24,.27,.29,.31,.956,-.118,-.06,.954,-.109,-.074,"ひじ 外へ 各15cm・手を 前へ（手も 外へ 各9cm）"],
      [.15,.17,.24,.27,.29,.31,.95,-.17,-.01,.948,-.164,-.019,"ひじ 外へ 各15cm・手を 後ろへ（手も 外へ 各9cm）"]],
    4:[ // 3 小回りデモ
      [.25,.27,.27,.28,.15,.15,.42,-.85,-.15,.44,-.83,-.2,"もとの 形"],
      [.25,.27,.27,.28,.15,.15,.601,-.736,-.136,.644,-.692,-.17,"ひじ 外へ 各5cm・手は そのまま"],
      [.25,.27,.34,.35,.15,.15,.615,-.73,-.103,.669,-.677,-.129,"ひじ 外へ 各5cm・手を 低く"],
      [.25,.27,.2,.21,.15,.15,.601,-.731,-.163,.637,-.69,-.201,"ひじ 外へ 各5cm・手を 高く"],
      [.32,.34,.27,.28,.15,.15,.651,-.694,-.126,.704,-.634,-.155,"ひじ 外へ 各5cm・手を 前へ"],
      [.19,.21,.27,.28,.15,.15,.567,-.762,-.141,.607,-.723,-.177,"ひじ 外へ 各5cm・手を 後ろへ"],
      [.25,.27,.27,.28,.15,.15,.782,-.554,-.048,.847,-.451,-.033,"ひじ 外へ 各10cm・手は そのまま"],
      [.25,.27,.34,.35,.15,.15,.81,-.509,.08,.869,-.383,.141,"ひじ 外へ 各10cm・手を 低く"],
      [.25,.27,.2,.21,.15,.15,.782,-.543,-.122,.834,-.458,-.13,"ひじ 外へ 各10cm・手を 高く"],
      [.32,.34,.27,.28,.24,.24,.941,-.187,.018,.946,-.168,-.012,"ひじ 外へ 各10cm・手を 前へ（手も 外へ 各9cm）"],
      [.19,.21,.27,.28,.15,.15,.714,-.637,-.079,.774,-.563,-.082,"ひじ 外へ 各10cm・手を 後ろへ"],
      [.25,.27,.27,.28,.24,.24,.934,-.218,.039,.94,-.196,.013,"ひじ 外へ 各15cm・手は そのまま（手も 外へ 各9cm）"],
      [.25,.27,.34,.35,.24,.24,.897,-.326,.105,.912,-.292,.078,"ひじ 外へ 各15cm・手を 低く（手も 外へ 各9cm）"],
      [.25,.27,.2,.21,.24,.24,.951,-.113,-.07,.951,-.104,-.089,"ひじ 外へ 各15cm・手を 高く（手も 外へ 各9cm）"],
      [.32,.34,.27,.28,.24,.24,.941,-.187,.018,.946,-.168,-.012,"ひじ 外へ 各15cm・手を 前へ（手も 外へ 各9cm）"],
      [.19,.21,.27,.28,.24,.24,.9,-.334,-.023,.931,-.234,.033,"ひじ 外へ 各15cm・手を 後ろへ（手も 外へ 各9cm）"]],
    7:[ // 4 レーサー
      [.23,.26,.3,.33,.17,.18,.46,-.82,-.25,.46,-.78,-.3,"もとの 形"],
      [.23,.26,.3,.33,.17,.18,.654,-.686,-.219,.696,-.606,-.242,"ひじ 外へ 各5cm・手は そのまま"],
      [.23,.26,.37,.4,.17,.18,.682,-.672,-.175,.773,-.54,-.147,"ひじ 外へ 各5cm・手を 低く"],
      [.23,.26,.23,.26,.17,.18,.647,-.682,-.25,.672,-.616,-.282,"ひじ 外へ 各5cm・手を 高く"],
      [.3,.33,.3,.33,.17,.18,.709,-.634,-.205,.787,-.501,-.199,"ひじ 外へ 各5cm・手を 前へ"],
      [.17,.2,.3,.33,.17,.18,.617,-.717,-.226,.65,-.65,-.256,"ひじ 外へ 各5cm・手を 後ろへ"],
      [.23,.26,.3,.33,.17,.18,.848,-.47,-.08,.916,-.263,.04,"ひじ 外へ 各10cm・手は そのまま"],
      [.23,.26,.37,.4,.26,.27,.922,-.305,.057,.918,-.259,.026,"ひじ 外へ 各10cm・手を 低く（手も 外へ 各9cm）"],
      [.23,.26,.23,.26,.17,.18,.833,-.47,-.176,.883,-.33,-.143,"ひじ 外へ 各10cm・手を 高く"],
      [.3,.33,.3,.33,.26,.27,.959,-.164,-.026,.942,-.14,-.054,"ひじ 外へ 各10cm・手を 前へ（手も 外へ 各9cm）"],
      [.17,.2,.3,.33,.17,.18,.775,-.574,-.13,.84,-.443,-.087,"ひじ 外へ 各10cm・手を 後ろへ"],
      [.23,.26,.3,.33,.26,.27,.952,-.201,.001,.938,-.173,-.025,"ひじ 外へ 各15cm・手は そのまま（手も 外へ 各9cm）"],
      [.23,.26,.37,.4,.26,.27,.922,-.305,.057,.918,-.259,.026,"ひじ 外へ 各15cm・手を 低く（手も 外へ 各9cm）"],
      [.23,.26,.23,.26,.26,.27,.964,-.093,-.093,.944,-.084,-.107,"ひじ 外へ 各15cm・手を 高く（手も 外へ 各9cm）"],
      [.3,.33,.3,.33,.26,.27,.959,-.164,-.026,.942,-.14,-.054,"ひじ 外へ 各15cm・手を 前へ（手も 外へ 各9cm）"],
      [.17,.2,.3,.33,.26,.27,.94,-.252,.019,.929,-.216,-.003,"ひじ 外へ 各15cm・手を 後ろへ（手も 外へ 各9cm）"]],
    8:[ // 5 リラックス
      [.18,.19,.31,.32,.17,.18,.38,-.87,-.3,.4,-.86,-.3,"もとの 形"],
      [.18,.19,.31,.32,.17,.18,.558,-.77,-.296,.587,-.749,-.29,"ひじ 外へ 各5cm・手は そのまま"],
      [.18,.19,.38,.39,.17,.18,.579,-.765,-.266,.616,-.738,-.255,"ひじ 外へ 各5cm・手を 低く"],
      [.18,.19,.24,.25,.17,.18,.554,-.763,-.321,.579,-.744,-.317,"ひじ 外へ 各5cm・手を 高く"],
      [.25,.26,.31,.32,.17,.18,.604,-.737,-.288,.639,-.71,-.28,"ひじ 外へ 各5cm・手を 前へ"],
      [.12,.13,.31,.32,.17,.18,.523,-.792,-.301,.55,-.774,-.296,"ひじ 外へ 各5cm・手を 後ろへ"],
      [.18,.19,.31,.32,.17,.18,.735,-.632,-.226,.774,-.592,-.202,"ひじ 外へ 各10cm・手は そのまま"],
      [.18,.19,.38,.39,.17,.18,.777,-.609,-.125,.832,-.542,-.057,"ひじ 外へ 各10cm・手を 低く"],
      [.18,.19,.24,.25,.17,.18,.728,-.615,-.289,.759,-.582,-.274,"ひじ 外へ 各10cm・手を 高く"],
      [.25,.26,.31,.32,.17,.18,.828,-.524,-.175,.877,-.452,-.128,"ひじ 外へ 各10cm・手を 前へ"],
      [.12,.13,.31,.32,.17,.18,.665,-.696,-.254,.7,-.666,-.237,"ひじ 外へ 各10cm・手を 後ろへ"],
      [.18,.19,.31,.32,.26,.27,.973,-.209,-.018,.973,-.208,-.016,"ひじ 外へ 各15cm・手は そのまま（手も 外へ 各9cm）"],
      [.18,.19,.38,.39,.26,.27,.939,-.33,.033,.94,-.324,.034,"ひじ 外へ 各15cm・手を 低く（手も 外へ 各9cm）"],
      [.18,.19,.24,.25,.17,.18,.902,-.393,-.156,.938,-.317,-.095,"ひじ 外へ 各15cm・手を 高く"],
      [.25,.26,.31,.32,.26,.27,.982,-.159,-.045,.981,-.161,-.042,"ひじ 外へ 各15cm・手を 前へ（手も 外へ 各9cm）"],
      [.12,.13,.31,.32,.17,.18,.808,-.568,-.127,.85,-.512,-.067,"ひじ 外へ 各15cm・手を 後ろへ"]],
    11:[ // 6 ボーゲン
      [.22,.22,.25,.25,.19,.19,.5,-.78,-.25,.5,-.78,-.25,"もとの 形"],
      [.22,.22,.25,.25,.25,.25,.5,-.78,-.25,.5,-.78,-.25,"ひじ そのまま・手を 外へ 各6cm"],
      [.22,.22,.32,.32,.19,.19,.5,-.78,-.25,.5,-.78,-.25,"ひじ そのまま・手を 低く"],
      [.22,.22,.18,.18,.19,.19,.5,-.78,-.25,.5,-.78,-.25,"ひじ そのまま・手を 高く"],
      [.29,.29,.25,.25,.19,.19,.5,-.78,-.25,.5,-.78,-.25,"ひじ そのまま・手を 前へ"],
      [.16,.16,.25,.25,.19,.19,.5,-.78,-.25,.5,-.78,-.25,"ひじ そのまま・手を 後ろへ"],
      [.22,.22,.25,.25,.19,.19,.681,-.632,-.239,.681,-.632,-.239,"ひじ 外へ 各5cm・手は そのまま"],
      [.22,.22,.32,.32,.19,.19,.693,-.632,-.202,.693,-.632,-.202,"ひじ 外へ 各5cm・手を 低く"],
      [.22,.22,.18,.18,.19,.19,.681,-.618,-.274,.681,-.618,-.274,"ひじ 外へ 各5cm・手を 高く"],
      [.29,.29,.25,.25,.19,.19,.725,-.585,-.23,.725,-.585,-.23,"ひじ 外へ 各5cm・手を 前へ"],
      [.16,.16,.25,.25,.19,.19,.649,-.663,-.245,.649,-.663,-.245,"ひじ 外へ 各5cm・手を 後ろへ"],
      [.22,.22,.25,.25,.19,.19,.862,-.4,-.131,.862,-.4,-.131,"ひじ 外へ 各10cm・手は そのまま"],
      [.22,.22,.32,.32,.19,.19,.887,-.367,.017,.887,-.367,.017,"ひじ 外へ 各10cm・手を 低く"],
      [.22,.22,.18,.18,.19,.19,.862,-.36,-.219,.862,-.36,-.219,"ひじ 外へ 各10cm・手を 高く"],
      [.29,.29,.25,.25,.19,.19,.944,-.171,-.016,.944,-.171,-.016,"ひじ 外へ 各10cm・手を 前へ"],
      [.16,.16,.25,.25,.19,.19,.797,-.505,-.173,.797,-.505,-.173,"ひじ 外へ 各10cm・手を 後ろへ"]]
  }, ARMP0={2:12,3:14,4:8,7:14,8:12,11:8};
  // v739：👐 の「自分で 調整」：腕を 角度で 決める（体の 向きで。右も 左も 同じ 角度を 左右 対称に）。
  //  二の腕（肩 → ひじ）＝ 前へ a（0°＝まっすぐ 下・マイナス＝後ろへ）・外へ b（わきの 開き。0°＝体の 横）、
  //  ひじから 先（ひじ → 手）＝ 下へ t（0°＝水平・90°＝真下）・外へ p（0°＝まっすぐ 前・マイナス＝内へ）。ひじの 曲げは 26〜150° に おさめる。
  //  決めるのは ゆっくりの 形。速い ときは もとの 案の「ゆっくり → 速い」の ちがい（角度）を そのまま 足す
  const ARMA=[{g:"二の腕",n:"前後",p:"前へ",m:"後ろへ",z:"まっすぐ 下",lo:-40,hi:70},{g:"二の腕",n:"開き",p:"外へ",m:"内へ",z:"体の 横",lo:0,hi:90},
    {g:"ひじから 先",n:"上下",p:"下へ",m:"上へ",z:"水平",lo:-30,hi:80},{g:"ひじから 先",n:"内外",p:"外へ",m:"内へ",z:"まっすぐ 前",lo:-60,hi:50}];
  const armAng=(()=>{ const D=Math.PI/180, RX=.545*ARK, dt=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2], cl=x=>Math.max(-1,Math.min(1,x)),
      nz=a=>{ const l=Math.hypot(a[0],a[1],a[2])||1; return [a[0]/l,a[1]/l,a[2]/l]; }, ax=(a,b,k)=>[a[0]-k*b[0],a[1]-k*b[1],a[2]-k*b[2]];
    function ikE(f,d,w,el){ let H=[w*ARK,-d*ARK,f*ARK]; const L0=Math.hypot(H[0],H[1],H[2]); if(L0>RX) H=H.map(x=>x*RX/L0); // poseSki と 同じ：腕の 長さの 割合で 肩へ よせ、のばしきらない
      const L=Math.max(1e-4,Math.min(Math.hypot(H[0],H[1],H[2]),(LUA+LFA)*.999)), b=nz(H), a=(LUA*LUA-LFA*LFA+L*L)/(2*L), h=Math.sqrt(Math.max(0,LUA*LUA-a*a)); let K=ax(el,b,dt(el,b)); if(Math.hypot(K[0],K[1],K[2])<1e-6) K=[.35,-.7,.6]; K=nz(K);
      return {H,E:[a*b[0]+h*K[0],a*b[1]+h*K[1],a*b[2]+h*K[2]]}; }
    function inv(f,d,w,el){ const {H,E}=ikE(f,d,w,el), u=E.map(x=>x/LUA), v=nz(ax(H,E,1)); return [Math.atan2(u[2],-u[1])/D,Math.asin(cl(u[0]))/D,Math.asin(cl(-v[1]))/D,Math.atan2(v[0],v[2])/D]; }
    function fwd(A){ const al=A[0]*D, be=A[1]*D, th=A[2]*D, ps=A[3]*D, u=[Math.sin(be),-Math.cos(be)*Math.cos(al),Math.cos(be)*Math.sin(al)]; let v=[Math.cos(th)*Math.sin(ps),-Math.sin(th),Math.cos(th)*Math.cos(ps)];
      const c=dt(u,v), g=Math.acos(cl(c)); if(g<26*D||g>150*D){ const gc=g<26*D?26*D:150*D; let w=ax(v,u,c); if(Math.hypot(w[0],w[1],w[2])<1e-6) w=[0,0,1]; w=nz(ax(w,u,dt(w,u))); v=[0,1,2].map(i=>Math.cos(gc)*u[i]+Math.sin(gc)*w[i]); }
      const H=[0,1,2].map(i=>LUA*u[i]+LFA*v[i]), b=nz(H), el=nz(ax(u,b,dt(u,b))); // ひじの 向きは「肩 → 手」の 線に 直角な 向きで わたす（腕が のびて いても ひじが 決めた 向きに）
      return {f:H[2]/ARK,d:-H[1]/ARK,w:H[0]/ARK,el}; }
    function info(A){ const r=fwd(A), {H,E}=ikE(r.f,r.d,r.w,r.el), u=nz(E), v=nz(ax(H,E,1)); return {fz:H[2],dn:-H[1],hx:H[0],ex:E[0],g:180-Math.acos(cl(dt(u,v)))/D}; } // 手の 位置（肩から m）・ひじの 曲げ（ひじの 内がわの 角度）
    return {inv,fwd,info}; })();
  // {腕の 形の no: {p: 案, u: 1＝自分で 調整した 形, a: [二の腕 前後, 開き, ひじから先 上下, 内外]（°）, b: a の もとの 案（速い ときの ちがいを とる）}}。案を えらんでも a は のこす（✎ で もどせる）
  const armSet=(()=>{ const o=store.get("armSet",{}); return o&&typeof o==="object"?o:{}; })();
  const armOk=a=>Array.isArray(a)&&a.length===4&&a.every(x=>typeof x==="number"&&isFinite(x));
  const ARM_SPX=25, armSpCm=S=>{ const v=S?+S.s:0; return isFinite(v)?Math.max(0,Math.min(ARM_SPX,Math.round(v))):0; }; // ターンで 腕を 広げる 量（cm。0＝広げない＝v738 までの 動き）。案を えらんでも のこる
  const armBase=A=>{ const L=ARMP[A.no], S=armSet[A.no]||{}; let id=S.u&&armOk(S.a)?S.b:S.p; if(!(Number.isInteger(id)&&id>=0&&id<L.length)) id=ARMP0[A.no]; return id; };
  function armApply(k){ const A=ARMS[k], L=A&&ARMP[A.no]; if(!L) return; const S=armSet[A.no]||{}, id=armBase(A), r=L[id]; A.pos=id; A.adj=null; A.sp=armSpCm(S)/100;
    if(!(S.u&&armOk(S.a))){ A.f=[r[0],r[1]]; A.d=[r[2],r[3]]; A.w=[r[4],r[5]]; A.el=[[r[6],r[7],r[8]],[r[9],r[10],r[11]]]; return; }
    const a=S.a.map((x,i)=>Math.max(ARMA[i].lo,Math.min(ARMA[i].hi,x))), p0=armAng.inv(r[0],r[2],r[4],[r[6],r[7],r[8]]), p1=armAng.inv(r[1],r[3],r[5],[r[9],r[10],r[11]]), s=armAng.fwd(a), q=armAng.fwd(a.map((x,i)=>x+p1[i]-p0[i]));
    A.f=[s.f,q.f]; A.d=[s.d,q.d]; A.w=[s.w,q.w]; A.el=[s.el,q.el]; A.adj=a; }
  const armNow=A=>A.adj||(()=>{ const r=ARMP[A.no][A.pos]; return armAng.inv(r[0],r[2],r[4],[r[6],r[7],r[8]]); })(); // いまの 形の 角度（ゆっくり）
  ARMS.forEach((_,k)=>armApply(k));
  // スノボの 滑り方（💪 の ボタンで 切りかえ、この 端末に 覚える）：
  //  フリー＝やわらかい ブーツ・ビンディングは 前の 足 +15°／後ろ −6°、体は つま先がわを 向いて 板の 先へ 少し ひらく。
  //  スラローム（アルペン）＝かたい ブーツで ビンディングを 前へ 大きく 向け（前 約55°・後ろ 約49°）、足の はばは せまく、体は 板の 先を 向いて 低く 構え、
  //  手は 体の 前（スキーの ように）。深い ターンでは 内の 手で 雪を なでる。板は 細長い
  // スノボの 滑り方：フリー4つ＋スラローム。ang＝ビンディングの 角度［前,後ろ］（＋は 板の 先の 方へ）、half＝足の はばの 半分、sl＝スラローム（アルペン）。
  //  フリーの 形（ないと 0）：hy 腰の 高さ・hz 腰の 前後（−は 後ろ足に 乗る）・ln 前へ かがむ・yo むねを 板の 先の 方へ ひらく・hd 頭・kf／kr ひざの 向き・
  //  fh／rh 前／後ろの 手［外へ, 前（つま先がわ）へ, 上へ］・d0／dv 内の 手で 雪を なでる かたむき・速さ・th たおせる 角度・g 雪を つかむ 強さ・dl 深い ターンで もっと たおす
  const BDST=[{id:"free",n:"フリー1 スタンダード",ang:[.21,.05],half:.26,sl:0,ld:.8},
    {id:"duck",n:"フリー2 ダック（パーク）",ang:[.26,-.26],half:.28,sl:0,ld:.8,hy:-.045,ln:-.04,yo:-.2,hd:.14,kf:.05,kr:-.26,fh:[.08,-.08,-.06],rh:[.08,-.08,-.04]},
    {id:"carve",n:"フリー3 カービング",ang:[.47,.24],half:.25,sl:0,hy:-.05,ln:.07,yo:.22,kf:.26,kr:.19,fh:[-.03,.1,.04],rh:[-.06,.08,0],d0:.74,dv:7,th:.76,g:1.1,dl:.6},
    {id:"surf",n:"フリー4 サーフ（パウダー）",ang:[.33,.1],half:.27,sl:0,ld:1,nu:.05,hy:-.03,hz:-.07,ln:.02,yo:.3,kf:.12,kr:.05,fh:[.2,-.02,.14],rh:[.12,-.1,-.04]},
    {id:"slalom",n:"スラローム（アルペン）",ang:[.96,.86],half:.22,sl:1}]; let bdIdx=0;
  const RIG=(()=>{ const std=GK.std, V=()=>new THREE.Vector3(), UP1=new THREE.Vector3(0,1,0), C=h=>new THREE.Color(h);
    // v735：体の 寸法。LT＝もも（腰 → ひざ）、LS＝すね（ひざ → 足首）。TU＝胴を のばす ぶん（むねの 骨を 上へ・上着の 上の 半分を 上へ）。
    //  SHT＝腰から 肩の 関節まで（背骨に そって）。脚 ÷ 胴 ≒ 1.77（前は 0.85 ÷ 0.45 ＝ 1.89 で 脚が 長く 見えた）。SKA＝スキーの 足首の 高さ（板の 底から）
    const LT=.42, LS=.41, TU=.03, SHY=.16, SHT=.31+SHY, SKA=.11;
    const mk=(geo,m,par)=>{ const k=new THREE.Mesh(geo,m); k.frustumCulled=false; par.add(k); return k; };
    // 体（v730）：つるっとした 人形の ような 形（見本の 絵）。絵の 模様（テクスチャ）は 使わず、形・頂点の 色・つや だけで。
    //  腕・脚は 関節の 中心に まるい はしが ある、先の 細い カプセル（どう 曲げても すきまが 出ない）。肩・ひじ・ひざは 玉の 関節（腕・すねと ひとつの 形＝描く 回数は ふえない）
    //  材質は 2人で 4つ だけ（服・手袋：つや なし／顔・ヘルメット・ゴーグルの わく：少し つや／レンズ：つや ×2）
    const mBody=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.8,metalness:0}), mHard=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.42,metalness:.04}), mLin=new THREE.MeshBasicMaterial({color:0x141518}); // mLin：ヘルメットの 中（光らない 暗い 色。つやが あると ふちの 内がわが 白く 光る）
    // 頂点の 色を 塗る（col：色 か (y,x,z)→色）。レンズの 色
    function paint(g,col){ const p=g.attributes.position, a=new Float32Array(p.count*3); for(let i=0;i<p.count;i++){ const c=col.isColor?col:col(p.getY(i),p.getX(i),p.getZ(i)); a[i*3]=c.r; a[i*3+1]=c.g; a[i*3+2]=c.b; } g.setAttribute("color",new THREE.BufferAttribute(a,3)); return g; }
    // 色の 役（v731：設定で ヘルメット・服・ズボンの 色を かえる）：頂点ごとに 役を おぼえて、色は あとで tint が 塗る（r：役 か (y,x,z)→役）
    //  0 上着・1 上着の 差し色・2 ズボン・3 はだ・4 手袋・5 手袋の そで口・6 ヘルメット・7 空気穴（ヘルメットの 6割の 明るさ）・8 ゴーグルの わく・9 ベルト
    function role(g,r){ const p=g.attributes.position, n=p.count, a=new Uint8Array(n); for(let i=0;i<n;i++) a[i]=typeof r==="number"?r:r(p.getY(i),p.getX(i),p.getZ(i)); g.userData.r=a; g.setAttribute("color",new THREE.BufferAttribute(new Float32Array(n*3),3)); return g; }
    function tint(B){ const P=B.pal; P[7].copy(P[6]).multiplyScalar(.6); for(const g of B.geos){ const r=g.userData.r, a=g.attributes.color; for(let i=0;i<r.length;i++){ const c=P[r[i]]; a.setXYZ(i,c.r,c.g,c.b); } a.needsUpdate=true; } }
    // いくつかの 形を ひとつに（描く 回数を へらす）。色の 役も いっしょに
    function mg(gs){ let n=0, m=0; for(const g of gs){ n+=g.attributes.position.count; m+=g.index.count; } const P=new Float32Array(n*3), N=new Float32Array(n*3), Q=new Float32Array(n*3), R=new Uint8Array(n), I=new Uint16Array(m); let o=0, oi=0;
      for(const g of gs){ const ix=g.index, c=g.attributes.position.count; P.set(g.attributes.position.array,o*3); N.set(g.attributes.normal.array,o*3); Q.set(g.attributes.color.array,o*3); if(g.userData.r) R.set(g.userData.r,o); for(let i=0;i<ix.count;i++) I[oi++]=ix.getX(i)+o; o+=c; g.dispose(); }
      const r=new THREE.BufferGeometry(); r.setAttribute("position",new THREE.BufferAttribute(P,3)); r.setAttribute("normal",new THREE.BufferAttribute(N,3)); r.setAttribute("color",new THREE.BufferAttribute(Q,3)); r.setIndex(new THREE.BufferAttribute(I,1)); r.userData.r=R; return r; }
    // うらがえし（同じ 形の 内がわを 見せる：ヘルメットの 中・ゴーグルの わくの 内。外からは 見えない）
    function inv(g){ const ix=g.index, nr=g.attributes.normal; for(let i=0;i<ix.count;i+=3){ const b=ix.getX(i+1); ix.setX(i+1,ix.getX(i+2)); ix.setX(i+2,b); } for(let i=0;i<nr.count;i++) nr.setXYZ(i,-nr.getX(i),-nr.getY(i),-nr.getZ(i)); return role(g,0); }
    // 同じ 位置の 頂点の 法線を そろえる（形を かえた 球の つなぎ目・てっぺんが 見えない ように）
    function weldN(g){ const p=g.attributes.position, nr=g.attributes.normal, M=new Map();
      for(let i=0;i<p.count;i++){ const k=Math.round(p.getX(i)*1e5)+","+Math.round(p.getY(i)*1e5)+","+Math.round(p.getZ(i)*1e5); let a=M.get(k); if(!a) M.set(k,a=[]); a.push(i); }
      for(const a of M.values()){ if(a.length<2) continue; let x=0, y=0, z=0; for(const i of a){ x+=nr.getX(i); y+=nr.getY(i); z+=nr.getZ(i); } const l=Math.hypot(x,y,z)||1; for(const i of a) nr.setXYZ(i,x/l,y/l,z/l); } return g; }
    // 先が 細く なる カプセル：関節の 間 L、−Y の はし a・まん中 m・+Y の はし b（はしは 関節の 中心で まるい）。k＝色の 役
    function limbG(L,a,m,b,k){ const h=L/2, P=[], c=2*m-.5*(a+b);
      for(let i=0;i<=3;i++){ const t=(i/3-1)*Math.PI/2; P.push(new THREE.Vector2(a*Math.cos(t),-h+a*Math.sin(t))); }
      for(const u of [.25,.5,.75]) P.push(new THREE.Vector2(a*(1-u)*(1-u)+2*c*u*(1-u)+b*u*u,-h+L*u));
      for(let i=0;i<=3;i++){ const t=i/3*Math.PI/2; P.push(new THREE.Vector2(b*Math.cos(t),h+b*Math.sin(t))); }
      return role(new THREE.LatheGeometry(P,12),k); }
    const ball=(r,y,k)=>role(new THREE.SphereGeometry(r,12,8).translate(0,y,0),k);
    // 上着：腰の 関節が 原点。輪切りの 形（高さ, 半径）を まわし、横に 広く・前後に うすく（首の まわりは まるく）。色の 役は 高さと 向きで。上も 下も とじる
    //  v731：えりは 低く（あごが 見える）、その 上は 首（はだ。頭の 中で とじる）
    function jacketGeo(D){ const ns=36, P=[], RL=[], I=[], pr=[];
      D.prof.forEach((q,j)=>{ const p=D.prof[j-1]; if(p){ const k=Math.ceil((q[0]-p[0])/.032); for(let i=1;i<k;i++) pr.push([p[0]+(q[0]-p[0])*i/k,p[1]+(q[1]-p[1])*i/k]); } pr.push(q); }); // 色の さかいが ぎざぎざに ならない よう 輪を こまかく
      pr.forEach(([y,r])=>{ const k=sst(.46,.53,y), sx=D.sx+(1-D.sx)*k, sz=D.sz+(1-D.sz)*k; const yy=y+TU*sst(.1,.32,y); for(let i=0;i<=ns;i++){ const a=Math.PI+i/ns*Math.PI*2, s=Math.sin(a), c=Math.cos(a); P.push(r*s*sx,yy,r*c*sz); RL.push(D.col(y,s,c)); } }); // v735：むねから 上は TU だけ 上へ（色・形は もとの 高さで）
      for(let j=0;j<pr.length-1;j++) for(let i=0;i<ns;i++){ const a=j*(ns+1)+i, b=a+ns+1; I.push(a,a+1,b, a+1,b+1,b); }
      const g=new THREE.BufferGeometry(); g.setAttribute("position",new THREE.Float32BufferAttribute(P,3)); g.setAttribute("color",new THREE.BufferAttribute(new Float32Array(P.length),3)); g.setIndex(I); g.computeVertexNormals(); g.userData.r=Uint8Array.from(RL);
      const nr=g.attributes.normal; for(let j=0;j<pr.length;j++){ const a=j*(ns+1), b=a+ns, x=nr.getX(a)+nr.getX(b), y=nr.getY(a)+nr.getY(b), z=nr.getZ(a)+nr.getZ(b), l=Math.hypot(x,y,z)||1; nr.setXYZ(a,x/l,y/l,z/l); nr.setXYZ(b,x/l,y/l,z/l); } // せなかの 合わせ目を なめらかに
      return g; }
    // 体（服・ヘルメット・ゴーグル・手袋）。D：形と 色の 役（pal＝役ごとの はじめの 色）
    function body(par,D){ const B={geos:[],pal:D.pal.map(h=>C(h||0))}, o3=()=>{ const o=new THREE.Object3D(); par.add(o); return o; }, G=g=>{ B.geos.push(g); return g; };
      B.thigh=[0,1].map(()=>mk(G(limbG(LT,...D.th,2)),mBody,par)); // もも（腰 → ひざ）
      B.shin=[0,1].map(()=>mk(G(mg([ball(D.kn,-LS/2,D.knR),limbG(LS,...D.sh,2),role(new THREE.CylinderGeometry(D.cf[1],D.cf[0],D.cf[2],14).translate(0,LS/2-D.ct,0),2)])),mBody,par)); // すね（ひざ → 足首）：ひざの 玉と、ブーツに かぶさる すそ つき
      B.knee=[o3(),o3()]; B.cuff=[o3(),o3()]; // ひざ・すその 位置（形は すねと いっしょ）
      B.pelvis=mk(G(role(new THREE.SphereGeometry(.15,14,10),2)),mBody,par); B.pelvis.scale.set(1.28+D.bg,.82,(D.pz||1)+D.bg); // v737：スキーは 前後を うすく（上着の 前・うしろから 約2cm はみ出して いた）
      // 上着：背骨の 3つの 骨（腰・おなか・むね）で 曲がる・ねじれる（スキン）。腰の 骨が 腰の 関節（原点）、おなか 12cm 上、むね さらに 16cm 上
      const jg=G(jacketGeo(D.jk)), jp=jg.attributes.position, jn=jp.count, si=new Uint16Array(jn*4), sw=new Float32Array(jn*4);
      for(let i=0;i<jn;i++){ const y=jp.getY(i), lo=y<.2, u=lo?Math.max(0,(y-.01)/.19):Math.min(1,(y-.2)/(.17+TU)), w=u*u*(3-2*u); si[i*4]=lo?0:1; si[i*4+1]=lo?1:2; sw[i*4]=1-w; sw[i*4+1]=w; }
      jg.setAttribute("skinIndex",new THREE.Uint16BufferAttribute(si,4)); jg.setAttribute("skinWeight",new THREE.Float32BufferAttribute(sw,4));
      const SP=[new THREE.Bone(),new THREE.Bone(),new THREE.Bone()]; SP[0].add(SP[1]); SP[1].add(SP[2]); SP[1].position.y=.12; SP[2].position.y=.16+TU; B.shX=D.shX||.2;
      const jm=new THREE.SkinnedMesh(jg,mBody); jm.frustumCulled=false; jm.add(SP[0]); par.add(jm); jm.updateMatrixWorld(true); jm.bind(new THREE.Skeleton(SP)); B.sp=SP; B.torso=SP[2]; par.userData.bones=SP;
      B.uarm=[0,1].map(()=>mk(G(mg([ball(D.shB,-LUA/2,D.shR),limbG(LUA,...D.ua,y=>D.slv(y,0))])),mBody,par)); // 上の 腕（肩 → ひじ）：肩の 玉 つき
      B.farm=[0,1].map(()=>mk(G(mg([ball(D.elB,-LFA/2,D.elR),limbG(LFA,...D.fa,y=>D.slv(y,1))])),mBody,par)); // 下の 腕（ひじ → 手）：ひじの 玉 つき
      // 手袋：手のひら〜ゆび（+y＝ゆび先、+z＝手のひら）・親ゆび（左手は −x、右手は +x がわ）・そで口 を ひとつの 形に
      B.glove=[0,1].map(k=>{ const sd=k?1:-1, t=new THREE.CapsuleGeometry(.018,.035,3,8); t.rotateZ(-sd*.62); t.rotateX(.45); t.translate(sd*(D.mit?.042:.04),D.mit?.028:.014,.022);
        const p=D.mit?new THREE.SphereGeometry(.05,12,8).scale(.98,1.5,.72).translate(0,.05,.004):new THREE.SphereGeometry(.05,12,8).scale(1.05,1.35,.82).translate(0,.03,.004);
        return mk(G(mg([role(p,4),role(t,4),role(new THREE.CylinderGeometry(.056,.062,.085,12).translate(0,D.mit?-.035:-.05,0),5)])),mBody,par); });
      // 頭（v731：見本の 絵の 大きさ）：たまご形の 顔（目・口の ない 人形。あごは ゴーグルの 下に 見える）・頭に ぴったりの ヘルメット（空気穴、横・うしろは 耳と 首の 上まで）・
      //  顔に そって 回る ゴーグルの わく・ベルトは ひとつの 形。レンズは つやの ある 材質で 上から下へ 色が かわる。原点＝顔の まん中（あごまで 11cm）
      B.headG=new THREE.Group(); par.add(B.headG);
      const fc=new THREE.SphereGeometry(1,18,14), fp=fc.attributes.position;
      for(let i=0;i<fp.count;i++){ const x=fp.getX(i), y=fp.getY(i), z=fp.getZ(i), t2=y<0?y*y:0; fp.setXYZ(i,x*.078*(1-.22*t2),y*.102-.006,z*.09*(1-.06*t2)+.012*t2+.006); } // 下ほど 細く、あごは 少し 前へ
      fc.computeVertexNormals(); weldN(fc);
      const dome=()=>new THREE.SphereGeometry(.106,20,10,0,Math.PI*2,0,Math.PI*.52).scale(1,.96,1.13).translate(0,.014,-.01), skirt=()=>new THREE.CylinderGeometry(.106,.1,.065,18,1,true,1.05,Math.PI*2-2.1).scale(1,1,1.13).translate(0,-.0185,-.01),
        frame=()=>new THREE.CylinderGeometry(1,1,.068,24,1,true,-1.25,2.5).scale(.086,1,.099).translate(0,-.015,.004);
      const hp=[role(fc,3),role(dome(),6),role(skirt(),6)]; // ヘルメット（横・うしろは 耳と 首の 上まで。前は あいて ゴーグル）
      for(const x of [-.035,0,.035]){ const v=new THREE.SphereGeometry(1,8,5); v.scale(.009,.005,.042); v.rotateZ(-Math.asin(x/.106)); v.translate(x,.014+.96*Math.sqrt(.106*.106-x*x)-.002,-.012); hp.push(role(v,7)); } // 空気穴
      hp.push(role(frame(),8)); // ゴーグルの わく：顔に そって 回り、はしは ヘルメットの 下へ
      { const s=new THREE.CylinderGeometry(.1075,.1075,.026,20,1,true,1.1,Math.PI*2-2.2); s.scale(1,1,1.13); s.translate(0,-.012,-.01); hp.push(role(s,9)); } // ゴーグルの ベルト（ヘルメットの うしろを まわる）
      mk(G(mg(hp)),mHard,B.headG); mk(mg([inv(dome()),inv(skirt()),inv(frame())]),mLin,B.headG); // ヘルメットと ゴーグルの わくの 内がわ
      const L0=C(D.lens[0]), L1=C(D.lens[1]), L2=C(D.lens[2]), lc=new THREE.Color();
      mk(paint(new THREE.CylinderGeometry(1,1,.056,24,2,true,-1.1,2.2).scale(.0895,1,.102).translate(0,-.015,.004),y=>y>-.015?lc.copy(L1).lerp(L0,Math.min(1,(y+.015)/.028)):lc.copy(L1).lerp(L2,Math.min(1,(-.015-y)/.028))),
        new THREE.MeshStandardMaterial({vertexColors:true,roughness:.12,metalness:.15,emissive:L1,emissiveIntensity:.3}),B.headG);
      tint(B); return B; }
    // スキー：赤と 黒（えり・肩の まわり・わき、むねの 右に たての 黒い 帯）。上下 おなじ 赤の スーツ。ひじ・肩は 服、ひざは ズボンと 同じ 色の 玉（v735：肩も 服の 色で、関節は 上着の 内がわ）。上着は 股の 下 7cm まで。ヘルメットは 黒、ゴーグルは うす紫
    //  pal：0 上着・1 差し色・2 ズボン・3 はだ・4 手袋・5 そで口・6 ヘルメット・7 空気穴（ヘルメットから）・8 ゴーグルの わく・9 ベルト
    const SKI_D={jk:{sx:1.24,sz:.8,prof:[[-.2,0],[-.2,.13],[-.185,.162],[-.15,.17],[-.08,.168],[-.02,.163],[.06,.153],[.14,.153],[.22,.162],[.29,.172],[.35,.178],[.4,.178],[.44,.168],[.475,.148],[.5,.118],[.52,.09],[.535,.08],[.56,.075],[.572,.071],[.5745,.05],[.5752,.05],[.585,.047],[.63,.045],[.66,.035],[.665,0]],
        col:(y,sx,cz)=>y>.575?3:(y>.385||Math.abs(sx)>.86||(cz>0&&sx>-.58&&sx<-.28)?1:0)}, // 帯は たて・よこ だけ（ななめは 頂点の 色だと ぎざぎざに なる）
      th:[.088,.074,.064],sh:[.062,.066,.05],kn:.074,cf:[.088,.097,.1],ct:.24,bg:0,pz:.78,ua:[.062,.056,.049],fa:[.05,.047,.041],shB:.064,elB:.054,slv:()=>0,shR:0,elR:0,knR:2,shX:.17,
      pal:[0xc64a42,0x3b3e44,0xc64a42,0xe2b08e,0x2b2c30,0x2b2c30,0x3b3e44,0,0x1e1f22,0x3b3e44],lens:[0xb9aef2,0x8b86e8,0x5a60cc]};
    // スノボ：マスタードと 紺（えり・肩・むねの まん中・わき・そでの 帯）。ズボンは 太めの グレー、ミトンは 黒、ヘルメットは グレー
    const BRD_D={jk:{sx:1.22,sz:.88,prof:[[-.24,0],[-.24,.14],[-.225,.188],[-.19,.198],[-.1,.19],[0,.182],[.12,.176],[.25,.182],[.35,.19],[.41,.19],[.45,.178],[.48,.156],[.505,.122],[.525,.094],[.54,.084],[.562,.079],[.575,.073],[.5775,.052],[.5782,.052],[.588,.048],[.63,.046],[.66,.036],[.665,0]],
        col:(y,sx,cz)=>y>.578?3:(y>.39||Math.abs(sx)>.88||(cz>0&&Math.abs(sx)<.22)?1:0)},
      th:[.1,.094,.086],sh:[.086,.088,.075],kn:.09,cf:[.1,.112,.11],ct:.2,bg:.08,ua:[.07,.064,.057],fa:[.061,.057,.05],shB:.075,elB:.063,slv:(y,f)=>f?(y>-.07&&y<-.03?1:0):(y<-.045?1:0),shR:1,elR:0,knR:2,
      pal:[0xd8a33c,0x262a33,0x4a4e55,0xe2b08e,0x1d1e21,0x1d1e21,0x7e828a,0,0x1d1e21,0x262a33],mit:1,lens:[0xa7a4f4,0x7377e6,0x4b53c8]};
    const S=new THREE.Group(), Bo=new THREE.Group(); riderM.add(S,Bo);
    // スキー：板・ビンディング・ブーツを 左右で ひとまとめ（ハの字・内スキーの 前出し・雪の 面に そろえる）
    const SK=[1,-1].map(sd=>{ const g=new THREE.Group(); g.add(GK.ski(1.7)); const bi=GK.skiBinding(); bi.position.y=.018; g.add(bi); const bt=GK.skiBoot(0xf1f0ec); bt.position.y=SKA-.12; g.add(bt); g.userData.boot=bt; g.position.x=sd*.11; S.add(g); return g; });
    const SB=body(S,SKI_D), pM=std(0xb9c0c8,.3,.75), bM=std(0x1a1b1f,.5);
    SB.pole=[0,1].map(()=>mk(new THREE.CylinderGeometry(.009,.007,SKP+.04,8),pM,S)); SB.bask=[0,1].map(()=>mk(new THREE.CylinderGeometry(.027,.027,.006,12),bM,S)); SB.grip=[0,1].map(()=>mk(new THREE.CylinderGeometry(.017,.014,.13,10),bM,S));
    // スノボ：板と ビンディング（前の 足 +15°、後ろ −6°）。空中は 板ごと 引きつける
    let rearBoot=null; const BG=new THREE.Group(), BGm=GK.board(), BGf=[]; Bo.add(BG); BG.add(BGm); [[.26,.26],[-.26,-.1]].forEach(([z,ang])=>{ const f=new THREE.Group(); f.position.set(0,.012,z); f.rotation.y=ang; f.add(GK.boardBinding()); const bt=GK.boardBoot(); bt.position.y=.012; f.add(bt); f.userData.boot=bt; BG.add(f); BGf.push(f); if(z<0) rearBoot=bt; });
    function bdSet(m,fs){ const T=BDST[bdIdx]||BDST[0]; m.scale.set(T.sl?.8:1,1,T.sl?1.07:1); fs.forEach((f,i)=>{ f.rotation.y=T.ang[i]; f.position.z=(i?-1:1)*T.half; const L=f.userData.boot&&f.userData.boot.userData.bt; if(L){ L.f1=T.sl?.85:.9; L.s=T.sl?.3:.26; } }); } bdSet(BGm,BGf); // 滑り方で ビンディングの 向き・はば、板の 形。スラロームは 後ろの ひざを 前の ひざへ 深く 曲げる（すねは 前へ 約57°・横へ 約17°まで）
    const FB=GK.boardBoot(); FB.visible=false; FB.rotation.order="YXZ"; Bo.add(FB); // スケーティングで ビンディングから はずした 後ろの 足
    const BB=body(Bo,BRD_D);
    // 人の 色（v731：設定 → 3Dの 人の 色）。cf＝{ski:{helmet,jacket,pants,boots,gear},board:{…}}（"#rrggbb"）。板の 絵は 色が かわった ときだけ 作りなおす
    const okH=h=>typeof h==="string"&&/^#[0-9a-f]{6}$/i.test(h), gT={};
    function colors(cf){ if(!cf) return;
      for(const [B,c] of [[SB,cf.ski],[BB,cf.board]]){ if(!c) continue; if(okH(c.jacket)) B.pal[0].set(c.jacket); if(okH(c.pants)) B.pal[2].set(c.pants); if(okH(c.helmet)) B.pal[6].set(c.helmet); tint(B); }
      const s=cf.ski||{}, b=cf.board||{};
      if(okH(s.boots)) SK.forEach(g=>g.userData.boot.userData.shell.color.set(s.boots));
      if(okH(b.boots)) BGf.map(f=>f.userData.boot).concat(FB).forEach(bt=>bt.userData.shell.color.set(b.boots));
      const top=(ms,h,k,mkT)=>{ h=h.toLowerCase(); const o=gT[k]; if(o&&o.h===h) return; const t=mkT(h); ms.forEach(m=>{ const mt=m.material[0]; mt.map=t; mt.needsUpdate=true; }); if(o&&o.t.userData.own) o.t.dispose(); gT[k]={h,t}; };
      if(okH(s.gear)) top(SK.map(g=>g.children.find(c=>c.isMesh)),s.gear,"ski",GK.skiTex);
      if(okH(b.gear)) top([BGm],b.gear,"board",GK.boardTex); }
    const tD=V(), tB=V(), tK=V(), tq=new THREE.Quaternion(), tE=new THREE.Euler();
    function seg(m,a,b){ m.position.copy(a).add(b).multiplyScalar(.5); tD.copy(b).sub(a); const L=tD.length(); if(L<1e-5) return; m.quaternion.setFromUnitVectors(UP1,tD.multiplyScalar(1/L)); }
    function along(m,a,b,t){ tD.copy(b).sub(a); const L=tD.length(); if(L<1e-5) return; tD.multiplyScalar(1/L); m.position.copy(a).addScaledVector(tD,t); m.quaternion.setFromUnitVectors(UP1,tD); }
    function ik(A,Cp,l1,l2,pole,out){ tB.copy(Cp).sub(A); let L=tB.length(); const Lm=(l1+l2)*.999; if(L>Lm) L=Lm; if(L<1e-4) L=1e-4; tB.normalize();
      const a=(l1*l1-l2*l2+L*L)/(2*L), h=Math.sqrt(Math.max(0,l1*l1-a*a)); tK.copy(pole).addScaledVector(tB,-pole.dot(tB)); if(tK.lengthSq()<1e-8) tK.set(0,0,1); tK.normalize(); out.copy(A).addScaledVector(tB,a).addScaledVector(tK,h); }
    // ストック：にぎりは こぶしの 上に 少しだけ 出て、先へ SKP（m）。輪（バスケット）は 先から 9cm
    function poleAt(B,k,hand,d){ seg(B.pole[k],hand.clone().addScaledVector(d,-.04),hand.clone().addScaledVector(d,SKP)); along(B.grip[k],hand.clone().addScaledVector(d,-.035),hand.clone().addScaledVector(d,1),0);
      B.bask[k].position.copy(hand).addScaledVector(d,SKP-.09); B.bask[k].quaternion.copy(B.pole[k].quaternion); }
    function reach(A,Cp,L){ tD.copy(Cp).sub(A); const d=tD.length(); return d>L?A.clone().addScaledVector(tD,L/d):Cp; }
    // 人の 可動域（v718）：関節が 人の 体では 動かない 向き・角度に ならない ように。
    //  ひざ：曲げは 140° まで（腰と 足首を 0.29m より 近づけない）。ひざの 向きは つま先から ±30°（すねの ねじれ）
    //  股関節：前へ 125°・うしろへ 20°・外へ 45°・内へ 25°・ひねり 内 35°／外 45°（ひざの 置き場所を えらぶ ときに 入れる）
    //  背骨（骨盤 → むね）：前へ 70°・うしろへ 25°・横 30°・ねじれ 40°。首（むね → 頭）：前へ 45°・うしろへ 55°・横 35°・ねじれ 70°。ひじ：145° まで
    const DG=Math.PI/180, KMIN=.285, EMIN=.17, HFL=125*DG, HEX=20*DG, HAB=45*DG, HAD=25*DG, HRE=45*DG, HRI=35*DG, TIB=30*DG;
    const rY=new THREE.Vector3(0,1,0), rV=V(), rQs=new THREE.Quaternion(), rQt=new THREE.Quaternion(), qCh=new THREE.Quaternion(), qN=new THREE.Quaternion();
    // q（親に 対する 回り）を、y 軸（背骨・首の 向き）の 前・うしろ・横への まげと、y 軸まわりの ねじれに 分けて、はんいに おさめる
    function rom(q,fw,bk,sd,tw){ rV.set(0,1,0).applyQuaternion(q); const fl=Math.atan2(rV.z,rV.y), la=Math.atan2(rV.x,rV.y);
      rQs.setFromUnitVectors(rY,rV); rQt.copy(rQs).invert().multiply(q); let t=2*Math.atan2(rQt.y,rQt.w); if(t>Math.PI) t-=2*Math.PI; else if(t<-Math.PI) t+=2*Math.PI;
      const fl2=Math.max(-bk,Math.min(fw,fl)), la2=Math.max(-sd,Math.min(sd,la)), t2=Math.max(-tw,Math.min(tw,t));
      if(fl2===fl&&la2===la&&t2===t) return q;
      rV.set(Math.tan(la2),1,Math.tan(fl2)).normalize(); rQs.setFromUnitVectors(rY,rV); rQt.setFromAxisAngle(rY,t2); return q.copy(rQs).multiply(rQt); }
    function reachMin(A,Cp,L){ tD.copy(Cp).sub(A); const d=tD.length(); return d<L&&d>1e-6?A.clone().addScaledVector(tD,L/d):Cp; } // 手が 肩に 近すぎる（ひじを 曲げすぎ）ときは はなす
    // 骨盤の 向き（trunk と 同じ 作り方）
    function pelQ(q,pel,gz,gx,ga,od){ eP.set(pel[0],pel[1],pel[2],od||"YXZ"); q.setFromEuler(eP); if(gz) q.premultiply(qZ.setFromAxisAngle(Z1,gz*.4)); if(gx) q.premultiply(qZ.setFromAxisAngle(ga||X1,gx*.5)); return q; }
    // ひざが 140° より 深く 曲がらない 腰の 高さ：腰の つけね（hj）と 足首（A）が KMIN より 近い ときに いる 高さ
    function hipUp(y,hj,A){ const dx=hj.x-A.x, dz=hj.z-A.z, r=KMIN*KMIN-dx*dx-dz*dz; return r>0?Math.max(y,A.y+Math.sqrt(r)):y; }
    // 脚：腰から 足首へ（2本の 骨）。bt（ブーツ）が あれば すねは ブーツの 筒の 中：ひざが 置ける 輪（腰と 足首から 決まる）の 上で、ブーツが 曲がれる はんいに 入る 所のうち
    //  ひざの 向き（pole）に いちばん 近い 所へ（はんいに 入らない ときは いちばん 近い 所）。足首は ビンディングから はなさない
    const bq=new THREE.Quaternion(), qI=new THREE.Quaternion(), bU=V(), bF=V(), bL=V(), kc=V(), ku=V(), kv=V(), kp=V(), sD=V();
    function bootQ(bt,q){ q.identity(); for(let o=bt;o&&o!==S&&o!==Bo;o=o.parent) q.premultiply(o.quaternion); return q; }
    const lPx=V(), lPy=V(), lPz=V(), lO=V(), lKd=V(), lTh=V(), lNf=V(), lKq=V(), lOp=V(), lSh=V(), lFp=V(), lCr=V(), lNy=V(), lQ=new THREE.Quaternion();
    function legs(B,k,H,A,pole,ct,bt,pel){ const Kn=V(), L=bt&&bt.userData.bt;
      if(pel){ lPx.set(1,0,0).applyQuaternion(pel.q); lPy.set(0,1,0).applyQuaternion(pel.q); lPz.set(0,0,1).applyQuaternion(pel.q); lO.copy(lPx).multiplyScalar(tD.copy(H).sub(pel.c).dot(lPx)<0?-1:1); }
      if(!L){ A=reach(H,A,LT+LS-.002); ik(H,A,LT,LS,pole,Kn); }
      else { bootQ(bt,bq); bU.set(0,1,0).applyQuaternion(bq); bF.set(L.fw[0],L.fw[1],L.fw[2]).applyQuaternion(bq); bL.crossVectors(bU,bF);
        const t0=B.kt0?B.kt0[k]:null; // 前の フレームで えらんだ ひざの 向き
        tB.copy(H).sub(A); const d=Math.max(1e-4,Math.min(LT+LS-.001,tB.length())); tB.normalize(); const a=(LS*LS-LT*LT+d*d)/(2*d), h=Math.sqrt(Math.max(0,LS*LS-a*a)); kc.copy(A).addScaledVector(tB,a);
        ku.copy(pole).addScaledVector(tB,-pole.dot(tB)); if(ku.lengthSq()<1e-8) ku.set(0,0,1); ku.normalize(); kv.crossVectors(tB,ku);
        const cost=t=>{ const ct=Math.cos(t), st=Math.sin(t); kp.copy(kc).addScaledVector(ku,h*ct).addScaledVector(kv,h*st).sub(A); const u=Math.max(1e-3,kp.dot(bU)), fl=Math.atan2(kp.dot(bF),u), sl=Math.atan2(kp.dot(bL),u);
          let e=Math.max(0,L.f0-fl,fl-L.f1)+Math.max(0,Math.abs(sl)-L.s)+(1-ct)*.02+(t0==null?0:.1*(1-Math.cos(t-t0)));
          if(pel&&h>.03){ lKd.copy(ku).multiplyScalar(ct).addScaledVector(kv,st); lTh.copy(A).add(kp).sub(H).normalize(); // ひざの 向き・もも（腰 → ひざ）
            const ab=Math.asin(Math.max(-1,Math.min(1,lTh.dot(lO)))), fx=Math.atan2(lTh.dot(lPz),-lTh.dot(lPy)); e+=Math.max(0,ab-HAB,-HAD-ab)+Math.max(0,fx-HFL,-HEX-fx);
            lQ.setFromUnitVectors(lNy.copy(lPy).negate(),lTh); lNf.copy(lPz).applyQuaternion(lQ); lNf.addScaledVector(lTh,-lNf.dot(lTh)).normalize(); // ももを まげた ときの 中立の 前
            lKq.copy(lKd).addScaledVector(lTh,-lKd.dot(lTh)).normalize(); lOp.crossVectors(lTh,lNf); if(lOp.dot(lO)<0) lOp.negate();
            const hr=Math.atan2(lKq.dot(lOp),lKq.dot(lNf)); e+=Math.max(0,hr-HRE,-HRI-hr); // ももの ひねり（＋＝ひざが 外）
            lSh.copy(kp).negate().normalize(); lFp.copy(bF).addScaledVector(lSh,-bF.dot(lSh)).normalize(); lKq.copy(lKd).addScaledVector(lSh,-lKd.dot(lSh)).normalize();
            e+=Math.max(0,Math.abs(Math.atan2(lCr.crossVectors(lFp,lKq).dot(lSh),lFp.dot(lKq)))-TIB); } // ひざの 向きは つま先から ±30° まで
          return e; };
        let tb=t0==null?0:t0, cb=cost(tb); for(let i=0;i<36;i++){ const t=i/36*Math.PI*2, c=cost(t); if(c<cb){ cb=c; tb=t; } }
        for(let st=Math.PI/36;st>.002;st*=.5) for(const t of [tb-st,tb+st]){ const c=cost(t); if(c<cb){ cb=c; tb=t; } }
        Kn.copy(kc).addScaledVector(ku,h*Math.cos(tb)).addScaledVector(kv,h*Math.sin(tb)); (B.kt||(B.kt=[]))[k]=tb; (B.kc||(B.kc=[]))[k]=cb; }
      seg(B.thigh[k],H,Kn); seg(B.shin[k],Kn,A); B.knee[k].position.copy(Kn); along(B.cuff[k],A,Kn,ct); }
    // ブーツの 筒を すねに あわせる（足首で 曲げる。曲がれる はんいまで）。形を まぜた あとも
    function cuffOf(B,k,bt){ const c=bt&&bt.userData.cuff; if(!c) return; const L=bt.userData.bt; sD.set(0,-1,0).applyQuaternion(B.shin[k].quaternion); bootQ(bt,bq); sD.applyQuaternion(qI.copy(bq).invert());
      bF.set(L.fw[0],L.fw[1],L.fw[2]); bL.crossVectors(UP1,bF); const u=Math.max(1e-3,sD.y), fl=Math.max(L.f0,Math.min(L.f1,Math.atan2(sD.dot(bF),u))), sl=Math.max(-L.s,Math.min(L.s,Math.atan2(sD.dot(bL),u)));
      sD.copy(UP1).addScaledVector(bF,Math.tan(fl)).addScaledVector(bL,Math.tan(sl)).normalize(); c.quaternion.setFromUnitVectors(bt.userData.r0,sD); }
    // 手首：手のひらの 向き（palm）を 決めて、ゆび先を 手のひらの 方へ 少し 曲げる（力を ぬいた 手）。手の +y＝ゆび先、+z＝手のひら
    const hM=new THREE.Matrix4(), hX=V(), hY=V(), hZ=V();
    function handBasis(g,a,pn){ hZ.copy(pn).addScaledVector(a,-pn.dot(a)); if(hZ.lengthSq()<1e-4){ g.quaternion.setFromUnitVectors(UP1,a); return; } hZ.normalize();
      hY.copy(a).addScaledVector(hZ,.32).normalize(); hZ.addScaledVector(hY,-hZ.dot(hY)).normalize(); hX.crossVectors(hY,hZ); hM.makeBasis(hX,hY,hZ); g.quaternion.setFromRotationMatrix(hM); }
    // 肩の 可動域（v718）：肩から 手への 向きを むねの 座標で しらべ、うしろへ 引きすぎ（55°まで）・体の うしろで 反対がわへ（12°まで）・前で 反対がわへ（50°まで）を もどす
    const aD=V(), qAI=new THREE.Quaternion();
    function armRom(k,sh,hand){ aD.copy(hand).sub(sh); const L=aD.length(); if(L<1e-4) return hand; aD.multiplyScalar(1/L).applyQuaternion(qAI.copy(qCh).invert());
      const sd=k?-1:1; let x=aD.x, y=aD.y, z=aD.z;
      if(y<.3){ if(z<0){ const lim=Math.tan(55*DG)*Math.max(.05,-y); if(-z>lim) z=-lim; if(sd*x<-Math.sin(12*DG)) x=-sd*Math.sin(12*DG); } else if(sd*x<-Math.sin(50*DG)) x=-sd*Math.sin(50*DG); }
      aD.set(x,y,z).normalize().applyQuaternion(qCh); return sh.clone().addScaledVector(aD,L); }
    const aP=V(), aF=V();
    function arm(B,k,sh,hand,pole,palm){ const el=V(); hand=reachMin(sh,reach(sh,armRom(k,sh,hand),LUA+LFA-.002),EMIN);
      aD.copy(hand).sub(sh).normalize(); aP.copy(pole).addScaledVector(aD,-pole.dot(aD)); // ひじの 向きの てがかりが 肩→手の 線と ほぼ 同じ 向き（手が 肩の 近く・上）なら、むねの 横・下・前へ（ひじが 頭の 上へ はね上がらない）
      if(aP.lengthSq()<.12*pole.lengthSq()){ aF.set(k?-.35:.35,-.7,.6).applyQuaternion(qCh); pole=aP.copy(pole).add(aF.multiplyScalar(pole.length())); }
      ik(sh,hand,LUA,LFA,pole,el); seg(B.uarm[k],sh,el); seg(B.farm[k],el,hand); const g=B.glove[k]; g.position.copy(hand); tD.copy(hand).sub(el);
      if(tD.lengthSq()>1e-8){ tD.normalize(); if(palm) handBasis(g,tD,palm); else g.quaternion.setFromUnitVectors(UP1,tD); } return hand; }
    // 上体：骨盤と むねの 向きを 決めて、背骨（おなか・むね）を 半分ずつ 曲げて・ねじって つなぐ。pel（骨盤の 向き）が なければ まっすぐ（むねと 同じ）
    //  gz：上体を 進む 向き（板の 長さの 向き）の まわりに 起こす（板と いっしょに たおれた 体を、ひざ・腰で 起こす。骨盤は その 4割）
    //  gx：前後（板の 先・うしろ）の 向きにも 起こす（斜面で 板は 前に かたむいても、体は 重力と 加速の 合力の 向きに 立つ）。ga＝その 軸（板の かたむきを もどした 横の 向き）
    const qP=new THREE.Quaternion(), qC=new THREE.Quaternion(), qH=new THREE.Quaternion(), qZ=new THREE.Quaternion(), eP=new THREE.Euler(), Z1=new THREE.Vector3(0,0,1), X1=new THREE.Vector3(1,0,0);
    //  od＝回す じゅん（ない ときは "YXZ"）。v735：スキーは "ZYX"＝前へ 曲げて、ひねって、さいごに 板の 向きの まわりで 起こす（前に かがんで ひねっても 肩の 線が かたむかない）
    function trunk(B,hip,yaw,lean,roll,pel,gz,gx,ga,od){ od=od||"YXZ"; tE.set(lean,yaw,roll,od); qC.setFromEuler(tE); if(pel){ eP.set(pel[0],pel[1],pel[2],od); qP.setFromEuler(eP); } else qP.copy(qC);
      if(gz){ qC.premultiply(qZ.setFromAxisAngle(Z1,gz)); qP.premultiply(qZ.setFromAxisAngle(Z1,gz*.4)); }
      if(gx){ qC.premultiply(qZ.setFromAxisAngle(ga||X1,gx)); qP.premultiply(qZ.setFromAxisAngle(ga||X1,gx*.5)); }
      qH.copy(qP).invert().multiply(qC); rom(qH,70*DG,25*DG,30*DG,40*DG); qC.copy(qP).multiply(qH); qCh.copy(qC); // 背骨の 可動域
      const S=B.sp; S[0].position.copy(hip); S[0].quaternion.copy(qP); S[1].quaternion.identity().slerp(qH,.5); S[2].quaternion.copy(S[1].quaternion);
      const qM=qP.clone().multiply(S[1].quaternion), up=V().set(0,1,0).applyQuaternion(qC), rx=V().set(1,0,0).applyQuaternion(qC), c0=V().set(0,.12,0).applyQuaternion(qP).add(hip), c1=V().set(0,.16+TU,0).applyQuaternion(qM).add(c0);
      return {up,rx,fw:V().set(0,0,1).applyQuaternion(qC),c0,c1,neck:c1.clone().addScaledVector(up,.275),sh:sd=>c1.clone().addScaledVector(up,SHY).addScaledVector(rx,sd*B.shX)}; }
    // 頭：首（むねの 上）から、むねと 頭の 間の 向きに 10cm（cu＝むねの 上向き。なければ まっすぐ 上）
    function headAt(B,neck,yaw,pitch,roll,cu,od){ B.headG.rotation.set(pitch,yaw,roll||0,od||"YXZ");
      qN.copy(qCh).invert().multiply(B.headG.quaternion); rom(qN,45*DG,55*DG,35*DG,70*DG); B.headG.quaternion.copy(qCh).multiply(qN); // 首の 可動域（むねに 対して）
      if(cu){ tB.set(0,1,0).applyQuaternion(B.headG.quaternion).add(cu).normalize(); B.headG.position.copy(neck).addScaledVector(tB,.1); } else B.headG.position.copy(neck).add(tB.set(0,.1,0)); }
    // 肩：手を 前へ のばすと 肩も 前へ（〜4.5cm）、上げると 上がり、下げると 少し 下がる
    function girdle(sh,hand,T){ tD.copy(hand).sub(sh); const L=tD.length()||1, f=tD.dot(T.fw)/L, u=tD.dot(T.up)/L; return sh.addScaledVector(T.fw,.045*Math.max(-.5,Math.min(1,f))).addScaledVector(T.up,.035*Math.max(-.4,Math.min(1,u+.2))); }
    // 重心（板の 上の 座標）：体の 部分の 重さの 割合で 平均（腰 .142・おなか .139・むね .216・頭 .081・腕 .1・脚 .293・足 .029）
    const cmO=V();
    function comOf(B,T,hip,fa,fb){ cmO.set(0,0,0).addScaledVector(hip,.142).addScaledVector(T.c0,.139).addScaledVector(T.c1,.096).addScaledVector(tD.copy(T.c1).addScaledVector(T.up,.2),.12).addScaledVector(B.headG.position,.081);
      for(let k=0;k<2;k++) cmO.addScaledVector(B.uarm[k].position,.028).addScaledVector(B.farm[k].position,.016).addScaledVector(B.glove[k].position,.006).addScaledVector(B.thigh[k].position,.1).addScaledVector(B.shin[k].position,.0465);
      return cmO.addScaledVector(fa,.0145).addScaledVector(fb,.0145); }
    // 小さな ゆらぎ（バランスを とる・息・目を くばる）：周期の ちがう 波を 重ねて、同じ 動きを くりかえさない（−1〜1）
    const nz=(t,a)=>Math.sin(t*a)*.55+Math.sin(t*a*2.13+1.7)*.3+Math.sin(t*a*3.71+4.1)*.15;
    const snowY=(x,ln)=>x*Math.tan(Math.max(-1.2,Math.min(1.2,ln))); // 体ごと かたむいた 中での 雪の 面の 高さ
    const SKF={l0:null,lv:0}; // v731：スキーの ターンの 流れ（体の かたむきが かわる はやさ。記録の 再生でも 同じに 出る）
    const LWX=.18; // v731：急な 斜面でも 足の 間（左右の ブーツの 中心、雪の 上）は 36cm まで。内の 板の 先行（前後 約9.5cm）を 入れても 38cm まで
    function poseSki(P){ const cs0=P.cs||0, vS0=sst(5,13,P.v||0), Bw=(ARMS[armIdx]||{}).bogen?(1-(P.sk||0))*(1-P.air):0, B=SB, c=P.c, tk=P.tk, ai=P.air, s=P.s, ti=P.ti, plow=Bw*(.8+.2*P.bk), dc=P.dc||0, gr=P.grab||0, sk=P.sk||0, ph=P.ph||0, q=ph%1,
        th=Math.max(-1.45,Math.min(1.45,P.lean+cs0)), cTh=Math.cos(th), sTh=Math.sin(th), lw0=.1+.008*ti-.008*P.bk*(1-Bw)+.012*dc*(1-Bw), lwS=lw0+(Math.min(LWX,lw0/Math.max(.3,cTh))-lw0)*(1-ai),
        lw=Math.min(.112,lw0)*Bw+lwS*(1-Bw)+.08*plow, // v738：Lw＝踏んばり（速い ターンの 横の 力。体が 新しい ターンの 内へ たおれてから）：外の 脚を のばし（ひざ 約36°）、腰を 内へ、板を もっと たおす。v731：th＝体から 見た 雪の 面の かたむき。lw＝雪の 上で はかる 板と 板の 間の 半分：体から 見た 足の 間（腰の はば 約20cm）は かえず、雪が かたむく（急な 斜面・深い ターン）と 雪の 上では ひろがる。ただし LWX まで。ボーゲンの ハの字は べつ
        Lw=Math.max(0,Math.min(1,P.ld||0))*(1-sk)*(1-Bw)*(1-ai)*(1-tk), sgB=P.lean>0?1:P.lean<0?-1:0, eA=(.07+.1*dc)*ti*(1-sk)*(1-Bw)*(1-ai), eL=.1*Lw*sgB, fa=P.v2===0?0:Math.max(-.05,Math.min(.09,.55*(P.ps||0)))*(1-sk)*(1-ai)*(1-Bw), // v730：eA＝板を 体より 深く たおす（v731：雪に 対して 70° まで）、fa＝前後の 重心（加速で 前。減速でも うしろへは 少しだけ）
        fw=(P.fw!=null?P.fw:.7*sst(4,18,P.v||0))*(1-sk)*(1-ai)*(1-Bw), cO=.22+.5*ti+.1*Math.max(0,Math.min(1,((P.v||0)-8)/14)), cP=Math.max(c,cO); // v731：fw＝速さ・急な 斜面で 前傾（記録に ない ときは 速さから）、cP＝ターンの 中も 前の 版の 曲げで 上体を 前へ
      { const d=P.dt||0; if(d>0&&d<.25&&SKF.l0!=null){ const r=Math.max(-5,Math.min(5,(P.lean-SKF.l0)/d)); SKF.lv+=(r-SKF.lv)*(1-Math.exp(-d*10)); } SKF.l0=P.lean; }
      const lv=SKF.lv, sgL=P.lean>.02?1:P.lean<-.02?-1:0, ent=sst(.15,1.2,sgL*lv)*(1-Bw)*(1-sk)*(1-ai), fin=sst(.15,1.2,-sgL*lv)*(1-Bw)*(1-sk)*(1-ai), xo=sst(.4,1.6,Math.abs(lv))*Math.exp(-((P.lean/.3)**2))*(1-Bw)*(1-sk)*(1-ai); // ent＝ターンの 入り（かたむきが 深く なる）、fin＝ぬけ（もどる）、xo＝切りかえ
      // スケーティング（クロスカントリーの V2）：すべる 板の 上に 腰・ひざ・鼻を そろえ、もう 片方の 足は 外・うしろへ のびきるまで けり出し、低く 体の 下へ もどす
      const hx=xcHipX(ph)*sk, dip=(.085*xcBump(q,.99,.45)+.03*xcBump(q,.78,.3))*sk, cr=xcBump(q,.22,.42)*sk, F=[xcFoot(ph),xcFoot(ph-1)]; // F[0]＝左の 足、F[1]＝右。dip＝けり出しで 腰を 落とす、cr＝ストックで 上体を まるめる
      for(let k=0;k<2;k++){ const sd=k?-1:1, g=SK[k], f=F[k];
        g.position.set(sd*lw*cTh*(1-sk)+hx+sd*f[0]*sk,sd*lw*sTh*(1-sk)+ai*(.08+.03*sd*s)+.1*gr+f[2]*sk,(sd===s?.075*ti:-.02*ti)*(1-sk)+f[1]*sk); // v731：板は 雪の 面に そって ならべる（体を たおしても 急な 斜面でも、雪の 上の 板の 間は 36cm より ひらかない）
        const rz=sd*f[4]*sk+sd*.1*plow-s*eA-eL; g.rotation.set(-.14*ai-.08*gr,-sd*.28*plow+sd*f[3]*sk,rz+(th+Math.max(-1.22,Math.min(1.22,rz-th))-rz)*(1-sk)); g.updateMatrix(); } // v731：板の 開き（ヨー）は ハの字・スケーティング だけ。雪に 対する 板の たおれは 70° まで // ハの字は 内エッジで。カービングは 板を ターンの 内へ もう少し たおす
      const t=P.t||0, hipZ=(-.095-.04*c+.04*ti*(1-.5*Bw)-.07*tk+.02*plow+.03*ai)*(1-sk)+.06*sk+.35*fa+.035*xo+.015*fw, hipX=(s*.05*ti+sgB*.06*Lw)*(1-sk)*(1-2*Bw)+hx; let hipY=.84-.17*Math.max(c,.85*cO*(1-.6*sst(.35,.95,Math.abs(th))*(1-Bw)))-.27*tk-.07*plow-.1*ai-.04*gr-.012*sk-.2*dc-dip*.8+.007*nz(t,1.3)*(1-sk)-.025*fw; // ボーゲンの ターンは 腰を 外の 板の 上へ。v731：切りかえは 腰を 前へ（次の ターンへ ぬける）。v735：腰を うしろへ 引かない（ターン・深い ターン・ボーゲンでも 足の 上。すねと 上体は ほぼ 平行）
      const yT=P.cr+.2*hx+.03*nz(t,.7)*(1-sk), kU=.86-.06*dc, pT=.47+.22*cP+.6*tk+.08*ai+.25*gr+.11*sk+.3*cr+.1*Bw+.04*dc+.07*fw+.02*nz(t,.9), roll=P.lean*kU-.25*hx+s*.07*ti*Bw; // v735：上体は かたむきの 86% を もどして 起こす（アンギュレーション。肩の 線を 水平に 近く、上体は 外の スキーの 上）。深い ターンは 少しだけ 内へ。ボーゲンも すねと 平行に 近く 前へ
      const pel=[.45*Math.max(0,pT-.08),P.cr*.4+.5*hx,P.lean*.36-.3*hx], pq=pelQ(new THREE.Quaternion(),pel,0,0,0,"ZYX"), An=[0,1].map(k=>V().set(0,SKA,-.092).applyMatrix4(SK[k].matrix)), hj=[0,1].map(k=>V().set(k?-.1:.1,0,0).applyQuaternion(pq)); // 骨盤（むねの 前の かたむきの 45%・ひねりの 4割。v735：かたむきの 36% を もどす＝腰も 水平に 近く）と 脚の つけね
      { const wO=Math.max(sst(.45,1.05,Math.abs(th))*ti,Lw)*(1-sk)*(1-Bw)*(1-ai)*(1-tk); if(wO>0){ const kO=Lw>.05&&sgB?(sgB>0?1:0):(th>0?1:0), A=An[kO], dx=hipX+hj[kO].x-A.x, dz=hipZ+hj[kO].z-A.z, rO=.77+.02*Lw, r=rO*rO-dx*dx-dz*dz; if(r>0){ const yO=A.y-hj[kO].y+Math.sqrt(r); if(yO>hipY) hipY+=(yO-hipY)*wO; } } } // v731：深く たおす ターン・急な 斜面では 下（外）の 脚を 長く（v732：ひざ 約45°。腰を かがめて すわらない）して 雪を おし、内の 脚を たたむ（板を はなさずに）
      for(let k=0;k<2;k++) hipY=hipUp(hipY,V().set(hipX+hj[k].x,hipY+hj[k].y,hipZ+hj[k].z),An[k]); // ひざを 140° より 曲げない
      const hip=V().set(hipX,hipY,hipZ), pc={q:pq,c:hip};
      for(let k=0;k<2;k++){ const sd=k?-1:1, yw=sd*F[k][3]*sk; legs(B,k,hip.clone().add(hj[k]),An[k],V().set(-sd*.35*plow+Math.sin(yw)+s*(sd===s?.55:.3)*ti*(1-sk)*(1-Bw),.1,Math.cos(yw)),.24,SK[k].userData.boot,pc); } // ひざは 板の 向きへ。ターンでは 両ひざを 内へ（内の ひざは もっと）：外の 脚は 長く、内の 脚は たたむ
      B.pelvis.position.copy(hip); B.pelvis.quaternion.setFromEuler(eP.set(pel[0]*.5,pel[1],pel[2],"ZYX"));
      const T=trunk(B,hip,yT,pT,roll,pel,0,.6*fa,null,"ZYX"); // 前後の 重心に あわせて 上体ごと 前・うしろへ
      headAt(B,T.neck,P.cr*.6+.05*hx+.06*nz(t,.45)*(1-sk),-(.3+.18*cP+.46*tk)-.16*sk-.28*cr+.03*nz(t,.6)+.6*fa,P.lean*.95,null,"ZYX"); // 頭は 体の かたむきを もどして 水平に（むねより 起こす：目は 水平に 近く）
      // ストック：ターンの 切りかえで 内がわを つく。スケーティングは 1歩ごとに 両手で 前に ついて、上体を まるめて うしろへ おす
      const AR=ARMS[armIdx]||ARMS[0], g=a=>a[0]+(a[1]-a[0])*vS0; // えらんだ 腕の 形（ゆっくり〜速いを まぜる）
      const A=pInterp(XCA,q,1), pw=xcPl(q), cS=Math.cos(yT), sS=Math.sin(yT), vS=vS0;
      for(let k=0;k<2;k++){ const sd=k?-1:1, pl=(P.plant.side===sd?P.plant.k:0)*(1-sk)*(1-.5*sst(10,16,P.v||0))*(1-Bw), ins=s===sd?ti:0, out=s===-sd?ti:0, sh=T.sh(sd); // v736：腕の つけねは 体（上着）の 肩。腰から むねの 向きへ まっすぐ 47cm だと、腰で 曲がる 背骨より 約7cm 前に 出て いた（スノボと 同じ 決め方に）
        // 手（v735）：肩から 決める。えらんだ 腕の 形（ARMS）の「肩 → 手」（前 f・下 d・外 w）を 速さで まぜ、ターンの 外・内の 手を ずらし、上体の ひねり（yw の 割合。外の 手は 半分だけ：
        //  うしろへ まわらない）で まわして、上体と 同じだけ 起こす（肩の 線が 水平に 近いので 手も 左右 そろう）。内の 手は 少し 低く、外の 手は 水平に（外の ひじが 上がらない）。小さな ゆらぎ つき
        //  v731：手の 流れ（固めない）：ターンの ぬけで 外の 手（次に ストックを つく 手）を 前へ・少し 上へ（ストックの 先も 前へ ふる）、入りで 内の 手を 前へ、切りかえで 両手を 前へ。
        //  どれも 小さく（体を ひねらない・内へ 乗らない）。止まる ときは 両手を 前（谷）へ
        //  v736：速い ターンでも はばは ほぼ そのまま（約70cm）。内の 手は 上体の ひねりに 半分だけ ついていき（体の まん中へ 寄らない）、内・外の ずらしは かたむき e に 合わせる（小回りの 切りかえで 片手だけ 開かない）
        const e=Math.min(1,Math.abs(P.lean)/.5), eo=.35+.65*e, yH=yT*AR.yw*(1-.55*out-.5*ins), cy=Math.cos(yH), syw=Math.sin(yH), swg=fin*(s===-sd?ti:0), enI=ent*ins, cmp=1-.03*ti*vS0;
        const iw=Math.max(0,Math.min(1,sd*P.lean/.12)), ow=Math.max(0,Math.min(1,-sd*P.lean/.12)), kA=kU-.12*iw+.08*ow, cA=Math.cos(P.lean*kA), sA=Math.sin(P.lean*kA);
        // v739：ターンで 腕を 広げる（👐 の スライダー、0＝広げない）。ニュートラル（まっすぐ・切りかえ）では ふつうの 位置、ターンで 体が かたむくほど 両手を 外へ・少し 上へ・前へ 開いて バランスを とる
        const spH=(AR.sp||0)*sst(.04,.5,Math.abs(P.lean));
        const ax=sd*(g(AR.w)+AR.o[0]*eo*out+AR.i[0]*e*ins+spH)*cmp, ay=-g(AR.d)+.02*pl+AR.o[1]*eo*out+AR.i[1]*e*ins+.015*swg+.01*enI-.015*xo+.35*spH, az=g(AR.f)+.05*pl+AR.o[2]*eo*out+(AR.i[2]+.03)*e*ins+.14*P.bk+.05*swg+.03*enI+.03*xo+.1*spH, bx=ax*cy+az*syw;
        let hand=V().set(sh.x+bx*cA-ay*sA+.008*nz(t+k*3,1.1),sh.y+bx*sA+ay*cA+.008*nz(t+k*5,1.4),sh.z-ax*syw+az*cy);
        if(dc>.01&&ins>0) hand.lerp(V().set(sd*.36,snowY(sd*.36,P.lean+cs0)+.34,hipZ+.38),.45*dc*ins); // 深い カービング：内の 手は 雪の 方へ（さわるほどは 下げない）。v736：外の 手は むねの 高さ・外の まま（前へ よせて 体の まん中へ 入れない）
        // v735：クローチングは 両手を あごの 前（肩の 高さ・肩の 27cm 前）に そろえ、ひじは ひざの 前へ。空中は 手を 体の 前（腰〜むねの 高さ）に
        hand.lerp(V().set(-sd*.07,-.05,.27).add(sh),tk).lerp(V().set(sd*.16,-.17,.27).add(sh),ai).lerp(k?V().set(-(lw+.07),.13*ai+.16*gr+.07,hipZ+.1):V().set(.55,hipY+.36,hipZ+.08),gr) // グラブ：右手で 右の 板の 外がわ（ブーツの 下）を つかみ、左手は 横へ
          .lerp(V().set(sd*A[0]*cS+A[2]*sS,A[1],-sd*A[0]*sS+A[2]*cS).add(sh),sk); // スケーティングの 手は 肩から（腰が 左右に ゆれても 両手が そろう）
        const ex0=sd*g([AR.el[0][0],AR.el[1][0]]), ey0=g([AR.el[0][1],AR.el[1][1]])-.45*out-.35*P.bk, ez0=g([AR.el[0][2],AR.el[1][2]]), ex1=ex0*cy+ez0*syw, ez1=-ex0*syw+ez0*cy; // ひじの 向きも 腕の 形から：手と 同じだけ 上体の ひねり・かたむきに 合わせる（板の 向きの ままだと、ターンや 横すべりで 上体が 回ると ひじが 横へ 上がる）。外の ひじ・止まる ときの ひじは 下へ
        hand.sub(sh).multiplyScalar(1-(1-ARK)*(1-gr)).add(sh); // v739：腕が 短く なった ぶん 手も 肩へ（グラブで 板を つかむ 手は そのまま）
        if(sk<.5) hand=reach(sh,hand,.545*ARK); // v731：ひじを つっぱらない（いつも 少し 曲げて やわらかく）
        hand=arm(B,k,sh,hand,V().set(ex1*cA-ey0*sA,ex1*sA+ey0*cA,ez1).lerp(V().set(sd*.15,-1,.3),Math.max(tk,.5*ai)).lerp(V().set(sd*.15,-.4,-.9),sk)); // クローチングの ひじは 下・前へ。スケーティングは うしろへ
        // ストック：にぎった こぶしの 下から、上体に 対して いつも 同じ 角度で 持つ（ターンで ふりまわさない。上体と いっしょに 少し かたむく だけ）。
        //  向きは 腕の 形ごとに ゆっくり〜速いで かわる。体が たおれて 先が 雪に とどくと、ささらずに 雪の 上に のる
        const mx=j=>AR.pd[0][j]+(AR.pd[1][j]-AR.pd[0][j])*vS, wx=sd*mx(0), wy=mx(1), wz=mx(2)+.4*swg, wl=Math.hypot(wx,wy,wz), ex=(wx*cA-wy*sA)/wl, ey=(wx*sA+wy*cA)/wl, ez=wz/wl;
        const tip=V().set(hand.x+ex*SKP,hand.y+ey*SKP,hand.z+ez*SKP), eh=Math.hypot(ex,ez)||1;
        for(let it=0;it<2;it++){ const gy=snowY(tip.x,P.lean+cs0)+.01; if(tip.y>=gy) break; const dy=Math.max(0,hand.y-gy), r=Math.sqrt(Math.max(0,SKP*SKP-dy*dy)); tip.set(hand.x+ex/eh*r,gy,hand.z+ez/eh*r); }
        const pW=sst(0,1,pl);
        if(pW>0){ const ax=sd*.42-hand.x, az=hipZ+.75-hand.z, ah=Math.hypot(ax,az)||1, dy=Math.max(0,hand.y-snowY(sd*.44,P.lean+cs0)-.02), r=Math.sqrt(Math.max(0,(SKP-.02)**2-dy*dy)); tip.lerp(V().set(hand.x+ax/ah*r,hand.y-dy,hand.z+az/ah*r),pW); } // つくより「ふれる」：手首で 先を 少しだけ 前へ ふって、次の ターンの 方へ 少し 前の 雪に そっと。手は すぐ 前へ もどす
        tip.lerp(V().set(sd*.2,hipY+.02,hipZ-.8),tk).lerp(V().set(sd*.42,hipY-.3,hipZ-.55),ai);
        if(sk>0){ const dx=sd*A[3]*cS+A[5]*sS, dz=-sd*A[3]*sS+A[5]*cS, dl=Math.hypot(dx,A[4],dz), hl=Math.hypot(dx,dz)||1, gy=snowY(hand.x,P.lean+cs0)+.02, dy=Math.max(0,hand.y-gy), r=Math.sqrt(Math.max(0,(SKP-.02)**2-dy*dy));
          tip.lerp(V().set(hand.x+dx/dl*SKP,hand.y+A[4]/dl*SKP,hand.z+dz/dl*SKP).lerp(V().set(hand.x+dx/hl*r,hand.y-dy,hand.z+dz/hl*r),pw),sk); } // ついている あいだは 先が ちょうど 雪に とどく 向き
        if(gr>0) tip.lerp(V().set(hand.x+sd*.25,hand.y-.35,hand.z-.9),gr); // グラブの あいだは ストックを うしろへ
        const d=tip.sub(hand).normalize(); poleAt(B,k,hand,d); } }
    // スノボ（v716）：重心を 物理で 決まる 線の 上に のせる（内がわの エッジを とおり、遠心力と 重力の 合力の 向き）。板の かたむき（ep）＝重心の かたむき（phi）＋アンギュレーション。
    //  まず 形（上手な 人の 写真から）を 作り、重心を はかって、線に のるまで 腰を つま先・かかとの 方へ ずらす（3回まで）。空中・スケーティング・グラブは 形の まま
    //  形：ふだんは 背すじを のばして ひざを 曲げ、前の 手は 板の 先の 方へ むねの 高さで のばし、後ろの 手は 力を ぬいて 後ろの ももの 横。
    //  トゥ：ひざを 雪へ 入れ（後ろの ひざを 前の ひざへ よせる）、上体を 前へ たおして 頭は 上げる。ヒール：腰を 落とし、むねを ひざの 上へ、両手を 前（つま先がわ）へ。
    //  深い ターン：内の 手（後ろの 手）で 雪を なで、外の 手（前の 手）は 上げて バランス。慣性：板の かたむきが 急に かわると、むねと 手は 少し おくれて ついてくる
    const IN={cs:0,csv:0,hx:[0,0],hv:[0,0]}, fA=V(), kF=V(), kR=V(), gA=V();
    function poseBoard(P){ const B=BB, c=P.c, tk=P.tk, ai=P.air, bk=P.bk, s=P.s, ti=P.ti, toe=s<0?ti:0, heel=s>0?ti:0, sk=P.sk||0, q=(P.ph||0)%1, gr=P.grab||0, lift=.15*ai+.08*gr, dt=P.dt||0;
      const ST=BDST[bdIdx]||BDST[0], sl=ST.sl*(1-sk), hz=ST.half, dc=P.dc||0, ep=P.lean, phi=P.phi==null?ep:P.phi, es=ep+(P.cs||0), fa=(P.fa||0)*(1-sk)*(1-ai), ps=(P.ps||0)*(1-sk)*(1-ai), fw=(P.fw!=null?P.fw:.7*sst(4,18,P.v||0))*(1-sk)*(1-ai)*(1-gr), eL=.125*Math.abs(Math.tan(Math.max(-1.25,Math.min(1.25,es))))*(1-ai); // eL＝深く たおすと 内の エッジで 立つ ぶん 持ち上げる
      const wS=Math.max(0,Math.min(1,P.sym||0)), wS1=1-wS, Sy=ST.hy||0, Sz=(ST.hz||0)*wS1, Syo=(ST.yo||0)*wS1, Sln=ST.ln||0, Shd=(ST.hd||0)*wS1, FH=ST.fh||[0,0,0], RH=ST.rh||[0,0,0], Sd0=ST.d0||.88, Sdv=ST.dv||9; // フリーの 滑り方ごとの 形（スケーティングでは 消える）
      const nu=(.12*ai+(ST.nu||0)*(1-sk)*(1-ai)*(1-gr))*wS1, cN=Math.cos(nu), sN=Math.sin(nu), ld=P.v2===0?0:(ST.ld||0); // nu＝板の 先を 上げる（空中・サーフ）、ld＝上体が 先に 回る（フリー）
      const nuP=p=>{ if(!nu) return p; const y=p.y-lift-eL, z=p.z; p.y=lift+eL+y*cN+z*sN; p.z=z*cN-y*sN; return p; }; // 板と いっしょに 回した 足首の 位置
      BG.position.y=lift+eL; BG.rotation.set(-nu,0,.3*gr); // グラブは 板を ひねる
      { const sw=ST.sl?.3:.12+.14*Math.max(sk,ai); for(const g of BGf){ const bb=g.userData.boot; if(bb&&bb.userData.bt) bb.userData.bt.s=sw; } } // ブーツが 横へ 曲がる はんい：フリーで 滑る ときは せまく（ガニ股に しない）。スケーティング・空中・スラロームは 広く
      // スケーティング（スケートボードの ように）：前の 足は ビンディングの まま、後ろの 足を はずして 板の つま先がわ（前の 足の 横）に 置き、
      //  雪を うしろへ おしながら 足を のばす（足は 雪に ついた まま。速いほど 長く うしろへ）。最後に かかとを 上げて つま先で けり、少し 浮かせて 前へ もどす
      { const A0=ST.ang[0], A1=ST.ang[1], m=(A0-A1)/2; BGf[0].rotation.y=A0+(m-A0)*wS; BGf[1].rotation.y=A1+(-m-A1)*wS; } // v731：スイッチで 回る 途中は ビンディングを 前後 対称の 角度へ（入れかわる 所で とばない）
      const pk=bdPk(q), up=bdUp(q), st=Math.max(.32,Math.min(.55,.3+.22*(P.v||0))), tO=bdToe(q)*sk, sO=Math.sin(tO);
      const a0=BGf[0].rotation.y, a1=BGf[1].rotation.y, foot=nuP(V().set(.062*Math.cos(a1),.13+lift+eL,-hz-.062*Math.sin(a1))).lerp(V().set(-.29-.04*pk,.085+up,.24-st*pk),sk);
      rearBoot.visible=sk<.02; FB.visible=!rearBoot.visible; if(FB.visible) FB.rotation.set(0,-.1+(Math.PI/2-.2)*sk,tO);
      foot.y+=.14*sO-.106*(1-Math.cos(tO)); foot.z+=.106*sO; // かかとを 上げると 足首は 前・上へ
      if(FB.visible) FB.position.copy(foot).sub(tD.set(.062,.106,0).applyEuler(FB.rotation)); // はずした ブーツは 足首（筒の 中心線）が 足の 点に くる ように
      nuP(fA.set(.062*Math.cos(a0),.13+lift+eL,hz-.062*Math.sin(a0))); gA.set(Math.cos(ep),Math.sin(ep),0); // gA＝前後に 起こす 軸（板と いっしょに たおれる 前の 横の 向き）
      if(dt>0&&dt<.25){ const m=Math.ceil(dt/.016), h=dt/m, ea=Math.max(-50,Math.min(50,P.ea||0)); for(let i=0;i<m;i++){ IN.csv+=(-64*IN.cs-9*IN.csv+.2*ea)*h; IN.cs+=IN.csv*h; for(let k=0;k<2;k++){ IN.hv[k]+=(-120*IN.hx[k]-12*IN.hv[k]-.28*ea)*h; IN.hx[k]+=IN.hv[k]*h; } } }
      const t=P.t||0, onE=(1-sk)*(1-ai)*(1-gr), dp=Math.min(1,dc*(toe+heel)), tw=toe>heel;
      const hipY=(.825+Sy-.07*c*(1-.3*heel)-.15*Math.max(0,c-(.22+.5*ti+.1*Math.max(0,Math.min(1,((P.v||0)-8)/14))))*(1-ai)-.02*toe-.05*heel-.2*tk*(1-.4*sl)-.05*bk-.09*ai-.16*dc*(1-.65*heel)-.07*sl-.05*gr-.05*fw)*(1-sk)+(.79-.045*pk+.1*up)*sk+.007*nz(t,1.2)*(1-sk)+eL, hipZ=(.04*fa+.07*tk+Sz+.035*fw)*(1-sk)+(.2+.02*pk)*sk; // 加速は 前足に 乗る。v731：速い・急な 斜面は 前足へ（fw）
      const tsk=(P.tsk||0)*(1-sk)*(1-ai), yP=(-Math.PI/2+(.3+.5*Syo+.7*sl-.35*tsk+.14*tk*(1-.5*sl)+.15*ld*P.cr)*wS1)*(1-sk)+(-.42-.14*pk)*sk, lr=V().set(Math.sin(.5*Syo)*.1,0,Math.cos(.5*Syo)*.1).lerp(V().set(Math.cos(yP)*.1,0,-Math.sin(yP)*.1),Math.max(sk,sl)); // lr＝腰から 左（前の 足）の つけねへ（スラロームは 腰と いっしょに 回す）
      kF.set(-1,.12,-.15+.06*toe+(ST.kf||0)).lerp(V().set(-.58,.12,.81),sl).lerp(V().set(-.55,.12,.85),sk).lerp(V().set(-1,.12,-.18),wS); kR.set(-1,.12,.22+.2*toe+(ST.kr||0)).lerp(V().set(-.66,.12,.75),sl).lerp(V().set(-.3,.1,1),sk).lerp(V().set(-1,.12,.18),wS); // ひざは つま先の 向きで 少し 内へ（ガニ股に しない）。トゥは 後ろの ひざを 前の ひざへ よせる
      // 上体：むねは つま先がわ（−x）を 向いて 板の 先へ 少し ひらく（ヒールは もう少し）。背骨は 骨盤から 半分ずつ 曲がり・ねじれる。ターンの 入りは 肩を 板の 先の 方へ 少し 下げる
      const yaw=(-Math.PI/2+(.55+Syo+.62*sl+P.cr*(.35+.5*ld)-.25*bk+.05*heel-.04*toe-.75*tsk+.34*tk*(1-.5*sl))*wS1)*(1-sk)+(-.36-.1*pk)*sk, // 加速（tk）は 体を 板の 先の 方へ 少し 向ける
        lean=(.14+Sln+.12*c+.1*toe*dc+.3*tk+.25*ai+.14*sl+.15*gr+.22*fw)*(1-sk)+(.28+.09*pk)*sk, roll=-.06*fa*(1-sl), pel=[.45*Math.max(0,lean-.08),yP,0], // lean：空中は かがみすぎない
        gz=((ep-(phi>0?.45:.85+.15*dc)*phi)*(1-ai)+IN.cs*onE)*(1-sk); // gz＝上体を 起こす 角度：ヒールは 重心の かたむきの 4割半だけ 内へ（外傾：上半身は 下半身より 起こす）、トゥは 重心と 同じだけ 前へ（深いと もっと。腰は 板の 上に 残る）
      // 頭：進む 先（板の 先）を 見て、ターンの 内がわを 少し 見る。かがむほど 頭を 上げ、かたむきの 4分の3を もどして 目を 水平に
      const hY=(yaw+(.8+Shd-.45*sl-.1*bk+.2*phi+.25*ld*P.cr)*wS1)*(1-sk)+(-.14+.04*pk)*sk+.05*nz(t,.45)*(1-sk), hP=(-.06+.7*ps)*(1-sk)-lean*.75*sk+.03*nz(t,.6), hR=ep*.75*(1-sk);
      const drag=Math.max(P.drag!=null?P.drag:sst(Sdv,Sdv+2,P.v||0)*Math.max(0,Math.min(1,(ti-Sd0)/(1-Sd0))),.95*dp)*(1-sl)*(1-.7*bk), sn=V().set(Math.sin(es),-Math.cos(es),0); // drag＝内の 手で 雪を なでる 強さ（止まる ときは ほぼ なでない）、sn＝雪の 方
      const pF=V().set(.1,-1,-.15).normalize(), pR=V().set(.2,-.3,1).normalize().lerp(V().set(0,-1,.1),.8*Math.max(toe,heel)).lerp(sn,drag).normalize(); if(wS>0){ pF.lerp(V().set(.15,-1,-.1).normalize(),wS).normalize(); pR.lerp(V().set(.15,-1,.1).normalize(),wS).normalize(); } // 手のひら：前の 手は 下、後ろの 手は ももの 方（深い ターンは 雪の 方）
      const bR=()=>FB.visible?FB:BGf[1].userData.boot; let gzE=0; // gzE＝腰で つりあえない ぶんを 上体で（前・うしろへ）
      // 腰の 左右の はんい：すねが ブーツの 曲がれる はんい（前へ f0〜f1・横へ ±s）の どこかに ある とき、ひざから もも（.43m）で とどく 所（腰の 高さ hy・前後 hz で）。
      //  ビンディングの 向きに よらない（スラロームは ひざが 板の 先の 方へ 曲がる）
      const hxR=(hy,hz)=>{ let lo=-.45, hi=.45; for(let k=0;k<2;k++){ const A=k?foot:fA, bt=k?bR():BGf[0].userData.boot, L=bt.userData.bt, jx=k?-lr.x:lr.x, jz=hz+(k?-lr.z:lr.z); bootQ(bt,bq); bU.set(0,1,0).applyQuaternion(bq); bF.set(L.fw[0],L.fw[1],L.fw[2]).applyQuaternion(bq); bL.crossVectors(bU,bF);
          let mn=1e9, mx=-1e9; for(let i=0;i<=6;i++) for(let j=-2;j<=2;j++){ sD.copy(bU).addScaledVector(bF,Math.tan(L.f0+(L.f1-L.f0)*i/6)).addScaledVector(bL,Math.tan(L.s*j/2)).normalize();
            const kx=A.x+LS*sD.x, ky=A.y+LS*sD.y, kz=A.z+LS*sD.z, r=LT*LT-(hy-ky)**2-(jz-kz)**2; if(r>=0){ const q=Math.sqrt(r); mn=Math.min(mn,kx-q-jx); mx=Math.max(mx,kx+q-jx); } }
          if(mx>=mn){ lo=Math.max(lo,mn); hi=Math.min(hi,mx); } } return lo<hi?[lo,hi]:[(lo+hi)/2,(lo+hi)/2]; };
      let hY2=hipY; // 腰の 高さ（ヒールで 腰を うしろへ 出せない ときは 腰を 落として すわる）
      function place(hx,hzz){ const hip=V().set(hx,hY2,hzz);
        for(let k=0;k<2;k++){ const A=k?foot:fA, jx=hx+(k?-lr.x:lr.x)-A.x, jz=hzz+(k?-lr.z:lr.z)-A.z, r=(LT+LS-.015)**2-jx*jx-jz*jz; if(r>.01) hip.y=Math.min(hip.y,A.y+Math.sqrt(r)); } // 脚の とどく 所（足首は ビンディングから はなさない）
        for(let k=0;k<2;k++){ const A=k?foot:fA; hip.y=hipUp(hip.y,V().set(hx+(k?-lr.x:lr.x),hip.y,hzz+(k?-lr.z:lr.z)),A); } // ひざを 140° より 曲げない（近すぎる ときは 腰を 上げる）
        const pc={q:pelQ(new THREE.Quaternion(),pel,gz+gzE,.85*ps+.28*tk*(1-sk)+.1*fw,gA),c:hip};
        legs(B,0,hip.clone().add(lr),fA,kF,.2,BGf[0].userData.boot,pc); legs(B,1,hip.clone().sub(lr),foot,kR,.2,bR(),pc);
        B.pelvis.position.copy(hip); B.pelvis.rotation.set(pel[0]*.5,yP,0);
        const T=trunk(B,hip,yaw,lean,roll,pel,gz+gzE,.85*ps+.28*tk*(1-sk)+.1*fw,gA); headAt(B,T.neck,hY,hP,hR,T.up); // 加速は 板の 先の 方へ 前傾
        const shL=T.sh(1), shR=T.sh(-1);
        // 手（フリー）：うでは ひじを 曲げずに 長く、板の 線に そって ひくく のばす（前の 手は 板の 先の 方へ、後ろの 手は 板の 後ろの 方へ）。
        //  ひじを 曲げて 両手を 体の 前に 出さない。前の 手を 肩の 高さで 前へ 突きだす（指さす ような）形も しない。
        //  前の 手は 斜め下（腰の 高さ くらい）へ、板の 先の 方へ 力を ぬいて のばす。体の かたむきに あわせて うでで バランスを とる：
        //  ヒール（うしろへ かたむく）は 前の 手を 板の 先の 方へ、後ろの 手は 後ろの ひざの 前へ 下げる。
        //  トゥ（前へ かたむく）は 前の 手を 板の 先の 方へ ひくく、後ろの 手を つま先がわ（内）の 雪の 方へ 下げる。
        //  速いほど うでを ひろげる。止まる ときは 前の 手を もっと 下げる。雪を なでるのは 深い ターンだけ（後ろの 手）。慣性で 少し おくれる
        const hb=Math.min(1,heel), tb=Math.min(1,toe), spd=Math.max(0,Math.min(1,((P.v||0)-3)/7)); // 手の 位置は むねの 向き（rx＝前の 肩の がわ・up・fw＝むねの 前）で きめる。トゥは むねが 板の 先へ 回るので、前の 手は むねの 前（板の 先）へ
        let front=shL.clone().addScaledVector(T.rx,.36+.04*hb-.16*tb+.04*spd-.06*bk+.7*FH[0]).addScaledVector(T.fw,.12+.04*hb+.26*tb+.04*bk+.7*FH[1]).addScaledVector(T.up,-.42+.03*hb-.02*tb-.1*bk+.7*FH[2]).add(V().set(IN.hx[0]*onE+.015*nz(t,1.1),.015*nz(t+2,1.3),0)),
          rear=shR.clone().addScaledVector(T.rx,-.24-.05*hb+.06*tb-.04*spd-.7*RH[0]).addScaledVector(T.fw,.08+.1*hb+.16*tb+.7*RH[1]).addScaledVector(T.up,-.48+.04*hb+.02*tb+.7*RH[2]).add(V().set(.1*bk+IN.hx[1]*onE,.015*nz(t+4,1.2),0));
        rear.lerp(V().set(.34,snowY(.34,es)+.24-.12*dp,-.3),.6*hb*dp).lerp(V().set(-.42,snowY(-.42,es)+.24-.12*dp,-.04),.6*tb*dp);
        // 加速（クラウチング）：板の 先の 方を 向いて 前へ かがみ、両手は 前の ひざの 前で まとめる
        front.lerp(V().set(-.2,hip.y+.04,.62),tk); rear.lerp(V().set(-.2,hip.y+.02,.3),tk*.9);
        const twv=P.tw!=null?P.tw:(tw?1:0); rear.lerp(V().set(.4,snowY(.4,es)+.06,-.28).lerp(V().set(-.5,snowY(-.5,es)+.06,-.06),twv),drag); front.lerp(shL.clone().addScaledVector(T.rx,.44-.24*twv).addScaledVector(T.fw,.18+.3*twv).addScaledVector(T.up,-.34-.04*twv),.8*drag); // 深い ターン：後ろの 手で 雪を なで、前の 手は 板の 先の 方へ 斜め下に 長く のばす（肩の 高さに 上げない）
        if(sl>0){ // スラローム（写真の カービング）：前の 手は 進む 方へ 腰の 高さで 斜め下に のばし（肩の 高さで 突きださない）、後ろの 手は 後ろの 腰の 横に 下げる。深い ターンは 内の 手で 雪を なで（トゥ＝後ろの 手、ヒール＝前の 手）、もう 片方の 手は ひくく（むねの 前を 横切らない）
          const fH=shL.clone().addScaledVector(T.fw,.5).addScaledVector(T.rx,.02).addScaledVector(T.up,-.32), rH=shR.clone().addScaledVector(T.fw,.32).addScaledVector(T.rx,-.1).addScaledVector(T.up,-.34), dw=Math.min(1,1.1*dc); // 後ろの 手は ももに おかず、腰の 前・少し 外に 浮かせる
          rH.lerp(V().set(-.46,snowY(-.46,es)+.07,.12),dw*toe).lerp(shR.clone().addScaledVector(T.fw,.34).addScaledVector(T.rx,-.14).addScaledVector(T.up,-.44),dw*heel*.8); fH.lerp(V().set(.44,snowY(.44,es)+.07,.08),dw*heel).lerp(shL.clone().addScaledVector(T.fw,.5).addScaledVector(T.up,-.14),dw*toe*.6);
          rH.lerp(shR.clone().addScaledVector(T.fw,.42).addScaledVector(T.up,-.38),tk); fH.lerp(shL.clone().addScaledVector(T.fw,.48).addScaledVector(T.up,-.3),tk); // 加速：両手を 前へ まとめる
          rear.lerp(rH,sl); front.lerp(fH,sl); }
        // 空中：つかまない ときは うでを 長く 板の 線に そって ひろげる（前の 手は 板の 先の 方へ、後ろの 手は 板の 後ろの 方へ、どちらも 腰の 高さ くらい）。
        //  ひじを 曲げて 手を 体の 前に 出さない。グラブ（トリック）は 後ろの 手で つま先がわの エッジを つかみ、前の 手を 上げる。
        //  スケーティングは うでを 力を ぬいて 下げ、けり足と 反対に 小さく ふる
        const aF=shL.clone().addScaledVector(T.rx,.4).addScaledVector(T.fw,.1).addScaledVector(T.up,-.34), aR=shR.clone().addScaledVector(T.rx,-.32).addScaledVector(T.fw,.06).addScaledVector(T.up,-.4);
        rear.lerp(aR,ai).lerp(V().set(-.15,.12+lift,-.02),gr).lerp(V().set(hx-.31,hip.y-.07,hzz+.04+.18*pk),sk);
        front.lerp(aF,ai).lerp(V().set(-.3,hip.y+.54,.32),gr).lerp(V().set(hx+.31,hip.y-.05,hzz+.17-.12*pk),sk);
        if(wS>0){ front.lerp(shL.clone().addScaledVector(T.rx,.36).addScaledVector(T.fw,.08).addScaledVector(T.up,-.37),wS); rear.lerp(shR.clone().addScaledVector(T.rx,-.36).addScaledVector(T.fw,.08).addScaledVector(T.up,-.37),wS); } // スイッチの 途中：両手を 前後 対称に
        const sF=girdle(shL,front,T), sR=girdle(shR,rear,T); front=reach(sF,front,.55); rear=reach(sR,rear,.55); const mR=Math.max(.52*onE,.5*ai*(1-gr))*(1-tk); if(mR>.3){ front=reachMin(sF,front,mR); rear=reachMin(sR,rear,mR); } // うでは 長く、でも のばしきらない（ひじを 少し だけ 曲げて 力を ぬく）。すべる ときも 空中も ひじを 曲げすぎない（グラブ・スケーティング・加速は べつ）
        arm(B,0,sF,front,V().set(.2,-.5,.6).lerp(V().set(.6,-.6,-.4),sl).lerp(V().set(.35,-.45,-.7),sk).lerp(V().set(.25,-.5,.55),wS),pF);
        arm(B,1,sR,rear,V().set(.3,-.5,-.5).lerp(V().set(-.6,-.6,-.4),sl).lerp(V().set(-.35,-.45,-.7),sk).lerp(V().set(.25,-.5,-.55),wS),pR);
        return comOf(B,T,hip,fA,foot); }
      // 重心を 線に のせる：板が エッジに 立つほど（wE）内の エッジを とおる 線へ。板が 平らな ときは 板の 上（±9cm）なら そのまま
      //  前後も 同じ：重心が 重力と 加速の 合力の 線（ps）に のるまで 腰を 板の 先・うしろへ（足の 間で）
      let hx=(-.03-.05*c-.06*toe+.06*heel)*(1-sk)+(-.12-.02*pk)*sk, hz2=hipZ, cm;
      { let R=hxR(hY2,hz2); if(R[1]-R[0]<.02){ let lo=0, hi=.3; for(let i=0;i<9;i++){ const m=(lo+hi)/2, Rm=hxR(hY2+m,hz2); if(Rm[1]-Rm[0]<.02) lo=m; else hi=m; } hY2+=hi; R=hxR(hY2,hz2); } // 腰が 低すぎて すねが ブーツの 曲がる はんいに おさまらない ときは、おさまる 高さまで 上げる（v718：地面でも。少しずつ なめらかに）
        if(onE<.99){ hx+=.1*ai; hx+=(Math.max(R[0],Math.min(R[1],hx))-hx)*(1-onE); } } // 空中は ひざを むねへ 引きよせる：腰は かかとの うしろ（すねは ブーツの 中）
      cm=place(hx,hz2);
      if(onE<.5) for(let i=0;i<6&&Math.max(B.kc[0]||0,B.kc[1]||0)>.12;i++){ hY2+=.035; cm=place(hx,hz2); } // ひざが ブーツの はんいに おさまらない（たたみすぎ）→ 腰を 上げる
      if(onE>.01) for(let it=0;it<3;it++){ const xe=.125*Math.tanh(es/.07), line=xe+(cm.y-eL)*Math.tan(phi-ep), fr=Math.max(-.09,Math.min(.09,cm.x)), wE=sst(.02,.1,Math.abs(es)), dx=(fr+(line-fr)*wE-cm.x)/.83*onE,
          dz=(((cm.y-eL)*Math.cos(ep)-(cm.x-xe)*Math.sin(ep))*Math.tan(ps)+.04*fa+.07*tk+Sz*(1-sk)+.035*fw-cm.z)/.83*onE;
        if(Math.abs(dx)<.003&&Math.abs(dz)<.003) break; hz2=Math.max(-.08+.01*sl,Math.min(.14,hz2+dz)); let R=hxR(hY2,hz2); const want=hx+dx; // 腰の 前後は 足の 間 −8cm まで（後ろへ 下げすぎると 後ろの ひざだけ 深く 曲がる）
        if(want>R[1]&&hY2>hipY-.2){ hY2=Math.max(hipY-.2,hY2-(want-R[1])*1.2); R=hxR(hY2,hz2); } // 腰を うしろへ 出せない（すねは ハイバックに あたる）→ 腰を 落として すわる
        hx=Math.max(R[0],Math.min(R[1],want)); gzE=Math.max(-.15,Math.min(.5,gzE-(want-hx)*.83/.21*onE)); cm=place(hx,hz2); } // すねが ブーツの はんいを こえる ほど 腰を 動かせない ときは、上体を たおして つりあう
      if(dt>0&&dt<.25&&IN.hp){ const a=1-Math.exp(-dt*16), q=IN.hp; hx=q[0]+(hx-q[0])*a; hz2=q[1]+(hz2-q[1])*a; hY2=q[2]+(hY2-q[2])*a; gzE=q[3]+(gzE-q[3])*a; place(hx,hz2); } // 腰は ばねで なめらかに（切りかえで とばない）
      IN.hp=[hx,hz2,hY2,gzE]; }
    // 雪の 上に すわる（転び方・起き方の 絵）。スキー：板を 斜面に 横に そろえ、山がわ（左）に お尻と 手を つく。スノボ：かかとがわに すわって ひざを 立てる
    function sitSki(side){ const sd0=side<0?-1:1, B=SB, yaw=-1.2*sd0, f=V().set(Math.sin(yaw),0,Math.cos(yaw)), r=V().set(Math.cos(yaw),0,-Math.sin(yaw)), hip=V().set(.78*sd0,.13,-.1);
      for(let k=0;k<2;k++){ const sd=k?-1:1, g=SK[k]; g.position.set(sd*.12+.08*sd0,.035,.04*sd*sd0); g.rotation.set(0,0,-.5*sd0); g.updateMatrix(); } // 板は 山がわの エッジを 雪に 立てる（ブーツも いっしょに かたむく）
      for(let k=0;k<2;k++){ const sd=k?-1:1; legs(B,k,hip.clone().addScaledVector(r,sd*.1),V().set(0,SKA,-.092).applyMatrix4(SK[k].matrix),V().set(f.x*.5,1,f.z*.5),.24,SK[k].userData.boot); }
      B.pelvis.position.copy(hip); B.pelvis.rotation.set(0,yaw,.1*sd0);
      const T=trunk(B,hip,yaw,-.34,.2*sd0); headAt(B,T.neck,yaw*.8,.1);
      const kg=sd0>0?0:1, ko=1-kg, hands=[], tips=[], poles=[]; // kg＝雪に つく 手、ko＝ひざに おく 手
      hands[kg]=V().set(1.12*sd0,.03,-.38); tips[kg]=V().set(1.45*sd0,.03,-1.45); poles[kg]=V().set(.6*sd0,.3,-.6);
      hands[ko]=B.knee[ko].position.clone().add(V().set(0,.07,.02)); tips[ko]=V().set(-.85*sd0,.02,.5); poles[ko]=V().set(-.2*sd0,-.6,-.5);
      for(let k=0;k<2;k++){ const sd=k?-1:1, sh=hip.clone().addScaledVector(T.up,SHT).addScaledVector(T.rx,sd*B.shX), hand=arm(B,k,sh,hands[k],poles[k]), d=tips[k].sub(hand).normalize();
        poleAt(B,k,hand,d); } }
    function sitBoard(){ const B=BB, yaw=-Math.PI/2+.08, hip=V().set(.5,.14,.02); BG.position.y=.07; BG.rotation.set(0,0,-.55); BG.updateMatrix(); rearBoot.visible=true; FB.visible=false; // 板は かかとがわの エッジを 雪に 立てる
      const hz=(BDST[bdIdx]||BDST[0]).half; legs(B,0,V().set(hip.x,hip.y,hip.z+.12),V().set(.062*Math.cos(BGf[0].rotation.y),.13,hz-.062*Math.sin(BGf[0].rotation.y)).applyMatrix4(BG.matrix),V().set(-.5,1,.2),.2,BGf[0].userData.boot); legs(B,1,V().set(hip.x,hip.y,hip.z-.12),V().set(.062*Math.cos(BGf[1].rotation.y),.13,-hz-.062*Math.sin(BGf[1].rotation.y)).applyMatrix4(BG.matrix),V().set(-.5,1,-.2),.2,BGf[1].userData.boot);
      B.pelvis.position.copy(hip); B.pelvis.rotation.set(0,-Math.PI/2+.3,0);
      const T=trunk(B,hip,yaw,.18,0); headAt(B,T.neck,yaw+.25,-.05);
      arm(B,0,hip.clone().addScaledVector(T.up,SHT).addScaledVector(T.rx,B.shX),B.knee[0].position.clone().add(V().set(-.04,.06,.02)),V().set(.3,-.5,.6));
      arm(B,1,hip.clone().addScaledVector(T.up,SHT).addScaledVector(T.rx,-B.shX),V().set(.86,.03,-.3),V().set(.6,.2,-.4)); }
    // 2つの 形を まぜる：体の 部品（S・Bo の 子）の 位置・向き・大きさを とっておいて なめらかに
    const snA=[], snB=[];
    const nodes=G=>G.userData.nl||(G.userData.nl=[...G.children,...(G.userData.bones||[])]); // 体の 部品と 背骨の 骨
    function snap(G,arr){ nodes(G).forEach((c,i)=>{ const e=arr[i]||(arr[i]={p:V(),q:new THREE.Quaternion(),s:V(),v:true}); e.p.copy(c.position); e.q.copy(c.quaternion); e.s.copy(c.scale); e.v=c.visible; }); }
    function mix(G,w){ nodes(G).forEach((c,i)=>{ const a=snA[i], b=snB[i]; c.position.lerpVectors(a.p,b.p,w); c.quaternion.slerpQuaternions(a.q,b.q,w); c.scale.lerpVectors(a.s,b.s,w); c.visible=w<.5?a.v:b.v; }); }
    // まぜた あとの 脚を もう一度 とく（v718）：骨を 1本ずつ まぜると 途中で ひざが ねじれるので、まぜた 腰と ブーツ（足首）の 位置から ひざを えらび直す
    function fixLegs(bd){ const B=bd?BB:SB, kt0=B.kt0; B.kt0=null; const pc={q:B.sp[0].quaternion,c:B.sp[0].position};
      for(let k=0;k<2;k++){ let A, bt, ct;
        if(bd){ if(k&&FB.visible) continue; const f=BGf[k]; BG.updateMatrix(); f.updateMatrix(); A=V().set(.062,.118,0).applyMatrix4(f.matrix).applyMatrix4(BG.matrix); bt=f.userData.boot; ct=.2; }
        else { SK[k].updateMatrix(); A=V().set(0,SKA,-.092).applyMatrix4(SK[k].matrix); bt=SK[k].userData.boot; ct=.24; }
        const H=B.thigh[k].position.clone().addScaledVector(V().set(0,1,0).applyQuaternion(B.thigh[k].quaternion),-LT/2), pole=V().copy(B.knee[k].position).sub(H.clone().add(A).multiplyScalar(.5)); legs(B,k,H,A,pole,ct,bt,pc); }
      B.kt0=kt0; }
    // まぜた あとの 腕（v718）：手は むねから 見た 位置で まぜ（体の うしろを 通らない）、ひじは 腕の 長さと 曲がる はんいの 中で とき直す
    const hW=V(), hQ=new THREE.Quaternion(), hD0=V();
    function handsRel(G,B){ G.updateMatrixWorld(true); return [0,1].map(k=>B.sp[2].worldToLocal(B.glove[k].getWorldPosition(V()))); }
    function fixArms(G,B,hA,hB,w){ G.updateMatrixWorld(true); qCh.copy(B.uarm[0].parent.getWorldQuaternion(new THREE.Quaternion())).invert().multiply(B.sp[2].getWorldQuaternion(new THREE.Quaternion()));
      for(let k=0;k<2;k++){ const u=B.uarm[k], par=u.parent, uy=V().set(0,1,0).applyQuaternion(u.quaternion), sh=u.position.clone().addScaledVector(uy,-LUA/2), el=u.position.clone().addScaledVector(uy,LUA/2);
        B.sp[2].localToWorld(hW.copy(hA[k]).lerp(hB[k],w)); par.worldToLocal(hW); const g=B.glove[k]; hD0.copy(g.position).sub(el).normalize(); hQ.copy(g.quaternion);
        const hand=arm(B,k,sh,hW.clone(),el.clone().sub(sh.clone().add(g.position).multiplyScalar(.5)),null); // ひじの 向きは まぜた ままの 向きを たよりに
        tD.copy(hand).sub(V().copy(B.farm[k].position).addScaledVector(V().set(0,1,0).applyQuaternion(B.farm[k].quaternion),-LFA/2)).normalize(); g.quaternion.copy(hQ).premultiply(qZ.setFromUnitVectors(hD0,tD)); } }
    // v731：スイッチ（スノボ）：体と 板を 左右反転（x）して 逆の 足を 前に（板は 前後も 反転＝180° 回した 形。左右の ちがう 本物の 板の まま）。
    //  入力の 左右（かたむき・ひねり・ターンの 向き）も 反転して わたす。回る 途中（sym）は 左右の 入力を 0 に して 前後 対称の 形へ
    let swS=0; const swL=["lean","phi","cs","ea","cr","tsk"], swU=["ti","ps","fa","tk","bk","drag","fw"];
    function swMir(P,bd){ const sw=bd&&P.sw?1:0, w=bd?Math.max(0,Math.min(1,P.sym||0)):0;
      if(sw!==swS){ swS=sw; IN.cs=-IN.cs; IN.csv=-IN.csv; for(let k=0;k<2;k++){ IN.hx[k]=-IN.hx[k]; IN.hv[k]=-IN.hv[k]; } if(IN.hp){ IN.hp[0]=-IN.hp[0]; IN.hp[3]=-IN.hp[3]; } BB.kt=null; } // ばねの 左右も 入れかえ（とばない）
      Bo.scale.x=sw?-1:1; BGm.scale.z=Math.abs(BGm.scale.z)*(sw?-1:1); if(!sw&&!(w>0)) return P;
      const Q=Object.assign({},P), m=sw?-1:1, w1=1-w; for(const k of swL) if(Q[k]!=null) Q[k]*=m*w1; for(const k of swU) if(Q[k]!=null) Q[k]*=w1;
      Q.s=(P.s|0)*m; if(sw&&Q.tw!=null) Q.tw=1-Q.tw; return Q; }
    let pt=0; return { B:BB, SB, IN, colors, boots:()=>({ski:SK.map(g=>g.userData.boot),board:BGf.map(f=>f.userData.boot),FB}), gear:()=>gear===1?[BGm]:SK.map(g=>g.children.find(c=>c.isMesh)), bdStyle(){ bdSet(BGm,BGf); }, update(dt,P){ const bd=gear===1; P=swMir(P,bd); const G=bd?Bo:S, BD=bd?BB:SB, sit=()=>bd?sitBoard():sitSki(P.sitSide||1), ride=()=>bd?poseBoard(P):poseSki(P); BD.kt0=dt>0&&BD.kt?BD.kt.slice():null; S.visible=!bd; Bo.visible=bd; pt+=dt; P.t=pt; P.dt=dt;
      const w=P.sit===true?1:(+P.sit||0); if(w>=.999) sit(); else if(w<=.001) ride(); else { ride(); snap(G,snA); const hA=handsRel(G,BD); sit(); snap(G,snB); const hB=handsRel(G,BD), e=w*w*(3-2*w); mix(G,e); fixLegs(bd); fixArms(G,BD,hA,hB,e); }
      for(let k=0;k<2;k++) cuffOf(bd?BB:SB,k,bd?(k&&FB.visible?FB:BGf[k].userData.boot):SK[k].userData.boot); } }; })();
  if(RC3D) RIG.colors(RC3D.get()); // v731：設定の 人の 色
  // 毎フレーム：向きの 変わり方から ターンの 強さ・かたむき・上体の ひねり・ストック。フリーランでは 加速＝クラウチング、減速＝ハの字／横すべり、空中
  const SPR={}; // 2次の ばね（k＝はやさ：1次の なめらかさ exp(−k·t) と だいたい 同じ 時間で 着く）。dt＝0 の ときは そのまま
  function spr(key,x,k,dt){ let o=SPR[key]; if(!o) o=SPR[key]={x,v:0}; if(dt>0){ const w=2.15*k, m=Math.max(1,Math.ceil(dt/.012)), h=dt/m; for(let i=0;i<m;i++){ o.v+=(w*w*(x-o.x)-2*w*o.v)*h; o.x+=o.v*h; } } return o.x; }
  let rSurf=null, rHd=null, rRate=0, rC=.3, rCr=0, rPrev=0, rS=0, rGx=0, rGz=0, rGOK=false, rEAs=0, rTk=0, rBk=0, rBS=1, rAir=0, rSkid=0, rLn=0, rLnV=0, rTSk=0, rAccS=0, rAccW=0, rTiS=0, rLd=0, rTH=0, rDC=0, rPh=0, rPhV=0, rAn=0, rFA=0, rAT=0, rVp=-1, rPs=0, rXo=0, rFw=0; const rE=new THREE.Euler(), rHide={t:0}, rPlant={side:0,t:9,k:0}, rTmp=new THREE.Vector3(), rP={};
  // 板（スキー）の 食いつき：エッジが 雪を つかんで 曲がれる 横の 力の 上限（m/s²）。スノボ 1G（スラロームは 1.2G）、スキー 1.1G（写真の 上手な 人の 深い ターンで 約45°）。こえる ぶんは 横すべり
  function frGrip(){ const T=BDST[bdIdx]||BDST[0]; return 9.8*(gear===1?(T.g||(T.sl?1.2:1)):frCv()?1.3:1.1); } // カービングは 少し 強く、スラロームは もっと
  // v732：カービングの 板（スキー。ボーゲン いがい）：エッジが 弧を 切って 進むので、曲がる 力（約1.25G まで）は 横すべりに ならない（1.3G まで つかむ）
  function frCv(){ return gear!==1&&!(ARMS[armIdx]||{}).bogen; }
  //  エッジが 雪を 切る じゃま（m/s²）＝横の 力 al×（CVL[0]＋CVL[1]×(al/1.25G)²：時速 18〜40km で ふえる。おそい 小回りは 軽い）。その CVL[2] を 板の たわみに ためて、切りかえで 前へ 返す（CVL[3] m/s まで）
  const CVL=[.03,.13,.25,.7];
  // 板・スキーが 雪に しずまない ように（v718）：底の 角と まん中（6点）が 雪より 下なら、人ごと その ぶん 上げる（深い エッジング・坂の 変わり目でも 埋まらない）。下げる ときは ゆっくり
  const GC=new Map(), gcV=new THREE.Vector3(); let gLift=0;
  function gearCorners(m){ let c=GC.get(m); if(c) return c; const g=m.geometry; g.computeBoundingBox(); const bb=g.boundingBox, pa=g.attributes.position; let zl=1e9, zh=-1e9, xw=0;
    for(let i=0;i<pa.count;i++){ if(pa.getY(i)>bb.min.y+.006) continue; const z=pa.getZ(i); zl=Math.min(zl,z); zh=Math.max(zh,z); xw=Math.max(xw,Math.abs(pa.getX(i))); }
    c=[]; if(zl<zh) for(const z of [zl,(zl+zh)/2,zh]) for(const x of [-xw,xw]) c.push(new THREE.Vector3(x,bb.min.y,z)); GC.set(m,c); return c; }
  //  人は 描いた 雪の 網（5m の 三角形・hMesh）に のせる：なめらかな hAt とは 所に よって 10cm ほど ちがい、板が 雪に かくれたり 浮いたり した
  function gearLift(dt,onS){ if(!riderM.visible){ gLift=0; return; } if(onS){ gLift=0; riderM.updateMatrixWorld(true); return; } // 台・ジブ・パイプの 上は その 面に のせた まま（地形の 網で 直さない）
    { const x=riderM.position.x, z=riderM.position.z; riderM.position.y+=hMesh(x,z)-hAt(x,z); } riderM.updateMatrixWorld(true); let pen=0;
    for(const m of RIG.gear()){ if(!m) continue; for(const p of gearCorners(m)){ gcV.copy(p).applyMatrix4(m.matrixWorld); const d=hMesh(gcV.x,gcV.z)-gcV.y; if(d>pen) pen=d; } }
    gLift=dt>0?Math.max(pen,gLift-dt*.6):pen; if(gLift>1e-4) riderM.position.y+=gLift; }
  function riderPose(q,fwd,dt,fwdC){ const show=true, fpv=!!(follow&&CAMS[camIdx][0]==="eye"); clearTimeout(rHide.t); if(riderM.visible!==show){ riderM.visible=show; needDraw=true; } skier.visible=!follow&&!window.__frz; if(!show) return;
    fpHide(fpv); // 目線（v719）は 本物の 人の 目から：目の すぐ 前の 体は かくす
    riderM.position.copy(P3(q[0],q[1],0));
    const hz=Math.hypot(fwd.x,fwd.z); if(hz<1e-6) return; const hd=Math.atan2(fwd.x,fwd.z), pitch=Math.atan2(-fwd.y,hz);
    if(rHd==null) rTH=hd; else if(dt>0) rTH+=Math.atan2(Math.sin(hd-rTH),Math.cos(hd-rTH))*(1-Math.exp(-dt*2.4)); // 上体の 向き：板の 向きに 少し おくれて ついていく
    if(rHd!=null&&dt>0){ const dh=Math.atan2(Math.sin(hd-rHd),Math.cos(hd-rHd)); rRate+=(dh/dt-rRate)*(1-Math.exp(-dt*6)); } rHd=hd;
    const bog=gear!==1&&!!(ARMS[armIdx]||{}).bogen, v=FR.on?FR.v:(anim&&anim.v||12), crash=FR.on&&FR.crash, wT=FR.on?-FR.sx*Math.min(Math.min(2.2,.9+9/(FR.v+5)),12.3/Math.max(FR.v,.5)):0;
    // 横の 力（左ターンが ＋）：フリーランは 実際の 曲がりと、円で たおした 向き（これから 曲がる）を まぜる＝体が 先に かたむく。コースは 少し 先の 道の 曲がり
    let acc=FR.on?(FR.air||crash||FR.jib?0:FR.v*(.45*FR.w+.55*wT)):(anim&&anim.stop?anim.stop.acc||0:anim&&anim.kind==="ski"&&anim.W?bankAcc():v*rRate); if(dt>0){ rAccS+=(acc-rAccS)*(1-Math.exp(-dt*12)); acc=rAccS; } else rAccS=acc;
    // v737：上から 見る 再生（すべる人を 見る）は 早送り（体の 計算では 時速 300km を こえる）で、道の 小さな 切りかえが 1秒に 4〜5回 来る。そのまま 体に 伝えると 0.2秒ごとに 左右の 手が 入れかわって とび、
    //  ストックも つきっぱなしで 腕が いそがしい。早送りの 間は 横の 力を コースの 大きな 曲がり（まん中の 線の 曲がり Kc に ふつうの 速さ 16m/秒）だけに して、上体と 腕は しずかに 下を 向いた まま、板だけ 左右に ふる（上手な 人の 小回りの 形）
    const ffW=!FR.on&&!follow&&anim&&anim.kind==="ski"&&!anim.stop?sst(1.5,3,v/16):0; if(ffW>0){ const W=anim.W, vr=Math.min(v,16), aC=W&&W.Kc&&anim.sM!=null?vr*vr*wLin(W,W.Kc,anim.sM+8):0; if(dt>0) rAccW+=(aC-rAccW)*(1-Math.exp(-dt*6)); else rAccW=aC; acc+=(rAccW-acc)*ffW; } else rAccW=acc;
    const acc0=acc; acc=Math.max(-14,Math.min(14,acc)); // 横の 力は 少し なめらかに（1コマごとの ゆれを 体に 伝えない）
    // かたむき（v710 と あわせて）：強い 所でも ぴたっと 止めず やわらかく 頭打ち（小さな ターンで たおしすぎない）、体の 重さの ある ばねで 切りかえは 真ん中を なめらかに 通る
    // 深い カービング（スキーで 速く、横の 力＝遠心力が 強い とき）：体を もっと たおして（約50°まで）、腰を 落とす。rDC＝その 強さ（0〜1、なめらかに）
    // 斜面の 横の かたむき（cs：かかとがわ（+x）が 高いと ＋）。曲がると 斜面に そって 上り下りも するので、その 上下の 加速も 重さに 足す（gV：上りへ 曲がると 重く、下りへ 曲がると 軽い）。
    //  重心の かたむきは 雪の 面に 対して 決まり（ターンの 終わりで 内がわが 上りなら 雪が 近い）、板が 雪を つかめる 限界（thM）を こえる ぶんは 横すべり
    const lx=Math.cos(hd), lz=-Math.sin(hd), rpx=riderM.position.x, rpz=riderM.position.z; { const S=FR.on?rSurf:null, gx=S?S.gx:(hAt(rpx+1.2,rpz)-hAt(rpx-1.2,rpz))/2.4, gz=S?S.gz:(hAt(rpx,rpz+1.2)-hAt(rpx,rpz-1.2))/2.4; if(isFinite(gx)&&isFinite(gz)){ if(dt>0&&rGOK){ const a=1-Math.exp(-dt*8); rGx+=(gx-rGx)*a; rGz+=(gz-rGz)*a; } else { rGx=gx; rGz=gz; rGOK=true; } } } // 足もとの 雪の 坂（東西・南北）：地形の 細かい でこぼこで ガタガタ しない ように なめらかに（向きを かえても おくれない よう、地図の 向きの まま）
    const sL=Math.max(-1.2,Math.min(1.2,rGx*Math.cos(hd+rSkid)-rGz*Math.sin(hd+rSkid))), sL0=Math.max(-1.2,Math.min(1.2,rGx*lx+rGz*lz)); // ブレーキで 板が 横を 向くと、板の 横の 坂（v721）。sL0＝進む 向きの 横の 坂（板の 前後の かたむきは これを 回して 出す）
    const brd=gear===1, bST=BDST[bdIdx]||BDST[0], bsl=brd&&bST.sl?1:0, cs=Math.atan(sL), gV=Math.max(4,9.8+acc0*sL)*Math.cos(pitch), thM=brd?(bST.th||(bsl?.86:.66)):.83, thR=Math.atan2(acc0,gV)+cs, thA=Math.abs(thR), thC=Math.sign(thR)*(thA<.75*thM?thA:thM-.25*thM*Math.exp(-(thA-.75*thM)/(.25*thM)));
    const dcT=!bog&&!crash&&!(FR.on&&FR.air)?(brd?sst(7,13,v):sst(9,16,v))*sst(5,11,brd?9.8*Math.tan(Math.abs(thC)):Math.abs(acc)):0; if(dt>0) rDC+=(dcT-rDC)*(1-Math.exp(-dt*4)); // スノボも 同じ（スラロームは もっと たおす）
    const kc=!brd&&!bog&&!crash?sst(3.5,8,v):0; // v732：カービングの 板：ふつうの 速さ（時速 13〜29km から 上）でも 体を 物理の かたむき（横の 力と 重さの 合力）の 7割まで たおす＝エッジに 乗って 曲がる
    if(dt>0&&!brd){ const l0=.56*Math.tanh(.85*Math.atan2(acc,gV)/.56), l1=Math.sign(acc)*Math.min(.9,1.02*Math.atan2(Math.abs(acc),gV)), lnT=crash?0:(bog?.3:1)*(l0+(l1-l0)*Math.max(rDC,.7*kc)), K=8, m=Math.max(1,Math.ceil(dt/.02)), h=dt/m; for(let i=0;i<m;i++){ rLnV+=(K*K*(lnT-rLn)-2*K*rLnV)*h; rLn+=rLnV*h; } }
    // スノボ（v716）：重心の かたむき（rPh、まっすぐ 上から）は 物理で 決まる 角度（雪の 面に 対して thC）に、体の 重さの ある ばね（少し おくれ、ほんの 少し ゆれ戻る）で ついていく。ブレーキは かかとの エッジで 止まる ぶん うしろへ。
    //  板の かたむき＝重心の かたむき＋アンギュレーション（rAn）：上手な 人は ひざ・腰を 曲げて 板だけを 深く たおし、上体は 起こす（ヒールは とくに。写真の ように 体を 起こし、ひざで 遠心力を おさえる）
    let ti, s, rEA=0;
    if(brd){ const phT=crash?0:(thC-cs)*(1-(rBS>0?.55:.7)*rBk)+rBS*Math.atan((rBS>0?.66:.42)*rBk*sst(.15,2.5,v)); // トゥで 止まる ときは 少し 浅く（体は 山がわへ 約23°）
      if(dt>0){ const W=7.2, Z=.8, m=Math.max(1,Math.ceil(dt/.02)), h=dt/m; for(let i=0;i<m;i++){ rEA=W*W*(phT-rPh)-2*Z*W*rPhV; rPhV+=rEA*h; rPh+=rPhV*h; }
        const es=rPh+cs, u=Math.min(1,Math.abs(es)/thM), anT=es>=0?(.06+.04*rDC)*u:-(.16+.08*rDC)*u; rAn+=(anT-rAn)*(1-Math.exp(-dt*9));
        rFA+=(Math.max(-1,Math.min(1,.4*Math.tanh(rPh/.06)*rPhV))-rFA)*(1-Math.exp(-dt*6)); rEAs+=(rEA-rEAs)*(1-Math.exp(-dt*10)); } // 体重の 前後：ターンの 入り（かたむきが 深く なる）は 前足、ぬけは 後ろ足
      const es=rPh+cs; ti=Math.min(1,1.09*Math.tan(Math.min(1.2,Math.abs(es)))); s=es>(rS>0?.015:.045)?1:(es<-(rS<0?.015:.045)?-1:0); }
    else { ti=Math.min(1,Math.abs(acc)/9); s=acc>(rS>0?.3:.7)?1:(acc<-(rS<0?.3:.7)?-1:0); } rS=s; if(dt>0) rTiS+=(ti-rTiS)*(1-Math.exp(-dt*1.5)); else rTiS=ti; // rTiS：ターンの 強さを ゆっくり ならした 値（v737：コースの クローチングは まっすぐが しばらく 続く ときだけ。ターンごとに 出たり 入ったり しない） // 左右の 切りかえは しきいに 幅を もたせる（さかいめで 行ったり 来たり しない）
    const lnM=.62+(.3+.12*(brd?Math.max(bsl,bST.dl||0):0))*Math.max(rDC,.6*kc), ln=Math.max(-lnM,Math.min(lnM,rLn));
    // 前後の つりあい：板は 斜面の 向きに 前へ かたむくが、体は 重力と 進む 向きの 加速の 合力に 立つ（速さが 一定なら まっすぐ、加速中は 前へ、ブレーキでは うしろへ）。rPs＝板の 垂直から
    if(dt>0){ const a1=(v-rVp)/dt; if(rVp>=0&&Math.abs(a1)<30) rAT+=(a1-rAT)*(1-Math.exp(-dt*3)); rVp=v;
      const psT=crash||rAir>.5?0:brd?Math.max(-.5,Math.min(.25,Math.atan2(rAT*Math.cos(pitch),9.8-rAT*Math.sin(pitch))-pitch)):Math.max(-.35,Math.min(.2,Math.atan2(rAT,9.8)+.1*rXo)); rPs+=(psT-rPs)*(1-Math.exp(-dt*3)); }
    // スキー（v730）：ふだんは 斜面に 垂直に 立ち（上手な 人）、加速で 前・減速（ターンの おわり・ブレーキ）で うしろへ。切りかえは 少し 前へ
    const tkT=bog?0:FR.on?(FR.air||FR.jib?0:Math.max(0,FR.sy)*(1-ti)*Math.max(0,Math.min(1,(v-5)/2.5))):(follow?.5*sst(15,18,v)*(1-sst(38,42,v))*(1-sst(.12,.3,rTiS)):0), bkT=FR.on&&!FR.air&&!FR.jib?Math.max(0,-FR.sy)*(v>.6||rBk>.5?1:0):0, aiT=FR.on?(FR.air?1:0):(anim&&anim.rAir?1:0);
    // 止まる 向き（rBS、左が ＋）：ブレーキを かけはじめた ときの ターンの 向き（円を 横へ たおして いれば その 向き、なければ いま 曲がって いる 向き、さいごの ターン）。
    //  右ターンで 止まる ときは 右の まま（スノボ レギュラーは トゥ）、左は 左（ヒール）。かけはじめに 反対へ 大きく たおすと 入れかわる
    if(FR.on&&bkT>.05){ const sxB=FR.sx||0, sdS=sxB>0?-1:1; if(rBk<.08) rBS=Math.abs(sxB)>.15?sdS:(Math.abs(acc0)>.8?Math.sign(acc0):(rPrev||1)); else if(Math.abs(sxB)>.5&&sdS!==rBS&&Math.abs(rSkid)<.35) rBS=sdS; }
    rTk=spr("tk",tkT,4,dt); rBk=spr("bk",bkT,6,dt); rAir=spr("air",aiT,aiT?10:16,dt);
    // v738：スキーの 踏んばり（rLd）：速さが のった ターンで かかる 横の 力（遠心力、G）。外の 脚を のばして 雪を おし、エッジを 立てて 曲がる 強さ（体の 重さの ある ばねで 少し おくれて たまり、切りかえで ぬける）。
    //  これまでは 雪に 対する かたむきで 外の 脚を のばして いたので、下りへ 向かう ターン（斜面の 横の かたむきで 雪に 対しては 浅い）では 両ひざを 深く 曲げて すわった 形に なって いた
    { const ldT=!brd&&!bog&&!crash&&rAir<.5?sst(.25,.9,sst(6,11,v)*Math.min(1.5,Math.abs(acc0)/9.8))*sst(.1,.35,s*ln)*(1-rBk)*(1-ffW):0; rLd=spr("ld",ldT,ldT>(SPR.ld?SPR.ld.x:0)?4:7,dt); } // 強さ（0〜1）は 横の 力から、のばす ときは 約0.4秒 かけて なめらかに（一気に のびて とびあがるように 見えない）、ぬく ときは はやく // 体が 新しい ターンの 内へ たおれてから ためる（切りかえの 間に 新しい 外の 脚を いきなり のばさない） // 2次の ばね（ボタンの オン・オフでも カクッと しない）
    const jb=FR.on&&FR.jib, skT=jb?-jb.st*(gear===1?1.571:1.45):rBk*rBS*(gear===1?1.25:(!bog?1.2:0)); rSkid=spr("skid",skT,jb?9:7,dt); // ジブ（v722）：◀▶ で 板を 横に（スライド。右へ たおすと 板の 先が 右） // 横すべりは 時速 16〜27km で なめらかに 消える（6m/秒で ぱっと 消えない） // 速いときの ブレーキは 横すべり（ホッケーストップ）。ボーゲンは ハの字を 広げて 止まる
    const cvR=!brd&&!bog, gsk=Math.max(FR.on?(FR.skid||0):0,cvR?.3*Math.max(0,Math.min(1,(thA-1.2)/.3)):Math.max(0,Math.min(1,(thA-thM)/.3))), tsT=crash||rAir>.5||(anim&&anim.stop)?0:(acc0>0?1:acc0<0?-1:0)*Math.max(Math.max(0,cvR?Math.min(.3,ti-v/4):Math.min(.38,ti*1.15-v/15)),.45*gsk)*(1-rBk); rTSk+=(tsT-rTSk)*(1-Math.exp(-dt*5)); // ゆっくり・きつい ターン：板の 先が 内がわを 向き、うしろが 横に すべる。速くて 食いつきを こえる ターンも 横すべり（スライド）。v732：カービングの 板は 弧に そって 進む（うしろが 横に すべるのは 時速 14km より おそい ときと、雪に 対して 約70° より 深く たおす ときだけ）
    // 板が 進む 向きから 回って いる（横すべり・ホッケーストップ）ときは、板の 向きの 坂で 前後に、板の 横の 坂で 横に かたむける（先・後ろ・エッジが 雪に うまらない）。進む 向きの 坂（sH・sL0）を 板の 回った 角度だけ 回す（v723：回した あとの 坂を もう一度 回して、ゆるい 坂の ブレーキで 先が 浮いていた）
    const lean=brd?rPh+rAn:ln*(1-.6*rBk)+(bog?0:rBS*Math.atan(.5*rBk*sst(.15,2.5,v))); const dB=rSkid+rTSk, cD=Math.cos(dB), sD=Math.sin(dB), sH=-Math.tan(pitch), csB=Math.atan(sL0*cD-sH*sD); rE.set(Math.atan(-(sH*cD+sL0*sD)),hd+dB,-lean,"YXZ"); riderM.quaternion.setFromEuler(rE); riderShadow(riderM.position.x,riderM.position.z,hd+rSkid);
    { const spK=Math.max(0,Math.min(1,(v-8)/14)); let cT=.22+.5*ti+.1*spK; // ひざの 曲げ（ボーゲンは ターンで しずみ、切りかえで のびる。速いほど 低く）
      if(!bog&&!crash){ // 上手な 人の 切りかえ（v730）：かたむきが 入れかわる 所で ひざを 曲げて 低く（ぬけ）、ターンの 中では 外の 脚を のばして 雪を おす
        const xT=brd?sst(.35,2,Math.abs(rPhV))*Math.exp(-(((rPh+rPhV*.12)/.22)**2)):sst(.25,1.4,Math.abs(rLnV))*Math.exp(-(((rLn+rLnV*.12)/.28)**2)); if(dt>0) rXo+=(xT*(1-ffW)-rXo)*(1-Math.exp(-dt*10));
        cT=brd?cT+.32*rXo:.3+.12*spK-.06*ti+.36*rXo; }
      rC+=(cT-rC)*(1-Math.exp(-dt*(brd?5:7))); }
    // 上体の ひねり：板が すばやく 向きを かえると 上体は おくれて 下を 向いた まま（ターンが 続くほど 下りへ）。まっすぐ すべれば 板と 同じ 向き。スケーティングは 前を 向く
    let crT=Math.max(-.45,Math.min(.45,Math.atan2(Math.sin(rTH-hd),Math.cos(rTH-hd))))*.85;
    if(fwdC&&fwdC.lengthSq()>1e-6&&ti>.15){ const hc=Math.atan2(fwdC.x,fwdC.z); crT+=Math.max(-.3,Math.min(.3,Math.atan2(Math.sin(hc-hd),Math.cos(hc-hd))))*.25*ti; }
    crT*=1-(FR.on?frSkS:0); if(gear!==1) crT-=rSkid*.85;
    // スノボの フリー（v730）：上体（肩・頭）が 板より 先に ターンの 方へ 回る（約0.2秒 先）。カービング・スラロームは 逆ひねりの まま
    const ldS=brd&&!bsl?(bST.ld||0)*(1-rBk)*(1-(FR.on?frSkS:0)):0; if(ldS>0){ const iR=FR.on?.55*wT+.45*rRate:rRate; crT+=ldS*(Math.max(-.5,Math.min(.5,.3*iR))-crT); }
    rCr+=(crT-rCr)*(1-Math.exp(-dt*(ldS>.3?9:4)));
    const sg=acc>1?1:(acc<-1?-1:0); if(sg&&rPrev&&sg!==rPrev&&rPlant.t>.7&&ffW<.5){ rPlant.side=sg; rPlant.t=0; } if(sg) rPrev=sg; rPlant.t+=dt; rPlant.k=rPlant.t<.45?Math.sin(Math.PI*rPlant.t/.45):0; // 新しい ターンの 内がわの ストック
    rP.c=rC; rP.ld=rLd; rP.cr=rCr; rP.plant=rPlant; rP.lean=lean; rP.dc=rDC; rP.s=s; rP.ti=ti; rP.tk=rTk; rP.bk=rBk; rP.air=rAir; rP.v=v; rP.sk=FR.on?frSkS:0; rP.ph=FR.skPh; rP.grab=FR.on?trkGrab():0; rP.sit=crash?frK(FR.crash):0; rP.sitSide=crash?-FR.crash.side:1; rP.phi=brd?rPh:lean; rP.ea=rEAs; rP.drag=brd?spr("drag",sst(9,11,v)*Math.max(0,Math.min(1,(ti-.88)/.12)),5,dt):0; rP.tw=brd?spr("tw",s<0?1:(s>0?0:(SPR.tw?SPR.tw.x:0)),6,dt):0; rP.fa=rFA; rP.cs=csB; rP.ps=rPs; rP.tsk=rTSk; rP.v2=1;
    { const stp=Math.atan(Math.hypot(rGx,rGz)), fwT=crash||rAir>.5||(FR.on&&FR.jib)?0:Math.min(1,.7*sst(4,18,v)+.4*sst(.15,.55,stp)); if(dt>0) rFw+=(fwT-rFw)*(1-Math.exp(-dt*2.5)); else rFw=fwT; rP.fw=rFw; } // v731：前傾＝速いほど・急な 斜面ほど 前へ（ゆっくり 変わる）
    { const s3=FR.on&&TRK.on&&TRK.spin===3, e3=s3?sst(0,1,Math.min(1,TRK.t/TRK.T)):0; rP.sw=brd&&!bsl&&FR.on?((FR.sw?1:0)^(s3&&e3>=.5?1:0)):0; rP.sym=s3&&brd?sst(0,.35,e3)*(1-sst(.65,1,e3)):0; } // v731：スイッチ（左右反転の 形）。回る 途中は 前後 対称の 形を とおって 入れかわる
    RIG.update(dt,rP); // 転んだ 向きの がわに すわる。drag＝深い ターンで 雪を なでる 手（なめらかに：3コマで ぱっと 動かない）
    if(ti>.25&&v>4&&!rAir&&!crash){ const n=Math.min(8,Math.floor((ti-.2)*v*dt*(5+18*Math.abs(rTSk))*(1+.7*rDC)+Math.random())); if(n>0) edgeSpray(n,acc>0?-1:1,v,hd,fwd.x/hz,fwd.z/hz,rTSk,rDC,gear===1); } } // 雪けむり
  // 雪けむり（v730）：外がわの エッジの 3か所（うしろ・まん中・前）から 外へ 扇の ように。うしろほど 多く・強く。深い カービングは 大きく 高く
  //  [前後の 位置, ここまでの 割合（たまる）, 外への 強さ, 前への 速さ（×速さ）]
  const SPZ=[[-.58,.46,1,.55],[-.12,.78,.78,.45],[.34,1,.58,.36]], SPZB=[[-.48,.46,1,.55],[0,.78,.78,.45],[.42,1,.58,.36]];
  function edgeSpray(n,out,v,h,fx,fz,tsk,dc,brd){ const Z=brd?SPZB:SPZ, ox=Math.cos(h)*out, oz=-Math.sin(h)*out, w=(2+6*Math.abs(tsk))*(1+.4*dc), vy=.85+.6*dc, sz=.1*(1+.5*dc);
    for(let i=0;i<n;i++){ const r=Math.random(), p=r<Z[0][1]?Z[0]:r<Z[1][1]?Z[1]:Z[2]; rTmp.set(out*.16,.03,p[0]); riderM.localToWorld(rTmp);
      sprayEmit(1,rTmp,ox*w*p[2]+fx*v*p[3],vy*(.7+.3*p[2]),oz*w*p[2]+fz*v*p[3],.12+.1*dc,sz); } }
  // 目線の カメラを ターンの 内がわへ 少し かたむける（体重移動）。横の 力（速さ×曲がり）に 合わせ、少し 先の 曲がりを 見て おくれない ように。
  //  ばねで なめらかに 動かすので、ターンの 切りかえで カクッと しない。板の エッジも 同じ 動きで
  const bnkD=new THREE.Vector3(); let bnkR=0, bnkV=0;
  function bankAcc(){ if(FR.on) return FR.air||FR.crash?0:FR.v*FR.w; // 左ターンが ＋
    const W=anim&&anim.W, v=anim&&anim.v||0; if(!W||anim.sM==null) return skTurn*v;
    return v*v*wLin(W,W.K,anim.sM+Math.min(8,v*.15)); }
  function bank(c,t,dt){ bnkD.copy(t).sub(c); if(bnkD.lengthSq()<1e-6) return; bnkD.normalize();
    const want=-.11*Math.tanh(bankAcc()/12)-(FR.on&&gear!==1?.2*xcHipX(FR.skPh)*frSkS:0), k=9, m=Math.max(1,Math.ceil((dt||0)/.02)), h=(dt||0)/m; for(let i=0;i<m;i++){ bnkV+=(k*k*(want-bnkR)-2*k*bnkV)*h; bnkR+=bnkV*h; }
    camera.up.set(0,1,0).applyAxisAngle(bnkD,bnkR*(FR.on?.4:1)); } // フリーランは 地平線の かたむきを 4割に（酔いにくく。板の エッジは bnkR の まま）
  function startSki(ids){ if(FR.on) return; const sp=[]; ids.forEach(id=>{ const o=courseObj[id]; if(o) sp.push(...(sp.length?o.sp.slice(1):o.sp)); }); if(sp.length<2) return;
    const A=along(sp,2.5), lenM=A.len*M; // 目線のときは、ゆっくり（約28m/秒）。ふだんは早送り
    anim={kind:"ski",A,W:runPlan(ids,follow?SPEEDS[spIdx][0]*CAMS[camIdx][2]:.6),snap:follow,k:0,dur:follow?Math.min(100000,Math.max(14000,lenM/24*1000)):Math.min(16000,Math.max(6000,lenM/95*1000))}; skier.visible=true; rider.visible=false; rHd=null; rRate=0; rGOK=false; rLn=rLnV=rPh=rPhV=rAn=rFA=rAT=rPs=rFw=0; rVp=-1; buildTrack(anim.W);
    if(follow) lab.classList.add("hide"); }
  function startRide(id){ if(FR.on&&!FR.lift) return; const o=liftObj[id]; if(!o) return; stopRide();
    if(follow&&!reduce){ // ふもとの滑車をまわって来る いすに乗る
      let best=null, bd=1e9; chairs.forEach(c=>{ if(c.o!==o) return; const dd=(o.L-sOf(c))%o.L; if(dd<bd){ bd=dd; best=c; } });
      const T=Math.min(20,Math.max(10,o.upLen/42)); o.mul=(o.upLen+bd)/T/LIFT_V; rideChair=best; o.set(false); lab.classList.add("hide"); camera.near=1.2; camera.updateProjectionMatrix();
      anim={kind:"ride",fp:true,o,c:best,snap:true,t0:performance.now(),dur:T*1000}; rider.visible=skier.visible=false; return; }
    anim={kind:"ride",o,snap:follow,k:0,dur:Math.max(6000,o.lenM/110*1000)}; rider.visible=true; skier.visible=false; }
  function stopRide(){ lifts.forEach(o=>{ o.mul=1; }); rideChair=null; lab.classList.remove("hide"); if(camera.near!==5){ camera.near=5; camera.updateProjectionMatrix(); } }
  const eyeP=new THREE.Vector3(), eyeT=new THREE.Vector3(), lookP=new THREE.Vector3();
  // 目線のあいだ：1本指（マウス）のドラッグで見る向きを変える（動きは止めない）。yaw＋＝左を向く、pitch＋＝上を向く
  let lookYaw=0, lookPitch=0, lookHome=false, lookDrag=null, baseOK=false, yawTw=null; const baseC=new THREE.Vector3(), baseT=new THREE.Vector3(), hv=new THREE.Vector3();
  // 自分の目線（滑る人の目・いす）：その場で首を回す
  // 目線（v719）：本物の 人の 目＝頭の まん中から 前へ 10cm・上へ 1.5cm。人の 位置からの ずれだけを なめらかに（速くても 体の 中に 目が ある）
  //  見る 向きは 坂に そった 向きより FP_A（22°）下。人は 坂に 垂直に 立ち、目は 板の 先の ほぼ 真上（坂に そって 65cm 手前・1.5m 上）なので、
  //  体（足・板・手袋・ストック）だけ 2回目に 少し 広い 画角で 描く（FP_K：0.58倍。消える 点は 雪と 同じ なので 板は 雪の 上に 見える）
  const FP_A=.384, FP_K=.58, fpQ=new THREE.Quaternion(), fpOff=new THREE.Vector3(), fpE=new THREE.Vector3(), fpW=new THREE.Vector3(); let fpOK=false;
  // 目線の 上下と 見える はば：たての スワイプで 上・下へ（−20°〜＋34°）、2本指・＋－・ホイールで 広く・せまく（0.45〜2倍）。この 端末に 覚える（2回 タップで もとに）
  const FP_T=[-.35,.6], FP_W=[.45,2]; let fpTilt=Math.max(FP_T[0],Math.min(FP_T[1],+store.get("eyeTilt",0)||0)), fpWide=Math.max(FP_W[0],Math.min(FP_W[1],+store.get("eyeWide",1)||1));
  function fpMode(){ return !!(follow&&CAMS[camIdx][0]==="eye"&&riderM.visible&&!rideChair&&(FR.on?!FR.lift:anim&&anim.kind==="ski")); } // 目線で すべって いる（体が 見える）
  // 追いかけ カメラ（フリーランの 🎥 近く・🚁 遠く と、リプレイの 👀 目線 いがい）：人の まわりの 角度 t（上へ＋）・人までの きょり z（倍）・見える はば w（倍）。
  //  フリーランは 見る 位置ごとに この 端末に 覚える（2回 タップで もとに）。リプレイの 間は その 間だけ（🧭 で もとに。閉じると もとの まま）
  const CH0=Object.freeze({t:0,z:1,w:1}), CH_Z=[.3,2.6], CH_W=[.5,1.9], CH_TR={near:[-.3,1.05],far:[-.3,1.05],top:[-1.15,.25],tv:[-.15,1.1]}, CH_D={near:Math.hypot(8.5,3.3),far:Math.hypot(17,6.5),top:Math.hypot(11,27)}, chDef=()=>({t:0,z:1,w:1});
  function chClamp(v,r){ return Math.max(r[0],Math.min(r[1],v)); }
  const chSet={near:chDef(),far:chDef()}; { const s=store.get("chaseCam",null); if(s&&typeof s==="object") for(const k in chSet){ const o=s[k]; if(o&&typeof o==="object"){ const t=+o.t, z=+o.z, w=+o.w; chSet[k]={t:Number.isFinite(t)?chClamp(t,CH_TR[k]):0,z:Number.isFinite(z)?chClamp(z,CH_Z):1,w:Number.isFinite(w)?chClamp(w,CH_W):1}; } } }
  const wFov=(d,w)=>Math.abs(w-1)<1e-4?d:Math.max(3,Math.min(140,2*Math.atan(Math.tan(d*Math.PI/360)*w)*180/Math.PI)); // 見える はばを w 倍（tan で）
  function chKey(){ return RPL.on?RPL.cam:CAMS[camIdx][0]; } // いまの 見る 位置（リプレイは 🛰 上から・📺 テレビ も）
  function chCur(){ const k=chKey(); if(k==="eye") return null; if(RPL.on) return RPL.adj[k]||(RPL.adj[k]=chSet[k]?Object.assign({},chSet[k]):chDef()); return chSet[k]||null; }
  const chOn=()=>!!(follow&&FR.on&&!FR.lift&&chCur()); // 指で 追いかけ カメラを かえられる 間
  let chTw=null; // もとに もどす 動き（{A,to}）
  function chBack(){ if(RPL.on) return "（🧭 で もとに）"; const A=chCur(); return A&&(Math.abs(A.t)>.01||Math.abs(A.z-1)>.01||Math.abs(A.w-1)>.01)?"（2回 タップで もとに）":""; }
  function chSetT(v){ const A=chCur(); if(!A) return; A.t=chClamp(v,CH_TR[chKey()]||CH_TR.near); const d=Math.round(A.t*180/Math.PI); toastKeep("🎥 カメラ "+(d>0?"上へ "+d+"°":d<0?"下へ "+(-d)+"°":"ふつうの 角度")+chBack()); needDraw=true; }
  function chSetZ(v){ const A=chCur(); if(!A) return; A.z=chClamp(v,CH_Z); const k=chKey(), m=(CH_D[k]||0)*A.z; toastKeep((k==="tv"?"🔍 ズーム "+(1/A.z).toFixed(1)+"倍":"🎥 人まで 約"+(m<10?m.toFixed(1):Math.round(m))+"m")+chBack()); needDraw=true; }
  function chSetW(v){ const A=chCur(); if(!A) return; A.w=chClamp(v,CH_W); const k=chKey(), b=k==="top"||k==="tv"?(RPL.fov0||50):camFov(k), h=Math.round(2*Math.atan(Math.tan(wFov(b,A.w)*Math.PI/360)*camera.aspect)*180/Math.PI); toastKeep("🎥 見える はば よこ "+h+"°"+chBack()); needDraw=true; }
  function chSave(){ if(RPL.on) return; clearTimeout(chSave.t); chSave.t=setTimeout(chFlush,300); } // リプレイの 間は 覚えない
  function chFlush(){ clearTimeout(chSave.t); chSave.t=0; const r=o=>({t:+o.t.toFixed(3),z:+o.z.toFixed(3),w:+o.w.toFixed(3)}); store.set("chaseCam",{near:r(chSet.near),far:r(chSet.far)}); }
  function chReset(){ const A=chCur(); if(!A) return; chTw={A,to:CH0}; lookHome=true; toast("🎥 カメラの 角度・きょり・見える はばを もとに もどしました"); needDraw=true; }
  // 人（Q）の まわりを 横（lookYaw）と 上下（t）に 回す。カメラと 見る 所を いっしょに 回すので、人は 画面の 同じ 所に のこる
  const chV=new THREE.Vector3(), chA=new THREE.Vector3(), chQ=new THREE.Vector3();
  function chOrbit(Q,t){ if(lookYaw){ camera.position.sub(Q).applyAxisAngle(UPV,lookYaw).add(Q); controls.target.sub(Q).applyAxisAngle(UPV,lookYaw).add(Q); }
    if(!t) return; chV.copy(camera.position).sub(Q); const hz=Math.hypot(chV.x,chV.z); if(hz<1e-3) return;
    const el=Math.atan2(chV.y,hz), d=Math.max(-.12,Math.min(1.45,el+t))-el; if(Math.abs(d)<1e-5) return;
    chA.set(-chV.z/hz,0,chV.x/hz); camera.position.copy(Q).add(chV.applyAxisAngle(chA,d)); controls.target.sub(Q).applyAxisAngle(chA,d).add(Q); }
  function fpLookY(e,lx,lz){ const d=Math.hypot(lx-e.x,lz-e.z)||1, sp=Math.atan2(hAny(lx,lz)-hAny(e.x,e.z),d); return e.y+d*Math.tan(Math.max(-.6,Math.min(.25,sp))-FP_A); } // 坂の 向き（−34°〜＋14°）から FP_A 下
  // 目の すぐ 前で 大きく 見えて じゃまな 体は かくす：頭・上着（フード・リュック）・二の腕・前腕。スキーは 手袋と ストックが 見え、スノボは 手と 脚も かくす（前の 手が 画面の まん中に 浮き、前の ひざが 板を かくす。板・ビンディング・ブーツが 見える）
  var fpHid=false; function fpHide(on){ if(fpHid===on) return; fpHid=on; // はじめは 体 ぜんぶ 見える。v735：スキーは 手が 体の 前に 来るので、手袋が 浮かない ように 下の 腕（ひじ → 手）も 見せる
    for(const B of [RIG.SB,RIG.B]){ B.headG.visible=B.sp[0].parent.visible=!on; B.uarm.forEach(m=>{ m.visible=!on; }); const bd=on&&B===RIG.B; B.farm.forEach(m=>{ m.visible=!on||B===RIG.SB; }); B.glove.forEach(g=>{ g.visible=!bd; }); [B.thigh,B.knee,B.shin,B.cuff].forEach(a=>a.forEach(m=>{ m.visible=!bd; })); B.pelvis.visible=!bd; } needDraw=true; }
  function fpEye(out){ const h=(gear===1?RIG.B:RIG.SB).headG; riderM.updateMatrixWorld(true); h.getWorldPosition(out); h.getWorldQuaternion(fpQ); out.add(fpE.set(0,.015,.1).applyQuaternion(fpQ));
    if(fpHid&&gear!==1) for(const m of RIG.SB.farm){ m.getWorldPosition(fpW); m.visible=fpW.distanceTo(out)>.3; } // v735：下の 腕が 目に 近すぎる（転んだ 時など）ときは かくす（画面を ふさがない）
    return out; }
  function fpCamPos(out,dt,snap){ fpEye(out); out.sub(riderM.position); if(snap||!fpOK||!(dt>0)){ fpOff.copy(out); fpOK=true; } else fpOff.lerp(out,1-Math.exp(-dt*14)); return out.copy(riderM.position).add(fpOff); }
  function headTurn(cam,tgt){ hv.copy(tgt).sub(cam); const d=hv.length()||1, tl=fpTilt&&fpMode()?fpTilt:0; // tl＝目線の 上下（たての スワイプ）
    if(lookYaw||lookPitch||tl){ hv.applyAxisAngle(UPV,lookYaw); const hz=Math.hypot(hv.x,hv.z)||1e-6, el=Math.max(-1.35,Math.min(1.1,Math.atan2(hv.y,hz)+lookPitch+tl)), h2=Math.cos(el)*d; hv.set(hv.x/hz*h2,Math.sin(el)*d,hv.z/hz*h2); }
    camera.position.copy(cam); controls.target.copy(cam).add(hv); }
  // 後ろから追うとき：滑る人のまわりを回る（下へドラッグ＝低く）
  function chaseTurn(piv,cam,tgt,D){ camera.position.copy(cam).sub(piv).applyAxisAngle(UPV,lookYaw).add(piv); controls.target.copy(tgt).sub(piv).applyAxisAngle(UPV,lookYaw).add(piv);
    if(lookPitch) camera.position.y-=lookPitch*D*.9; const g=hAny(camera.position.x,camera.position.z)+5; if(camera.position.y<g) camera.position.y=g; }
  function endFollow(){ lookDrag=null; camera.up.set(0,1,0); fpHide(false); if(!follow) return; follow=false; baseOK=false; lookYaw=lookPitch=0; lookHome=false; lab.classList.remove("hide"); }
  // ===== フリーラン：右下の 円で 自由に すべる =====
  //  円に 指を置いて 右＝右ターン、左＝左ターン、上（前）＝加速、下（後ろ）＝減速。指を はなすと 軽く ジャンプ（キーボード：← → ↑ ↓、スペース）。
  //  木・建物・リフトの 支柱に ぶつかると 転んで 止まる。リフトの 乗り場に 入ると いすに 乗り、降り場から また すべる。
  //  位置と 速さは 3Dの 座標（m）。坂の きつさは 本当の 標高から（たての 強調 EX を もどす）
  let frPkOn=false; // スタート地点を えらんで いる 間
  const FR={on:false,x:0,z:0,h:0,ch:0,chv:0,v:0,w:0,y:0,vy:0,air:false,sx:0,sy:0,crash:null,lift:null,armed:false,wasFull:false,land:0,hist:[],tl:null,hold:false,edgeT:0,skPh:0,ramp:null,jib:null,pa:null,pv:null,pipe:null,sw:0,jt:0,cs:0,ce:0,ct:0,cx:0,rb:0}; // v732：cs・ce・ct・cx・rb＝カービングの ターンの 向き・板に ためた 力・ターンの 時間・切りかえの 間・返して いる 力。jib＝レール・ボックスの 上、pa＝パイプから とんで いる、pv＝パイプの 中の 速さ（va＝パイプの 向き、wc＝壁を 横切る 向き）、pipe＝パイプの 中、sw＝スイッチ（スノボ：ふだんと 逆の 足が 前）、jt＝地上で すばやく タップして とんだ 時刻
  // スケーティング（加速の 操作で、ゆっくりの とき：時速 16km まで 全部、27km で クラウチングに 入れかわる）。frSkS＝なめらかにした 強さ（0〜1）
  const frSkW=()=>FR.air||FR.sk?0:Math.max(0,FR.sy)*Math.max(0,Math.min(1,(7.5-FR.v)/3)); let frSkS=0, frPy=null; // frPy＝板の 前後の かたむき（空中は 下の 雪の 坂へ なめらかに 合わせる）
  const frBox=box.parentElement, frHud=$("#frHud"), frStick=$("#frStick"), frKnob=frStick.querySelector(".fr-knob"), frVel=$("#frV"), frWhere=$("#frWhere"), frSkip=$("#frSkip"), frHelp=$("#frHelp"), frFlash=$("#frFlash");
  const FRG=9.8, ZAX=new THREE.Vector3(0,0,1), frP=new THREE.Vector3(), frW=new THREE.Vector3(), frL=new THREE.Vector3(), frF=new THREE.Vector3(), frD=new THREE.Vector3(), frE=new THREE.Vector3(), frQ=new THREE.Quaternion(), frA=new THREE.Vector3();
  const hCam=(x,z)=>pkCur.length?Math.max(hAny(x,z),hTop(x,z)):hAny(x,z); // カメラの 下の 雪（パイプの 壁・台の 中に 入らない）
  // ぶつかる物：建物（かべ）・リフトの 支柱・木（幹と いちばん下の 枝）
  let frPlant=null; // 植えた木の 早見（16マスごと）
  function frPlantGrid(){ frPlant=new Map(); const n=Math.min(MAXTREE,Math.floor(treeArr.length/3));
    for(let i=0;i<n;i++){ const x=treeArr[i*3], y=treeArr[i*3+1]; if(plantOff(x,y)) continue; const k=Math.floor(x/16)+","+Math.floor(y/16); let a=frPlant.get(k); if(!a) frPlant.set(k,a=[]); a.push(i); } }
  const frTreeR=(x,y,s)=>.45*(.5+.75*s*(.85+.3*sgH2(x,y))); // 木に ぶつかる 半径（幹と 下の 枝）。横の 幅は 前の 半分（木の すぐ 横を ぬけられる）
  function frHit(X,Z){ const px=X/M+W2, py=Z/M+H2, rr=2/M;
    for(let a=Math.floor((px-rr)/16);a<=Math.floor((px+rr)/16);a++) for(let b=Math.floor((py-rr)/16);b<=Math.floor((py+rr)/16);b++){ const key=a+","+b;
      const L=AF.n?AF.grid.get(key):null; if(L) for(const i of L){ if(AF.gone[i]) continue; const dx=(AF.x[i]-px)*M, dz=(AF.y[i]-py)*M, r=frTreeR(AF.x[i],AF.y[i],AF.s[i]); if(dx*dx+dz*dz<r*r) return ["tree",(AF.x[i]-W2)*M,(AF.y[i]-H2)*M,r]; }
      const P=frPlant&&frPlant.get(key); if(P) for(const i of P){ const tx=treeArr[i*3], ty=treeArr[i*3+1], dx=(tx-px)*M, dz=(ty-py)*M, r=frTreeR(tx,ty,treeArr[i*3+2]); if(dx*dx+dz*dz<r*r) return ["tree",(tx-W2)*M,(ty-H2)*M,r]; } }
    let xh=null; if(XT.n) xtEach(px,py,rr,p=>{ const dx=(XT.x[p]-px)*M, dz=(XT.y[p]-py)*M, r=frTreeR(XT.x[p],XT.y[p],XT.s[p]); if(dx*dx+dz*dz<r*r){ xh=["tree",(XT.x[p]-W2)*M,(XT.y[p]-H2)*M,r]; return true; } }); if(xh) return xh; // まわりの スキー場の 木
    for(const o of lifts) if(o.tw) for(const t of o.tw){ const dx=X-t[0], dz=Z-t[1]; if(dx*dx+dz*dz<1.1) return ["pole",t[0],t[1],1.05]; }
    for(const b of frBld){ const dx=X-b[0], dz=Z-b[1], lx=dx*b[2]-dz*b[3], lz=dx*b[3]+dz*b[2]; if(Math.abs(lx)<b[4]&&Math.abs(lz)<b[5]) return ["bld",b[0],b[1],Math.hypot(b[4],b[5])]; }
    { const k=skHit(X,Z); if(k) return k; }
    return null; }
  // サンキッド：ベルト（下の 乗り場から でなく 入った）・さく・小屋・かんばん・アーチの 柱
  function skHit(X,Z){ const dx=X-SKG.cx, dz=Z-SKG.cz; if(dx*dx+dz*dz>1600) return null; const k=skLoc(X,Z);
    if(k[0]>.9&&k[0]<SKG.L-.1&&Math.abs(k[1])<.66){ const p=skW(k[0],0); return ["sk",p[0],p[1],.75]; }
    for(const s of SKG.F){ const q=segQ(X,Z,s); if(q[0]<.3) return ["fence",q[1],q[2],.35]; }
    for(const c of SKG.C){ const ex=X-c[0], ez=Z-c[1]; if(ex*ex+ez*ez<c[2]*c[2]) return [c[3],c[0],c[1],c[2]]; }
    return null; }
  // リフトの 乗り場（下の 駅の 滑車の 少し 上がわ。半径 8.5m に 入ると 乗る）
  function frStOf(o){ const ga=P3(o.a[0],o.a[1],0), gb=P3(o.b[0],o.b[1],0), d=new THREE.Vector3(gb.x-ga.x,0,gb.z-ga.z).normalize(); return [ga.x+d.x*1.5,ga.z+d.z*1.5,8.5]; }
  function frStation(X,Z){ for(const o of lifts){ const s=o.frS||(o.frS=frStOf(o)), dx=X-s[0], dz=Z-s[1]; if(dx*dx+dz*dz<s[2]*s[2]) return o; } return null; }
  // 下りの 向き（x,z）と 本当の 斜度（tan）
  function frFall(x,z,r){ const gx=(hAt(x+r,z)-hAt(x-r,z))/(2*r), gz=(hAt(x,z+r)-hAt(x,z-r))/(2*r), l=Math.hypot(gx,gz); return l>1e-5?[-gx/l,-gz/l,l/EX]:[0,1,0]; }
  const frSlope=(x,z,fx,fz)=>((hAt(x+2.5,z)-hAt(x-2.5,z))*fx+(hAt(x,z+2.5)-hAt(x,z-2.5))*fz)/5; // 進む向きの 坂（3Dの 見た目）
  // 降り場：駅より 少し 高い 所（約3m 上。いちばん 近い 所）から。どの コースへも 下って 行ける。木・建物・支柱・乗り場の 近くは さける
  //  向きは いちばん 近い コースの 出だしへ（なければ 下り）
  function frTopOf(o){ const gb=P3(o.b[0],o.b[1],0), clear=(x,z)=>!frHit(x,z)&&!frStation(x,z)&&!frHit(x+2.5,z)&&!frHit(x-2.5,z)&&!frHit(x,z+2.5)&&!frHit(x,z-2.5); let p=null, hi=null;
    for(let r=10;r<=40&&!p;r+=2) for(let i=0;i<36;i++){ const a=i/36*Math.PI*2, x=gb.x+Math.sin(a)*r, z=gb.z+Math.cos(a)*r; if(!clear(x,z)) continue; const h=hAt(x,z);
      if(h>=gb.y+4&&(!p||h>p.h)) p={x,z,h}; if(!hi||h>hi.h) hi={x,z,h}; }
    if(!p) p=hi;
    if(!p) p={x:gb.x+13,z:gb.z};
    let best=null, bd=1e9, h=null;
    for(const id in courseObj){ const sp=courseObj[id].sp; if(!sp||sp.length<2) continue; const s0=P3(sp[0][0],sp[0][1],0), dd=Math.hypot(s0.x-p.x,s0.z-p.z); if(dd<bd){ bd=dd; best=sp; } }
    if(best&&bd<200){ let q=best[0];
      if(bd<=25){ let acc=0; q=best[best.length-1]; for(let i=1;i<best.length;i++){ acc+=Math.hypot(best[i][0]-best[i-1][0],best[i][1]-best[i-1][1])*M; if(acc>=40){ q=best[i]; break; } } }
      const t=P3(q[0],q[1],0); if(Math.hypot(t.x-p.x,t.z-p.z)>6) h=Math.atan2(t.x-p.x,t.z-p.z); }
    if(h==null){ const fl=frFall(p.x,p.z,10); h=Math.atan2(fl[0],fl[1]); }
    return {x:p.x,z:p.z,h}; }
  function frCourseStart(id){ const sp=courseObj[id].sp, s0=P3(sp[0][0],sp[0][1],0); let acc=0, q=sp[sp.length-1];
    for(let i=1;i<sp.length;i++){ acc+=Math.hypot(sp[i][0]-sp[i-1][0],sp[i][1]-sp[i-1][1])*M; if(acc>=12){ q=sp[i]; break; } }
    const t=P3(q[0],q[1],0); return {x:s0.x,z:s0.z,h:Math.atan2(t.x-s0.x,t.z-s0.z)}; }
  // 自分の シュプール（スキー 2本／スノボ 1本）。古い ものから 上書き
  const FRT_N=1500, frTP=new Float32Array(FRT_N*36), frTA=new THREE.BufferAttribute(frTP,3), frTG=new THREE.BufferGeometry(); frTA.setUsage(THREE.DynamicDrawUsage); frTG.setAttribute("position",frTA);
  const frTMesh=new THREE.Mesh(frTG,new THREE.MeshBasicMaterial({color:0x8d9fbe,transparent:true,opacity:.5,depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-6,polygonOffsetUnits:-6}));
  frTMesh.frustumCulled=false; frTMesh.renderOrder=1; frTMesh.visible=false; scene.add(frTMesh);
  let frTHead=0, frTPrev=null;
  // 消す：かくして いる あいだは 絵の がわ（GPU）へ 送られないので、次に 描く ときに ぜんぶ 送りなおす（前の あとが もどらない）
  let frTAll=false; frTMesh.onAfterRender=()=>{ frTAll=false; }; // 描いた（ぜんぶ 送った）あとは また 少しずつ 送る
  function frTrackReset(){ frTP.fill(0); frTHead=0; frTPrev=null; FR.tl=null; frTA.clearUpdateRanges(); frTA.needsUpdate=true; frTAll=true; frTMesh.visible=false; }
  function frTrackBreak(){ frTPrev=null; FR.tl=null; }
  // v732：スキーの あとは カービングの 細い 2本の 線（k＝横すべり・ブレーキの 強さで 太く、o＝板と 板の 間の 半分：ターンが 強いほど ひろい）
  const frTrkK=(sk,bk,ts)=>Math.min(1,Math.max(sk||0,bk||0,Math.abs(ts||0)/.3)), frTrkO=ti=>.1+.07*Math.min(1,ti||0);
  function frTrackAdd(x,z,h,k,o){ const ex=-Math.cos(h), ez=Math.sin(h), w=.026+.07*Math.min(1,k||0), d=o||.17, offs=gear===1?[[0,.15]]:[[-d,w],[d,w]];
    const cur=offs.map(([o,w])=>{ const ax=x+ex*(o-w), az=z+ez*(o-w), bx=x+ex*(o+w), bz=z+ez*(o+w); return [ax,hTop(ax,az)+.14,az,bx,hTop(bx,bz)+.14,bz]; });
    if(frTPrev&&frTPrev.length===cur.length){ const base=frTHead*36; let q=base;
      cur.forEach((c,r)=>{ const p=frTPrev[r]; frTP.set([p[0],p[1],p[2],p[3],p[4],p[5],c[0],c[1],c[2], p[3],p[4],p[5],c[3],c[4],c[5],c[0],c[1],c[2]],q); q+=18; });
      if(q<base+36) frTP.fill(0,q,base+36);
      if(!frTAll) frTA.addUpdateRange(base,36); frTA.needsUpdate=true; frTHead=(frTHead+1)%FRT_N; frTMesh.visible=true; }
    frTPrev=cur; }
  // 雪けむり（転ぶ・とぶ・おりる とき）
  function frBurst(n,pow){ const eye=CAMS[camIdx][0]==="eye", fx=Math.sin(FR.h), fz=Math.cos(FR.h), d=eye?1.4:.3; frE.set(FR.x+fx*d,FR.y+.1,FR.z+fz*d);
    for(let i=0;i<n;i++){ const a=Math.random()*6.2832, k=.4+Math.random()*.8; sprayEmit(1,frE,Math.cos(a)*2.3*pow*k+fx*FR.v*.3,1.8*pow,Math.sin(a)*2.3*pow*k+fz*FR.v*.3,.6,eye?.09:.16); } }
  // ===== ジブ（v722）：レール・ボックスの 上を すべる。まっすぐ（±32° 以内）乗ると すべり、◀▶ で 板を 横に（スライド）、指を はなすと とびおりる。おわりまで 行くと 先へ とぶ =====
  let jibHelped=false, pipeHelped=false;
  const jibLoc=(o,X,Z)=>{ const dx=X-o.sx, dz=Z-o.sz; return [dx*o.fx+dz*o.fz,dx*o.lx+dz*o.lz]; }; // レールの はじめから 前へ u・横へ v
  // ぶつかる：雪の 上や 低い 空中から、レール・ボックスの 横や はしに 当たる
  function jibHit(X,Z){ for(const o of jibCur){ const [u,v]=jibLoc(o,X,Z); if(u<-.1||u>o.q.Lj+.1||Math.abs(v)>o.tol) continue; if(jibTop(o,u)[0]-FR.y>.2) return ["jib",o.sx+o.fx*u,o.sz+o.fz*u,o.tol+.3]; } return null; }
  // 空中から レールの 上に 来た（上から とおりぬけた）
  function jibCatch(X,Z,y0,y1){ for(const o of jibCur){ const [u,v]=jibLoc(o,X,Z); if(u<0||u>o.q.Lj-.3||Math.abs(v)>o.tol+.08) continue; const top=jibTop(o,u)[0]; if(y0>=top-.06&&y1<=top+.02) return {o,u,v}; } return null; }
  function frJibOn(J,air){ const o=J.o;
    if(Math.abs(wrapA(FR.h-o.h))>.56){ frCrash(["jib",o.sx+o.fx*J.u,o.sz+o.fz*J.u,o.tol+.3]); return false; } // 横から 乗った：転ぶ
    if(air){ frTrickLand(); if(FR.crash) return false; FR.land=Math.min(1,.3+Math.max(0,-FR.vy)*.07); }
    FR.jib={o,u:Math.max(0,J.u),off:J.v||0,st:0}; FR.air=false; FR.vy=0; FR.ramp=null; FR.pa=null; FR.pv=null; FR.pipe=null; FR.w=0; FR.y=jibTop(o,FR.jib.u)[0]; frTrackBreak();
    if(!jibHelped){ jibHelped=true; toast(gear===1?"🛹 ジブ：◀▶ で 板を 横に（ボードスライド）・指を はなすと とびおりる":"🛹 ジブ：◀▶ で スキーを 横に（スライド）・指を はなすと とびおりる"); }
    return true; }
  function frJibStep(dt){ const J=FR.jib, o=J.o, q=o.q;
    if(Math.abs(FR.sx)>.35) J.st=FR.sx>0?1:-1; else if(Math.abs(FR.sx)<.12) J.st=0; // ◀▶＝板を 横に（スライド）、まん中＝50-50
    const r=jibTop(o,J.u), s=r[1]/EX+r[2], c=1/Math.sqrt(1+s*s); // 坂は 本当の 大きさ（雪の 線は 地形の 坂）。レールは よく すべる
    FR.v=Math.max(0,Math.min(26,FR.v+(-FRG*s*c-o.mu*FRG*c-.003*FR.v*FR.v)*dt));
    const vh=FR.v*c; J.u+=vh*dt; J.off*=Math.exp(-dt*14); FR.h=wrapA(FR.h+wrapA(o.h-FR.h)*(1-Math.exp(-dt*10))); FR.w=0; FR.skid=0; FR.dem=0;
    if(FR.v<.5){ const sd=J.off>=0?1:-1; FR.jib=null; FR.air=true; FR.vy=0; FR.x+=o.lx*sd*(o.tol+.25); FR.z+=o.lz*sd*(o.tol+.25); return; } // おそくて 止まりそう：横へ おりる
    if(J.u>=q.Lj){ const e=jibTop(o,q.Lj); FR.jib=null; FR.air=true; FR.y=e[0]; FR.vy=(e[1]+e[2])*vh+.35; FR.x=o.sx+o.fx*q.Lj; FR.z=o.sz+o.fz*q.Lj; FR.h=o.h; return; } // おわり：先へ とぶ
    FR.x=o.sx+o.fx*J.u+o.lx*J.off; FR.z=o.sz+o.fz*J.u+o.lz*J.off; FR.y=jibTop(o,J.u)[0]; }
  // ===== ハーフパイプ（v722）=====
  //  パイプの 中は 「パイプの 向きの 速さ va」と「壁を 横切る 向きの 速さ wc（雪の 面に そって）」で すべる。壁を 登ると 重力で もどる（ボールが 転がる ように）。
  //  ◀▶ で すべる 向きを 雪の 面の 上で 回す（壁へ 向けるほど 高く 登る）。速く 登ると リップから まっすぐ 上へ とんで、同じ 壁へ もどる
  function frPipeStep(dt,pp){ const o=pp.o, sy=FR.sy, gt=pp.gu/EX, ka=1/Math.sqrt(1+gt*gt), kv=Math.sqrt(1+pp.gv*pp.gv); let P=FR.pv;
    if(!P||P.o!==o){ const fx=Math.sin(FR.h), fz=Math.cos(FR.h), ca=fx*o.ax+fz*o.az, cc=fx*o.cx+fz*o.cz, s0=gt*ca+pp.gv*cc, vh=FR.v/Math.sqrt(1+s0*s0); P=FR.pv={o,va:vh*ca/ka,wc:vh*cc*kv}; if(!pipeHelped){ pipeHelped=true; toast("⛷ ハーフパイプ：◀▶ で 壁の ほうへ 曲がると 高く のぼり、速ければ ふちから とびます"); } } // 入った：今の 向きと 速さから
    FR.pipe=o; FR.ramp=null; FR.pa=null;
    const th=FR.w*dt, cs=Math.cos(th), sn=Math.sin(th), a0=P.va; P.va=a0*cs-P.wc*sn; P.wc=a0*sn+P.wc*cs; // 曲がる（左が ＋。c は パイプの 向きの 左）
    P.va-=FRG*gt*ka*dt; P.wc-=FRG*pp.gv/kv*dt; // 重力：パイプの 向きは 底の 坂（本当の 大きさ）、横は 壁の 坂
    const sp=Math.hypot(P.va,P.wc), acc=(sy>0&&Math.abs(pp.gv)<.3?frPush(sy,dt):0)-(sp>.05?FRG*.03:0)-KD*(CDA.up-(CDA.up-CDA.tuck)*Math.max(0,sy))*sp*sp-(frCv()?.03:.035)*Math.abs(FR.w)*sp-Math.min(7,.45*Math.max(0,FR.dem-frGrip()))+(sy<0?sy*6.5:0)-(gear!==1&&ARMS[armIdx].bogen?.6*sp:0); // 雪・空気・横すべり・ブレーキ（底の 平らな 所では こげる）
    const sp1=Math.max(0,Math.min(26,sp+acc*dt));
    if(sp>1e-3){ P.va*=sp1/sp; P.wc*=sp1/sp; } else if(sp1>0){ const fx=Math.sin(FR.h), fz=Math.cos(FR.h); P.va=sp1*(fx*o.ax+fz*o.az); P.wc=sp1*(fx*o.cx+fz*o.cz); }
    FR.v=sp1;
    const nx=FR.x+(o.ax*P.va*ka+o.cx*P.wc/kv)*dt, nz=FR.z+(o.az*P.va*ka+o.cz*P.wc/kv)*dt;
    if(nx<BB.x0+25||nx>BB.x1-25||nz<BB.z0+25||nz>BB.z1-25){ FR.v=0; P.va=P.wc=0; const now=performance.now(); if(now-FR.edgeT>4000){ FR.edgeT=now; toast("ここから先は 地図の外です"); } return; }
    const hit=frHit(nx,nz)||(jibCur.length?jibHit(nx,nz):null); if(hit){ frCrash(hit); return; }
    const pn=pipeAt(nx,nz), sd=pp.v<0?-1:1, hd=Math.atan2(P.va*o.ax+P.wc*o.cx,P.va*o.az+P.wc*o.cz); // hd＝雪の 面を 広げた ときの すべる 向き
    if(pn&&pn.o===o&&pp.d<pp.lip&&pn.d>=pn.lip&&P.wc*sd>0){ const vy=Math.abs(P.wc*pp.gv)/kv, vh=P.va*ka; // リップを こえる
      if(vy>1.2){ FR.x=nx; FR.z=nz;
        const ue=pn.u+vh*2*vy/FRG; if(pn.w>.6&&ue>o.Lt*.6&&ue<o.L-o.Lt*.6){ frPipeAir(o,pn,sd,vy,vh); return; } // 高い 壁：まっすぐ 上へ とぶ（パイプの 中に もどれる とき）
        const hx=o.ax*vh+o.cx*P.wc/kv, hz=o.az*vh+o.cz*P.wc/kv; FR.h=Math.atan2(hx,hz); FR.v=Math.hypot(hx,hz); FR.air=true; FR.y=pn.y; FR.vy=vy+vh*pp.gu; FR.pv=null; FR.pipe=null; frBurst(4,.5); frTrackBreak(); return; } } // パイプの はしの 近く：ふつうに とぶ
    FR.x=nx; FR.z=nz;
    if(!pn||pn.out||pn.o!==o){ FR.pv=null; FR.pipe=null; if(sp1>.05) FR.h=hd; FR.y=pn?pn.y:hTop(nx,nz); return; } // パイプの 外へ
    if(sp1>.6){ const d=wrapA(hd-FR.h), m=7*dt; FR.h=wrapA(FR.h+Math.max(-m,Math.min(m,d))); } // 見た目の 向き：すべる 向きへ（止まりかけで 向きが かわる ときは くるっと 回る）
    FR.y=pn.y;
    const L=FR.hist[FR.hist.length-1]; if(!L||Math.hypot(nx-L[0],nz-L[1])>.5){ FR.hist.push([nx,nz]); if(FR.hist.length>40) FR.hist.shift(); } }
  // リップから とぶ：まっすぐ 上へ（横の 速さは パイプの 向きだけ＋ほんの 少し 内がわへ）。空中で 向きを かえて、同じ 壁の 上の ほうへ もどる
  function frPipeAir(o,pn,sd,vy,vh){ const v=sd*(pn.lip-.05), F=pipeFl(o,pn.u), T=2*vy/FRG, ci=.06/T;
    FR.x=o.x+o.ax*pn.u+o.cx*v; FR.z=o.z+o.az*pn.u+o.cz*v; FR.y=F[0]+o.H*pn.w; FR.air=true; FR.vy=vy+vh*F[1]; FR.ramp=null; FR.pipe=o; FR.pv=null;
    FR.pa={o,sd,vx:o.ax*vh-o.cx*sd*ci,vz:o.az*vh-o.cz*sd*ci,h0:FR.h,h1:Math.atan2(vh*o.ax-sd*vy*o.cx,vh*o.az-sd*vy*o.cz),w0:sd*Math.atan(T80),t:0,T:Math.max(.35,T)};
    FR.v=Math.hypot(vh,vy); frBurst(5,.55); frTrackBreak(); }
  // こぐ：ゆっくりの ときは スケーティング（足の けり出しと ストックで ぐっと 進む）、速く なると クラウチング。スノボは けり足で おす あいだに 進む
  function frPush(sy,dt){ const sw=frSkW(); if(sw>0) FR.skPh=(FR.skPh+dt/(1.1+.03*FR.v))%2; const q=FR.skPh%1, pu=gear===1?xcBump(q,.24,.44)/.22:(.55*xcBump(q,.92,.3)+.45*xcBump(q,.18,.3))/.15;
    return sy*3.1*Math.max(0,1-FR.v/13)*(1-sw+sw*(.4+.6*pu)); }
  // ===== 動き（1/90 秒ずつ）=====
  // ===== 慣性で とぶ（v727。v728：滑る 人 60kg で 計算しなおし）=====
  //  雪が 体を 押し上げる 力 N ＝ 60kg ×（9.8 ＋ 雪の 上下の 曲がり×横の 速さ²）× cos(坂)。
  //  雪が 自由に 落ちる より 早く 下へ 曲がる（N が 0 より 小さく なる）所だけ、体は まっすぐ 前へ 出て 宙に うく
  //  地形の 高さは 見やすく EX(1.35)倍 に して いるので、とぶ 計算は 本当の 高さ（÷EX）で する（雪からの 高さ・台・パイプは そのまま）。
  //   v727 は 見た目の 高さの まま 計算して いた ため、本当の 地形に くらべて 重力が 約7.3m/s² に 弱く、少しの 丸みでも とんで いた
  //  地形は 約7.8m ごとの 点を 直線で つないだ 面なので、その 折れ目ごとに 小さく 跳ねない ように、
  //   ① 前後を ならした 本当の 地形で N≦0 ② ひざを のばして 雪に ついて いられる はば（AIRC.ha m）より 雪が 下がる ときだけ とぶ
  //  空気の 抵抗：½×空気の 重さ（1.17kg/m³：標高 約1000m・-5℃）×CdA（前から 見た 大きさ×形）×速さ² を 60kg で わる
  //  v729：v728 は とばなさすぎ。v727（見た目の 高さの まま）と v728（本当の 高さ）の まんなか（AIRB=.5）に する：
  //   空中では 地形の 高さを 1＋(EX−1)×(1−AIRB) 倍（=1.175倍）と して 計算する（KA＝その 倍率÷EX。AIRS＝1−KA を 見た目の 高さから ひく）。とぶ きまりも まんなか
  const RM=60, KD=.5*1.17/RM, CDA={up:.6,tuck:.33,air:.45}, AIRB=.5, KA=(1+(EX-1)*(1-AIRB))/EX, AIRS=1-KA; // 滑る 人の 重さ（kg）・CdA（立つ・クローチ・空中 m²）・空中の 高さの 倍率
  const LKW=[1,6,15,20,15,6,1].map(v=>v/64), LKD=2.6, AIRC={r:.75+.25*AIRB,ha:.15+.1*AIRB}; // ならし方（±約8m）・とぶ きまり（雪が 下へ 曲がる 強さ・ひざの はば：v727 .75・15cm ／ v728 1・25cm の まんなか）
  function frHS(x,z,fx,fz,u){ let h=0; for(let k=0;k<7;k++){ const d=u+(k-3)*LKD; h+=LKW[k]*hAt(x+fx*d,z+fz*d); } return h; }
  function frLaunch(x,z,fx,fz,vh,g,dt,ox,oz){
    if(vh<4||dt<=0) return false;
    const yt=FR.y-AIRS*hAt(ox,oz), vt=FR.vy*KA, ytb=yt+vt*dt-.5*FRG*dt*dt; if(ytb<=g*KA+.002) return false; // 空中の 高さで：雪の ほうが 上 → 雪に そって すべる
    const k2=(frHS(x,z,fx,fz,2.5)-2*frHS(x,z,fx,fz,0)+frHS(x,z,fx,fz,-2.5))/6.25*KA; if(-k2*vh*vh<AIRC.r*FRG) return false; // ① N≦0（ならした 地形・空中の 高さ）
    const h=1/60; let px=x, pz=z, py=ytb, vy=vt-FRG*dt, hv=vh, ok=false; // ② 本当の 高さで 放物線（空気の 抵抗 こみ）を たどる（台・パイプも）
    for(let t=h;t<1.5;t+=h){ const kd=KD*CDA.air*Math.hypot(hv,vy); vy-=(FRG+kd*vy)*h; hv*=1-kd*h; py+=vy*h; px+=fx*hv*h; pz+=fz*hv*h;
      const sep=py-(hTop(px,pz)-AIRS*hAt(px,pz)); if(sep<0) return false; if(sep>AIRC.ha){ ok=true; break; } }
    if(!ok) return false;
    const yw=ytb+AIRS*g; FR.air=true; FR.vt=vt-FRG*dt; FR.vy=(yw-FR.y)/dt; FR.y=yw; FR.avh=vh; frTrackBreak(); return true; }
  function frPhys(dt){ const sx=FR.sx, sy=FR.sy;
    if(!FR.air){ FR.avh=null; FR.vt=null; } // とんで いる 間の 横の 速さ（とび出した ときの まま。空気で 少し へる）と 本当の 上下の 速さ
    if(FR.jib){ frJibStep(dt); return; } // ジブの 上
    if(FR.sk){ frSkStep(dt); return; } // サンキッドの 上
    if(FR.hold){ if(!sx&&!sy) return; FR.hold=false; }
    // 向き：左右で 曲がる（速いほど 大きな ターン）。空中は 少しだけ
    //  慣性：横の 力は 約1.25Gまで（横すべりしながらでも、それより 急には 曲がれない）。食いつき（frGrip）を こえる ぶんは 板が 横すべりして 速さが へる（FR.skid＝その 強さ 0〜1）
    //  ハーフパイプの 中は 丸い 雪の 面に おしつけられるので 少し 強く 曲がれる（約1.6G）
    const pp=FR.air||!pipeCur.length?null:pipeAt(FR.x,FR.z), inP=!!(pp&&!pp.out);
    const cv=frCv(), wMax=Math.min(2.2,.9+9/(FR.v+5))*(FR.air?.35:1), wC=FR.air?wMax:Math.min(wMax,(inP?16:12.3)/Math.max(FR.v,.5)), dem=FR.air?0:Math.abs(sx)*(cv?wC:wMax)*FR.v, ag=frGrip(); FR.dem=dem; FR.skid=dem>ag?1-ag/dem:0;
    FR.w+=(-sx*wC-FR.w)*(1-Math.exp(-dt*9));
    if(inP){ frPipeStep(dt,pp); return; } // ハーフパイプの 中
    // v732：カービングの 板：エッジが 雪を 切る じゃま（le：強い ターンほど ふえる）。その 2割は 板が たわんで ためて（ce）、次の ターンへ 切りかえる ときに 前へ 返す（rb：0.25秒ほどで 速さに 足す）。
    //  時速 約22km より 速く、0.4秒 より 長い ターンだけ。まっすぐに もどして 0.6秒 たつと 消える。ブレーキ・空中では なし
    let le=0; if(cv&&!FR.air){ const al=Math.abs(FR.w*FR.v); le=al*(CVL[0]+CVL[1]*Math.min(1.5,al/12.3)**2*sst(5,11,FR.v)); }
    if(cv&&!FR.air&&sy>-.3){ const la=FR.w*FR.v, sg=la>1.5?1:la<-1.5?-1:0;
      if(sg&&sg!==FR.cs){ if(FR.cs&&FR.ct>.4) FR.rb=Math.min(CVL[3],FR.rb+FR.ce*sst(.4,.9,FR.ct)); FR.cs=sg; FR.ce=0; FR.ct=0; FR.cx=0; }
      if(sg){ FR.ce=Math.min(CVL[3],FR.ce+CVL[2]*le*dt*sst(6,11,FR.v)); FR.ct+=dt; FR.cx=0; } else if((FR.cx+=dt)>.6){ FR.cs=0; FR.ce=0; } }
    else { FR.cs=0; FR.ce=0; if(FR.air||sy<=-.3) FR.rb=0; }
    FR.pv=null; FR.pipe=FR.pa?FR.pa.o:null;
    if(FR.pa){ const P=FR.pa; P.t+=dt; FR.h=wrapA(P.h0+wrapA(P.h1-P.h0)*ss3((P.t/P.T-.1)/.75)); } // パイプから とんだ：空中で 向きを かえて 壁へ もどる
    else FR.h=wrapA(FR.h+FR.w*dt);
    let fx=Math.sin(FR.h), fz=Math.cos(FR.h), sW, s;
    if(pp){ const o=pp.o, ca=o.ax*fx+o.az*fz, cc=o.cx*fx+o.cz*fz; sW=ca*pp.gu+cc*pp.gv; s=ca*pp.gu/EX+cc*pp.gv; } // パイプの 外がわの 雪の 坂（本当の 大きさ）
    else { sW=frSlope(FR.x,FR.z,fx,fz); const rp0=FR.air?null:rampAt(FR.x,FR.z); s=sW/EX+(rp0?rp0.k*Math.cos(FR.h-rp0.r.h):0); } // ジャンプ台の 上は 台の 坂も
    let a;
    if(FR.air){ a=0; if(FR.avh==null) FR.avh=FR.pa?Math.hypot(FR.pa.vx,FR.pa.vz):FR.v/Math.sqrt(1+s*s); FR.avh*=Math.max(0,1-KD*CDA.air*Math.hypot(FR.avh,FR.vt||0)*dt); } // 空中：空気の 抵抗だけ（60kg）
    else { a=-FRG*s/Math.sqrt(1+s*s)-(FR.v>.05?FRG*.03:0)-KD*(CDA.up-(CDA.up-CDA.tuck)*Math.max(0,sy))*FR.v*FR.v-(cv?le:.035*Math.abs(FR.w)*FR.v)-Math.min(7,.45*Math.max(0,dem-ag)); // 坂・雪・空気・横すべり（v710：雪と 空気の じゃまを 少し 軽く。よく すべる。v732：カービングの 板は 横すべり なし、エッジが 雪を 切る じゃまだけ）
      if(sy>0) a+=frPush(sy,dt);
      if(sy<0) a+=sy*6.5; if(gear!==1&&ARMS[armIdx].bogen) a-=.6*FR.v;
      if(FR.rb>0&&dt>0){ const r=Math.min(FR.rb,dt*2.4); FR.rb-=r; a+=r/dt; } } // ブレーキ（ハの字・横すべり）。ボーゲンは ハの字の 板が いつも 少し ブレーキ（ゆるい 所で 時速 約20km）。v732：板が もどる 力（rb）を 前へ
    FR.v=Math.max(0,Math.min(26,FR.v+a*dt));
    const vh=FR.air?FR.avh:FR.v/Math.sqrt(1+s*s), nx=FR.x+(FR.pa?FR.pa.vx:fx*vh)*dt, nz=FR.z+(FR.pa?FR.pa.vz:fz*vh)*dt;
    if(nx<BB.x0+25||nx>BB.x1-25||nz<BB.z0+25||nz>BB.z1-25){ FR.v=0; const now=performance.now(); if(now-FR.edgeT>4000){ FR.edgeT=now; toast("ここから先は 地図の外です"); } return; }
    const hit=frHit(nx,nz)||(jibCur.length?jibHit(nx,nz):null); if(hit){ frCrash(hit); return; }
    const ox=FR.x, oz=FR.z; FR.x=nx; FR.z=nz; const pn=pipeCur.length?pipeAt(nx,nz):null, rp=pn?null:rampAt(nx,nz), g=pn?pn.y:hAt(nx,nz)+(rp?rp.y:0), yP=FR.y; // 空中からも 台・パイプの 上に おりられる
    if(FR.air){ const y0=FR.y, dH=hAt(nx,nz)-hAt(ox,oz); // v728：空中は 本当の 高さで（地形の 見た目の EX倍は 雪からの 高さに 入れない）
      if(FR.vt==null) FR.vt=dt>0?FR.vy-AIRS*dH/dt:FR.vy*KA; // とび出した ときの 空中の 上下の 速さ（台・ジブ・パイプ・ジャンプの ボタンから）
      const hs=FR.pa?Math.hypot(FR.pa.vx,FR.pa.vz):vh, kd=KD*CDA.air*Math.hypot(hs,FR.vt); FR.vt-=(FRG+kd*FR.vt)*dt; // 重力と 空気の 抵抗（60kg）
      FR.y+=FR.vt*dt+AIRS*dH; if(dt>0) FR.vy=(FR.y-y0)/dt; FR.v=Math.min(26,Math.hypot(hs,FR.vt));
      if(FR.vy<0&&jibCur.length){ const J=jibCatch(nx,nz,y0,FR.y); if(J){ frJibOn(J,true); return; } } // ジブの 上に おりた
      if(FR.y<=g){ const PA=FR.pa, hvx=PA?PA.vx:fx*vh, hvz=PA?PA.vz:fz*vh; let imp; FR.y=g; FR.air=false; FR.pa=null;
        if(pn&&!pn.out){ const o=pn.o, kv=Math.sqrt(1+pn.gv*pn.gv), gt=pn.gu/EX, vc=hvx*o.cx+hvz*o.cz, va=hvx*o.ax+hvz*o.az, vyr=FR.vy-va*pn.gu; // パイプの 中に おりた：速さを 雪の 面に そわせる（壁に そって おりると 軽い）
          const P=FR.pv={o,va:va*Math.sqrt(1+gt*gt)*.96,wc:(vc+vyr*pn.gv)/kv*.96}; FR.pipe=o; imp=Math.max(0,-(vyr-pn.gv*vc)/kv); FR.v=Math.min(26,Math.hypot(P.va,P.wc)); if(FR.v>.05) FR.h=Math.atan2(P.va*o.ax+P.wc*o.cx,P.va*o.az+P.wc*o.cz); }
        else { // パイプの 外（雪・台の 上）に おりた（v727）：とんで きた 速さを おりた 坂に そわせる。坂に そって おりると 軽く 速さも のこる。高い 所から 平らな 所に 落ちても 転ばない（ひざで 深く 受けて、速さが 少し へる）
          const hv=PA?Math.hypot(hvx,hvz):vh; if(PA) FR.h=Math.atan2(hvx,hvz);
          const lx=Math.sin(FR.h), lz=Math.cos(FR.h), tW=frSlope(nx,nz,lx,lz), rk=rp?rp.k*Math.cos(FR.h-rp.r.h):0, lR=tW/EX+rk, lA=tW*KA+rk, q=Math.sqrt(1+lA*lA), vt=FR.vt!=null?FR.vt:FR.vy*KA; // 空中の 坂と 上下の 速さで
          imp=Math.max(0,(lA*hv-vt)/q); // 雪に ぶつかる 速さ（坂に 直角）
          FR.v=Math.min(26,Math.max(0,(hv+vt*lA)/q/q*Math.sqrt(1+lR*lR)*(1-Math.min(.25,.02*imp)))); } // 坂に そう 速さ（ひざで 受けた ぶん 少し へる。雪の 上の 速さは 本当の 坂で）
        FR.land=Math.min(1,.35+imp*.09); frBurst(6+Math.min(14,Math.round(imp*2)),.8); frTrackBreak(); frTrickLand(); if(FR.crash) return; } }
    else if(rp&&g-FR.y>.45){ const r=rp.r; frCrash([r.jib?"jib":"jump",r.x+Math.sin(r.h)*r.J.L*.5,r.z+Math.cos(r.h)*r.J.L*.5,Math.hypot(r.J.L,r.J.W)*.55]); return; } // 台の うしろ・横の 高い かべ
    else { const off=FR.ramp&&!rp?FR.ramp:null; FR.ramp=rp?{r:rp.r,u:rp.u,k:rp.k}:null;
      if(off){ const r=off.r, u=(nx-r.x)*Math.sin(r.h)+(nz-r.z)*Math.cos(r.h), va=vh*Math.cos(FR.h-r.h);
        if(r.jib&&u>=r.J.L&&off.u>r.J.L*.6){ const o=r.jib, lv=(nx-o.sx)*o.lx+(nz-o.sz)*o.lz; if(Math.abs(lv)<=o.tol+.12){ if(!frJibOn({o,u:u-r.J.L,v:lv},false)) return; } else { FR.air=true; FR.vy=0; frTrackBreak(); } } // 入口の 坂から レールへ（はずれて いれば 横へ おりる）
        else if(u>=r.J.L&&off.u>r.J.L*.6&&va>1){ FR.air=true; FR.vy=sW*vh+Math.tan(r.lip)*va+.4; frBurst(6,.6); frTrackBreak(); }
        else if(FR.y-g>.3){ FR.air=true; FR.vy=0; frTrackBreak(); } else FR.y=g; } // ふちから とび出す（横から 出たり、ゆっくり こえると 落ちる）
      else if(!(rp||pn)&&frLaunch(nx,nz,fx,fz,vh,g,dt,ox,oz)){} // v727：雪が 下へ 曲がって いく 所から 慣性で とび出す
      else FR.y=g; }
    if(!FR.air&&dt>0) FR.vy=(FR.y-yP)/dt; // 雪に そって 上下する 速さ（次に とび出すかの 見きわめに）
    if(!FR.air&&!FR.jib){ const L=FR.hist[FR.hist.length-1]; if(!L||Math.hypot(nx-L[0],nz-L[1])>.5){ FR.hist.push([nx,nz]); if(FR.hist.length>40) FR.hist.shift(); } } // 来た道（転んだら 少し もどる）
    { const o=frStation(nx,nz); if(!o) FR.armed=true; else if(FR.armed&&!FR.air) frBoard(o); }
    if(!FR.air&&!FR.lift){ const k=skLoc(nx,nz); if(k[0]>-1.3&&k[0]<.9&&Math.abs(k[1])<.62&&Math.cos(FR.h-SKG.h)>.5&&FR.v<7) frSkOn(k[0],k[1]); } } // サンキッドの 乗り場に 上り向きで 入った
  // ===== トリック（ジャンプの とちゅうで もう一度 ジャンプ：円に ふれる・タップ・スペース）：おりるまでの 時間（地形を 1/60秒ずつ たどって 予想）で 技を えらぶ =====
  //  0.3〜0.72秒＝グラブ、〜1.02秒＝360、〜1.32秒＝バックフリップ、それより 長い＝720。おりるまでに まわりきるよう 速さを 合わせる。7割 まわらずに おりると 転ぶ
  const TRK={on:0,t:0,T:1,spin:0,flip:0,dir:1,name:"",n:0}, trkQ=new THREE.Quaternion(), trkQ2=new THREE.Quaternion(), trkV=new THREE.Vector3(), trkA=new THREE.Vector3();
  function frAirLeft(){ const P=FR.pa, fx=Math.sin(FR.h), fz=Math.cos(FR.h), sW=frSlope(FR.x,FR.z,fx,fz), s=sW/EX, vh=FR.avh!=null?FR.avh:FR.v/Math.sqrt(1+s*s), h=1/60;
    let vx=P?P.vx:fx*vh, vz=P?P.vz:fz*vh, x=FR.x, z=FR.z, y=FR.y-AIRS*hAt(x,z), vy=FR.vt!=null?FR.vt:FR.vy-AIRS*sW*vh; // 空中と 同じ 計算（本当の 高さ・空気の 抵抗）
    for(let t=h;t<4;t+=h){ const kd=KD*CDA.air*Math.hypot(vx,vz,vy); vy-=(FRG+kd*vy)*h; if(!P){ vx*=1-kd*h; vz*=1-kd*h; } y+=vy*h; x+=vx*h; z+=vz*h; if(y+AIRS*hAt(x,z)<=hTop(x,z)) return t; } return 4; }
  function frTrick(){ if(!FR.on||FR.lift||FR.crash||!FR.air||TRK.on) return;
    const tl=frAirLeft(); if(tl<.3) return; // 低すぎる ときは しない
    const k=tl<.72?0:tl<1.02?1:tl<1.32?2:3, L=gear===1?[["インディ グラブ",0,0],["360",1,0],["バックフリップ",0,1],["720",2,0]]:[["セーフティ グラブ",0,0],["360",1,0],["バックフリップ",0,1],["720",2,0]];
    TRK.n++; const dir=TRK.n%2?1:-1; let [name,spin,flip]=L[k]; if(gear===1&&spin) name=(dir>0?"フロントサイド ":"バックサイド ")+name;
    Object.assign(TRK,{on:1,t:0,T:Math.max(.28,tl*.85),spin,flip,dir,name}); frHelpGone(); }
  // スイッチ（v731・スノボの フリー）：地上で すばやく タップして とんだ あと 0.4秒 以内に もう一度 タップすると、空中で 半回転して 逆の 足を 前に して おりる
  //  回る 向きは むねが 進む 方を 向く がわ（フロントサイド）。おりた あとも その 足の まま（もう一度 すれば もとへ）
  function frSwitch(d){ if(!FR.on||gear!==1||(BDST[bdIdx]||BDST[0]).sl||!FR.air||TRK.on||FR.pa||FR.pipe||FR.jib||FR.crash||FR.lift) return false; const tl=frAirLeft(); if(tl<.16) return false;
    TRK.n++; Object.assign(TRK,{on:1,t:0,T:Math.max(.2,Math.min(.42,tl*.8)),spin:3,flip:0,dir:d||(FR.sw?-1:1),name:""}); FR.jt=0; frHelpGone(); return true; } // d＝回る 向き（＋1＝上から 見て 左回り）。なければ フロントサイド
  // v733：円を クルッと 1回 なぞった（スノボの フリー）：その 向きに 半回転して スイッチ。地上なら その場で 小さく とんでから
  function frSpinSw(d){ if(!FR.on||gear!==1||(BDST[bdIdx]||BDST[0]).sl||TRK.on||FR.pa||FR.pipe||FR.jib||FR.crash||FR.lift||FR.sk) return false; if(!FR.air) frJump(false); return !!FR.air&&frSwitch(d); }
  const frSwTry=()=>FR.jt>0&&performance.now()-FR.jt<400&&frSwitch();
  function frTrickLand(){ if(!TRK.on) return; const p=TRK.t/TRK.T; TRK.on=0;
    if(TRK.spin===3){ if(p>=.5) FR.sw^=1; return; } // スイッチ：半分 回って いれば 逆の 足で おりる（転ばない）
    if((TRK.spin||TRK.flip)&&p<.7){ // まわりきれずに おりた：転ぶ（その場で すわりこむ）
      const fl=frFall(FR.x,FR.z,3), side=(-Math.cos(FR.h)*fl[0]+Math.sin(FR.h)*fl[1])>=0?1:-1; FR.v=0; FR.w=0; FR.hist.length=0;
      FR.crash={t:0,T:2.1,side,h0:FR.h,h1:FR.h,kind:"trick"}; frBurst(18,1.2); frTrackBreak();
      try{ if(navigator.vibrate) navigator.vibrate(70); }catch(_){} gpRumble(.8,.5,160); frFlash.classList.remove("on"); void frFlash.offsetWidth; frFlash.classList.add("on"); return; }
  }
  // 技の まわり方（いまの 進み ぐあいで）：スピンは たてじく、バックフリップは スキーは 横じく（頭が うしろへ）、スノボは 進む 向きの じく（頭が かかとがわへ）
  function trkRot(q){ const e=sst(0,1,Math.min(1,TRK.t/TRK.T)), fx=Math.sin(FR.h), fz=Math.cos(FR.h);
    if(TRK.spin===3) return q.setFromAxisAngle(UPV,TRK.dir*Math.PI*(e-(e>=.5?1:0))); // スイッチ：体の たて軸で 半回転（半分の 所で 左右反転の 形に 入れかわる。まわす 軸は 人の 上）
    q.setFromAxisAngle(UPV,TRK.dir*TRK.spin*Math.PI*2*e);
    if(TRK.flip){ if(gear===1) trkA.set(fx,0,fz); else trkA.set(Math.cos(FR.h),0,-Math.sin(FR.h)); trkQ2.setFromAxisAngle(trkA,-TRK.flip*Math.PI*2*e*(gear===1&&FR.sw?-1:1)); q.multiply(trkQ2); }
    return q; }
  const trkGrab=()=>{ if(!TRK.on||TRK.spin===3) return 0; const p=TRK.t/TRK.T, g=Math.max(0,Math.min(1,p/.22,(1-p)/.18)); return g*g*(3-2*g); }; // グラブ（つかむ 手）：はじめに つかみ、おりる 前に はなす
  function frJump(quick){ if(!FR.on||FR.lift||FR.crash||FR.air||FR.sk) return; FR.hold=false; FR.jt=0;
    if(FR.jib){ const J=FR.jib, o=J.o, r=jibTop(o,J.u), s=r[1]/EX+r[2], vh=FR.v/Math.sqrt(1+s*s), sd=J.st||(J.off<0?-1:1), a=Math.min(1.3,Math.max(.3,Math.asin(Math.min(1,2/Math.max(.1,vh)))));
      FR.jib=null; FR.air=true; FR.y=r[0]; FR.h=wrapA(o.h-sd*a); FR.vy=2.6+(r[1]+r[2])*vh; FR.ramp=null; frBurst(3,.3); frTrackBreak(); return; } // ジブから とびおりる（板を 横に した 向きへ。まん中なら 右へ）
    const fx=Math.sin(FR.h), fz=Math.cos(FR.h), pp=pipeCur.length?pipeAt(FR.x,FR.z):null; let sW, s, y, add=0;
    if(pp&&!pp.out&&FR.pv&&FR.pv.o===pp.o){ const o=pp.o, P=FR.pv, gt=pp.gu/EX, vh=P.va/Math.sqrt(1+gt*gt), kv=Math.sqrt(1+pp.gv*pp.gv), vc=(P.wc-pp.gv*3.3)/kv, vw=(P.wc*pp.gv+3.3)/kv; // パイプの 中：雪の 面から まっすぐ（面に 直角に）とぶ
      FR.air=true; FR.y=pp.y; FR.vy=vw+vh*pp.gu; FR.ramp=null; FR.pv=null; FR.pipe=o;
      FR.pa={o,sd:pp.v<0?-1:1,vx:o.ax*vh+o.cx*vc,vz:o.az*vh+o.cz*vc,h0:FR.h,h1:FR.h,w0:Math.atan(pp.gv),t:0,T:Math.max(.35,2*Math.max(0,vw)/FRG)}; FR.v=Math.hypot(vh,vc); frBurst(5,.5); frTrackBreak(); return; }
    if(pp){ const o=pp.o, ca=o.ax*fx+o.az*fz, cc=o.cx*fx+o.cz*fz; sW=ca*pp.gu+cc*pp.gv; s=ca*pp.gu/EX+cc*pp.gv; y=pp.y; } // パイプの 外がわの 坂
    else { sW=frSlope(FR.x,FR.z,fx,fz); s=sW/EX; const rp=rampAt(FR.x,FR.z); y=hAt(FR.x,FR.z)+(rp?rp.y:0); if(rp) add=rp.k*Math.cos(FR.h-rp.r.h)*FR.v; else if(quick) FR.jt=performance.now(); }
    FR.air=true; FR.y=y; FR.vy=3.3+sW*FR.v/Math.sqrt(1+s*s)+add; FR.ramp=null; frBurst(5,.5); frTrackBreak(); }
  // 転ぶ：少し もどった所で 止まり、2秒で 起きる。起きたら ぶつかった物の 横を ぬける向き（下りに 近いほう）
  function frCrash(hit){ FR.rb=0; const [kind,ox,oz,r]=hit, imp=FR.v; let px=FR.x, pz=FR.z;
    for(let i=FR.hist.length-1;i>=0;i--){ px=FR.hist[i][0]; pz=FR.hist[i][1]; if(Math.hypot(px-ox,pz-oz)>r+.9) break; }
    if(Math.hypot(px-ox,pz-oz)<r+.3){ const d=Math.hypot(FR.x-ox,FR.z-oz)||1; px=ox+(FR.x-ox)/d*(r+.9); pz=oz+(FR.z-oz)/d*(r+.9); }
    FR.x=px; FR.z=pz; FR.y=hTop(px,pz); FR.v=0; FR.w=0; FR.air=false; FR.vy=0; FR.ramp=null; FR.jib=null; FR.sk=null; FR.pa=null; FR.pv=null; FR.pipe=null; FR.hist.length=0;
    const ax=px-ox, az=pz-oz, al=Math.hypot(ax,az)||1, fl=frFall(px,pz,3), c1=[-az/al,ax/al], c2=[az/al,-ax/al], c=c1[0]*fl[0]+c1[1]*fl[1]>=c2[0]*fl[0]+c2[1]*fl[1]?c1:c2;
    const side=(-Math.cos(FR.h)*fl[0]+Math.sin(FR.h)*fl[1])>=0?1:-1; // 下がわへ たおれる
    FR.crash={t:0,T:2.1,side,h0:FR.h,h1:Math.atan2(c[0],c[1]),kind}; frBurst(16+Math.min(22,Math.round(imp*1.4)),1.3); frTrackBreak();
    toast({tree:"🌲 木に ぶつかって 転びました",pole:"💥 リフトの 支柱に ぶつかって 転びました",jump:"💥 ジャンプ台に ぶつかって 転びました",jib:"💥 ジブに ぶつかって 転びました",sk:"💥 サンキッドに ぶつかって 転びました",fence:"💥 さくに ぶつかって 転びました",arch:"💥 アーチに ぶつかって 転びました",sign:"💥 かんばんに ぶつかって 転びました"}[kind]||"💥 建物に ぶつかって 転びました");
    try{ if(navigator.vibrate) navigator.vibrate(70); }catch(_){} gpRumble(.8,.5,160);
    frFlash.classList.remove("on"); void frFlash.offsetWidth; frFlash.classList.add("on"); }
  const frK=C=>{ const t=C.t; if(t<.35) return 1-Math.pow(1-t/.35,3); if(t<1.45) return 1; const u=Math.min(1,(t-1.45)/.65); return 1-u*u*(3-2*u); }; // たおれ ぐあい（0〜1）
  // ===== 毎フレーム =====
  function frStep(dt){ frTiltTick(dt); if(TRK.on){ TRK.t+=dt; if(!FR.on||FR.lift||FR.crash){ if(TRK.spin===3&&TRK.t>=TRK.T/2) FR.sw^=1; TRK.on=0; } }
    if(FR.crash){ const C=FR.crash; C.t+=dt; if(C.t>1.45){ const u=Math.min(1,(C.t-1.45)/.65); FR.h=wrapA(C.h0+wrapA(C.h1-C.h0)*u*u*(3-2*u)); } if(C.t>=C.T){ FR.crash=null; FR.h=C.h1; } }
    else { let t=dt; while(t>1e-6&&FR.on&&!FR.lift&&!FR.crash){ const st=Math.min(t,1/90); frPhys(st); t-=st; } }
    if(!FR.on||FR.lift) return;
    if(FR.land>0) FR.land=Math.max(0,FR.land-dt*2.6);
    if((FR.ramp||FR.jib||FR.sk)&&FR.tl){ frTrackBreak(); FR.tl=null; } // 台・ジブの 上には シュプールを つけない
    if(!FR.air&&!FR.crash&&!FR.ramp&&!FR.jib&&!FR.sk&&FR.v>.4){ const L=FR.tl; if(!L||Math.hypot(FR.x-L[0],FR.z-L[1])>.55){ frTrackAdd(FR.x,FR.z,FR.h,frTrkK(FR.skid,rBk,rTSk),frTrkO(rP.ti)); FR.tl=[FR.x,FR.z]; } }
    frSkS+=((FR.crash?0:frSkW())-frSkS)*(1-Math.exp(-dt*6));
    frRider(dt); frCamera(dt); frHudUpd(dt); frMiniTick(dt); rpRec(dt); } // 人を 先に（目線の カメラは 人の 目に つく）
  // カメラ：目線（目の高さ 3m・45m 先）／近く（8.5m 後ろ・3.3m 上）／遠く（36m 後ろ・15m 上）。ドラッグで まわりを 見る
  // 酔いにくい 見え方：カメラの 向きは 板の 向きを そのまま 追わず、ばねで なめらかに 追う（細かい ターンでは ほぼ 下りを 向いた まま 板だけが 左右に 振れる。
  //  上手な 人も 小回りでは 顔を 下りに 向けた まま）。大きく 向きを かえた ときは 約1.4秒で 追いつく
  let frCpP=null, frCpd=1; // ハーフパイプの カメラ：パイプの 向き（上りか 下りかは、パイプの 向きの 速さが はっきり かわる まで そのまま）
  function frCamH(dt){ const k=2.8, P=FR.pipe; if(P!==frCpP){ frCpP=P; if(P) frCpd=Math.cos(FR.h-P.h)<0?-1:1; }
    if(P){ const va=FR.pv?FR.pv.va:FR.pa?FR.pa.vx*P.ax+FR.pa.vz*P.az:0; if(va>.8) frCpd=1; else if(va<-.8) frCpd=-1; }
    const tg=P?(frCpd<0?P.h+Math.PI:P.h):FR.h, m=Math.max(1,Math.ceil((dt||0)/.02)), h=(dt||0)/m; for(let i=0;i<m;i++){ const e=wrapA(tg-FR.ch); FR.chv+=(k*k*e-2*k*FR.chv)*h; FR.ch=wrapA(FR.ch+FR.chv*h); } }
  function frCamera(dt){ frCamH(dt); const m=CAMS[camIdx][0], fx=Math.sin(FR.ch), fz=Math.cos(FR.ch), k=FR.crash?frK(FR.crash):0, g=hTop(FR.x,FR.z);
    if(m==="eye"){ const hx=gear===1?-.03*bdPk(FR.skPh%1)*frSkS:xcHipX(FR.skPh)*frSkS, bob=(gear===1?.03*xcBump(FR.skPh%1,.3,.5):.035*xcBump(FR.skPh%1,.8,.4))*frSkS; frW.set(FR.x+hx*Math.cos(FR.h),Math.max(FR.y,g)+EYE-1.05*k-.22*FR.land-bob,FR.z-hx*Math.sin(FR.h)); const ga=hAny(frW.x,frW.z)+.5; if(frW.y<ga) frW.y=ga;
      frL.set(FR.x+fx*40,0,FR.z+fz*40); frL.y=Math.max(hAny(frL.x,frL.z)+EYE-40*EYE_P,frW.y-23)-6*k; 
      const body=riderM.visible; if(body){ fpCamPos(frW,dt,!baseOK); frL.y=fpLookY(frW,frL.x,frL.z)-6*k; } // v719：本物の 人の 目から（転ぶ・着地・スケーティングの 上下は 体の 動きの まま）
      if(!baseOK){ baseC.copy(frW); baseT.copy(frL); baseOK=true; } else { if(body) baseC.copy(frW); else baseC.lerp(frW,1-Math.exp(-dt*16)); baseT.lerp(frL,1-Math.exp(-dt*7)); }
      if(k>0&&FR.crash.t<.5&&dt>0){ const j=.14*k*(1-FR.crash.t/.5); baseC.x+=(Math.random()-.5)*j; baseC.y+=(Math.random()-.5)*j; baseC.z+=(Math.random()-.5)*j; } // ドスン
      headTurn(baseC,baseT); bank(baseC,baseT,dt); if(TRK.on&&TRK.spin!==3){ trkRot(trkQ); trkV.copy(controls.target).sub(camera.position).applyQuaternion(trkQ); controls.target.copy(camera.position).add(trkV); camera.up.applyQuaternion(trkQ); } if(k>0){ frD.copy(controls.target).sub(camera.position).normalize(); camera.up.applyAxisAngle(frD,FR.crash.side*k*.8); } }
    else { const nr=m==="near", A=chCur()||CH0, zf=A.z, back=(nr?8.5:17)*zf, up=(nr?3.3:6.5)*zf, ah=(nr?16:30)*zf, P=FR.pipe, sr=1/Math.sqrt(zf); let bx=FR.x, bz=FR.z; // zf：指で かえた 人までの きょり（近いほど カメラの おくれも 小さく）
      let pv=0; if(P){ pv=(FR.x-P.x)*P.cx+(FR.z-P.z)*P.cz; bx-=P.cx*pv*.4; bz-=P.cz*pv*.4; } // ハーフパイプ：少し まん中から 見る
      frP.set(FR.x,g,FR.z); frW.set(bx-fx*back,0,bz-fz*back); frW.y=Math.max(g,hCam(frW.x,frW.z))+up;
      frL.set(bx+fx*ah,0,bz+fz*ah); frL.y=Math.min(g,hCam(frL.x,frL.z))+(nr?1:-.5)*zf;
      if(P){ frL.x+=P.cx*pv*.3; frL.z+=P.cz*pv*.3; frL.y=Math.max(frL.y,FR.y-(nr?1.2:2.5)*zf); frW.y=Math.max(frW.y,FR.y+(nr?1.5:3)*zf); } // 見る 所は 人の 近くと 高さへ（壁の 上や 空中でも 見える）
      if(!baseOK){ baseC.copy(frW); baseT.copy(frL); baseOK=true; } else { baseC.lerp(frW,1-Math.exp(-dt*(nr?5.5:3.5)*sr)); baseT.lerp(frL,1-Math.exp(-dt*(nr?7:4)*sr)); }
      camera.position.copy(baseC); controls.target.copy(baseT); chOrbit(chQ.set(FR.x,Math.max(FR.y,g)+.9,FR.z),A.t); // 指で 回した 横（はなすと もどる）と 上下の 角度（その まま）
      const gc=hCam(camera.position.x,camera.position.z)+1.4; if(camera.position.y<gc) camera.position.y=gc; } }
  // 後ろから 見る 人：ターンで かたむき、上体は 下りを 向く。とぶ・おりる・転ぶ
  function frRider(dt){ const fx=Math.sin(FR.h), fz=Math.cos(FR.h), fl=frFall(FR.x,FR.z,4), k=FR.crash?frK(FR.crash):0, J=FR.jib, PA=FR.pa, pp=!J&&!PA&&!FR.air&&pipeCur.length?pipeAt(FR.x,FR.z):null; let sW, wt=0, PO=null; rSurf=null;
    if(J){ const o=J.o, r=jibTop(o,J.u), s=r[1]+r[2]; sW=s*(o.fx*fx+o.fz*fz); rSurf={gx:o.fx*s,gz:o.fz*s}; } // ジブ：レールの 坂
    else if(pp){ const o=pp.o, gw=pp.out?pp.gv:0; sW=(o.ax*fx+o.az*fz)*pp.gu+(o.cx*fx+o.cz*fz)*gw; rSurf={gx:o.ax*pp.gu+o.cx*gw,gz:o.az*pp.gu+o.cz*gw}; if(!pp.out){ wt=Math.atan(pp.gv); PO=o; } } // パイプ：底の 坂で 立ち、壁の かたむきは あとで 回す
    else if(PA){ sW=0; rSurf={gx:0,gz:0}; wt=PA.w0*(1-Math.sin(Math.PI*Math.min(1,PA.t/PA.T))); PO=PA.o; } // パイプから とんだ：とび出しと 着地は 壁の 向き、いちばん 上で まっすぐ
    else sW=frSlope(FR.x,FR.z,fx,fz);
    const pyT=sW+(!FR.air&&FR.ramp?FR.ramp.k*Math.cos(FR.h-FR.ramp.r.h):0); // 台の 上は 台の 坂に そって
    frPy=FR.air&&frPy!=null&&dt>0?frPy+(pyT-frPy)*(1-Math.exp(-dt*4.5)):pyT; frF.set(fx,frPy,fz); // 空中は とび出した 向きから 下の 雪の 坂へ なめらかに（とぶ・おりる 瞬間に 板が カクッと 回らない）
    frD.set(fl[2]>.04?fl[0]:fx,0,fl[2]>.04?fl[1]:fz); skFwd.set(fx,0,fz); // 目線の 板は すべる 向き、上体は 下りへ
    if(FR.air) rC+=(.75-rC)*(1-Math.exp(-dt*8)); if(J) rC+=(.62-rC)*(1-Math.exp(-dt*8)); if(FR.land>0) rC=Math.max(rC,.45+.55*FR.land); if(k>0) rC=Math.max(rC,.9*k);
    riderPose([FR.x/M+W2,FR.z/M+H2],frF,FR.crash?0:dt,frD);
    if(riderM.visible){ riderM.position.y=FR.y-.03*k; if(wt&&PO) riderM.quaternion.premultiply(frQ.setFromAxisAngle(frA.set(PO.ax,0,PO.az),wt)); if(k>0) riderM.quaternion.multiply(frQ.setFromAxisAngle(ZAX,FR.crash.side*k*.18)); } // 転ぶ：雪に すわりこみ（形は すべる 形と まぜる）、起きあがる
    if(TRK.on&&riderM.visible&&TRK.spin===3) riderM.quaternion.multiply(trkRot(trkQ)); // スイッチ：板ごと 人の たて軸で 回る
    else if(TRK.on&&riderM.visible){ trkRot(trkQ); trkV.set(0,.7,0).applyQuaternion(riderM.quaternion); riderM.position.add(trkV); riderM.quaternion.premultiply(trkQ); trkV.applyQuaternion(trkQ); riderM.position.sub(trkV); } // トリック：体の まん中で まわる
    if(!FR.crash) gearLift(dt,!!(J||PA||FR.pipe||FR.ramp||(!FR.air&&FR.y-hAt(FR.x,FR.z)>.05))); else gLift=0; // 板・スキーを 雪の 上に
    // ブレーキの 雪けむり（板の 前から）
    if(FR.sy<-.3&&FR.v>2.5&&!FR.air&&!FR.crash&&!J){ const n=Math.min(6,Math.floor(-FR.sy*FR.v*dt*7+Math.random()));
      if(n>0){ const eye=CAMS[camIdx][0]==="eye"; frE.set(FR.x+fx*.6,FR.y+.05,FR.z+fz*.6);
        sprayEmit(n,frE,fx*FR.v*.55,.8,fz*FR.v*.55,eye?.25:.4,eye?.05:.12); } } }
  // ===== フリーランの 小さな 地図（右上）：雪と 林（明るさで 山の 形）・コース（細い 線。色は つけない）・リフト・ふもとの 建物・自分（赤い 矢印）=====
  //  向きは ふつうの 地図と 同じ（ふもと＝下、山頂＝上）。押すと 近く（約780m）／全体
  const frMini=$("#frMini"), miniCv=frMini.querySelector("canvas"), miniX=miniCv.getContext("2d"), MPHI=Math.PI/2-AZ, MC=Math.cos(MPHI), MS=Math.sin(MPHI);
  let miniBgC=null, miniBgT=0, miniBgV=-1, miniAll=null, miniWide=false, miniT=0;
  function miniBg(){ const c=document.createElement("canvas"); c.width=FW; c.height=FH; const x=c.getContext("2d"), im=x.createImageData(FW,FH), D=im.data, E=new Float32Array(FW*FH);
    for(let j=0;j<FH;j++) for(let i=0;i<FW;i++) E[j*FW+i]=elev(i+.5,j+.5); // 高さは 1マス 1回だけ 読む
    const ll=Math.hypot(MC+MS,MS-MC)||1, Lx=-(MC+MS)/ll*.7071, Ly=(MS-MC)/ll*.7071, Lu=.7071; // 光は 小さな 地図の 左上から 45°
    for(let j=0;j<FH;j++) for(let i=0;i<FW;i++){ const k=j*FW+i, i0=i>0?k-1:k, i1=i<FW-1?k+1:k, j0=j>0?k-FW:k, j1=j<FH-1?k+FW:k, gx=(E[i1]-E[i0])/((i1-i0)*M)*1.6, gy=(E[j1]-E[j0])/((j1-j0)/FW*M)*1.6, nl=Math.hypot(gx,1,gy);
      const sh=Math.max(0,(-gx*Lx+Lu-gy*Ly)/nl), f=FOR?FOR[k]/255:0, t=Math.max(0,Math.min(1,(f-.35)/.35)), m=.72+.36*sh;
      D[k*4]=Math.min(255,(244-184*t)*m); D[k*4+1]=Math.min(255,(247-159*t)*m); D[k*4+2]=Math.min(255,(250-174*t)*m); D[k*4+3]=255; }
    x.putImageData(im,0,0);
    x.fillStyle="#7d6f66"; bldCur.forEach(([bx,by,L,Wd,a])=>{ x.save(); x.translate(bx,by); x.rotate(a); x.fillRect(-L/M/2,-Wd/M/2,L/M,Wd/M); x.restore(); });
    return c; }
  function miniBgExt(){ const w=BXo.w, h=BXo.h, E=EG.H, c=document.createElement("canvas"); c.width=w; c.height=h; const x=c.getContext("2d"), im=x.createImageData(w,h), D=im.data, FWx=BXo.w*2-2, FHx=BXo.h*2-2, s=2*M;
    const ll=Math.hypot(MC+MS,MS-MC)||1, Lx=-(MC+MS)/ll*.7071, Ly=(MS-MC)/ll*.7071, Lu=.7071;
    for(let j=0;j<h;j++) for(let i=0;i<w;i++){ const k=j*w+i, i0=i>0?k-1:k, i1=i<w-1?k+1:k, j0=j>0?k-w:k, j1=j<h-1?k+w:k, gx=(E[i1]-E[i0])/((i1-i0)*s)*1.6, gy=(E[j1]-E[j0])/((j1-j0)/w*s)*1.6, nl=Math.hypot(gx,1,gy);
      const sh=Math.max(0,(-gx*Lx+Lu-gy*Ly)/nl), f=XF?XF[Math.min(FHx-1,j*2)*FWx+Math.min(FWx-1,i*2)]/255:0, t=Math.max(0,Math.min(1,(f-.35)/.35)), m=.72+.36*sh;
      D[k*4]=Math.min(255,(244-184*t)*m); D[k*4+1]=Math.min(255,(247-159*t)*m); D[k*4+2]=Math.min(255,(250-174*t)*m); D[k*4+3]=255; }
    x.putImageData(im,0,0); return c; }
  function miniBounds(){ let u1=1e9,u2=-1e9,v1=1e9,v2=-1e9; const add=(x,y)=>{ const u=MC*x-MS*y, v=MS*x+MC*y; u1=Math.min(u1,u); u2=Math.max(u2,u); v1=Math.min(v1,v); v2=Math.max(v2,v); };
    for(const id in courseObj) (courseObj[id].sp||[]).forEach(p=>add(p[0],p[1])); lifts.forEach(o=>{ add(o.a[0],o.a[1]); add(o.b[0],o.b[1]); });
    return {u:(u1+u2)/2,v:(v1+v2)/2,s:Math.max(u2-u1,v2-v1)*1.1}; }
  function miniDraw(){ const dpr=Math.min(2,window.devicePixelRatio||1), W=Math.max(1,Math.round(frMini.clientWidth*dpr)); if(miniCv.width!==W) miniCv.width=miniCv.height=W;
    if(miniBgV!==bldVer){ miniBgV=bldVer; miniBgC=null; clearTimeout(miniBgT); miniBgT=0; } // 建物が 変わったら 絵を 作りなおす
    if((!miniBgC||(EXTon&&!miniBgX))&&!miniBgT) miniBgT=setTimeout(()=>{ if(!miniBgC) miniBgC=miniBg(); if(EXTon&&!miniBgX) miniBgX=miniBgExt(); miniBgT=0; miniT=0; },80); // 地形の 絵は 少し あとで 1回だけ 作る（それまでは 線と 矢印だけ）
    const x=miniX, px=FR.x/M+W2, py=FR.z/M+H2; let cu, cv, span;
    if(miniWide){ if(!miniAll) miniAll=miniBounds(); const A=miniAll, hs=A.s/2, u=MC*px-MS*py, v=MS*px+MC*py, u1=Math.min(A.u-hs,u-40), u2=Math.max(A.u+hs,u+40), v1=Math.min(A.v-hs,v-40), v2=Math.max(A.v+hs,v+40); cu=(u1+u2)/2; cv=(v1+v2)/2; span=Math.max(u2-u1,v2-v1); } // 全体（まわりの スキー場に いる ときは そこまで）
    else { cu=MC*px-MS*py; cv=MS*px+MC*py; span=780/M; }
    const k=W/span, e=W/2-k*cu, f=W/2-k*cv;
    x.setTransform(1,0,0,1,0,0); x.fillStyle="#4d6558"; x.fillRect(0,0,W,W); // 地図の 外は 林の 色
    x.setTransform(k*MC,k*MS,-k*MS,k*MC,e,f); x.imageSmoothingEnabled=true; if(miniBgX) x.drawImage(miniBgX,BXo.x-1,BXo.y-1,BXo.w*2,BXo.h*2); if(miniBgC) x.drawImage(miniBgC,0,0); x.lineCap=x.lineJoin="round";
    x.strokeStyle="rgba(62,104,150,.6)"; x.lineWidth=1.3*dpr/k; // コース
    for(const id in courseObj){ const sp=courseObj[id].sp; if(!sp||sp.length<2) continue; x.beginPath(); x.moveTo(sp[0][0],sp[0][1]); for(let i=2;i<sp.length;i+=2) x.lineTo(sp[i][0],sp[i][1]); x.lineTo(sp[sp.length-1][0],sp[sp.length-1][1]); x.stroke(); }
    x.strokeStyle=x.fillStyle="#262c33"; x.lineWidth=1.7*dpr/k; // リフトと 駅
    for(const o of lifts){ x.beginPath(); x.moveTo(o.a[0],o.a[1]); x.lineTo(o.b[0],o.b[1]); x.stroke(); for(const p of [o.a,o.b]){ x.beginPath(); x.arc(p[0],p[1],2.4*dpr/k,0,6.2832); x.fill(); } }
    x.strokeStyle="#e8742c"; x.lineWidth=2.2*dpr/k; x.beginPath(); x.moveTo(SK.a[0],SK.a[1]); x.lineTo(SK.b[0],SK.b[1]); x.stroke(); // サンキッド
    if(pipeCur.length){ x.fillStyle="rgba(47,107,255,.38)"; for(const o of pipeCur){ const w=pipeLip(o,1), Q=(u,v)=>[(o.x+o.ax*u+o.cx*v)/M+W2,(o.z+o.az*u+o.cz*v)/M+H2], q=[Q(0,-w),Q(o.L,-w),Q(o.L,w),Q(0,w)]; x.beginPath(); q.forEach((p,i)=>i?x.lineTo(p[0],p[1]):x.moveTo(p[0],p[1])); x.closePath(); x.fill(); } } // ハーフパイプ
    if(jibCur.length){ x.strokeStyle="#f08c1a"; x.lineWidth=2.2*dpr/k; for(const o of jibCur){ x.beginPath(); x.moveTo(o.x/M+W2,o.z/M+H2); x.lineTo((o.sx+o.fx*o.q.Lj)/M+W2,(o.sz+o.fz*o.q.Lj)/M+H2); x.stroke(); } } // ジブ
    x.fillStyle="#f08c1a"; for(const r of jmpCur){ const jx=r.x/M+W2, jy=r.z/M+H2, fx2=Math.sin(r.h), fy2=Math.cos(r.h), q=3.2*dpr/k; x.beginPath(); x.moveTo(jx+fx2*q*1.3,jy+fy2*q*1.3); x.lineTo(jx-fx2*q+fy2*q*.8,jy-fy2*q-fx2*q*.8); x.lineTo(jx-fx2*q-fy2*q*.8,jy-fy2*q+fx2*q*.8); x.closePath(); x.fill(); } // ジャンプ台
    x.setTransform(1,0,0,1,0,0);
    // 北（左上の 小さな 矢印）
    const nr=6*dpr, nx=9*dpr+nr*.2, ny=10*dpr+nr; x.save(); x.translate(nx,ny); x.rotate(MPHI); x.fillStyle="rgba(20,28,40,.75)"; x.beginPath(); x.moveTo(0,-nr); x.lineTo(nr*.55,nr*.55); x.lineTo(0,nr*.2); x.lineTo(-nr*.55,nr*.55); x.closePath(); x.fill(); x.restore();
    x.fillStyle="rgba(20,28,40,.8)"; x.font=`800 ${Math.round(8*dpr)}px sans-serif`; x.textAlign="center"; x.textBaseline="middle"; x.fillText("N",nx+11*dpr,ny);
    // 自分：赤い 矢印（すべる 向き）
    const sx=e+k*(MC*px-MS*py), sy=f+k*(MS*px+MC*py), hx=Math.sin(FR.h), hz=Math.cos(FR.h), r=7*dpr;
    x.save(); x.translate(Math.max(r,Math.min(W-r,sx)),Math.max(r,Math.min(W-r,sy))); x.rotate(Math.atan2(MC*hx-MS*hz,-(MS*hx+MC*hz)));
    x.beginPath(); x.moveTo(0,-r*1.15); x.lineTo(r*.78,r*.8); x.lineTo(0,r*.38); x.lineTo(-r*.78,r*.8); x.closePath(); x.fillStyle="#e5484d"; x.strokeStyle="#fff"; x.lineWidth=1.6*dpr; x.fill(); x.stroke(); x.restore(); }
  function frMiniTick(dt){ miniT-=dt; if(miniT>0||frMini.hidden) return; miniT=1/15; miniDraw(); }
  frMini.onclick=()=>{ miniWide=!miniWide; miniT=0; frMini.setAttribute("aria-pressed",String(miniWide)); frMini.blur(); toast(miniWide?"小さな 地図：全体":"小さな 地図：近く"); };
  // 速さと、いる所（コースの 名前・リフトの 乗り場・林）
  let frHudT=0, frWhereS="", frPlT=0, frPlS="";
  function frPlace(){ const now=performance.now(); if(now-frPlT<350) return frPlS; frPlT=now;
    if(FR.hold) return frPlS=frCoarse?(frCtl==="tilt"?"スマホを 傾けると スタート":"右下の 円を 動かすと スタート"):"矢印キーか 右下の 円で スタート";
    if(FR.sk) return frPlS=FR.sk.ph?"⬆️ サンキッドを 降ります":`⬆️ サンキッドで 上へ（あと ${Math.max(0,Math.round(SKG.L-FR.sk.u))}m）`;
    if(FR.jib) return frPlS="🛹 "+PK_NAME[FR.jib.o.t]; if(FR.ramp&&FR.ramp.r.jib) return frPlS="🛹 "+PK_NAME[FR.ramp.r.jib.t]; if(FR.pipe||FR.pa) return frPlS="⛷ ハーフパイプ";
    let bo=null, bd=45; for(const o of lifts){ const s=o.frS||(o.frS=frStOf(o)), d=Math.hypot(FR.x-s[0],FR.z-s[1]); if(d<bd){ bd=d; bo=o; } }
    { const p=skW(-.6,0), d=Math.hypot(FR.x-p[0],FR.z-p[1]); if(d<30&&d<bd-8.5) return frPlS=`⬆️ サンキッドの 乗り場まで ${Math.max(0,Math.round(d-1))}m`; }
    if(bo) return frPlS=`🚡 ${bo.Lf.name}の 乗り場まで ${Math.max(0,Math.round(bd-8.5))}m`;
    const px=FR.x/M+W2, py=FR.z/M+H2; let best=null, b2=(30/M)**2;
    for(const id in courseObj){ const sp=courseObj[id].sp; if(!sp) continue;
      for(let k=0;k<sp.length-1;k++){ const ax=sp[k][0], ay=sp[k][1], dx=sp[k+1][0]-ax, dy=sp[k+1][1]-ay, l2=dx*dx+dy*dy||1e-9, t=Math.max(0,Math.min(1,((px-ax)*dx+(py-ay)*dy)/l2)), ex=px-ax-t*dx, ey=py-ay-t*dy, e=ex*ex+ey*ey; if(e<b2){ b2=e; best=id; } } }
    if(best){ const f=findItem(best); if(f) return frPlS="⛷ "+f.item.name; }
    if(EXTon&&(px<0||py<0||px>G.w||py>G.h)){ const a=xArea(px,py); return frPlS=xForestAt(px,py)>.5?"🌲 林の中（木に 注意）":a?"🏔 "+a+"の あたり":"🏔 山の中"; }
    return frPlS=forestAt(px,py)>.5?"🌲 林の中（木に 注意）":"コースの外"; }
  const XAREA=[["ハチ北",300,-230,340],["ハチ高原",-110,260,250],["氷ノ山国際",-120,900,330],["氷ノ山",-494,1292,220]]; // 名前・地図の 座標・はんい
  function xArea(x,y){ let b=null, bd=1; for(const a of XAREA){ const d=Math.hypot(x-a[1],y-a[2])/a[3]; if(d<bd){ bd=d; b=a[0]; } } return b; }
  function frHudUpd(dt){ frHudT-=dt; if(frHudT>0) return; frHudT=.15;
    const kmh=String(Math.round((FR.air&&FR.avh!=null&&!RPL.on?Math.hypot(FR.avh,FR.vt!=null?FR.vt:FR.vy*KA):FR.v)*3.6)); if(frVel.textContent!==kmh) frVel.textContent=kmh; // 空中は 落ちる 速さも 入れる
    const s=FR.crash?"😵 転んだ！ 起き上がり中…":frPlace(); if(s!==frWhereS){ frWhereS=s; frWhere.textContent=s; frWhere.hidden=!s; } }
  // ===== リフト：乗り場に 入ったら 乗る（いすの 目線）。上に 着いたら 降り場から すべる =====
  function frBoard(o){ rpCut(); FR.lift=o; FR.v=0; FR.w=0; FR.air=false; FR.hist.length=0; frStickUp(); frStick.hidden=true; frMini.hidden=true; frCtlBox.hidden=true; frTrackBreak(); riderM.visible=false;
    if(reduce){ frLiftDone(o); return; }
    startRide(o.Lf.id); if(!anim||!anim.fp){ anim=null; stopRide(); frLiftDone(o); return; }
    frSkip.hidden=false; frVel.textContent="0"; frWhereS="🚡 "+o.Lf.name+"で 上へ"; frWhere.textContent=frWhereS; frWhere.hidden=false; toast("🚡 "+o.Lf.name+"に 乗ります"); }
  function frLiftDone(o){ rpCut(); const st=frTopOf(o); Object.assign(FR,{x:st.x,z:st.z,h:st.h,ch:st.h,chv:0,v:0,w:0,vy:0,air:false,ramp:null,jib:null,pa:null,pv:null,pipe:null,crash:null,lift:null,sk:null,armed:false,land:0,hold:true}); FR.y=hTop(FR.x,FR.z); FR.hist.length=0;
    baseOK=false; lookYaw=lookPitch=0; lookHome=false; rHd=null; rRate=0; rGOK=false; rLn=rLnV=rPh=rPhV=rAn=rFA=rAT=rPs=rFw=0; rVp=-1; skHd=null; skTurn=0; camera.near=1; camera.updateProjectionMatrix(); lab.classList.add("hide");
    frSkip.hidden=true; frStick.hidden=false; frMini.hidden=false; frCtlBox.hidden=!frTiltOK; TL.p0=null; TL.sx=TL.sy=0; miniT=0; frTrackBreak(); frPlT=0; toast("降り場から スタート！"); needDraw=true; }
  // ===== サンキッド：下の 乗り場に 上り向きで 入ると 乗る（ベルトで 上へ。⏩ で とばせる）。上で 降りて 右へ よけ、下りの 向きで 止まる =====
  const SKX={u:1.5,v:2.7,h:-2.36}; // 降りて 止まる 所（ベルトの 上の はしから 先へ u・右へ v）と 向き（上り向きから 右へ 135°）
  const skExit=e=>{ const L=SKG.L, a=1-e, b1=3*a*a*e, b2=3*a*e*e, b3=e*e*e; return [a*a*a*(L+.8)+b1*(L+1.7)+b2*(L+2.3)+b3*(L+SKX.u),b2*1.3+b3*SKX.v]; };
  function frSkOn(u,v){ FR.sk={u:Math.max(-1.3,u),v,ph:0,t:0,h0:0}; FR.v=SK.V; FR.w=0; FR.vy=0; FR.ramp=null; FR.hist.length=0; TRK.on=0; frTrackBreak(); frStickUp(); frStick.hidden=true; frSkip.hidden=false; frPlT=0;
    toast("⬆️ サンキッドに 乗りました（上まで 運んで くれます）"); if(reduce) frSkDone(true); }
  function frSkStep(dt){ const S=FR.sk, L=SKG.L; FR.sx=FR.sy=0; FR.w=0;
    if(!S.ph){ S.u+=SK.V*dt; S.v*=Math.exp(-dt*4); FR.h=wrapA(FR.h+wrapA(SKG.h-FR.h)*(1-Math.exp(-dt*6))); const p=skW(S.u,S.v); FR.x=p[0]; FR.z=p[1]; FR.y=skY(S.u); FR.v=SK.V; // ベルトの 上：まん中へ・上り向きへ
      if(S.u>=L+.8){ S.ph=1; S.t=0; S.h0=FR.h; } return; }
    S.t+=dt; const e=Math.min(1,S.t/2.2), q=skExit(e), p=skW(q[0],q[1]); FR.x=p[0]; FR.z=p[1]; FR.y=hTop(p[0],p[1]); FR.h=wrapA(S.h0+wrapA(SKG.h+SKX.h-S.h0)*sst(0,1,e)); FR.v=SK.V*(1-.7*e); // 降りる：少し 進んで 右へ よけ、下りへ 向く
    if(e>=1) frSkDone(false); }
  function frSkDone(skip){ const p=skW(SKG.L+SKX.u,SKX.v); Object.assign(FR,{x:p[0],z:p[1],h:wrapA(SKG.h+SKX.h),v:0,w:0,vy:0,air:false,sk:null,hold:true,ramp:null,land:0}); FR.y=hTop(FR.x,FR.z); FR.hist.length=0; frTrackBreak();
    if(skip){ FR.ch=FR.h; FR.chv=0; baseOK=false; } frSkip.hidden=true; frStick.hidden=false; frPlT=0; toast("⬆️ 上に 着きました！ ここから すべれます"); needDraw=true; }
  frSkip.onclick=()=>{ if(FR.sk){ frSkDone(true); return; } const o=FR.lift; if(!o) return; anim=null; stopRide(); o.set(PAGE.selected===o.Lf.id); frLiftDone(o); };
  // ===== すべる 音（フリーランの 間だけ。WebAudio で その場で 作る：録音の ファイルは 使わない）=====
  //  雪の 上を すべる「シャー」（速いほど 大きく 高く）・板の 下の ひくい「ゴー」・エッジの「ザー」（カービング。横の 力で 大きく、ターンの 外がわから 聞こえる）・
  //  ブレーキ／横すべり／ボーゲンの「ザザッ」・スケーティングの けり「シュッ」・耳の 風（速いほど。空中でも）・とび出し「シュッ」・着地「ドスッ」・転ぶ「ドサッ」・
  //  トリックの「ヒュン」・リフトの いすが 支柱を 通る「カタカタ」。スノボは ひくめで 大きめ。見る 位置が 遠いほど 雪の 音は 小さく、風は もっと 小さく
  const SND=(()=>{ const AC=window.AudioContext||window.webkitAudioContext;
    let ctx=null, out=null, ly=null, WB=null, GB=null, on=store.get("frSound",true)!==false, onC=store.get("crSound",false)===true, live=false, wd=0, sd=0, rsT=0, gust=0, rough=0, pv={air:false,crash:false,v:0,trk:false,tw:99,stop:false};
    const rs=()=>{ try{ const p=ctx.resume&&ctx.resume(); if(p&&p.catch) p.catch(()=>{}); }catch(e){} }, sp=()=>{ try{ const p=ctx.suspend&&ctx.suspend(); if(p&&p.catch) p.catch(()=>{}); }catch(e){} };
    const bq=(type,f,Q)=>{ const x=ctx.createBiquadFilter(); x.type=type; x.frequency.value=f; if(Q!=null) x.Q.value=Q; return x; };
    const gn=v=>{ const g=ctx.createGain(); g.gain.value=v||0; return g; };
    const chain=(...n)=>{ for(let i=0;i<n.length-1;i++) n[i].connect(n[i+1]); return n[n.length-1]; };
    const loopSrc=b=>{ const s=ctx.createBufferSource(); s.buffer=b; s.loop=true; s.start(0,Math.random()*2); return s; };
    function make(){ if(ctx) return true; if(!AC) return false; try{ ctx=new AC(); }catch(e){ ctx=null; return false; }
      const sr=ctx.sampleRate, N=Math.floor(sr*2.6);
      WB=ctx.createBuffer(1,N,sr); const w=WB.getChannelData(0); for(let i=0;i<N;i++) w[i]=Math.random()*2-1; // 白い ノイズ（シャー・風）
      GB=ctx.createBuffer(1,N,sr); const g=GB.getChannelData(0); // 雪の つぶ：小さな「ザッ」（1〜4ms で 消える）を たくさん かさねる → ザクザク
      for(let k=0,n=Math.floor(2.6*3000);k<n;k++){ const t0=Math.floor(Math.random()*N), len=Math.max(8,Math.floor(sr*(.0015+Math.random()*.0035))), a=.3+Math.pow(Math.random(),1.5)*.7;
        for(let j=0;j<len;j++) g[(t0+j)%N]+=(Math.random()*2-1)*a*Math.exp(-4.5*j/len); }
      let e=0; for(let i=0;i<N;i++) e+=g[i]*g[i]; const gk=.3/Math.sqrt(e/N||1); for(let i=0;i<N;i++) g[i]*=gk; // 大きさ（rms）を 0.3 に
      out=gn(0); const comp=ctx.createDynamicsCompressor(); comp.threshold.value=-10; comp.knee.value=10; comp.ratio.value=4; comp.attack.value=.003; comp.release.value=.25; chain(out,comp,ctx.destination);
      ly={comp};
      ly.glF=bq("lowpass",2400); ly.glG=gn(); chain(loopSrc(WB),bq("highpass",650),ly.glF,ly.glG,out); // シャー
      ly.ruF=bq("lowpass",170); ly.ruG=gn(); chain(loopSrc(WB),ly.ruF,ly.ruG,out); // ゴー
      ly.caS=loopSrc(GB); ly.caF=bq("bandpass",2400,.8); ly.caG=gn(); chain(ly.caS,ly.caF,ly.caG); ly.caP=ctx.createStereoPanner?ctx.createStereoPanner():null; if(ly.caP) chain(ly.caG,ly.caP,out); else ly.caG.connect(out); // ザー（エッジ）
      ly.skS=loopSrc(GB); ly.skF=bq("bandpass",1200,.65); ly.skG=gn(); chain(ly.skS,bq("highpass",250),ly.skF,ly.skG,out); // ザザッ（ブレーキ・横すべり）
      ly.puF=bq("bandpass",1700,.9); ly.puG=gn(); chain(loopSrc(GB),ly.puF,ly.puG,out); // シュッ（けり）
      ly.wiF=bq("bandpass",520,.5); ly.wiG=gn(); chain(loopSrc(WB),bq("lowpass",1800),ly.wiF,ly.wiG,out); // 風
      return true; }
    // 1回だけの 音：ノイズを フィルターに 通して、すっと 立ち上がって 消える
    function shot(buf,type,f0,f1,Q,k,att,dur,at){ const t=ctx.currentTime+(at||0), s=ctx.createBufferSource(), F=bq(type,f0,Q), g=gn(0); s.buffer=buf;
      F.frequency.setValueAtTime(f0,t); if(f1&&f1!==f0) F.frequency.exponentialRampToValueAtTime(f1,t+dur);
      g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(k,t+att); g.gain.setTargetAtTime(0,t+att,Math.max(.01,(dur-att)/3.5));
      chain(s,F,g,out); s.start(t,Math.random()*1.4); s.stop(t+dur+.15); }
    function thump(k,at){ const t=ctx.currentTime+(at||0), o=ctx.createOscillator(), g=gn(0); o.type="sine"; o.frequency.setValueAtTime(110,t); o.frequency.exponentialRampToValueAtTime(45,t+.16);
      g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(.8*k,t+.006); g.gain.setTargetAtTime(0,t+.006,.06); chain(o,g,out); o.start(t); o.stop(t+.45);
      shot(WB,"lowpass",420,160,1,.55*k,.004,.24,at); } // ドスッ（ひくい 音 ＋ にぶい ノイズ）
    function hush(){ clearTimeout(wd); if(!ctx||!live) return; live=false; const t=ctx.currentTime; out.gain.cancelScheduledValues(t); out.gain.setTargetAtTime(0,t,.05);
      clearTimeout(sd); sd=setTimeout(()=>{ if(!live&&ctx.state==="running"&&!RPV.on) sp(); },600); } // 動画を 作る 間は 止めない（止めると 動画の 音が とぎれる）
    // コースを すべる 間の 音の もと（フリーランの FR と 同じ 形）：速さ・曲がる 速さ（skTurn）。ゴールで 止まる ときは ブレーキ（板を 横に して ザザーッ）
    const CR={lift:null,crash:false,air:false,v:0,w:0,sy:0,skid:0,skPh:0,land:0}, crOn=()=>!FR.on&&follow&&!!anim&&anim.kind==="ski"&&!rideChair, isOn=()=>FR.on?on:onC; let crH=null, crW=0;
    function crSrc(dt){ const S=anim.stop, hd=Math.atan2(skFwd.x,skFwd.z); // 曲がる 速さは すべる 向き（skFwd）の かわりかたから（どの 視点でも）
      if(crH!=null&&dt>0){ const dh=Math.atan2(Math.sin(hd-crH),Math.cos(hd-crH)); crW+=(Math.max(-1.6,Math.min(1.6,dh/dt))-crW)*(1-Math.exp(-dt*5)); } crH=hd;
      if(S){ const k=Math.min(1,S.t/(S.T||.5)); CR.v=S.v*(1-k); CR.w=0; CR.sy=k<1?-1:0; } else { CR.v=anim.v||0; CR.w=crW; CR.sy=0; } return CR; }
    function wake(){ if(!isOn()||!make()) return; if(ctx.state!=="running") rs(); } // 指・キーで 押した 中で よぶ（iPhone は そこで しか 鳴らせない）
    function tick(dt){ if(!ctx) return; clearTimeout(wd);
      const fr=FR.on, crs=!fr&&crOn(); if(!crs){ crH=null; crW=0; }
      if(!(fr?on:crs&&onC)||document.hidden||frPkOn||rpMuted()){ hush(); return; }
      const F=fr?FR:crSrc(dt); // フリーラン／コース
      wd=setTimeout(hush,2500); // 念のため：描くのが 止まったら 音も 止める（タブ・画面を はなれた ときは すぐ 止める。重い 端末の 一時的な もたつきでは 止めない）
      const t=ctx.currentTime;
      if(ctx.state!=="running"){ const n=performance.now(); if(n-rsT>1000){ rsT=n; rs(); } }
      if(!live){ live=true; clearTimeout(sd); out.gain.cancelScheduledValues(t); out.gain.setTargetAtTime(.4,t,.08); } // 全体の 大きさ（はじめの 0.8 では 大きすぎたので 半分に）
      const lift=!!F.lift, cr=!!F.crash, air=!lift&&F.air, rail=fr&&!!FR.jib, v=lift||cr||(fr&&FR.sk)?0:F.v, gnd=!lift&&!air&&!cr&&!rail, brd=gear===1, cm=CAMS[camIdx][0], kS=cm==="eye"?1:cm==="near"?.85:.7, kW=cm==="eye"?1:cm==="near"?.6:.4;
      gust+=((Math.random()*2-1)-gust)*Math.min(1,dt*1.2); rough+=((Math.random()*2-1)-rough)*Math.min(1,dt*6); // 風の 強弱・雪の でこぼこ
      const s=Math.min(1,v/22), aL=Math.abs(F.w)*v, turn=Math.min(1,Math.abs(F.w)/1.6);
      const glide=gnd?Math.pow(Math.min(1,v/9),.8):0, carve=gnd?sst(2.5,9,v)*Math.min(1,aL/10):0;
      const brake=gnd?Math.max(0,-F.sy)*sst(.5,4,v):0, plow=gnd&&!brd&&ARMS[armIdx].bogen?.4*sst(.4,3,v):0, skid=gnd?Math.max(brake,plow,.6*turn*(1-(!brd&&!ARMS[armIdx].bogen?sst(3,7,v):sst(5,11,v)))*sst(.8,3,v),Math.min(1,1.4*(F.skid||0))*sst(3,8,v)):0;
      const q=F.skPh%1, pu=brd?xcBump(q,.24,.44)/.22:(.55*xcBump(q,.92,.3)+.45*xcBump(q,.18,.3))/.15, push=gnd&&fr?frSkS*Math.min(1,pu):0;
      const wind=lift?.35:sst(3,24,v);
      const T=(p,x,tc)=>p.setTargetAtTime(x,t,tc||.06);
      T(ly.glG.gain,kS*(.16+.12*s)*glide*(1+.18*rough)*(brd?1.15:1)); T(ly.glF.frequency,(brd?1300:1800)+v*(brd?150:200));
      T(ly.ruG.gain,kS*.5*glide*(.25+.75*s)*(brd?1.4:1)); T(ly.ruF.frequency,120+v*5);
      T(ly.caG.gain,kS*1.3*carve*(brd?1.2:1),.04); T(ly.caF.frequency,(brd?1500:2200)+v*50+aL*15); T(ly.caS.playbackRate,.75+.025*v,.1); if(ly.caP) T(ly.caP.pan,Math.max(-.45,Math.min(.45,F.w*.3)),.1);
      if(rail){ T(ly.skG.gain,kS*.5*sst(.4,4,v),.03); T(ly.skF.frequency,2900+70*v); T(ly.skS.playbackRate,1.4,.1); } // レールを すべる「キーン」
      else { T(ly.skG.gain,kS*1.3*skid*(brd?1.15:1),.03); T(ly.skF.frequency,(brd?800:1100)+v*30); T(ly.skS.playbackRate,.8+.02*v,.1); }
      T(ly.puG.gain,kS*1.0*push,.02);
      const fst=sst(16.7,24,v); T(ly.wiG.gain,kW*.55*wind*wind*(1+.35*gust)*(1+.5*fst),.12); T(ly.wiF.frequency,360+v*26+gust*60+260*fst); // 時速60kmを こえると 風の 音を 少し 強く
      if(crs){ const st=!!anim.stop; if(st&&!pv.stop) shot(GB,"bandpass",1300,650,.7,.4,.01,.6); pv.stop=st; } // コース：ゴールで 板を 横に した ときの「ザッ」
      if(!lift){ // 出来事
        if(pv.air&&!air&&!cr){ thump(.3+.7*F.land); shot(WB,"bandpass",520,260,1.2,.25+.45*FR.land,.004,.2); shot(GB,"bandpass",1200,700,.7,.08+.25*FR.land,.004,.32); } // 着地
        if(!pv.air&&air) shot(WB,"bandpass",800,2400,1.1,.14+.32*Math.min(1,FR.v/14),.04,.28); // とび出し
        if(!pv.crash&&cr){ const k=Math.min(1,.45+pv.v/14); thump(k); shot(WB,"bandpass",480,220,1.2,.5*k,.004,.25); shot(GB,"bandpass",950,450,.6,.35*k,.01,.9); } // 転ぶ
        if(TRK.on&&!pv.trk) shot(WB,"bandpass",380,1600,2.2,.5,TRK.T*.5,TRK.T); // トリック
        if(rail&&!pv.rail){ shot(GB,"bandpass",3400,2600,3,.32,.002,.12); thump(.22); } } // レールに 乗る「カツン」
      else if(FR.lift.tw){ let d=99; for(const p of FR.lift.tw) d=Math.min(d,Math.hypot(camera.position.x-p[0],camera.position.z-p[1])); // リフト：いすの つかむ 所が 支柱の 滑車（4つ）を 通るたびに「コトン」
        const al=Math.sqrt(Math.max(0,d*d-4.45)); if(d<4) for(const w of [1.25,.42]) if((pv.tw-w)*(al-w)<0){ shot(GB,"bandpass",1500,1500,2.5,.1,.002,.06); shot(WB,"bandpass",420,420,1.5,.12,.003,.08); thump(.1); } // 目は 支柱から 約2.1m 横
        pv.tw=al; }
      pv.air=air; pv.crash=cr; pv.v=F.v; pv.trk=fr&&!!TRK.on; pv.rail=rail; }
    return { dbg:()=>ctx&&{ctx,comp:ly.comp}, cap(){ if(!ctx||!ly) return null; try{ if(!ly.md){ ly.md=ctx.createMediaStreamDestination(); ly.comp.connect(ly.md); } return ly.md.stream; }catch(e){ return null; } }, on:isOn, set(v){ if(FR.on){ on=!!v; store.set("frSound",on); } else { onC=!!v; store.set("crSound",onC); } if(v) wake(); else hush(); }, wake, tick, stop(){ hush(); pv={air:false,crash:false,v:0,trk:false,tw:99,stop:false}; },
      meter(){ if(!ctx) return null; if(!ly.an){ ly.an=ctx.createAnalyser(); ly.an.fftSize=4096; ly.comp.connect(ly.an); } const a=new Float32Array(4096); ly.an.getFloatTimeDomainData(a); let q=0,p=0; for(const x of a){ q+=x*x; p=Math.max(p,Math.abs(x)); } const r2=x=>+x.toFixed(3); return {rms:Math.sqrt(q/a.length),peak:p,state:ctx.state,live,g:{gl:r2(ly.glG.gain.value),ru:r2(ly.ruG.gain.value),ca:r2(ly.caG.gain.value),sk:r2(ly.skG.gain.value),pu:r2(ly.puG.gain.value),wi:r2(ly.wiG.gain.value)}}; } }; })();
  const sndBtn=$("#sndBtn"), sndLabel=()=>{ const o=SND.on(); icoLab(sndBtn,o?"🔊 オン":"🔇 オフ"); sndBtn.setAttribute("aria-pressed",String(o)); sndBtn.title=(FR.on?"":"コースの ")+(o?"すべる 音：オン（押すと 消す・M キー）":"すべる 音：オフ（押すと 出す・M キー）"); }; sndLabel();
  function sndToggle(){ SND.set(!SND.on()); sndLabel(); toast(SND.on()?"🔊 すべる 音：オン":"🔇 すべる 音：オフ"); }
  sndBtn.onclick=()=>{ sndToggle(); sndBtn.blur(); };
  box.parentElement.addEventListener("pointerdown",()=>SND.wake(),true); // フリーラン・コース（音が オンの とき）
  /* コースを すべる 間も M＝すべる 音の オン／オフ */ addEventListener("keydown",e=>{ if(FR.on||!(follow&&anim&&anim.kind==="ski")) return; const t=e.target; if(t&&(t.tagName==="INPUT"||t.tagName==="TEXTAREA"||t.tagName==="SELECT"||t.isContentEditable)) return;
    if((e.key||"").toLowerCase()==="m"&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.repeat) sndToggle(); });
  document.addEventListener("visibilitychange",()=>{ if(document.hidden) SND.stop(); }); // iPhone：電話や ほかの アプリの あとで 止まった 音を、さわった ときに もどす
  // ===== はじめる・終わる =====
  function frStart(st0,rb){ if(FR.on) return; if(ed.on) edEnd(); SND.wake();
    anim=null; stopRide(); seq=null; replayFn=null; tw=null; controls.stop(); clearTimeout(rHide.t); spray.visible=false;
    let st=st0&&st0.x!=null?st0:null; if(!st){ if(PAGE.selected&&courseObj[PAGE.selected]) st=frCourseStart(PAGE.selected); else if(PAGE.selected&&liftObj[PAGE.selected]) st=frTopOf(liftObj[PAGE.selected]); else { const o=liftObj.lift2||lifts[0]; if(o) st=frTopOf(o); } }
    if(!st) return;
    frPlantGrid(); Object.assign(FR,{x:st.x,z:st.z,h:st.h,ch:st.h,chv:0,v:0,w:0,vy:0,air:false,ramp:null,jib:null,pa:null,pv:null,pipe:null,crash:null,lift:null,sk:null,armed:false,land:0,sx:0,sy:0,hist:[],hold:true}); FR.y=hTop(FR.x,FR.z);
    FR.on=true; FR.sw=0; FR.jt=0; FR.cs=FR.ce=FR.ct=FR.cx=FR.rb=0; follow=true; controls.enabled=false; lookYaw=lookPitch=0; lookHome=false; lookDrag=null; rHd=null; rRate=0; rGOK=false; rLn=rLnV=rPh=rPhV=rAn=rFA=rAT=rPs=rFw=0; rVp=-1; skHd=null; skTurn=0;
    baseC.copy(camera.position); baseT.copy(controls.target); baseOK=true; // いまの 所から すっと 近づく
    skier.visible=rider.visible=false; lab.classList.add("hide");
    frBox.classList.add("free3d"); document.body.classList.add("fr3d"); signG.visible=false; frHud.hidden=false; frStick.hidden=false; frSkip.hidden=true; frMini.hidden=false; miniT=0; miniAll=null; frWhereS=""; frPlT=0;
    frCtlBox.hidden=!frTiltOK; if(frTiltOK){ setCtl(frCtl); }
    camera.near=1; camera.updateProjectionMatrix(); frTrackReset();
    FR.wasFull=PAGE.full3d; if(!PAGE.full3d) setFull3d(true);
    if(!rb){ frHelpShow(); rpCut(); } needDraw=true; }
  function frStop(quiet){ if(!FR.on) return; if(RPL.on){ const S=RPL.live&&RPL.snap; rpEnd(); if(S) frRestore(S); } /* 見て いる 間に 終わる：もとの すべりに もどして から */ FR.on=false; frStickUp(); frKeys.clear(); SND.stop(); frPkClose(); if(!RPL.boot&&Number.isFinite(FR.x)&&Number.isFinite(FR.z)) store.set("frLast",[+FR.x.toFixed(1),+FR.z.toFixed(1),+(FR.h||0).toFixed(3)]);
    if(anim&&anim.fp){ anim=null; stopRide(); } FR.lift=null; FR.crash=null; FR.air=false; FR.jib=null; FR.sk=null; FR.pa=null; FR.pv=null; FR.pipe=null; FR.y=hTop(FR.x,FR.z);
    controls.enabled=true; endFollow(); frBox.classList.remove("free3d"); document.body.classList.remove("fr3d"); signG.visible=true; frHud.hidden=true; frStick.hidden=true; frSkip.hidden=true; clearTimeout(frHelp.tm); frHelp.classList.add("gone");
    camera.near=5; camera.updateProjectionMatrix(); camera.up.set(0,1,0);
    const fx=Math.sin(FR.h), fz=Math.cos(FR.h); frF.set(fx,0,fz); rHd=null; riderPose([FR.x/M+W2,FR.z/M+H2],frF,0,frF); riderM.position.y=FR.y; // 止まった 所に 人を のこす（しばらくして 消える）
    clearTimeout(rHide.t); rHide.t=setTimeout(()=>{ if(!FR.on&&(!anim||anim.kind!=="ski")){ riderM.visible=false; needDraw=true; } },8000);
    if(!FR.wasFull&&PAGE.full3d) setFull3d(false);
    if(!quiet) flyTo(new THREE.Vector3(FR.x,FR.y,FR.z),340,Math.atan2(-fz,-fx),1,1300); rpStopped();
    needDraw=true; }
  // ===== スタート地点を えらぶ：⛷ を 押すと 下から シート（えらんだ コース・リフト／前の えらび／第2リフトの 上 が いちばん 上の ▶）。
  //  リフトを 降りた 所・コースの スタート・前に 止まった 所・地図で タップ。えらぶと すぐ スタート（この 端末に 覚える）。すべって いる 間は 📍（P キー）で えらびなおす（その 間は 止まる）
  const frPk=$("#frPick"), frPkGo=$("#frPickGo"), frPkB=$("#frPickBody"), frTapH=$("#frTapHint"), frPinBtn=$("#frPinBtn"); let frPkKey="", frTapOn=false, frTapP=null, frPkBack=null, frPkFull=false; // frPkFull：えらぶ ために 全画面に した（やめたら もどす）
  function frNm(k){ const p=(k||"").split(":"), t=p[0], id=p[1];
    if(t==="lift"){ const o=liftObj[id]; return o?o.Lf.name+"の 上":""; }
    if(t==="course"){ const f=findItem(id), my=PAGE.MY3D.find(c=>c.id===id); return (f?f.item.name:my?my.name:id)+"の スタート"; }
    if(t==="spot"){ const q=XSPOT[id]; return q?q[0]:""; }
    return t==="last"?"前に 止まった 所":t==="pt"?"地図で えらんだ 所":""; }
  const frIn=(x,z)=>x>BB.x0+12&&z>BB.z0+12&&x<BB.x1-12&&z<BB.z1-12; // すべれる 地形の 中（まわりの スキー場も）
  // まわりの スキー場・山の スタート地点（地図の 座標。リフトは ないので、上から すべりおりる だけ）
  //  林で ない 所が 下へ 長く つづく 所（地形と 写真から）。4つめの 数は スタートの 向き（なければ 下りの 向き）
  const XSPOT={hachikita:["ハチ北の 上",76,-2],hachikogen:["ハチ高原の 上",-6,168],kokusai:["氷ノ山国際の 上",-286,1012],hyonosen:["氷ノ山の 山頂",-494,1292,1.3]};
  function frSpot(x,z,h){ const ok=(x,z)=>frIn(x,z)&&!frHit(x,z)&&!frStation(x,z)&&!frHit(x+2,z)&&!frHit(x-2,z)&&!frHit(x,z+2)&&!frHit(x,z-2); let q=ok(x,z)?[x,z]:null; // 木・乗り場の 中なら 近くの あいた 所へ
    for(let r=3;r<=45&&!q;r+=3) for(let i=0;i<24&&!q;i++){ const a=i/24*Math.PI*2, X=x+Math.sin(a)*r, Z=z+Math.cos(a)*r; if(ok(X,Z)) q=[X,Z]; }
    if(!q) q=[x,z]; if(h==null||!Number.isFinite(h)){ const fl=frFall(q[0],q[1],10); h=Math.atan2(fl[0],fl[1]); } return {x:q[0],z:q[1],h}; }
  function frFromSt(k){ const p=(k||"").split(":"), t=p[0], id=p[1];
    if(t==="lift"&&liftObj[id]) return frTopOf(liftObj[id]);
    if(t==="course"&&courseObj[id]&&courseObj[id].sp&&courseObj[id].sp.length>1) return frCourseStart(id);
    if(t==="last"){ const a=store.get("frLast",null); if(Array.isArray(a)&&a.length>=3&&a.every(Number.isFinite)&&frIn(a[0],a[1])) return frSpot(a[0],a[1],a[2]); }
    if(t==="pt"){ const x=+p[1], z=+p[2]; if(Number.isFinite(x)&&Number.isFinite(z)&&frIn(x,z)) return frSpot(x,z,null); }
    if(t==="spot"&&EXTon&&XSPOT[id]){ const q=XSPOT[id]; return frSpot((q[1]-W2)*M,(q[2]-H2)*M,q[3]??null); }
    return null; }
  function frDefKey(){ const f=store.get("frFrom",""), fOK=typeof f==="string"&&!!f&&!!frFromSt(f), sk=PAGE.selected?(courseObj[PAGE.selected]?"course:"+PAGE.selected:liftObj[PAGE.selected]?"lift:"+PAGE.selected:""):"";
    if(!FR.on&&sk&&(!fOK||PAGE.selected!==store.get("frSel",null))) return sk; // 前に すべった あとで えらんだ コース・リフト（はじめから えらばれて いる おすすめ だけなら 前の えらび）
    if(fOK) return f; if(sk) return sk; const o=liftObj.lift2||lifts[0]; return o?"lift:"+o.Lf.id:""; }
  function frPkBuild(k){ frPkB.textContent="";
    const sec=t=>{ const h=document.createElement("p"); h.className="frp-sec"; h.textContent=t; const r=document.createElement("div"); r.className="frp-row"; frPkB.append(h,r); return r; };
    const add=(r,key,txt,col)=>{ const b=document.createElement("button"); b.type="button"; b.dataset.k=key; if(col){ const i=document.createElement("i"); i.style.background=col; b.append(i); } b.append(txt); b.setAttribute("aria-pressed",String(key===k)); r.append(b); };
    const r0=sec("ほかの えらび方"); add(r0,"tap","👆 地図で タップして えらぶ"); if(frFromSt("last")) add(r0,"last","↩ 前に 止まった 所");
    const r1=sec("🚡 リフトを 降りた 所"); MAPS.tohachi.lifts.concat(SV3D_LIFTS).forEach(L=>{ if(liftObj[L.id]) add(r1,"lift:"+L.id,L.chip||L.name||`${L.n}号リフト`); });
    const crs=(t,list)=>{ const ok=list.filter(c=>courseObj[c.id]&&courseObj[c.id].sp&&courseObj[c.id].sp.length>1); if(!ok.length) return; const r=sec(t); ok.forEach(c=>add(r,"course:"+c.id,c.short||c.name,LVC[c.lv])); };
    crs("🎿 コースの スタート（東鉢）",MAPS.tohachi.courses); crs("🎿 コースの スタート（スカイバレイ）",svCourses3D()); crs("🎿 じぶんの コース",PAGE.MY3D);
    if(EXTon){ const r=sec("🏔 まわりの スキー場・山（リフトは ありません）"); for(const id in XSPOT) add(r,"spot:"+id,XSPOT[id][0]); } }
  function frPkOpen(){ if(ed.on) edEnd(); frTapEnd(); const k=frDefKey(); if(!k) { frStart(); return; } frPkKey=k; frPkGo.textContent="▶ "+frNm(k)+"から すべる"; frPkBuild(k);
    if(!FR.on&&!PAGE.full3d){ frPkFull=true; setFull3d(true); } // 広い 画面で えらぶ（すべると そのまま 全画面）
    frPkBack=document.activeElement; frPk.hidden=false; frPkOn=true; frStickUp(); frKeys.clear(); frPkB.scrollTop=0; try{ frPkGo.focus({preventScroll:true}); }catch(e){} needDraw=true; }
  function frPkUnfull(){ if(frPkFull&&!FR.on&&!frTapOn&&PAGE.full3d) setFull3d(false); frPkFull=false; }
  function frPkClose(cancel){ if(frPk.hidden) return; frPk.hidden=true; frPkOn=false; if(cancel) frPkUnfull(); const b=frPkBack; frPkBack=null; if(b&&b.isConnected&&b.focus) try{ b.focus({preventScroll:true}); }catch(e){} needDraw=true; }
  function frWarp(st){ if(anim&&anim.fp){ const o=FR.lift; anim=null; stopRide(); if(o) o.set(PAGE.selected===o.Lf.id); } TRK.on=0; frStickUp(); frKeys.clear(); rpCut(); // すべって いる 間に えらびなおす（リフトの 上でも）
    Object.assign(FR,{x:st.x,z:st.z,h:st.h,ch:st.h,chv:0,v:0,w:0,vy:0,air:false,ramp:null,jib:null,pa:null,pv:null,pipe:null,crash:null,lift:null,sk:null,armed:false,land:0,sx:0,sy:0,hold:true}); FR.y=hTop(FR.x,FR.z); FR.hist.length=0;
    baseOK=false; lookYaw=lookPitch=0; lookHome=false; rHd=null; rRate=0; rGOK=false; rLn=rLnV=rPh=rPhV=rAn=rFA=rAT=rPs=rFw=0; rVp=-1; skHd=null; skTurn=0; camera.near=1; camera.updateProjectionMatrix(); lab.classList.add("hide");
    frSkip.hidden=true; frStick.hidden=false; frMini.hidden=false; frCtlBox.hidden=!frTiltOK; TL.p0=null; TL.sx=TL.sy=0; miniT=0; frTrackBreak(); frPlT=0; needDraw=true; }
  function frGo(k){ const st=frFromSt(k); if(!st){ toast("そこからは スタート できません"); return; } store.set("frFrom",k); store.set("frSel",PAGE.selected||null); frPkClose(); frTapEnd();
    if(FR.on) frWarp(st); else { frStart(st); if(frPkFull) FR.wasFull=false; } frPkFull=false; toast("⛷ "+frNm(k)+"から スタート！"); } // 全画面は 終わる ときに もとへ
  function frTapStart(){ frPkClose(); if(FR.on){ if(!FR.wasFull){ frPkFull=true; FR.wasFull=true; } frStop(); } // 止まった 所を 上から 見て えらぶ（全画面の まま）
    frTapOn=true; frTapP=null; frTapH.hidden=false; toast("👆 スタートする 所を 地図で タップ（動かす・拡大は いつもどおり）"); }
  function frTapEnd(cancel){ if(!frTapOn) return; frTapOn=false; frTapP=null; frTapH.hidden=true; if(cancel) frPkUnfull(); }
  $("#frTapX").onclick=()=>frTapEnd(true);
  box.addEventListener("pointerdown",e=>{ if(!frTapOn||e.target!==renderer.domElement) return; if(frTapP) frTapP.multi=true; else frTapP={id:e.pointerId,x:e.clientX,y:e.clientY,t:performance.now(),multi:false}; },true);
  box.addEventListener("pointerup",e=>{ if(!frTapOn||!frTapP||frTapP.id!==e.pointerId) return; const P=frTapP; frTapP=null; if(P.multi||Math.hypot(e.clientX-P.x,e.clientY-P.y)>10||performance.now()-P.t>650) return;
    const g=pickGround(e.clientX,e.clientY,true); if(!g){ toast("そこは えらべません（雪の 上を タップ）"); return; } const x=(g[0]-W2)*M, z=(g[1]-H2)*M; if(!frIn(x,z)){ toast("そこは えらべません（もう少し 内がわを タップ）"); return; }
    frGo("pt:"+x.toFixed(1)+":"+z.toFixed(1)); },true);
  box.addEventListener("pointercancel",e=>{ if(frTapP&&frTapP.id===e.pointerId) frTapP=null; },true);
  frPkGo.onclick=()=>frGo(frPkKey); $("#frPickX").onclick=()=>frPkClose(true); frPk.addEventListener("click",e=>{ if(e.target===frPk) frPkClose(true); });
  frPkB.addEventListener("click",e=>{ const b=e.target.closest("button[data-k]"); if(!b) return; if(b.dataset.k==="tap") frTapStart(); else frGo(b.dataset.k); });
  addEventListener("keydown",e=>{ const k=(e.key||"").toLowerCase(); if(frPkOn&&k==="escape"){ e.preventDefault(); e.stopImmediatePropagation(); frPkClose(true); return; } if(frTapOn&&k==="escape"){ e.preventDefault(); e.stopImmediatePropagation(); frTapEnd(true); return; }
    if(FR.on&&!RPL.on&&!frPkOn&&k==="p"&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.repeat){ const t=e.target; if(t&&(t.tagName==="INPUT"||t.tagName==="TEXTAREA"||t.tagName==="SELECT"||t.isContentEditable)) return; e.preventDefault(); e.stopImmediatePropagation(); frPkOpen(); } },true);
  $("#frBtn").onclick=()=>frPkOpen(); frPinBtn.onclick=()=>frPkOpen(); $("#frExit").onclick=()=>frStop();
  const frCoarse=matchMedia("(pointer: coarse)").matches;
  function frHelpShow(){ frHelp.innerHTML=GP.seen&&gpGet()?GPHELP:frCoarse&&frCtl==="tilt"?"スマホを <b>左右</b>に 傾けて ターン・<b>奥へ</b> 傾けて 加速・<b>手前へ</b> ブレーキ<br>右下の 円を <b>タップ</b>で ジャンプ、空中で もう一度 <b>タップ</b>で トリック。🌲 木に ぶつかると 転びます<br>🚡 リフトの 乗り場に 入ると 乗れます。🗺 右上は 小さな 地図。🎬 で リプレイ"
      :frCoarse?"右下の 円で <b>左右</b> ターン・<b>上</b> 加速・<b>下</b> ブレーキ<br><b>はなす</b>と ジャンプ、空中で 円に <b>ふれる</b>と トリック。🌲 木に ぶつかると 転びます<br>🚡 リフトの 乗り場に 入ると 乗れます。🗺 右上は 小さな 地図。🎬 で リプレイ"
      :"<b>← →</b> ターン・<b>↑</b> 加速・<b>↓</b> ブレーキ・<b>スペース</b> ジャンプ（空中で もう一度 押すと トリック）・<b>M</b> 音・<b>R</b> リプレイ・<b>Esc</b> 終わる<br>🌲 木に ぶつかると 転びます。🚡 リフトの 乗り場に 入ると 乗れます。🗺 右上は 小さな 地図（押すと 全体）";
    frHelp.classList.remove("gone"); clearTimeout(frHelp.tm); frHelp.tm=setTimeout(()=>frHelp.classList.add("gone"),10000); }
  function frHelpGone(){ if(frHelp.classList.contains("gone")||frHelp.soon) return; frHelp.soon=true; clearTimeout(frHelp.tm); frHelp.tm=setTimeout(()=>{ frHelp.classList.add("gone"); frHelp.soon=false; },2500); }
  // 右下の 円（指・マウス）
  let frSid=null; const frKeys=new Set();
  function frStickAt(e){ const r=frStick.getBoundingClientRect(), R=r.width/2, dx=e.clientX-(r.left+R), dy=e.clientY-(r.top+R), lim=R*.62, l=Math.hypot(dx,dy), k=l>lim?lim/l:1;
    frKnob.style.transform=`translate(${(dx*k).toFixed(1)}px,${(dy*k).toFixed(1)}px)`;
    let x=dx/lim, y=-dy/lim; const m=Math.hypot(x,y); if(m>1){ x/=m; y/=m; } const f=v=>Math.abs(v)<.16?0:(v-Math.sign(v)*.16)/.84; FR.sx=f(x); FR.sy=f(y); if(frCtl!=="tilt") frCircle(x,y); }
  function frStickUp(){ frSid=null; FR.sx=FR.sy=0; frKnob.style.transform=""; frStick.classList.remove("on"); }
  // v733：円を クルッと なぞる：指の 向き（中心から 半径の 45% より 外）を たどり、同じ 向きに 330° 回ったら（1.6秒 以内）スイッチ。
  //  中心へ もどる・0.3秒 止まる・逆に 回すと 数えなおし。回った あと その 指を はなしても ジャンプしない（おりてから もう一度 なぞれば また 回る）
  const frCir={a:null,acc:0,t0:0,tl:0,done:false,used:false};
  function frCircle(x,y){ const now=performance.now(), m=Math.hypot(x,y);
    if(frCir.done){ if(FR.air||TRK.on) return; frCir.done=false; frCir.a=null; }
    if(gear!==1||(BDST[bdIdx]||BDST[0]).sl||m<.45){ frCir.a=null; return; }
    const a=Math.atan2(y,x); if(frCir.a==null||now-frCir.tl>300){ frCir.a=a; frCir.acc=0; frCir.t0=frCir.tl=now; return; }
    const d=Math.atan2(Math.sin(a-frCir.a),Math.cos(a-frCir.a)); frCir.a=a; frCir.tl=now;
    if((d*frCir.acc<0&&Math.abs(d)>.12)||now-frCir.t0>1600){ frCir.acc=d; frCir.t0=now; return; }
    frCir.acc+=d; if(Math.abs(frCir.acc)>=5.76){ const dir=frCir.acc>0?1:-1; frCir.done=true; frCir.acc=0; if(frSpinSw(dir)) frCir.used=true; } } // dir：画面で 左回りに なぞる＝上から 見て 左回り
  let frAirTap=false, frDownT=0; // 空中で ふれた（トリック）指は、はなしても ジャンプしない
  frStick.addEventListener("pointerdown",e=>{ if(!FR.on||FR.lift) return; if(frCtl==="tilt"){ e.preventDefault(); e.stopPropagation(); if(FR.air){ if(!frSwTry()) frTrick(); } else frJump(true); frHelpGone(); return; } if(frSid!==null) return; e.preventDefault(); e.stopPropagation(); frAirTap=!!FR.air; if(frAirTap&&!frSwTry()) frTrick(); frDownT=performance.now(); frCir.a=null; frCir.acc=0; frCir.done=frCir.used=false; frSid=e.pointerId; frStick.classList.add("on"); try{ frStick.setPointerCapture(e.pointerId); }catch(_){} frStickAt(e); frHelpGone(); });
  frStick.addEventListener("pointermove",e=>{ if(e.pointerId!==frSid) return; e.preventDefault(); frStickAt(e); });
  frStick.addEventListener("pointerup",e=>{ if(e.pointerId!==frSid) return; frStickUp(); if(!frAirTap&&!frCir.used) frJump(performance.now()-frDownT<280); frAirTap=false; frCir.used=false; }); // はなすと ジャンプ（空中で もう一度 ふれると トリック）
  ["pointercancel","lostpointercapture"].forEach(t=>frStick.addEventListener(t,e=>{ if(e.pointerId===frSid) frStickUp(); }));
  frStick.addEventListener("contextmenu",e=>e.preventDefault());
  // ===== 傾きで 操作（スマホ）：左右に 傾けて ターン、奥へ 傾けて 加速、手前へ ブレーキ。円を タップで ジャンプ =====
  //  はじめに 持った 角度を「まっすぐ」に する（リフトを 降りたとき・⟲ まっすぐ でも）。センサーが 来ないときは 円に もどす
  const frCtlBox=$("#frCtl"), frCal=$("#frCal"), frTiltOK=frCoarse&&typeof window.DeviceOrientationEvent!=="undefined";
  let frCtl=frTiltOK&&store.get("frCtl","stick")==="tilt"?"tilt":"stick"; const TL={on:false,got:0,beta:null,gamma:null,p0:null,sx:0,sy:0,chk:0};
  function tiltEv(e){ if(e.beta==null||e.gamma==null) return; TL.got++; TL.beta=+e.beta; TL.gamma=+e.gamma; }
  function tiltRead(){ const b=TL.beta*Math.PI/180, g=TL.gamma*Math.PI/180, gx=Math.sin(g)*Math.cos(b), gy=-Math.sin(b), gz=-Math.cos(g)*Math.cos(b); // 重力（スマホの 向きで）
    const a=((screen.orientation&&typeof screen.orientation.angle==="number")?screen.orientation.angle:(+window.orientation||0))*Math.PI/180, sx=gx*Math.cos(a)-gy*Math.sin(a), sy=gx*Math.sin(a)+gy*Math.cos(a); // 画面の 向きに
    return {roll:Math.asin(Math.max(-1,Math.min(1,sx))),pitch:Math.atan2(-gz,-sy)}; }
  function tiltEnable(){ // ボタンを 押した 中で よぶ（iPhone は 許可が いる）
    const D=window.DeviceOrientationEvent; TL.got=0; TL.p0=null;
    const go=()=>{ if(!TL.on){ addEventListener("deviceorientation",tiltEv); TL.on=true; } clearTimeout(TL.chk); TL.chk=setTimeout(()=>{ if(frCtl==="tilt"&&!TL.got) tiltFail("この 画面では 傾きセンサーが 使えません（ブラウザで 直接 開くと 使える ことが あります）"); },2200); };
    if(D&&typeof D.requestPermission==="function") D.requestPermission().then(r=>{ if(r==="granted") go(); else tiltFail("傾きセンサーが 許可されませんでした"); }).catch(()=>tiltFail("傾きセンサーが 使えません"));
    else go(); }
  function tiltFail(msg){ setCtl("stick"); toast(msg); }
  function setCtl(c){ frCtl=c; store.set("frCtl",c); FR.sx=FR.sy=0; TL.sx=TL.sy=0; frKnob.style.transform="";
    frCtlBox.querySelectorAll("button[data-c]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.c===c))); frCal.hidden=c!=="tilt";
    const t=c==="tilt"; frStick.classList.toggle("tilt",t); frStick.querySelector(".fr-j").textContent=t?"タップ＝ジャンプ":"はなす＝ジャンプ";
    frStick.querySelector(".fr-u").textContent=t?"▲ 奥へ 加速":"▲ 加速"; frStick.querySelector(".fr-d").textContent=t?"▼ 手前で 減速":"▼ 減速";
    frStick.setAttribute("aria-label",t?"傾きで 操作中：左右に 傾けて ターン、奥へ 傾けて 加速、手前へ 傾けて ブレーキ。タップで ジャンプ、空中で もう一度 タップで トリック。スノボは すばやく 2回 タップで スイッチ":"すべる 操作：左右で ターン、上で 加速、下で ブレーキ、はなすと ジャンプ、空中で ふれると トリック。スノボは すばやく 2回 タップ か、円を クルッと 1回 なぞると その 向きに 回って スイッチ");
    if(t) tiltEnable(); if(FR.on) frHelpShow(); frPlT=0; }
  frCtlBox.querySelectorAll("button[data-c]").forEach(b=>b.onclick=()=>{ if(b.dataset.c!==frCtl) setCtl(b.dataset.c); b.blur(); });
  frCal.onclick=()=>{ TL.p0=null; toast("いまの 持ち方を まっすぐに しました"); frCal.blur(); };
  addEventListener("orientationchange",()=>{ TL.p0=null; }); if(screen.orientation&&screen.orientation.addEventListener) screen.orientation.addEventListener("change",()=>{ TL.p0=null; });
  function frTiltTick(dt){ if(frCtl!=="tilt"||!TL.got||FR.lift||GP.act) return; // ゲームパッドを たおして いる 間は そちら const r=tiltRead();
    if(TL.p0==null) TL.p0=Math.max(.17,Math.min(1.4,r.pitch)); // まっすぐ（10〜80°）
    const D=Math.PI/180, ax=(v,dz,full)=>Math.abs(v)<dz?0:Math.max(-1,Math.min(1,(v-Math.sign(v)*dz)/(full-dz)));
    const tx=ax(r.roll,3*D,24*D), ty=ax(r.pitch-TL.p0,4*D,18*D), k=1-Math.exp(-dt*12); TL.sx+=(tx-TL.sx)*k; TL.sy+=(ty-TL.sy)*k;
    FR.sx=Math.abs(TL.sx)<.02?0:TL.sx; FR.sy=Math.abs(TL.sy)<.02?0:TL.sy; if(FR.sx||FR.sy) frHelpGone();
    const R=frStick.clientWidth/2*.62; frKnob.style.transform=`translate(${(TL.sx*R).toFixed(1)}px,${(-TL.sy*R).toFixed(1)}px)`; }
  // キーボード：← → ターン、↑ 加速、↓ ブレーキ、スペース ジャンプ、Esc 終わる
  const FRK={arrowleft:"l",a:"l",arrowright:"r",d:"r",arrowup:"u",w:"u",arrowdown:"d",s:"d"};
  function frKeyAxis(){ if(frSid!==null) return; FR.sx=(frKeys.has("r")?1:0)-(frKeys.has("l")?1:0); FR.sy=(frKeys.has("u")?1:0)-(frKeys.has("d")?1:0); }
  addEventListener("keydown",e=>{ if(!FR.on) return; const t=e.target; if(t&&(t.tagName==="INPUT"||t.tagName==="TEXTAREA"||t.tagName==="SELECT"||t.isContentEditable)) return; const k=(e.key||"").toLowerCase();
    SND.wake(); if(k==="escape"){ frStop(); return; }
    if(k==="r"&&!e.altKey&&!e.ctrlKey&&!e.metaKey){ if(!e.repeat) rpLive(); return; } // R＝リプレイ
    if(k==="m"&&!e.altKey&&!e.ctrlKey&&!e.metaKey){ if(!e.repeat){ sndToggle(); frHelpGone(); } return; } // M＝すべる 音の オン／オフ
    if(k===" "||k==="spacebar"){ e.preventDefault(); if(!e.repeat){ if(FR.air){ if(!frSwTry()) frTrick(); } else frJump(true); } return; } // 空中で もう一度 スペース＝トリック
    const m=FRK[k]; if(!m||e.altKey||e.ctrlKey||e.metaKey) return; e.preventDefault(); frKeys.add(m); frKeyAxis(); frHelpGone(); });
  addEventListener("keyup",e=>{ const m=FRK[(e.key||"").toLowerCase()]; if(m&&frKeys.delete(m)&&FR.on) frKeyAxis(); });
  addEventListener("blur",()=>{ frKeys.clear(); if(FR.on) frKeyAxis(); });
  // ===== リプレイ：フリーランの 動きを 1秒に 20回 記録して、あとで いろいろな カメラで 見る・この 端末に 保存・動画に する =====
  //  記録は 人の 位置・向き・体の 形（RIG に わたす 数）・速さ・ジャンプや 転んだ ようす。止まって いる 間（2.5秒より 長い ぶん）と リフトの 上は 記録しない。
  //  1回の フリーラン（はじめてから 終わるまで）が 1つの リプレイ。最長 10分（こえたら 古い ほうから けす。リフトを 降りた 所・📍 で スタートを かえた 所は 区切り）。
  //  終わると この 端末に 自動で のこす（💾 保存 して いない ものは さいきんの 5つまで。古い ものから 消える）。💾 保存 した ものは 消えない
  const RF=["t","x","y","z","px","py","pz","qx","qy","qz","qw","h","v","w","sx","sy","ph","sk","land","shH","skid","c","cr","pk","lean","dc","ti","tk","bk","air","grab","sit","phi","ea","drag","tw","fa","cs","ps","tsk","crT","trT","trTT","va","fl","fl2","gear","arm","bd","pipe","jib"], RN=RF.length, RP_HZ=20, RP_MAX=RP_HZ*600;
  // fl：1 空中・2 ジブ・4 転んだ・8 区切り（スタート・リフトを 降りた・地点を かえた）・16 トリック・32 転んだ 向き・64 トリックの 向き・128 台の 上。fl2：ストック（2bit）・ターンの 向き（2bit）・すわる 向き・スピン（2bit）・フリップ
  const REC={a:new Float32Array(RN*1024),n:0,t:0,acc:0,idle:0,cut:true,at:Date.now(),sid:null,keep:false,name:""}; // sid：この すべりを 入れる 保存の id（💾 か ページを はなれた とき・終わった ときに きまる）。keep：💾 で 保存した（自動で 消えない）
  const RP_AUTO=5; let rpSavedN=0, rpMem=[], rpQ=Promise.resolve(); // rpSavedN：この 端末に ある 数。rpMem：保存が 使えない ときに この ページの 間だけ のこす すべり。rpQ：書きこみを 1つずつ 順番に
  function rpCut(){ REC.cut=true; REC.idle=0; }
  function rpRec(dt){ if(RPL.on||!(dt>0)||!FR.on||FR.lift||FR.hold||!riderM.visible) return;
    const still=!FR.crash&&!FR.air&&!FR.jib&&!FR.pa&&!TRK.on&&FR.v<.3&&Math.abs(FR.sx)<.05&&Math.abs(FR.sy)<.05;
    REC.idle=still?REC.idle+dt:0; if(REC.idle>2.5) return; // 止まって いる 間は 記録しない（再生では つめる）
    REC.t+=dt; REC.acc+=dt; if(REC.acc<1/RP_HZ&&!REC.cut&&REC.n) return; REC.acc=Math.max(0,Math.min(REC.acc-1/RP_HZ,.9/RP_HZ)); rpPush(); }
  function rpPush(){ if(REC.n>=RP_MAX){ const k=RP_HZ*60; REC.a.copyWithin(0,k*RN,REC.n*RN); REC.n-=k; REC.a[44]=(REC.a[44]|0)|8; } // 10分を こえたら はじめの 1分を けす
    if(!REC.n) REC.at=Date.now();
    if((REC.n+1)*RN>REC.a.length){ const b=new Float32Array(Math.min(RP_MAX,REC.a.length/RN*2)*RN); b.set(REC.a.subarray(0,REC.n*RN)); REC.a=b; }
    const a=REC.a, o=REC.n*RN, p=riderM.position, q=riderM.quaternion, P=rP, C=FR.crash, J=FR.jib, pl=P.plant||rPlant, PP=FR.pipe;
    a[o]=REC.t; a[o+1]=FR.x; a[o+2]=FR.y; a[o+3]=FR.z; a[o+4]=p.x; a[o+5]=p.y; a[o+6]=p.z; a[o+7]=q.x; a[o+8]=q.y; a[o+9]=q.z; a[o+10]=q.w;
    a[o+11]=wrapA(FR.h); a[o+12]=FR.v; a[o+13]=FR.w; a[o+14]=FR.sx; a[o+15]=FR.sy; a[o+16]=FR.skPh||0; a[o+17]=frSkS; a[o+18]=FR.land||0; a[o+19]=wrapA(rShH); a[o+20]=FR.skid||0;
    a[o+21]=P.c||0; a[o+22]=P.cr||0; a[o+23]=pl.k||0; a[o+24]=P.lean||0; a[o+25]=P.dc||0; a[o+26]=P.ti||0; a[o+27]=P.tk||0; a[o+28]=P.bk||0; a[o+29]=P.air||0; a[o+30]=P.grab||0; a[o+31]=+P.sit||0; a[o+32]=P.phi||0; a[o+33]=P.ea||0; a[o+34]=P.drag||0; a[o+35]=P.tw||0; a[o+36]=P.fa||0; a[o+37]=P.cs||0; a[o+38]=P.ps||0; a[o+39]=P.tsk||0;
    a[o+40]=C?C.t:-1; a[o+41]=TRK.on?TRK.t:0; a[o+42]=TRK.on?TRK.T:1; a[o+43]=FR.pv?FR.pv.va:FR.pa&&PP?FR.pa.vx*PP.ax+FR.pa.vz*PP.az:0;
    a[o+44]=(FR.air?1:0)|(J?2:0)|(C?4:0)|(REC.cut?8:0)|(TRK.on?16:0)|(C&&C.side>0?32:0)|(TRK.dir>0?64:0)|(FR.ramp?128:0);
    a[o+45]=((pl.side|0)+1)|(((P.s|0)+1)<<2)|((P.sitSide||1)>0?16:0)|((TRK.spin&3)<<5)|(TRK.flip?128:0); // v731：v730 の しるし（256）は 1バイトに 入らず 保存で こわれた ので、gear の 欄へ
    a[o+46]=gear|2|(P.sw?4:0)|(Math.round(Math.max(0,Math.min(1,P.fw||0))*31)<<3); a[o+47]=armIdx; a[o+48]=bdIdx; a[o+49]=PP?pipeCur.indexOf(PP):-1; a[o+50]=J&&J.o?J.o.t:-1; // gear の 欄：1＝スノボ、2＝v731 からの 記録（v730 の 意味も）、4＝スイッチ（左右反転の 形）、8〜＝前傾（0〜31）
    REC.cut=false; REC.n++; if(REC.n===RP_HZ*2) rpBtnUpd(); }
  // フリーランが 終わった：その すべりを 1つの リプレイに して この 端末に のこす（つぎの フリーランは 新しい リプレイ。2秒より 短い ときは のこさない）
  function rpStopped(){ const b=RPL.boot; RPL.boot=false; if(!b) rpSesEnd(); rpBtnUpd(); }
  function rpSesEnd(){ const n=REC.n, R=n>=RP_HZ*2?rpMake(REC.a.slice(0,n*RN),n,{at:REC.at}):null; if(R){ R.id=REC.sid||rpNewId(); R.auto=!REC.keep; if(REC.keep) R.name=REC.name; }
    REC.n=0; REC.t=0; REC.acc=0; REC.idle=0; REC.cut=true; REC.sid=null; REC.keep=false; REC.name=""; if(!R) return;
    rpWrite(R).then(()=>{ if(!store.get("rpTold2",false)) setTimeout(()=>{ if(FR.on||RPL.on||frTapOn||store.get("rpTold2",false)) return; store.set("rpTold2",true); toast("🎬 いまの すべりを リプレイに しました。地図の 下の 🎬 で 見られます（さいきんの 5つまで 自動で のこります）"); },1500); })
      .catch(()=>{ R.id=null; R.auto=false; R.mem=true; rpMem.unshift(R); rpMem.length=Math.min(rpMem.length,RP_AUTO); rpBtnUpd(); }); } // 保存が 使えない：この ページの 間だけ 見られる
  // ページを はなれる とき（アプリの 切りかえ・閉じる）は すべって いる 途中でも いったん のこす（もどって つづけると 同じ リプレイに 書きなおす）
  document.addEventListener("visibilitychange",()=>{ if(!document.hidden||!FR.on||RPL.boot||REC.n<RP_HZ*2) return; const n=REC.n, R=rpMake(REC.a.slice(0,n*RN),n,{at:REC.at});
    R.id=REC.sid||(REC.sid=rpNewId()); R.auto=!REC.keep; if(REC.keep) R.name=REC.name; rpWrite(R).catch(()=>{}); });
  function rpMake(a,n,o){ const R=Object.assign({a,n,t0:a[0],dur:Math.max(.05,a[(n-1)*RN]-a[0]),vmax:0,seg:[]},o||{});
    for(let i=0;i<n;i++){ const k=i*RN; if(a[k+12]>R.vmax) R.vmax=a[k+12]; if(!i||(a[k+44]&8)) R.seg.push(i); } return R; }
  function rpFromRec(){ if(REC.n<RP_HZ*2) return null; const R=rpMake(REC.a.slice(0,REC.n*RN),REC.n,{live:true,at:REC.at}); if(REC.keep&&REC.sid){ R.id=REC.sid; R.name=REC.name; } return R; } // いま すべって いる 間の ぶん
  // ===== 見る =====
  const RPL={on:false,R:null,T:0,i:0,play:true,spd:1,cam:"near",live:false,boot:false,snap:null,view:null,g0:null,fov:0,fov0:0,drag:false,hide:false,adj:{},fp0:null,tl:null,pf:0,v0:0,tv:null,tvS:1,P:{},plant:{side:0,t:9,k:0},jib:{o:{t:0},u:0,off:0,st:0},crash:{t:0,T:2.1,side:1,h0:0,h1:0,kind:"rp"},pv:{va:0,wc:0}};
  const RCAM=[["near","🎥","追いかけ"],["far","🚁","遠く"],["eye","👀","目線"],["top","🛰","上から"],["tv","📺","テレビ"]], RSPD=[1,.5,.25,2]; { const c=store.get("rpCam","near"); if(RCAM.some(r=>r[0]===c)) RPL.cam=c; }
  const rpQ0=new THREE.Quaternion(), rpQ1=new THREE.Quaternion(), rpQz=new THREE.Quaternion(0,1,0,0);
  function rpMuted(){ return RPL.on&&(!RPL.play||RPL.spd<1); } // 止めて いる 間・スローは 音を 出さない
  function rpFind(R,tt){ const a=R.a; let lo=0, hi=R.n-1; if(tt<=a[0]) return 0; if(tt>=a[hi*RN]) return hi; while(hi-lo>1){ const m=(lo+hi)>>1; if(a[m*RN]<=tt) lo=m; else hi=m; } return lo; }
  function rpStartT(R){ const s=R.seg, a=R.a; for(let k=s.length-1;k>0;k--){ const T=a[s[k]*RN]-R.t0; if(R.dur-T>=6) return T; } return 0; } // さいごの すべり（6秒より 短ければ その 前）から
  function rpStyle(g,a,b){ g=g===1?1:0; if(ARMS[a]&&a!==armIdx) armIdx=a; if(BDST[b]&&b!==bdIdx){ bdIdx=b; RIG.bdStyle(); } if(g!==gear){ gear=g; rSh.material.map=meTex[gear]; rSh.material.needsUpdate=true; needDraw=true; } }
  function rpApply(d){ const R=RPL.R, a=R.a, tt=R.t0+RPL.T; let i=RPL.i;
    if(i<0||i>=R.n||a[i*RN]>tt) i=rpFind(R,tt); else while(i<R.n-1&&a[(i+1)*RN]<=tt) i++;
    let seg=false; if(i>RPL.i) for(let k=RPL.i+1;k<=i;k++) if(a[k*RN+44]&8){ seg=true; break; } RPL.i=i;
    const j=Math.min(R.n-1,i+1), o=i*RN, o2=j*RN, cut=j===i||!!(a[o2+44]&8), dS=a[o2]-a[o], u=cut||!(dS>0)?0:Math.max(0,Math.min(1,(tt-a[o])/dS)), el=tt-a[o];
    const L=k=>a[o+k]+(a[o2+k]-a[o+k])*u, A=k=>a[o+k]+wrapA(a[o2+k]-a[o+k])*u, N=k=>a[(u<.5?o:o2)+k];
    const ev=(k,bit)=>{ const bi=a[o+44]&bit, bj=a[o2+44]&bit; if(bi&&bj&&!cut) return L(k); if(bi) return a[o+k]+el; return Math.max(0,a[o2+k]-(a[o2]-tt)); }; // 転んで からの 時間など：前後に ない ときは 時間で のばす
    const fl=N(44), f2r=N(45), f2=(f2r&3)===3?(1|4|16|256):f2r, g46=N(46); // v730 で 保存した 記録は この 欄が こわれて いる（255）ので まっすぐに
    rpStyle(g46&1,N(47),N(48)); // 板・スキーと すべり方（とちゅうで かえても その とおりに）
    FR.x=L(1); FR.y=L(2); FR.z=L(3); FR.h=A(11); FR.v=Math.max(0,L(12)); FR.w=L(13); FR.sx=L(14); FR.sy=L(15);
    { const p0=a[o+16]; let dp=a[o2+16]-p0; if(dp<-1) dp+=2; else if(dp>1) dp-=2; FR.skPh=((p0+dp*u)%2+2)%2; }
    frSkS=L(17); FR.land=L(18); FR.skid=L(20); FR.air=!!(fl&1); FR.vt=null; FR.hold=false; FR.lift=null; FR.sk=null; FR.pa=null; FR.ramp=null;
    FR.jib=fl&2?(RPL.jib.o.t=N(50),RPL.jib):null;
    if(fl&4){ const C=RPL.crash; C.t=ev(40,4); C.side=fl&32?1:-1; C.h0=C.h1=FR.h; FR.crash=C; } else FR.crash=null;
    TRK.on=fl&16?1:0; if(TRK.on){ TRK.t=ev(41,16); TRK.T=Math.max(.1,N(42)); TRK.spin=(f2>>5)&3; TRK.flip=f2&128?1:0; TRK.dir=fl&64?1:-1; }
    { const pi=N(49); FR.pipe=pi>=0&&pipeCur[pi]||null; if(FR.pipe){ RPL.pv.va=L(43); FR.pv=RPL.pv; } else FR.pv=null; }
    skFwd.set(Math.sin(FR.h),0,Math.cos(FR.h));
    if(seg){ baseOK=false; FR.ch=FR.h; FR.chv=0; RPL.tv=null; frTrackBreak(); RPL.tl=null; SND.stop(); RPL.pf=fl; } // 区切り（リフトを 降りた 所など）：カメラは すぐ 合わせる
    // 人：記録した 位置・向き・体の 形を そのまま
    if(!riderM.visible){ riderM.visible=true; needDraw=true; } skier.visible=false;
    riderM.position.set(L(4),L(5),L(6)); rpQ0.set(a[o+7],a[o+8],a[o+9],a[o+10]); rpQ1.set(a[o2+7],a[o2+8],a[o2+9],a[o2+10]);
    if(((a[o+46]^a[o2+46])&4)&&(((a[o+44]&16)&&((a[o+45]>>5)&3)===3)||((a[o2+44]&16)&&((a[o2+45]>>5)&3)===3))) (u<.5?rpQ1:rpQ0).multiply(rpQz); // スイッチの 入れかわり：反転した 形の 向きは 180° 回した 向きと 同じ（なめらかに つなぐ）
    riderM.quaternion.slerpQuaternions(rpQ0,rpQ1,u);
    fpHide(!!(follow&&CAMS[camIdx][0]==="eye"));
    const P=RPL.P, pl=RPL.plant; P.c=L(21); P.cr=L(22); pl.k=L(23); pl.side=(f2&3)-1; P.plant=pl; P.lean=L(24); P.dc=L(25); P.ti=L(26); P.tk=L(27); P.bk=L(28); P.air=L(29); P.grab=L(30); P.sit=L(31); P.phi=L(32); P.ea=L(33); P.drag=L(34); P.tw=L(35); P.fa=L(36); P.cs=L(37); P.ps=L(38); P.tsk=L(39);
    P.s=((f2>>2)&3)-1; P.v2=(f2&256)||(g46&2)?1:0; P.sitSide=f2&16?1:-1;
    { const s3=TRK.on&&TRK.spin===3, e3=s3?sst(0,1,Math.min(1,TRK.t/TRK.T)):0; P.sym=s3&&(g46&1)?sst(0,.35,e3)*(1-sst(.65,1,e3)):0; P.sw=(g46&5)===5?1:0; FR.sw=P.sw; } // v731：スイッチ
    { const g0=a[o+46], g1=a[o2+46]; P.fw=g0&2?((g0>>3)+(g1&2?((g1>>3)-(g0>>3))*u:0))/31:undefined; } /* v731：前傾（ない 記録は 速さから） */ P.v=FR.v; P.sk=frSkS; P.ph=FR.skPh; RIG.update(d,P); riderM.updateMatrixWorld(true);
    riderShadow(riderM.position.x,riderM.position.z,A(19)); // 影（向きは 記録した まま）
    rpTracks(fl); if(d>0) rpFx(fl,d); RPL.pf=fl; RPL.v0=FR.v; }
  // シュプール：すべった とおりに 少しずつ（とぶ・ジブ・台・転ぶ で 切る）
  function rpTracks(fl){ if(fl&(1|2|4|128)){ if(RPL.tl){ frTrackBreak(); RPL.tl=null; } return; } if(FR.v<=.4) return;
    const L=RPL.tl; if(!L||Math.hypot(FR.x-L[0],FR.z-L[1])>.55){ frTrackAdd(FR.x,FR.z,FR.h,frTrkK(FR.skid,RPL.P.bk,RPL.P.tsk),frTrkO(RPL.P.ti)); RPL.tl=[FR.x,FR.z]; } }
  function rpTrackBuild(i){ frTrackReset(); RPL.tl=null; const R=RPL.R, a=R.a, g0=gear; let j=i, dist=0, tl=null; // 見る 所へ とんだ ときは その 所までの あとを 書きなおす（いちばん 近い 800m）
    for(;j>0;j--){ const o=j*RN; dist+=Math.hypot(a[o+1]-a[o-RN+1],a[o+3]-a[o-RN+3]); if(dist>800) break; }
    for(let k=j;k<=i;k++){ const o=k*RN, fl=a[o+44]; if(fl&8){ frTrackBreak(); tl=null; } if(fl&(1|2|4|128)){ if(tl){ frTrackBreak(); tl=null; } continue; } if(a[o+12]<=.4) continue;
      gear=a[o+46]&1; const x=a[o+1], z=a[o+3];
      if(!tl||k===j){ frTrackAdd(x,z,a[o+11],frTrkK(a[o+20],a[o+28],a[o+39]),frTrkO(a[o+26])); tl=[x,z]; continue; }
      const p=o-RN, x0=a[p+1], z0=a[p+3], m=Math.max(1,Math.min(60,Math.ceil(Math.hypot(x-x0,z-z0)/.5)));
      for(let s=1;s<=m;s++){ const f=s/m, qx=x0+(x-x0)*f, qz=z0+(z-z0)*f; if(Math.hypot(qx-tl[0],qz-tl[1])>.55){ frTrackAdd(qx,qz,a[p+11]+wrapA(a[o+11]-a[p+11])*f,frTrkK(a[o+20],a[o+28],a[o+39]),frTrkO(a[o+26])); tl=[qx,qz]; } } }
    gear=g0; RPL.tl=tl; }
  // 雪けむり（ターン・ブレーキ）と、とぶ・おりる・転ぶ ときの 雪
  function rpFx(fl,d){ const pf=RPL.pf, P=RPL.P, v=FR.v, eye=CAMS[camIdx][0]==="eye", fx=Math.sin(FR.h), fz=Math.cos(FR.h);
    if((fl&4)&&!(pf&4)){ frBurst(16+Math.min(22,Math.round(RPL.v0*1.4)),1.3); frFlash.classList.remove("on"); void frFlash.offsetWidth; frFlash.classList.add("on"); }
    else if((fl&1)&&!(pf&1)) frBurst(5,.5);
    else if(!(fl&1)&&(pf&1)&&!(fl&4)) frBurst(6+Math.min(14,Math.round(Math.max(0,(FR.land-.35)/.09)*2)),.8);
    if(fl&(1|4)) return;
    if(P.ti>.25&&v>4&&P.air<.5){ const out=(gear===1?P.lean:P.s||P.lean)>0?-1:1, n=Math.min(8,Math.floor((P.ti-.2)*v*d*(5+18*Math.abs(P.tsk))*(1+.7*(P.dc||0))+Math.random()));
      if(n>0) edgeSpray(n,out,v,FR.h,fx,fz,P.tsk,P.dc||0,gear===1); }
    if(FR.sy<-.3&&v>2.5&&!(fl&2)){ const n=Math.min(6,Math.floor(-FR.sy*v*d*7+Math.random())); if(n>0){ frE.set(FR.x+fx*.6,FR.y+.05,FR.z+fz*.6); sprayEmit(n,frE,fx*v*.55,.8,fz*v*.55,eye?.25:.4,eye?.05:.12); } } }
  // カメラ：🎥 追いかけ・🚁 遠く・👀 目線 は フリーランと 同じ。🛰 上から（真上に 近い 所から 追う）・📺 テレビ（先の 横に すえて ズームで 追う）
  function rpCamStep(d){ const c=RPL.cam; if(c==="top"||c==="tv"){ frCamH(d); rpCamera(c,d); } else { RPL.fov=0; frCamera(d); } }
  function rpCamera(c,d){ const g=hCam(FR.x,FR.z), A=chCur()||CH0; frP.set(FR.x,Math.max(FR.y,g),FR.z);
    if(c==="top"){ const fx=Math.sin(FR.ch), fz=Math.cos(FR.ch), zf=A.z; frW.set(FR.x-fx*11*zf,frP.y+27*zf,FR.z-fz*11*zf); frL.set(FR.x+fx*5*zf,frP.y,FR.z+fz*5*zf);
      if(!baseOK){ baseC.copy(frW); baseT.copy(frL); baseOK=true; } else { baseC.lerp(frW,1-Math.exp(-d*2.5)); baseT.lerp(frL,1-Math.exp(-d*4)); }
      camera.position.copy(baseC); controls.target.copy(baseT); chOrbit(chQ.set(FR.x,frP.y+.9,FR.z),A.t); // 指で 人の まわりを 回す・上下
      const gc=hCam(camera.position.x,camera.position.z)+(A.t<0?1.4:6); if(camera.position.y<gc) camera.position.y=gc; RPL.fov0=50; RPL.fov=wFov(50,A.w); return; }
    let V=RPL.tv; const dx=V?FR.x-V.x:0, dz=V?FR.z-V.z:0, dist=Math.hypot(dx,dz), ahead=-(dx*Math.sin(FR.h)+dz*Math.cos(FR.h)); // ahead＜0：カメラを 通りすぎた
    if(!V||!baseOK||dist>85||(ahead<0&&dist>28)){ V=RPL.tv=rpTvSpot(); baseOK=false; }
    frL.set(FR.x,Math.max(FR.y,g)+.9,FR.z); if(!baseOK){ baseT.copy(frL); baseOK=true; } else baseT.lerp(frL,1-Math.exp(-d*9));
    camera.position.set(V.x,V.y,V.z); controls.target.copy(baseT); chOrbit(baseT,A.t); // 指で 人の まわりを 回す・上下
    { const gc=hCam(camera.position.x,camera.position.z)+1.4; if(camera.position.y<gc) camera.position.y=gc; }
    RPL.fov0=Math.max(6*Math.min(1,A.z),Math.min(55*Math.max(1,A.z),80,2*Math.atan(5.2*A.z/Math.max(1,camera.position.distanceTo(baseT)))*180/Math.PI)); RPL.fov=wFov(RPL.fov0,A.w); // 人が いつも 同じ くらいの 大きさに 見える ズーム（2本指で ひらくと 大きく）
    if(V.snap){ V.snap=false; camera.fov=RPL.fov; projUpd(); } }
  function rpTvSpot(){ const R=RPL.R, a=R.a, end=R.t0+Math.min(R.dur,RPL.T+2.8); let k=RPL.i; while(k<R.n-1&&a[(k+1)*RN]<=end&&!(a[(k+1)*RN+44]&8)) k++; // 3秒 ほど 先（区切りの 手前まで）の 横
    const o=k*RN, x=a[o+1], z=a[o+3], h=a[o+11], fx=Math.sin(h), fz=Math.cos(h), s0=-(RPL.tvS||1);
    for(const sd of [s0,-s0]) for(const r of [16,22,12,28]){ const X=x+fz*sd*r+fx*6, Z=z-fx*sd*r+fz*6; if(frIn(X,Z)&&!frHit(X,Z)){ RPL.tvS=sd; return {x:X,y:hCam(X,Z)+3.2,z:Z,snap:true}; } }
    RPL.tvS=s0; return {x:x+fz*s0*16,y:hCam(x+fz*s0*16,z-fx*s0*16)+3.2,z:z-fx*s0*16,snap:true}; }
  function rpSetCam(c){ RPL.cam=c; store.set("rpCam",c); camIdx=c==="eye"?0:c==="near"?1:2; baseOK=false; RPL.tv=null; RPL.fov=0; lookYaw=lookPitch=0; lookHome=false; rpUi(); needDraw=true; }
  function rpCamNext(){ const i=RCAM.findIndex(r=>r[0]===RPL.cam), c=RCAM[(i+1)%RCAM.length]; rpSetCam(c[0]); toast(c[1]+" "+c[2]); }
  function rpStep(dt){ const R=RPL.R; if(!R) return; let d=RPL.play?dt*RPL.spd:0;
    if(RPV.on) d=Math.max(0,Math.min(RPV.T1,RPV.T0+(performance.now()-RPV.w0)/1000*(RPV.ts||1))-RPL.T); // 動画の 間は 本当の 時間で（重い 端末でも 動画の 長さが くるわない）
    if(d>0){ RPL.T+=d; const end=RPV.on?RPV.T1:R.dur; if(RPL.T>=end){ RPL.T=end; if(RPV.on){ rpApply(0); rpCamStep(0); rpvStop(); return; } RPL.play=false; rpBarVis(true); rpUi(); } }
    rpApply(d); rpCamStep(d); frHudUpd(dt); frMiniTick(dt); rpUiTick(); }
  function rpSeekTo(T,full,keep){ const R=RPL.R; if(!R) return; RPL.T=Math.max(0,Math.min(R.dur,T)); RPL.i=rpFind(R,R.t0+RPL.T); const o=RPL.i*RN;
    if(full) rpTrackBuild(RPL.i); else { frTrackReset(); RPL.tl=null; } RPL.pf=R.a[o+44]; RPL.v0=R.a[o+12];
    rpApply(0); if(!keep){ FR.ch=FR.h; FR.chv=0; baseOK=false; RPL.tv=null; } SND.stop(); rpCamStep(0); rpUiTick(); needDraw=true; }
  const rpSeekBy=s=>{ if(RPL.R&&!RPV.on) rpSeekTo(RPL.T+s,true); };
  function rpToggle(){ const R=RPL.R; if(!R||RPV.on) return; if(!RPL.play&&RPL.T>=R.dur-.05) rpSeekTo(R.live?rpStartT(R):0,true); RPL.play=!RPL.play; rpUi(); }
  // フリーランの 間に 見る ときは、いまの すべりを とっておいて、閉じたら その まま つづける
  function frSnap(){ const c=o=>o&&typeof o==="object"?Object.assign({},o):o;
    return {F:Object.assign({},FR,{crash:c(FR.crash),jib:c(FR.jib),sk:c(FR.sk),pv:c(FR.pv),pa:c(FR.pa),ramp:c(FR.ramp),hist:FR.hist.map(p=>p.slice()),tl:FR.tl&&FR.tl.slice()}),K:Object.assign({},TRK),skS:frSkS,py:frPy,tp:frTP.slice(),th:frTHead,tpr:frTPrev&&frTPrev.map(r=>r.slice()),tv:frTMesh.visible,cpP:frCpP,cpd:frCpd}; }
  function frRestore(S){ Object.assign(FR,S.F); FR.sx=FR.sy=0; Object.assign(TRK,S.K); frSkS=S.skS; frPy=S.py; frTP.set(S.tp); frTHead=S.th; frTPrev=S.tpr; frTA.clearUpdateRanges(); frTA.needsUpdate=true; frTAll=true; frTMesh.visible=S.tv; frCpP=S.cpP; frCpd=S.cpd;
    baseOK=false; lookYaw=lookPitch=0; lookHome=false; frStick.hidden=!!FR.sk; frSkip.hidden=!FR.sk; frCtlBox.hidden=!frTiltOK; frMini.hidden=false; miniT=0; frPlT=0; frWhereS=""; needDraw=true; }
  function rpOpen(R,o){ if(RPL.on||!R||R.n<2) return false; o=o||{}; if(FR.on&&(FR.lift||frPkOn)) return false; frTapEnd(true); if(ed.on) edEnd();
    RPL.live=FR.on; RPL.g0={gear,arm:armIdx,bd:bdIdx,cam:camIdx}; RPL.snap=null; RPL.view=null;
    if(RPL.live) RPL.snap=frSnap();
    else { RPL.view={p:camera.position.clone(),t:controls.target.clone()}; RPL.boot=true; frStart({x:R.a[1],z:R.a[3],h:R.a[11]},true); if(!FR.on){ RPL.boot=false; RPL.g0=null; return false; } if(rpPkFull){ FR.wasFull=false; rpPkFull=false; } } // 一覧の ために 全画面に した ときは 閉じたら もどす
    if(fpSave.t) fpFlush(); if(chSave.t) chFlush(); RPL.adj={}; RPL.fp0=[fpTilt,fpWide]; chTw=null; rpBarVis(true); // 動かした カメラは この リプレイの 間だけ
    RPL.on=true; RPL.R=R; RPL.spd=1; RPL.play=true; RPL.i=0; RPL.tl=null; RPL.tv=null; frStickUp(); frKeys.clear(); SND.stop();
    frBox.classList.add("rp"); rpBar.hidden=false; clearTimeout(frHelp.tm); frHelp.classList.add("gone");
    rpSetCam(RPL.cam); rpSeekTo(o.t!=null?o.t:R.live?rpStartT(R):0,true,!RPL.live); rpUi(); needDraw=true; try{ rpPlayB.focus({preventScroll:true}); }catch(e){} rpTip(); return true; } // 地図から 見る ときは いまの 所から すっと 近づく。すべって いる 間は さいごの すべりから、一覧からは はじめから
  function rpEnd(){ if(!RPL.on) return; if(RPV.on) rpvCancel(true); RPL.on=false; RPL.R=null; RPL.fov=0; RPL.drag=false; rpPkClose(); frBox.classList.remove("rp","rpv","rphide"); RPL.hide=false; if(RPL.fp0){ fpTilt=RPL.fp0[0]; fpWide=RPL.fp0[1]; RPL.fp0=null; } RPL.adj={}; chTw=null; rpBar.hidden=true; rpRecE.hidden=true; SND.stop();
    const g=RPL.g0; if(g){ rpStyle(g.gear,g.arm,g.bd); camIdx=g.cam; camLabel(); gearLabel(); armLabel(); } RPL.g0=null; lookYaw=lookPitch=0; lookHome=false; baseOK=false; RPL.tv=null; }
  function rpClose(){ if(!RPL.on) return; const live=RPL.live, S=RPL.snap, V=RPL.view; rpEnd();
    if(live&&S) frRestore(S);
    else { frStop(true); riderM.visible=false; clearTimeout(rHide.t); frTrackReset(); if(V){ const dv=V.p.clone().sub(V.t), L=dv.length()||1; flyTo(V.t,L,Math.atan2(dv.z,dv.x),Math.acos(Math.max(-1,Math.min(1,dv.y/L))),700); } }
    RPL.boot=false; RPL.live=false; RPL.snap=null; RPL.view=null; rpBtnUpd(); needDraw=true; }
  function rpLive(){ if(!FR.on||FR.lift||RPL.on||frPkOn) return; const R=rpFromRec(); if(!R){ toast("🎬 まだ 記録が ありません（少し すべってから 押して ください）"); return; } rpOpen(R); }
  // ===== バー（下）=====
  const rpBar=$("#rpBar"), rpPlayB=$("#rpPlay"), rpSeek=$("#rpSeek"), rpTimeE=$("#rpTime"), rpSpdB=$("#rpSpd"), rpCamB=$("#rpCam"), rpSaveB=$("#rpSave"), rpVidB=$("#rpVid"), rpPk=$("#rpPick"), rpPkB=$("#rpPickBody"), rpPkT=$("#rpPickT"), rpRecE=$("#rpRec"), rpRecT=$("#rpRecT"), frRpBtn=$("#frRpBtn"), rpBtn3d=$("#rpBtn3d");
  const rpFmt=s=>{ s=Math.max(0,Math.round(s)); return Math.floor(s/60)+":"+String(s%60).padStart(2,"0"); };
  const rpLab=(b,ic,tx)=>{ let i=b.querySelector(".ic"), s=b.querySelector(".tx"); if(!i||!s){ b.textContent=""; i=document.createElement("i"); i.className="ic"; i.setAttribute("aria-hidden","true"); s=document.createElement("span"); s.className="tx"; b.append(i,s); } if(i.textContent!==ic) i.textContent=ic; if(s.textContent!==tx) s.textContent=tx; };
  function rpUi(){ const R=RPL.R; if(!R) return; const pl=RPL.play&&!RPV.on;
    rpPlayB.textContent=pl?"⏸":"▶"; rpPlayB.setAttribute("aria-label",pl?"止める":"再生"); rpPlayB.title=(pl?"止める":"再生")+"（スペース）";
    rpSpdB.textContent="×"+RPL.spd; rpSpdB.setAttribute("aria-label","速さ ×"+RPL.spd);
    const c=RCAM.find(r=>r[0]===RPL.cam)||RCAM[0]; rpLab(rpCamB,c[1],c[2]); rpCamB.setAttribute("aria-label","カメラ："+c[2]);
    const sv=!!R.id&&!R.auto; rpLab(rpSaveB,sv?"✓":"💾",sv?"保存ずみ":"保存"); rpSaveB.disabled=sv; rpSaveB.setAttribute("aria-label",sv?"保存ずみ（自動では 消えません）":"保存する（自動では 消えなく なります）"); }
  function rpUiTick(){ const R=RPL.R; if(!R) return; if(!RPL.drag){ const v=Math.round(RPL.T/R.dur*1000); if(+rpSeek.value!==v) rpSeek.value=v; }
    const s=rpFmt(RPL.T)+" / "+rpFmt(R.dur); if(rpTimeE.textContent!==s){ rpTimeE.textContent=s; rpSeek.setAttribute("aria-valuetext",rpFmt(RPL.T)+"（ぜんぶで "+rpFmt(R.dur)+"）"); }
    if(RPV.on){ const r=rpFmt(RPL.T-RPV.T0)+" / "+rpFmt(RPV.T1-RPV.T0); if(rpRecT.textContent!==r) rpRecT.textContent=r; }
    if(rpPlayB.textContent!==(RPL.play&&!RPV.on?"⏸":"▶")) rpUi(); }
  rpPlayB.onclick=()=>rpToggle(); rpCamB.onclick=()=>rpCamNext(); $("#rpX").onclick=()=>rpClose();
  rpSpdB.onclick=()=>{ if(RPV.on) return; const i=RSPD.indexOf(RPL.spd); RPL.spd=RSPD[(i+1)%RSPD.length]; rpUi(); };
  rpSeek.addEventListener("input",()=>{ const R=RPL.R; if(!R||RPV.on) return; RPL.drag=true; rpSeekTo(rpSeek.value/1000*R.dur,false); });
  rpSeek.addEventListener("change",()=>{ const R=RPL.R; RPL.drag=false; if(R&&!RPV.on) rpSeekTo(rpSeek.value/1000*R.dur,true); });
  rpSaveB.onclick=async()=>{ const R=RPL.R; if(!R||(R.id&&!R.auto)) return; rpSaveB.disabled=true; await rpSaveR(R); rpUi(); };
  rpVidB.onclick=()=>rpVidSheet(); frRpBtn.onclick=()=>{ rpLive(); frRpBtn.blur(); }; rpBtn3d.onclick=()=>rpPkOpen();
  rpBar.addEventListener("click",e=>{ const b=e.composedPath().find(n=>n.tagName==="BUTTON"); if(b&&e.detail>0&&b!==rpPlayB) b.blur(); }); // 指・マウスで 押した あとは スペースで 止める・再生 に もどす
  // 画面を 1回 タップ：バーと 左上の ボタンを かくす・出す（さいごまで 見ると また 出る）
  function rpBarVis(on){ RPL.hide=!on; frBox.classList.toggle("rphide",!on); }
  function rpBarTap(){ if(!RPL.on||RPV.on) return; rpBarVis(RPL.hide); if(RPL.hide){ const n=store.get("rpHideTip",0)|0; if(n<2){ store.set("rpHideTip",n+1); toast("もう一度 タップすると バーが 出ます"); } } }
  function rpTip(){ const n=store.get("rpTapTip",0)|0; if(n>=2) return; store.set("rpTapTip",n+1); setTimeout(()=>{ if(RPL.on&&!RPV.on) toast("👆 タップ：バーを かくす・出す／なぞる：カメラを 動かす（2本指で 近く・遠く）"); },900); }
  // リプレイで 動かした カメラ（🧭 で もとに）：角度・きょり・見える はば（👀 目線は 上下と はば）。横の 向きは lookHome で
  function rpAdjOff(){ if(!RPL.on||RPV.on) return false; const k=RPL.cam; if(k==="eye") return !!RPL.fp0&&(Math.abs(fpTilt-RPL.fp0[0])>.01||Math.abs(fpWide-RPL.fp0[1])>.01); const A=RPL.adj[k], B=chSet[k]||CH0; return !!A&&(Math.abs(A.t-B.t)>.01||Math.abs(A.z-B.z)>.01||Math.abs(A.w-B.w)>.01); }
  function rpAdjReset(){ const k=RPL.cam; if(k==="eye"){ if(RPL.fp0){ fpTilt=RPL.fp0[0]; fpWide=RPL.fp0[1]; } } else { const A=RPL.adj[k]; if(A) chTw={A,to:chSet[k]||CH0}; } needDraw=true; }
  // キー：スペース＝止める・再生、← →＝5秒、C＝カメラ、Esc＝閉じる（M＝音 は フリーランの まま）。すべる 操作の キーは 止める（ほかの キー・ブラウザの キーは そのまま）
  addEventListener("keydown",e=>{ if(!RPL.on&&rpPk.hidden) return; const t=e.target, k=(e.key||"").toLowerCase();
    if(t&&((t.tagName==="INPUT"&&t.type!=="range")||t.tagName==="TEXTAREA"||t.tagName==="SELECT"||t.isContentEditable)) return; if(e.altKey||e.ctrlKey||e.metaKey) return;
    const stop=()=>{ e.preventDefault(); e.stopImmediatePropagation(); }, pass=()=>e.stopImmediatePropagation(); // pass：ボタンの ふつうの 動きは のこし、すべる 操作には わたさない
    if(!rpPk.hidden){ if(k==="escape"){ stop(); rpPkClose(); } else if(RPL.on) pass(); return; }
    if(k==="escape"){ stop(); if(RPV.on) rpvCancel(); else rpClose(); return; }
    if(k==="m") return;
    const known=k===" "||k==="spacebar"||k==="k"||k==="j"||k==="l"||k==="c"||k==="p"||k==="r"||!!FRK[k];
    if(RPV.on){ if(known) stop(); else pass(); return; } // 動画を 作って いる 間は さわらない
    const btn=t&&t.tagName==="BUTTON"&&t!==rpPlayB;
    if(k==="enter"||((k===" "||k==="spacebar")&&btn)){ pass(); return; }
    if(k===" "||k==="spacebar"||k==="k"){ stop(); if(!e.repeat) rpToggle(); return; }
    if(k==="arrowleft"||k==="j"){ stop(); rpSeekBy(-5); return; } if(k==="arrowright"||k==="l"){ stop(); rpSeekBy(5); return; }
    if(k==="c"){ stop(); if(!e.repeat) rpCamNext(); return; }
    if(known) stop(); else pass(); },true);
  // ===== この 端末に 保存（ブラウザの 中：IndexedDB）=====
  const RDB=(()=>{ let p=null;
    const open=()=>p||(p=new Promise((res,rej)=>{ let q; try{ q=indexedDB.open("tohachi-replay",1); }catch(e){ rej(e); return; }
        q.onupgradeneeded=()=>{ const d=q.result; if(!d.objectStoreNames.contains("meta")) d.createObjectStore("meta",{keyPath:"id"}); if(!d.objectStoreNames.contains("data")) d.createObjectStore("data",{keyPath:"id"}); };
        q.onsuccess=()=>res(q.result); q.onerror=()=>rej(q.error); q.onblocked=()=>rej(new Error("blocked")); }).catch(e=>{ p=null; throw e; }));
    const req=r=>new Promise((res,rej)=>{ r.onsuccess=()=>res(r.result); r.onerror=()=>rej(r.error); });
    const tx=(st,fn)=>open().then(d=>new Promise((res,rej)=>{ const t=d.transaction(st,"readwrite"); t.oncomplete=()=>res(); t.onerror=()=>rej(t.error); t.onabort=()=>rej(t.error||new Error("abort")); fn(t); }));
    const upd=(id,fn)=>{ let out=null; return tx("meta",t=>{ const s=t.objectStore("meta"), r=s.get(id); r.onsuccess=()=>{ const m=r.result; if(m){ fn(m); s.put(m); out=m; } }; }).then(()=>out); }; // 見つからない ときは null
    return { list:()=>open().then(d=>req(d.transaction("meta").objectStore("meta").getAll())).then(a=>a.filter(m=>m&&m.id).sort((x,y)=>(y.at||0)-(x.at||0))),
      get:id=>open().then(d=>req(d.transaction("data").objectStore("data").get(id))),
      put:(m,b)=>tx(["meta","data"],t=>{ t.objectStore("meta").put(m); t.objectStore("data").put({id:m.id,b}); }),
      upd, ren:(id,name)=>upd(id,m=>{ m.name=name; }),
      del:id=>tx(["meta","data"],t=>{ t.objectStore("meta").delete(id); t.objectStore("data").delete(id); }) }; })();
  function rpBtnUpd(){ const on=REC.n>=RP_HZ*2||rpSavedN>0||rpMem.length>0; if(rpBtn3d.hidden===on) rpBtn3d.hidden=!on; }
  function rpCount(){ RDB.list().then(a=>{ rpSavedN=a.length; rpBtnUpd(); }).catch(()=>{}); }
  setTimeout(rpCount,1500);
  // 書く：保存（💾）も 自動も 同じ 形。自動（auto）は さいきんの 5つより 古い ものから けす
  const rpNewId=()=>"r"+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
  function rpWrite(R){ const id=R.id, auto=!!R.auto, name=R.name||(R.name=rpName(R));
    const p=rpQ.then(async()=>{ const [b,z]=await rpZip(rpEnc(R)), m={id,name,at:R.at||Date.now(),dur:R.dur,vmax:R.vmax,n:R.n,gear:R.a[46]&1,ver:1,z,size:b.byteLength}; if(auto) m.auto=1;
      await RDB.put(m,b); if(auto) await rpPrune(); rpCount(); return m; });
    rpQ=p.catch(()=>{}); return p; } // 1つずつ 順番に（同じ すべりを あとから 書きなおす ときも 古い ほうが あとに ならない）
  async function rpPrune(){ const old=(await RDB.list()).filter(m=>m.auto).slice(RP_AUTO); for(const m of old) await RDB.del(m.id);
    if(old.length&&!store.get("rpPruneTold",false)) setTimeout(()=>{ if(document.hidden||FR.on||RPL.on||store.get("rpPruneTold",false)) return; store.set("rpPruneTold",true); toast("🎬 自動で のこした リプレイが 5つを こえたので、いちばん 古い ものを けしました（のこす ときは 💾 保存）"); },2600); }
  // 保存の 形："TRP1"・版・数 の あとに 1つの 値ずつ まとめて（同じような 値が ならぶので 小さく なる）。位置は 32bit、ほかは 16bit・8bit に まるめる。できれば gzip
  const RQ=RF.map(k=>/^(t|x|y|z|px|py|pz)$/.test(k)?["f"]:/^(fl|fl2|gear|arm|bd)$/.test(k)?["u8"]:/^(pipe|jib)$/.test(k)?["i8"]:["i16",/^q[xyzw]$/.test(k)?32767:/^(h|shH)$/.test(k)?10000:k==="v"?500:k==="w"?8000:/^(sx|sy|sk|land|skid)$/.test(k)?32000:k==="ph"?16000:k==="ea"?500:/^(crT|trT|trTT|va)$/.test(k)?1000:10000]);
  function rpEnc(R){ const n=R.n, a=R.a; let L=12; for(const q of RQ) L+=n*(q[0]==="f"?4:q[0]==="i16"?2:1);
    const buf=new ArrayBuffer(L), dv=new DataView(buf); dv.setUint32(0,0x31505254,true); dv.setUint16(4,1,true); dv.setUint16(6,RN,true); dv.setUint32(8,n,true); let p=12;
    RQ.forEach((q,f)=>{ const t=q[0], s=q[1]; for(let i=0;i<n;i++){ const v=a[i*RN+f];
        if(t==="f"){ dv.setFloat32(p,v,true); p+=4; } else if(t==="i16"){ dv.setInt16(p,Math.max(-32767,Math.min(32767,Math.round(v*s)))||0,true); p+=2; } else if(t==="u8"){ dv.setUint8(p,Math.max(0,Math.min(255,v|0))); p++; } else { dv.setInt8(p,Math.max(-128,Math.min(127,v|0))); p++; } } });
    return buf; }
  function rpDec(buf){ const dv=new DataView(buf); if(buf.byteLength<12||dv.getUint32(0,true)!==0x31505254||dv.getUint16(6,true)!==RN) throw new Error("bad"); const n=dv.getUint32(8,true); if(n<2||n>RP_MAX+RP_HZ*60) throw new Error("bad");
    const a=new Float32Array(n*RN); let p=12;
    RQ.forEach((q,f)=>{ const t=q[0], s=q[1]; for(let i=0;i<n;i++){ let v; if(t==="f"){ v=dv.getFloat32(p,true); p+=4; } else if(t==="i16"){ v=dv.getInt16(p,true)/s; p+=2; } else if(t==="u8"){ v=dv.getUint8(p); p++; } else { v=dv.getInt8(p); p++; } a[i*RN+f]=Number.isFinite(v)?v:0; } });
    for(let i=1;i<n;i++) if(!(a[i*RN]>=a[(i-1)*RN])) throw new Error("bad"); return {a,n}; }
  async function rpZip(buf){ try{ if(typeof CompressionStream!=="function") return [buf,0]; const s=new Blob([buf]).stream().pipeThrough(new CompressionStream("gzip")); return [await new Response(s).arrayBuffer(),1]; }catch(e){ return [buf,0]; } }
  async function rpUnzip(buf,z){ if(!z) return buf; const s=new Blob([buf]).stream().pipeThrough(new DecompressionStream("gzip")); return await new Response(s).arrayBuffer(); }
  function rpPlaceAt(X,Z){ const px=X/M+W2, py=Z/M+H2; let best=null, b2=(40/M)**2;
    for(const id in courseObj){ const sp=courseObj[id].sp; if(!sp) continue; for(let k=0;k<sp.length-1;k++){ const ax=sp[k][0], ay=sp[k][1], dx=sp[k+1][0]-ax, dy=sp[k+1][1]-ay, l2=dx*dx+dy*dy||1e-9, t=Math.max(0,Math.min(1,((px-ax)*dx+(py-ay)*dy)/l2)), ex=px-ax-t*dx, ey=py-ay-t*dy, e=ex*ex+ey*ey; if(e<b2){ b2=e; best=id; } } }
    if(best){ const f=findItem(best), my=PAGE.MY3D.find(c=>c.id===best); return f?f.item.name:my?my.name:""; }
    return EXTon&&(px<0||py<0||px>G.w||py>G.h)?xArea(px,py)||"":""; }
  const rpDate=t=>{ const d=new Date(t||Date.now()); return `${d.getMonth()+1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2,"0")}`; };
  function rpName(R){ const at=R.at||Date.now(), p=rpPlaceAt(R.a[1],R.a[3]); return (rpDate(at)+(p?" "+p:"")).slice(0,40); }
  // 💾 保存：自動で 消えない ように する（自動で のこした ものは しるしを かえる だけ。すべって いる 途中なら 終わった ときに ぜんぶ 書きなおす）
  async function rpSaveR(R){ if(!R||(R.id&&!R.auto)) return null; const had=!!R.id, live=!had&&!!R.live&&REC.n>0&&REC.at===R.at;
    try{ let m;
      if(had){ m=await RDB.upd(R.id,x=>{ delete x.auto; }); if(!m) throw new Error("gone"); R.auto=false; R.name=m.name; }
      else { R.name=R.name||rpName(R); R.id=live?(REC.sid||(REC.sid=rpNewId())):rpNewId(); R.auto=false; if(live){ REC.keep=true; REC.name=R.name; }
        m=await rpWrite(R); if(R.mem){ R.mem=false; rpMem=rpMem.filter(x=>x!==R); rpBtnUpd(); } }
      toast("💾 保存しました：「"+m.name+"」（自動では 消えません。地図の 下の 🎬 から 見られます）"); return m; }
    catch(e){ if(!had){ if(live&&REC.sid===R.id) REC.keep=false; R.id=null; } toast("保存できませんでした"+(e&&e.name==="QuotaExceededError"?"（この 端末の 空きが たりません）":"（この 画面では 保存が 使えない ことが あります）")); return null; } }
  // ===== 一覧・動画の シート（下から）=====
  let rpPkBack=null, rpPkFull=false; // rpPkFull：一覧の ために 全画面に した（見ないで 閉じたら もどす）
  function rpSheet(t,fn){ rpPkT.textContent=t; rpPkB.textContent=""; fn(rpPkB); if(rpPk.hidden){ rpPkBack=document.activeElement; rpPk.hidden=false; } rpPkB.scrollTop=0; try{ $("#rpPickX").focus({preventScroll:true}); }catch(e){} needDraw=true; }
  function rpPkClose(play){ if(rpPk.hidden) return; rpPk.hidden=true; if(!play) rpPkUnfull(); const b=rpPkBack; rpPkBack=null; if(b&&b.isConnected&&b.focus) try{ b.focus({preventScroll:true}); }catch(e){} }
  function rpPkUnfull(){ if(rpPkFull&&!FR.on&&PAGE.full3d) setFull3d(false); rpPkFull=false; }
  $("#rpPickX").onclick=()=>rpPkClose(); rpPk.addEventListener("click",e=>{ if(e.target===rpPk) rpPkClose(); });
  const rpEl=(tag,cls,txt)=>{ const e=document.createElement(tag); if(cls) e.className=cls; if(txt!=null) e.textContent=txt; return e; };
  function rpPkOpen(){ if(RPL.on||FR.on) return; if(frPkOn) frPkClose(true); frTapEnd(true); if(ed.on) edEnd(); if(!PAGE.full3d){ rpPkFull=true; setFull3d(true); } rpSheet("🎬 リプレイ",rpListBuild); } // 広い 画面で えらぶ
  // 一覧：上に 🕘 さいきんの すべり（自動で のこした もの。5つまで）、下に 💾 保存した もの（自動では 消えない）
  async function rpListBuild(B){ const sec=t=>{ B.append(rpEl("p","frp-sec",t)); const l=rpEl("div","rp-list"); B.append(l); return l; };
    const l1=sec("🕘 さいきんの すべり（自動で "+RP_AUTO+"つまで）"), wait=rpEl("p","rp-note","読みこみ中…"); l1.append(wait);
    const l2=sec("💾 保存した リプレイ（自動では 消えません）");
    B.append(rpEl("p","rp-note","フリーランを 1回 終わる ごとに 1つの リプレイに なります。さいきんの "+RP_AUTO+"つは 自動で のこり、それより 古い ものから 消えます。のこしたい ものは 💾 で 保存して ください。"));
    B.append(rpEl("p","rp-note","保存は この 端末（ブラウザ）の 中だけです。リプレイの 🎞 動画 で 動画に すると、スマホの 写真や LINE などに 送れます。"));
    await rpQ; let list=null; try{ list=await RDB.list(); }catch(e){} // 終わった ばかりの すべりを 書き終わってから
    if(!B.isConnected||rpPk.hidden) return; wait.remove(); if(list){ rpSavedN=list.length; rpBtnUpd(); }
    const au=list?list.filter(m=>m.auto):[], kp=list?list.filter(m=>!m.auto):[];
    rpMem.forEach(R=>l1.append(rpRow({mem:true,R,name:R.name||(R.name=rpName(R)),dur:R.dur,vmax:R.vmax,at:R.at,gear:R.a[46]&1}))); au.forEach(m=>l1.append(rpRow(m)));
    if(rpMem.length) l1.append(rpEl("p","rp-note","この 画面では 保存が 使えないので、この ページを 閉じると 消えます。"));
    else if(!au.length) l1.append(rpEl("p","rp-note","まだ ありません。フリーランを 終わると ここに 入ります。"));
    if(!list) l2.append(rpEl("p","rp-note","この 画面では 保存が 使えません（プライベート モードなどでは 使えない ことが あります）"));
    else if(!kp.length) l2.append(rpEl("p","rp-note","まだ ありません。上の 💾 や リプレイの 💾 保存 で ここに 入ります。"));
    kp.forEach(m=>l2.append(rpRow(m))); }
  function rpRow(m){ const tmp=!!(m.auto||m.mem), r=rpEl("div","rp-item"), meta=rpEl("div","rp-meta"), nm=rpEl("b","rp-nm",m.name);
    meta.append(nm,rpEl("span","rp-sub",(m.gear===1?"🏂 ":"🎿 ")+rpFmt(m.dur)+"・最高 "+Math.round((m.vmax||0)*3.6)+" km/h"+(tmp?"":"・"+rpDate(m.at)))); r.append(meta);
    const btn=(t,cls,lab,fn)=>{ const b=rpEl("button",cls,t); b.type="button"; b.setAttribute("aria-label",lab); b.title=lab; b.onclick=fn; r.append(b); return b; };
    btn("▶","go","「"+m.name+"」を 見る",()=>rpPlayItem(m));
    if(tmp){ const b=btn("💾","","「"+m.name+"」を 保存する（自動では 消えなく なります）",async()=>{ b.disabled=true; if(await rpSaveR(m.mem?m.R:m)) rpSheet("🎬 リプレイ",rpListBuild); else b.disabled=false; }); }
    else btn("✏","","名前を かえる",()=>rpRename(r,m,nm));
    if(!m.mem){ const del=btn("🗑","","けす",()=>{
        if(del.dataset.ok!=="1"){ del.dataset.ok="1"; del.textContent="けす？"; del.classList.add("warn"); clearTimeout(del.tm); del.tm=setTimeout(()=>{ del.dataset.ok=""; del.textContent="🗑"; del.classList.remove("warn"); },3000); return; }
        RDB.del(m.id).then(()=>{ rpSavedN=Math.max(0,rpSavedN-1); if(REC.sid===m.id){ REC.sid=null; REC.keep=false; } rpBtnUpd(); r.remove(); toast("🗑 けしました"); }).catch(()=>toast("けせませんでした")); }); }
    return r; }
  function rpRename(r,m,nm){ if(r.querySelector("input")) return; const inp=rpEl("input","rp-in"); inp.type="text"; inp.maxLength=40; inp.value=m.name; inp.setAttribute("aria-label","リプレイの 名前"); nm.replaceWith(inp); try{ inp.focus(); inp.select(); }catch(e){}
    let fin=false; const done=ok=>{ if(fin||!inp.isConnected) return; fin=true; const v=inp.value.trim().slice(0,40); if(ok&&v&&v!==m.name){ m.name=v; RDB.ren(m.id,v).then(()=>toast("✏ 名前を かえました")).catch(()=>toast("かえられませんでした")); } nm.textContent=m.name; inp.replaceWith(nm); };
    inp.addEventListener("keydown",e=>{ if(e.key==="Enter"){ e.preventDefault(); done(true); } else if(e.key==="Escape"){ e.preventDefault(); e.stopPropagation(); done(false); } }); inp.addEventListener("blur",()=>done(true)); }
  async function rpPlayItem(m){ const go=R=>{ rpPkClose(true); if(!rpOpen(R)) rpPkUnfull(); };
    if(m.mem){ go(m.R); return; }
    try{ const d=await RDB.get(m.id); if(!d||!d.b) throw 0; const {a,n}=rpDec(await rpUnzip(d.b,m.z)); go(rpMake(a,n,{id:m.id,at:m.at,name:m.name,auto:!!m.auto})); }
    catch(e){ toast("この リプレイは 読みこめませんでした"); } }
  // ===== 動画に する：見て いる 画面（3Dの 絵＋速さ）を その まま 録画（MediaRecorder）。mp4（できなければ webm）=====
  const RPV={on:false,blob:null,skip:new Set()}; // skip：絵が 入らなかった 形式（この ページの 間は つかわない）
  function rpvMime(au){ const MR=window.MediaRecorder; if(!MR||typeof MR.isTypeSupported!=="function"||!HTMLCanvasElement.prototype.captureStream) return null;
    const L=au?[["video/mp4;codecs=avc1,mp4a.40.2","mp4"],["video/mp4;codecs=avc1.42E01F,mp4a.40.2","mp4"],["video/mp4;codecs=avc1,opus","mp4"],["video/mp4;codecs=avc1.42E01F,opus","mp4"],["video/mp4","mp4"],["video/webm;codecs=vp9,opus","webm"],["video/webm;codecs=vp8,opus","webm"],["video/webm","webm"]]:[["video/mp4;codecs=avc1","mp4"],["video/mp4;codecs=avc1.42E01F","mp4"],["video/mp4","mp4"],["video/webm;codecs=vp9","webm"],["video/webm;codecs=vp8","webm"],["video/webm","webm"]]; // H.264 を 先に（ただの video/mp4 は Chrome では VP9 に なる）
    for(const m of L) try{ if(RPV.skip.has(rpvFam(m[0]))) continue; if(MR.isTypeSupported(m[0])) return m; }catch(e){} return null; }
  const rpvFam=m=>/avc1/.test(m)?"avc1":m; // H.264 が だめなら H.264 は ぜんぶ さける
  let rpDlP=null; const rpDl=()=>rpDlP||(rpDlP=(async()=>{ try{ const C=window.claude; if(!C||typeof C.use!=="function") return null; return await C.use("downloads"); }catch(e){ return null; } })());
  function rpSegEnd(R,T){ const a=R.a; let k=rpFind(R,R.t0+T)+1; while(k<R.n&&!(a[k*RN+44]&8)) k++; return a[(k-1)*RN]-R.t0; }
  function rpVidSheet(){ const R=RPL.R; if(!R||RPV.on) return; RPL.play=false; rpUi(); rpDl();
    rpSheet("🎞 動画に する",B=>{ const mm=rpvMime(SND.on());
      if(RPV.blob&&RPV.R===R) rpVidDone(B,RPV.blob);
      if(!mm){ B.append(rpEl("p","rp-note","この ブラウザでは 動画を 作れません（Chrome・Safari の 新しい 版で ためして ください）。")); return; }
      const c=RCAM.find(r=>r[0]===RPL.cam)||RCAM[0];
      B.append(rpEl("p","rp-note","いまの カメラ（"+c[1]+" "+c[2]+"）の まま、見えて いる とおりに 動画に します。作る 間は 再生と 同じ 時間が かかります（最長 3分。この 画面の まま お待ち ください）。"+(SND.on()?"すべる 音も 入ります。":"音は 入りません（🔊 を オンに すると 入ります）。")));
      const L=rpEl("div","rp-vbtns"); B.append(L);
      const go=(t,T0,T1,main)=>{ T1=Math.min(T1,T0+180); if(T1-T0<1) return; const b=rpEl("button",main?"frp-go":"rp-b2",t+"（"+rpFmt(T1-T0)+"）"); b.type="button"; b.onclick=()=>{ rpPkClose(); rpvStart(T0,T1); }; L.append(b); };
      if(R.seg.length>1){ const si=R.seg.filter(i=>R.a[i*RN]-R.t0<=RPL.T+.01).pop()||0, s0=R.a[si*RN]-R.t0; go("▶ この すべりを 動画に",s0,rpSegEnd(R,s0),true); }
      else go("▶ はじめから 動画に",0,R.dur,true);
      if(RPL.T>1&&R.dur-RPL.T>1) go("▶ いまの 所から",RPL.T,R.dur,false);
      if(R.seg.length>1) go("▶ ぜんぶ（はじめから）",0,R.dur,false);
      B.append(rpEl("p","rp-note",mm[1]==="mp4"?"できる 動画：mp4（iPhone・Android の 写真や LINE で 見られます）":"できる 動画：webm（パソコンの Chrome などで 見られます。iPhone では 見られない ことが あります）")); }); }
  function rpVidDone(B,b){ const box=rpEl("div","rp-done"), mb=b.size/1048576, sz=mb>=10?Math.round(mb)+"MB":mb.toFixed(1)+"MB";
    box.append(rpEl("p","rp-ok","✅ 動画が できました（"+(RPV.ext||"")+"・"+sz+"）")); const L=rpEl("div","rp-vbtns"); box.append(L);
    const sv=rpEl("button","frp-go","💾 保存する"); sv.type="button"; sv.onclick=()=>rpvSave(b); L.append(sv);
    let f=null; try{ f=new File([b],rpvName(),{type:b.type}); }catch(e){}
    if(f&&navigator.canShare&&navigator.share){ let ok=false; try{ ok=navigator.canShare({files:[f]}); }catch(e){} if(ok){ const sh=rpEl("button","rp-b2","📤 送る（LINE・写真 など）"); sh.type="button"; sh.onclick=async()=>{ try{ await navigator.share({files:[f],title:"スキーの リプレイ"}); }catch(e){ if(!(e&&e.name==="AbortError")) toast("送れませんでした。💾 保存 から ためして ください"); } }; L.append(sh); } }
    B.append(box); }
  function rpvName(){ const d=new Date(), p=n=>String(n).padStart(2,"0"); return `tohachi-replay-${d.getFullYear()}${p(d.getMonth()+1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.${RPV.ext||"mp4"}`; }
  async function rpvSave(b){ const fn=rpvName(), dl=await rpDl();
    if(dl){ try{ const r=await dl.save({filename:fn,data:b}); if(r&&r.status==="saved") toast("💾 動画を 保存しました"); return; }
      catch(e){ const c=e&&e.code; if(c==="declined") return; if(c==="rate_limited"){ toast("少し 待って もう一度 押して ください"); return; }
        if(c==="too_large"){ toast("動画が 大きすぎて 保存できません（短く して ください）"); return; } if(c==="host_unavailable"){ toast("この アプリでは 保存できません。ブラウザか パソコンで 開いて ください"); return; }
        if(c==="rejected_extension"||c==="extension_not_enabled"){ toast("この 画面では "+(RPV.ext||"動画")+" を 保存できません"); return; } } }
    try{ const u=URL.createObjectURL(b), a=document.createElement("a"); a.href=u; a.download=fn; a.rel="noopener"; document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(u),60000); toast("💾 ダウンロードを はじめました"); }catch(e){ toast("保存できませんでした"); } }
  function rpvStart(T0,T1){ const R=RPL.R; if(!R||RPV.on) return; const src=renderer.domElement; let as=null; try{ if(SND.on()){ SND.wake(); as=SND.cap(); } }catch(e){ as=null; }
    const mm=rpvMime(!!as); if(!mm){ toast("この ブラウザでは 動画を 作れません"); return; }
    const k=Math.min(1,1280/Math.max(src.width,src.height)), w=Math.max(2,Math.round(src.width*k/2)*2), h=Math.max(2,Math.round(src.height*k/2)*2), cv=document.createElement("canvas"); cv.width=w; cv.height=h;
    let rec; try{ const tr=[...cv.captureStream().getVideoTracks()]; if(as) tr.push(...as.getAudioTracks()); rec=new MediaRecorder(new MediaStream(tr),{mimeType:mm[0],videoBitsPerSecond:Math.round(Math.max(2e6,Math.min(5e6,w*h*3.5)))}); }
    catch(e){ toast("動画を はじめられませんでした"); return; }
    Object.assign(RPV,{on:true,rec,cv,cx:cv.getContext("2d"),chunks:[],mime:mm[0],ext:mm[1],T0,T1,cancel:false,blob:null,R});
    rec.ondataavailable=e=>{ if(e.data&&e.data.size) RPV.chunks.push(e.data); }; rec.onstop=rpvDone; rec.onerror=()=>{ RPV.cancel=true; toast("動画の とちゅうで エラーに なりました"); rpvStop(); };
    frBox.classList.add("rpv"); rpRecE.hidden=false; RPL.spd=1; rpSeekTo(T0,true); RPL.play=true; rpUi(); RPV.w0=RPV.nt=performance.now();
    try{ rec.start(1000); }catch(e){ RPV.cancel=true; rpvStop(); toast("動画を はじめられませんでした"); } }
  function rpvFrame(){ const cv=RPV.cv, x=RPV.cx; if(!cv||!x) return; const now=performance.now(); if(now<RPV.nt-4) return; RPV.nt=Math.max(RPV.nt+1000/30,now); try{ x.drawImage(renderer.domElement,0,0,cv.width,cv.height); }catch(e){ return; }
    const s=Math.max(.55,Math.min(cv.width,cv.height)/400), kmh=String(Math.round(FR.v*3.6)), F="system-ui,-apple-system,'Hiragino Sans','Noto Sans JP',sans-serif", rr=(X,Y,W,H,r)=>{ x.beginPath(); if(x.roundRect) x.roundRect(X,Y,W,H,r); else x.rect(X,Y,W,H); };
    x.save(); x.textBaseline="alphabetic"; x.font=`800 ${Math.round(28*s)}px ${F}`; const w1=x.measureText(kmh).width; x.font=`700 ${Math.round(11*s)}px ${F}`; const w2=x.measureText("km/h").width;
    const pad=10*s, bh=40*s, bx=12*s, by=cv.height-12*s-bh; x.fillStyle="rgba(12,24,40,.6)"; rr(bx,by,w1+w2+pad*2+4*s,bh,13*s); x.fill();
    x.fillStyle="#fff"; x.font=`800 ${Math.round(28*s)}px ${F}`; x.fillText(kmh,bx+pad,by+bh-10*s); x.globalAlpha=.85; x.font=`700 ${Math.round(11*s)}px ${F}`; x.fillText("km/h",bx+pad+w1+4*s,by+bh-11*s); x.globalAlpha=1;
    const wh=frWhereS; if(wh){ const ww=Math.min(cv.width-24*s,x.measureText(wh).width+18*s), wy=by-30*s; x.fillStyle="rgba(12,24,40,.6)"; rr(bx,wy,ww,22*s,11*s); x.fill(); x.fillStyle="#fff"; x.fillText(wh,bx+9*s,wy+15*s,ww-18*s); }
    x.restore(); }
  function rpvStop(){ if(!RPV.on) return; RPV.on=false; RPL.play=false; frBox.classList.remove("rpv"); rpRecE.hidden=true; const r=RPV.rec; try{ if(r&&r.state!=="inactive") r.stop(); else rpvDone(); }catch(e){ rpvDone(); } if(RPL.on) rpUi(); }
  function rpvCancel(quiet){ if(!RPV.on) return; RPV.cancel=true; rpvStop(); if(!quiet) toast("🎞 動画を やめました"); }
  function rpvDone(){ const ch=RPV.chunks||[], cx=RPV.cancel, mm=RPV.mime; RPV.chunks=[]; RPV.rec=null; RPV.cv=RPV.cx=null; RPV.cancel=false; if(cx) return; if(!ch.length){ rpvBad(mm); return; }
    const b=new Blob(ch,{type:mm.split(";")[0]}); RPV.blob=b; if(RPL.on&&RPL.R===RPV.R) rpSheet("🎞 動画に する",B=>rpVidDone(B,b));
    rpvCheck(b).then(ok=>{ if(ok||RPV.blob!==b) return; RPV.blob=null; rpvBad(mm); }); }
  // できた 動画に 絵が あるか（音だけ に なる 端末が あった ときの ため）。わからない ときは よしと する
  function rpvCheck(b){ return new Promise(res=>{ let u=null, v=null, tm=0, fin=false; const end=ok=>{ if(fin) return; fin=true; clearTimeout(tm); try{ v.removeAttribute("src"); v.load(); }catch(e){} if(u) URL.revokeObjectURL(u); res(ok); };
    try{ v=document.createElement("video"); v.muted=true; v.playsInline=true; v.preload="metadata"; u=URL.createObjectURL(b); v.onloadedmetadata=()=>end(v.videoWidth>0); v.onerror=()=>end(true); tm=setTimeout(()=>end(true),4000); v.src=u; }catch(e){ end(true); } }); }
  function rpvBad(mm){ if(mm) RPV.skip.add(rpvFam(mm)); const nx=rpvMime(SND.on()); if(!(RPL.on&&RPL.R===RPV.R)){ toast("動画が うまく 作れませんでした"); return; }
    rpSheet("🎞 動画に する",B=>{ B.append(rpEl("p","rp-note","⚠️ 動画が うまく 作れませんでした（絵が 入って いませんでした）。"));
      if(!nx){ B.append(rpEl("p","rp-note","この ブラウザでは 動画を 作れないようです。")); return; }
      const L=rpEl("div","rp-vbtns"), b=rpEl("button","frp-go","▶ 形式を かえて もう一度（"+nx[1]+"・"+rpFmt(RPV.T1-RPV.T0)+"）"); b.type="button"; b.onclick=()=>{ rpPkClose(); rpvStart(RPV.T0,RPV.T1); }; L.append(b); B.append(L); }); }
  $("#rpRecX").onclick=()=>rpvCancel();
  document.addEventListener("visibilitychange",()=>{ if(document.hidden&&RPV.on){ rpvCancel(true); toast("画面を はなれたので 動画を やめました"); } });
  if(/[?&]dbg3d/.test(location.search)) window.__rp={REC,RPL,RPV,RF,live:()=>rpLive(),open:R=>rpOpen(R),close:()=>rpClose(),seek:t=>rpSeekTo(t,true),cam:c=>rpSetCam(c),toggle:()=>rpToggle(),spd:s=>{ RPL.spd=s; rpUi(); },fromRec:()=>rpFromRec(),
    enc:R=>rpEnc(R),dec:b=>rpDec(b),zip:b=>rpZip(b),unzip:(b,z)=>rpUnzip(b,z),save:R=>rpSaveR(R),list:()=>RDB.list(),del:id=>RDB.del(id),q:()=>rpQ,mem:()=>rpMem.length,cnt:()=>rpSavedN,ses:()=>({sid:REC.sid,keep:REC.keep,name:REC.name,n:REC.n,at:REC.at}),play:m=>rpPlayItem(m),pick:()=>rpPkOpen(),vid:(a,b)=>rpvStart(a,b),vstop:()=>rpvStop(),mime:a=>rpvMime(a),tap:()=>rpBarTap(),front:()=>frontBtn.click(),
    st:()=>({hide:RPL.hide,adj:JSON.parse(JSON.stringify(RPL.adj)),fp:[+fpTilt.toFixed(3),+fpWide.toFixed(3)],ly:+lookYaw.toFixed(3),cfov:+camera.fov.toFixed(2),front:!frontBtn.hidden,on:RPL.on,T:+RPL.T.toFixed(3),dur:RPL.R&&+RPL.R.dur.toFixed(3),i:RPL.i,cam:RPL.cam,play:RPL.play,spd:RPL.spd,n:REC.n,live:RPL.live,boot:RPL.boot,fov:RPL.fov,camIdx,gear,FR:{x:FR.x,z:FR.z,v:FR.v,h:FR.h,air:FR.air,crash:!!FR.crash,on:FR.on,hold:FR.hold},vid:RPV.on,blob:RPV.blob&&RPV.blob.size,ext:RPV.ext})};
  if(/[?&]dbg3d/.test(location.search)) window.__fr={FR,TRK,AIRC,gpPoll:dt=>gpPoll(dt||1/60),gp:()=>({ok:GP.ok,act:GP.act,seen:GP.seen,lk:GP.lk,cir:GP.cir,cam:camIdx,ly:+lookYaw.toFixed(3),fpt:+fpTilt.toFixed(3),pk:frPkOn,rpl:RPL.on,rcam:RPL.cam,play:!!RPL.play,T:+(RPL.T||0).toFixed(2)}),snd:SND,sk:()=>({L:SKG.L,h:SKG.h,a:skW(0,0),b:skW(SKG.L,0),y0:skY(0),y1:skY(SKG.L),on:FR.sk&&Object.assign({},FR.sk),F:SKG.F.length,C:SKG.C.map(c=>c.slice())}),skW:(u,v)=>skW(u,v),skY:u=>skY(u),skHit:(x,z)=>skHit(x,z),skLoc:(x,z)=>skLoc(x,z),ch:()=>({set:JSON.parse(JSON.stringify(chSet)),cur:chCur()&&Object.assign({},chCur()),ly:lookYaw,lh:lookHome,cam:CAMS[camIdx][0],fov:camera.fov,cp:camera.position.toArray(),tg:controls.target.toArray(),fp:[fpTilt,fpWide]}),trick:()=>frTrick(),swh:()=>frSwitch(),airLeft:()=>frAirLeft(),sim:sec=>{ for(let t=0;t<sec;t+=1/60) frStep(1/60); return {x:FR.x,z:FR.z,v:FR.v,h:FR.h,crash:!!FR.crash,lift:FR.lift&&FR.lift.Lf.id}; },start:frStart,stop:frStop,jump:frJump,hit:frHit,board:id=>frBoard(liftObj[id]),top:id=>frTopOf(liftObj[id]),st:id=>{ const o=liftObj[id]; return o&&(o.frS||frStOf(o)); },
    tp:(x,z,h)=>{ FR.x=x; FR.z=z; FR.y=hTop(x,z); FR.ramp=null; FR.jib=null; FR.pa=null; FR.pv=null; FR.pipe=null; if(h!=null) FR.h=h; FR.v=0; FR.w=0; FR.air=false; FR.crash=null; FR.hold=false; FR.armed=!frStation(x,z); baseOK=false; frTrackBreak(); FR.hist.length=0; rpCut(); },
    cs:id=>frCourseStart(id), from:k=>frFromSt(k), nm:k=>frNm(k), go:k=>frGo(k), place:()=>{ frPlT=0; return frPlace(); }, pkKeys:()=>{ frPkBuild(""); return [...frPkB.querySelectorAll("button[data-k]")].map(b=>b.dataset.k); }, tw:id=>liftObj[id]&&liftObj[id].tw, lo:id=>liftObj[id], ramps:()=>jmpCur.map(r=>({x:r.x,z:r.z,h:r.h,L:r.J.L,H:r.J.H,W:r.J.W})), ramp:()=>FR.ramp&&{u:FR.ramp.u}, park:()=>pkCur.map(p=>({t:p.t,zs:p.zs,x:p.x,z:p.z,h:p.h,L:p.L,W:p.W})), jibs:()=>jibCur.map(o=>({t:o.t,x:o.x,z:o.z,sx:o.sx,sz:o.sz,h:o.h,Lj:o.q.Lj,Lr:o.q.Lr,tol:o.tol})), pipes:()=>pipeCur.map(o=>({x:o.x,z:o.z,h:o.h,L:o.L,H:o.H,lip:pipeLip(o,1)})), jib:()=>FR.jib&&{t:FR.jib.o.t,u:FR.jib.u,st:FR.jib.st,off:FR.jib.off}, pa:()=>FR.pa&&{t:FR.pa.t,T:FR.pa.T,sd:FR.pa.sd}, pipe:()=>!!FR.pipe, pv:()=>FR.pv&&{va:FR.pv.va,wc:FR.pv.wc}, htop:(x,z)=>hTop(x,z), pat:(x,z)=>{ const p=pipeAt(x,z); return p&&{u:p.u,v:p.v,d:p.d,w:p.w,y:p.y,gu:p.gu,gv:p.gv,lip:p.lip,out:p.out}; }, signs:()=>signG.visible, hat:(x,z)=>hAt(x,z), gb:id=>{ const o=liftObj[id]; if(!o) return null; const p=P3(o.b[0],o.b[1],0); return [p.x,p.y,p.z]; }, lifts:()=>lifts.map(o=>o.Lf.id), camx:()=>({p:camera.position.toArray(),t:controls.target.toArray(),u:camera.up.toArray(),fov:camera.fov,ly:lookYaw,lh:lookHome,tw:!!yawTw,fo:follow}),cam:()=>({up:camera.up.toArray().map(v=>+v.toFixed(4)),c:camera.position.toArray().map(v=>+v.toFixed(1)),t:controls.target.toArray().map(v=>+v.toFixed(1)),r:riderM.position.toArray().map(v=>+v.toFixed(1)),rv:riderM.visible,near:camera.near,fov:+camera.fov.toFixed(1),base:baseOK}),
    tree:(X,Z,R)=>{ const px=X/M+W2, py=Z/M+H2, r=R/M; let b=null, bd=1e18; for(let i=0;i<AF.n;i++){ if(AF.gone[i]) continue; const d=(AF.x[i]-px)**2+(AF.y[i]-py)**2; if(d<bd&&d<r*r){ bd=d; b=[(AF.x[i]-W2)*M,(AF.y[i]-H2)*M,frTreeR(AF.x[i],AF.y[i],AF.s[i])]; } } return b; }};
  function update(now,dt){ if(window.__frz) dt=0; // 確かめ用：止める
    if(!reduce) lifts.forEach(o=>{ o.off+=dt*LIFT_V*o.mul; if(o.off>=o.L) o.off-=o.L; });
    if(skTex&&!reduce) skTex.offset.y=(skTex.offset.y-dt*SK.V/SK.TL)%1; // サンキッドの ベルト
    if(yawTw&&(lookHome||lookDrag||!follow)) yawTw=null; // 正面に もどす・指で 見回す・追いかけ おわりは とめる
    if(yawTw){ const k=Math.min(1,(performance.now()-yawTw.t0)/yawTw.ms), e=k<.5?2*k*k:1-Math.pow(2-2*k,2)/2; lookYaw=yawTw.a+(yawTw.b-yawTw.a)*e; if(k>=1){ lookYaw=wrapA(lookYaw); yawTw=null; } needDraw=true; }
    if(lookHome){ const f=Math.exp(-dt*9); lookYaw*=f; lookPitch*=f; if(Math.abs(lookYaw)+Math.abs(lookPitch)<.01){ lookYaw=lookPitch=0; lookHome=false; } }
    if(chTw){ const f=1-Math.exp(-dt*9), A=chTw.A, B=chTw.to; let done=true; for(const k of ["t","z","w"]){ A[k]+=(B[k]-A[k])*f; if(Math.abs(B[k]-A[k])>.002) done=false; else A[k]=B[k]; } if(done){ chTw=null; chSave(); } needDraw=true; } // 追いかけ カメラを もとに
    if(anim&&anim.fp){ const o=anim.o, sc=sOf(anim.c);
      anim.el=(anim.el||0)+dt; if((sc>o.upLen+1&&sc<o.upLen+40)||anim.el*1000>anim.dur*1.6){ /* 予備の終わり：動きの時間で数える（遅い端末でも 途中で終わらない） */ anim=null; stopRide(); o.set(PAGE.selected===o.Lf.id); if(FR.on) frLiftDone(o); else if(follow){ endFollow(); controls.repivot(); } }
      else if(follow){ atS(o,sc,eyeP,eyeT); eyeT.normalize(); const hl=Math.hypot(eyeT.x,eyeT.z)||1; // 内がわの 席に すわった 人の 目：ワイヤーの 1.62m 下・0.28m 内がわ（支柱の 腕や 滑車に ぶつからない）
        eyeP.x-=eyeT.z/hl*.28; eyeP.z+=eyeT.x/hl*.28; eyeP.y-=1.62; eyeP.addScaledVector(eyeT,-.06); camera.position.copy(eyeP);
        lookP.copy(eyeP).addScaledVector(eyeT,60); lookP.y-=6; if(anim.snap||!baseOK){ baseT.copy(lookP); baseOK=true; } else baseT.lerp(lookP,1-Math.exp(-dt*6)); anim.snap=false; headTurn(eyeP,baseT); } }
    if(tw&&tw.wait){ tw.wait--; tw.t0=now; }
    if(tw){ const k=Math.max(0,Math.min(1,(now-tw.t0)/tw.ms)), e=ease(k);
      if(tw.sph){ const a=tw.s0, b=tw.s1; controls.target.copy(tw.q); camera.position.copy(tw.q).add(v3.setFromSphericalCoords(a.r+(b.r-a.r)*e,a.phi+(b.phi-a.phi)*e,a.th+(b.th-a.th)*e)); controls.clamp(); }
      else if(tw.arc){ const a=tw.s0, b=tw.s1; controls.target.lerpVectors(tw.q0,tw.q1,e); camera.position.copy(controls.target).add(v3.setFromSphericalCoords(a.r+(b.r-a.r)*e,a.phi+(b.phi-a.phi)*e,a.th+(b.th-a.th)*e)); controls.clamp(); }
      else { camera.position.lerpVectors(tw.p0,tw.p1,e); controls.target.lerpVectors(tw.q0,tw.q1,e); }
      if(k>=1) tw=null; }
    if(window.__frz) dt=0;
    if(FR.on&&!anim){ if(RPL.on) rpStep(frPkOn?0:dt); else frStep(frPkOn?0:dt); return; } // リプレイの 間は 記録を 再生
    if(anim&&anim.stop){ stopStep(dt); return; }
    if(anim&&!anim.fp){ if(anim.k==null) anim.k=0; anim.k=Math.min(1,anim.k+dt*1000/anim.dur*(follow&&anim.kind==="ski"?SPEEDS[spIdx][0]*CAMS[camIdx][2]:1)); let k=anim.k; if(reduce) k=1; const e=anim.kind==="ski"?k:ease(k);
      let pos3, fwd, fwdC=null;
      if(anim.kind==="ski"){ const W=anim.W;
        if(W){ const sM=wIdx(W,e), q=wAt(W,sM,W.x,W.y), q2=wAt(W,sM+2.5,W.x,W.y), c1=wAt(W,sM,W.cx,W.cy), c2=wAt(W,sM+15,W.cx,W.cy); anim.sM=sM;
          pos3=P3(q[0],q[1],anim.A.up); fwd=P3(q2[0],q2[1],anim.A.up).sub(pos3); fwdC=P3(c2[0],c2[1],0).sub(P3(c1[0],c1[1],0)); const ro=rampRide(anim,pos3.x,pos3.z,dt,fwd); pos3.y+=ro;
          const D=anim.dur/1000/(follow?SPEEDS[spIdx][0]*CAMS[camIdx][2]:1); anim.v=wLin(W,W.v,sM)*W.tot/Math.max(.1,D); trackS.value=sM; riderPose(q,fwd,dt,fwdC); riderM.position.y+=ro; gearLift(dt,ro>.01); }
        else { const q=at(anim.A,e); pos3=P3(q.x,q.y,anim.A.up); const q2=at(anim.A,Math.min(1,e+.03)); fwd=P3(q2.x,q2.y,anim.A.up).sub(pos3); pos3.y+=rampRide(anim,pos3.x,pos3.z,dt,fwd); }
        skier.position.copy(pos3); if(fwd.lengthSq()>1e-6) skFwd.copy(fwd); }
      else { const p=anim.o.curve.getPoint(e); pos3=p.clone().add(new THREE.Vector3(anim.o.side.x,-3,anim.o.side.z)); rider.position.copy(pos3).add(new THREE.Vector3(0,-1,0)); fwd=anim.o.curve.getTangent(e); }
      const vm=anim.kind==="ski"?CAMS[camIdx][0]:"far";
      if(follow&&vm==="eye"){ // 滑る人の目の高さから、約45m先を見る
        const W=anim.W, qa=W?wAt(W,anim.sM,W.x,W.y):(t=>[t.x,t.y])(at(anim.A,e)), la=ahead(anim.A,W?anim.sM/(anim.A.len*M):e,45/M), eye=P3(qa[0],qa[1],EYE), look=P3(la[0],la[1],EYE-45*EYE_P), g=hAny(eye.x,eye.z)+1.2; if(eye.y<g) eye.y=g; look.y=Math.max(look.y,eye.y-26); eye.y+=anim.ro||0; look.y+=(anim.ro||0)*.5; // ジャンプ台の 上・空中
        const snap=anim.snap||!baseOK, body=riderM.visible&&!!anim.W; if(body){ fpCamPos(eye,dt,snap); look.y=fpLookY(eye,look.x,look.z); } // v719：本物の 人の 目から 少し 下を 見る（板・手・ストックが 見える）
        if(snap){ baseC.copy(eye); baseT.copy(look); baseOK=true; } else { if(body) baseC.copy(eye); else baseC.lerp(eye,1-Math.exp(-dt*10)); baseT.lerp(look,1-Math.exp(-dt*5)); } anim.snap=false; headTurn(baseC,baseT); bank(baseC,baseT,dt); }
      else if(follow&&fwd&&fwd.lengthSq()>0){ if(fwdC&&fwdC.lengthSq()>1e-6) fwd=fwdC; fwd.y=0; fwd.normalize(); const ski=anim.kind==="ski", nr=vm==="near"; // カメラは コースの向き（ターンで ゆれない）
        const zf=ski?folZ:1, want=pos3.clone().addScaledVector(fwd,(ski?(nr?-20:-42):-70)*zf); want.y=pos3.y+(ski?(nr?8:16):30)*zf;
        const g=elev(want.x/M+W2,want.z/M+H2); want.y=Math.max(want.y,(g-hmin)*EX+(nr?6:9));
        const look=pos3.clone().addScaledVector(fwd,ski?(nr?32:60):130); look.y=ski?pos3.y-(nr?4:8):pos3.y+18;
        if(anim.snap||!baseOK){ baseC.copy(want); baseT.copy(look); baseOK=true; } else { baseC.lerp(want,1-Math.exp(-dt*(nr?5:4))); baseT.lerp(look,1-Math.exp(-dt*(nr?7:4))); } anim.snap=false;
        chaseTurn(pos3,baseC,baseT,(ski?(nr?20:42):70)*zf); }
      if(k>=1){ const wasEye=follow&&vm==="eye";
        if(wasEye&&!reduce&&baseOK){ // ゴール：シュッと横を向いて止まる（雪けむり）。止まったら 少し上から ふりかえる
          const f=new THREE.Vector3(baseT.x-baseC.x,0,baseT.z-baseC.z); if(f.lengthSq()<1e-6) f.set(0,0,1); f.normalize();
          const S=anim.stop={t:0,p:baseC.clone(),f,side:Math.abs(rAccS)>.8?Math.sign(rAccS):(rPrev||1),acc:0,r:fpMode()?riderM.position.clone():null,v:Math.max(1,anim.v||8)}; // r：目線（本物の 人）で すべって いた
          if(S.r){ S.d=Math.min(5,Math.max(1.5,S.v*.45)); S.T=Math.min(1.2,Math.max(.35,2*S.d/S.v)); } else sprayStart(S); return; } // d：すべる 長さ、T：止まるまでの 時間
        endRun(wasEye); }
    }
  }
  // 自動で すべる 人：ジャンプ台の 上は 台に そって のぼり（体も 台の 坂に）、ふちから 放物線で とぶ。雪からの 高さを かえす
  //  上から 見る 再生は 早送りなので、秒速 16m（時速 約58km）より 速い ときは、その 速さで すべった ときと 同じ 形に とぶよう 重力も 早送りの 2乗に
  // 足もとの パーク：[雪からの 高さ, 進む 向きの 坂の 足し分]（ジブは レールの 上を そのまま すべる）
  function pkOff(X,Z,hd){ const g=hAt(X,Z), pp=pipeAt(X,Z); if(pp){ const o=pp.o; return [pp.y-g,(o.cx*Math.sin(hd)+o.cz*Math.cos(hd))*pp.gv]; }
    for(const o of jibCur){ const [u,v]=jibLoc(o,X,Z); if(u>=0&&u<=o.q.Lj&&Math.abs(v)<=o.tol){ const r=jibTop(o,u); return [r[0]-g,r[2]*Math.cos(hd-o.h)]; } }
    const rp=rampAt(X,Z); return rp?[rp.y,rp.k*Math.cos(hd-rp.r.h)]:null; }
  function rampRide(A,X,Z,dt,fwd){ if(!pkCur.length){ A.ro=0; A.rAir=false; return 0; }
    const g=hAt(X,Z), rp=pkOff(X,Z,fwd?Math.atan2(fwd.x,fwd.z):0), jump=A.rX==null||Math.hypot(X-A.rX,Z-A.rZ)>Math.max(6,80*dt), gE=FRG*Math.max(1,Math.pow((A.v||0)/16,2)); let Y=g; // 早送り・はじめから
    if(jump){ A.rAir=false; A.rOn=!!rp; A.rVy=0; if(rp) Y=g+rp[0]; }
    else if(A.rAir){ A.rVy-=gE*dt; Y=A.rY+A.rVy*dt; const top=g+(rp?rp[0]:0); if(Y<=top){ Y=top; A.rAir=false; A.rOn=!!rp; } }
    else if(rp){ Y=g+rp[0]; if(dt>0) A.rVy=(Y-A.rY)/dt; A.rOn=true; if(fwd){ const hz=Math.hypot(fwd.x,fwd.z); fwd.y+=rp[1]*hz; } }
    else if(A.rOn){ A.rOn=false; if(A.rY-g>.3&&dt>0){ A.rAir=true; A.rVy-=gE*dt; Y=A.rY+A.rVy*dt; if(Y<=g){ Y=g; A.rAir=false; } } } // ふちを こえた
    A.rX=X; A.rZ=Z; A.rY=Y; A.ro=Math.max(0,Y-g); return A.ro; }
  function endRun(wasEye){ const A=anim.A; anim=null; endFollow(); if(seq) setTimeout(nextSeq,250); spray.visible=false; camera.up.set(0,1,0); clearTimeout(rHide.t); rHide.t=setTimeout(()=>{ if(!anim||anim.kind!=="ski"){ riderM.visible=false; needDraw=true; } },8000);
    if(wasEye){ /* 下に着いたら、少し上から ふりかえる */ const n=A.sp.length, p=A.sp[n-1], o=A.sp[Math.max(0,n-4)]; flyTo(P3(p[0],p[1],0),380,Math.atan2(-(p[1]-o[1]),-(p[0]-o[0])),1,1600); }
    else controls.repivot(); }
  // 止まるところ：0.5秒で 約75°まわりながら 3m すべって 少し しゃがむ → 1秒 止まる
  const stP=new THREE.Vector3(), stL=new THREE.Vector3(), stD=new THREE.Vector3();
  const stF=new THREE.Vector3();
  function stopStep(dt){ const S=anim.stop; S.t+=dt; const u=Math.min(1,S.t/.5), eo=1-Math.pow(1-u,3), yaw=S.side*1.3*eo;
    if(S.r&&riderM.visible){ // 目線（本物の 人）：板を 横に して 同じ 減速で すべって 止まる。顔は 下りに 近い まま（板が 足もとで 横を 向く）。カメラは その 人の 目
      const w=Math.min(1,S.t/S.T), sd=S.d*(1-(1-w)*(1-w)), vs=2*S.d/S.T*(1-w), ry=S.side*1.35*(1-Math.pow(1-Math.min(1,S.t/(S.T*.7)),2));
      S.acc=S.side*Math.min(8.5,2*S.d/(S.T*S.T))*Math.min(1,(1-w)*3); // 止まる 力（減速）の ぶん 止まる 向きへ かたむいて エッジを かける（止まると 起きる）
      stD.copy(S.f).applyAxisAngle(UPV,ry); stP.copy(S.r).addScaledVector(S.f,sd); stF.copy(stD); stF.y=(hAny(stP.x+stD.x,stP.z+stD.z)-hAny(stP.x-stD.x,stP.z-stD.z))/2; anim.v=Math.max(.3,vs);
      riderPose([stP.x/M+W2,stP.z/M+H2],stF,dt,S.f); gearLift(dt);
      if(vs>.6&&dt>0){ stF.copy(riderM.position).addScaledVector(S.f,.45); stF.y=hAny(stF.x,stF.z)+.06; sprayEmit(Math.min(8,1+Math.round(vs*dt*40)),stF,S.f.x*(vs+1.2),1,S.f.z*(vs+1.2),.5,.06); } // 板の 前から 雪けむり（人より 速く 前へ）
      fpCamPos(stP,dt,false); stL.copy(S.f).applyAxisAngle(UPV,ry*.3).multiplyScalar(40).add(stP); stL.y=fpLookY(stP,stL.x,stL.z);
      skFwd.copy(stD); headTurn(stP,stL); sprayStep(dt); if(S.t>Math.max(1.6,S.T+.9)) endRun(true); return; }
    stD.copy(S.f).applyAxisAngle(UPV,yaw);
    { stP.copy(S.p).addScaledVector(S.f,3.2*eo); stP.y=hAny(stP.x,stP.z)+EYE-.35*Math.sin(Math.min(1,S.t/.35)*Math.PI*.5)+.25*Math.max(0,(S.t-.7)/.6>1?1:Math.max(0,(S.t-.7)/.6));
      stL.copy(stP).addScaledVector(stD,40); stL.y=hAny(stL.x,stL.z)+EYE-40*EYE_P; }
    skFwd.copy(stD); headTurn(stP,stL); sprayStep(dt);
    if(S.t>1.6) endRun(true); }
  // 雪けむり（止まるとき）
  const SPN=90, spray=new THREE.Points(new THREE.BufferGeometry(),new THREE.PointsMaterial({color:0xf4f7fb,size:.22,transparent:true,opacity:.9,depthWrite:false}));
  spray.geometry.setAttribute("position",new THREE.BufferAttribute(new Float32Array(SPN*3),3)); spray.visible=false; spray.frustumCulled=false; scene.add(spray); const spV=new Float32Array(SPN*3);
  function sprayStart(S){ const a=spray.geometry.attributes.position, lx=S.f.z, lz=-S.f.x; // 左＝(f.z,0,-f.x) の向き（まわる ほうの そと）
    for(let i=0;i<SPN;i++){ const r=Math.random(), o=(Math.random()-.5)*1.2; a.setXYZ(i,S.p.x+S.f.x*2+lx*o,hAny(S.p.x,S.p.z)+.2,S.p.z+S.f.z*2+lz*o);
      const sp=3+r*5, sd=-S.side*(1+Math.random()*2.5); spV[i*3]=S.f.x*sp+lx*sd; spV[i*3+1]=1.5+Math.random()*3; spV[i*3+2]=S.f.z*sp+lz*sd; }
    a.needsUpdate=true; spray.material.opacity=.9; spray.visible=true; spray.userData.t=0; }
  function sprayStep(dt){ if(!spray.visible) return; const a=spray.geometry.attributes.position; spray.userData.t+=dt;
    for(let i=0;i<SPN;i++){ spV[i*3+1]-=9.8*dt*.6; a.setXYZ(i,a.getX(i)+spV[i*3]*dt,Math.max(a.getY(i)+spV[i*3+1]*dt,hAny(a.getX(i),a.getZ(i))+.05),a.getZ(i)+spV[i*3+2]*dt); }
    a.needsUpdate=true; spray.material.opacity=Math.max(0,.9-spray.userData.t*.7); if(spray.material.opacity<=0) spray.visible=false; }
  // 札が、画面に出ているコースの線にかかっているか（線の区切りと札の四角が重なるか）
  function segHit(x1,y1,x2,y2,r){ let t0=0, t1=1; const dx=x2-x1, dy=y2-y1, P=[-dx,dx,-dy,dy], Q=[x1-r[0],r[2]-x1,y1-r[1],r[3]-y1];
    for(let i=0;i<4;i++){ if(P[i]===0){ if(Q[i]<0) return false; } else { const t=Q[i]/P[i]; if(P[i]<0){ if(t>t1) return false; if(t>t0) t0=t; } else { if(t<t0) return false; if(t<t1) t1=t; } } }
    return true; }
  const lines=[], pv=new THREE.Vector3();
  function screenLines(w,h){ lines.length=0;
    const add=pts=>{ const L=[]; for(const q of pts){ pv.copy(q).project(camera); L.push(pv.z<1?(pv.x+1)/2*w:NaN,(1-pv.y)/2*h); } lines.push(L); };
    Object.values(courseObj).forEach(o=>{ if(!o.grp.visible||!courseRoot.visible) return; if(!o.s3) o.s3=o.sp.filter((p,i)=>i%2===0||i===o.sp.length-1).map(p=>P3(p[0],p[1],4)); add(o.s3); });
    if(ed.on&&ed.pts.length>1) add(smooth(ed.pts).filter((p,i)=>i%2===0).map(p=>P3(p[0],p[1],4))); }
  function hits(r){ for(const L of lines) for(let i=2;i<L.length;i+=2){ const x1=L[i-2], x2=L[i]; if(x1!==x1||x2!==x2) continue; if(segHit(x1,L[i-1],x2,L[i+1],r)) return true; } return false; }
  function placeLabels(){
    const w=vw, h=vh, v=new THREE.Vector3(); const cam=camera.position, M2=5;
    screenLines(w,h);
    const show=(d,p)=>{ v.copy(p).project(camera); const vis=v.z<1&&Math.abs(v.x)<1.05&&Math.abs(v.y)<1.05;
      if(!vis){ d.style.opacity="0"; return; }
      const x=(v.x+1)/2*w, y=(1-v.y)/2*h; if(!d._w){ d._w=d.offsetWidth; d._h=d.offsetHeight; }
      const over=lines.length&&hits([x-d._w/2-M2,y-d._h-M2,x+d._w/2+M2,y+4+M2]);
      d.style.opacity=over?".16":""; d.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`; };
    LABELS.forEach(L=>show(L.d,L.p));
    if(selP){ selLab.hidden=false; v.copy(selP).project(camera); const a=[(v.x+1)/2*w,(1-v.y)/2*h], ok=v.z<1&&Math.abs(v.x)<1.05&&Math.abs(v.y)<1.05;
      v.copy(selP2).project(camera); let tx=(v.x+1)/2*w-a[0], ty=(1-v.y)/2*h-a[1]; const tl=Math.hypot(tx,ty)||1; tx/=tl; ty/=tl;
      if(!selLab._w){ selLab._w=selLab.offsetWidth; selLab._h=selLab.offsetHeight; }
      const W2l=selLab._w/2, H2l=selLab._h/2, gap=Math.abs(-ty)*W2l+Math.abs(tx)*H2l+8; let best=null;
      for(const sg of [1,-1]){ const cx=a[0]-ty*gap*sg, cy=a[1]+tx*gap*sg, r=[cx-W2l,cy-H2l,cx+W2l,cy+H2l];
        const score=(hits(r)?2:0)+((r[0]<4||r[2]>w-4||r[1]<4||r[3]>h-4)?1:0); if(!best||score<best.s) best={s:score,cx,cy}; }
      selLab.style.opacity=ok?"":"0"; selLab.style.transform=`translate(${best.cx.toFixed(1)}px,${best.cy.toFixed(1)}px) translate(-50%,-50%)`; }
    else selLab.hidden=true;
    const fx=controls.target.x-cam.x, fz=controls.target.z-cam.z, th=Math.atan2(-fx,-fz)*180/Math.PI; compass.style.transform=`rotate(${th.toFixed(1)}deg)`;
  }
  // 選ぶ
  function select(id,showIds,quiet){
    const f=findItem(id); if(!f) return; if(FR.on&&!ed.on) frStop(true);
    needDraw=true;
    if(ed.on){ if(ed.tool==="lift"&&f.kind==="lift"&&liftObj[id]){ edLiftSel.value=id; liftUI(); liftView(liftObj[id]); }
      else if(ed.tool==="course"&&f.kind==="course"&&(COURSE_IDS.has(id)||isMy(id))&&id!==ed.id){ edKeep(); edOpen(id); } return; }
    const run=RUN3D[id]||[id], showSet=new Set((showIds||[]).concat(run,SHOW3D[id]||[]));
    Object.entries(courseObj).forEach(([cid,o])=>{ o.grp.visible=showSet.has(cid); o.set(cid===id||!run.includes(cid)?1:.6); });
    Object.entries(liftObj).forEach(([lid,o])=>o.set(lid===id));
    LABELS.forEach(L=>{ if(L.lift) L.d.classList.toggle("on",L.lift===id); });
    anim=null; stopRide(); follow=false; skier.visible=rider.visible=false; selP=null; seq=null; replayFn=null;
    if(f.kind==="course"&&courseObj[id]){ const o=courseObj[id], allSp=[].concat(...run.map(c=>courseObj[c]?courseObj[c].sp:[]));
      frameXY(allSp.length?allSp:o.sp, quiet?0:1100, 0, azOf(id)); const mi=Math.floor(o.sp.length/2), mid=o.sp[mi], mid2=o.sp[Math.min(o.sp.length-1,mi+4)]; selP=P3(mid[0],mid[1],4); selP2=P3(mid2[0],mid2[1],4); selLab.textContent=f.item.name; selLab._w=0;
      lastMove=()=>startSki(run.filter(c=>courseObj[c])); if(!quiet) setTimeout(()=>{ if(lastMove) lastMove(); },reduce?0:Math.max(1150,flyEnd-performance.now()+50)); }
    else if(f.kind==="lift"&&liftObj[id]){ const o=liftObj[id]; frameXY([o.a,o.b],quiet?0:1100,0,azOf(id)); lastMove=()=>startRide(id); if(!quiet) setTimeout(()=>lastMove&&lastMove(),reduce?0:Math.max(1150,flyEnd-performance.now()+50)); }
    else { lastMove=null; const ids=[...showSet].filter(c=>courseObj[c]);
      if(ids.length){ frameXY([].concat(...ids.map(c=>courseObj[c].sp)),quiet?0:1100,0,azOf(id)); }
      else home(); }
  }

  // ===== コースを描く：地面を押して点を置く・点をドラッグで動かす =====
  const ed={on:false,id:null,pts:[],sel:-1,hist:[],dirty:false,markers:[],drafts:{},nameDraft:{},tool:"course",lastTool:"course"};
  try{ const d=store.get("draft3d",{}); Object.entries(d||{}).forEach(([k,v])=>{ const p=okPts(v); if(p&&(COURSE_IDS.has(k)||isMy(k))) ed.drafts[k]=p; }); }catch(e){}
  // じぶんのコース：保存前の名前・レベル（新しいコースは、保存するまで ここだけ）
  ed.metas={}; try{ const m=store.get("draftMeta3d",{}); Object.entries(m||{}).forEach(([k,v])=>{ if(isMy(k)&&v&&typeof v==="object") ed.metas[k]={name:String(v.name==null?"":v.name).slice(0,20),lv:LVS.includes(v.lv)?v.lv:"中級"}; }); }catch(e){}
  const saveMetas=()=>store.set("draftMeta3d",ed.metas);
  const edFine=$("#edFine"); let tSel=null, tTap=null, fineT=0, fineKey=""; // 少しずつ 直す 行・えらんだ 木
  const edBox=$("#m3dEdit"), edSel=$("#edCourse"), edMeta=$("#edMeta"), edName=$("#edName"), edLv=$("#edLv"), edGroup=new THREE.Group(); scene.add(edGroup); let edRibbon=null;
  const myIds=()=>PAGE.MY3D.map(c=>c.id).concat(Object.keys(ed.metas).filter(k=>!PAGE.MY3D.some(c=>c.id===k)).sort());
  const myName=id=>{ const m=ed.metas[id], c=PAGE.MY3D.find(x=>x.id===id); return (m&&m.name.trim())||(c&&c.name)||"新しいコース"; };
  const myLv=id=>{ const m=ed.metas[id], c=PAGE.MY3D.find(x=>x.id===id); return (m&&m.lv)||(c&&c.lv)||"中級"; };
  function edBuild(){ const cur=edSel.value, opt=(id,t)=>{ const o=document.createElement("option"); o.value=id; if(t) o.textContent=t; return o; }; edSel.innerHTML="";
    COURSES3D.filter(c=>!SV_ORDER.includes(c.id)).forEach(c=>edSel.appendChild(opt(c.id)));
    { const g=document.createElement("optgroup"); g.label="スカイバレイ側"; COURSES3D.filter(c=>SV_ORDER.includes(c.id)).sort((a,b)=>SV_ORDER.indexOf(a.id)-SV_ORDER.indexOf(b.id)).forEach(c=>g.appendChild(opt(c.id))); edSel.appendChild(g); }
    const mine=myIds(); if(mine.length){ const g=document.createElement("optgroup"); g.label="じぶんのコース"; mine.forEach(id=>g.appendChild(opt(id))); edSel.appendChild(g); }
    edSel.appendChild(opt("__new","＋ 新しいコースを作る"));
    edOptions(); if(ed.id&&[...edSel.options].some(o=>o.value===ed.id)) edSel.value=ed.id; else if(cur&&[...edSel.options].some(o=>o.value===cur)) edSel.value=cur; }
  function edOptions(){ [...edSel.options].forEach(o=>{ if(o.value==="__new") return;
    if(isMy(o.value)){ const saved=PAGE.MY3D.some(c=>c.id===o.value); o.textContent=myName(o.value)+(saved?"":"（まだ保存していません）")+(saved&&(ed.drafts[o.value]||ed.metas[o.value])?" ✎":""); return; }
    const c=COURSES3D.find(x=>x.id===o.value), d=ed.nameDraft[c.id]; o.textContent=(d!=null&&d.trim()?d.trim():c.name)+(PAGE.ovr3d[c.id]||PAGE.NAME3D[c.id]?" ✓":"")+(ed.drafts[c.id]||d!=null?" ✎":""); }); }
  function edMetaShow(){ const on=ed.on&&ed.tool==="course"&&!!ed.id&&ed.id!=="__new", mine=on&&isMy(ed.id); edMeta.hidden=!on; box.classList.toggle("edrow2",on||(ed.on&&(ed.tool==="bld"||ed.tool==="jump"))||(ed.on&&ed.tool==="tree"&&!edFine.hidden)); delSure(false);
    edLv.hidden=delBtn.hidden=!mine; edName.placeholder=mine?"コースの名前（例：林の中の近道）":"コースの名前（変えると 地図のボタンも かわります）";
    if(mine){ const m=ed.metas[ed.id], c=PAGE.MY3D.find(x=>x.id===ed.id); edName.value=m?m.name:(c?c.name:""); edLv.value=myLv(ed.id); }
    else if(on){ const d=ed.nameDraft[ed.id], c=COURSES3D.find(x=>x.id===ed.id); edName.value=d!=null?d:(c?c.name:""); } }
  function edMetaSet(){ if(!isMy(ed.id)){ if(!ORIGN[ed.id]) return; const c=COURSES3D.find(x=>x.id===ed.id); if(edName.value.trim()===(c&&c.name)) delete ed.nameDraft[ed.id]; else ed.nameDraft[ed.id]=edName.value.slice(0,20); edOptions(); return; }
    const c=PAGE.MY3D.find(x=>x.id===ed.id), m={name:edName.value.slice(0,20),lv:edLv.value};
    if(c&&m.name.trim()===c.name&&m.lv===c.lv) delete ed.metas[ed.id]; else ed.metas[ed.id]=m; saveMetas(); edOptions(); }
  edName.addEventListener("input",edMetaSet); edName.addEventListener("keydown",e=>{ if(e.key==="Enter") edName.blur(); });
  edLv.onchange=()=>{ edMetaSet(); edDraw(); };
  let sureT=0; const delBtn=$("#edDelCourse"); function delSure(on){ clearTimeout(sureT); delBtn.classList.toggle("sure",on); delBtn.textContent=on?"本当に消す":"消す"; if(on) sureT=setTimeout(()=>delSure(false),4000); }
  delBtn.onclick=async()=>{ if(!isMy(ed.id)) return; if(!delBtn.classList.contains("sure")){ delSure(true); return; } delSure(false);
    const id=ed.id, name=myName(id); delBtn.disabled=true;
    try{ if(PAGE.MY3D.some(c=>c.id===id)) await deleteMy3d(id); delete ed.metas[id]; delete ed.drafts[id]; saveMetas(); ed.dirty=false; edKeep();
      const rest=myIds(); edBuild(); edOpen(rest[0]||COURSES[0].id); toast(`「${name}」を消しました`); }
    catch(err){ toast("消せませんでした。少し待ってからもう一度押してください"); }
    delBtn.disabled=false; };
  function edNew(){ const id="my_"+Date.now().toString(36)+Math.random().toString(36).slice(2,5); ed.metas[id]={name:"",lv:"中級"}; saveMetas(); edBuild(); edOpen(id,true);
    toast("名前を入れて、スタートからゴールの順に地面を押してください"); setTimeout(()=>{ try{ edName.focus(); }catch(e){} },60); }
  const dotTex=(fill,ring,txt)=>{ const c=document.createElement("canvas"); c.width=c.height=64; const x=c.getContext("2d");
    x.beginPath(); x.arc(32,32,27,0,6.283); x.fillStyle=ring; x.fill(); x.beginPath(); x.arc(32,32,20,0,6.283); x.fillStyle=fill; x.fill();
    if(txt){ x.fillStyle="#fff"; x.font="bold 26px sans-serif"; x.textAlign="center"; x.textBaseline="middle"; x.fillText(txt,32,34); }
    const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; return t; };
  const DT={n:dotTex("#ffffff","#0f1d2e"),s:dotTex("#1f9d55","#ffffff","S"),g:dotTex("#0f1d2e","#ffffff","G"),sel:dotTex("#e5484d","#ffffff","")};
  const same=(a,b)=>a&&b&&a.length===b.length&&a.every((p,i)=>Math.abs(p[0]-b[i][0])<.05&&Math.abs(p[1]-b[i][1])<.05);
  function edHelp(){ $("#edHelp").textContent=ed.sel>=0?"赤い点のあとに、次の点が入ります（赤い点をもう一度押すと選ぶのをやめます）"
      :(ed.pts.length?"地面を押すと、ゴール側に点がふえます。点はドラッグで動かせます。点を押すと選べます":"スタート（上）からゴールの順に、地面を押して点を置いてください"); }
  function edDraw(){
    needDraw=true;
    while(ed.markers.length<ed.pts.length){ const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:DT.n,depthTest:false,sizeAttenuation:false})); sp.renderOrder=12; edGroup.add(sp); ed.markers.push(sp); }
    while(ed.markers.length>ed.pts.length){ const sp=ed.markers.pop(); edGroup.remove(sp); sp.material.dispose(); }
    const last=ed.pts.length-1;
    ed.pts.forEach((p,i)=>{ const sp=ed.markers[i], k=i===ed.sel?"sel":(i===0?"s":(i===last?"g":"n"));
      sp.position.copy(P3(p[0],p[1],5)); if(sp.material.map!==DT[k]){ sp.material.map=DT[k]; sp.material.needsUpdate=true; } pxSize(sp,k==="sel"?22:(k==="n"?14:21)); });
    if(edRibbon){ edGroup.remove(edRibbon); dispose(edRibbon); edRibbon=null; }
    const c=isMy(ed.id)?{id:ed.id,lv:myLv(ed.id)}:COURSES3D.find(x=>x.id===ed.id);
    if(c&&ed.pts.length>=2){ const sp=smooth(ed.pts), col=new THREE.Color(C3D[c.lv]||"#2a8fd6"); edRibbon=new THREE.Group();
      const band=ribbon(sp,cW(c),col,.24,1.3); stencil(band.material,251); band.renderOrder=5;
      const L=routeLine(sp,col,2,252,6); edRibbon.add(band,L.grp); edGroup.add(edRibbon); }
    $("#edN").textContent=`点 ${ed.pts.length}`; $("#edDel").disabled=ed.sel<0; $("#edClear").disabled=!ed.pts.length;
    if(ed.tool==="course"){ $("#edUndo").disabled=!ed.hist.length; edHelp(); } $("#edReset").hidden=ed.tool!=="course"||!PAGE.ovr3d[ed.id];
  }
  function edKeep(){ // 下書き（保存していない線）をこの端末に
    if(ed.dirty&&!same(ed.pts,G.courses[ed.id])) ed.drafts[ed.id]=ed.pts.map(p=>[Math.round(p[0]*10)/10,Math.round(p[1]*10)/10]); else delete ed.drafts[ed.id];
    const o={}; Object.entries(ed.drafts).forEach(([k,v])=>{ o[k]=[].concat(...v); }); store.set("draft3d",o); edOptions(); }
  function edPush(){ ed.hist.push({pts:ed.pts.map(p=>p.slice()),sel:ed.sel}); if(ed.hist.length>150) ed.hist.shift(); ed.dirty=true; }
  function edOpen(id,keepCam){
    if(ed.on&&ed.id&&courseObj[ed.id]) courseObj[ed.id].grp.visible=true;
    ed.id=id; edSel.value=id; const d=ed.drafts[id]; ed.pts=(d||G.courses[id]||[]).map(p=>p.slice()); ed.dirty=!!d; ed.sel=-1; ed.hist=[];
    if(courseObj[id]) courseObj[id].grp.visible=false;
    edOptions(); edMetaShow(); edDraw(); if(!keepCam&&ed.pts.length) frameXY(ed.pts,900);
  }
  // エディターの 見た目：地面を 航空写真に（林の 木・植えた 木・建物・ジャンプ台は 出したまま。木は 雪なしの 緑）。
  //  下の「☀ 写真／❄ 冬」で 切りかえ（この端末に 覚える）。終わると 地図の 元の 見た目（「❄ 雪／☀ 写真／🌲 写真＋木」の ボタン）に もどる
  let edPhoto=store.get("edPhoto",true)!==false, snowKeep=1; const edSnowBtn=$("#edSnow");
  function snowApply(v){ snowU.value=v; vis3d(); }
  function edSnowShow(){ edSnowBtn.textContent=edPhoto?"☀ 写真":"❄ 冬"; edSnowBtn.setAttribute("aria-pressed",String(!edPhoto)); edSnowBtn.title=edPhoto?"地面は 航空写真（押すと 冬の 見た目）":"冬の 見た目（押すと 地面を 航空写真に）"; }
  edSnowBtn.onclick=()=>{ edPhoto=!edPhoto; store.set("edPhoto",edPhoto); edSnowShow(); snowApply(edPhoto?0:1); edSnowBtn.blur(); };
  function edStart(id,tool){ if(FR.on) frStop(true);
    if(!COURSE_IDS.has(id)&&!isMy(id)) id=COURSES[0].id; edBuild();
    ed.on=true; if(!PAGE.full3d&&innerWidth<760){ setFull3d(true); ed.autoFull=true; } snowKeep=snowU.value; edTrees=true; edSnowShow(); snowApply(edPhoto?0:1); if(edPhoto&&!store.get("edPhotoTip",false)){ store.set("edPhotoTip",true); toast("地面を 航空写真に しました（下の「☀ 写真」で 冬にも）"); } box.classList.add("editing"); $(".stage-map .map").classList.add("editing3d"); edBox.hidden=false; controls.tapZoom=false;
    anim=null; stopRide(); follow=false; skier.visible=rider.visible=false; selP=null; seq=null;
    Object.values(liftObj).forEach(o=>o.set(false));
    Object.values(courseObj).forEach(o=>{ o.grp.visible=true; o.set(.35); }); edGroup.visible=true; edOpen(id); edTool("course"); // 雪・木・リフトの道具は やめた（保存した 雪・木・リフトは そのまま 出る）
  }
  function edEnd(){
    if(!ed.on) return; edKeep(); ed.on=false; box.classList.remove("editing","edrow2"); $(".stage-map .map").classList.remove("editing3d"); edBox.hidden=true; edMeta.hidden=true; delSure(false); if(ed.autoFull){ ed.autoFull=false; if(PAGE.full3d) setFull3d(false); } edTrees=false; snowApply(snowKeep);
    controls.paint=false; pst=null; pIds.clear(); showRing(null); oTap=null; obj.drag=null; obj.sel=null; selRing.visible=false; tSel=null; tTap=null; edFine.hidden=true; box.classList.remove("edrow3"); Object.values(liftObj).forEach(o=>o.set(false));
    edGroup.visible=false; ed.pts=[]; ed.sel=-1; edDraw(); controls.enabled=true; controls.tapZoom=true;
    Object.values(courseObj).forEach(o=>{ o.set(1); o.grp.visible=false; });
    if(Object.keys(ed.drafts).length||Object.keys(ed.metas).some(k=>!PAGE.MY3D.some(c=>c.id===k))) toast("保存していない線は、下書きとして残してあります（「🛠 エディター」でつづけられます）");
    if(env.dirty.snow||env.dirty.trees||env.dirty.lifts||env.dirty.blds||env.dirty.park) toast("保存していない 木・建物・パークの 変更が あります（「🛠 エディター」→「保存」）");
    const id=ed.id; ed.id=null; if(id){ if(id!==PAGE.selected&&findItem(id)) pickCourse(id); else select(id,PAGE.curShow,true); }
  }
  // 押した所の地面
  const ray=new THREE.Raycaster(), ndc=new THREE.Vector2();
  function pickGround(cx,cy,any){ const r=renderer.domElement.getBoundingClientRect(); ndc.set((cx-r.left)/r.width*2-1,-((cy-r.top)/r.height)*2+1); ray.setFromCamera(ndc,camera);
    const g=groundRay(ray); if(!g) return null; const X=g.x/M+W2, Y=g.z/M+H2; return (X<0||Y<0||X>G.w||Y>G.h)&&!(any&&!outside(g.x,g.z))?null:[X,Y]; } // any＝まわりの スキー場も（フリーランの スタート）
  function nearPoint(cx,cy){ const r=renderer.domElement.getBoundingClientRect(), v=new THREE.Vector3(); let best=-1, bd=24;
    ed.pts.forEach((p,i)=>{ v.copy(P3(p[0],p[1],5)).project(camera); if(v.z>1) return; const d=Math.hypot((v.x+1)/2*r.width+r.left-cx,(1-v.y)/2*r.height+r.top-cy); if(d<bd){ bd=d; best=i; } }); return best; }
  let down=null, drag=-1, multi=false, nPtr=0;
  box.addEventListener("pointerdown",e=>{ if(!ed.on||ed.tool!=="course"||e.target!==renderer.domElement) return; nPtr++;
    if(down){ multi=true; if(drag>=0){ drag=-1; controls.enabled=true; } return; }
    multi=false; down={id:e.pointerId,x:e.clientX,y:e.clientY,t:performance.now(),moved:false,pushed:false};
    const i=e.button?-1:nearPoint(e.clientX,e.clientY);
    if(i>=0){ drag=i; controls.enabled=false; try{ renderer.domElement.setPointerCapture(e.pointerId); }catch(_){} } },true);
  box.addEventListener("pointermove",e=>{ if(!ed.on||!down||e.pointerId!==down.id) return;
    if(!down.moved&&Math.hypot(e.clientX-down.x,e.clientY-down.y)>7) down.moved=true;
    if(drag>=0&&down.moved&&!multi){ const g=pickGround(e.clientX,e.clientY); if(g){ if(!down.pushed){ edPush(); down.pushed=true; ed.sel=drag; } ed.pts[drag]=g; edDraw(); } } },true);
  const edUp=e=>{ if(!ed.on||ed.tool!=="course"||e.target!==renderer.domElement) return; nPtr=Math.max(0,nPtr-1); if(!down||e.pointerId!==down.id){ if(!nPtr){ down=null; multi=false; } return; }
    const d=down, tap=!d.moved&&!multi&&performance.now()-d.t<700&&e.type==="pointerup"; down=null;
    if(drag>=0){ const i=drag; drag=-1; controls.enabled=true; if(tap){ ed.sel=ed.sel===i?-1:i; edDraw(); } else if(d.pushed) edKeep(); return; }
    if(!tap) return;
    const g=pickGround(e.clientX,e.clientY); if(!g){ toast("その場所には点を置けません"); return; }
    edPush(); const at=ed.sel>=0?ed.sel+1:ed.pts.length; ed.pts.splice(at,0,g); ed.sel=ed.sel>=0?at:-1; edDraw(); edKeep(); };
  box.addEventListener("pointerup",edUp,true); box.addEventListener("pointercancel",edUp,true);
  $("#edUndo").onclick=()=>{ if(ed.tool!=="course"){ envUndo(); return; } const h=ed.hist.pop(); if(!h) return; ed.pts=h.pts; ed.sel=h.sel; ed.dirty=true; edDraw(); edKeep(); };
  $("#edDel").onclick=()=>{ if(ed.sel<0) return; edPush(); ed.pts.splice(ed.sel,1); ed.sel=ed.sel-1<0?(ed.pts.length?0:-1):ed.sel-1; edDraw(); edKeep(); };
  $("#edClear").onclick=()=>{ if(!ed.pts.length) return; edPush(); ed.pts=[]; ed.sel=-1; edDraw(); edKeep(); toast("ぜんぶ消しました（↶ 戻す で元にもどせます）"); };
  $("#edTop").onclick=()=>{ const t=ed.tool==="course"&&ed.pts.length?ed.pts:null; let cx=controls.target.x/M+W2, cy=controls.target.z/M+H2;
    if(t){ cx=t.reduce((s,p)=>s+p[0],0)/t.length; cy=t.reduce((s,p)=>s+p[1],0)/t.length; }
    const dist=Math.max(320,Math.min(1600,camera.position.distanceTo(controls.target))); flyTo(P3(cx,cy,0),dist,Math.PI/2,.04,700); };
  $("#edClose").onclick=edEnd;
  edSel.onchange=()=>{ edKeep(); if(edSel.value==="__new") edNew(); else edOpen(edSel.value); };
  $("#edSave").onclick=async()=>{ if(ed.tool!=="course"){ envSave(); return; } if(ed.pts.length<2){ toast("点を2つ以上置いてください"); return; }
    const b=$("#edSave"); b.disabled=true; b.textContent="保存中…";
    try{ if(isMy(ed.id)){ // じぶんのコース：線・名前・レベル・長さと斜度
        const id=ed.id, n=PAGE.MY3D.length+1, name=myName(id)==="新しいコース"&&!(ed.metas[id]&&ed.metas[id].name.trim())?`じぶんのコース${n}`:myName(id);
        const where=await saveMy3d(Object.assign({id,name,lv:myLv(id),pts:ed.pts,map:sideOf(ed.pts)},courseStats(ed.pts)));
        delete ed.metas[id]; saveMetas(); ed.dirty=false; delete ed.drafts[id]; edKeep(); ed.hist=[]; edBuild(); edMetaShow();
        toast(where==="db"?`「${name}」を保存しました。コースのボタンにも出ます`:`「${name}」をこの端末に保存しました`); }
      else { const id=ed.id, nd=ed.nameDraft[id], lineCh=ed.dirty||!!ed.drafts[id]||nd==null; let where="db";
        if(lineCh){ where=await saveCourse3d(id,ed.pts); ed.dirty=false; delete ed.drafts[id]; edKeep(); ed.hist=[]; }
        if(nd!=null){ const n=Object.assign({},PAGE.NAME3D), t=nd.replace(/\s+/g," ").trim().slice(0,20); if(!t||t===ORIGN[id].name) delete n[id]; else n[id]=t; const w=await saveNames(n); if(w!=="db") where=w; delete ed.nameDraft[id]; edBuild(); edMetaShow(); }
      toast(where==="db"?(nd!=null&&!lineCh?"名前を保存しました。コースのボタンにも出ます":"保存しました。このアプリの3Dのコースが新しくなりました"):"この端末に保存しました（データは図の下の欄からコピーできます）"); } }
    catch(err){ toast(err&&err.code==="quota_exceeded"?"保存できる量をこえました":"保存できませんでした。少し待ってからもう一度押してください"); }
    b.disabled=false; b.textContent="保存"; edDraw(); };
  $("#edReset").onclick=async()=>{ const b=$("#edReset"); b.disabled=true;
    try{ await resetCourse3d(ed.id); delete ed.drafts[ed.id]; edKeep(); ed.dirty=false; edOpen(ed.id,true); toast("元の線にもどしました"); }
    catch(err){ toast("もどせませんでした。少し待ってからもう一度押してください"); }
    b.disabled=false; };
  // ===== 編集の道具：雪をぬる・木を植える・リフトの支柱 =====
  const toolBtns=$$("#m3dEdit [data-tool]"), edPaint=$("#edPaint"), edLiftRow=$("#edLift"), edLiftSet=$("#edLiftSet"), edLiftSel=$("#edLiftSel"), edSize=$("#edSize"), edSizeV=$("#edSizeV"), edTreeN=$("#edTreeN");
  const env={dirty:{snow:false,trees:false,lifts:false},hist:{snow:[],trees:[]},size:{snow:30,trees:20},mode:{snow:"add",trees:"add"}};
  const isPaint=()=>ed.on&&(ed.tool==="snow"||(ed.tool==="tree"&&env.mode.trees!=="move")), tk=()=>ed.tool==="tree"?"trees":"snow";
  // 筆の大きさの輪（地面の上）
  const ring=new THREE.Mesh(new THREE.RingGeometry(.9,1,48),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.95,depthTest:false,side:THREE.DoubleSide})); ring.rotation.x=-Math.PI/2; ring.renderOrder=20; ring.visible=false; scene.add(ring);
  function showRing(g){ if(!g||!isPaint()){ if(ring.visible){ ring.visible=false; needDraw=true; } return; } const k=tk(), r=env.size[k]; ring.position.copy(P3(g[0],g[1],3)); ring.scale.set(r,r,r);
    ring.material.color.set(env.mode[k]==="add"?(k==="trees"?0xa7f0a7:0xffffff):0xff8f8f); ring.visible=true; needDraw=true; }
  function stampSnow(X,Y,add){ const cx=X/G.step+.5, cy=Y/G.step+.5, r=Math.max(1.2,env.size.snow/(G.step*M)), g=mctx.createRadialGradient(cx,cy,0,cx,cy,r);
    g.addColorStop(0,"rgba(255,255,255,1)"); g.addColorStop(.55,"rgba(255,255,255,.85)"); g.addColorStop(1,"rgba(255,255,255,0)");
    mctx.globalCompositeOperation=add?"source-over":"destination-out"; mctx.fillStyle=g; mctx.beginPath(); mctx.arc(cx,cy,r,0,6.2832); mctx.fill(); mctx.globalCompositeOperation="source-over"; maskDirty=true; }
  function loadMask(png){ mctx.clearRect(0,0,gw,gh); maskDirty=true; afAll(); if(!png) return; const im=new Image(); im.onload=()=>{ mctx.clearRect(0,0,gw,gh); mctx.drawImage(im,0,0,gw,gh); maskDirty=true; needDraw=true; afAll(); }; im.src=png; }
  function maskEmpty(){ const d=mctx.getImageData(0,0,gw,gh).data; for(let i=3;i<d.length;i+=4) if(d[i]) return false; return true; }
  function nearTree(x,y,d){ const d2=d*d; for(let i=0;i<treeArr.length;i+=3){ const dx=treeArr[i]-x, dy=treeArr[i+1]-y; if(dx*dx+dy*dy<d2) return true; } return false; }
  function plantAt(X,Y){ const rp=env.size.trees/M, n=Math.max(1,Math.round(Math.PI*env.size.trees*env.size.trees/220)); let added=0;
    for(let i=0;i<n&&treeArr.length/3<MAXTREE;i++){ const a=Math.random()*6.2832, d=Math.sqrt(Math.random())*rp, x=X+Math.cos(a)*d, y=Y+Math.sin(a)*d;
      if(x<1||y<1||x>G.w-1||y>G.h-1||nearTree(x,y,7/M)) continue; treeArr.push(Math.round(x*10)/10,Math.round(y*10)/10,Math.round((.8+Math.random()*.45)*100)/100); added++; }
    if(added){ treesUpd(); treeCount(); } if(treeArr.length/3>=MAXTREE&&pst&&!pst.full){ pst.full=true; toast(`木は ${MAXTREE.toLocaleString()}本までです`); } }
  function cutAt(X,Y){ const rp=env.size.trees/M, r2=rp*rp, out=[]; for(let i=0;i<treeArr.length;i+=3){ const dx=treeArr[i]-X, dy=treeArr[i+1]-Y; if(dx*dx+dy*dy>r2) out.push(treeArr[i],treeArr[i+1],treeArr[i+2]); }
    if(out.length!==treeArr.length){ treeArr=out; treesUpd(); treeCount(); }
    // 林の木も：消した丸をおぼえる（近い丸とは まとめる）
    eraseDot(X,Y,rp); afArea(X,Y,rp+1.5); } // 絵の ふち（なめらかにした所）の木も たしかめる
  const treeCount=()=>{ edTreeN.textContent=tSel&&ed.on&&ed.tool==="tree"&&env.mode.trees==="move"?(tSel.k==="af"?"林の 木":"植えた 木"):`${(treeArr.length/3).toLocaleString()}本`; };
  // なぞる（1本指・マウスの左）。2本目の指が来たら、いまの1回は取り消して 地図の操作へ
  let pst=null; const pIds=new Set();
  function envSnap(){ const k=tk(), h=env.hist[k]; h.push(k==="snow"?mctx.getImageData(0,0,gw,gh):{t:treeArr.slice(),e:eraseA.slice()}); if(h.length>20) h.shift(); }
  function envRestore(k,v){ if(k==="snow"){ mctx.putImageData(v,0,0); maskDirty=true; afAll(); }
    else { treeArr=v.t; const id=ectx.createImageData(FW,FH); for(let i=0;i<v.e.length;i++) id.data[i*4+3]=v.e[i]; ectx.putImageData(id,0,0); eraseA=v.e.slice(); treesUpd(); treeCount(); afAll(); } }
  function paintAt(g){ const k=tk(), add=env.mode[k]==="add", step=Math.max(.8,env.size[k]/M*.35);
    const go=(X,Y)=>{ if(k==="snow"){ stampSnow(X,Y,add); const r=env.size.snow/M; maskRect(X,Y,r); afArea(X,Y,r); } else if(add) plantAt(X,Y); else cutAt(X,Y); };
    if(!pst.last){ go(g[0],g[1]); pst.last=g; }
    else { const [x0,y0]=pst.last, d=Math.hypot(g[0]-x0,g[1]-y0); if(d<step) return; const n=Math.ceil(d/step); for(let i=1;i<=n;i++) go(x0+(g[0]-x0)*i/n,y0+(g[1]-y0)*i/n); pst.last=g; }
    if(!env.dirty[k]){ env.dirty[k]=true; } edBar(); }
  box.addEventListener("pointerdown",e=>{ if(!isPaint()||e.target!==renderer.domElement) return; pIds.add(e.pointerId);
    if(pst){ if(!pst.multi){ pst.multi=true; const k=tk(), h=env.hist[k]; if(h.length) envRestore(k,h.pop()); edBar(); } showRing(null); return; }
    if(e.pointerType==="mouse"&&e.button!==0){ pst={id:e.pointerId,multi:true}; return; }
    const g=pickGround(e.clientX,e.clientY); pst={id:e.pointerId,multi:false,last:null}; envSnap(); if(g) paintAt(g); showRing(g); },true);
  box.addEventListener("pointermove",e=>{ if(!isPaint()) return; const g=pickGround(e.clientX,e.clientY);
    if(pst&&!pst.multi&&e.pointerId===pst.id&&g) paintAt(g); if(!pst||!pst.multi) showRing(g); },true);
  const pEnd=e=>{ if(!pIds.has(e.pointerId)&&!(pst&&pst.id===e.pointerId)) return; pIds.delete(e.pointerId); if(!pIds.size) pst=null; };
  box.addEventListener("pointerup",pEnd,true); box.addEventListener("pointercancel",pEnd,true);
  renderer.domElement.addEventListener("pointerleave",()=>{ if(!pst) showRing(null); });
  function envUndo(){ if(isObj()){ const k=okey(), h=env.hist[k]; if(!h.length) return; const v=JSON.parse(h.pop()); if(k==="blds") bldEdit=v; else jmpEdit=v; obj.sel=null; objRebuild(k); return; }
    const k=tk(), h=env.hist[k]; if(ed.tool==="lift"||!h.length) return; envRestore(k,h.pop()); env.dirty[k]=true; tSel=null; fineKey=""; selShow(); edBar(); }
  async function envSave(){ const jobs=[];
    if(env.dirty.snow) jobs.push(["snow",{png:maskEmpty()?"":maskCv.toDataURL("image/png")}]);
    if(env.dirty.trees) jobs.push(["trees",{t:treeArr.slice(),em:eraseEmpty()?"":eraseCv.toDataURL("image/png")}]);
    if(env.dirty.lifts) jobs.push(["lifts",{L:JSON.parse(JSON.stringify(LSET))}]);
    if(env.dirty.blds) jobs.push(["blds",{d:objWork("blds").d.slice(),a:objWork("blds").a.map(b=>b.slice())}]);
    if(env.dirty.park){ const p=objWork("park").p.map(b=>b.slice()); jobs.push(["park",{p}],["jumps",{j:p.filter(b=>!b[4]).map(b=>b.slice(0,4))}]); } // 前の アプリにも ジャンプ台は 出る よう、jumps にも
    if(!jobs.length){ toast("変えた所は ありません"); return; }
    const b=$("#edSave"); b.disabled=true; b.textContent="保存中…"; let where="db";
    try{ for(const [k,v] of jobs){ const w=await saveEnv(k,v); if(where!=="refused") where=w; env.dirty[k]=false; } toast(where==="db"?"保存しました。このアプリの3Dの地図に出ます":where==="refused"?"共有の データに 保存できなかったので、この端末だけに 保存しました":"この端末に保存しました"); }
    catch(err){ toast(err&&err.code==="quota_exceeded"?"保存できる量をこえました":"保存できませんでした。少し待ってからもう一度押してください"); }
    b.disabled=false; b.textContent="保存"; edBar(); }
  function edBar(){ toolBtns.forEach(b=>{ const t=b.dataset.tool; b.classList.toggle("dirty",t==="snow"?env.dirty.snow:t==="tree"?env.dirty.trees:t==="lift"?env.dirty.lifts:t==="bld"?env.dirty.blds:t==="jump"?env.dirty.park:false); });
    if(ed.tool==="course") $("#edUndo").disabled=!ed.hist.length; else if(ed.tool==="bld"||ed.tool==="jump") $("#edUndo").disabled=!env.hist[okey()].length; else if(ed.tool!=="lift") $("#edUndo").disabled=!env.hist[tk()].length; }
  // リフト：支柱の間隔・高さ
  LIFTS3D.forEach(Lf=>{ const o=document.createElement("option"); o.value=Lf.id; o.textContent=Lf.name||Lf.chip||Lf.id; edLiftSel.appendChild(o); });
  function liftUI(){ const id=edLiftSel.value, e=liftSet(id); $("#edGap").value=e.gap; $("#edGapV").textContent=e.gap+"m"; $("#edH").value=e.h; $("#edHV").textContent=e.h+"m";
    $("#edLMode").hidden=!hasTowers(id); $$("#edLMode [data-m]").forEach(b=>b.setAttribute("aria-pressed",String((b.dataset.m==="even")===e.even))); $("#edGap").closest("label").hidden=!e.even;
    Object.entries(liftObj).forEach(([lid,o])=>o.set(lid===id)); needDraw=true; }
  function liftView(o,ms){ const dx=o.b[0]-o.a[0], dy=o.b[1]-o.a[1], L=Math.hypot(dx,dy)*M, c=P3((o.a[0]+o.b[0])/2,(o.a[1]+o.b[1])/2,0);
    let az=Math.atan2(dx,-dy); const df=a=>Math.abs(Math.atan2(Math.sin(a-AZ),Math.cos(a-AZ))); if(df(az+Math.PI)<df(az)) az+=Math.PI;
    flyTo(c,Math.min(4000,Math.max(260,fitDist(L)*.95)),az,1.18,ms==null?900:ms); }
  edLiftSel.onchange=()=>{ liftUI(); const o=liftObj[edLiftSel.value]; if(o) liftView(o); };
  let liftT=0; function liftInput(){ const id=edLiftSel.value, d=liftDef(id), g=+$("#edGap").value, h=+$("#edH").value, even=!hasTowers(id)||$("#edLMode [data-m=\"even\"]").getAttribute("aria-pressed")==="true";
    const e={h}; if(even){ e.gap=g; if(hasTowers(id)) e.even=true; } LSET[id]=e; if(h===d.h&&(hasTowers(id)?!even:g===d.gap)) delete LSET[id];
    $("#edGapV").textContent=g+"m"; $("#edHV").textContent=h+"m"; env.dirty.lifts=true; edBar();
    clearTimeout(liftT); liftT=setTimeout(()=>{ rebuildLifts(); liftUI(); },120); }
  $("#edGap").oninput=liftInput; $("#edH").oninput=liftInput;
  $$("#edLMode [data-m]").forEach(b=>b.onclick=()=>{ $$("#edLMode [data-m]").forEach(x=>x.setAttribute("aria-pressed",String(x===b))); $("#edGap").closest("label").hidden=b.dataset.m!=="even"; liftInput(); });
  // リセット：木・建物・ジャンプ台を 最初の 形に（2回 押す。「↶ 戻す」で 取り消せる。「保存」で 決まる）
  const edOrig=$("#edOrig"); let origT=0;
  function origSure(on){ edOrig.classList.toggle("sure",on); edOrig.textContent=on?"もう一度":"リセット"; clearTimeout(origT); if(on) origT=setTimeout(()=>origSure(false),3000); }
  edOrig.onclick=()=>{ if(!edOrig.classList.contains("sure")){ origSure(true); return; } origSure(false);
    const D=k=>envClean(k,(SEED3D.env3d||{})[k]); // 最初の 形＝アプリの はじめの データ（アーティファクトで 作った 形を 入れてある。なければ 航空写真の まま）
    if(isObj()){ const k=okey(), d=D(k); objSnap(k); if(k==="blds") bldEdit=d?{d:d.d.slice(),a:d.a.map(b=>b.slice())}:{d:[],a:[]}; else { const dj=D("jumps"); jmpEdit={p:d?d.p.map(b=>b.slice()):dj?dj.j.map(b=>[...b,0]):[]}; } obj.sel=null; objRebuild(k); }
    else if(ed.tool==="tree"){ const d=D("trees"); envSnap(); tSel=null; treeArr=d?d.t.slice():[]; treesUpd(); treeCount(); eraseLoad(d,afAll); afAll(); env.dirty.trees=true; edBar(); }
    else return;
    toast(ed.tool==="bld"?"建物を 最初の 形に もどしました（「保存」で 決まります）":ed.tool==="jump"?"パークを 最初の 形に もどしました（「保存」で 決まります）":"木を 最初の 形に もどしました（「保存」で 決まります）"); };
  $("#edLiftReset").onclick=()=>{ delete LSET[edLiftSel.value]; env.dirty.lifts=true; rebuildLifts(); liftUI(); edBar(); toast("支柱を写真の位置・ふつうの高さにもどしました（「保存」で決まります）"); };
  $$("#edPMode [data-m]").forEach(b=>b.onclick=()=>{ env.mode[tk()]=b.dataset.m; edTool(ed.tool); });
  edSize.oninput=()=>{ const k=tk(); env.size[k]=+edSize.value; edSizeV.textContent=edSize.value+"m"; if(ring.visible){ const r=env.size[k]; ring.scale.set(r,r,r); needDraw=true; } };
  toolBtns.forEach(b=>b.onclick=()=>{ if(b.dataset.tool!==ed.tool){ if(ed.tool==="course") edKeep(); edTool(b.dataset.tool); } else helpShow(true); });
  const HELP={snow:"なぞった所を、雪の白で ぬれます（「消す」で もとにもどる）。地図は2本指（パソコンは右ドラッグ・ホイール）で動かせます",
    tree:"🌲 植える：なぞった所に 木が 生えます（細く すると 1本ずつ）。🪓 消す：なぞった所の 木を とります（林の 木も）。✋ 動かす：1本 押して えらび、ドラッグか ← ↑ ↓ → で 1mずつ・🗑 で その 木だけ 消す。地図は 2本指で 動かせます",
    bld:"➕ 建てる：押した所に 建てます（小・中・大と 屋根の 色）。✋ 動かす：ドラッグで 動かし、えらぶと ⟲⟳ 15°・↺↻ 1°・長さ／はば 1m・← ↑ ↓ → 1m ずつ（右上に 大きさと 向き）。🗑 消す：押した 建物を 消します（元からの 建物も）",
    jump:"左の 一覧で 置く 物（ジャンプ台・ジブ 5種・ハーフパイプ）を えらび、➕ 置く：押した所に 下りの 向きで 置きます（小・中・大）。✋ 動かす：ドラッグで 動かし、えらぶと ⟲⟳ 15°・↺↻ 1°・← ↑ ↓ → 1m ずつ（種類・大きさも 変えられます）。🗑 消す：押した 物を 消します。⛷ フリーランで ジブに まっすぐ 乗ると すべり、◀▶ で 板を 横に。パイプは 壁へ 曲がって のぼると、ふちから とびます",
    lift:"支柱は、航空写真で見える位置に立てています（「📏 等間隔」で間隔を自分で決められます）。高さも変えられます。ワイヤーが地面に近い所の支柱は、自動で少し高くなります"};
  // ===== 🏠 建物・⛷ パーク（ジャンプ台・ジブ・ハーフパイプ）：➕ 建てる（置く）・✋ 動かす（ドラッグ。⟲⟳ で 回す、小・中・大）・🗑 消す。元から ある 建物も 消したり 動かしたり できる =====
  const OSZ=[[8,6],[14,10],[24,14]], ROOFS=["#8a3b2c","#5d6470","#2f5f8f","#3f6b4a","#b08a3c"], edObjN=$("#edObjN"), edObj=$("#edObj"), edObj2=$("#edObj2"), edRoof=$("#edRoof"), edKind=$("#edKind");
  const obj={mode:{bld:"add",jump:"add"},size:{bld:1,jump:1},kind:0,roof:ROOFS[0],sel:null,drag:null}; // kind＝置く 物（0 ジャンプ台・1〜5 ジブ・6 ハーフパイプ）
  Object.assign(env.dirty,{blds:false,park:false}); Object.assign(env.hist,{blds:[],park:[]});
  const isObj=()=>ed.on&&(ed.tool==="bld"||ed.tool==="jump"), okey=()=>ed.tool==="bld"?"blds":"park";
  ROOFS.forEach(c=>{ const b=document.createElement("button"); b.type="button"; b.dataset.c=c; b.style.setProperty("--c",c); b.setAttribute("aria-label","屋根の 色"); b.setAttribute("aria-pressed",String(c===obj.roof)); edRoof.appendChild(b); });
  const selRing=new THREE.Mesh(new THREE.RingGeometry(.92,1,56),new THREE.MeshBasicMaterial({color:0xffd23a,transparent:true,opacity:.95,depthTest:false,side:THREE.DoubleSide})); selRing.rotation.x=-Math.PI/2; selRing.renderOrder=21; selRing.visible=false; scene.add(selRing);
  function objWork(k){ // 下書き（はじめて さわる とき、いまの データから 写す）
    if(k==="blds"){ if(!bldEdit){ const E=PAGE.ENV3D.blds||{}; bldEdit={d:(E.d||[]).slice(),a:(E.a||[]).map(b=>b.slice())}; } return bldEdit; }
    if(!jmpEdit) jmpEdit={p:parkList().map(b=>b.slice())}; return jmpEdit; }
  function objSnap(k){ const h=env.hist[k]; h.push(JSON.stringify(objWork(k))); if(h.length>30) h.shift(); }
  function objRebuild(k,quiet){ if(k==="blds") bldBuild(); else jmpBuild(); if(!quiet){ env.dirty[k]=true; edBar(); } objCount(); selShow(); }
  const objCount=()=>{ if(!isObj()) return; const s=obj.sel, dg=v=>((Math.round(v*180/Math.PI)%360)+360)%360; // えらんだ 物は 大きさと 向き（上から 見て 時計まわりに 増える）
    if(s&&(s.k==="blds")===(ed.tool==="bld")){ if(s.k==="blds"){ const b=bldCur.find(b=>b[6]===s.ref); if(b){ edObjN.textContent=`${+b[2].toFixed(1)}×${+b[3].toFixed(1)}m・${dg(b[4])}°`; return; } }
      else { const p=pkCur[s.ref]; if(p){ edObjN.textContent=`${PK_NAME[p.t]}・${["小","中","大"][p.zs]}・${dg(-p.h)}°`; return; } } }
    if(ed.tool==="bld"){ const w=bldEdit||PAGE.ENV3D.blds||{d:[],a:[]}; edObjN.textContent=`${bldCur.length}棟`+((w.d||[]).length||(w.a||[]).length?`（消した ${(w.d||[]).length}・建てた ${(w.a||[]).length}）`:""); } else { const n=[0,0,0]; pkCur.forEach(p=>n[p.t===6?2:p.t?1:0]++); edObjN.textContent=n[1]||n[2]?`台${n[0]}・ジブ${n[1]}・パイプ${n[2]}`:`${n[0]}台`; } };
  // 押した 所の 建物（bldCur の 1つ）／ジャンプ台（番号）
  function bldHitAt(X,Y,pad){ let best=null, bd=1e9; bldCur.forEach(b=>{ const [x,y,L,W,a]=b, dx=(X-x)*M, dy=(Y-y)*M, lu=dx*Math.cos(a)+dy*Math.sin(a), lv=-dx*Math.sin(a)+dy*Math.cos(a);
      if(Math.abs(lu)<L/2+pad&&Math.abs(lv)<W/2+pad){ const d=Math.hypot(dx,dy); if(d<bd){ bd=d; best=b; } } }); return best; }
  function jmpHitAt(X,Y,pad){ const E=objWork("park"); let best=-1, bd=1e9; E.p.forEach(([x,y,h,z,t],i)=>{ const D=pkDim(t||0,z), W=t===6?D.Wc:D.W, dx=(X-x)*M, dy=(Y-y)*M, u=dx*Math.sin(h)+dy*Math.cos(h), v=dx*Math.cos(h)-dy*Math.sin(h);
      if(u>-pad&&u<D.L+pad&&Math.abs(v)<W/2+pad){ const d=Math.hypot(dx-Math.sin(h)*D.L/2,dy-Math.cos(h)*D.L/2)+(t===6?1000:0); if(d<bd){ bd=d; best=i; } } }); return best; } // パイプは あとまわし（中の ジブも えらべる）
  function pkReshape(v,z,t){ const L0=pkDim(v[4]||0,v[3]).L, L=pkDim(t,z).L, cx=v[0]+Math.sin(v[2])*L0/2/M, cy=v[1]+Math.cos(v[2])*L0/2/M; v[3]=z; v[4]=t; v[0]=Math.round((cx-Math.sin(v[2])*L/2/M)*100)/100; v[1]=Math.round((cy-Math.cos(v[2])*L/2/M)*100)/100; } // 大きさ・種類を かえても まん中は そのまま
  function pkSync(i){ const b=objWork("park").p[i]; if(!b) return; obj.kind=b[4]||0; obj.size.jump=b[3]; edKind.value=String(obj.kind); $$("#edOSize [data-s]").forEach(x=>x.setAttribute("aria-pressed",String(+x.dataset.s===b[3]))); } // えらんだ 物の 種類・大きさを 道具に
  // 元から ある 建物を 動かす・回す・大きさを 変える ときは、「消して、同じ 物を 建てる」に する
  function bldOwn(src){ const w=objWork("blds"); if(typeof src==="string") return +src.slice(1); const b=BLDS[src]; if(!w.d.includes(src)) w.d.push(src); w.a.push([b[0],b[1],b[2],b[3],b[4],b[5]]); return w.a.length-1; }
  function selShow(){ const s=obj.sel; let c=null, r=0;
    if(s&&isObj()&&((s.k==="blds")===(ed.tool==="bld"))){ if(s.k==="blds"){ const b=bldCur.find(b=>b[6]===s.ref); if(b){ c=P3(b[0],b[1],2.5); r=Math.hypot(b[2],b[3])/2+1.5; } }
      else { const p=pkCur[s.ref]; if(p){ c=new THREE.Vector3(p.x+Math.sin(p.h)*p.L/2,0,p.z+Math.cos(p.h)*p.L/2); c.y=hTop(c.x,c.z)+2.5; r=Math.hypot(p.L,p.W)/2+1.2; } } }
    else if(ed.on&&ed.tool==="tree"&&env.mode.trees==="move"&&tSel){ const p=tPos(tSel); c=P3(p[0],p[1],1.2); r=2.6*Math.max(.7,p[2]); }
    if(c){ selRing.position.copy(c); selRing.scale.set(r,r,r); selRing.visible=true; } else selRing.visible=false; needDraw=true; fineShow(); }
  function camAngles(){ const f=new THREE.Vector3(); camera.getWorldDirection(f); return {fwd:Math.atan2(f.x,f.z),side:Math.atan2(f.x,-f.z)}; } // 見ている 向き／画面の 横
  function objAdd(g){ const k=okey(); if(k==="park"&&objWork(k).p.length>=MAXPARK){ toast(`パークに 置けるのは ${MAXPARK}こ までです`); return; } objSnap(k);
    if(k==="blds"){ const w=objWork(k), [L,W]=OSZ[obj.size.bld]; w.a.push([Math.round(g[0]*100)/100,Math.round(g[1]*100)/100,L,W,Math.round(camAngles().side*1000)/1000,obj.roof]); obj.sel={k,ref:"a"+(w.a.length-1)}; }
    else { const w=objWork(k), z=obj.size.jump, t=obj.kind, D=pkDim(t,z), c=P3(g[0],g[1],0), fl=frFall(c.x,c.z,Math.max(6,D.L/5)), h=fl[2]>.02?Math.atan2(fl[0],fl[1]):camAngles().fwd; // 下りの 向き（押した 所が まん中）
      w.p.push([Math.round((g[0]-Math.sin(h)*D.L/2/M)*100)/100,Math.round((g[1]-Math.cos(h)*D.L/2/M)*100)/100,Math.round(h*1000)/1000,z,t]); obj.sel={k,ref:w.p.length-1}; }
    objRebuild(k); }
  function objDel(g){ const k=okey();
    if(k==="blds"){ const b=bldHitAt(g[0],g[1],1); if(!b){ toast("建物を 押してください"); return; } objSnap(k); const w=objWork(k);
      if(typeof b[6]==="string") w.a.splice(+b[6].slice(1),1); else if(!w.d.includes(b[6])) w.d.push(b[6]); }
    else { const i=jmpHitAt(g[0],g[1],1); if(i<0){ toast("パークの 物（台・ジブ・パイプ）を 押してください"); return; } objSnap(k); objWork(k).p.splice(i,1); }
    obj.sel=null; objRebuild(k); }
  function objSelect(g){ const k=okey(); if(k==="blds"){ const b=bldHitAt(g[0],g[1],1); obj.sel=b?{k,ref:b[6]}:null; } else { const i=jmpHitAt(g[0],g[1],1); obj.sel=i>=0?{k,ref:i}:null; if(i>=0) pkSync(i); } selShow(); }
  // えらんだ 物を 変える（f が 中身を 書きかえる）。元から ある 建物は 自分の 物に してから
  function objEditSel(f,noSnap){ const s=obj.sel; if(!s||(s.k==="blds")!==(ed.tool==="bld")) { toast(ed.tool==="bld"?"✋ 動かす で 建物を えらんでください":"✋ 動かす で パークの 物を えらんでください"); return; }
    if(!noSnap) objSnap(s.k); if(s.k==="blds"){ const i=bldOwn(s.ref); s.ref="a"+i; f(objWork("blds").a[i]); } else f(objWork("park").p[s.ref]); objRebuild(s.k); }
  function objRot(d){ objEditSel(b=>{ if(ed.tool==="bld") b[4]=Math.round((b[4]-d)*1000)/1000; else { const L=pkDim(b[4]||0,b[3]).L, cx=b[0]+Math.sin(b[2])*L/2/M, cy=b[1]+Math.cos(b[2])*L/2/M; b[2]=Math.round((b[2]+d)*1000)/1000; b[0]=Math.round((cx-Math.sin(b[2])*L/2/M)*100)/100; b[1]=Math.round((cy-Math.cos(b[2])*L/2/M)*100)/100; } }); } // 台・ジブ・パイプは まん中を 中心に 回す
  $("#edRotL").onclick=()=>objRot(Math.PI/12); $("#edRotR").onclick=()=>objRot(-Math.PI/12); // ⟲＝上から 見て 反時計まわり（建物の 角度は 増えると 時計まわり、台の 向きは 増えると 反時計まわり）
  $$("#edOMode [data-m]").forEach(b=>b.onclick=()=>{ obj.mode[ed.tool]=b.dataset.m; edTool(ed.tool); });
  $$("#edOSize [data-s]").forEach(b=>b.onclick=()=>{ const z=+b.dataset.s; obj.size[ed.tool]=z; $$("#edOSize [data-s]").forEach(x=>x.setAttribute("aria-pressed",String(x===b)));
    const s=obj.sel; if(s&&(s.k==="blds")===(ed.tool==="bld")) objEditSel(v=>{ if(ed.tool==="bld"){ v[2]=OSZ[z][0]; v[3]=OSZ[z][1]; } else pkReshape(v,z,v[4]||0); }); });
  edKind.onchange=()=>{ obj.kind=+edKind.value||0; const s=obj.sel; if(s&&s.k==="park"&&obj.mode.jump==="move") objEditSel(v=>pkReshape(v,v[3],obj.kind)); }; // ✋ で えらんだ 物は 種類も かえる
  edRoof.querySelectorAll("button").forEach(b=>b.onclick=()=>{ obj.roof=b.dataset.c; edRoof.querySelectorAll("button").forEach(x=>x.setAttribute("aria-pressed",String(x===b)));
    const s=obj.sel; if(s&&s.k==="blds") objEditSel(v=>{ v[5]=obj.roof; }); });
  // 押す・ドラッグ（1本指・マウスの 左）。2本目の 指が 来たら 地図の 操作
  let oTap=null;
  box.addEventListener("pointerdown",e=>{ if(!isObj()||e.target!==renderer.domElement) return; if(e.pointerType==="mouse"&&e.button!==0) return;
    if(oTap){ oTap.multi=true; if(obj.drag){ const d=obj.drag; obj.drag=null; if(d.on){ const h=env.hist[d.k]; if(h.length){ const v=JSON.parse(h.pop()); if(d.k==="blds") bldEdit=v; else jmpEdit=v; objRebuild(d.k,true); } } } return; }
    const g=pickGround(e.clientX,e.clientY); oTap={id:e.pointerId,x:e.clientX,y:e.clientY,t:performance.now(),g,multi:false};
    if(obj.mode[ed.tool]==="move"&&g){ const k=okey(); // 押しただけなら えらぶ だけ（元の 建物も そのまま）。動かしはじめて から 自分の 物に
      if(k==="blds"){ const b=bldHitAt(g[0],g[1],1.5); if(b){ obj.sel={k,ref:b[6]}; obj.drag={k,ref:b[6],ox:b[0]-g[0],oy:b[1]-g[1],t:0,on:false}; } }
      else { const i=jmpHitAt(g[0],g[1],1.5); if(i>=0){ const v=objWork(k).p[i]; obj.sel={k,ref:i}; pkSync(i); obj.drag={k,i,ox:v[0]-g[0],oy:v[1]-g[1],t:0,on:false}; } }
      if(obj.drag){ e.stopPropagation(); e.preventDefault(); selShow(); } } },true);
  box.addEventListener("pointermove",e=>{ if(!obj.drag||!oTap||e.pointerId!==oTap.id||oTap.multi) return; e.stopPropagation(); const d=obj.drag;
    if(!d.on){ if(Math.hypot(e.clientX-oTap.x,e.clientY-oTap.y)<6) return; objSnap(d.k); if(d.k==="blds"){ d.i=bldOwn(d.ref); obj.sel={k:d.k,ref:"a"+d.i}; } d.on=true; }
    const g=pickGround(e.clientX,e.clientY); if(!g) return; const v=d.k==="blds"?objWork("blds").a[d.i]:objWork("park").p[d.i]; v[0]=Math.round(Math.max(1,Math.min(G.w-1,g[0]+d.ox))*100)/100; v[1]=Math.round(Math.max(1,Math.min(G.h-1,g[1]+d.oy))*100)/100;
    const now=performance.now(); if(now-d.t>70){ d.t=now; objRebuild(d.k,true); } },true);
  const oEnd=e=>{ if(!oTap||e.pointerId!==oTap.id) return; const T=oTap; oTap=null;
    if(obj.drag){ const d=obj.drag; obj.drag=null; if(d.on) objRebuild(d.k); else selShow(); return; }
    if(T.multi||!T.g||Math.hypot(e.clientX-T.x,e.clientY-T.y)>10||performance.now()-T.t>700) return; // ずらした ときは 地図の 操作
    const m=obj.mode[ed.tool]; if(m==="add") objAdd(T.g); else if(m==="del") objDel(T.g); else objSelect(T.g); };
  box.addEventListener("pointerup",oEnd,true); box.addEventListener("pointercancel",e=>{ if(oTap&&e.pointerId===oTap.id){ oTap=null; if(obj.drag){ const d=obj.drag; obj.drag=null; if(d.on) objRebuild(d.k); } } },true);
  // ===== 少しずつ 直す：えらんだ 建物（↺↻ 1°・長さ／はば 1m・← ↑ ↓ → 1m）・ジャンプ台（↺↻ 1°・1m）・木（✋ 動かす で 1本 えらんで ドラッグ／1m・🗑 その木だけ）=====
  //  矢印は 画面の 向き（↑＝奥）。1.5秒 以内に 続けて 押した 分は「↶ 戻す」1回で もどる
  function tPos(s){ return s.k==="af"?[AF.x[s.i],AF.y[s.i],AF.s[s.i]]:[treeArr[s.j*3],treeArr[s.j*3+1],treeArr[s.j*3+2]]; }
  const isTreeMove=()=>ed.on&&ed.tool==="tree"&&env.mode.trees==="move", _tv=new THREE.Vector3(), D1=Math.PI/180;
  const clampXY=(x,y)=>[Math.round(Math.max(1,Math.min(G.w-1,x))*100)/100,Math.round(Math.max(1,Math.min(G.h-1,y))*100)/100];
  // 押した 木：まわり 25m の 木の 幹の 中ほどを 画面に うつして、指に いちばん 近い 1本（34px 以内）
  function treePick(cx,cy,g){ const rc=renderer.domElement.getBoundingClientRect(), R=25/M; let best=null, bd=34*34;
    const test=(x,y,sc,o)=>{ _tv.copy(P3(x,y,5*sc)).project(camera); if(_tv.z>1) return; const sx=rc.left+(_tv.x+1)/2*rc.width, sy=rc.top+(1-_tv.y)/2*rc.height, d=(sx-cx)**2+(sy-cy)**2; if(d<bd){ bd=d; best=o; } };
    if(AF.n) for(let gx=Math.floor((g[0]-R)/16);gx<=Math.floor((g[0]+R)/16);gx++) for(let gy=Math.floor((g[1]-R)/16);gy<=Math.floor((g[1]+R)/16);gy++){ const a=AF.grid.get(gx+","+gy); if(!a) continue;
      for(const i of a){ if(AF.gone[i]||(AF.x[i]-g[0])**2+(AF.y[i]-g[1])**2>R*R) continue; test(AF.x[i],AF.y[i],AF.s[i],{k:"af",i}); } }
    for(let j=0;j*3<treeArr.length;j++){ const x=treeArr[j*3], y=treeArr[j*3+1]; if((x-g[0])**2+(y-g[1])**2>R*R||plantOff(x,y)) continue; test(x,y,treeArr[j*3+2],{k:"pl",j}); }
    return best; }
  // 林の 木を 1本だけ 消す（林の 木は 地図の 1マス（約3.9m）に 1本なので、その マスだけ）
  function eraseOne(i){ const x=Math.floor(AF.x[i]), y=Math.floor(AF.y[i]); ectx.fillStyle="#000"; ectx.fillRect(x,y,1,1); eraseA[y*FW+x]=255; afArea(AF.x[i],AF.y[i],1.2); }
  // 林の 木を 動かす ときは、元の 所を 消して 植えた 木に する
  function treeOwn(){ if(!tSel||tSel.k==="pl") return; const i=tSel.i; eraseOne(i); treeArr.push(Math.round(AF.x[i]*100)/100,Math.round(AF.y[i]*100)/100,Math.round(AF.s[i]*100)/100); tSel={k:"pl",j:treeArr.length/3-1}; }
  function treeMoved(){ treesUpd(); treeCount(); env.dirty.trees=true; edBar(); selShow(); const p=tPos(tSel); if(plantOff(p[0],p[1])) toast("コースや 建物の 上には 木を 立てられません（そこでは 見えません）"); }
  box.addEventListener("pointerdown",e=>{ if(!isTreeMove()||e.target!==renderer.domElement) return; if(e.pointerType==="mouse"&&e.button!==0) return;
    if(tTap){ tTap.multi=true; if(tTap.on){ const h=env.hist.trees; if(h.length) envRestore("trees",h.pop()); tSel=null; selShow(); edBar(); } return; }
    const g=pickGround(e.clientX,e.clientY), s=g?treePick(e.clientX,e.clientY,g):null; tTap={id:e.pointerId,x:e.clientX,y:e.clientY,multi:false,on:false,t:0,hit:!!s};
    if(s){ const p=tPos(s); tTap.ox=p[0]-g[0]; tTap.oy=p[1]-g[1]; e.stopPropagation(); e.preventDefault(); }
    tSel=s; fineKey=""; selShow(); treeCount(); },true);
  box.addEventListener("pointermove",e=>{ if(!tTap||e.pointerId!==tTap.id||tTap.multi||!tTap.hit||!tSel||!isTreeMove()) return; e.stopPropagation();
    if(!tTap.on){ if(Math.hypot(e.clientX-tTap.x,e.clientY-tTap.y)<6) return; envSnap(); treeOwn(); tTap.on=true; }
    const g=pickGround(e.clientX,e.clientY); if(!g) return; const j=tSel.j, q=clampXY(g[0]+tTap.ox,g[1]+tTap.oy); treeArr[j*3]=q[0]; treeArr[j*3+1]=q[1];
    const now=performance.now(); if(now-tTap.t>60){ tTap.t=now; treesUpd(); selShow(); } },true);
  const tEnd=e=>{ if(!tTap||e.pointerId!==tTap.id) return; const T=tTap; tTap=null; if(T.on) treeMoved(); };
  box.addEventListener("pointerup",tEnd,true); box.addEventListener("pointercancel",tEnd,true);
  // 画面の 向きで 1m（地図の px）
  function nudgeVec(f){ const m={mU:[0,1],mD:[0,-1],mR:[1,0],mL:[-1,0]}[f]; if(!m) return null;
    const u=new THREE.Vector3(0,1,0).applyQuaternion(camera.quaternion), r=new THREE.Vector3(1,0,0).applyQuaternion(camera.quaternion); u.y=0; r.y=0;
    if(u.lengthSq()<1e-8) u.set(0,0,-1); if(r.lengthSq()<1e-8) r.set(1,0,0); u.normalize(); r.normalize();
    return [(r.x*m[0]+u.x*m[1])/M,(r.z*m[0]+u.z*m[1])/M]; }
  function fineDo(f){ const now=performance.now(), t=ed.tool;
    if(t==="tree"){ if(!tSel) return;
      if(f==="del"){ envSnap(); if(tSel.k==="af") eraseOne(tSel.i); else treeArr.splice(tSel.j*3,3); tSel=null; fineKey=""; treesUpd(); env.dirty.trees=true; edBar(); selShow(); treeCount(); return; }
      const d=nudgeVec(f); if(!d) return; if(!(fineKey==="tree"&&now-fineT<1500)) envSnap(); treeOwn(); const j=tSel.j, q=clampXY(treeArr[j*3]+d[0],treeArr[j*3+1]+d[1]); treeArr[j*3]=q[0]; treeArr[j*3+1]=q[1]; fineKey="tree"; fineT=now; treeMoved(); return; }
    const s=obj.sel; if(!s) return; const merge=fineKey===s.k+":"+s.ref&&now-fineT<1500, d=nudgeVec(f);
    objEditSel(v=>{ if(s.k==="blds"){ if(f==="rl") v[4]-=D1; else if(f==="rr") v[4]+=D1; else if(f==="l-") v[2]=Math.max(4,v[2]-1); else if(f==="l+") v[2]=Math.min(60,v[2]+1); else if(f==="w-") v[3]=Math.max(3,v[3]-1); else if(f==="w+") v[3]=Math.min(40,v[3]+1);
        v[4]=Math.round(v[4]*10000)/10000; v[2]=Math.round(v[2]*100)/100; v[3]=Math.round(v[3]*100)/100; }
      else if(f==="rl"||f==="rr"){ const J=pkDim(v[4]||0,v[3]), cx=v[0]+Math.sin(v[2])*J.L/2/M, cy=v[1]+Math.cos(v[2])*J.L/2/M; v[2]=Math.round((v[2]+(f==="rl"?D1:-D1))*10000)/10000; v[0]=Math.round((cx-Math.sin(v[2])*J.L/2/M)*100)/100; v[1]=Math.round((cy-Math.cos(v[2])*J.L/2/M)*100)/100; }
      if(d){ const q=clampXY(v[0]+d[0],v[1]+d[1]); v[0]=q[0]; v[1]=q[1]; } },merge);
    if(obj.sel){ fineKey=obj.sel.k+":"+obj.sel.ref; fineT=now; } }
  edFine.querySelectorAll("[data-f]").forEach(b=>b.onclick=()=>{ fineDo(b.dataset.f); b.blur(); });
  // 微調整の 行：えらんだ 物が ある ときだけ（建物・台は 3行目、木は 2行目）
  function fineShow(){ const t=ed.tool, ob=t==="bld"||t==="jump", s=obj.sel;
    const on=ed.on&&((ob&&!!s&&((s.k==="blds")===(t==="bld")))||(t==="tree"&&env.mode.trees==="move"&&!!tSel));
    edFine.hidden=!on; edFine.style.top=(t==="tree"?108:156)+"px";
    edFine.querySelectorAll("[data-f]").forEach(b=>{ const f=b.dataset.f; b.hidden=!(f==="del"?t==="tree":(f==="rl"||f==="rr")?ob:(f==="l-"||f==="l+"||f==="w-"||f==="w+")?t==="bld":true); });
    box.classList.toggle("edrow3",on&&ob); if(t==="tree") box.classList.toggle("edrow2",on);
    if(ob) objCount(); else if(t==="tree") treeCount(); }
  function edTool(t){ ed.tool=t; ed.lastTool=t; toolBtns.forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.tool===t)));
    const course=t==="course", paint=t==="snow"||t==="tree", lift=t==="lift", ob=t==="bld"||t==="jump";
    $("#m3dEdit .ed-course").hidden=!course; edPaint.hidden=!paint; edLiftRow.hidden=!lift; edLiftSet.hidden=!lift; edObj.hidden=!ob; edObj2.hidden=!ob; edRoof.hidden=t!=="bld"; edKind.hidden=t!=="jump"; if(t==="jump") edKind.value=String(obj.kind);
    edGroup.visible=course; controls.paint=paint||(ob&&obj.mode[t]==="move"); pst=null; pIds.clear(); oTap=null; obj.drag=null; tSel=null; tTap=null; fineKey=""; if(!paint) showRing(null); edMetaShow();
    if(ob){ $$("#edOMode [data-m]").forEach(b=>{ b.setAttribute("aria-pressed",String(b.dataset.m===obj.mode[t])); if(b.dataset.m==="add") b.textContent=t==="bld"?"➕ 建てる":"➕ 置く"; });
      $$("#edOSize [data-s]").forEach(b=>b.setAttribute("aria-pressed",String(+b.dataset.s===obj.size[t]))); objCount(); }
    selShow();
    $("#edDel").hidden=!course; $("#edReset").hidden=!course||!PAGE.ovr3d[ed.id]; $("#edUndo").hidden=lift; $("#edLiftReset").hidden=!lift; edOrig.hidden=!(ob||t==="tree"); origSure(false);
    if(paint){ const k=tk(); edSize.min=k==="snow"?10:6; edSize.max=k==="snow"?120:80; edSize.value=env.size[k]; edSizeV.textContent=env.size[k]+"m"; edTreeN.hidden=k!=="trees"; treeCount();
      $$("#edPMode [data-m]").forEach(b=>{ const m=b.dataset.m; b.setAttribute("aria-pressed",String(m===env.mode[k])); b.textContent=m==="add"?(k==="snow"?"❄ ぬる":"🌲 植える"):m==="del"?(k==="snow"?"🧽 消す":"🪓 消す"):"✋ 動かす"; b.hidden=m==="move"&&k!=="trees"; });
      edSize.closest(".ed-size").hidden=env.mode[k]==="move"; }
    if(lift){ if(!edLiftSel.value&&LIFTS3D.length) edLiftSel.value=LIFTS3D[0].id; liftUI(); const o=liftObj[edLiftSel.value]; if(o) liftView(o); }
    else Object.values(liftObj).forEach(o=>o.set(false));
    if(course) edDraw(); else $("#edHelp").textContent=HELP[t]; helpShow(true); edBar(); needDraw=true; }
  // 説明：道具を えらんだ ときに 出し、地図を さわったら うすく 消す（今の 道具を もう一度 押すと また 出る）。コースの 説明は 出したまま
  let helpTxt=""; function helpShow(force){ const h=$("#edHelp"); if(force||h.textContent!==helpTxt){ helpTxt=h.textContent; h.classList.remove("fade"); } }
  box.addEventListener("pointerup",()=>{ if(!ed.on||ed.tool==="course") return; const t=$("#edHelp").textContent; setTimeout(()=>{ const h=$("#edHelp"); if(ed.on&&ed.tool!=="course"&&h.textContent===t) h.classList.add("fade"); },900); });
  // 共有のデータが変わったら（編集中の変更は消さない）
  function envChanged(k){ const v=PAGE.ENV3D[k]; if(ed.on&&env.dirty[k]) return;
    if(k==="snow") loadMask(v&&v.png);
    else if(k==="trees"){ tSel=null; treeArr=v?v.t.slice():[]; treesUpd(); treeCount(); eraseLoad(v,afAll); afAll(); selShow(); }
    else if(k==="lifts"){ Object.keys(LSET).forEach(id=>{ delete LSET[id]; }); if(v) Object.assign(LSET,JSON.parse(JSON.stringify(v.L))); rebuildLifts(); if(ed.on&&ed.tool==="lift") liftUI(); }
    else if(k==="blds"||k==="jumps"||k==="park"){ const q=k==="blds"?k:"park"; if(ed.on&&env.dirty[q]) return; if(k==="jumps"&&PAGE.ENV3D.park) return; // パークの データが あれば 前の ジャンプ台だけの データは 使わない
      if(q==="blds") bldEdit=null; else jmpEdit=null; env.dirty[q]=false; env.hist[q]=[]; if(obj.sel&&obj.sel.k===q) obj.sel=null; objRebuild(q,true); } }
  $("#drawBtn").onclick=()=>{ const f=PAGE.selected&&findItem(PAGE.selected); edStart(f&&f.kind==="course"&&(COURSE_IDS.has(PAGE.selected)||isMy(PAGE.selected))?PAGE.selected:"centerB"); };
  function refreshCourse(id){ const c=course3d(id); if(!c) return; buildCourse(c); if(COURSE_IDS.has(id)) buildSigns(); needDraw=true; afLater();
    if(ed.on){ if(courseObj[id]){ courseObj[id].grp.visible=ed.id!==id; courseObj[id].set(.35); } if(ed.id===id&&!ed.dirty) edOpen(id,true); edOptions(); } }
  // 大きさ
  function resize(){ const w=box.clientWidth, h=box.clientHeight; if(!w||!h) return; LABELS.concat([{d:selLab}]).forEach(L=>{ L.d._w=0; }); vw=w; vh=h; renderer.setSize(w,h,false); camera.aspect=w/h; camera.updateProjectionMatrix(); LK.value=2*Math.tan(camera.fov*Math.PI/360)/h; RES.value.set(w,h); [skier,rider,...ed.markers,...hereSp].forEach(sp=>pxSize(sp,sp.userData.px||16)); needDraw=true; }
  new ResizeObserver(resize).observe(box);
  function theme(){ // 3Dマップは いつも 昼の 光（ページが 夜の 紺でも、地形と 雪は 本物の 昼の 見え方で）
    hemi.intensity=2.4; hemi.color.set(0xc9dcf2); hemi.groundColor.set(0x626a72); sun.intensity=3.3; sun.color.set(0xffeedd); sideMat.color.set(0x8b98a8);
    scene.fog.color.set(0xdfeaf5); skyU.uHor.value.set(0xdfeaf5); skyU.uTop.value.set(0x5d9ad9); skyU.uSun.value=1; skyU.uCloud.value=.75; skyU.uCC.value.set(0xf4f7fb); needDraw=true; }
  // 描く：カメラが動いたとき・動きがあるときだけ（止まっている間は描かない。近くで見ている間は、いすを動かすため少しずつ）
  let running=false, last=0, lastR=0, chairT=0, prevBusy=false, slowN=0, slowT=0, sndM=0; const pc=new THREE.Vector3(), pt=new THREE.Vector3();
  function loop(now){ if(!running) return; if(PAGE.curTab!=="map"){ running=false; SND.stop(); if(RPV.on) rpvCancel(true); return; } requestAnimationFrame(loop);
    const dt=Math.min(.1,(now-last)/1000||0); last=now; gpPoll(dt); const spOn=!!(follow&&anim&&anim.kind==="ski"), frOn=FR.on&&!FR.lift; if(spBtn.hidden===spOn) spBtn.hidden=!spOn; if(camBtn.hidden===(spOn||frOn)) camBtn.hidden=!(spOn||frOn); const gOn=spOn||frOn; if(gearBtn.hidden===gOn) gearBtn.hidden=!gOn; const aOn=(spOn||frOn)&&CAMS[camIdx][0]!=="eye"; if(armBtn.hidden===aOn) armBtn.hidden=!aOn; { const apOn=aOn&&gear!==1; if(armPBtn.hidden===apOn){ armPBtn.hidden=!apOn; if(!apOn) armPkOpen(false); } } { const rb=FR.on&&!FR.lift; if(frRpBtn.hidden===rb) frRpBtn.hidden=!rb; } const povOn=!!follow; if(box.parentElement.classList.contains("pov3d")!==povOn) box.parentElement.classList.toggle("pov3d",povOn); // 腕の 形（💪）は 人が 見える ときだけ
    { const vv=frOn?FR.v:(anim&&anim.v||0), cm=CAMS[camIdx][0], eye=cm==="eye", fk=(spOn||frOn)&&!rideChair&&cm!=="far"&&!(frOn&&FR.crash)?sst(16.7,24,vv):0; // fk＝時速60kmを こえた ぐあい（85kmで 1）
      const cA=frOn&&!eye?chCur():null; fovGoal=spOn||frOn?(eye?eyeW(camFov(cm)):cA?wFov(camFov(cm),cA.w):camFov(cm))+(eye&&vv?Math.max(0,Math.min(14,(vv-6)*.5)):0)+(eye?2:4)*fk:FOV0; if(eye&&fovGoal>140) fovGoal=140; if(RPL.on&&RPL.fov) fovGoal=RPL.fov; spdFxSet(eye&&(spOn||frOn)&&!rideChair?Math.max(0,Math.min(1,(vv-7)/18)):.55*fk);
      spdDir.copy(skFwd); if(frOn) spdDir.y=frSlope(FR.x,FR.z,Math.sin(FR.h),Math.cos(FR.h)); if(spdDir.lengthSq()>1e-6) spdDir.normalize(); speedFx(fk,dt,spdDir); }
    const offOn=follow&&(Math.abs(lookYaw)+Math.abs(lookPitch)>.06||rpAdjOff()); if(frontBtn.hidden===offOn) frontBtn.hidden=!offOn;
    const eyeOn=(spOn||frOn)&&CAMS[camIdx][0]==="eye"; if(!eyeOn&&camera.up.y<.99999) camera.up.set(0,1,0); if(eyeOn!==eyeWas){ eyeWas=eyeOn; $("#m3dHint").firstElementChild.textContent=hintTx(eyeOn&&!rideChair); if(eyeOn&&!rideChair) hintShow(5000);
      if(eyeOn&&!rideChair&&!store.get("eyeTold",false)){ store.set("eyeTold",true); toast("👀 たてに なぞると 目線が 上・下へ、2本指で 見える はば（2回 タップで もとに）"); } if(!rideChair){ camera.near=eyeOn||FR.on?1:5; camera.updateProjectionMatrix(); } if(anim&&anim.kind==="ski") skier.visible=!eyeOn; routeKey=""; }
    { const c=frOn&&!RPL.on&&CAMS[camIdx][0]!=="eye"; if(c!==chWas){ chWas=c; const n=store.get("chTip",0)|0; if(c&&n<2){ store.set("chTip",n+1); toast("🎥 たてに なぞる：角度・2本指で ひらく／とじる：きょり・2本指で 上下に なぞる：見える はば（2回 タップで もとに）"); } } } // 追いかけ カメラの 指の 使い方（はじめの 2回）
    if(eyeOn) for(const id in courseObj){ const o=courseObj[id]; if(o.band.visible) o.band.visible=o.flow.visible=false; }
    if(eyeOn&&!rideChair){ let nr=1; if(fpMode()){ const b=camera.fov*Math.PI/360; nr=Math.max(.25,Math.min(1,Math.cos(b)/Math.sin(Math.min(1.5708,Math.max(0,FP_A-fpTilt)+.12+b)))); } if(Math.abs(camera.near-nr)>.02){ camera.near=nr; projUpd(); needDraw=true; } } // 体の 目線：画面の 下の はしの 雪（目の 高さ 約1.45m・かがむと 低く）が near より 手前に こない ように。広く・下向きほど 近く（1m→0.25m）
    windSnow(eyeOn&&!rideChair&&!reduce,dt);
    flowT.value=now/1000;
    if(Math.abs(camera.fov-fovGoal)>.05){ camera.fov+=(fovGoal-camera.fov)*(1-Math.exp(-dt*7)); if(Math.abs(camera.fov-fovGoal)<.08) camera.fov=fovGoal; projUpd(); needDraw=true; } const hideL=!!(follow&&(anim||FR.on)); if(lab.classList.contains("hide")!==hideL) lab.classList.toggle("hide",hideL); /* 札は、目線のあいだだけ かくす */ update(now,dt); SND.tick(dt); runBarTick(); { const so=FR.on||spOn, sm=FR.on?1:spOn?2:0; if(sndBtn.hidden===so) sndBtn.hidden=!so; if(sm!==sndM){ sndM=sm; if(sm) sndLabel(); } } controls.update(dt);
    const moved=!camera.position.equals(pc)||!controls.target.equals(pt), busy=moved||!!tw||!!anim||FR.on, near=!reduce&&camera.position.distanceTo(controls.target)<2000;
    updateDetail(now);
    if(maskDirty){ maskTex.needsUpdate=true; maskDirty=false; needDraw=true; }
    { const sk=!ed.on&&(FR.on||!!(follow&&anim&&anim.kind==="ski")), rv=ed.on||routeMode!==2; if(courseRoot.visible!==rv){ courseRoot.visible=rv; needDraw=true; } routeLook(eyeWas,sk); } // すべって いる 間は 雪の 上に 細い ガイドの 線だけ（ルートが 🚫 なしの ときは 何も 出さない）
    armViewOff(dt); // 👐 の 表が 人に かぶる ときは 絵を 下へ
    if(!(busy||needDraw||(near&&now-lastR>50))){ prevBusy=false; return; }
    // 画面の 細かさ：動かしている間の 速さを 見て、重ければ 少し 下げ、軽く なったら もどす（読みこみ中の 一時的な 重さで 下がった ままに しない。上げて すぐ 重く なった 細かさには もどさない）
    if(busy&&prevBusy){ slowT+=Math.min(500,now-lastR); if(++slowN>=40){ const avg=slowT/slowN;
        if(avg>30&&pr>1){ if(now-prUpT<20000) prCeil=Math.min(prCeil,pr-.25); pr=Math.max(1,pr-.25); renderer.setPixelRatio(pr); resize(); prT=now; }
        else if(avg<19&&pr<prCeil&&now-prT>4000){ pr=Math.min(prCeil,pr+.25); renderer.setPixelRatio(pr); resize(); prT=prUpT=now; }
        slowN=0; slowT=0; } }
    prevBusy=busy; pc.copy(camera.position); pt.copy(controls.target); needDraw=false;
    moveChairs();
    setsUpdate(); sprayTick(dt); skiTurn(!!(follow&&anim&&anim.kind==="ski"&&!anim.fp&&CAMS[camIdx][0]==="eye"&&!rideChair)||(FR.on&&!anim&&!FR.crash&&!(TRK.on&&(TRK.flip||TRK.spin&&TRK.spin!==3))&&CAMS[camIdx][0]==="eye"),dt);
    if(rSh.visible&&!riderM.visible) rSh.visible=rBlob.visible=false;
    hereVis();
    lastR=now; sky.position.copy(camera.position); if(eyeOn&&!rideChair&&riderM.visible) renderFP(); else renderer.render(scene,camera); placeLabels(); if(RPV.on) rpvFrame(); }
  const fpCam=new THREE.PerspectiveCamera(60,1,.04,80); fpCam.layers.set(1); let fpLay=false;
  function renderFP(){ if(!fpLay){ riderM.traverse(o=>o.layers.enable(1)); scene.traverse(o=>{ if(o.isLight) o.layers.enable(1); }); fpLay=true; } // 人と 光だけ 2つめの 層にも
    riderM.visible=false; renderer.render(scene,camera); riderM.visible=true; if(FR.on&&FR.crash) return; // 転んで いる 間は 体を 描かない（雪に すわった 脚が 目の 前で 大きな かたまりに 見える）
    fpCam.position.copy(camera.position); fpCam.quaternion.copy(camera.quaternion); fpCam.aspect=camera.aspect;
    fpCam.fov=2*Math.atan(Math.tan(eyeFov()*Math.PI/360)*fpWide/FP_K)*180/Math.PI; fpCam.updateProjectionMatrix(); fpCam.updateMatrixWorld(); // 体の 画角は 速さで かえない（板・手が 画面で 落ちつく）。見える はばには あわせる
    const ac=renderer.autoClear; renderer.autoClear=false; renderer.clearDepth(); renderer.render(scene,fpCam); renderer.autoClear=ac; }
  controls.addEventListener("start",()=>{ tw=null; endFollow(); $("#m3dHint").classList.add("gone"); });
  // 確かめ用（アドレスに ?dbg3d のときだけ）：駅の場所と、カメラを置く
  if(/[?&]dbg3d/.test(location.search)) window.__m3d={ri:()=>{ const o={core:0,xc:0,inst:0,other:0,n:0}, cs=new Set(chunks.map(c=>c.mesh)), xs=new Set(XC.map(c=>c.mesh)); // しらべ用：見えている 三角形の 数
      scene.traverseVisible(m=>{ if(!m.isMesh) return; const g=m.geometry, t=(g.index?g.index.count:g.attributes.position?g.attributes.position.count:0)/3; o.n++;
        if(m.isInstancedMesh) o.inst+=t*m.count; else if(cs.has(m)) o.core+=t; else if(xs.has(m)) o.xc+=t; else o.other+=t; }); for(const k in o) o[k]=Math.round(o[k]); o.geo=renderer.info.memory.geometries; o.tex=renderer.info.memory.textures; return o; },xseam:()=>{ const E=new Map(), key=(p,a)=>Math.round(p[a*3]*100)+","+Math.round(p[a*3+2]*100)+","+Math.round(p[a*3+1]*100); let bad=0, flip=0, tot=0, open=0; const ex=[]; // しらべ用：かたまりの すき間・うら返し
    chunks.map(c=>c.mesh).concat(XC.map(c=>c.mesh)).forEach(m=>{ const g=m.geometry, I=g.index.array, p=g.attributes.position.array, cnt=new Map();
      for(let t=0;t<I.length;t+=3){ const a=I[t], b=I[t+1], c=I[t+2], ux=p[b*3]-p[a*3], uz=p[b*3+2]-p[a*3+2], vx=p[c*3]-p[a*3], vz=p[c*3+2]-p[a*3+2]; if(uz*vx-ux*vz<=0) flip++;
        for(let e=0;e<3;e++){ const A=key(p,I[t+e]), B=key(p,I[t+(e+1)%3]), k=A<B?A+"|"+B:B+"|"+A; cnt.set(k,(cnt.get(k)||0)+1); } }
      cnt.forEach((v,k)=>{ if(v===1) E.set(k,(E.get(k)||0)+1); else if(v>2) bad++; }); });
    const onB=q=>Math.abs(q[0]-BB.x0*100)<2||Math.abs(q[0]-BB.x1*100)<2||Math.abs(q[1]-BB.z0*100)<2||Math.abs(q[1]-BB.z1*100)<2;
    E.forEach((v,k)=>{ tot++; if(v===1){ const [a,b]=k.split("|").map(t=>t.split(",").map(Number)); if(!(onB(a)&&onB(b))){ open++; if(ex.length<6) ex.push(k); } } else if(v>2) bad++; });
    return {tot,open,bad,flip,ex,xc:XC.map(c=>c.s).join("")}; },rig:()=>RIG, vo:()=>+armVO.toFixed(1), rp:()=>({dc:rP.dc,lean:rP.lean,phi:rP.phi,cs:rP.cs,ps:rP.ps,fa:rP.fa,ea:rP.ea,s:rP.s,ti:rP.ti,cr:rP.cr,c:rP.c,v:rP.v,pk:rP.plant&&rP.plant.k,hd:rHd,rate:rRate,follow,dur:anim&&anim.dur,cam:camIdx}),solo:on=>{ scene.children.forEach(o=>{ if(o!==riderM&&!o.isLight){ if(on){ o.userData.v0=o.visible; o.visible=false; } else if(o.userData.v0!==undefined) o.visible=o.userData.v0; } }); needDraw=true; },rider:()=>riderM.position.toArray().concat([riderM.rotation.y]),freeze:on=>{ window.__frz=on; },near:rM=>{ const out={}; for(const id in courseObj){ const sp=courseObj[id].sp; let n=0, np=0; const r=rM/M, r2=r*r;
      const d2=(x,y)=>{ let b=1e18; for(let k=0;k<sp.length-1;k++){ const ax=sp[k][0], ay=sp[k][1], dx=sp[k+1][0]-ax, dy=sp[k+1][1]-ay, l2=dx*dx+dy*dy||1e-9, t=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/l2)), ex=x-ax-t*dx, ey=y-ay-t*dy; b=Math.min(b,ex*ex+ey*ey); } return b; };
      for(let i=0;i<AF.n;i++){ if(AF.gone[i]) continue; if(d2(AF.x[i],AF.y[i])<r2) n++; }
      for(let i=0;i+2<treeArr.length;i+=3) if(d2(treeArr[i],treeArr[i+1])<r2) np++;
      out[id]=[n,np]; } return out; },cs:id=>{ const o=courseObj[id]; return o&&[P3(...o.sp[0],0).toArray(),P3(...o.sp[Math.min(o.sp.length-1,12)],0).toArray()]; },end:()=>{ if(anim&&anim.kind==="ski") anim.k=.985; }, seek:k=>{ if(anim&&anim.kind==="ski") anim.k=k; }, ro:()=>anim&&{ro:anim.ro||0,air:!!anim.rAir,k:anim.k}, jumps:a=>{ jmpEdit={p:a.map(b=>b.length>4?b.slice():[...b,0])}; jmpBuild(); },
    scr:(x,y,up)=>{ const rc=renderer.domElement.getBoundingClientRect(), v=P3(x,y,up||0).project(camera); return [rc.left+(v.x+1)/2*rc.width,rc.top+(1-v.y)/2*rc.height]; }, tsel:()=>tSel&&Object.assign({},tSel,{pos:tPos(tSel)}), fine:()=>edFine.hidden?[]:[...edFine.querySelectorAll("[data-f]")].filter(b=>!b.hidden).map(b=>b.dataset.f), afNear:(x,y)=>{ let b=-1, bd=1e9; for(let i=0;i<AF.n;i++){ if(AF.gone[i]) continue; const d=(AF.x[i]-x)**2+(AF.y[i]-y)**2; if(d<bd){ bd=d; b=i; } } return b<0?null:{i:b,x:AF.x[b],y:AF.y[b],s:AF.s[b]}; }, afGone:i=>AF.gone[i],
    ed:()=>({snow:snowU.value,look:look3d,edTrees,show3d:show3d(),plantVis:plantIM.visible,bldVis:!!(bldMesh&&bldMesh.visible),jumpVis:jumpG.visible,chunksVis:AF.chunks.filter(c=>c.im.visible).length,ext:EXTon,xc:XC.map(c=>c.s).join(""),xcDet:XC.filter(c=>c.det).length,xt:XT.n||0,xtB:XT.n?XT.ch.filter(t=>t.im).length:0,xtV:XT.n?XT.ch.filter(t=>t.im&&t.im.visible).length:0,nearN:SGS.reduce((s,S)=>s+S.ims.reduce((t,im)=>t+im.count,0),0),edSnow:$("#edSnow").textContent,a:JSON.parse(JSON.stringify((bldEdit||PAGE.ENV3D.blds||{a:[]}).a||[])),j:JSON.parse(JSON.stringify(parkList())),park:pkCur.map(p=>[p.t,p.zs]),full:PAGE.full3d,help:!$("#edHelp").classList.contains("fade"),afOb:AF.ob?AF.ob.reduce((s,v)=>s+v,0):0,gone:AF.gone?AF.gone.reduce((s,v)=>s+v,0):0,orig:!$("#edOrig").hidden&&$("#edOrig").textContent,on:ed.on,tool:ed.tool,blds:bldCur.length,added:(bldEdit||PAGE.ENV3D.blds||{a:[]}).a.length,del:(bldEdit||PAGE.ENV3D.blds||{d:[]}).d.length,jumps:jmpCur.length,jh:jmpCur.map(j=>+j.h.toFixed(2)),jL:jmpCur.map(j=>j.J.L),trees:treeArr.length/3,dirty:Object.keys(env.dirty).filter(k=>env.dirty[k]).join(","),sel:obj.sel,undo:!$("#edUndo").disabled,n:edObjN.textContent}),
    chairs:id=>{ const o=liftObj[id], out=[]; chairs.forEach(c=>{ if(c.o!==o) return; const s=sOf(c); if(s>3&&s<o.upLen-2&&c.riders.length){ const P=new THREE.Vector3(), T=new THREE.Vector3(); atS(o,s,P,T); out.push({p:P.toArray(),t:T.normalize().toArray(),kinds:c.riders.map(r=>r.kind)}); } }); return out; },
    rt:id=>{ const o=courseObj[id]; return o&&{root:courseRoot.visible,grp:o.grp.visible,band:o.band.visible,flow:o.flow.visible,gates:o.gates.visible,half:o.L.ln.material.uniforms.uHalf.value,line:o.L.grp.visible,guide:o.Gd.grp.visible,gn:o.Gd.ln.geometry.attributes.position.count/2,rm:routeMode,ed:ed.on,key:routeKey}; },
    gd:(id,n)=>{ const o=courseObj[id]; if(!o) return null; const p=o.Gd.ln.geometry.attributes.position.array, L=p.length/6, rc=new THREE.Raycaster(), dn=new THREE.Vector3(0,-1,0), ms=chunks.map(c=>c.mesh); let mx=0, cnt=0, miss=0; // ガイドの 点と 描いて いる 地形の 高さの ちがい（m）
      for(let i=0;i<L;i+=Math.max(1,Math.floor(L/(n||300)))){ rc.set(new THREE.Vector3(p[i*6],p[i*6+1]+60,p[i*6+2]),dn); const h=rc.intersectObjects(ms,false)[0]; if(!h){ miss++; continue; } mx=Math.max(mx,Math.abs(h.point.y-p[i*6+1])); cnt++; } return {L,cnt,miss,mx}; },
    step:(dt,n)=>{ const z=window.__frz, out=[]; window.__frz=false; for(let i=0;i<n;i++){ update(performance.now(),dt); if(anim&&anim.kind==="ski") out.push([anim.k,anim.sM,anim.v,bnkR,bankAcc(),camera.position.x,camera.position.z]); else if(anim&&anim.fp) out.push([camera.position.x,camera.position.y,camera.position.z]); } window.__frz=z; return out; },
    rhythm:(id,mult)=>{ const W=runPlan([id],mult); if(!W) return null; const A=along(courseObj[id].sp,2.5), lenM=A.len*M, D=Math.min(100000,Math.max(14000,lenM/24*1000))/1000/mult, ts=[]; let ph=0, last=0;
      for(let k=1;k<W.n;k++){ const p0=ph; ph+=2*Math.PI/W.lam[k]; if(Math.floor(ph/Math.PI)!==Math.floor(p0/Math.PI)){ const t=W.T[k]*D; ts.push(+(t-last).toFixed(2)); last=t; } } return {len:Math.round(lenM),dur:+D.toFixed(1),turns:ts}; },st:id=>{ const ab=G.lifts[id]; return ab&&[P3(...ab[0],0).toArray(),P3(...ab[1],0).toArray()]; },cam:(p,t)=>{ tw=null; endFollow(); camera.position.set(...p); if(!scene.children.some(o=>o.userData.v0!==undefined&&!o.visible)) camera.position.y=Math.max(camera.position.y,hAny(p[0],p[2])+1.2); controls.target.set(...t); camera.lookAt(controls.target); needDraw=true; },
    // 確かめ用：好きな 位置・大きさで 1枚 描いて 画像に する（clear：空を 消して すける 背景）
    shot:o=>{ const pr0=renderer.getPixelRatio(), f0=camera.fov, n0=camera.near, u0=camera.up.clone(), sv=sky.visible, p0=camera.position.clone(); camera.clearViewOffset(); // 👐 の 表で ずらした 絵は 次の フレームで もどる
      renderer.setPixelRatio(1); renderer.setSize(o.w,o.h,false); camera.aspect=o.w/o.h; camera.fov=o.fov||f0; camera.near=o.near||n0; camera.updateProjectionMatrix();
      camera.position.set(...o.p); camera.up.set(0,1,0); camera.lookAt(...o.t); if(o.roll) camera.rotateZ(o.roll); sky.position.copy(camera.position); if(o.clear) sky.visible=false; const sh0=rSh.visible, bl0=rBlob.visible, sp0=spPts2.visible; if(o.noSh) rSh.visible=false; if(o.noBlob) rBlob.visible=false; if(o.noSpr) spPts2.visible=false;
      LK.value=2*Math.tan(camera.fov*Math.PI/360)/o.h; RES.value.set(o.w,o.h); moveChairs(); renderer.render(scene,camera); const url=renderer.domElement.toDataURL("image/png");
      sky.visible=sv; rSh.visible=sh0; rBlob.visible=bl0; spPts2.visible=sp0; camera.fov=f0; camera.near=n0; camera.up.copy(u0); camera.position.copy(p0); camera.lookAt(controls.target); renderer.setPixelRatio(pr0); resize(); moveChairs(); return url; },
    gear:n=>{ if(n!==gear) gearBtn.onclick(); return gear; }, arm:i=>{ if(i!=null){ armIdx=i; armLabel(); } return armIdx; }, bstyle:i=>{ if(i!=null){ bdIdx=i; bdApply(); armLabel(); } return bdIdx; },
    trk0:()=>frTrackReset(), spr:dt=>sprayTick(dt),
    // 人の すがたを じかに 決める（P：かがみ・かたむき・ブレーキ など。sit：すわる）。normal：雪の 面に そろえる
    pose:o=>{ const x=o.x, z=o.z, y=hAt(x,z)+(o.dy||0); riderM.visible=true; riderM.position.set(x,y,z);
      if(o.normal){ const e=1.2, n=new THREE.Vector3((hAt(x-e,z)-hAt(x+e,z))/(2*e),1,(hAt(x,z-e)-hAt(x,z+e))/(2*e)).normalize(); riderM.quaternion.setFromUnitVectors(UPV,n).multiply(new THREE.Quaternion().setFromAxisAngle(UPV,o.h)); }
      else { const fx=Math.sin(o.h), fz=Math.cos(o.h), pitch=o.flat?0:Math.atan2(-(hAt(x+fx,z+fz)-hAt(x-fx,z-fz))/2,1); riderM.quaternion.setFromEuler(new THREE.Euler(pitch,o.h+(o.skid||0),-(o.lean||0),"YXZ")); }
      riderShadow(x,z,o.h); RIG.update(0,Object.assign({c:.3,cr:0,plant:{side:0,k:0},lean:0,s:0,ti:0,tk:0,bk:0,air:0,v:0,sk:0,ph:0,sit:0},o.P||{})); needDraw=true; return [x,y,z]; }, view:n=>{ camIdx=n; camLabel(); needDraw=true; }, sfx:(k,n)=>{ for(let i=0;i<(n||1);i++) speedFx(k,1/60,spdDir); return spdK; }};
  // 目線のあいだの1本指（マウス）：地図は動かさず、見る向きだけ変える。2本目の指が来たら、目線をやめて ふつうの操作へ
  //  目線で すべって いる 間：たての スワイプ＝目線の 上下（下へ なぞると 上を 向く。景色を つかんで 動かす 向き）、よこ＝見回す、
  //  2本指＝見える はば（とじると 広く・ひらくと 大きく。追いかけた まま）、2回 タップ＝上下と はばを もとに。上下と はばは この 端末に 覚える
  //  フリーランの 🎥 近く・🚁 遠く：たて＝カメラの 角度（下へ なぞると 低く。その まま）、よこ＝見回す（はなすと もどる）、2本指で ひらく／とじる＝人までの きょり、
  //  2本指を そろえて 上・下＝見える はば、2回 タップ＝もとに（見る 位置ごとに この 端末に 覚える）
  //  リプレイ：1本指で 自由に（横と 上下を いっしょに。はなしても その まま）、2本指は 上と 同じ、1回 タップ＝バーを かくす・出す（🧭 で カメラを もとに）
  let pinch=null, lastTap=null; const pinD=()=>{ const a=pinch.P[pinch.a], b=pinch.P[pinch.b]; return Math.hypot(a[0]-b[0],a[1]-b[1]); }, pinY=()=>(pinch.P[pinch.a][1]+pinch.P[pinch.b][1])/2;
  box.addEventListener("pointerdown",e=>{ if(!follow||ed.on||e.target!==renderer.domElement) return;
    if(lookDrag||pinch){ if(lookDrag&&!pinch&&e.pointerId!==lookDrag.id&&(fpMode()||chOn())){ e.stopPropagation(); e.preventDefault(); // 2本目の 指：見える はば（目線）・きょりと 見える はば（追いかけ）
        const A=fpMode()?null:chCur(); pinch={a:lookDrag.id,b:e.pointerId,P:{[lookDrag.id]:[lookDrag.x,lookDrag.y],[e.pointerId]:[e.clientX,e.clientY]},w0:fpWide,A,z0:A?A.z:1,cw0:A?A.w:1,m:null}; pinch.d0=pinD(); pinch.y0=pinY(); lookDrag.ax="p"; chTw=null; try{ renderer.domElement.setPointerCapture(e.pointerId); }catch(_){} return; }
      if(FR.on||pinch){ e.stopPropagation(); e.preventDefault(); return; } endFollow(); return; }
    if(e.pointerType==="mouse"&&e.button>2) return;
    e.stopPropagation(); e.preventDefault(); lookDrag={id:e.pointerId,x:e.clientX,y:e.clientY,t0:performance.now(),ax:null,b:e.button}; lookHome=false; chTw=null; try{ renderer.domElement.setPointerCapture(e.pointerId); }catch(_){} $("#m3dHint").classList.add("gone"); },true);
  box.addEventListener("pointermove",e=>{
    if(pinch&&(e.pointerId===pinch.a||e.pointerId===pinch.b)){ e.stopPropagation(); pinch.P[e.pointerId]=[e.clientX,e.clientY]; const d=pinD();
      if(!pinch.A){ if(fpMode()&&pinch.d0>12&&d>12) fpSetWide(pinch.w0*pinch.d0/d); return; }
      if(pinch.A!==chCur()) return; const y=pinY();
      if(!pinch.m){ if(Math.abs(d-pinch.d0)>14){ pinch.m="z"; pinch.d0=d; } else if(Math.abs(y-pinch.y0)>16){ pinch.m="w"; pinch.y0=y; } return; } // はじめに 動いた ほうに きめる：ひらく・とじる＝きょり、そろえて 上・下＝見える はば
      if(pinch.m==="z"){ if(pinch.d0>12&&d>12) chSetZ(pinch.z0*pinch.d0/d); } else chSetW(pinch.cw0*Math.exp((pinch.y0-y)*1.4/Math.max(320,renderer.domElement.clientHeight))); return; }
    if(!lookDrag||e.pointerId!==lookDrag.id) return; e.stopPropagation();
    const r=renderer.domElement.getBoundingClientRect(), dx=e.clientX-lookDrag.x, dy=e.clientY-lookDrag.y, W=Math.max(320,r.width), H=Math.max(320,r.height), fp=fpMode();
    if(fp||chOn()){ if(lookDrag.ax==="p") return;
      if(!lookDrag.ax){ if(Math.hypot(dx,dy)<8) return; lookDrag.ax=RPL.on?"m":Math.abs(dx)>Math.abs(dy)?"h":"v"; } // はじめに 動いた 向きで きめる（たてに なぞっても 横を 向かない）。リプレイは 指の まま 自由に
      lookDrag.x=e.clientX; lookDrag.y=e.clientY; const ax=lookDrag.ax;
      if(ax!=="v") lookYaw=wrapA(lookYaw+dx*Math.PI/W);
      if(ax!=="h"){ if(fp) fpSetTilt(fpTilt+dy/H); else chSetT(chCur().t-dy*1.6/H); } // 下へ なぞる：目線は 上を 向く・追いかけは カメラが 低く（景色を つかんで 動かす 向き）
      needDraw=true; return; }
    lookDrag.x=e.clientX; lookDrag.y=e.clientY;
    lookYaw=wrapA(lookYaw+dx*Math.PI/W); lookPitch=Math.max(-1,Math.min(1,lookPitch+dy*1.5/H)); needDraw=true; },true);
  const lookEnd=e=>{ const fr=FR.on&&!RPL.on; // フリーランの 横の 見回しは はなすと もどる（リプレイは その まま）
    if(pinch&&(e.pointerId===pinch.a||e.pointerId===pinch.b)){ e.stopPropagation(); pinch=lookDrag=null; fpSave(); chSave(); if(fr) lookHome=true; return; } // のこりの 指は はなすまで 何も しない
    if(!lookDrag||e.pointerId!==lookDrag.id) return; e.stopPropagation(); const L=lookDrag; lookDrag=null; if(fr) lookHome=true; if(L.ax==="v"||L.ax==="m"){ fpSave(); chSave(); }
    if(L.ax||e.type!=="pointerup"||L.b) return; const t=performance.now();
    if(RPL.on){ if(t-L.t0<450) rpBarTap(); return; } // リプレイ：1回 タップで バーを かくす・出す
    if(t-L.t0<300&&(fpMode()||chOn())){ const q=lastTap; // 2回 タップ：目線の 上下・見える はば／追いかけの 角度・きょり・見える はばを もとに
      if(q&&t-q.t<400&&Math.hypot(e.clientX-q.x,e.clientY-q.y)<40){ lastTap=null; if(fpMode()) fpReset(); else chReset(); } else lastTap={t,x:e.clientX,y:e.clientY}; } };
  box.addEventListener("pointerup",lookEnd,true); box.addEventListener("pointercancel",lookEnd,true);
  box.addEventListener("dblclick",e=>{ if(follow) e.stopPropagation(); },true);
  const frontBtn=$("#frontBtn"); frontBtn.onclick=()=>{ lookHome=true; if(RPL.on) rpAdjReset(); }; // リプレイでは 動かした カメラ（角度・きょり・見える はば）も もとに
  // 速さのボタン（目線で滑っているあいだだけ出る）
  let folZ=1; // すべって いる 間の 倍率（1より 小さい＝近づく。目線は 見える はばを せまく）
  const CAMS=[["eye","👀 目線",.75],["near","🎥 近く",.8],["far","🚁 遠く",1]]; let camIdx=Math.max(0,Math.min(2,store.get("povCam",0)|0)); // 見る位置と、そのときの速さ
  let eyeWas=false, chWas=false, fovGoal=FOV0;
  const wideFov=(deg,mx)=>{ const a=camera.aspect; return Math.min(mx,Math.max(FOV0,2*Math.atan(Math.tan(deg*Math.PI/180)/Math.min(1,a))*180/Math.PI)); };
  const eyeW=d=>2*Math.atan(Math.tan(d*Math.PI/360)*fpWide)*180/Math.PI; // 目線の 見える はば（fpWide 倍の 広さ）
  function toastKeep(msg){ const t=$("#toast"), host=document.fullscreenElement||document.body; if(t.classList.contains("on")&&t.parentNode===host){ if(t.textContent!==msg) t.textContent=msg; clearTimeout(toast.tm); toast.tm=setTimeout(()=>t.classList.remove("on"),2400); } else toast(msg); } // 指で 動かして いる 間は 字だけ かえる（ちらつかない）
  const fpBack=()=>RPL.on?"（🧭 で もとに）":Math.abs(fpTilt)>.008||Math.abs(fpWide-1)>.01?"（2回 タップで もとに）":"";
  function fpSetTilt(v){ fpTilt=Math.max(FP_T[0],Math.min(FP_T[1],v)); const d=Math.round(fpTilt*180/Math.PI); toastKeep("👀 目線 "+(d>0?"上へ "+d+"°":d<0?"下へ "+(-d)+"°":"ふつう")+fpBack()); needDraw=true; }
  function fpSetWide(v){ fpWide=Math.max(FP_W[0],Math.min(FP_W[1],v)); const h=Math.round(2*Math.atan(Math.tan(eyeFov()*Math.PI/360)*fpWide*camera.aspect)*180/Math.PI); toastKeep((fpWide<.99?"🔍 "+(1/fpWide).toFixed(1)+"倍・よこ "+h+"°":"👀 視野角 よこ "+h+"°")+fpBack()); needDraw=true; }
  function fpSave(){ if(RPL.on) return; clearTimeout(fpSave.t); fpSave.t=setTimeout(fpFlush,300); } // リプレイの 間は 覚えない（閉じると もとに）
  function fpFlush(){ clearTimeout(fpSave.t); fpSave.t=0; store.set("eyeTilt",+fpTilt.toFixed(3)); store.set("eyeWide",+fpWide.toFixed(3)); }
  const fpZoomBy=m=>{ fpSetWide(fpWide*m); fpSave(); };
  function fpReset(){ fpTilt=0; fpWide=1; fpSave(); lookHome=true; toast("👀 目線の 上下と 見える はばを もとに もどしました"); needDraw=true; }
  const fpBody=()=>riderM.visible&&!rideChair, eyeFov=()=>camera.aspect>=1?(fpBody()?70:60):wideFov(30,fpBody()?90:84), camFov=m=>m==="eye"?eyeFov():(m==="near"?wideFov(20,60):FOV0);
  function projUpd(){ camera.updateProjectionMatrix(); LK.value=2*Math.tan(camera.fov*Math.PI/360)/(vh||1); [skier,rider,...ed.markers,...hereSp].forEach(sp=>pxSize(sp,sp.userData.px||16)); }
  const SPEEDS=[[.5,"🐢 ゆっくり"],[1,"⛷ ふつう"],[1.45,"🐇 はやい"]]; // v718：はやいを 1.6→1.45（少しだけ おそく）
  let spIdx=Math.max(0,Math.min(2,store.get("skiSpeed",1)|0));
  const spBtn=$("#speedBtn"), spLabel=()=>{ icoLab(spBtn,SPEEDS[spIdx][1]); }; spLabel();
  spBtn.onclick=()=>{ spIdx=(spIdx+1)%SPEEDS.length; store.set("skiSpeed",spIdx); spLabel(); };
  const camBtn=$("#camBtn"), camLabel=()=>{ icoLab(camBtn,CAMS[camIdx][1]); }; camLabel();
  camBtn.onclick=()=>{ camIdx=(camIdx+1)%CAMS.length; store.set("povCam",camIdx); camLabel(); folZ=1; needDraw=true; }; // 見る 位置を かえたら 倍率は もとに
  box.addEventListener("wheel",e=>{ const m=Math.exp(Math.max(-60,Math.min(60,e.deltaY))*.004);
    if(follow&&CAMS[camIdx][0]==="eye"&&(FR.on?!FR.lift:anim&&anim.kind==="ski")){ e.preventDefault(); fpZoomBy(m); return; } // 目線：見える はば（フリーランでも）
    if(chOn()){ e.preventDefault(); const A=chCur(), dv=e.shiftKey?(e.deltaY||e.deltaX):e.deltaY, k=Math.exp(Math.max(-60,Math.min(60,dv))*.004); chTw=null; if(e.shiftKey) chSetW(A.w*k); else chSetZ(A.z*k); chSave(); return; } // 追いかけ（フリーラン・リプレイ）：ホイール＝人までの きょり、Shift＋ホイール＝見える はば
    if(!(follow&&anim&&anim.kind==="ski")) return; e.preventDefault(); folZ=Math.max(.4,Math.min(2.6,folZ*m)); needDraw=true; },{passive:false}); // ホイールでも
  const gearBtn=$("#gearBtn"), gearLabel=()=>{ icoLab(gearBtn,gear?"🏂 スノボ":"🎿 スキー"); }; gearLabel();
  gearBtn.onclick=()=>{ gear=1-gear; FR.sw=0; store.set("povGear",gear); gearLabel(); rSh.material.map=meTex[gear]; rSh.material.needsUpdate=true; needDraw=true; };
  // 💪 腕の 形・すべり方（6つを 押すたびに 次へ。スノボと 同じく 番号（1〜6 の じゅん）は ボタンの すみ、名前は 下に 出る）。前に 覚えた 番目（armStyle）が けした 案なら はじめの 形へ
  { const no=(store.get("armNo",0)|0)||((store.get("armStyle",-1)|0)+1), k=ARMS.findIndex(a=>a.no===no); armIdx=k<0?0:k; } { const id=store.get("boardSt",""), k=BDST.findIndex(b=>b.id===id); bdIdx=k>=0?k:(store.get("boardStyle",0)|0)===1?BDST.length-1:0; } // スノボの 滑り方（前の 版の「スラローム」は そのまま）
  const bdApply=()=>{ RIG.bdStyle(); needDraw=true; }; bdApply();
  const armBtn=$("#armBtn"), armLabel=()=>{ armBtn.dataset.cap=gear===1?"滑り方":"腕の 形"; if(gear===1){ icoLab(armBtn,"💪 "+BDST[bdIdx].n); armBtn.dataset.n=bdIdx+1; armBtn.title="スノボの 滑り方："+BDST[bdIdx].n+"（押すたびに かわります。"+BDST.length+"つ）"; return; } const A=ARMS[armIdx]; icoLab(armBtn,"💪 "+A.n); armBtn.dataset.n=armIdx+1; armBtn.title="スキーの 腕の 形："+A.n+"（押すたびに かわります。"+ARMS.length+"つ）"; }; armLabel();
  armBtn.onclick=()=>{ if(gear===1){ bdIdx=(bdIdx+1)%BDST.length; FR.sw=0; store.set("boardSt",BDST[bdIdx].id); bdApply(); armLabel(); toast("🏂 "+(bdIdx+1)+"／"+BDST.length+"："+BDST[bdIdx].n); return; } armIdx=(armIdx+1)%ARMS.length; store.set("armNo",ARMS[armIdx].no); armLabel(); toast("🎿 "+(armIdx+1)+"／"+ARMS.length+"："+ARMS[armIdx].n); needDraw=true; };
  { const g0=gearBtn.onclick; gearBtn.onclick=()=>{ g0(); armLabel(); }; } // スキー／スノボを かえたら 💪 の 中身も
  // 👐 腕の 位置（v739）：いまの 腕の 形（💪）を「0〜15 の 案」から えらぶ か、「自分で 調整」の スライダーで 二の腕（前後・開き）と ひじから 先（上下・内外）の 角度を かえる。
  //  押すと ボタンの 下に 小さな 表（かえると すぐ 体に 出る・形ごとに この 端末に 覚える）。スキーで 人が 見える とき（🎥 近く・🚁 遠く）だけ。● の 番号＝前に えらんだ 案
  const armPBtn=$("#armPBtn"), armPk=$("#armPk"), armPkG=$("#armPkG"), armPkT=$("#armPkT"), armPkL=$("#armPkL"), armPkU=$("#armPkU"), armPkS=$("#armPkS"), armPkR=$("#armPkR"), armPkRs=$("#armPkRs"), armPkSp=$("#armPkSp"),
    armTabs=[$("#armTabP"),$("#armTabA")], armPanes=[$("#armPkP"),$("#armPkA")], armSl=[];
  let armTab=store.get("armTab",0)===1?1:0;
  const armPName=A=>{ const r=ARMP[A.no]&&ARMP[A.no][A.pos]; return r?r[12]:""; };
  const armDeg=(m,v)=>v===0?m.z:(v>0?m.p:m.m)+" "+Math.abs(v)+"°";
  const armPLabel=()=>{ const A=ARMS[armIdx], c=!!A.adj; icoLab(armPBtn,"👐 案"+A.pos+(c?"＋調整":"")); armPBtn.dataset.n=A.pos+(c?"✎":"");
    armPBtn.title="スキーの 腕の 位置："+(c?"案"+A.pos+" を 自分で 調整した 形":"案"+A.pos+"（"+armPName(A)+"）")+(A.sp>0?"・ターンで 腕を 広げる 最大 "+Math.round(A.sp*100)+"cm":"")+"。押すと 案を えらんだり、角度を 調整 できます"; }; armPLabel();
  const armSave=()=>store.set("armSet",armSet);
  ARMA.forEach((m,i)=>{ if(!i||ARMA[i-1].g!==m.g){ const h=document.createElement("div"); h.className="armpk-gh"; h.textContent=m.g+(i?"（ひじ → 手）":"（肩 → ひじ）"); armPkS.appendChild(h); }
    const row=document.createElement("label"), sp=document.createElement("span"), r=document.createElement("input"), o=document.createElement("output");
    row.className="armpk-sl"; sp.textContent=m.n; r.type="range"; r.min=String(m.lo); r.max=String(m.hi); r.step="1"; r.setAttribute("aria-label",m.g+"の "+m.n); o.setAttribute("aria-hidden","true");
    r.addEventListener("input",()=>armSlide(i,+r.value)); r.addEventListener("change",armSave); row.append(sp,r,o); armPkS.appendChild(row); armSl.push([r,o]); });
  const armSpR=document.createElement("input"), armSpO=document.createElement("output");
  { const h=document.createElement("div"), row=document.createElement("label"), sp=document.createElement("span"); h.className="armpk-gh"; h.textContent="ターンで 腕を 広げる（0＝広げない）";
    row.className="armpk-sl"; sp.textContent="広げる"; armSpR.type="range"; armSpR.min="0"; armSpR.max=String(ARM_SPX); armSpR.step="1"; armSpR.setAttribute("aria-label","ターンで 腕を 広げる 量"); armSpO.setAttribute("aria-hidden","true");
    row.title="ターンで 体が かたむくほど 両手を 外へ（少し 上・前へ）開いて バランスを とる。まっすぐ・切りかえでは もとの 位置。0＝広げない";
    armSpR.addEventListener("input",()=>armSpSet(+armSpR.value)); armSpR.addEventListener("change",armSave); row.append(sp,armSpR,armSpO); armPkSp.append(h,row); }
  const armSpTxt=v=>v>0?"最大 "+v+"cm":"なし";
  function armSpSet(v){ const A=ARMS[armIdx], S=armSet[A.no]||(armSet[A.no]={}); v=Math.max(0,Math.min(ARM_SPX,Math.round(v)||0)); if(v>0) S.s=v; else delete S.s; if(!Number.isInteger(S.p)) S.p=A.pos;
    armApply(armIdx); armPLabel(); armSlFill(); armPkLab(); needDraw=true; }
  function armSlFill(){ const A=ARMS[armIdx], a=armNow(A); armSl.forEach(([r,o],i)=>{ const v=Math.round(a[i]), t=armDeg(ARMA[i],Math.max(ARMA[i].lo,Math.min(ARMA[i].hi,v))); r.value=String(v); o.textContent=t; r.setAttribute("aria-valuetext",t); });
    const n=armAng.info(a), cm=x=>Math.round(x*100); // ゆっくり すべる ときの 形（肩から）。両手の はば＝肩の はば＋左右の 手の 外へ
    armPkR.textContent="手：前 "+cm(n.fz)+"・下 "+cm(n.dn)+"cm　はば "+cm(2*(RIG.SB.shX+n.hx))+"cm　ひじ "+Math.round(n.g)+"°"; armPkR.title="ゆっくり すべる ときの 形：手は 肩から 前へ "+cm(n.fz)+"cm・下へ "+cm(n.dn)+"cm、両手の はば "+cm(2*(RIG.SB.shX+n.hx))+"cm、ひじは 肩より 外へ "+cm(n.ex)+"cm、ひじの 角度 "+Math.round(n.g)+"°";
    const sv=Math.round((A.sp||0)*100); armSpR.value=String(sv); armSpO.textContent=armSpTxt(sv); armSpR.setAttribute("aria-valuetext",sv>0?"外へ 最大 "+sv+"センチ":"広げない");
    armPkRs.textContent="↺ 案"+A.pos+" に もどす"; armPkRs.disabled=!A.adj&&!(A.sp>0); }
  function armPkLab(){ const A=ARMS[armIdx], S=armSet[A.no]||{};
    armPkL.textContent=(A.adj?"案"+A.pos+" を もとに 自分で 調整した 形（「自分で 調整」で かえられます）":"案"+A.pos+"："+armPName(A)+(A.pos===ARMP0[A.no]?"（前に えらんだ 案）":""))+(A.sp>0?"。ターンで 腕を 広げる：最大 "+Math.round(A.sp*100)+"cm":"");
    armPkU.hidden=!!A.adj||!armOk(S.a); }
  function armPkFill(){ const A=ARMS[armIdx], L=ARMP[A.no]||[]; armPkT.textContent="👐 腕の 位置（"+(armIdx+1)+" "+A.n.replace(/（.*$/,"")+"）"; armPkG.textContent="";
    L.forEach((r,i)=>{ const b=document.createElement("button"); b.type="button"; b.textContent=String(i); b.setAttribute("aria-pressed",String(i===A.pos&&!A.adj)); if(i===ARMP0[A.no]) b.classList.add("pk0"); if(i===A.pos&&A.adj) b.classList.add("pkb");
      b.title=i+"："+r[12]+(i===ARMP0[A.no]?"（前に えらんだ 案）":"")+(i===A.pos&&A.adj?"（いまの 調整の もと）":""); b.setAttribute("aria-label",b.title); b.onclick=()=>armPSet(i); armPkG.appendChild(b); });
    armPkLab(); armSlFill(); }
  const armDone=()=>{ armApply(armIdx); armPLabel(); armPkFill(); needDraw=true; };
  function armPSet(i){ const A=ARMS[armIdx], S=armSet[A.no]||(armSet[A.no]={}); S.p=i; S.u=0; armSave(); armDone(); } // 案を えらぶ（調整した 形は ✎ で もどせる ように のこす）
  function armSlide(i,v){ const A=ARMS[armIdx], S=armSet[A.no]||(armSet[A.no]={}), a=armNow(A).slice(); a[i]=v; S.b=S.p=A.pos; S.a=a.map(x=>Math.round(x*10)/10); S.u=1;
    armApply(armIdx); armPLabel(); armSlFill(); armPkLab(); [...armPkG.children].forEach((b,j)=>{ b.setAttribute("aria-pressed","false"); b.classList.toggle("pkb",j===A.pos); }); needDraw=true; } // 動かして いる 間は 表の ボタンを 作りなおさない
  armPkU.onclick=()=>{ const A=ARMS[armIdx], S=armSet[A.no]; if(!S||!armOk(S.a)) return; S.u=1; if(Number.isInteger(S.b)) S.p=S.b; armSave(); armDone(); };
  armPkRs.onclick=()=>{ const A=ARMS[armIdx], S=armSet[A.no]; if(!S) return; S.p=A.pos; S.u=0; delete S.a; delete S.b; delete S.s; armSave(); armDone(); }; // 調整を やめて もとの 案へ（ターンで 広げるのも 0 に）
  function armTabSet(t,save){ armTab=t; armTabs.forEach((b,i)=>{ b.setAttribute("aria-selected",String(i===t)); b.tabIndex=i===t?0:-1; }); armPanes.forEach((q,i)=>{ q.hidden=i!==t; }); if(save) store.set("armTab",t); if(!armPk.hidden) armPkPlace(); }
  armTabs.forEach((b,i)=>{ b.onclick=()=>armTabSet(i,true); b.addEventListener("keydown",e=>{ if(e.key!=="ArrowRight"&&e.key!=="ArrowLeft") return; e.preventDefault(); e.stopPropagation(); armTabSet(1-i,true); armTabs[1-i].focus(); }); }); // ←→ は タブだけ（すべる 操作に しない）
  function armPkPlace(){ const pb=armPk.parentElement.getBoundingClientRect(), mb=box.parentElement.getBoundingClientRect(), w=armPk.offsetWidth; let x=0; if(pb.left+w>mb.right-8) x=mb.right-8-w-pb.left; if(pb.left+x<mb.left+8) x=mb.left+8-pb.left; armPk.style.left=Math.round(x)+"px";
    armPk.style.maxHeight=Math.max(160,Math.round(mb.bottom-8-(pb.bottom+8)))+"px"; } // 地図の 下の はしで 止めて 中を スクロール
  function armPkOpen(on){ if(armPk.hidden===!on) return; armPk.hidden=!on; armPBtn.setAttribute("aria-expanded",String(on)); if(on){ armPkFill(); armTabSet(armTab); armPkPlace(); } else armSave(); }
  armPBtn.onclick=()=>armPkOpen(armPk.hidden); $("#armPkX").onclick=()=>armPkOpen(false);
  armPk.addEventListener("wheel",e=>e.stopPropagation(),{passive:true}); // 表の 上の ホイールで カメラを 動かさない
  addEventListener("keydown",e=>{ if(armPk.hidden||(e.key||"").toLowerCase()!=="escape") return; e.preventDefault(); e.stopImmediatePropagation(); armPkOpen(false); },true); // Esc は 表を 閉じるだけ（すべるのは 終わらない）
  addEventListener("resize",()=>{ if(!armPk.hidden) armPkPlace(); });
  // v739：表が すべる 人に かぶる とき（スマホ）は、絵を 下へ ずらして 人を 表の 下に 見せる（カメラの 動きは そのまま・表を とじると もどる）。
  //  ずらす 量＝表の 下の はし＋12px − 頭の 上（ずらす 前）。足もとは 画面の 下から 56px より 上・高さの 3割まで
  let armVO=0; const armVOv=new THREE.Vector3();
  function armViewOff(dt){ let tg=0, cv=null;
    if(!armPk.hidden&&follow&&riderM.visible&&RIG.SB.headG){ cv=renderer.domElement.getBoundingClientRect(); const cb=armPk.getBoundingClientRect(), H=cv.height;
      if(H>0&&cb.height>0){ const sy=v=>cv.top+(1-v.y)/2*H-armVO; camera.updateMatrixWorld(); RIG.SB.headG.getWorldPosition(armVOv); armVOv.y+=.22; armVOv.project(camera);
        const hx=cv.left+(armVOv.x+1)/2*cv.width, hy=sy(armVOv), hz=armVOv.z; riderM.getWorldPosition(armVOv); armVOv.project(camera); const fy=sy(armVOv);
        if(hz<1&&hx>cb.left-30&&hx<cb.right+30) tg=Math.max(0,Math.min(cb.bottom+12-hy,cv.bottom-56-fy,H*.3)); } }
    if(!follow) tg=0; const o=armVO; armVO=reduce||!follow?tg:armVO+(tg-armVO)*(1-Math.exp(-dt*5)); if(Math.abs(tg-armVO)<.3) armVO=tg;
    if(armVO>.3){ if(!cv) cv=renderer.domElement.getBoundingClientRect(); if(cv.width>0&&cv.height>0) camera.setViewOffset(cv.width,cv.height,0,-armVO,cv.width,cv.height); }
    else if(camera.view&&camera.view.enabled){ armVO=0; camera.clearViewOffset(); needDraw=true; }
    if(Math.abs(armVO-o)>.05) needDraw=true; }
  { const a0=armBtn.onclick; armBtn.onclick=()=>{ a0(); armPLabel(); if(!armPk.hidden) armPkFill(); }; } // 💪 で 腕の 形を かえたら 👐 も その 形の 案に
  { const g1=gearBtn.onclick; gearBtn.onclick=()=>{ g1(); armPLabel(); if(gear===1) armPkOpen(false); }; }
  // ===== 🎮 ゲームパッド（v734）：フリーラン・リプレイ・リフトを コントローラーで（毎フレーム 読む）=====
  //  ボタンの 番号は ふつうの 並び（standard）：0 下（Ⓐ・✕）・1 右（Ⓑ・○）・2 左（Ⓧ・□）・3 上（Ⓨ・△）・6 LT・7 RT・8 BACK・9 START・11 R3・12〜15 十字キー（上・下・左・右）
  //  フリーラン：左スティック・十字キー＝ターン・加速・ブレーキ（たおした 強さの まま。円の 操作と 同じ 値）。RT＝加速・LT＝ブレーキ（押す 深さ）、Ⓑ＝ブレーキ
  //   Ⓐ＝ジャンプ（空中で もう一度：トリック、すばやく 2回：スイッチ）、Ⓧ＝スイッチ（スノボ）、左スティックを クルッと 1周＝回した 向きに スイッチ（スノボ）
  //   Ⓨ＝見る 位置、右スティック：よこ＝見回す（はなすと もどる）・たて＝カメラの 角度／目線の 上下、R3＝もとに、START＝リプレイ、BACK＝終わる。リフト・サンキッドは Ⓐ で とばす
  //  リプレイ：Ⓐ 再生／止める、←→（十字キー・左スティック）5秒、Ⓨ カメラ、右スティック カメラを 動かす（R3 で もとに）、Ⓑ・START 閉じる（動画を 作って いる 間は Ⓑ で やめる）
  //  地図を 見て いる とき：START＝自由に すべる（えらぶ 画面）。えらぶ 画面・リプレイの 一覧：十字キーで えらび Ⓐ で 決める、Ⓑ で 閉じる
  //  ふつうの 並び で ない コントローラーは 左スティック・十字キー・Ⓐ〜Ⓨ だけ（右スティック・LT・RT の 番号が ちがう ことが ある）。ブラウザが 使わせない とき（ほかの ページに うめこまれた 中など）は 何も しない
  const GP={ok:true,b:[],act:false,lk:0,seen:false,cir:false,rp:{}};
  const GPHELP="🎮 <b>左スティック</b> ターン・加速・ブレーキ（<b>RT</b> 加速・<b>LT</b>・<b>Ⓑ</b> ブレーキ）<br><b>Ⓐ</b> ジャンプ（空中で もう一度 トリック）・<b>Ⓧ</b> スイッチ（スノボ）・<b>Ⓨ</b> 見る 位置・<b>右スティック</b> 見回す・<b>START</b> リプレイ・<b>BACK</b> 終わる<br>🌲 木に ぶつかると 転びます。🚡 リフトの 乗り場に 入ると 乗れます（<b>Ⓐ</b> で 上まで）";
  function gpGet(){ if(!GP.ok) return null; let L=null; try{ L=navigator.getGamepads?navigator.getGamepads():null; }catch(_){ GP.ok=false; return null; } // 使わせない ページでは 二度と 読まない
    let g=null; if(L) for(const q of L){ if(!q||q.connected===false||!q.axes||!q.buttons) continue; if(q.mapping==="standard"){ g=q; break; } if(!g) g=q; } return g; }
  function gpRumble(s,w,ms){ if(!GP.seen) return; const g=gpGet(), a=g&&g.vibrationActuator; if(!a||!a.playEffect) return; try{ const r=a.playEffect("dual-rumble",{duration:ms,strongMagnitude:s,weakMagnitude:w}); if(r&&r.catch) r.catch(()=>{}); }catch(_){} } // 転んだ とき ふるえる
  function gpModal(){ for(const e of document.querySelectorAll('[aria-modal="true"]')) if(e.getClientRects().length) return true; return false; } // 使い方・はじめの 案内が 出て いる
  function gpIdle(){ if(!GP.act) return; GP.act=false; if(frSid===null){ frKeyAxis(); frKnob.style.transform=""; } } // はなした：キー・円の 操作に もどす（キーも なければ 0）
  function gpRep(k,d,dt){ const r=GP.rp[k]||(GP.rp[k]={d:0,t:0}); if(!d){ r.d=0; return 0; } if(d!==r.d){ r.d=d; r.t=.45; return d; } if((r.t-=dt)<=0){ r.t=.18; return d; } return 0; } // 押しつづけると くりかえす
  function gpMark(b){ if(!b||b.classList.contains("gpf")) return; b.classList.add("gpf"); b.addEventListener("blur",()=>b.classList.remove("gpf"),{once:true}); } // ゲームパッドで えらんで いる ボタンに 枠（ブラウザは パッドの 操作に 枠を 出さない）
  function gpNav(box,hit,d,dt){ const bs=[...box.querySelectorAll("button")].filter(b=>!b.hidden&&!b.disabled&&b.offsetParent!==null); let i=bs.indexOf(document.activeElement); if(i>=0) gpMark(bs[i]); const m=gpRep("nav",d,dt); // えらぶ 画面：十字キー（左スティック）で えらぶ（下・右＝つぎ、上・左＝まえ）・Ⓐ で 押す
    if(m&&bs.length){ i=i<0?0:(i+m+bs.length)%bs.length; const b=bs[i]; try{ b.focus({preventScroll:true,focusVisible:true}); b.scrollIntoView({block:"nearest"}); }catch(_){} gpMark(b); return; }
    if(hit(0)&&i>=0) bs[i].click(); }
  function gpLook(rx,ry,dt,home){ // 右スティック：たおした 方を 見る（右へ＝右を 見る・上へ＝上を 見る）。よこ＝見回す、たて＝目線の 上下／カメラの 高さ
    if(Math.abs(ry)<Math.abs(rx)*.4) ry=0; else if(Math.abs(rx)<Math.abs(ry)*.4) rx=0; // ほぼ よこ・ほぼ たては その 向きだけ（たては のこる 設定なので 少しの ずれで 動かさない）
    if(!rx&&!ry){ if(GP.lk){ GP.lk=0; if(home) lookHome=true; fpSave(); chSave(); } return; }
    GP.lk=1; lookHome=false; yawTw=null; chTw=null; if(rx) lookYaw=wrapA(lookYaw-rx*2.6*dt);
    if(ry){ if(fpMode()) fpSetTilt(fpTilt-ry*1.1*dt); else if(chOn()) chSetT(chCur().t+ry*1.1*dt); else lookPitch=Math.max(-1,Math.min(1,lookPitch-ry*1.5*dt)); }
    needDraw=true; }
  function gpPoll(dt){ const g=gpGet(); if(!g){ GP.b.length=0; gpIdle(); if(GP.lk){ GP.lk=0; if(FR.on&&!RPL.on) lookHome=true; } return; }
    if(!GP.seen){ GP.seen=true; toast(FR.on?"🎮 ゲームパッドを 使えます（左スティックで すべる・Ⓐ ジャンプ）":"🎮 ゲームパッドを 使えます（START で 自由に すべる）"); }
    const std=g.mapping==="standard", val=i=>{ const b=g.buttons[i]; return b==null?0:typeof b==="object"?(+b.value||(b.pressed?1:0)):(+b||0); };
    const now=[], pre=GP.b; for(let i=0;i<Math.min(17,g.buttons.length);i++) now[i]=val(i)>.5; const hit=i=>!!now[i]&&!pre[i], held=i=>!!now[i]; GP.b=now; // hit＝いま 押した（前の フレームは はなして いた）
    const ax=i=>{ const v=+g.axes[i]||0; return Math.max(-1,Math.min(1,v)); }, lx=ax(0), ly=ax(1), rx=std?ax(2):0, ry=std?ax(3):0;
    const dz=(x,y,d)=>{ const m=Math.hypot(x,y); if(m<d) return [0,0]; const k=Math.min(1,(m-d)/(1-d))/m; return [x*k,y*k]; }, [sx0,sy0]=dz(lx,-ly,.16), [rx0,ry0]=dz(rx,ry,.2);
    const dpx=(held(15)?1:0)-(held(14)?1:0), dpy=(held(12)?1:0)-(held(13)?1:0), nx=dpx||(Math.abs(sx0)>.6?Math.sign(sx0):0), ny=dpy||(Math.abs(sy0)>.6?Math.sign(sy0):0);
    if(!rpPk.hidden){ gpIdle(); if(hit(1)) rpPkClose(); else gpNav(rpPk,hit,nx||-ny,dt); return; } // リプレイの 一覧
    if(RPL.on){ gpIdle(); if(RPV.on){ if(hit(1)) rpvCancel(); return; } // リプレイ（動画を 作って いる 間は Ⓑ で やめる だけ）
      if(hit(1)||hit(9)){ rpClose(); return; } if(hit(0)) rpToggle(); if(hit(3)) rpCamNext(); if(hit(11)){ lookHome=true; rpAdjReset(); } const sk=gpRep("seek",nx,dt); if(sk) rpSeekBy(5*sk); gpLook(rx0,ry0,dt,false); return; }
    if(frPkOn){ gpIdle(); if(hit(1)) frPkClose(true); else gpNav(frPk,hit,nx||-ny,dt); return; } // どこから すべる？
    if(frTapOn){ gpIdle(); if(hit(1)) frTapEnd(true); return; } // 地図を タップして えらぶ 間：Ⓑ で やめる
    if(!FR.on){ gpIdle(); if(hit(9)&&!(follow&&anim)&&!ed.on&&!gpModal()) frPkOpen(); return; } // 地図：START で 自由に すべる（使い方などが 開いて いる 間は しない）
    if(FR.lift||FR.sk){ gpIdle(); if(hit(0)&&!frSkip.hidden) frSkip.onclick(); if(hit(8)) frStop(); return; } // リフト・サンキッド：Ⓐ で とばす
    let sx=sx0+dpx, sy=sy0+dpy+(std?val(7)-val(6):0); if(held(1)) sy=-1; sx=Math.max(-1,Math.min(1,sx)); sy=Math.max(-1,Math.min(1,sy)); if(Math.abs(sx)<.03) sx=0; if(Math.abs(sy)<.05) sy=0;
    if(sx||sy){ GP.act=true; FR.sx=sx; FR.sy=sy; frHelpGone(); if(frSid===null){ const R=frStick.clientWidth/2*.62; frKnob.style.transform=`translate(${(sx*R).toFixed(1)}px,${(-sy*R).toFixed(1)}px)`; } } else gpIdle();
    if(frSid===null){ const m=Math.hypot(lx,ly); if(m>.3||GP.cir){ GP.cir=m>.3; frCircle(lx,-ly); } } // スノボ：左スティックを クルッと 1周（円の 操作と 同じ きまり）
    if(hit(0)){ SND.wake(); if(FR.air){ if(!frSwTry()) frTrick(); } else frJump(true); frHelpGone(); } // Ⓐ：スペースと 同じ
    if(hit(2)) frSpinSw(0); // Ⓧ：スイッチ（スノボ。前向きの 回り方）
    if(hit(3)&&!camBtn.hidden) camBtn.onclick();
    if(hit(11)){ if(fpMode()) fpReset(); else if(chOn()) chReset(); else lookHome=true; }
    if(hit(9)){ rpLive(); return; } if(hit(8)){ frStop(); return; }
    gpLook(rx0,ry0,dt,true); }
  // 1本指・2本指の 説明：地図を 開いた はじめの 3回と、目線に なった ときに 少しの 間だけ
  const hintEl=$("#m3dHint"); let hintT=0;
  function hintShow(ms){ clearTimeout(hintT); hintEl.classList.remove("gone"); hintT=setTimeout(()=>hintEl.classList.add("gone"),ms||6000); }
  hintEl.classList.add("gone");
  $("#homeBtn3d").onclick=()=>home();
  // ＋－・回す・傾き・方位のボタン
  const wrapA=a=>Math.atan2(Math.sin(a),Math.cos(a));
  const folZoom=(mul)=>{ folZ=Math.max(.4,Math.min(2.6,folZ*mul)); needDraw=true; toast(`🔍 ${(1/folZ).toFixed(1)}倍（追いかけた まま）`); };
  $$("#m3dNav [data-nav]").forEach(b=>b.onclick=()=>{ const k=b.dataset.nav, s=new THREE.Spherical().setFromVector3(v3.copy(camera.position).sub(controls.target));
    if(follow&&anim&&anim.kind==="ski"&&(k==="in"||k==="out")){ if(CAMS[camIdx][0]==="eye") fpZoomBy(k==="in"?.72:1.38); else folZoom(k==="in"?.72:1.38); return; } // v719：コースを すべって いる 間は 追いかけた まま 倍率だけ かえる（目線は 見える はば。覚える）
    if(follow&&anim&&anim.kind==="ski"&&(k==="left"||k==="right")){ lookHome=false; yawTw={a:lookYaw,b:(yawTw?yawTw.b:lookYaw)+(k==="left"?-1:1)*Math.PI/6,t0:performance.now(),ms:reduce?1:420}; needDraw=true; return; } // 回すのも 追いかけた まま
    if(k==="in") orbitTo(.55,0,null); else if(k==="out") orbitTo(1.8,0,null);
    else if(k==="left") orbitTo(1,-Math.PI/6,null); else if(k==="right") orbitTo(1,Math.PI/6,null);
    else if(k==="tilt") orbitTo(1,0,s.phi>.45?.06:.98,650); });
  compass.onclick=()=>{ const s=new THREE.Spherical().setFromVector3(v3.copy(camera.position).sub(controls.target)); orbitTo(1,-wrapA(s.theta),null,650); };
  const hintTx=e=>matchMedia("(pointer: coarse)").matches?(e?"1本指：見回す（たて：上下）　2本指：見える はば":"1本指：移動　2本指：拡大・回転・傾き"):(e?"ドラッグ：見回す（たて：上下）　ホイール：見える はば":"ドラッグ：移動　右ドラッグ：回転・傾き　ホイール：拡大");
  $("#m3dHint").firstElementChild.textContent=hintTx(false);
  const LOOKS=[["snow","❄ 雪","雪の 冬の 見た目"],["photo","☀ 写真","航空写真 そのまま（木・ジブ なし）"],["photoT","🌲 写真＋木","航空写真に 木・ジブ・ジャンプ台・建物"]];
  const lkBs=$$("#mmLook [data-v]");
  const snowLabel=()=>{ const cur=LOOKS.some(r=>r[0]===look3d)?look3d:"snow"; lkBs.forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.v===cur))); };
  lkBs.forEach(b=>b.onclick=()=>{ const L=LOOKS.find(r=>r[0]===b.dataset.v); if(!L||L[0]===look3d) return; const v=L[0]==="snow"?1:0; look3d=L[0]; store.set("look3d",look3d); store.set("snow3d",v===1);
    if(ed.on) snowKeep=v; else snowU.value=v; snowLabel(); vis3d(); }); // エディターの 間は 地面は エディターの まま（終わると この 見た目）
  snowLabel();
  // 目線で すべる（カードの ボタン）。もう 目線なら 終わる
  function povGo(){ if(follow){ endFollow(); controls.repivot(); return; } seq=null;
    if(!lastMove){ toast("コースかリフトを選ぶと、その目線で見られます"); return; }
    follow=true; lookYaw=lookPitch=0; lookHome=false; baseOK=false; lastMove();
    const n=store.get("lookTip",0)|0; if(n<2){ store.set("lookTip",n+1); setTimeout(()=>{ if(follow) toast(CAMS[camIdx][0]==="eye"?"1本指で 見回す・たてに なぞると 目線が 上・下へ、2本指で 見える はば（左上の ✕ で もどります）":"1本指でドラッグすると、動きながら まわりを見回せます（左上の ✕ で もどります）"); },900); } }
  // v727：目線の 間は 左上に ✕（終わる）、左下に 小さな 名前の 札（すすみぐあいの 帯は 出さない）
  const runBar=$("#runBar"), runName=$("#runName"), runDot=$("#runDot"), runEnd=$("#runEnd"); let runId=0;
  function runBarTick(){ const on=!!(follow&&!FR.on&&!RPL.on); if(runBar.hidden===on){ runBar.hidden=!on; runEnd.hidden=!on; } if(!on){ runId=0; return; }
    const id=PAGE.selected||""; if(id!==runId){ runId=id; const f=id&&findItem(id), it=f&&f.item, c=f&&f.kind==="course"?it:null; runName.textContent=it?it.name:"目線";
      runDot.className="lvdot "+(c?(LVSH[c.lv]||"c"):"s"); runDot.style.setProperty("--c",c?(LVC[c.lv]||"var(--acc)"):"var(--acc)"); } }
  // すべって いる 人・乗って いる 人を 止めて、目線も 終わる
  function stopRun(){ anim=null; stopRide(); seq=null; endFollow(); box.parentElement.classList.remove("pov3d"); skier.visible=rider.visible=false; riderM.visible=false; clearTimeout(rHide.t); spray.visible=false; needDraw=true; } // 目線の 印は すぐ 外す（パネルが もどった 高さで 映す）
  // えらんで いる コース（リフト）が ぜんぶ 入る 所へ
  function selFrame(ms){ const id=PAGE.selected, f=id&&findItem(id);
    if(f&&f.kind==="course"&&courseObj[id]){ const all=[].concat(...(RUN3D[id]||[id]).filter(c=>courseObj[c]).map(c=>courseObj[c].sp)); frameXY(all.length?all:courseObj[id].sp,ms,0,azOf(id)); }
    else if(f&&f.kind==="lift"&&liftObj[id]){ const o=liftObj[id]; frameXY([o.a,o.b],ms,0,azOf(id)); }
    else home(ms); }
  $("#runEnd").onclick=()=>{ stopRun(); selFrame(900); };
  // カードを 閉じた：光る 線・動く 人を 消す（地図は その まま）
  function unselect(){ if(ed.on||FR.on||RPL.on) return; Object.values(courseObj).forEach(o=>{ o.set(1); o.grp.visible=false; }); Object.values(liftObj).forEach(o=>o.set(false));
    LABELS.forEach(L=>{ if(L.lift) L.d.classList.remove("on"); }); stopRun(); selP=null; lastMove=null; replayFn=null; needDraw=true; }
  // 東鉢／スカイバレイの 全体へ
  function areaView(a,ms){ if(ed.on||FR.on) return; if(a==="sv"){ const f=findItem("skyvalley"), ids=((f&&f.item.show)||SV_ORDER).filter(c=>courseObj[c]&&courseObj[c].sp);
      if(ids.length){ frameXY([].concat(...ids.map(c=>courseObj[c].sp)),ms==null?1100:ms,0,azSV()); return; } } home(ms); }
  if(PAGE.ENV3D.trees){ treeArr=PAGE.ENV3D.trees.t.slice(); treesUpd(); eraseLoad(PAGE.ENV3D.trees,afAll); }
  genForest(); if(PAGE.ENV3D.snow) loadMask(PAGE.ENV3D.snow.png);
  theme(); resize(); home(0); introPose();
  return { ready:outerReady, start(){ if(running) return; resize(); running=true; needDraw=true; last=performance.now(); requestAnimationFrame(loop); { const n=store.get("hint3d",0)|0; if(n<3){ store.set("hint3d",n+1); hintShow(6000); } } }, stop(){ running=false; SND.stop(); if(RPV.on) rpvCancel(true); },
    select, unselect, areaView, pov:povGo, freeRun(k){ if(k) frGo(k); else frPkOpen(); }, home, theme, playSeq, replay(){ if(replayFn) replayFn(); else if(lastMove) lastMove(); }, refreshCourse, removeCourse, myChanged(){ edBuild(); }, namesChanged(){ buildSigns(); edBuild(); }, envChanged, endEdit:edEnd, startEdit:(id,tool)=>edStart(id,tool||"course"), here, hereOff, hereFocus, elevAt:(x,y)=>elev(x,y), riderColors(){ if(RC3D) RIG.colors(RC3D.get()); needDraw=true; } };
}
return build3D;
};
