/* 자동 이식: tools/stage_sketch_jazzbar.html 의 방 그림 코드 (drawRoom 등)를 그대로 옮기고, 아래만 바꿨다.
   - document = 이 테마의 캔버스·방만 가리키는 작은 대리 객체 (id: room, bg, fx, crowd, em, emf)
   - 박 진행 = 게임 박 시계(FR, 전투 시작부터 센 박 수). 스케치의 now/(60/SAMPLE.bpm) 자리
   theme.build() = 방 크기가 바뀌면 다시 그림, theme.frame(now초, FR, t ms) = 매 프레임 */
export function makeTheme(env) {
  const document = { getElementById: id => env.el[id] || null, querySelector: s => env.room.querySelector(s) };
  let FR = 0;
  const playing = true;
  /* ===== 재즈바 무대 도트 아트 (참고: 붉은 발랑스 + 전구 기둥 + 간판 + 벨벳 커튼 + 체커 바닥 + 의자 실루엣) =====
     방 크기에 맞춰 저해상도 캔버스에 그리고 확대(image-rendering: pixelated). 좌표는 방 기준 % (뒷벽 18~82 / 12~60). */
  const FONT={B:['110','101','110','101','110'],E:['111','100','110','100','111'],A:['010','101','111','101','101'],T:['111','010','010','010','010'],H:['101','101','111','101','101'],N:['101','111','111','111','101'],D:['110','101','101','101','110'],' ':['0','0','0','0','0']};
  const SIGN_TEXT='BEAT HAND';
  const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
  const mul=(c,k)=>[c[0]*k,c[1]*k,c[2]*k];
  const BAY=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];
  const TRIM=[226,104,44];let Q=1;const fold=x=>Math.round((.6+.4*(.5+.5*Math.sin(x/(1.4*Q))))*6)/6;
  function wallBand(yb,x,center){ // 뒷벽(과 옆벽)의 가로 띠: 붉은 발랑스 / 주황 선 / 갈색 띠 / 커튼
    const f=fold(x);
    if(yb<20) return mul(mix([92,10,26],[150,26,44],Math.min(1,Math.max(0,(yb-12)/7))),(.84+.16*f)*(yb>19.3?.8:1));
    if(yb<21) return TRIM;
    if(center) return yb<=60?mul([14,22,54],f*(yb<24?0.6:1)):[22,14,18];
    if(yb<29.2) return mul([54,26,30],.9+.1*f);
    if(yb<29.9) return TRIM;
    return yb<=60?mul([42,14,28],f):[22,14,18];
  }
  function drawRoom(){
    const room=document.getElementById('room'),cv=document.getElementById('bg');
    const RW=room.clientWidth,RH=room.clientHeight; if(!RW||!RH)return;
    const ps=Math.max(2,Math.round(RH/220)),W=Math.ceil(RW/ps),H=Math.ceil(RH/ps);Q=Math.max(1,Math.round(H/117));
    cv.width=W;cv.height=H;
    const ctx=cv.getContext('2d'),img=ctx.createImageData(W,H),d=img.data;
    const put=(x,y,c)=>{x=Math.round(x);y=Math.round(y);if(x<0||y<0||x>=W||y>=H)return;const i=(y*W+x)*4;d[i]=c[0];d[i+1]=c[1];d[i+2]=c[2];d[i+3]=255};
    const add=(x,y,k,t)=>{x=Math.round(x);y=Math.round(y);if(x<0||y<0||x>=W||y>=H)return;const i=(y*W+x)*4;d[i]=Math.min(255,d[i]+k);d[i+1]=Math.min(255,d[i+1]+k*.72);d[i+2]=Math.min(255,d[i+2]+k*.42);d[i+3]=255};
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){
      const px=(x+.5)/W*100,py=(y+.5)/H*100;let c;
      if(py<12&&px>=py*1.5&&px<=100-py*1.5){ // 천장
        c=mix([22,13,20],[84,22,30],Math.pow(py/12,3));
        if(py>11.2)c=[120,34,38];
      }else if(px>=18&&px<=82&&py>=12&&py<60){ // 뒷벽
        if((px>=35&&px<37)||(px>=63&&px<65)){const t=px<50?(px-35)/2:(px-63)/2;c=t<.3?[140,138,164]:t>.75?[58,56,76]:[96,94,116]}
        else if(px>=37&&px<=63){c=py<14.2?wallBand(py,x,0):wallBand(py,x,1)}
        else c=wallBand(py,x,0);
        if(py>58.8){c=(Math.floor(x/(2*Q))&1)?[255,196,96]:[70,34,44]} // 풋라이트
      }else if(py>=60&&px>=18*(100-py)/40&&px<=100-18*(100-py)/40){ // 체커 바닥
        const s=(py-60)/40,u=(px-50)/(32+18*s),row=Math.floor(1.2/(s+.12)),col=Math.floor(u*5+10);
        c=mul(((col+row)&1)?[92,88,112]:[16,14,26],.5+.5*s);
        if(py<61.3)c=[70,34,44];else c=mix(c,[255,170,80],Math.max(0,(66-py)/4.7)*.2); // 무대 앞 턱 + 풋라이트 반사
      }else{ // 옆벽 (뒷벽 띠를 원근으로 이어 붙임)
        const dep=px<50?18-px:px-82,yb=36+(py-36)/(1+dep/32);
        c=mul(wallBand(yb,x,0),1-Math.min(1,dep/18)*.5);
      }
      // 가운데 스포트라이트: 4x4 디더링으로 단계 밝힘
      const dx=(px-50)/40,dy=(py-46)/46,L=1-Math.sqrt(dx*dx+dy*dy);
      if(L>0){const v=L*3,b=Math.floor(v),st=b+((v-b)*16>BAY[(((y/Q)|0)&3)*4+(((x/Q)|0)&3)]?1:0);c=mul(c,1+st*.2)}
      put(x,y,c);
    }
    // 천장 형광등 9개 (뒤로 모이는 원근)
    for(let i=0;i<9;i++){const t=(i+.5)/9,n=Math.max(8,Math.round(H*.075));
      for(let k=0;k<=n;k++){const s=k/n,yy=3+7.5*s,x=(1.5*yy+(100-3*yy)*t)/100*W,y=yy/100*H,w=Math.max(1,Math.round((2.2-1.2*s)*Q));
        for(let g=-2*Q;g<=w+Q;g++)for(let h=-Q;h<=Q;h++)add(x+g-w/2+.5,y+h,(g<0||g>=w)?26:0);
        for(let g=0;g<w;g++)put(x+g-w/2+.5,y,[255,244,208]);}}
    // 전구 기둥: 양쪽 기둥에 전구 8개
    for(let i=0;i<8;i++)for(const bxp of [36,64]){const bx=bxp/100*W,by=(25+i*4.4)/100*H;
      for(let dy=-3*Q;dy<=3*Q;dy++)for(let dx=-3*Q;dx<=3*Q;dx++){const r=Math.hypot(dx,dy);
        if(r<=1.3*Q)put(bx+dx,by+dy,(r<.6*Q)?[255,252,235]:[255,226,150]);else if(r<=1.8*Q)put(bx+dx,by+dy,[120,118,140]);else if(r<=3*Q)add(bx+dx,by+dy,90*(1-(r-1.8*Q)/(1.2*Q)));}}
    // 간판 (게임 이름)
    const B=Q,sx0=Math.round(.38*W),sx1=Math.round(.62*W),sy0=Math.round(.142*H),sy1=sy0+Math.max(7*Q,Math.round(.062*H));
    for(let y=sy0;y<=sy1;y++)for(let x=sx0;x<=sx1;x++){
      const edge=x<sx0+B||x>sx1-B||y<sy0+B||y>sy1-B;
      put(x,y,edge?((((x+y)/(2*Q))|0)&1?[255,214,120]:[26,16,26]):(((((y-sy0)/Q)|0)&1)?[255,250,236]:[238,226,214]));}
    const inW=sx1-sx0+1-2*B,inH=sy1-sy0+1-2*B;
    const tw0=t=>[...t].reduce((a,ch)=>a+FONT[ch][0].length+1,-1);
    let txt=SIGN_TEXT;if(tw0(txt)>inW)txt='BEAT';
    const sc=Math.max(1,Math.min(Math.floor(inW/(tw0(txt)+2)),Math.floor(inH/5))),tw=tw0(txt)*sc;
    const draw=(ox,oy,col)=>{let gx=sx0+B+Math.floor((inW-tw)/2)+ox;const gy=sy0+B+Math.floor((inH-5*sc)/2)+oy;
      for(const ch of txt){const gl=FONT[ch];
        for(let r=0;r<5;r++)for(let q=0;q<gl[r].length;q++)if(gl[r][q]=='1')for(let a=0;a<sc;a++)for(let b=0;b<sc;b++)put(gx+q*sc+a,gy+r*sc+b,col);
        gx+=(gl[0].length+1)*sc;}};
    draw(Math.max(1,sc>>1),Math.max(1,sc>>1),[226,170,176]);draw(0,0,[140,24,64]);
    // 객석 의자 실루엣 (맨 아래)
    const rr=Math.max(4,Math.round(H*.055)),cy=H-1,gap=Math.round(rr*3.1);
    for(let cx=Math.round(gap/2);cx<W+gap;cx+=gap)for(let dy=-rr;dy<=0;dy++)for(let dx=-rr;dx<=rr;dx++){
      const r=Math.hypot(dx,dy);if(r<=rr&&r>rr-2.2*Q)put(cx+dx,cy+dy,(dx+dy<-rr*.6)?[62,54,90]:[8,7,14]);
      else if(r<=rr-3*Q&&r>rr-3.8*Q)put(cx+dx,cy+dy,[26,22,42]);}
    ctx.putImageData(img,0,0);
  }
  
  
  return {
    build: drawRoom,
    frame(now, fr, t) {
      FR = fr;
      
    }
  };
}
