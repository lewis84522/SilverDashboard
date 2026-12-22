/* tiles.js — seamless rock / reef / wood / sand surfaces, computed once on the GPU and then sampled with mip-maps */
'use strict';
(function (A) {
  const LIB = `varying vec2 vUv; uniform float uKind; uniform vec2 px;
float hs(vec2 p){ p=fract(p*vec2(.1031,.1030)+vec2(.17,.31)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x*7.13); }
float pn(vec2 p,float P){ vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); vec2 a=mod(i,P),b=mod(i+1.,P); return mix(mix(hs(a),hs(vec2(b.x,a.y)),f.x),mix(hs(vec2(a.x,b.y)),hs(b),f.x),f.y); }
float pf(vec2 u,float P){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*pn(u*P+float(i)*0.,P); P*=2.; a*=.5; } return s/.96875; }
float pr(vec2 u,float P){ float s=0.,a=.5; for(int i=0;i<4;i++){ s+=a*(1.-abs(pn(u*P,P)*2.-1.)); P*=2.; a*=.5; } return s/.9375; }
vec3 pc(vec2 u,float P){ vec2 p=u*P,i=floor(p),f=fract(p); float a=9.,b=9.,id=0.; for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){ vec2 g=vec2(x,y),c=mod(i+g,P),q=g+vec2(hs(c+.5),hs(c+17.3))-f; float d=dot(q,q); if(d<a){ b=a; a=d; id=hs(c+5.7); } else if(d<b) b=d; } return vec3(sqrt(a),sqrt(b),id); }
/* returns height, albedo, cavity, roughness offset */
vec4 surf(vec2 u){
 vec2 w=vec2(pf(u+.31,5.),pf(u+.77,5.))-.5; float n=pf(u,6.),fine=pn(u*180.,180.),ff=pn(u*400.,400.); vec4 r;
 if(uKind<.5){ // layered stone
  vec2 q=u+w*.06; float m=pf(q,17.),c1=abs(pn(q*9.,9.)-.5)*2.,c2=abs(pn((u+w*.09)*23.+3.,23.)-.5)*2.; float k1=(1.-smoothstep(0.,.05,c1))*smoothstep(.5,.66,pn(u*11.+5.,11.)),k2=(1.-smoothstep(0.,.08,c2))*smoothstep(.5,.68,pf(u+.4,7.)); vec3 ch=pc(u+w*.05,13.); float facet=ch.z*.34+(ch.y-ch.x)*.12; float st=.5+.5*sin((u.y*22.+w.x*9.)*6.2831);
  float h=n*.9+m*.5+facet*.22+pr(q,30.)*.16+fine*.045-k1*.55-k2*.28+st*.03; float al=.62+.5*n+.34*(m-.5)+.16*(fine-.5)+.12*(ff-.5)+(ch.z-.5)*.16; al*=1.-k1*.55-k2*.35; al+=(1.-smoothstep(0.,.02,abs(pn(q*7.+4.,7.)-.5)))*.16; r=vec4(h,al,max(k1,k2*.6),(m-.5)*.3); }
 else if(uKind<1.5){ // porous reef limestone
  vec2 q=u+w*.07; float m=pf(q,15.); vec3 a=pc(u+w*.1,15.),b=pc(u+w*.05,42.),c=pc(u,110.); float big=smoothstep(.46,.1,a.x)*smoothstep(.4,.62,a.z),p2=smoothstep(.42,.12,b.x)*smoothstep(.35,.55,b.z),p3=smoothstep(.45,.15,c.x)*smoothstep(.3,.5,c.z); float knob=pr(q,20.);
  float h=n*.9+m*.55+knob*.3-big*.85-p2*.32-p3*.1+fine*.05; float al=(.66+.5*n+.36*(m-.5)+.2*(knob-.5)+.12*(fine-.5))*(1.-big*.68)*(1.-p2*.42)*(1.-p3*.2); r=vec4(h,al,clamp(big+p2*.5,0.,1.),.02); }
 else if(uKind<2.5){ // driftwood, grain along v
  vec2 q=u+vec2(w.x*.05+.012*sin(u.y*18.85+w.y*6.),0.); float g=pn(vec2(q.x*64.,q.y*6.),64.)*.0; float g1=pn(vec2(q.x*56.,q.y*7.),56.),g2=pn(vec2(q.x*140.,q.y*14.),140.),g3=pn(vec2(q.x*300.,q.y*30.),300.),cr=abs(pn(vec2(q.x*30.,q.y*4.)+9.,30.)-.5)*2.,k=1.-smoothstep(0.,.13,cr); vec3 kn=pc(u,4.); float rg=.5+.5*sin(kn.x*62.+g1*2.); float kk=smoothstep(.3,.05,kn.x)*step(.55,kn.z);
  float h=g1*.5+g2*.28+g3*.1+n*.5-k*.6+kk*(.4+rg*.2); float al=.5+.55*g1+.3*(g2-.5)+.16*(g3-.5)+.3*(n-.5); al*=1.-k*.6; al*=1.-kk*.35*(1.-rg*.4); r=vec4(h,al,k,(g1-.5)*.3); }
 else if(uKind<3.5){ // worn masonry, clay and paint
  float m=pf(u+w*.05,20.),c1=abs(pn((u+w*.07)*11.,11.)-.5)*2.,k=(1.-smoothstep(0.,.035,c1))*smoothstep(.45,.62,n); vec3 c=pc(u,70.); float pit=smoothstep(.35,.1,c.x)*step(.72,c.z); float h=n*.45+m*.4+fine*.07-k*.45-pit*.25; float al=.74+.36*n+.24*(m-.5)+.12*(fine-.5)-k*.35-pit*.25; r=vec4(h,al,max(k,pit*.7),(m-.5)*.15); }
 else if(uKind<4.5){ // sand & shell grit
  vec3 a=pc(u,150.),b=pc(u+.2,300.),s=pc(u+.6,46.); float gr=smoothstep(.55,.1,a.x),g2=smoothstep(.55,.1,b.x),sh=smoothstep(.17,.1,s.x)*step(.86,s.z); float tone=(a.z-.5)*.5+(b.z-.5)*.3; float h=gr*.16+g2*.07+sh*.35+n*.3; float al=.88+.22*(n-.5)+tone*.42+sh*(s.z-.9)*2.2; al*=.84+.2*gr; r=vec4(h,al,(1.-gr)*.35,.0); }
 else { // baked-clay aquasoil
  vec3 a=pc(u,60.),b=pc(u+.37,95.); float g=sqrt(max(0.,1.-pow(a.x*1.75,2.))),g2=sqrt(max(0.,1.-pow(b.x*1.9,2.)))*.8; float h=max(g,g2*.75)*.9+n*.2; float al=(.32+.85*max(g,g2*.7))*(.7+.6*a.z)+.12*(fine-.5); r=vec4(h,al,1.-max(g,g2),.0); }
 return r; }`;
  const NAMES = ['rock', 'reef', 'wood', 'plain', 'sand', 'soil'];
  A.tile = (engine, name) => {
    engine.tiles = engine.tiles || {}; if (engine.tiles[name]) return engine.tiles[name];
    const r = engine.r, S = engine.soft ? 512 : engine.q.hi ? 1024 : 768, mk = () => { const t = new THREE.WebGLRenderTarget(S, S, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, depthBuffer: false }); t.texture.anisotropy = engine.q.hi ? 8 : 4; return t; };
    const k = NAMES.indexOf(name), un = { uKind: { value: k }, px: { value: new THREE.Vector2(1 / S, 1 / S) } }, vs = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }', M = f => new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: LIB + f, uniforms: un, depthTest: false, depthWrite: false });
    const mA = M(`void main(){ vec4 s=surf(vUv); gl_FragColor=vec4(clamp(s.y*.6,0.,1.),clamp(s.x*.4+.2,0.,1.),s.z,s.w+.5); }`), mN = M(`void main(){ float h=surf(vUv).x,a=surf(vUv+vec2(px.x,0.)).x,b=surf(vUv+vec2(0.,px.y)).x; vec2 g=vec2(a-h,b-h)/px/110.; gl_FragColor=vec4(clamp(g*.5+.5,0.,1.),pf(vUv+.13,4.),pf(vUv+.57,9.)); }`);
    const a = mk(), n = mk(); engine.pass(mA, a); engine.pass(mN, n); r.setRenderTarget(null); mA.dispose(); mN.dispose(); return engine.tiles[name] = { a: a.texture, n: n.texture };
  };
  /* GLSL: triplanar lookup in object space. out: albedo multiplier, surface gradient, cavity, roughness, two slow patch noises */
  A.GLSL_TILE = `uniform sampler2D uTa,uTn;
void tri(vec3 p,vec3 n,float s,out vec4 A4,out vec4 P4,out vec3 G){ vec3 w=pow(abs(n),vec3(5.)); w/=w.x+w.y+w.z; vec2 ux=p.zy*s+.13,uy=p.xz*s+.41,uz=p.xy*s; vec4 ax=texture2D(uTa,ux),ay=texture2D(uTa,uy),az=texture2D(uTa,uz),nx=texture2D(uTn,ux),ny=texture2D(uTn,uy),nz=texture2D(uTn,uz); A4=ax*w.x+ay*w.y+az*w.z; P4=nx*w.x+ny*w.y+nz*w.z; vec2 gx=nx.xy*2.-1.,gy=ny.xy*2.-1.,gz=nz.xy*2.-1.; G=w.x*vec3(0.,gx.y,gx.x)+w.y*vec3(gy.x,0.,gy.y)+w.z*vec3(gz.xy,0.); }`;
})(window.AQ);
