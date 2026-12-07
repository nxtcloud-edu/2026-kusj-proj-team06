/* 자동 이식: tools/stage_sketch_demon_king_pixelui (1).html 의 방 그림 코드 (drawRoom 등)를 그대로 옮기고, 아래만 바꿨다.
   - document = 이 테마의 캔버스·방만 가리키는 작은 대리 객체 (id: room, bg, fx, crowd, em, emf)
   - 박 진행 = 게임 박 시계(FR, 전투 시작부터 센 박 수). 스케치의 now/(60/SAMPLE.bpm) 자리
   theme.build() = 방 크기가 바뀌면 다시 그림, theme.frame(now초, FR, t ms) = 매 프레임 */
export function makeTheme(env) {
  const document = { getElementById: id => env.el[id] || null, querySelector: s => env.room.querySelector(s) };
  let FR = 0;
  const playing = true;
  /* ===== 락 페스티벌 무대 도트 아트 (관중 없음 · 무대만) =====
     검은 트러스 지붕 + 상단 로고 배너 + 중앙/양옆 LED 스크린 + 조명 트러스 + 낙서 현수막 + 스피커 스택 + 앞면 로고 배너.
     배경은 정적 캔버스(#bg), 조명(빔·램프·스크린 번쩍임)은 박자에 맞춰 움직이는 캔버스(#fx, screen 합성). */
  const FONT={B:['110','101','110','101','110'],E:['111','100','110','100','111'],A:['010','101','111','101','101'],T:['111','010','010','010','010'],H:['101','101','111','101','101'],N:['101','111','111','111','101'],D:['110','101','101','101','110'],R:['110','101','110','101','101'],O:['010','101','101','101','010'],C:['011','100','100','100','011'],K:['101','101','110','101','101'],F:['111','100','110','100','100'],S:['011','100','010','001','110'],I:['111','010','010','010','111'],V:['101','101','101','101','010'],L:['100','100','100','100','111'],'*':['101','010','111','010','101'],M:['101','111','111','101','101'],G:['011','100','101','101','011'],U:['101','101','101','101','111'],P:['110','101','110','100','100'],Y:['101','101','010','010','010'],W:['101','101','111','111','101'],' ':['0','0','0','0','0']};
  const SIGN_TEXT='BEAT HAND DEMON KING';
  const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
  const mul=(c,k)=>[c[0]*k,c[1]*k,c[2]*k];
  const BAY=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];
  let Q=1,FX=null;
  const hash=(a,b)=>{let h=(a*374761393+b*668265263)|0;h=(h^(h>>>13))*1274126177|0;return((h^(h>>>16))>>>0)/4294967295};
  const STEEL=[84,52,56],STEEL2=[30,14,18],GOLD=[214,160,60];
  const SKULL=['001111100','011111110','111111111','110010011','110010011','111101111','011111110','001111100','001010100'];
  const BOLT=[[.58,.05],[.30,.56],[.47,.56],[.38,.96],[.72,.40],[.54,.40],[.68,.05]];
  const pip=(u,v,P)=>{let c=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const[xi,yi]=P[i],[xj,yj]=P[j];if((yi>v)!=(yj>v)&&u<(xj-xi)*(v-yi)/(yj-yi)+xi)c=!c}return c};
  function truss(a,b,w){ // 트러스: a = 길이 방향 좌표, b = 폭 방향(0..w). 양쪽 레일 + 지그재그 사재
    const per=6*Q,v=((a%per)+per)%per,tri=v<per/2?v/(per/2)*w:(per-v)/(per/2)*w;
    return(b<Q||b>w-Q||Math.abs(b-tri)<.7*Q)?STEEL:STEEL2;
  }
  function backPix(x,y,px,py,W,H){
    if(px<19.6||px>80.4){const w=Math.max(3,Math.round(1.6/100*W)),rx=px<50?Math.round((px-18)/100*W):Math.round((px-80.4)/100*W);return mul(truss(y,rx,w),.8)}
    if(py<13.5)return truss(x,Math.round((py-12)/100*H),Math.max(3,Math.round(1.5/100*H)));
    const f=.78+.22*Math.round((.5+.5*Math.sin(x/(1.6*Q)))*5)/5;
    return mul([30,6,10],f*(1.15-.5*(py-17)/43)); // 검은 드레이프
  }
  const vn=(u,v)=>{const i=Math.floor(u),j=Math.floor(v),fu=u-i,fv=v-j,a=hash(i,j),b=hash(i+1,j),c=hash(i,j+1),d=hash(i+1,j+1),su=fu*fu*(3-2*fu),sv=fv*fv*(3-2*fv);return a+(b-a)*su+(c-a)*sv+(a-b-c+d)*su*sv};
  function skyPix(x,y,px,py,W,H){return hellPix(x,y,px,py,W,H)}
  function skyPixOld(x,y,px,py,W,H){ // 무대 양옆으로 뚫린 야외: 해질녘 하늘 + 구름 + 먼 도시 + 나무 + 잔디 + 조명탑 + 천막
    const HZ=44,t=Math.min(1,py/HZ),left=px<50;
    let c=mix([34,58,116],[250,170,112],Math.round(Math.pow(t,1.6)*10)/10);
    const nn=vn(x/(16*Q)+(left?0:7),y/(5*Q));
    if(py<HZ-3&&nn>.6)c=mix(c,nn>.72?[255,236,214]:[255,204,176],.55*(.4+.6*t));
    const bi=Math.floor(x/(4*Q))+(left?0:31),bh=hash(bi,11)>.5?2+hash(bi,5)*9:0;
    if(bh>0&&py>=HZ-bh&&py<HZ+1){c=[70,78,112];if(hash(Math.floor(x/(Q*1.5)),Math.floor(y/(Q*1.5)))>.86&&py<HZ-.8)c=[255,214,132]}
    const tt=HZ-1.2+hash(Math.floor(x/(2*Q)),3)*2.6;
    if(py>=tt&&py<HZ+3)c=mul([30,48,46],.9+.2*hash(x,y));
    if(py>=HZ+3){const g=(py-HZ-3)/(97-HZ);c=mix([62,92,54],[26,44,30],Math.pow(Math.min(1,g),.7));if(hash(x,y)>.9)c=mul(c,.82);if(Math.floor(y/(2*Q))&1)c=mul(c,1.06)}
    const pole=left?9:91;
    if(Math.abs(px-pole)<.32&&py>27&&py<HZ+3)c=[42,46,54];
    if(Math.abs(px-pole)<1.3&&py>=25&&py<=27.2)c=[255,250,225];
    const tent=left?14:86,td=Math.abs(px-tent);
    if(td<2.4&&py>HZ+.5-(2.4-td)*.9&&py<HZ+3)c=[236,236,240];
    return c;
  }
  function hellPix(x,y,px,py,W,H){ // 지옥 하늘: 핏빛 노을 + 재구름 + 블러드문 + 화산 + 첨탑 성 + 용암 균열 대지 + 횃불 + 암석 송곳
    const HZ=44,t=Math.min(1,py/HZ),left=px<50;
    let c=mix([20,4,10],[255,96,28],Math.round(Math.pow(t,2.2)*10)/10);
    const nn=vn(x/(16*Q)+(left?0:7),y/(5*Q));
    if(py<HZ-3&&nn>.55)c=mix(c,nn>.7?[22,6,10]:[70,14,16],.7);
    if(!left){const m=Math.hypot(x-.9*W,y-.15*H);if(m<.12*H)c=m<.1*H?[255,60,40]:mix(c,[255,60,40],.5)}
    if(left&&py>28&&py<HZ+1&&Math.abs(px-8)<(py-28)*.7)c=py<30?[255,140,40]:[22,6,10];
    const bi=Math.floor(x/(4*Q))+(left?0:31),bh=hash(bi,11)>.5?2+hash(bi,5)*9:0,u=((x/(4*Q))%1+1)%1,sp=hash(bi,17)>.55?7*hash(bi,23)*(1-Math.abs(2*u-1)):0;
    if(bh>0&&py>=HZ-bh-sp&&py<HZ+1){c=[34,10,22];if(hash(Math.floor(x/(Q*1.5)),Math.floor(y/(Q*1.5)))>.86&&py<HZ-.8)c=[255,120,40]}
    if(py>=HZ-1+hash(Math.floor(x/(2*Q)),3)*3&&py<HZ+3)c=[14,4,8];
    if(py>=HZ+3){const g=Math.min(1,(py-HZ-3)/(97-HZ)),n=vn(x/(7*Q),y/(3*Q)+(left?0:5));c=mix([46,14,16],[14,4,8],g);
      if(Math.abs(n-.5)<.06+.03*(1-g))c=mix([255,120,30],[255,50,20],g)}
    const pole=left?9:91;
    if(Math.abs(px-pole)<.32&&py>27&&py<HZ+3)c=[40,16,18];
    if(Math.abs(px-pole)<1.3&&py>=24&&py<=27.2)c=hash(x,y)>.5?[255,210,70]:[255,100,30];
    const sp2=left?14:86,td=Math.abs(px-sp2);
    if(td<2.4&&py>HZ-(2.4-td)*5&&py<HZ+3)c=td>2?[255,60,30]:[18,6,12];
    return c;
  }
  const DEMON=['10000000000000001','11000000000000011','11100000000000111','01110011111001110','00111111111111100','00111111111111100','00112111111121100','00111221112211100','00111111111111100','00011101010111000','00001111111110000','00001010101010000','00000111111100000','00000011111000000'];
  function demonAt(x,y,x0,x1,y0,y1){const s=Math.max(1,Math.floor(Math.min((x1-x0)/19,(y1-y0)/16))),ox=Math.round((x0+x1)/2-s*8.5),oy=Math.round((y0+y1)/2-s*7),cx=Math.floor((x-ox)/s),cy=Math.floor((y-oy)/s);if(cx<0||cx>16||cy<0||cy>13)return 0;return +DEMON[cy][cx]}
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
      if(py<12&&px>=py*1.5&&px<=100-py*1.5){ // 천장: 지붕 아래 트러스
        c=mix([10,3,5],[40,12,16],py/12);
        {const ed=Math.min(1,Math.abs(px-50)/(50-1.5*py+.001));c=mix(c,[150,30,24],Math.pow(ed,3)*.35)}
        for(const t of [.15,.38,.62,.85]){const xl=1.5*py+(100-3*py)*t,dd=Math.abs(px-xl);if(dd<.4+py*.04)c=dd<.12+py*.01?STEEL:STEEL2}
        if((py>3.9&&py<4.4)||(py>8&&py<8.5))c=STEEL2;
        if(py>11.3)c=STEEL;
        if(Math.abs(px-50)>(50-1.5*py)-.9)c=STEEL;
      }else if(px>=18&&px<=82&&py>=12&&py<60){c=backPix(x,y,px,py,W,H)}
      else if(py>=60&&px>=18*(100-py)/40&&px<=100-18*(100-py)/40){ // 검은 무대 바닥판
        const s=(py-60)/40,u=(px-50)/(32+18*s),cu=u*6+12,rw=1.3/(s+.12);
        c=mul([26,12,16],.5+.5*s);
        if(cu-Math.floor(cu)<.05||rw-Math.floor(rw)<.07)c=mix(c,[200,40,20],.5);
        if(hash(x,y)>.96)c=mul(c,.8);
        if(py<61.3)c=py<60.8?[200,60,40]:[20,8,10];
        {const e1=(px-18*(100-py)/40)*W/100,e2=(100-18*(100-py)/40-px)*W/100;if(Math.min(e1,e2)<2*Q)c=((Math.floor((x+y)/(2*Q)))&1)?[200,24,24]:[18,6,8];}
      }else{const dep=px<50?18-px:px-82;c=skyPix(x,y,px,py,W,H);
        if(py>=60){const ex=px<50?(18*(100-py)/40-px):(px-(100-18*(100-py)/40));if(ex<3)c=mul([14,14,18],(Math.floor(x/Q)&1)?1:.72)} // 무대 스커트 천
        else if(dep<1.6)c=mul(truss(y,Math.round(dep/100*W),Math.max(3,Math.round(1.6/100*W))),.85); // 비계 기둥
        else if(dep<5.2)c=mul(c,((x+y)&1)?.3:.45); // 검은 메시 윙
      }
      const dx=(px-50)/40,dy=(py-48)/46,L=1-Math.sqrt(dx*dx+dy*dy);
      if(L>0){const v=L*3,b=Math.floor(v),st=b+((v-b)*16>BAY[(((y/Q)|0)&3)*4+(((x/Q)|0)&3)]?1:0);c=mix(mul(c,1+st*.22),[255,150,110],st*.05)}
      put(x,y,c);
    }
    const glyphPts=(str,sc)=>{const pts=[];let gx=0;for(const ch of str){const gl=FONT[ch]||FONT[' '];for(let r=0;r<5;r++)for(let q=0;q<gl[r].length;q++)if(gl[r][q]=='1')for(let a=0;a<sc;a++)for(let b=0;b<sc;b++)pts.push([gx+q*sc+a,r*sc+b]);gx+=(gl[0].length+1)*sc}return{pts,w:gx-sc}};
    const rect=(x0,y0,x1,y1,f)=>{for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)put(x,y,f(x,y))};
    // 상단 로고 배너 (붉은 글씨)
    const hx0=Math.round(.204*W),hx1=Math.round(.796*W),hy0=Math.round(.136*H),hy1=Math.round(.172*H);
    rect(hx0,hy0,hx1,hy1,(x,y)=>(y==hy0||y==hy1)?STEEL2:[18,10,14]);
    const inW=hx1-hx0-2*Q;let txt='HELL';
    for(const t of ['* '+SIGN_TEXT,'* DEMON KING','* HELL'])if(glyphPts(t,1).w<=inW){txt=t;break}
    {const g0=glyphPts(txt,1),sc=Math.max(1,Math.min(Math.floor(inW/(g0.w+6)),Math.floor((hy1-hy0)/6))),g=glyphPts(txt,sc);
     const tx=hx0+Math.floor((hx1-hx0+1-g.w)/2),ty=hy0+Math.floor((hy1-hy0+1-5*sc)/2);
     for(const [a,b] of g.pts)for(let dy=-2*Q;dy<=2*Q;dy++)for(let dx=-2*Q;dx<=2*Q;dx++){const r=Math.hypot(dx,dy);if(r>0&&r<=2*Q&&tx+a+dx>hx0&&tx+a+dx<hx1&&ty+b+dy>hy0&&ty+b+dy<hy1)addC(tx+a+dx,ty+b+dy,.03,[255,40,50])}
     for(const [a,b] of g.pts)put(tx+a,ty+b,[255,90,40]);}
    // 조명 트러스 바 + 램프 하우징
    const bx0=Math.round(.27*W),bx1=Math.round(.73*W),by0=Math.round(.175*H),bh=Math.max(3,Math.round(.009*H));
    rect(bx0,by0,bx1,by0+bh,(x,y)=>truss(x,y-by0,bh));
    for(let i=0;i<9;i++){const lx=Math.round((28+5.5*i)/100*W);rect(lx-Q,by0+bh+1,lx+Q,by0+bh+2*Q,()=>[14,14,18])}
    // LED 스크린 3개 (빨강/주황) — 번쩍임은 #fx에서
    const screens=[];
    const scr=(px0,py0,px1,py1,kind,ph)=>{const x0=Math.round(px0/100*W),x1=Math.round(px1/100*W),y0=Math.round(py0/100*H),y1=Math.round(py1/100*H),bz=Math.max(1,Math.round(1.4*Q));
      const cx=(x0+x1)/2,cy=(y0+y1)/2,rx=(x1-x0)/2,ry=(y1-y0)/2;
      rect(x0,y0,x1,y1,(x,y)=>{if(x<x0+bz||x>x1-bz||y<y0+bz||y>y1-bz)return[26,26,32];let c;
        if(kind==0){const u=(x-x0)/(x1-x0),v=(y-y0)/(y1-y0),dd=Math.hypot((x-cx)/rx,(y-cy)/ry),ray=(Math.floor((Math.atan2(y-cy,x-cx)+Math.PI)/(Math.PI/10))&1);
          c=mix(ray?[104,22,26]:[84,16,22],[150,40,30],Math.max(0,1-dd));
          {const ch=demonAt(x,y,x0,x1,y0,y1);if(ch)c=ch==2?[255,236,110]:[14,3,7]}
          }
        else{c=mix([150,42,32],[88,20,26],(y-y0)/(y1-y0));const hy=y0+(y1-y0)*.38,sy=y0+(y1-y0)*.55;
          if(Math.hypot((x-cx)/(rx*.28),(y-hy)/(ry*.26))<1||(y>sy&&Math.abs(x-cx)<rx*(.3+(y-sy)/(y1-y0)*1.2)))c=[28,10,14]}
        return(y&1)?c:mul(c,.88)});
      screens.push({x0,y0,x1,y1,ph})};
    scr(38,20.2,62,33.4,0,0);scr(23.5,21,31.5,30.5,1,.5);scr(68.5,21,76.5,30.5,1,.5);
    // ---- 락 무대 장비: 드럼 세트 / 앰프 스택 / 일렉 기타 / 마이크 스탠드 / 모니터 / 파이로 포트 (바닥선 = 앞면 배너 윗선 y≈53%) ----
    const X=p=>Math.round(p/100*W),Y=p=>Math.round(p/100*H);
    const ell=(cx,cy,rx,ry,f)=>{for(let y=Math.floor(cy-ry);y<=Math.ceil(cy+ry);y++)for(let x=Math.floor(cx-rx);x<=Math.ceil(cx+rx);x++){const dd=((x-cx)/rx)**2+((y-cy)/ry)**2;if(dd<=1)put(x,y,f(x,y,dd))}};
    const line=(x0,y0,x1,y1,th,col)=>{const n=Math.max(1,Math.ceil(Math.hypot(x1-x0,y1-y0)));for(let i=0;i<=n;i++){const t=i/n;for(let a=0;a<th;a++)for(let b=0;b<th;b++)put(x0+(x1-x0)*t+a-th/2,y0+(y1-y0)*t+b-th/2,col)}};
    const sprite=(rows,x,y,sc,col)=>{rows.forEach((r,j)=>{for(let i=0;i<r.length;i++)if(r[i]=='1')for(let a=0;a<sc;a++)for(let b=0;b<sc;b++)put(x+i*sc+a,y+j*sc+b,col)})};
    const CHROME=[190,196,210],RED=[168,28,36],CREAM=[232,228,214];
    // 드럼 라이저 + 드럼 세트 (뒤에서 앞 순서)
    rect(X(37.6),Y(50.6),X(62.4),Y(53),(x,y)=>y==Y(50.6)?[70,74,86]:y>=Y(53)-Q?[44,46,56]:[16,16,20]);
    const cym=(xp,yp,r,stand)=>{line(X(xp),Y(yp),X(xp),Y(stand),Math.max(1,Q-1),[110,114,126]);ell(X(xp),Y(yp),X(r),Math.max(2,Y(1.1)),(x,y,dd)=>mix([238,196,84],[142,104,28],dd*.9+(x%3==0?.1:0)))};
    cym(43.5,36.8,2.4,50.6);cym(56.5,36.2,2.4,50.6);cym(39.2,44,1.9,50.6);cym(60.8,42,2.8,50.6);
    const drum=(xp,topY,r,h,shell)=>{const cx=X(xp),y0=Y(topY),rx=X(r),hh=Y(h);
      for(let y=y0;y<=y0+hh;y++)for(let x=cx-rx;x<=cx+rx;x++){const k=1-Math.abs(x-cx)/rx*.5;put(x,y,(y>=y0+hh-Q)?CHROME:mul(shell,k))}
      ell(cx,y0,rx,Math.max(2,Math.round(rx*.3)),(x,y,dd)=>dd>.72?CHROME:CREAM)};
    drum(46,40.2,1.9,3.2,RED);drum(54,40.2,1.9,3.2,RED);drum(57.8,44.6,2.4,4.6,RED);drum(44.2,45,2.1,2.4,[186,190,200]);
    {const cx=X(50),cy=Y(47.2),R=Math.round(.034*W);
     ell(cx,cy,R,R,(x,y,dd)=>dd>.86?CHROME:dd>.56?RED:CREAM);
     sprite(SKULL,cx-Math.round(4.5*Math.max(1,Q-1)),cy-Math.round(4.5*Math.max(1,Q-1)),Math.max(1,Q-1),[26,26,30])}
    // 앰프 스택 (헤드 + 캐비닛 2칸)
    const stack=x0p=>{const x0=X(x0p),x1=X(x0p+10),w=x1-x0,hy0=Y(33.5),hy1=Y(37),c1b=Y(45),c2b=Y(53);
      rect(x0,hy0,x1,hy1,(x,y)=>y==hy0?GOLD:(x==x0||x==x1||y==hy1)?[40,36,28]:y<hy0+Math.max(2,Math.round((hy1-hy0)*.38))?[200,40,30]:[12,12,14]);
      for(let i=0;i<8;i++){const kx=x0+Math.round(w*(.1+.11*i)),ky=hy0+Math.round((hy1-hy0)*.72);put(kx,ky,GOLD);if(Q>1)put(kx+1,ky,GOLD)}
      for(const [ya,yb] of [[hy1,c1b],[c1b,c2b]]){
        rect(x0,ya,x1,yb,(x,y)=>(x<x0+Q||x>x1-Q||y<ya+Q||y>yb-Q)?(y==ya?GOLD:[34,30,22]):(((Math.floor(x/Q)+Math.floor(y/Q))&1)?[40,34,26]:[28,24,18]));
        const r=Math.min(w*.2,(yb-ya)*.22);
        for(const [fx,fy] of [[.27,.28],[.73,.28],[.27,.72],[.73,.72]])ell(x0+w*fx,ya+(yb-ya)*fy,r,r,(x,y,dd)=>dd>.8?[8,8,10]:dd>.55?[24,22,18]:dd>.12?[16,14,12]:[48,42,32])}};
    stack(23);stack(67);
    // 일렉 기타 2대 (스탠드에 세워 둠)
    const guitar=(xp,body,pg)=>{const cx=X(xp);
      line(cx,Y(51.5),cx-X(2),Y(53),1,[70,72,84]);line(cx,Y(51.5),cx+X(2),Y(53),1,[70,72,84]);
      line(cx,Y(46),cx,Y(38.5),Math.max(2,Math.round(.9*Q+1)),[96,64,36]);
      rect(cx-Math.round(.6*Q)-1,Y(35.8),cx+Math.round(.6*Q)+1,Y(38.5),()=>body);
      for(let i=0;i<3;i++){put(cx-Math.round(.6*Q)-2,Y(36.3)+i*Math.max(1,Q),CHROME);put(cx+Math.round(.6*Q)+2,Y(36.3)+i*Math.max(1,Q),CHROME)}
      ell(cx,Y(49.8),X(1.7),Y(2.3),(x,y,dd)=>mul(body,1-dd*.4));ell(cx,Y(46.8),X(1.2),Y(1.4),(x,y,dd)=>mul(body,1-dd*.4));
      ell(cx+X(.2),Y(49.6),X(.9),Y(1.3),()=>pg);
      rect(cx-X(.5),Y(48.4),cx+X(.5),Y(48.4)+Math.max(1,Q-1),()=>[14,14,16]);rect(cx-X(.5),Y(49.8),cx+X(.5),Y(49.8)+Math.max(1,Q-1),()=>[14,14,16]);
      rect(cx-X(.7),Y(51.2),cx+X(.7),Y(51.2)+Math.max(1,Q-1),()=>CHROME)};
    guitar(34.7,[40,10,14],[200,30,30]);guitar(65.3,[110,30,170],[20,20,24]);
    // 마이크 스탠드 2개
    const mic=(xp,dir)=>{const x=X(xp),c=[100,104,116];line(x,Y(52.8),x,Y(42.4),1,c);line(x,Y(42.4),x+dir*X(2.4),Y(40.8),1,c);
      ell(x+dir*X(2.4),Y(40.6),Math.max(1,Math.round(.9*Q)),Math.max(1,Math.round(1.1*Q)),()=>[214,218,228]);line(x-X(1),Y(52.8),x+X(1),Y(52.8),1,c)};
    mic(41.3,-1);mic(58.7,1);
    // 바닥 모니터 웨지 + 파이로 포트
    const wedge=xp=>{const cx=X(xp),y0=Y(61.2),y1=Y(64.8),hw0=X(2.4),hw1=X(3.2);
      for(let y=y0;y<=y1;y++){const t=(y-y0)/(y1-y0),hw=hw0+(hw1-hw0)*t;for(let x=Math.round(cx-hw);x<=Math.round(cx+hw);x++)put(x,y,(y==y0||x<=cx-hw+Q||x>=cx+hw-Q)?[88,94,108]:(((Math.floor(x/Q)+Math.floor(y/Q))&1)?[16,16,20]:[34,36,44]))}};
    wedge(27);wedge(73);
    for(const xp of [22,78])rect(X(xp-.8),Y(51.4),X(xp+.8),Y(52.8),(x,y)=>y==Y(51.4)?[120,124,136]:[40,42,50]);
    // 지붕에 매단 라인어레이 PA 스피커 (야외 페스티벌 무대의 상징)
    const pa=xp=>{const cx=X(xp),w=Math.max(6,X(4.4)),top=Y(4.5),bh=Y(3.1);
      rect(cx-w,top-2*Q,cx+w,top-1,()=>[74,78,90]);
      for(const sx of [-.4,.4])line(cx+Math.round(w*sx),0,cx+Math.round(w*sx),top-2*Q,Math.max(1,Q-1),[88,92,104]);
      for(let k=0;k<9;k++){const y0=top+k*(bh+1),off=Math.round(k*k*.04*w/3)*(xp<50?1:-1);
        rect(cx-Math.round(w*.5)+off,y0,cx+Math.round(w*.5)+off,y0+bh,(x,y)=>(x==cx-Math.round(w*.5)+off||x==cx+Math.round(w*.5)+off||y==y0||y==y0+bh)?[56,60,72]:(((y-y0)%(Q+1)==0)?[8,8,10]:[22,24,30]));
        put(cx+Math.round(w*.5)+off-2*Q,y0+Q,[255,60,60])}};
    pa(5.6);pa(94.4);
    // 낙서 현수막 (양옆, 검정 바탕 + 흰 낙서)
    const banner=(a,b,seed)=>{const x0=Math.round(a/100*W),x1=Math.round(b/100*W),y0=Math.round(.175*H),y1=Math.round(.52*H),w=x1-x0;
      rect(x0,y0,x1,y1,(x,y)=>{let c=(x==x0||x==x1||y==y1)?[80,16,18]:[10,2,4];
        for(let i=0;i<3;i++){const cx=x0+w*(.25+.25*i)+Math.sin(y/(2.2*Q)+seed+i*2)*w*.18;if(Math.abs(x-cx)<.55*Q&&(((y/(5*Q))|0)+i)%3!=0)c=[230,40,30]}
        if(hash((x/Q)|0,((y/Q)|0)+seed*13)>.93)c=[150,24,24];return c})};
    banner(19.8,22.8,1);banner(77.2,80.2,2);
    // 앞면 로고 배너 (검정 + 흰 글씨 2개)
    const kx0=Math.round(.18*W),kx1=Math.round(.82*W),ky0=Math.round(.528*H),ky1=Math.round(.592*H);
    rect(kx0,ky0,kx1,ky1,(x,y)=>(y==ky0||y==ky1)?[110,24,24]:[12,3,5]);
    {const sc=Math.max(1,Math.floor((ky1-ky0)/7)),ss=Math.max(1,Math.floor((ky1-ky0-2*Q)/9));let t='BEAT HAND';if(glyphPts(t,sc).w+12*ss>.3*W)t='BEAT';
     const g=glyphPts(t,sc),tot=9*ss+2*sc+g.w,ty=ky0+Math.floor((ky1-ky0+1-5*sc)/2),sy=ky0+Math.floor((ky1-ky0+1-9*ss)/2);
     for(const cxp of [.34,.66]){const sx=Math.round(cxp*W-tot/2),tx=sx+9*ss+2*sc;sprite(SKULL,sx,sy,ss,[255,196,120]);
       for(const [a,b] of g.pts)put(tx+a+Math.max(1,sc>>1),ty+b+Math.max(1,sc>>1),[130,20,20]);for(const [a,b] of g.pts)put(tx+a,ty+b,[255,196,120])}}
    // 필름 그레인 + 비네팅
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(y*W+x)*4,px=(x+.5)/W*100,py=(y+.5)/H*100;
      let v=Math.max(0,Math.hypot((px-50)/62,(py-50)/72)-.5)*1.5;v=Math.min(.55,Math.round(v*6)/6);
      const n=(hash(x,y)-.5)*12,k=1-v;
      for(let j=0;j<3;j++)d[i+j]=Math.max(0,Math.min(255,d[i+j]*k+n));}
    ctx.putImageData(img,0,0);
    buildFx(W,H,screens);
  }
  /* ===== 움직이는 조명 (#fx: 검은 바탕 + screen 합성이라 빛만 더해진다) =====
     박 순간에 가장 밝다. 램프는 홀짝으로 번갈아, 무빙 헤드 빔은 8박 주기로 좌우 스윕, 스크린은 박마다 번쩍. */
  function buildFx(W,H,screens){
    const cv=document.getElementById('fx');cv.width=W;cv.height=H;
    const ctx=cv.getContext('2d'),img=ctx.createImageData(W,H),base=new Uint8ClampedArray(W*H*4);
    for(let i=3;i<base.length;i+=4)base[i]=255;
    FX={ctx,img,base,W,H,Q,screens};initEmbers(W,H);
  }
  function drawFx(now){
    if(!FX)return;const {ctx,img,base,W,H,Q,screens}=FX,d=img.data;d.set(base);
    const add=(x,y,r,g,b)=>{x=Math.round(x);y=Math.round(y);if(x<0||y<0||x>=W||y>=H)return;const i=(y*W+x)*4;d[i]+=r;d[i+1]+=g;d[i+2]+=b};
    const fr=FR,pk=u=>{const c=Math.abs(Math.cos(Math.PI*u));return c*c*c};
    const beam=(x0,y0,x1,y1,w0,w1,col,k)=>{const L=Math.hypot(x1-x0,y1-y0),n=Math.ceil(L),nx=-(y1-y0)/L,ny=(x1-x0)/L;
      for(let i=0;i<=n;i++){const t=i/n,x=x0+(x1-x0)*t,y=y0+(y1-y0)*t,w=w0+(w1-w0)*t,fa=k*(1-t*.65);
        for(let o=-w;o<=w;o++){const f=fa*(1-Math.abs(o)/(w+1));add(x+nx*o,y+ny*o,col[0]*f,col[1]*f,col[2]*f)}}};
    // 스크린 번쩍임
    for(const s of screens){const p=pk(fr+s.ph),k=.08+.3*p;
      for(let y=s.y0;y<=s.y1;y++){const sl=(y&1)?.7:1;for(let x=s.x0;x<=s.x1;x++)add(x,y,255*k*sl,50*k*sl,30*k*sl)}}
    // 무빙 헤드 빔 4개 (시안/마젠타)
    const heads=[[24,[255,50,30]],[30,[190,60,255]],[70,[190,60,255]],[76,[255,50,30]]];
    heads.forEach(([xp,col],j)=>{const x0=xp/100*W,y0=.19*H,side=xp<50?1:-1,ang=side*.28+.5*Math.sin(2*Math.PI*fr/8+j*1.7),L=.8*H;
      beam(x0,y0,x0+Math.sin(ang)*L,y0+Math.cos(ang)*L,.6*Q,4*Q,col,.1+.16*pk(fr+j*.25))});
    // 조명 트러스 램프 9개 (홀짝 번갈아) + 아래로 모이는 따뜻한 빔
    for(let i=0;i<9;i++){const lx=(28+5.5*i)/100*W,ly=.2*H,p=pk(fr+(i&1?.5:0)),tx=lx+(W/2-lx)*.45,ty=.62*H;
      beam(lx,ly+Q,tx,ty,Q,5*Q,[255,110,60],.07*(.5+p));
      for(let dy=-5*Q;dy<=5*Q;dy++)for(let dx=-5*Q;dx<=5*Q;dx++){const r=Math.hypot(dx,dy);
        if(r<=1.6*Q){const k=.55+.45*p;add(lx+dx,ly+dy,255*k,120*k,80*k)}else if(r<=5*Q){const k=.4*p*(1-r/(5*Q));add(lx+dx,ly+dy,255*k,70*k,40*k)}}}
    // 불꽃 기둥(파이로): 4박 마디 첫 박에 폭발, 평소엔 작은 파일럿 불
    const bar=Math.floor(fr/4),loc=fr-bar*4,burst=loc<1?Math.pow(1-loc,1.3):0,fi=Math.floor(now*18);
    for(const xp of [22,78]){const bx=xp/100*W,by=.514*H,hm=H*(.03+.26*burst),wm=Q*(1.8+6*burst);
      for(let k=0;k<hm;k++){const t=k/hm,w=wm*(1-t*.85)*(.65+.35*hash(k,fi)),wob=(hash(k,fi+3)-.5)*Q*3*t,g=Math.pow(1-t,1.4);
        for(let o=-w;o<=w;o++){const f=1-Math.abs(o)/(w+1);add(bx+o+wob,by-k,255*f,120*g*f,25*g*g*f)}}
      if(burst>.02)for(let dy=-8*Q;dy<=4*Q;dy++)for(let dx=-8*Q;dx<=8*Q;dx++){const r=Math.hypot(dx,dy);if(r<8*Q){const k=.28*burst*(1-r/(8*Q));add(bx+dx,by-hm*.4+dy,255*k,60*k,20*k)}}}
    // 마디 첫 박 스트로브
    if(loc<.12){const k=.07*(1-loc/.12),a=Math.round(.18*W),b=Math.round(.82*W),c=Math.round(.12*H),e=Math.round(.6*H);for(let y=c;y<e;y++)for(let x=a;x<b;x++)add(x,y,255*k,70*k,50*k)}
    // 바닥 스모크(드라이아이스)
    for(let y=Math.round(.47*H);y<Math.round(.63*H);y++){const fy=1-Math.abs(y-.55*H)/(.08*H);if(fy<=0)continue;for(let x=0;x<W;x++){const n=Math.sin(x/(9*Q)+now*.5)+Math.sin(y/(3*Q)+x/(23*Q)-now*.35),v=Math.max(0,n+.5)*5*fy;add(x,y,v*1.1,v*.3,v*.25)}}
    ctx.putImageData(img,0,0);
  }
  
  /* ===== 불 파티클 (#em = UI 뒤 / #emf = UI 앞) =====
     바닥 용암 불씨 + 마왕 발밑 지옥불 + 파이로 포트 불길(4박 첫 박에 폭발) + 박마다 마왕 불꽃 + 화면 앞을 스치는 큰 불씨. F 키로 켜기/끄기 */
  let EM=null,EMON=true,emLast=0;
  const EMPAL=Array.from({length:24},(_,i)=>{const u=i/23,c=u<.15?[255,244,180]:u<.4?mix([255,200,70],[255,110,20],(u-.15)/.25):u<.75?mix([255,110,20],[190,24,12],(u-.4)/.35):mix([190,24,12],[60,8,10],(u-.75)/.25);return'rgb('+c.map(Math.round)+')'});
  function initEmbers(W,H){
    const rr=document.getElementById('room').getBoundingClientRect(),st=document.querySelector('.en-stage').getBoundingClientRect();
    const cs=['em','emf'].map(id=>{const c=document.getElementById(id);c.width=W;c.height=H;return c.getContext('2d')});
    EM={W,H,a:cs[0],b:cs[1],p:[],bar:-1,beat:-1,ex:(st.left+st.width/2-rr.left)/rr.width*W,ey:(st.bottom-rr.top-st.height*.12)/rr.height*H,ew:st.width/rr.width*W};
  }
  function spawn(x,y,vx,vy,life,s,f){if(EM.p.length<700)EM.p.push({x,y,vx,vy,life,max:life,s,f,ph:Math.random()*6.28})}
  function drawEmbers(t,now){
    if(!EM)return;const {W,H,a,b,p}=EM,dt=playing?Math.min(.05,(t-emLast)/1000):0;emLast=t;
    a.clearRect(0,0,W,H);b.clearRect(0,0,W,H);if(!EMON)return;
    if(dt>0){const r=Math.random,fr=FR,bar=Math.floor(fr/4),bt=Math.floor(fr);
      for(let i=0;i<Math.round(dt*160);i++)spawn(r()*W,H*(.5+.5*r()),(r()-.5)*10,-(18+r()*40),1.4+r()*2,Q*(.6+r()),false);
      for(let i=0;i<Math.round(dt*90);i++)spawn(EM.ex+(r()-.5)*EM.ew*.8,EM.ey,(r()-.5)*14,-(30+r()*50),.5+r()*.9,Q*(1+r()*1.5),false);
      for(const xp of [22,78])for(let i=0;i<Math.round(dt*60);i++)spawn(xp/100*W+(r()-.5)*Q*3,.514*H,(r()-.5)*12,-(40+r()*60),.5+r()*.7,Q*(1+r()),false);
      if(bar!==EM.bar){EM.bar=bar;for(const xp of [22,78])for(let i=0;i<90;i++)spawn(xp/100*W+(r()-.5)*Q*4,.514*H,(r()-.5)*70,-(70+r()*150),.8+r()*1.4,Q*(1+r()*1.5),false)}
      if(bt!==EM.beat){EM.beat=bt;for(let i=0;i<14;i++)spawn(EM.ex+(r()-.5)*EM.ew,EM.ey,(r()-.5)*60,-(40+r()*90),.7+r()*.9,Q*(1+r()),false)}
      for(let i=0;i<Math.round(dt*14);i++)spawn(r()*W,H+2,(r()-.5)*16,-(30+r()*40),2+r()*2,Q*(1.5+r()),true)}
    for(let i=p.length-1;i>=0;i--){const q=p[i];q.life-=dt;if(q.life<=0){p.splice(i,1);continue}
      q.vx+=Math.sin(now*1.7+q.ph)*14*dt;q.x+=q.vx*dt;q.y+=q.vy*dt;
      const u=1-q.life/q.max,c=q.f?b:a,sz=Math.max(1,Math.round(q.s*(1-u*.55)));
      c.globalAlpha=q.f?.7*(1-u):Math.min(1,(1-u)*1.6);c.fillStyle=EMPAL[Math.min(23,Math.floor(u*24))];c.fillRect(Math.round(q.x),Math.round(q.y),sz,sz)}
    a.globalAlpha=b.globalAlpha=1;
  }
  
  
  return {
    build: drawRoom,
    frame(now, fr, t) {
      FR = fr;
      drawFx(now); drawEmbers(t, now);
    }
  };
}
