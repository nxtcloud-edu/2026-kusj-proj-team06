/* 자동 이식: tools/stage_sketch_rapbattle.html 의 방 그림 코드 (drawRoom 등)를 그대로 옮기고, 아래만 바꿨다.
   - document = 이 테마의 캔버스·방만 가리키는 작은 대리 객체 (id: room, bg, fx, crowd, em, emf)
   - 박 진행 = 게임 박 시계(FR, 전투 시작부터 센 박 수). 스케치의 now/(60/SAMPLE.bpm) 자리
   theme.build() = 방 크기가 바뀌면 다시 그림, theme.frame(now초, FR, t ms) = 매 프레임 */
export function makeTheme(env) {
  const document = { getElementById: id => env.el[id] || null, querySelector: s => env.room.querySelector(s) };
  let FR = 0;
  const playing = true;
  /* ===== 랩배틀 무대 도트 아트 (8 Mile 톤: 어두운 청록 벽돌 + 형광등 + 관중 실루엣 + 필름 그레인) =====
     방 크기에 맞춰 저해상도 캔버스에 그리고 확대(image-rendering: pixelated). 좌표는 방 기준 % (뒷벽 18~82 / 12~60). */
  const FONT={B:['110','101','110','101','110'],E:['111','100','110','100','111'],A:['010','101','111','101','101'],T:['111','010','010','010','010'],H:['101','101','111','101','101'],N:['101','111','111','111','101'],D:['110','101','101','101','110'],' ':['0','0','0','0','0']};
  const SIGN_TEXT='BEAT HAND';
  const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
  const mul=(c,k)=>[c[0]*k,c[1]*k,c[2]*k];
  const BAY=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];
  let Q=1;
  const hash=(a,b)=>{let h=(a*374761393+b*668265263)|0;h=(h^(h>>>13))*1274126177|0;return((h^(h>>>16))>>>0)/4294967295};
  function wallPix(x,y,yb){ // 청록 벽돌 + 파이프
    if(yb>=20.2&&yb<21.6)return yb<20.6?[64,104,96]:[10,16,16];
    const bh=3*Q,bw=8*Q,row=Math.floor(y/bh),xx=x+((row&1)?bw>>1:0),bx=Math.floor(xx/bw);
    const mortar=(y%bh===0)||(xx%bw===0);
    const c=mortar?[11,20,20]:mul([26,48,45],.78+hash(bx,row)*.4);
    return mul(c,Math.max(.35,1.05-.6*(yb-12)/48));
  }
  function drawRoom(){
    const room=document.getElementById('room'),cv=document.getElementById('bg');
    const RW=room.clientWidth,RH=room.clientHeight;if(!RW||!RH)return;
    const ps=Math.max(2,Math.round(RH/220)),W=Math.ceil(RW/ps),H=Math.ceil(RH/ps);Q=Math.max(1,Math.round(H/117));
    cv.width=W;cv.height=H;
    const ctx=cv.getContext('2d'),img=ctx.createImageData(W,H),d=img.data;
    const put=(x,y,c)=>{x=Math.round(x);y=Math.round(y);if(x<0||y<0||x>=W||y>=H)return;const i=(y*W+x)*4;d[i]=c[0];d[i+1]=c[1];d[i+2]=c[2];d[i+3]=255};
    const addC=(x,y,k,c)=>{x=Math.round(x);y=Math.round(y);if(x<0||y<0||x>=W||y>=H)return;const i=(y*W+x)*4;d[i]=Math.min(255,d[i]+c[0]*k);d[i+1]=Math.min(255,d[i+1]+c[1]*k);d[i+2]=Math.min(255,d[i+2]+c[2]*k);d[i+3]=255};
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){
      const px=(x+.5)/W*100,py=(y+.5)/H*100;let c;
      if(py<12&&px>=py*1.5&&px<=100-py*1.5){ // 천장: 어둡고 안쪽으로 갈수록 연기 낀 청록
        c=mix([8,14,14],[34,62,56],Math.pow(py/12,2.5));if(py>11.3)c=[14,26,24];
      }else if(px>=18&&px<=82&&py>=12&&py<60){ // 뒷벽
        if((px>=35&&px<37)||(px>=63&&px<65)){const t=px<50?(px-35)/2:(px-63)/2;c=mul(t<.3?[74,112,104]:t>.75?[14,24,24]:[34,54,50],1-.35*(py-12)/48)}
        else c=wallPix(x,y,py);
        if(py>58.6)c=mul(c,.55);
      }else if(py>=60&&px>=18*(100-py)/40&&px<=100-18*(100-py)/40){ // 낡은 나무 바닥
        const s=(py-60)/40,u=(px-50)/(32+18*s),fu=u*7+14;
        c=mul(mix([44,42,36],[30,60,54],(1-s)*.25),.45+.55*s);
        if(fu-Math.floor(fu)<.06)c=mul(c,.6);
        if(hash(x,y)>.94)c=mul(c,.8);
        if(py<61.3)c=[14,22,22];
        {const e1=(px-18*(100-py)/40)*W/100,e2=(100-18*(100-py)/40-px)*W/100;if(Math.min(e1,e2)<1.4*Q)c=[58,92,84];}
      }else{ // 옆벽
        const dep=px<50?18-px:px-82,yb=36+(py-36)/(1+dep/32);
        c=mul(wallPix(x,y,yb),1-Math.min(1,dep/18)*.55);
      }
      // 가운데 차가운 스포트라이트 (4x4 디더링)
      const dx=(px-50)/40,dy=(py-46)/46,L=1-Math.sqrt(dx*dx+dy*dy);
      if(L>0){const v=L*3,b=Math.floor(v),st=b+((v-b)*16>BAY[(((y/Q)|0)&3)*4+(((x/Q)|0)&3)]?1:0);c=mix(mul(c,1+st*.2),[190,230,215],st*.06)}
      put(x,y,c);
    }
    // 천장 형광등: 쇠사슬에 매달린 틀 + 연두빛 관 (좌우 + 안쪽 가운데)
    const fix=(yy,t0,t1)=>{const xa=(1.5*yy+(100-3*yy)*t0)/100*W,xb=(1.5*yy+(100-3*yy)*t1)/100*W,y=yy/100*H,th=Math.max(2,Math.round(1.6*Q));
      for(const cx of [xa+2*Q,xb-2*Q])for(let k=0;k<y;k++)put(cx,k,[40,56,54]);
      for(let x=Math.round(xa);x<=xb;x++){for(let k=-Q;k<th+Q;k++)put(x,y+k,[6,10,10]);for(let k=0;k<th;k++)put(x,y+k,k==0?[236,255,246]:[190,244,222]);}
      for(let x=Math.round(xa)-3*Q;x<=xb+3*Q;x++)for(let k=-3*Q;k<=th+4*Q;k++){const kk=k<0?-k:k>=th?k-th+1:0;if(kk>0&&kk<=4*Q)addC(x,y+k,.16*(1-kk/(4*Q+1)),[70,200,140]);}};
    for(const yy of [3.2,6.6,9.8]){fix(yy,.05,.30);fix(yy,.70,.95)}
    fix(9.8,.40,.60);
    // 벽 양쪽의 주황 창문 불빛 (8 Mile의 따뜻한 포인트)
    const lamp=(a,b)=>{const x0=Math.round(a/100*W),x1=Math.round((a+3.2)/100*W),y0=Math.round(.27*H),y1=Math.round(.41*H);
      for(let y=y0-3*Q;y<=y1+3*Q;y++)for(let x=x0-3*Q;x<=x1+3*Q;x++){const ox=Math.max(x0-x,0,x-x1),oy=Math.max(y0-y,0,y-y1),r=Math.hypot(ox,oy);if(r>0&&r<=3*Q)addC(x,y,.3*(1-r/(3*Q)),[255,150,50]);}
      for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const e=x<x0+Q||x>x1-Q||y<y0+Q||y>y1-Q;put(x,y,e?[10,12,12]:mix([255,196,100],[214,112,40],(y-y0)/(y1-y0)))}};
    lamp(25,0);lamp(71.8,0);
    // 기둥 위 작은 전등 2개씩
    for(const by0 of [28,44])for(const bxp of [36,64]){const bx=bxp/100*W,by=by0/100*H;
      for(let dy=-3*Q;dy<=3*Q;dy++)for(let dx=-3*Q;dx<=3*Q;dx++){const r=Math.hypot(dx,dy);
        if(r<=1.2*Q)put(bx+dx,by+dy,[255,226,150]);else if(r<=3*Q)addC(bx+dx,by+dy,.3*(1-r/(3*Q)),[255,170,70]);}}
    // 네온 간판 (게임 이름)
    const B=Q,sx0=Math.round(.38*W),sx1=Math.round(.62*W),sy0=Math.round(.142*H),sy1=sy0+Math.max(7*Q,Math.round(.062*H));
    for(let y=sy0;y<=sy1;y++)for(let x=sx0;x<=sx1;x++){const edge=x<sx0+B||x>sx1-B||y<sy0+B||y>sy1-B;put(x,y,edge?[70,48,36]:[7,12,12])}
    const inW=sx1-sx0+1-2*B,inH=sy1-sy0+1-2*B,tw0=t=>[...t].reduce((a,ch)=>a+FONT[ch][0].length+1,-1);
    let txt=SIGN_TEXT;if(tw0(txt)>inW)txt='BEAT';
    const sc=Math.max(1,Math.min(Math.floor(inW/(tw0(txt)+2)),Math.floor(inH/5))),tw=tw0(txt)*sc,pts=[];
    let gx=sx0+B+Math.floor((inW-tw)/2);const gy=sy0+B+Math.floor((inH-5*sc)/2);
    for(const ch of txt){const gl=FONT[ch];for(let r=0;r<5;r++)for(let q=0;q<gl[r].length;q++)if(gl[r][q]=='1')for(let a=0;a<sc;a++)for(let b=0;b<sc;b++)pts.push([gx+q*sc+a,gy+r*sc+b]);gx+=(gl[0].length+1)*sc}
    for(const [x,y] of pts)for(let dy=-2*Q;dy<=2*Q;dy++)for(let dx=-2*Q;dx<=2*Q;dx++){const r=Math.hypot(dx,dy);if(r>0&&r<=2*Q&&x+dx>sx0&&x+dx<sx1&&y+dy>sy0&&y+dy<sy1)addC(x+dx,y+dy,.035,[80,255,160])}
    for(const [x,y] of pts)put(x,y,[170,255,205]);
    // 필름 그레인 + 비네팅
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(y*W+x)*4,px=(x+.5)/W*100,py=(y+.5)/H*100;
      let v=Math.max(0,Math.hypot((px-50)/62,(py-50)/72)-.5)*1.5;v=Math.min(.55,Math.round(v*6)/6);
      const n=(hash(x,y)-.5)*14,k=1-v;
      for(let j=0;j<3;j++)d[i+j]=Math.max(0,Math.min(255,d[i+j]*k+n));}
    ctx.putImageData(img,0,0);
    buildCrowd(W,H);
  }
  
  /* ===== 움직이는 관중: 무대 사방(뒤·좌·우·앞)을 둘러싸고 박자(BPM)에 맞춰 뛴다 =====
     별도 캔버스(#crowd)를 매 프레임 다시 그린다. 박 순간에 가장 높이 튀고, 사람마다 위상이 조금씩 달라 물결처럼 보인다.
     kind 0 = 한 박에 한 번 / 1 = 두 배 빠르게 / 2 = 팔을 좌우로 흔듦 */
  let CR=null;
  function buildCrowd(W,H){
    const cv=document.getElementById('crowd');cv.width=W;cv.height=H;
    const ctx=cv.getContext('2d'),img=ctx.createImageData(W,H),P=[];
    const mk=(cx,cy,hr,col,rim,armP,seed,dir,base)=>{hr=Math.max(2,Math.round(hr));const h=hash(Math.round(cx),Math.round(cy)+seed),h2=hash(seed,Math.round(cx));
      P.push({cx,cy,hr,col,rim,arm:h<armP?(dir||(h2<.5?-1:1)):0,kind:h2<.55?0:h2<.8?1:2,ph:h*.06+cx/W*.1,base:Math.min(H,base)})};
    const row=(x0,x1,o)=>{const hr=Math.max(2,Math.round(o.hr*H)),step=hr*2.5;let i=0;
      for(let cx=x0;cx<x1;cx+=step,i++)mk(cx+(hash(i,o.s)-.5)*step*.5,o.cy*H+(hash(i,o.s+7)-.5)*hr*.6,hr,o.col,o.rim,o.arm,o.s,0,o.base*H)};
    // 뒤
    row(.19*W,.81*W,{hr:.024,cy:.535,base:.60,col:[9,20,19],rim:[52,98,90],arm:.3,s:1});
    row(.19*W,.81*W,{hr:.03,cy:.575,base:.60,col:[6,13,13],rim:[44,86,80],arm:.22,s:2});
    // 좌·우: 무대 가장자리(바닥 사선)를 따라 두 줄, 안쪽(무대 쪽)으로 팔을 든다
    const n=Math.max(4,Math.round(H/30));
    for(const [ring,col,rim,dx,dy] of [[0,[5,12,12],[36,76,70],2.4,1.1],[1,[7,16,16],[46,92,84],0,0]])
      for(let i=0;i<n;i++){const s=(i+.5+ring*.5)/n,hr=H*(.022+.03*s);
        for(const side of [-1,1]){const ex=(side<0?18*(1-s):100-18*(1-s))/100*W,ey=(60+40*s)/100*H;
          mk(ex+side*(hr*1.9+hr*dx),ey-hr*(.4+dy),hr,col,rim,.35,10+ring+(side>0?20:0),-side,ey-hr*(.4+dy)+hr*3.2)}}
    // 앞(뒷모습)
    row(0,W,{hr:.045,cy:.925,base:1,col:[5,10,11],rim:[40,84,78],arm:.2,s:3});
    row(0,W,{hr:.056,cy:.99,base:1,col:[3,6,7],rim:[34,70,66],arm:.15,s:4});
    CR={ctx,img,W,H,P,Q};
  }
  function drawCrowd(now){
    if(!CR)return;const {ctx,img,W,H,P,Q}=CR,d=img.data;d.fill(0);
    const put=(x,y,c)=>{x=Math.round(x);y=Math.round(y);if(x<0||y<0||x>=W||y>=H)return;const i=(y*W+x)*4;d[i]=c[0];d[i+1]=c[1];d[i+2]=c[2];d[i+3]=255};
    const fr=FR;
    for(const p of P){
      const u=fr*(p.kind==1?2:1)+p.ph,cs=Math.abs(Math.cos(Math.PI*u)),bob=cs*cs,hr=p.hr,off=Math.round(bob*hr*.5);
      const cy=p.cy-off,cx=p.cx,k=1+bob*.7,rim=[p.rim[0]*k,p.rim[1]*k,p.rim[2]*k],col=p.col;
      for(let dy=-hr;dy<=hr;dy++)for(let dx=-hr;dx<=hr;dx++){const r=Math.hypot(dx,dy);if(r<=hr)put(cx+dx,cy+dy,(dy<-hr*.5&&r>hr-1.4*Q)?rim:col)}
      const y0=cy+Math.round(hr*.9);
      for(let y=y0;y<=p.base;y++){const hw=Math.min(hr*2.2,hr*(1+(y-y0)/(hr*.9)*.9));for(let x=Math.round(cx-hw);x<=Math.round(cx+hw);x++)put(x,y,y<y0+Q?rim:col)}
      if(p.arm){const a=p.arm,sway=p.kind==2?Math.sin(2*Math.PI*u)*hr*.6:0,sx=cx+a*hr*1.7,ex=cx+a*hr*2.3+a*sway,ey=cy-hr*1.6-(p.kind==2?0:bob*hr*.6);
        const n=Math.max(4,Math.round(y0-ey)),th=Math.max(1,Math.round(hr*.34));
        for(let q=0;q<=n;q++){const t=q/n,x=sx+(ex-sx)*t,y=y0+(ey-y0)*t;for(let b=0;b<th;b++)put(x+b-th/2,y,col)}
        for(let dy=-hr*.5;dy<=hr*.5;dy++)for(let dx=-hr*.5;dx<=hr*.5;dx++)if(Math.hypot(dx,dy)<=hr*.5)put(ex+dx,ey+dy,dy<-hr*.2?rim:col)}
    }
    ctx.putImageData(img,0,0);
  }
  
  
  return {
    build: drawRoom,
    frame(now, fr, t) {
      FR = fr;
      drawCrowd(now);
    }
  };
}
