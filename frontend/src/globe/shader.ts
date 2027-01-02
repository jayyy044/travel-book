export const VERTEX = `#version 300 es
void main(){vec2 p=vec2(gl_VertexID==1?3:-1,gl_VertexID==2?3:-1);gl_Position=vec4(p,0,1);}`;

// A pale sea with darker dots, and white land shaded with the same dots; visited countries are pale pink, the chosen one is wisteria, with a ring of degree ticks around the edge.
// map, near: red = land, green = coast and borders, blue = visited. chosen: the selected country.
// In `near`, blue is half for visited and full for selected, so one sheet does both jobs.
export const FRAGMENT = `#version 300 es
precision highp float;
uniform float half_, zoom, lens, dpr, ink, lit_, nearOn;
uniform mat3 turn;
uniform vec3 nearAt;
uniform sampler2D map, chosen, near;
out vec4 o;
const vec3 L=normalize(vec3(-.5,.62,.62));
const vec3 SEA=vec3(.415,.690,.750), WAVE=vec3(.220,.515,.610), PAPER=vec3(.961,.969,.957), BEEN=vec3(.933,.635,.686), BEEN_DOT=vec3(.855,.490,.560), CHOSEN=vec3(.788,.627,.863), NAVY=vec3(.082,.141,.431);
float dots(float k){
  vec2 q=mat2(.966,.259,-.259,.966)*gl_FragCoord.xy/(4.6*ink*dpr);
  float d=length(fract(q)-.5),r=sqrt(k/3.14159)*1.08;
  return 1.-smoothstep(r-.12,r+.12,d);
}
float grid(float x,float w){return 1.-smoothstep(w*.5,w*1.5,abs(fract(x+.5)-.5));}
float mesh(float deg,float lon,float s){ // lines every s degrees
  float w=max(fwidth(deg),.0001)/s,l=lon/s,n=360./s,lw=max(min(fwidth(l),fwidth(fract(l/n+.5)*n)),.0001);
  return max(grid(deg/s,w),grid(l,lw));
}
float ticks(vec2 q,float r){ // every 5 degrees, longer every 30; in CSS pixels
  float a=atan(q.y,q.x)*11.4591559,k=floor(a+.5);
  bool big=mod(k,6.)==0.;
  float across=abs(a-k)/11.4591559*r,out_=r-lens,e=.5/dpr;
  return (1.-smoothstep(-e,e,across-(big?1.25:.6)))*smoothstep(-e,e,out_-5.)*(1.-smoothstep(-e,e,out_-(big?15.:9.)));
}
void main(){
  vec2 q=(gl_FragCoord.xy-half_)/dpr;            // CSS pixels from the middle, y up
  float r=length(q),e=.75/dpr;
  float inside=1.-smoothstep(-e,e,r-lens+e);
  if(inside<=0.){o=vec4(PAPER,1.)*ticks(q,r);return;}
  vec2 p=q/lens;float d=min(length(p),1.),z=sqrt(1.-d*d);
  vec3 v=vec3(p,z);
  float a=asin(d)/zoom;                           // zoomed in, a smaller cap of the earth covers the whole ball
  vec3 g=vec3(p*(d>.0001?sin(a)/d:1./zoom),cos(a))*turn; // the same point with the globe standing still
  float lat=asin(clamp(g.z,-1.,1.)),lon=atan(g.y,g.x);
  vec2 uv=vec2(lon/6.2831853+.5,.5-lat/3.14159265);
  float size=float(textureSize(map,0).x),lod=log2(max(size/(6.2831853*lens*zoom*dpr)/max(z,.12),1.));
  float lodA=max(lod-log2(size/float(textureSize(chosen,0).x)),0.);
  vec3 m=textureLod(map,uv,lod).rgb;
  float now=textureLod(chosen,uv,lodA).r*lit_;
  float been_=textureLod(map,uv+vec2(.0007,.0009),lod).b; // the pink plate sits a hair off
  if(nearOn>0.){
    vec2 nq=vec2(fract(uv.x-nearAt.x)*360.,(uv.y-nearAt.y)*180.)/nearAt.z;
    if(all(greaterThan(nq,vec2(.01)))&&all(lessThan(nq,vec2(.99)))){
      vec3 n=textureLod(near,nq,log2(1./max(z,.2))).rgb;
      float been=min(n.b*2.,1.);
      now=mix(now,smoothstep(.6,.9,n.b)*lit_,nearOn);
      been_=mix(been_,been,nearOn);
      m=mix(m,vec3(n.rg,been),nearOn);
    }
  }
  float shade=1.-max(dot(v,L),0.);
  float tone=mix(mix(.50,.97,smoothstep(.05,.95,shade)),max(0.,shade-.42)*.95,m.r)*(1.-.6*m.b);
  float k=dots(tone);
  vec3 s=mix(mix(mix(SEA,PAPER,m.r),WAVE,k),mix(BEEN,BEEN_DOT,k),been_);
  s=mix(s,CHOSEN,now);
  float deg=lat*57.29578,el=lon*57.29578;
  float fine=mesh(deg,el,5.)*smoothstep(1.8,3.2,zoom); // a closer mesh up close
  float lines=max(mesh(deg,el,15.),fine)*step(abs(deg),75.);
  s=mix(s,PAPER,lines*(1.-m.r)*.6);
  s=mix(s,NAVY,min(m.g*1.5,1.));
  s=mix(s,NAVY,smoothstep(lens-3.,lens-2.,r));
  o=vec4(s,1.)*inside;
}`;
