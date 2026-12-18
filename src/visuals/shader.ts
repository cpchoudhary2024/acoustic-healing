export const vertexShader = `attribute vec2 position; varying vec2 uv; void main(){uv=position*.5+.5;gl_Position=vec4(position,0.,1.);}`;
/** Fixed camera, layered depth, procedural vegetation and moving water. No amplitude pulses. */
export const fragmentShader = `
precision mediump float;
varying vec2 uv;
uniform vec2 resolution;
uniform float time, scene, rain, wave, phase, wind, impact, intensity, variant;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float fbm(vec2 p){float v=0.;float a=.5;for(int i=0;i<4;i++){v+=a*noise(p);p=p*2.07+13.2;a*=.5;}return v;}
vec3 meadow(vec2 p,float t,float aspect){
 float breeze=.55+.45*wind;
 vec2 moonC=vec2(.74,.78);vec2 mp=(p-moonC)*vec2(aspect,1.);float md=length(mp);
 vec3 col=mix(vec3(.05,.07,.13),vec3(.012,.02,.05),smoothstep(.35,1.,p.y));
 col+=vec3(.16,.18,.24)*exp(-md*5.)+vec3(.08,.09,.12)*exp(-md*1.6);
 vec2 sg=p*vec2(aspect,1.)*180.;vec2 sc=floor(sg);float sh=hash(sc);
 float tw=.55+.45*sin(t*(.6+sh*1.4)+sh*40.);
 float star=step(.9965,sh)*(1.-smoothstep(.05,.32,length(fract(sg)-.5)))*tw;
 col+=vec3(.75,.8,.9)*star*smoothstep(.42,.7,p.y)*(1.-exp(-md*9.));
 float cloud=fbm(vec2(p.x*2.2+t*.006,p.y*5.))*smoothstep(.5,.75,p.y)*(1.-smoothstep(.85,1.,p.y));
 col=mix(col,vec3(.13,.14,.2)+vec3(.12,.12,.14)*exp(-md*3.),smoothstep(.5,.78,cloud)*.55);
 float R=.055;float aa=2./resolution.y;
 col+=vec3(.5,.56,.68)*.22*exp(-max(md-R,0.)*22.)+vec3(.3,.34,.45)*.12*exp(-max(md-R,0.)*6.);
 float disc=1.-smoothstep(R-aa,R+aa,md);
 vec2 q=mp/R;float rr=clamp(dot(q,q),0.,1.);float z=sqrt(1.-rr);
 vec2 sq=q*(1.+.35*(1.-z));
 float seas=smoothstep(.42,.68,fbm(sq*1.3+vec2(4.1,2.3)))*.55+smoothstep(.5,.8,fbm(sq*2.6+9.))*.25;
 float fine=fbm(sq*9.+3.)*.14+fbm(sq*22.)*.06;
 float rays=pow(max(0.,1.-length(sq-vec2(-.25,-.45))*3.),3.)*.25;
 vec3 base=vec3(.97,.95,.9);
 vec3 moon=base*(1.-seas*.5-fine+rays)*(.62+.38*pow(z,.45));
 moon=mix(moon,vec3(.78,.8,.86),.12);
 col=mix(col,moon,disc);
 float far=.44+.035*fbm(vec2(p.x*3.,7.))+.02*sin(p.x*5.+1.);
 float near=.385+.05*fbm(vec2(p.x*2.2,2.))+.025*sin(p.x*3.3);
 if(p.y<far) col=mix(vec3(.035,.05,.085),vec3(.06,.075,.11),fbm(p*30.)*.6);
 for(int k=0;k<6;k++){
  float fk=float(k);float lx=.08+fk*.165+hash(vec2(fk,3.))*.06;
  float ly=.44+.035*fbm(vec2(lx*3.,7.))+.02*sin(lx*5.+1.)-.006;
  float g=exp(-length((p-vec2(lx,ly))*vec2(aspect,1.))*420.)*(.85+.15*sin(t*1.3+fk*2.));
  col+=vec3(1.,.72,.38)*g*step(.35,hash(vec2(fk,9.)));
 }
 if(p.y<near){
  float lit=.55+.45*exp(-abs(p.x-moonC.x)*1.5);
  col=mix(vec3(.02,.035,.035),vec3(.06,.09,.075),fbm(p*vec2(20.,40.)))*lit;
  float cx=.5+.07*sin(p.y*9.+.6)+(.385-p.y)*.25;float rw=.006+(.385-p.y)*.42;
  float road=1.-smoothstep(rw*.85,rw,abs(p.x-cx));
  float ruts=.75+.25*smoothstep(.2,.8,fbm(vec2((p.x-cx)/rw*4.,p.y*90.)));
  vec3 dirt=mix(vec3(.07,.065,.06),vec3(.17,.16,.15),fbm(p*vec2(90.,160.)))*ruts*lit;
  col=mix(col,dirt,road*smoothstep(0.,.02,near-p.y));
  for(int i=0;i<4;i++){
   float d=float(i);float base=.33-d*.1;float hs=.07+d*.075;float n=170.-d*38.;
   float x=p.x*n;float cell=floor(x);float r=hash(vec2(cell,d+7.));
   float b2=base+(hash(vec2(cell,d+3.))-.5)*.07;
   float ty=(p.y-b2)/(hs*(.55+.7*r));
   if(ty>0. && ty<1.){
    float gust=.5+.5*sin(p.x*2.6-t*.55+d*.7);
    float bend=(sin(t*1.05+cell*.41+d)*.18+gust*.75)*breeze*ty*ty*(1.6+d*.5);
    float fx=fract(x)-.5-(r-.5)*.5;float w=.2*(1.-ty);
    float blade=1.-smoothstep(w,w+.08,abs(fx-bend));
    float rcx=.5+.07*sin(base*9.+.6)+(.385-base)*.25;float rrw=.006+(.385-base)*.42;
    blade*=smoothstep(rrw*.55,rrw*1.05,abs(p.x-rcx))*.75+.25*step(2.5,d);
    vec3 gc=mix(vec3(.012,.025,.022),vec3(.09,.13,.1)*lit,ty)+vec3(.2,.22,.24)*smoothstep(.75,1.,ty)*lit*.35;
    col=mix(col,gc,blade*smoothstep(0.,.18,ty));
   }
  }
 }
 for(int k=0;k<7;k++){
  float fk=float(k);vec2 fp=vec2(fract(hash(vec2(fk,1.))+t*.004*(1.+fk*.3)+.05*sin(t*.2+fk)),.1+.22*hash(vec2(fk,2.))+.03*sin(t*.35+fk*1.7));
  float glow=exp(-length((p-fp)*vec2(aspect,1.))*260.)*(.5+.5*sin(t*1.6+fk*2.3));
  col+=vec3(.85,.95,.45)*glow*.9;
 }
 return col;
}
float ridge(float x,float seed,float base,float amp){
 float v=0.;float w=.55;float f=1.;
 for(int i=0;i<5;i++){float n=1.-abs(noise(vec2(x*f+seed,seed*3.))*2.-1.);v+=w*n*n;f*=2.1;w*=.45;}
 return base+amp*v;}
vec3 auroraSky(vec2 p,float t,float aspect,float hz){
 float h=clamp((p.y-hz)/(1.-hz),0.,1.);
 vec3 col=mix(vec3(.05,.16,.2),vec3(.01,.015,.05),pow(h,.6));
 col+=vec3(.12,.06,.16)*exp(-h*7.)*.6;
 float band=exp(-pow((p.y-hz-.35-(p.x-.5)*.5)*6.,2.));
 col+=vec3(.06,.07,.1)*band*fbm(p*vec2(aspect*6.,9.));
 vec2 sg=p*vec2(aspect,1.)*210.;vec2 sc=floor(sg);float sh=hash(sc);
 float tw=.6+.4*sin(t*(.5+sh*1.7)+sh*50.);
 col+=vec3(.8,.85,1.)*step(.9955-band*.004,sh)*(1.-smoothstep(.04,.3,length(fract(sg)-.5)))*tw*smoothstep(0.,.15,h);
 float y=h;
 for(int i=0;i<3;i++){
  float fi=float(i);float sp=t*(.018+fi*.006);
  float x=p.x*(2.4+fi*.7)+fi*3.1;
  float curve=.32+fi*.13+.11*sin(x*.9+sp*6.+fi)+.07*fbm(vec2(x*.7,sp*3.));
  float d=y-curve;
  float rays=.55+.45*fbm(vec2(x*7.+sp*14.,fi*5.))+.25*sin(x*24.+t*.3+fi+fbm(vec2(x*4.,t*.04))*3.);
  float curtain=exp(-max(d,0.)*(5.-fi))*smoothstep(-.05-.04*fbm(vec2(x*3.,t*.05)),.0,d)*rays;
  vec3 c=mix(vec3(.12,.95,.55),vec3(.55,.3,.95),smoothstep(.0,.22,d)+fi*.25);
  col+=c*curtain*(.33-fi*.07)*(.85+.15*sin(t*.11+fi*2.));
 }
 vec2 mp=(p-vec2(.27,hz+.52))*vec2(aspect,1.);float md=length(mp);
 col+=vec3(.12,.13,.15)*exp(-md*14.);
 float disk=1.-smoothstep(.026,.03,md);
 vec3 moon=mix(vec3(.82,.84,.8),vec3(.64,.66,.66),fbm(mp*90.)*smoothstep(.0,.03,md+.01));
 col=mix(col,moon*(1.-.35*smoothstep(.0,.03,length(mp+vec2(.012,-.006)))),disk);
 return col;
}
vec3 aurora(vec2 p,float t,float aspect){
 float hz=.34;
 if(p.y>=hz){
  vec3 col=auroraSky(p,t,aspect,hz);
  float x=p.x;
  float far=ridge(x*1.6,1.7,hz+.04,.3);
  float near=ridge(x*2.6,8.3,hz+.005,.12);
  if(p.y<far){float k=(far-p.y);float snow=smoothstep(.06,.0,k)*smoothstep(.4,.75,fbm(vec2(x*22.,p.y*34.)));
   float lit=smoothstep(.0,1.,fbm(vec2(x*25.,p.y*25.)));
   col=mix(vec3(.04,.075,.1),vec3(.1,.16,.2),lit*.6)*(.6+.4*(p.y-hz)/.3)+vec3(.35,.5,.5)*snow*.5;
   col=mix(col,vec3(.08,.14,.17),.35*exp(-(far-p.y)*0.)*smoothstep(.12,.0,p.y-hz));}
  if(p.y<near) col=vec3(.012,.025,.03)+vec3(.02,.05,.045)*smoothstep(.0,.12,p.y-hz);
  float tc=floor(x*55.);float tx=fract(x*55.);float th=.012+.03*hash(vec2(tc,3.))*hash(vec2(tc,9.));
  float tree=step(abs(tx-.5)*2.2,1.-(p.y-hz)/th)*step(p.y,hz+th)*step(.35,hash(vec2(tc,5.)));
  col=mix(col,vec3(.006,.012,.015),tree);
  col=mix(col,vec3(.006,.012,.015),step(p.y,hz+.004));
  col=mix(col,vec3(.12,.2,.22),exp(-(p.y-hz)*28.)*.35*(.7+.3*fbm(vec2(x*2.+t*.02,t*.01))));
  return col;
 }
 float depth=hz-p.y;
 vec2 rp=vec2(p.x,hz+depth*1.);
 float rip=fbm(vec2(p.x*aspect*14./(depth*6.+.3),depth*60.-t*.35))-.5;
 rp.x+=rip*.012*(1.+depth*4.);rp.y+=rip*.01;
 vec3 col=auroraSky(rp,t,aspect,hz);
 float x=rp.x;
 if(rp.y<ridge(x*1.6,1.7,hz+.04,.3)) col=vec3(.03,.055,.075);
 if(rp.y<ridge(x*2.6,8.3,hz+.005,.12)+.006) col=vec3(.01,.018,.022);
 col*=.78*(1.-depth*.9);
 col+=vec3(.06,.1,.1)*smoothstep(.45,.8,fbm(vec2(p.x*aspect*3.,depth*30.-t*.2)))*(.4-depth);
 col=mix(col,vec3(.1,.17,.19),exp(-depth*30.)*.3);
 return col;
}
void main(){
 vec2 p=uv; float t=time*intensity; float aspect=resolution.x/resolution.y;
 vec3 col=vec3(.03,.08,.07); float night=step(4.5,scene)*(1.-step(5.5,scene));
 if(scene>6.5){col=aurora(p,t,aspect);}
 else if(scene>5.5){col=meadow(p,t,aspect);}
 else if(scene>1.5 && scene<3.5){
  float ocean=1.-step(2.5,scene);float horizon=.61;
  vec3 sky=mix(vec3(.37,.26,.24),vec3(.065,.13,.19),p.y);
  sky+=vec3(.17,.09,.025)*exp(-24.*length((p-vec2(.72,.64))*vec2(aspect,1.)));
  col=sky;
  if(p.y<horizon){
   float depth=max(.035,horizon-p.y);vec2 q=vec2((p.x-.5)*aspect/depth,1./depth);
   float flow=t*(.3+wind*.3);float ripples=fbm(q*vec2(1.1,.32)+vec2(0,flow));
   col=mix(vec3(.018,.09,.12),vec3(.17,.27,.29),ripples);
   float crest=sin(q.y*.23-t*.5+noise(vec2(q.x*.13,0.))*1.5);
   if(ocean>.5){
    float shore=.17+sin(p.x*6.)*.014;float reach=shore+(wave*.09)*sin(phase*3.14159);
    float foam=1.-smoothstep(.004,.023,abs(p.y-reach+noise(vec2(p.x*80.,t*.3))*.012));
    col=mix(col,vec3(.64,.69,.65),foam*(.35+.55*wave));
    col+=vec3(.09,.11,.12)*smoothstep(.85,1.,crest)*depth;
    if(p.y<reach-.01) col=mix(vec3(.13,.105,.083),vec3(.3,.25,.2),fbm(p*65.)) + vec3(.035)*ripples;
   }else{
    float bank=abs(p.x-.5-sin(p.y*7.)*.09);float edge=.12+(horizon-p.y)*.4;
    if(bank>edge){float rock=fbm(p*35.);col=mix(vec3(.025,.08,.06),vec3(.2,.22,.18),rock);}
    else{float froth=smoothstep(.63,.83,fbm(q*.85+vec2(0,t*.9)));col+=vec3(.33,.39,.36)*froth*depth;}
   }
   col+=vec3(.15,.1,.06)*pow(max(0.,1.-abs(p.x-.72)*4.),6.)*ripples*.35;
  }
 }else{
  float ground=fbm(p*vec2(12.,24.));col=mix(vec3(.015,.045,.037),vec3(.10,.16,.10),ground);
  col+=vec3(.12,.17,.13)*exp(-length((p-vec2(.57,.56))*vec2(aspect*2.,2.))*2.);
  for(int layer=0;layer<4;layer++){
   float d=float(layer);float n=6.+d*3.;float sway=sin(t*.23+d+p.y*2.)*wind*.012*p.y;
   float x=(p.x+sway)*n;float cell=floor(x);float r=hash(vec2(cell,d+variant));
   float trunk=abs(fract(x)-.5+(p.y-.5)*(.1-r*.2));
   float width=.035+r*.075;float tree=1.-smoothstep(width,width+.016,trunk);
   vec3 bark=mix(vec3(.025,.037,.026),vec3(.085,.10,.06),noise(vec2(x*50.,p.y*20.)));
   float fog=(3.-d)*.13; bark=mix(bark,vec3(.10,.16,.13),fog);
   col=mix(col,bark,tree*smoothstep(.08,.2,p.y));
   float canopy=fbm(vec2(x*3.,p.y*18.)+vec2(sway*10.,d*20.));
   float leaves=smoothstep(.44,.65,canopy)*smoothstep(.3+d*.1,.78,p.y);
   col=mix(col,mix(vec3(.025,.075,.037),vec3(.11,.2,.085),canopy),leaves*.85);
  }
  // Wet foreground leaves: stable geometry, restrained wind and impact highlights.
  if(scene>.5 && scene<1.5){
   for(int i=0;i<5;i++){
    float fi=float(i);vec2 c=vec2(.08+fi*.22,.14+sin(fi*4.)*.075);
    vec2 lp=(p-c)*vec2(1.,2.8);lp.x+=lp.y*.5+sin(t*.4+fi)*wind*.008;
    float leaf=1.-smoothstep(.045,.065,length(lp));
    vec3 green=vec3(.018,.11,.044)+vec3(.08,.10,.06)*(1.-smoothstep(0.,.035,abs(lp.y)));
    green+=vec3(.10,.14,.12)*impact*exp(-length(lp)*50.);
    col=mix(col,green,leaf);
   }
   for(int j=0;j<3;j++){
    float z=float(j)+1.;vec2 q=vec2(p.x*aspect*150./z,p.y*20./z+t*(3.+z));
    q.x+=q.y*.05;float drop=step(1.-rain*.065,hash(vec2(floor(q.x),floor(q.y))));
    float streak=(1.-smoothstep(.015,.05,abs(fract(q.x)-.5)))*smoothstep(.0,.22,fract(q.y))*(1.-smoothstep(.22,.8,fract(q.y)));
    col+=vec3(.36,.44,.43)*drop*streak*.45;
   }
  }
  col=mix(col,vec3(.09,.15,.13),.12*fbm(p*4.+vec2(t*.025,0.)));
  if(night>.5){col*=vec3(.22,.32,.5);float stars=pow(hash(floor(p*vec2(450.,220.))),90.)*smoothstep(.68,.92,p.y);col+=vec3(.35,.4,.45)*stars;}
 }
 float vignette=(1.-smoothstep(.22,.85,length((p-.5)*vec2(1.1,.9))));col*=.62+.38*vignette;
 gl_FragColor=vec4(col,1.);
}`;
