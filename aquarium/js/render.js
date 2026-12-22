/* render.js — water optics, animation shaders, creature instancing, post-processing */
'use strict';
(function (A) {
  const { clamp, lerp, TAU } = A;
  const C = c => new THREE.Color(c);
  /* uniforms shared by every submerged material */
  const U = A.U = {
    uTime: { value: 0 }, uCaus: { value: null }, uCauScale: { value: 9 }, uCauStr: { value: 1 }, uSun: { value: new THREE.Vector3(.18, 1, .22).normalize() },
    uBox: { value: new THREE.Vector3(13, 13, 5.5) }, uLevel: { value: 12 }, uTop: { value: C('#2aa7c4') }, uDeep: { value: C('#04283c') }, uFog: { value: .045 }, uAbs: { value: new THREE.Vector3(.05, .012, .008) },
    uAlgae: { value: 0 }, uGlow: { value: .3 }, uDay: { value: 1 }, uMurk: { value: 0 }, uFlow: { value: 1 },
  };
  const WATER_FN = `
uniform vec3 uBox,uSun,uTop,uDeep,uAbs; uniform float uLevel,uFog,uTime,uCauStr,uCauScale,uDay,uMurk,uGlow; uniform sampler2D uCaus;
vec3 waterCol(float y){ float h=clamp(y/uLevel,0.,1.); return mix(uDeep,uTop,h*h*.8+h*.2); }
vec3 waterFog(vec3 col,vec3 wp){
  vec3 ro=cameraPosition,rd=wp-ro; float L=length(rd); rd/=L; rd+=vec3(1e-5);
  vec3 a=(vec3(-uBox.x,-.2,-uBox.z)-ro)/rd,b=(vec3(uBox.x,uLevel,uBox.z)-ro)/rd,mn=min(a,b),mx=max(a,b);
  float tn=max(0.,max(mn.x,max(mn.y,mn.z))),tf=min(L,min(mx.x,min(mx.y,mx.z))),d=max(0.,tf-tn);
  float f=1.-exp(-(uFog+uMurk)*d); vec3 m=waterCol(mix((ro+rd*tn).y,(ro+rd*tf).y,.65));
  return mix(col*exp(-uAbs*d),m,f);
}
vec3 caustic(vec3 wp){ vec2 q=(wp.xz+uSun.xz/uSun.y*(uLevel-wp.y))/uCauScale; vec3 c=texture2D(uCaus,q).rgb; vec3 e=texture2D(uCaus,q*.61+.37).rgb; return min(c*1.25,e*2.2)+c*.35; }
vec3 depthDim(float y){ return exp(-uAbs*max(0.,uLevel-y)*1.25); }
`;
  /* MeshStandard/Physical/Lambert → submerged. o.vert: extra vertex GLSL {pars, deform}; o.frag: {pars, color, emis} */
  const patch = A.patchWater = (mat, o = {}) => {
    mat.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, U, o.uniforms || {});
      const v = o.vert || {}, f = o.frag || {};
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>\nvarying vec3 vWP; uniform float uTime,uLevel,uFlow;\n${v.pars || ''}`)
        .replace('#include <beginnormal_vertex>', v.deform ? `vec3 dP=position,dN=normal;{${v.deform}}\nvec3 objectNormal=dN;` : '#include <beginnormal_vertex>')
        .replace('#include <begin_vertex>', v.deform ? `vec3 transformed=dP;` : '#include <begin_vertex>')
        .replace('#include <project_vertex>', `#include <project_vertex>\nvec4 wq=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nwq=instanceMatrix*wq;\n#endif\nvWP=(modelMatrix*wq).xyz;`);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>\nvarying vec3 vWP;\n${WATER_FN}\n${f.pars || ''}`)
        .replace('#include <map_fragment>', f.map === undefined ? '#include <map_fragment>' : f.map)
        .replace('#include <color_fragment>', `#include <color_fragment>\n${f.color || ''}`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${f.normal || ''}`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${f.emis || ''}`)
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
{ vec3 nw=inverseTransformDirection(normal,viewMatrix); float uw=step(vWP.y,uLevel+.02);
  vec3 dd=mix(vec3(1.),depthDim(vWP.y),uw); float k=uCauStr*uw*smoothstep(-.25,.7,nw.y)*${(o.caus === undefined ? 1 : o.caus).toFixed(2)};
  reflectedLight.directDiffuse*=dd*(1.-.45*k+caustic(vWP)*2.3*k); reflectedLight.directSpecular*=dd; reflectedLight.indirectDiffuse*=dd; reflectedLight.indirectSpecular*=dd; }`)
        .replace('#include <opaque_fragment>', `${f.end || ''}\n#include <opaque_fragment>\ngl_FragColor.rgb=waterFog(gl_FragColor.rgb,vWP);`);
      mat.userData.shader = sh;
    };
    mat.customProgramCacheKey = () => o.key || 'w'; return mat;
  };

  /* ───────── creature animation ───────── */
  const ANIM_PARS = `
attribute vec4 aA,iA,iB; attribute vec3 aP; attribute float aG; uniform vec4 uW,uX; varying vec4 vK; varying vec3 vTint,vOb; varying float vGlow,vExt;
vec2 R2(vec2 v,float a){float c=cos(a),s=sin(a);return vec2(c*v.x-s*v.y,s*v.x+c*v.y);}`;
  const HEAD = `float k=aA.x,u=aA.y,sd=aA.z,w=aA.w,ph=iA.x,am=iA.y,bd=iA.z,act=iA.w,ex=iB.w; vec3 pv=aP; vK=vec4(k,u,uv.x,uv.y); vTint=iB.rgb; vOb=position; vGlow=aG; vExt=ex;`;
  const SWAY = (a = '1.') => `if(k==8.){ float q=u*u*${a}; dP+=q*vec3(.03*sin(ph*.3+sd*2.+w*4.),.05*sin(ph*.23+sd+u*2.+w*7.),.05*cos(ph*.27+sd*1.7+u*2.+w*5.)); }`;
  const RIPPLE = `if(k==1.){ dP.z+=(sin(ph*1.2+dP.x*14.-dP.y*6.)*.035*u*u+cos(ph*.7+dP.x*9.)*.012*u)*w; }`;
  const ANIM = {
    FISH: `
if(k==3.){ vec3 q=dP-pv; float a=min(w+act*uX.x,1.15),f=max(0.,q.x); q.y-=f*tan(a); q.x-=f*(1.-cos(a)); dP=pv+q; dP.x+=act*u*uX.z; dN.xy=R2(dN.xy,-a*u*.7); }
if(k==10.){ dP+=u*ex*(pv*1.25-vec3(-length(pv)*.95,pv.yz*.2)); }
float inf=1.+ex*uX.y*exp(-pow((dP.x-.13)/.3,2.));
if(k==2.){ pv.yz*=inf; vec3 q=dP-aP; float a=sin(ph*.8+sd*.6)*.34*w*(.55+.45*am)+.08; q.xz=R2(q.xz,sd*a); q.yz=R2(q.yz,sd*sin(ph*.8+1.2)*.22*w); q.z+=sin(ph*1.4-u*3.)*u*u*.02*w; dP=pv+q; dN.xz=R2(dN.xz,sd*a); }
else dP.yz*=inf;
${RIPPLE} if(k==1.) dP.z+=u*uX.w*sin(ph+dP.x*3.)*sign(dP.y);
${SWAY('.7')}
if(k==4.){ vec3 q=dP-pv; float a=sin(ph*.8+w*6.283)*.55*am; q.xz=R2(q.xz,a*sd); dP=pv+q; dP.y+=max(0.,cos(ph*.8+w*6.283))*am*.02*u; }
float s=clamp(.5-dP.x,-.1,1.4),e=uW.y+uW.z*s+uW.w*s*s,g=ph-uW.x*s,of=am*e*sin(g)+bd*(s-.2)*(s-.2)*.5,sl=am*((uW.z+2.*uW.w*s)*sin(g)-uW.x*e*cos(g))+bd*(s-.2),an=atan(sl);
if(k!=9.||true){ dP.x+=dP.z*sin(an); dP.z=of+dP.z*cos(an); dN=vec3(dN.x*cos(an)+dN.z*sin(an),dN.y,-dN.x*sin(an)+dN.z*cos(an)); }`,
    CRUST: `
if(k==4.){ vec3 q=dP-pv; float t=ph+w*6.283,a=sin(t)*.34*am; q.xz=R2(q.xz,a*sd); dP=pv+q; dP.y+=max(0.,cos(t))*.06*am*u; }
if(k==5.){ vec3 q=dP-pv; float id=.07*sin(ph*.17+sd*2.); if(abs(u)==1.) q.z-=sd*u*.012*(1.+sin(ph*.3+sd)); q.xy=R2(q.xy,act*uX.x+id); q.x+=act*(.08+.1*max(0.,u))*uX.y; dP=pv+q; dN.xy=R2(dN.xy,act*uX.x+id); }
if(k==7.){ vec3 q=dP-pv; q.xy=R2(q.xy,sin(ph*1.5+w*6.283)*.55); dP=pv+q; }
if(k==3.){ vec3 q=dP-pv; q.xy=R2(q.xy,-(w+act*.7)); dP=pv+q; }
${SWAY('w')}
if(k==12.){ vec3 q=dP-pv; float a=ex*u*2.4; float c=(1.-cos(a))*.12,s2=sin(a); q.xy=R2(q.xy,a*.9); dP=pv+q; dP.y+=sin(ph*.4-u*4.)*.004; dN.xy=R2(dN.xy,a*.9); }
if(k!=4.) dP.y+=sin(ph*2.)*.006*am;`,
    OCTO: `
if(w==3.&&u==0.){ vec3 c=vec3(-.17,.27,0.); dP+=(dP-c)*.035*sin(ph*.35); dP.y-=ex*.12*smoothstep(0.,-.3,dP.x); }
else { vec2 dr=vec2(cos(sd),sin(sd)),tg=vec2(-dr.y,dr.x); float R=.05+.52*u,yc=.115*pow(1.-u,2.2)+.028*(1.-u)+.012; vec3 c=vec3(.03+dr.x*R,yc,dr.y*R),o=dP-c;
 float wv=sin(ph*.45-u*5.+w*1.3); c.xz+=tg*wv*.11*u+dr*sin(ph*.4+w*2.)*.05*u; c.y+=max(0.,sin(ph*.45-u*6.+w*2.1))*.08*u*(1.-u*.3)*(.4+am); c.y+=act*.22*u*u; c.xz*=1.-act*.25*u;
 vec3 j=vec3(.1+u*.62,.15+dr.x*.06*(1.-u*.5)+sin(ph*.6-u*4.+w)*.03*u,dr.y*.07*(1.-u*.5)+cos(ph*.6-u*4.+w*2.)*.03*u); dP=mix(c+o,j+o*(1.-u*.2),ex); }`,
    DUMBO: `
if(k==7.){ float q=max(0.,u-.15),r=1.+.22*sin(ph*.5-u*1.8)*q; dP.yz*=r; dP.x-=.05*sin(ph*.5-u*1.8+.8)*q; float f=act*smoothstep(.15,.5,u); dP.x=mix(dP.x,.3-(dP.x+.02)*.75-.1,f); dP.yz*=1.+f*.35; }
if(k==2.){ vec3 q=dP-pv; float a=sin(ph-u*.8)*.8*(.3+.7*u); q.yz=R2(q.yz,sd*a); dP=pv+q; dN.yz=R2(dN.yz,sd*a); }`,
    JELLY: `
float pl=.5+.5*sin(ph-min(u,1.)*.8); if(k==7.){ dP.xz*=1.-.2*pl*u*u; dP.y-=.07*pl*u*u; }
if(k==6.){ float r0=.5+.5*sin(ph-.8); dP.xz*=1.-.2*r0*step(.2,length(aP.xz)+length(dP.xz)); dP.y-=.07*r0-u*.08*sin(ph-1.6-u*2.); dP.x+=(sin(ph*.35-u*4.+sd)*.09*u+bd*u*u*.3)*min(w,1.8); dP.z+=cos(ph*.31-u*3.6+sd*1.7)*.09*u*min(w,1.8); }`,
    CLIONE: `if(k==2.){ vec3 q=dP-pv; float a=sin(ph)*1.05; q.yz=R2(q.yz,sd*a); dP=pv+q; }`,
    HOVER: `${SWAY('w')} ${RIPPLE} if(k==2.){ vec3 q=dP-pv; q.xz=R2(q.xz,sd*sin(ph*2.)*.5); dP=pv+q; } if(k==6.) dP.x+=sin(ph*.25)*u*.12; dP.z+=bd*.05*dP.x;`,
    SNAIL: `${SWAY('w')} if(k==1.){ dP.y+=u*(.02+act*.09)*sin(ph*1.2-dP.x*13.); dP.z*=1.+act*.3*u; }`,
    CLAM: `if(k==5.){ float c=.06*sin(ph*.2)+act*.8; dP.z*=1.-c*u; dP.y+=.02*act*u; }`,
    ANEM: `if(k==6.){ float q=u*u; dP.x+=(sin(ph*.35+sd*2.+u*1.5)+.6*uFlow*sin(ph*.2))*.055*q; dP.z+=cos(ph*.3+sd*3.+u*1.7)*.05*q; dP.xz*=1.-act*.55*u; dP.y-=act*.05*u; } dP*=1.-ex*.45;`,
    STAR: `if(k==6.){ vec2 tg=vec2(-sin(sd),cos(sd)); dP.xz+=tg*uX.x*.1*u*sin(ph*.5+w*1.8-u*4.); dP.y+=.016*u*(1.+sin(ph*.4+w*2.-u*3.)); }`,
    STALK: `
float bu=(k==5.)?1.:u; dP.x+=(sin(ph*.22+dP.y*2.)*.05+uFlow*.03)*bu*bu+act*.22*bu*bu*bu; dP.z+=cos(ph*.19+dP.y*2.4)*.05*bu*bu;
if(k==5.){ dP.z=(dP.z-pv.z)*(1.35-act*1.1); } dP.y-=(1.-ex)*1.02; dP.y=max(dP.y,-.08);`,
    RAY: `
if(k==13.){ dP.z+=(u*u*.09*sin(ph*.45-u*3.)+bd*u*u*.12); dP.y+=sin(ph*.4-u*2.)*.02*u; }
else if(k==0.){ float a=am*mix(1.05,1.7,uX.x)*pow(u,mix(1.7,1.55,uX.x)),g=ph-(.5-dP.x)*mix(8.,2.2,uX.x); dP.y+=a*sin(g); dN.z-=w*a*2.6*sin(g); dN=normalize(dN); }`,
    TURTLE: `${SWAY('w')} if(k==4.){ vec3 q=dP-pv; float f=step(w,.25),a=mix(.28*sin(ph+.6),.82*sin(ph-u*.5)*am,f)*(.6+.5*u); q.yz=R2(q.yz,sd*a); q.xz=R2(q.xz,sd*mix(.1,.22,f)*cos(ph)*am); dP=pv+q; dN.yz=R2(dN.yz,sd*a); }`,
  };
  const FRAG = {
    pars: `varying vec4 vK; varying vec3 vTint,vOb; varying float vGlow,vExt; uniform vec3 uSSS; uniform vec4 uSh; uniform float uFlash; uniform sampler2D uEm; uniform float uHasEm;
vec3 hue(float h){ return .5+.5*cos(6.2831*(h+vec3(0.,.33,.67))); }`,
    map: `float isT=step(-.5,vK.z);
#ifdef USE_MAP
vec4 tx=texture2D(map,vMapUv); diffuseColor*=mix(vec4(1.),tx,isT);
#endif
diffuseColor.a*=mix(clamp(vK.w,0.,1.),1.,isT);`,
    color: `diffuseColor.rgb*=vTint; float isEye=step(8.5,vK.x)*step(vK.x,9.5);
if(isEye>.5){ float r=vK.z; diffuseColor.rgb=mix(vec3(.004),vColor*(1.1-.7*smoothstep(.4,.75,r)),smoothstep(.36,.42,r)); diffuseColor.rgb=mix(diffuseColor.rgb,vColor*.12,smoothstep(.72,.86,r)); diffuseColor.a=1.; }
if(uFlash>0.&&isEye<.5){ float f=sin(vOb.x*26.-uTime*(1.5+vExt*7.)+sin(vOb.z*18.)*1.5); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.35,.2,.5)+vec3(.12,.0,.05),smoothstep(.1,.6,f)*uFlash); }`,
    emis: `if(isEye>.5) totalEmissiveRadiance+=vec3(.0);
totalEmissiveRadiance+=diffuseColor.rgb*vGlow*(uGlow*.85+.12)*(1.+vExt*uSh.w);
#ifdef USE_MAP
if(uHasEm>.5&&isT>.5) totalEmissiveRadiance+=texture2D(uEm,vMapUv).rgb*(uGlow*2.1+.25);
#endif
if(abs(vK.x-11.)<.4){ totalEmissiveRadiance+=hue(vK.y*3.2-uTime*.55+vK.x)*pow(.5+.5*sin(vK.y*70.-uTime*9.),2.)*(.5+uGlow*1.6); }`,
    end: `{ float nv=saturate(dot(normal,normalize(vViewPosition))); float rim=pow(1.-nv,2.2); vec3 amb=waterCol(vWP.y)*.9+.1*uDay;
 outgoingLight+=uSSS*rim*(.25+.5*uDay)*depthDim(vWP.y);
 if(uSh.x>0.){ vec3 ir=hue(nv*1.15+vOb.x*.7+vOb.y*1.5); outgoingLight+=ir*uSh.x*(.03+.24*rim)*(.2+.8*uDay)*(.4+diffuseColor.rgb)*depthDim(vWP.y)*(1.-isEye); }
 outgoingLight+=amb*rim*.1*(.15+uDay)*(1.-isEye*.6); }`,
  };

  const whiteTex = () => A._w || (A._w = (() => { const t = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); t.needsUpdate = true; return t; })());
  const scaleNormal = () => { // tiling fish-scale normal map
    if (A._sn) return A._sn; const n = 128, H = new Float32Array(n * n), d = new Uint8Array(n * n * 4);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let h = 0; const v = y / n * 4, u = x / n * 4; for (let r = -1; r <= 1; r++) { const row = Math.floor(v) + r, off = (row & 1) * .5; for (let c = -1; c <= 1; c++) { const cx = Math.floor(u - off) + c + .5 + off, dx = u - cx, dy = v - row - .5, q = Math.hypot(dx * 1.1, dy * .9); if (q < .78) h = Math.max(h, (1 - (q / .78) ** 4) * (.6 + .4 * (dx + .5))); } } H[y * n + x] = h; }
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const a = H[y * n + (x + 1) % n] - H[y * n + (x + n - 1) % n], b = H[((y + 1) % n) * n + x] - H[((y + n - 1) % n) * n + x], l = Math.hypot(a * 1.6, b * 1.6, 1), i = (y * n + x) * 4; d[i] = (-a * 1.6 / l * .5 + .5) * 255; d[i + 1] = (-b * 1.6 / l * .5 + .5) * 255; d[i + 2] = (1 / l * .5 + .5) * 255; d[i + 3] = 255; }
    const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return A._sn = t;
  };
  const tex = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };

  /* build (and cache) geometry + materials of a species */
  const cache = {};
  A.speciesAssets = sp => {
    const key = sp.id + (A.paintLo ? '|lo' : ''); if (cache[key]) return cache[key];
    const M = A.buildModel(sp), m = sp.m, sh = m.sheen || [M.sheen || 0, 0, M.rough || .4], model = M.model;
    const W = m.wave || [5.2, .02, .02, .12];
    const X = model === 'FISH' ? [sp.gape > .6 ? .75 : .5, m.b === 'puffer' ? 1.15 : m.b === 'gulper' ? 1.6 : 0, sp.act === 'jaw' ? .1 : 0, m.flapV ? .1 : 0] : model === 'CRUST' ? [sp.act === 'punch' || sp.act === 'spear' ? .55 : .8, sp.act === 'punch' ? 2 : sp.act === 'spear' ? 2.6 : 1, 0, 0] : model === 'STAR' ? [M.snake || .2, 0, 0, 0] : model === 'RAY' ? [M.wide || 0, 0, 0, 0] : [0, 0, 0, 0];
    const mk = (geo, fins) => {
      const isMap = fins ? !!M.finMap : !!M.map, tr = fins && !(M.finSolid) || !!m.trans && !fins || (M.add && fins);
      const mat = new THREE.MeshStandardMaterial({ map: isMap ? tex(fins ? M.finMap : M.map) : null, vertexColors: true, roughness: fins ? Math.min(.7, sh[2] + .15) : sh[2], metalness: fins ? 0 : sh[1] * .75, side: THREE.DoubleSide, transparent: !!tr, depthWrite: !tr, alphaTest: fins && M.finSolid ? .35 : 0, opacity: m.trans && !fins ? m.trans : 1, envMapIntensity: M.add ? 2 : 1.15 });
      if (!fins && model === 'FISH' && !m.warts && sh[1] >= .2) { mat.normalMap = scaleNormal().clone(); mat.normalMap.needsUpdate = true; mat.normalMap.wrapS = mat.normalMap.wrapT = THREE.RepeatWrapping; const q = clamp((sp.len || 1) * 4, 5, 14); mat.normalMap.repeat.set(q, Math.max(2, Math.round(q * m.h * .9))); mat.normalScale.set(.28, .28); }
      const uni = { uW: { value: new THREE.Vector4(...W) }, uX: { value: new THREE.Vector4(...X) }, uSSS: { value: C(M.sss || m.sss || '#000').multiplyScalar(.5) }, uSh: { value: new THREE.Vector4(sh[0], sh[1], sh[2], m.rings ? 6 : m.glow ? 1.5 : 0) }, uFlash: { value: M.flash || 0 }, uEm: { value: M.emis && !fins ? tex(M.emis) : whiteTex() }, uHasEm: { value: M.emis && !fins ? 1 : 0 } };
      patch(mat, { key: 'c' + model + (fins ? 'f' : '') + (isMap ? 'm' : ''), uniforms: uni, vert: { pars: ANIM_PARS, deform: HEAD + ANIM[model] }, frag: FRAG, caus: fins ? .5 : 1 });
      let dep = null; if (!tr) { dep = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); dep.onBeforeCompile = s => { Object.assign(s.uniforms, U, uni); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform float uTime,uFlow;\n${ANIM_PARS}`).replace('#include <begin_vertex>', `vec3 dP=position,dN=vec3(0.,1.,0.);{${HEAD}${ANIM[model]}}\nvec3 transformed=dP;`); }; dep.customProgramCacheKey = () => 'd' + model; }
      return { geo, mat, dep, tr };
    };
    return cache[key] = { body: M.body ? mk(M.body, false) : null, fins: M.fins ? mk(M.fins, true) : null, model };
  };
  A.disposeSpecies = id => { const a = cache[id]; if (!a) return; for (const k of ['body', 'fins']) if (a[k]) { a[k].geo.dispose(); const m = a[k].mat; if (m.map) m.map.dispose(); if (m.normalMap) m.normalMap.dispose(); m.dispose(); if (a[k].dep) a[k].dep.dispose(); } delete cache[id]; };

  /* per-species instanced meshes; write(slot, matrix, anim, tint) */
  class Pool {
    constructor(sp, cap, scene) {
      this.sp = sp; this.cap = cap; this.scene = scene; const a = A.speciesAssets(sp); this.model = a.model;
      this.iA = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); this.iB = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); this.iA.setUsage(THREE.DynamicDrawUsage); this.iB.setUsage(THREE.DynamicDrawUsage);
      this.meshes = []; let im = null;
      for (const p of [a.body, a.fins]) if (p) {
        const g = p.geo.clone(); g.setAttribute('iA', this.iA); g.setAttribute('iB', this.iB); const q = new THREE.InstancedMesh(g, p.mat, cap);
        if (im) q.instanceMatrix = im; else { im = q.instanceMatrix; im.setUsage(THREE.DynamicDrawUsage); }
        q.frustumCulled = false; q.count = 0; if (p.dep) { q.customDepthMaterial = p.dep; q.castShadow = true; } q.receiveShadow = !p.tr; q.renderOrder = p.tr ? 5 : 0; scene.add(q); this.meshes.push(q);
      } this.im = im;
    }
    set count(n) { this.meshes.forEach(m => m.count = n); } get count() { return this.meshes[0].count; }
    write(i, mtx, ph, amp, bend, act, r, g, b, ext) { mtx.toArray(this.im.array, i * 16); const a = this.iA.array, c = this.iB.array, j = i * 4; a[j] = ph; a[j + 1] = amp; a[j + 2] = bend; a[j + 3] = act; c[j] = r; c[j + 1] = g; c[j + 2] = b; c[j + 3] = ext; }
    flush() { this.im.needsUpdate = this.iA.needsUpdate = this.iB.needsUpdate = true; }
    dispose() { this.meshes.forEach(m => { this.scene.remove(m); m.geometry.dispose(); m.dispose(); }); }
  }
  A.Pool = Pool;

  /* ───────── renderer & passes ───────── */
  const QUAD_V = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
  const fsq = (frag, uniforms, extra) => new THREE.ShaderMaterial(Object.assign({ vertexShader: QUAD_V, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false }, extra || {}));
  A.Engine = class {
    constructor(canvas) {
      const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: false, alpha: false });
      r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMapping = THREE.NoToneMapping; r.setClearColor('#05070a', 1); r.info.autoReset = false;
      this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(36, 1, .3, 220); this.quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.qs = new THREE.Scene(); this.qs.add(this.quad);
      const gl = r.getContext(); this.half = r.extensions.has('EXT_color_buffer_float') || r.extensions.has('EXT_color_buffer_half_float'); this.type = this.half ? THREE.HalfFloatType : THREE.UnsignedByteType;
      const touch = matchMedia('(pointer:coarse)').matches; this.q = { ms: touch ? 2 : 4, pr: Math.min(devicePixelRatio || 1, touch ? 1.6 : 1.75), vol: 1, shadow: touch ? 1024 : 2048, steps: touch ? 14 : 22 };
      const vendor = gl.getParameter(gl.RENDERER) + ''; this.soft = /swiftshader|llvmpipe|software/i.test(vendor);
      this._lights(); this._env(); this._passes();
    }
    _lights() {
      const s = this.scene; this.sun = new THREE.DirectionalLight('#fff', 3); this.sun.castShadow = true; this.sun.shadow.mapSize.set(this.q.shadow, this.q.shadow); this.sun.shadow.bias = -.0006; this.sun.shadow.normalBias = .03; this.sun.shadow.radius = 3; s.add(this.sun, this.sun.target);
      this.fill = new THREE.DirectionalLight('#bfe6ff', .5); this.fill.position.set(-4, 7, 20); s.add(this.fill); this.hemi = new THREE.HemisphereLight('#bfe9ff', '#3a4a40', .9); s.add(this.hemi);
    }
    _env() { // small light-box scene → image-based reflections
      const s = new THREE.Scene(), box = (c, i, p, d) => { const m = new THREE.Mesh(new THREE.BoxGeometry(...d), new THREE.MeshBasicMaterial({ color: C(c).multiplyScalar(i) })); m.position.set(...p); s.add(m); };
      s.add(new THREE.Mesh(new THREE.SphereGeometry(30, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 p; void main(){p=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 p; void main(){ float h=p.y*.5+.5; vec3 c=mix(vec3(.02,.05,.06),vec3(.16,.36,.44),pow(h,1.4)); gl_FragColor=vec4(c,1.);}' })));
      box('#ffffff', 14, [0, 14, 0], [16, .3, 3]); box('#cfeaff', 5, [0, 13, 8], [18, .3, 1.4]); box('#9fd8ff', 1.4, [-14, 4, 4], [.3, 8, 6]); box('#ffd9a8', .8, [14, 2, 8], [.3, 6, 3]); box('#d8c8a0', .35, [0, -9, 0], [22, .3, 22]);
      const pm = new THREE.PMREMGenerator(this.r); this.scene.environment = pm.fromScene(s, .02).texture; pm.dispose();
    }
    _passes() {
      this.cau = new THREE.WebGLRenderTarget(512, 512, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, depthBuffer: false }); U.uCaus.value = this.cau.texture;
      this.mCau = fsq(`varying vec2 vUv; uniform float t;
float ca(vec2 uv){ vec2 p=mod(uv*6.28318,6.28318)-250.,i=p; float c=1.; for(int n=0;n<5;n++){ float q=t*(1.-3.5/float(n+1)); i=p+vec2(cos(q-i.x)+sin(q+i.y),sin(q-i.y)+cos(q+i.x)); c+=1./length(vec2(p.x/(sin(i.x+q)/.005),p.y/(cos(i.y+q)/.005))); } c=1.17-pow(c/5.,1.4); return pow(abs(c),8.); }
void main(){ float d=.0035; vec3 c=vec3(ca(vUv-d),ca(vUv),ca(vUv+d)); gl_FragColor=vec4(clamp(c*.8,0.,1.),1.); }`, { t: { value: 0 } });
      const T = () => ({ value: null });
      this.mVol = fsq(`varying vec2 vUv; uniform sampler2D tD; uniform mat4 iVP; uniform vec3 cp,uBox,uSun,uTop,sc; uniform float uLevel,uCauScale,uTime,str,uMurk; uniform sampler2D uCaus; uniform vec2 px;
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
void main(){ float z=texture2D(tD,vUv).r; vec4 w=iVP*vec4(vUv*2.-1.,z*2.-1.,1.); vec3 P=w.xyz/w.w,rd=P-cp; float L=length(rd); rd=rd/L+1e-5;
 vec3 a=(vec3(-uBox.x,0.,-uBox.z)-cp)/rd,b=(vec3(uBox.x,uLevel,uBox.z)-cp)/rd,mn=min(a,b),mx=max(a,b); float t0=max(0.,max(mn.x,max(mn.y,mn.z))),t1=min(L,min(mx.x,min(mx.y,mx.z)));
 float acc=0.; if(t1>t0){ float dt=(t1-t0)/float(STEPS),t=t0+dt*ign(gl_FragCoord.xy+fract(uTime*.7)*61.);
  for(int i=0;i<STEPS;i++){ vec3 p=cp+rd*t; float dp=uLevel-p.y; vec2 q=(p.xz+uSun.xz/uSun.y*dp)/uCauScale; float c=textureLod(uCaus,q*.55,3.6).g; c=smoothstep(.03,.34,c); acc+=c*exp(-dp*.15)*dt; t+=dt; } }
 float g=pow(max(dot(rd,uSun),0.),3.)*.8+.55; gl_FragColor=vec4(sc*acc*str*g*(1.+uMurk*8.),1.); }`, { tD: T(), iVP: { value: new THREE.Matrix4() }, cp: { value: new THREE.Vector3() }, uBox: U.uBox, uSun: U.uSun, uTop: U.uTop, uLevel: U.uLevel, uCauScale: U.uCauScale, uTime: U.uTime, uMurk: U.uMurk, uCaus: U.uCaus, str: { value: .05 }, sc: { value: C('#aee8ff') }, px: { value: new THREE.Vector2() } }, { defines: { STEPS: this.q.steps }, glslVersion: null });
      this.mVol.fragmentShader = this.mVol.fragmentShader.replace(/textureLod/g, 'textureLod');
      this.mBlur = fsq(`varying vec2 vUv; uniform sampler2D t; uniform vec2 d; void main(){ vec3 c=texture2D(t,vUv).rgb*.28; c+=(texture2D(t,vUv+d*1.3).rgb+texture2D(t,vUv-d*1.3).rgb)*.23+(texture2D(t,vUv+d*3.).rgb+texture2D(t,vUv-d*3.).rgb)*.13; gl_FragColor=vec4(c,1.); }`, { t: T(), d: { value: new THREE.Vector2() } });
      this.mDown = fsq(`varying vec2 vUv; uniform sampler2D t; uniform vec2 d; uniform float th; void main(){ vec3 c=texture2D(t,vUv).rgb*4.; c+=texture2D(t,vUv+d).rgb+texture2D(t,vUv-d).rgb+texture2D(t,vUv+vec2(d.x,-d.y)).rgb+texture2D(t,vUv+vec2(-d.x,d.y)).rgb; c/=8.; c=min(c,vec3(12.)); if(th>0.){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(th*.6,th*1.7,l); } gl_FragColor=vec4(c,1.); }`, { t: T(), d: { value: new THREE.Vector2() }, th: { value: 0 } });
      this.mUp = fsq(`varying vec2 vUv; uniform sampler2D t,b; uniform vec2 d; void main(){ vec3 c=vec3(0.); for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++) c+=texture2D(t,vUv+vec2(i,j)*d).rgb*(i==0&&j==0?.25:(i==0||j==0)?.125:.0625); gl_FragColor=vec4(c*.85+texture2D(b,vUv).rgb,1.); }`, { t: T(), b: T(), d: { value: new THREE.Vector2() } });
      this.mOut = fsq(`varying vec2 vUv; uniform sampler2D tC,tB,tV,tH,tD; uniform float bloom,expo,time,near,far,focus,ap,fade,sat; uniform vec2 px; uniform vec3 tintc;
float lin(float z){ return near*far/(far-z*(far-near)); }
vec3 aces(vec3 v){ v=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*v; vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.432951)+.238081; return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(a/b),0.,1.); }
void main(){ vec2 q=vUv-.5; float r2=dot(q,q); vec2 ca=q*r2*.006; vec3 c=vec3(texture2D(tC,vUv+ca).r,texture2D(tC,vUv).g,texture2D(tC,vUv-ca).b);
 if(ap>0.){ float d=lin(texture2D(tD,vUv).r),co=clamp((abs(d-focus)-focus*.06)/focus*ap,0.,1.); vec3 b=texture2D(tH,vUv).rgb; vec3 b2=(texture2D(tH,vUv+px*4.).rgb+texture2D(tH,vUv-px*4.).rgb+texture2D(tH,vUv+vec2(px.x,-px.y)*4.).rgb+texture2D(tH,vUv+vec2(-px.x,px.y)*4.).rgb)*.25; c=mix(c,mix(b,b2,co),smoothstep(.0,.6,co)); }
 c+=texture2D(tV,vUv).rgb; c+=texture2D(tB,vUv).rgb*bloom; c*=expo*tintc; c=aces(c); float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,sat);
 c=pow(c,vec3(1./2.2)); c*=1.-r2*.62; c+=(fract(sin(dot(gl_FragCoord.xy+time,vec2(12.9898,78.233)))*43758.5453)-.5)*.014; gl_FragColor=vec4(c*fade,1.); }`, { tC: T(), tB: T(), tV: T(), tH: T(), tD: T(), bloom: { value: .16 }, expo: { value: 1.05 }, time: { value: 0 }, near: { value: .3 }, far: { value: 220 }, focus: { value: 20 }, ap: { value: 0 }, fade: { value: 1 }, sat: { value: 1.12 }, px: { value: new THREE.Vector2() }, tintc: { value: C('#fff') } });
    }
    resize(w, h) {
      const pr = this.q.pr, W = this.W = Math.max(2, Math.round(w * pr)), H = this.H = Math.max(2, Math.round(h * pr)); this.r.setPixelRatio(1); this.r.setSize(W, H, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
      (this.rts || []).forEach(t => { if (t.depthTexture) t.depthTexture.dispose(); t.dispose(); });
      const o = { type: this.type, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false }, rt = (d, x) => new THREE.WebGLRenderTarget(Math.max(2, W / d | 0), Math.max(2, H / d | 0), x || o);
      this.main = new THREE.WebGLRenderTarget(W, H, { type: this.type, samples: this.q.ms, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); this.main.depthTexture = new THREE.DepthTexture(W, H, THREE.UnsignedIntType);
      this.h1 = rt(2); this.vA = rt(3); this.vB = rt(3); this.dn = [4, 8, 16, 32, 64].map(d => rt(d)); this.up = [4, 8, 16, 32].map(d => rt(d)); this.rts = [this.main, this.h1, this.vA, this.vB, ...this.dn, ...this.up];
    }
    pass(mat, target) { this.quad.material = mat; this.r.setRenderTarget(target); this.r.render(this.qs, this.quadCam); }
    render(t) {
      const r = this.r, c = this.cam; r.info.reset(); this.mCau.uniforms.t.value = t * .55 + 23; this.pass(this.mCau, this.cau);
      r.setRenderTarget(this.main); r.render(this.scene, c);
      const dn = this.mDown.uniforms; dn.th.value = 0; dn.t.value = this.main.texture; dn.d.value.set(1 / this.W, 1 / this.H); this.pass(this.mDown, this.h1);
      let src = this.h1; this.dn.forEach((d, i) => { dn.th.value = i ? 0 : 1.05; dn.t.value = src.texture; dn.d.value.set(1 / src.width, 1 / src.height); this.pass(this.mDown, d); src = d; });
      let s2 = this.dn[4]; for (let i = 3; i >= 0; i--) { const u = this.mUp.uniforms; u.t.value = s2.texture; u.b.value = this.dn[i].texture; u.d.value.set(1 / s2.width, 1 / s2.height); this.pass(this.mUp, this.up[i]); s2 = this.up[i]; }
      if (this.q.vol) { const v = this.mVol.uniforms; v.tD.value = this.main.depthTexture; v.iVP.value.copy(c.projectionMatrix).multiply(c.matrixWorldInverse).invert(); v.cp.value.copy(c.position); this.pass(this.mVol, this.vA); const b = this.mBlur.uniforms; b.t.value = this.vA.texture; b.d.value.set(1 / this.vA.width, 0); this.pass(this.mBlur, this.vB); b.t.value = this.vB.texture; b.d.value.set(0, 1 / this.vA.height); this.pass(this.mBlur, this.vA); }
      const o = this.mOut.uniforms; o.tC.value = this.main.texture; o.tB.value = s2.texture; o.tV.value = this.vA.texture; o.tH.value = this.h1.texture; o.tD.value = this.main.depthTexture; o.px.value.set(1 / this.h1.width, 1 / this.h1.height); o.time.value = t % 10; this.pass(this.mOut, null);
    }
    /* transparent-background portrait of a species, returned as 2D canvas */
    portrait(sp, w = 220, h = 140) {
      if (!this.ps) { this.ps = new THREE.Scene(); const k = new THREE.DirectionalLight('#fff', 3.4); k.position.set(2, 5, 5); const b = new THREE.DirectionalLight('#7ad8ff', 1.6); b.position.set(-4, 2, -4); this.ps.add(k, b, new THREE.HemisphereLight('#dff4ff', '#4a5a5a', 1.3)); this.pc = new THREE.PerspectiveCamera(24, w / h, .1, 50); this.pt = new THREE.WebGLRenderTarget(w * 2, h * 2, { samples: 4 }); this.pt.texture.colorSpace = THREE.SRGBColorSpace; }
      this.ps.environment = this.scene.environment; const keep = {}, set = (k, v) => { keep[k] = U[k].value; U[k].value = v; };
      set('uFog', 0); set('uMurk', 0); set('uAbs', new THREE.Vector3()); set('uCauStr', 0); set('uGlow', .9); set('uDay', 1); set('uLevel', 99);
      A.paintLo = true; const pool = new Pool(sp, 1, this.ps); A.paintLo = false; const mt = new THREE.Matrix4(), md = pool.model, up = ['CRUST', 'OCTO', 'SNAIL', 'CLAM', 'ANEM', 'STAR', 'STALK'].includes(md) || sp.id === 'urchin';
      const box = new THREE.Box3(); pool.meshes.forEach(q => { q.geometry.computeBoundingBox(); box.union(q.geometry.boundingBox); }); if (md === 'JELLY') box.min.y = Math.max(box.min.y, -.95);
      const yaw = md === 'STAR' ? .3 : md === 'RAY' ? .9 : md === 'TURTLE' ? .55 : up ? .5 : md === 'FISH' ? .28 : .5, el = md === 'STAR' ? 1.05 : md === 'RAY' ? .75 : up ? .38 : md === 'TURTLE' || md === 'DUMBO' ? .45 : .08;
      const c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3()); mt.makeRotationY(-yaw); pool.write(0, mt, 1.2, .35, 0, md === 'FISH' && sp.tier > 1 ? .45 : 0, 1, 1, 1, md === 'STALK' ? 1 : 0); pool.count = 1; pool.flush();
      const cw = c.clone().applyMatrix4(mt), wd = Math.hypot(s.x * Math.cos(yaw), s.z * Math.sin(yaw)) + s.z * .1, ht = s.y * Math.cos(el) + (s.z * .8 + s.x * .3) * Math.sin(el), dist = Math.max(ht / 2 / Math.tan(.2094), wd / 2 / Math.tan(.2094) / (w / h)) * 1.12 + s.z * .4;
      this.pc.position.set(cw.x, cw.y + Math.sin(el) * dist, cw.z + Math.cos(el) * dist); this.pc.lookAt(cw); const r = this.r, cc = new THREE.Color(); r.getClearColor(cc); r.setClearColor('#000', 0); r.setRenderTarget(this.pt); r.clear(); r.render(this.ps, this.pc);
      const W = w * 2, H = h * 2, px = new Uint8Array(W * H * 4); r.readRenderTargetPixels(this.pt, 0, 0, W, H, px); r.setRenderTarget(null); r.setClearColor(cc, 1); pool.dispose(); A.disposeSpecies(sp.id + '|lo'); for (const k in keep) U[k].value = keep[k];
      const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'), im = g.createImageData(W, H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const a = ((H - 1 - y) * W + x) * 4, b = (y * W + x) * 4, al = px[a + 3]; for (let k = 0; k < 3; k++) im.data[b + k] = 255 * Math.pow(Math.min(1, px[a + k] / 255), .95); im.data[b + 3] = al; } g.putImageData(im, 0, 0); return cv;
    }
  };
})(window.AQ);
