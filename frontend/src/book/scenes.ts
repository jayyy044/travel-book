// Drawn stand-ins for photos, until real ones exist. Sample art only: delete with the sample trips.
export type Kind = 'peaks' | 'torii' | 'bowl' | 'tarts' | 'mole' | 'lanterns' | 'houses' | 'tram' | 'sea' | 'window' | 'tent' | 'cactus' | 'penguin' | 'table' | 'aurora';
export type Light = 'dawn' | 'day' | 'dusk' | 'night';

const LIGHT: Record<Light, [string, string, string, string, string, string]> = { // sky top, sky bottom, sun, far, mid, near, skin-dark silhouette
 dawn:['#f7a8b8','#ffe0b0','#fff6d8','#c98bb0','#8d5f94','#4f3a6b'],
 day:['#4fb3e8','#c9ecf7','#fffbe0','#8fbcd0','#4b8f8c','#245e57'],
 dusk:['#5b3f97','#ff9a5c','#ffe08a','#a3568c','#6b3a78','#35214f'],
 night:['#0e1440','#2b3f86','#f4f1d0','#27346f','#1a2350','#0d1230']};
function rnd(s: number) {return()=>((s=Math.imul(s^s>>>15,2246822519)+0x9e3779b9|0)>>>0)/4294967296}
export function scene(kind: Kind, light: Light, people: number, seed: number): string {
 const [t,b,sun,far,mid,near]=LIGHT[light],r=rnd(seed*7919+11),W=400,H=320,R=(a: number,z: number)=>a+r()*(z-a);
 const night=light==='night';
 const rect=(x: number,y: number,w: number,h: number,f: string,e='')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}" ${e}/>`;
 const circ=(x: number,y: number,q: number,f: string,e='')=>`<circle cx="${x}" cy="${y}" r="${q}" fill="${f}" ${e}/>`;
 const path=(d: string,f: string,e='')=>`<path d="${d}" fill="${f}" ${e}/>`;
 const ridge=(y: number,a: number,n: number,f: string)=>{let d=`M0 ${H}V${y}`;for(let i=0;i<n;i++){const x=W/n;d+=`L${x*(i+.5)+R(-14,14)} ${y-R(.5,1)*a}L${x*(i+1)} ${y-R(0,.25)*a}`}return path(d+`V${H}Z`,f)};
 const stars=()=>Array.from({length:46},()=>circ(R(0,W),R(0,190),R(.6,1.8),'#fff')).join('');
 const sx=R(90,310);
 let o=rect(0,0,W,H,'url(#s)')+(night?stars():'')+(/bowl|tarts|mole/.test(kind)||kind==='lanterns'?'':circ(sx,night?60:R(80,130),night?16:26,sun));
 const draw: Record<Kind, () => string> = {
  peaks(){let p='';const c=R(150,250);
   p+=ridge(210,70,5,far);
   p+=path(`M${c-130} 250L${c-52} 120L${c-36} 138L${c} 46L${c+30} 122L${c+48} 104L${c+150} 250Z`,mid)+path(`M${c} 46L${c+30} 122L${c+48} 104L${c+150} 250H${c+40}L${c+8} 150Z`,near,'opacity=".55"')+path(`M${c} 46L${c-22} 102L${c-8} 94L${c+2} 112L${c+12} 92L${c+22} 102Z`,'#fff');
   return p+rect(0,236,W,84,b)+rect(0,236,W,84,mid,'opacity=".45"')+path(`M${c-60} 236L${c} 300L${c+80} 236Z`,near,'opacity=".25"')+path('M0 262Q90 246 170 276T400 284V320H0Z',near)},
  torii(){let p=ridge(200,60,4,far)+path('M0 210Q120 150 200 190T400 180V320H0Z',mid)+path('M150 320L192 190H208L250 320Z',b)+path('M0 320V230Q90 220 150 320ZM400 320V230Q310 220 250 320Z',near);
   for(const k of[.32,.5,.74,1.1]){const w=150*k,y=300-(1.1-k)*120,h=190*k,x=200;p+=`<g fill="#e23b2e">${rect(x-w*.62,y-h,11*k,h+4,'#e23b2e')}${rect(x+w*.62-11*k,y-h,11*k,h+4,'#b92620')}${rect(x-w*.72,y-h*.84,w*1.44,8*k,'#c92d24')}</g>`+path(`M${x-w*.86} ${y-h*1.08}Q${x} ${y-h*.98} ${x+w*.86} ${y-h*1.08}L${x+w*.8} ${y-h*.97}Q${x} ${y-h*.9} ${x-w*.8} ${y-h*.97}Z`,'#2a1a2e')}
   return p},
  bowl(){const wood=night?['#4a2b2a','#3a2023']:light==='dusk'?['#b5653c','#9d5330']:['#e8b67c','#d9a266'];let p='';for(let i=0;i<5;i++)p+=rect(0,i*64,W,64,wood[i%2]);
   const cx=R(175,225),cy=R(150,175),c=['#1f55c9','#c8342b','#1f7a5c'][seed%3];
   p+=circ(cx+8,cy+12,112,'#000','opacity=".2"')+circ(cx,cy,112,c)+circ(cx,cy,102,'#fff')+circ(cx,cy,90,seed%2?'#d98a35':'#8a3b1c');
   for(let i=0;i<9;i++)p+=`<path d="M${cx-70+i*9} ${cy+20+i*3}q22 ${-34-i*2} 44 0t44 0" fill="none" stroke="#ffe2a0" stroke-width="5" stroke-linecap="round"/>`;
   p+=circ(cx-30,cy-36,24,'#fff')+circ(cx-30,cy-36,12,'#ffb01f')+circ(cx+34,cy-40,22,'#f6a5a5')+circ(cx+34,cy-40,13,'#e86f78');
   for(let i=0;i<14;i++)p+=rect(cx+R(-10,60),cy+R(-10,50),8,4,'#3f9a4a',`transform="rotate(${R(0,180)|0} ${cx+20} ${cy+20})"`);
   return p+`<path d="M${cx+60} 320L${cx+150} 20M${cx+82} 320L${cx+164} 24" stroke="#5a2418" stroke-width="7" stroke-linecap="round"/>`+circ(38,40,46,'#fff')+circ(38,40,37,night?'#6b8f3a':'#9cc069')},
  tarts(){let p=rect(0,0,W,H,'#2f6fb5');for(let i=0;i<20;i++){const x=i%5*80,y=(i/5|0)*80;p+=rect(x+2,y+2,76,76,'#f4f7fb')+path(`M${x+40} ${y+12}L${x+68} ${y+40}L${x+40} ${y+68}L${x+12} ${y+40}Z`,'#2f6fb5')+circ(x+40,y+40,10,'#ffd35c')}
   p+=circ(206,172,128,'#000','opacity=".2"')+circ(200,162,128,'#fff')+circ(200,162,108,'#e6edf5');
   [[200,100],[258,142],[236,212],[164,212],[142,142]].forEach(([x,y])=>{p+=circ(x,y,36,'#c9812f')+circ(x,y,31,'#e9ab4e')+circ(x,y,25,'#ffd23f');for(let i=0;i<5;i++)p+=`<ellipse cx="${x+R(-14,14)}" cy="${y+R(-14,14)}" rx="${R(3,7)}" ry="${R(2,5)}" fill="#7a3d14"/>`});return p},
  mole(){const c=light==='day'?'#3b1a12':'#a8321c';let p=rect(0,0,W,H,'#e0457b');for(let i=0;i<9;i++)p+=rect(0,i*36,W,12,['#ffc22e','#1f9e8a','#fff1d2'][i%3]);
   p+=circ(208,174,128,'#000','opacity=".2"')+circ(200,162,128,'#2b6f8f')+circ(200,162,112,'#f8ead0')+path('M104 170Q108 84 196 82T298 158Q290 250 200 246T104 170Z',c);
   for(const[x,y,a]of[[170,140,-20],[226,186,24]])p+=`<g transform="rotate(${a} ${x} ${y})"><ellipse cx="${x}" cy="${y}" rx="52" ry="30" fill="#f3c877"/><ellipse cx="${x}" cy="${y+5}" rx="44" ry="20" fill="${c}"/></g>`;
   for(let i=0;i<46;i++)p+=`<ellipse cx="${R(130,270)}" cy="${R(108,222)}" rx="3.4" ry="2" fill="#fff1d2"/>`;
   return p+circ(290,92,24,'#4f9a3a')+circ(290,92,18,'#c6e38a')},
  lanterns(){const wall=night?'#241a3d':'#5a3060',w2=night?'#332450':'#74407a';let p=rect(0,0,W,H,'url(#s)')+path('M0 0H150L178 190L120 320H0Z',wall)+path('M400 0H250L222 190L280 320H400Z',w2)+path('M120 320L178 190H222L280 320Z',near);
   for(let i=0;i<4;i++){const k=1-i*.22;p+=rect(20+i*36,150+i*8,26*k,60*k,'#ffcf6b')+rect(354-i*36,150+i*8,26*k,60*k,'#ffb64d')}
   [[60,70,24],[112,100,18],[148,124,12],[340,70,24],[288,100,18],[252,124,12]].forEach(([x,y,q])=>p+=circ(x,y,q*2,'#ff7a3c','opacity=".22"')+`<ellipse cx="${x}" cy="${y}" rx="${q*.8}" ry="${q}" fill="#f4432f"/><ellipse cx="${x}" cy="${y}" rx="${q*.35}" ry="${q}" fill="#ff8a4a"/>`+rect(x-q*.4,y-q*1.1,q*.8,q*.2,'#1b1230')+rect(x-q*.4,y+q*.9,q*.8,q*.2,'#1b1230'));
   return p},
  houses(){const cs=night?['#39407f','#4a3a78','#2f4f80','#5a3f70']:['#ff8b6a','#ffd35c','#f6f0e2','#63c1b4','#ef6f8e','#6ea4e0'];let p=ridge(190,30,6,far);
   for(let row=0;row<3;row++)for(let x=-20-row*16;x<W;){const w=R(58,86),h=R(70,110),y=170+row*58-R(0,16),f=cs[r()*cs.length|0];
    p+=rect(x,y,w,h+90,f)+rect(x+w*.7,y,w*.3,h+90,'#000','opacity=".1"')+path(`M${x-5} ${y+2}L${x+w/2} ${y-22}L${x+w+5} ${y+2}Z`,night?'#7a3b4c':'#cf4f33');
    for(let i=0;i<2;i++)p+=rect(x+12+i*(w*.42),y+16,w*.2,22,night||r()>.8?'#ffd774':'#2c4a66','rx="2"');x+=w}
   return p},
  tram(){let p='';const cs=['#f4e6c8','#f3a8a0','#9fd0c8','#f6cf7a'];for(let i=0;i<4;i++){p+=rect(i*100,40+(i%2)*18,100,230,cs[i]);for(let j=0;j<6;j++)p+=rect(i*100+16+(j%2)*42,66+(j>>1)*58,26,38,light==='dusk'?'#ffd774':'#35597a','rx="3"')}
   return p+rect(0,252,W,68,'#6b6470')+path('M60 320L150 252H164L90 320ZM310 320L250 252H236L280 320Z','#3d3945')+
   rect(104,98,192,166,'#ffc61a','rx="16"')+rect(104,182,192,20,'#fff')+rect(96,90,208,18,'#fff','rx="9"')+rect(120,118,46,56,'#23364d','rx="5"')+rect(177,118,46,56,'#2f4a68','rx="5"')+rect(234,118,46,56,'#23364d','rx="5"')+circ(200,222,14,'#fff8d0')+circ(200,222,8,'#ffe27a')+rect(112,258,176,16,'#2b2733','rx="4"')+rect(164,74,72,20,'#1c1a3d','rx="4"')+`<path d="M200 74L220 0" stroke="#1c1a3d" stroke-width="4"/>`+`<text x="200" y="89" font-family="sans-serif" font-weight="700" font-size="15" fill="#fff" text-anchor="middle">28</text>`},
  sea(){let p=ridge(176,34,4,far)+rect(0,172,W,148,light==='day'?'#1d8fc0':mid);for(let i=0;i<8;i++)p+=rect(sx-R(10,46),180+i*10,R(30,90),3,sun,'rx="1.5" opacity=".75"');
   const x=R(70,330);p+=path(`M${x} 120V186H${x-38}Z`,'#fff')+path(`M${x+5} 134V186H${x+28}Z`,'#ffe2cf')+path(`M${x-44} 190H${x+38}L${x+24} 206H${x-32}Z`,'#e5483c');
   return p+path('M0 272Q120 236 230 268T400 256V320H0Z','#fff','opacity=".75"')+path('M0 282Q120 246 230 278T400 266V320H0Z',light==='day'?'#f7d9a0':'#d08a66')},
  window(){const f=light==='day'?'#e9ecf2':'#8a7a96';return ridge(200,80,4,far)+ridge(236,40,6,mid)+path('M0 250Q200 226 400 256V320H0Z',near)+`<path fill-rule="evenodd" fill="${f}" d="M0 0H400V320H0ZM92 34Q54 34 54 72V226Q54 264 92 264H308Q346 264 346 226V72Q346 34 308 34Z"/>`+`<rect x="54" y="34" width="292" height="230" rx="38" fill="none" stroke="#000" stroke-opacity=".22" stroke-width="7"/>`+rect(0,286,W,34,'#3c4468')+rect(250,244,44,46,'#fff','rx="5"')+rect(250,258,44,12,'#ee4338')},
  tent(){return ridge(200,120,4,far)+ridge(232,50,6,mid)+path('M0 244Q200 222 400 250V320H0Z',near)+(night?circ(200,250,92,'#ffb347','opacity=".16"'):'')+path('M200 158L104 286H296Z','#ff7a2f')+path('M200 158L296 286H238Z','#cf5316')+path('M200 158L172 286H226Z',night?'#ffe08a':'#47202a')+`<path d="M104 286L70 300M296 286L330 300" stroke="#fff" stroke-width="2"/>`},
  cactus(){let p=ridge(214,60,5,far)+path('M0 226Q180 196 400 232V320H0Z','#d9824a')+path('M0 268Q200 240 400 276V320H0Z','#b3582f');const g=light==='day'?['#2f8f57','#1f6b41']:['#2a5f54','#1c423f'];
   [[R(90,150),1.15],[R(240,300),.75],[350,.5]].forEach(([x,k])=>{p+=`<g fill="none" stroke-linecap="round" stroke-width="${30*k}" stroke="${g[0]}"><path d="M${x} 282V${282-170*k}M${x} ${282-60*k}H${x-44*k}V${282-112*k}M${x} ${282-44*k}H${x+44*k}V${282-92*k}"/></g><path d="M${x+7*k} 282V${282-168*k}" stroke="${g[1]}" stroke-width="${7*k}" stroke-linecap="round"/>`+circ(x,282-184*k,8*k,'#ff5f8a')});return p},
  penguin(){let p=rect(0,150,W,90,'#1d8fc0')+path('M0 150Q60 110 120 150ZM280 150Q330 96 400 150Z','#8d8078')+path('M0 226Q140 196 260 222T400 214V320H0Z','#f6e0b4');
   const one=(x: number,y: number,k: number,d: number)=>`<g transform="translate(${x} ${y}) scale(${k*d} ${k})"><ellipse cx="4" cy="62" rx="36" ry="7" opacity=".2"/><ellipse rx="28" ry="46" cy="12" fill="#1c1a2e"/><ellipse rx="19" ry="38" cx="5" cy="17" fill="#fff"/><circle cy="-38" r="21" fill="#1c1a2e"/><circle cx="8" cy="-35" r="12" fill="#fff"/><circle cx="8" cy="-40" r="3.4"/><path d="M17-37L36-31 17-27Z" fill="#332b33"/><path d="M-24-8Q-46 18-32 40L-20 24Z" fill="#1c1a2e"/><path d="M-12 56h20l4 7h-26ZM6 56h16l5 7h-22Z" fill="#ef9a7a"/></g>`;
   return p+one(330,190,.6,-1)+one(262,206,.7,1)+one(140,206,1.35,seed%2?-1:1)},
  table(){return path('M20 220L92 112Q96 104 110 106L300 100Q316 100 320 110L392 220Z',mid)+path('M140 220L150 106L176 105L190 220ZM240 220L236 103L262 102L296 220Z',near,'opacity=".35"')+path('M80 112Q120 88 180 98T330 104Q280 124 210 112T80 112Z','#fff','opacity=".92"')+rect(0,214,W,106,light==='day'?'#1d8fc0':near)+Array.from({length:16},()=>rect(R(0,380),R(200,212),R(10,22),12,['#fff','#ffd9b0','#f3a8a0'][r()*3|0])).join('')+rect(40,250,90,3,'#fff','opacity=".5"')+rect(230,276,120,3,'#fff','opacity=".5"')},
  aurora(){let p='';['#3df0a6','#6affc9','#a06bff'].forEach((c,i)=>{const y=70+i*26;p+=`<path d="M-20 ${y+60}C80 ${y-50} 150 ${y+70} 240 ${y}S380 ${y-60} 430 ${y+20}V${y-60}C340 ${y-120} 300 ${y-20} 220 ${y-60}S60 ${y-90}-20 ${y-10}Z" fill="${c}" opacity="${.42-i*.08}"/>`});
   return p+ridge(226,90,4,'#1b2a5c')+rect(0,222,W,98,'#15275a')+rect(40,232,300,4,'#3df0a6','opacity=".35"')+rect(110,246,220,3,'#3df0a6','opacity=".28"')+path('M0 286Q160 256 400 280V320H0Z','#e8eefc')+rect(70,232,70,46,'#c8342b')+path('M62 234L105 204L148 234Z','#f4f6ff')+rect(84,246,16,16,'#ffd774')+rect(112,246,16,16,'#ffd774')}
 };
 o+=draw[kind]();
 const coats=['#ee4338','#ffc22e','#1f9e8a','#f48fb1'];
 for(let i=0;i<people;i++){const x=200+(i-(people-1)/2)*58+R(-5,5),y=262+R(-8,10),hair=['#2a1a1a','#5b3320','#1b1730','#8a4b22'][(i+seed)%4];
  o+=path(`M${x-33} 330V${y+30}Q${x-31} ${y+2} ${x} ${y}Q${x+31} ${y+2} ${x+33} ${y+30}V330Z`,coats[(i+seed)%4])+rect(x-7,y-10,14,16,'#b9764e')+circ(x,y-24,19,hair)+((i+seed)%2?path(`M${x-19} ${y-26}V${y+12}Q${x} ${y+20} ${x+19} ${y+12}V${y-26}Z`,hair):'')}
 return 'data:image/svg+xml,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="1200" height="960" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="s" x2="0" y2="1"><stop stop-color="${t}"/><stop offset=".75" stop-color="${b}"/></linearGradient></defs>${o}</svg>`);
}
