/* render.js — water optics, animation shaders, creature instancing, post-processing */
'use strict';
(function (A) {
  const { clamp, lerp, TAU } = A;
  const C = c => new THREE.Color(c);
  /* uniforms shared by every submerged material */
  const U = A.U = {
    uTime: { value: 0 }, uCaus: { value: null }, uCauScale: { value: 9 }, uCauStr: { value: 1 }, uSun: { value: new THREE.Vector3(.18, 1, .22).normalize() },
    uBox: { value: new THREE.Vector3(13, 13, 5.5) }, uLevel: { value: 12 }, uTop: { value: C('#2aa7c4') }, uDeep: { value: C('#04283c') }, uFog: { value: .045 }, uAbs: { value: new THREE.Vector3(.05, .012, .008) },
    uAlgae: { value: 0 }, uGlow: { value: .3 }, uDay: { value: 1 }, uMurk: { value: 0 }, uFlow: { value: 1 }, uCut: { value: new THREE.Vector4() }, uCutR: { value: 0 },
    uOcc: { value: null }, uOccS: { value: new THREE.Vector3(1, 1, 1) }, uOccO: { value: new THREE.Vector3() }, uOccOn: { value: 0 }, uPrev: { value: null }, uVP: { value: new THREE.Matrix4() },
  };
  const WATER_FN = A.WATER_FN = `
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
precision highp sampler3D; uniform sampler3D uOcc; uniform vec3 uOccS,uOccO; uniform float uOccOn;
float occ(vec3 p){ return texture(uOcc,(p-uOccO)*uOccS).r; }
float volAO(vec3 p,vec3 n){ if(uOccOn<.5) return 1.; float a=max(0.,occ(p+n*.7)-.3)*1.+max(0.,occ(p+n*1.5)-.08)*.75+max(0.,occ(p+n*2.9)-.02)*.45; return clamp(1.-a*.72,.16,1.); }
`;
  /* MeshStandard/Physical/Lambert → submerged. o.vert: extra vertex GLSL {pars, deform}; o.frag: {pars, color, emis} */
  const patch = A.patchWater = (mat, o = {}) => {
    mat.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, U, o.uniforms || {});
      const v = o.vert || {}, f = o.frag || {};
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>\nvarying vec3 vWP; uniform float uTime,uLevel,uFlow; ${o.box ? 'uniform vec3 uBox;' : ''}\n${o.cut ? 'uniform vec4 uCut; uniform float uCutR; varying float vKeep;' : ''}\n${v.pars || ''}`)
        .replace('#include <beginnormal_vertex>', v.deform ? `vec3 dP=position,dN=normal;{${v.deform}}\nvec3 objectNormal=dN;` : '#include <beginnormal_vertex>')
        .replace('#include <begin_vertex>', v.deform ? `vec3 transformed=dP;` : '#include <begin_vertex>')
        .replace('#include <project_vertex>', `#include <project_vertex>\nvec4 wq=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nwq=instanceMatrix*wq;\n#endif\nvWP=(modelMatrix*wq).xyz;${o.box ? '\nif(vWP.y>-.5){ vec2 lim=uBox.xz-.03; if(any(greaterThan(abs(vWP.xz),lim))){ vWP.xz=clamp(vWP.xz,-lim,lim); mvPosition=viewMatrix*vec4(vWP,1.); gl_Position=projectionMatrix*mvPosition; } }' : ''}${o.cut ? `\nvKeep=1.;\n#ifdef USE_INSTANCING\nif(uCutR>0.){ vec3 ic=(modelMatrix*instanceMatrix*vec4(0.,.45,0.,1.)).xyz-cameraPosition,cv=uCut.xyz-cameraPosition; float L=length(cv),t=dot(ic,cv)/L,r=.34*length(instanceMatrix[1].xyz),m=length(ic-cv*(t/L)); vKeep=max(smoothstep(r*.6+uCutR*.2,r*.9+uCutR*.5,m),max(smoothstep(L-uCutR*1.2,L-uCutR*.3,t),step(t,-r))); vKeep=smoothstep(.3,.7,vKeep); }\n#endif` : ''}`);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>\nvarying vec3 vWP; ${o.cut ? 'uniform vec4 uCut; varying float vKeep;' : ''}\n${WATER_FN}\n${f.pars || ''}`)
        /* while following an animal, a whole plant or coral that stands in front of it steps aside */
        .replace('#include <clipping_planes_fragment>', o.cut ? `#include <clipping_planes_fragment>\nif(vKeep<.98&&mix(1.,vKeep,uCut.w)<fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))) discard;` : '#include <clipping_planes_fragment>')
        .replace('#include <map_fragment>', f.map === undefined ? '#include <map_fragment>' : f.map)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${f.rough || ''}`)
        .replace('#include <color_fragment>', `#include <color_fragment>\n${f.color || ''}`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${f.normal || ''}${o.box ? '\n{ vec2 gl=step(uBox.xz-.034,abs(vWP.xz))*sign(vWP.xz); if(abs(gl.x)+abs(gl.y)>.5){ vec3 gn=(viewMatrix*vec4(normalize(vec3(gl.x,.0,gl.y)),0.)).xyz; normal=normalize(mix(normal,gn,.75)); } }' : ''}`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${f.emis || ''}`)
        .replace('#include <metalnessmap_fragment>', o.f0 ? '#include <metalnessmap_fragment>\nmetalnessFactor=max(metalnessFactor,dSil);' : '#include <metalnessmap_fragment>')
        .replace('#include <lights_physical_fragment>', o.f0 ? '#include <lights_physical_fragment>\nmaterial.specularColor=mix(vec3(isEye>.5?.05:uF0),diffuseColor.rgb*1.1+.06,metalnessFactor); material.specularF90=mix(isEye>.5?1.:.3,1.,metalnessFactor);' : '#include <lights_physical_fragment>')
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
{ vec3 nw=inverseTransformDirection(normal,viewMatrix); float uw=step(vWP.y,uLevel+.02);
  vec3 dd=mix(vec3(1.),depthDim(vWP.y),uw); float k=uCauStr*uw*smoothstep(-.25,.7,nw.y)*${(o.caus === undefined ? 1 : o.caus).toFixed(2)};
  float vao=mix(1.,volAO(vWP,nw),uw); reflectedLight.indirectDiffuse*=vao; reflectedLight.indirectSpecular*=vao*vao; reflectedLight.directDiffuse*=mix(1.,vao,.35);
  reflectedLight.directDiffuse*=dd*(1.-.45*k+caustic(vWP)*2.3*k); reflectedLight.directSpecular*=dd; reflectedLight.indirectDiffuse*=dd; reflectedLight.indirectSpecular*=dd; }`)
        .replace('#include <opaque_fragment>', `${f.end || ''}\n#include <opaque_fragment>\ngl_FragColor.rgb=waterFog(gl_FragColor.rgb,vWP);`);
      mat.userData.shader = sh;
    };
    mat.customProgramCacheKey = () => o.key || 'w'; return mat;
  };

  const QUAD_V = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
  const fsq = (frag, uniforms, extra) => new THREE.ShaderMaterial(Object.assign({ vertexShader: QUAD_V, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false }, extra || {}));
  /* ───────── creature animation ───────── */
  const ANIM_PARS = `
attribute vec4 aA,iA,iB,iW; attribute vec3 aP; attribute float aG; uniform vec4 uW,uX; uniform vec2 uFl; varying vec4 vK; varying vec3 vTint,vOb; varying float vGlow,vExt; varying vec4 vHurt;
vec2 R2(vec2 v,float a){float c=cos(a),s=sin(a);return vec2(c*v.x-s*v.y,s*v.x+c*v.y);}`;
  const HEAD = `float k=aA.x,u=aA.y,sd=aA.z,w=aA.w,ph=iA.x,am=iA.y,bd=iA.z,act=iA.w,ex=iB.w; vec3 pv=aP; vK=vec4(k,u,uv.x,uv.y); vTint=iB.rgb; vOb=position; vGlow=aG; vExt=ex; vHurt=vec4(iW.xyz,fract(iW.w));`;
  const SWAY = (a = '1.') => `if(k==8.){ float q=u*u*${a}; dP+=q*vec3(.03*sin(ph*.3+sd*2.+w*4.),.05*sin(ph*.23+sd+u*2.+w*7.),.05*cos(ph*.27+sd*1.7+u*2.+w*5.)); }`;
  const RIPPLE = `if(k==1.){ dP.z+=(sin(ph*1.2+dP.x*14.-dP.y*6.)*.035*u*u+cos(ph*.7+dP.x*9.)*.012*u)*w; }`;
  const ANIM = {
    FISH: `
float fl=max(0.,-ex); ex=max(0.,ex);
if(fl>0.){ if(k==1.){ dP.y*=1.+fl*u*uFl.y*.3; dP.z+=fl*u*.012*sin(ph*3.+dP.x*34.); }
 else if(k==0.||k==3.){ float hd=.5-uFl.x,g=smoothstep(uFl.x+hd*.27,uFl.x+hd*.04,dP.x)*smoothstep(uFl.x-hd*.05,uFl.x+hd*.02,dP.x); dP.z*=1.+fl*uFl.y*g*.62; dP.y*=1.+fl*uFl.y*g*.07; dN.x+=fl*g*.6; if(dP.y<0.) dP.y*=1.+fl*uFl.y*.16*smoothstep(uFl.x-hd*.1,uFl.x+hd*.2,dP.x)*smoothstep(uFl.x+hd*.8,uFl.x+hd*.35,dP.x); } }
if(k==3.){ vec3 q=dP-pv; float a=min(w+act*uX.x,1.15),f=max(0.,q.x); q.y-=f*tan(a); q.x-=f*(1.-cos(a)); dP=pv+q; dP.x+=act*u*uX.z; dN.xy=R2(dN.xy,-a*u*.7); }
if(k==10.){ dP+=u*ex*(pv*1.25-vec3(-length(pv)*.95,pv.yz*.2)); }
float inf=1.+ex*uX.y*exp(-pow((dP.x-.13)/.3,2.));
if(k==2.){ pv.yz*=inf; vec3 q=dP-aP; float a=sin(ph*.8+sd*.6)*.34*w*(.55+.45*am)+.08+fl*.5; q.xz=R2(q.xz,sd*a); q.yz=R2(q.yz,sd*sin(ph*.8+1.2)*.22*w); q.z+=sin(ph*1.4-u*3.)*u*u*.02*w; dP=pv+q; dN.xz=R2(dN.xz,sd*a); }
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
float np=1.-step(.5,aP.y),pl=.5+.5*sin(ph-min(u,1.)*.8); if(k==7.){ dP.xz*=1.-.2*pl*u*u; dP.y-=.07*pl*u*u; }
if(k==6.){ float r0=(.5+.5*sin(ph-.8))*np; dP.xz*=1.-.2*r0*step(.2,length(dP.xz)); dP.y-=.07*r0-u*.08*sin(ph-1.6-u*2.); dP.x+=(sin(ph*.35-u*4.+sd)*.09*u+bd*u*u*.3)*min(w,1.8); dP.z+=cos(ph*.31-u*3.6+sd*1.7)*.09*u*min(w,1.8); }`,
    CLIONE: `if(k==2.){ vec3 q=dP-pv; float a=sin(ph)*1.05; q.yz=R2(q.yz,sd*a); dP=pv+q; }`,
    HOVER: `${SWAY('w')} ${RIPPLE} if(k==2.){ vec3 q=dP-pv; q.xz=R2(q.xz,sd*sin(ph*2.)*.5); dP=pv+q; } if(k==6.) dP.x+=sin(ph*.25)*u*.12; dP.z+=bd*.05*dP.x;`,
    SNAIL: `${SWAY('w')} if(k==1.){ dP.y+=u*(.02+act*.09)*sin(ph*1.2-dP.x*13.); dP.z*=1.+act*.3*u; }`,
    CLAM: `if(k==5.){ float c=.06*sin(ph*.2)+act*.8; dP.z*=1.-c*u; dP.y+=.02*act*u; }`,
    ANEM: `if(k==6.){ float q=u*u; dP.x+=(sin(ph*.35+sd*2.+u*1.5)+.6*uFlow*sin(ph*.2))*.055*q; dP.z+=cos(ph*.3+sd*3.+u*1.7)*.05*q; dP.xz*=1.-act*.55*u; dP.y-=act*.05*u; } dP*=1.-ex*.45;`,
    /* living coral. ex: how far the polyps have withdrawn · am: hue of this colony · bd: 0 healthy … 1 bleached … 2 overgrown · act: sweeper tentacles */
    CORAL: `
float op=clamp(ex,0.,1.); vK.y=am; vExt=bd;
if(k==5.){ vec3 o=dP-pv; dP=pv+o*(1.-op*w+.012*sin(ph*.3+sd)*(1.-op)); }
if(k==6.){ vec3 o=dP-pv; float q=u*u,sp=step(.86,fract(sd*3.7))*act; o*=(1.-op*.84)*(1.+sp*1.5); float L=w*(1.-op*.8)*(1.+sp*.8);
 o.x+=L*q*(.17*sin(ph*.35+sd+u*1.5)+.12*(.4+uFlow)*sin(ph*.21+pv.x*5.+u)); o.z+=L*q*(.16*cos(ph*.3+sd*1.3+u*1.7)+.05*uFlow*cos(ph*.19+pv.z*5.)); dP=pv+o; }
if(k==7.||k==8.){ vec3 ax=vec3(cos(w)*cos(sd),sin(w),cos(w)*sin(sd)); float id=fract(sin(dot(pv,vec3(127.1,311.7,74.7)))*43758.5453); vec3 sw=vec3(sin(ph*.31+pv.x*7.+id*2.),.25*sin(ph*.27+id*6.),cos(ph*.28+pv.z*7.+id*2.))*uX.w*.2*(.5+.6*uFlow)*(1.-op);
 if(k==8.) dP+=sw*u*u-ax*op*uX.w*.88*u;
 else { vec3 o=dP-pv; float h=dot(o,ax); vec3 r=o-ax*h; float pl=uX.y>0.?pow(.5+.5*sin(ph*uX.y+id*6.283),1.6)*.82:0.,c=max(op,pl),l=length(r); r*=1.-c*(.86-.2*u); h+=l*c*.95+l*.1*sin(ph*.5+id*9.+u*2.)*(1.-c); dP=pv+(r+ax*h)*(1.-op*.8)+sw-ax*op*uX.w*.88; } }
dP*=1.-op*uX.z; { float H=max(0.,dP.y); dP.x+=uX.x*H*H*(.45*sin(ph*.23+dP.y*1.4)+.4*uFlow*(.6+.5*sin(ph*.15))); dP.z+=uX.x*H*H*.35*cos(ph*.2+dP.y*1.7); }`,
    STAR: `if(k==6.){ vec2 tg=vec2(-sin(sd),cos(sd)); dP.xz+=tg*uX.x*.1*u*sin(ph*.5+w*1.8-u*4.); dP.y+=.016*u*(1.+sin(ph*.4+w*2.-u*3.)); }`,
    STALK: `
float bu=(k==5.)?1.:u; dP.x+=(sin(ph*.22+dP.y*2.)*.05+uFlow*.03)*bu*bu+act*.22*bu*bu*bu; dP.z+=cos(ph*.19+dP.y*2.4)*.05*bu*bu;
if(k==5.){ dP.z=(dP.z-pv.z)*(1.35-act*1.1); } dP.y-=(1.-ex)*1.02; dP.y=max(dP.y,-.08);`,
    RAY: `
if(k==13.){ dP.z+=(u*u*.09*sin(ph*.45-u*3.)+bd*u*u*.12); dP.y+=sin(ph*.4-u*2.)*.02*u; }
else if(k==0.){ float a=am*mix(1.05,1.7,uX.x)*pow(u,mix(1.7,1.55,uX.x)),g=ph-(.5-dP.x)*mix(8.,2.2,uX.x); dP.y+=a*sin(g); dN.z-=w*a*2.6*sin(g); dN=normalize(dN); }`,
    TURTLE: `${SWAY('w')} if(k==4.){ vec3 q=dP-pv; float f=step(w,.25),a=mix(.28*sin(ph+.6),.82*sin(ph-u*.5)*am,f)*(.6+.5*u); q.yz=R2(q.yz,sd*a); q.xz=R2(q.xz,sd*mix(.1,.22,f)*cos(ph)*am); dP=pv+q; dN.yz=R2(dN.yz,sd*a); }`,
  };
  const NOISE = A.GLSL_NOISE = `float h31(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float n3(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fb(vec3 p){ return n3(p)*.5+n3(p*2.1+3.)*.27+n3(p*4.3+7.)*.15+n3(p*8.7+1.)*.08; }
vec4 n3d(vec3 x){ vec3 i=floor(x),f=fract(x),u=f*f*(3.-2.*f),d=6.*f*(1.-f); float a=h31(i),b=h31(i+vec3(1,0,0)),c=h31(i+vec3(0,1,0)),e=h31(i+vec3(1,1,0)),g=h31(i+vec3(0,0,1)),h=h31(i+vec3(1,0,1)),k=h31(i+vec3(0,1,1)),l=h31(i+vec3(1,1,1));
 float k1=b-a,k2=c-a,k3=g-a,k4=a-b-c+e,k5=a-c-g+k,k6=a-b-g+h,k7=-a+b+c-e+g-h-k+l; return vec4(a+k1*u.x+k2*u.y+k3*u.z+k4*u.x*u.y+k5*u.y*u.z+k6*u.z*u.x+k7*u.x*u.y*u.z,d*(vec3(k1,k2,k3)+u.yzx*vec3(k4,k5,k6)+u.zxy*vec3(k6,k4,k5)+k7*u.yzx*u.zxy)); }
vec4 fbd(vec3 p){ vec4 a=n3d(p)*.5,b=n3d(p*2.1+3.)*.27,c=n3d(p*4.3+7.)*.15,d=n3d(p*8.7+1.)*.08; return vec4(a.x+b.x+c.x+d.x,a.yzw+b.yzw*2.1+c.yzw*4.3+d.yzw*8.7); }
vec3 cG=vec3(0.);
vec2 cel(vec3 p){ vec3 i=floor(p),f=fract(p); float a=9.,b=9.; for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){ vec3 g=vec3(x,y,z),q=g+vec3(h31(i+g),h31(i+g+31.),h31(i+g+57.))-f; float d=dot(q,q); if(d<a){ b=a; a=d; cG=-q; } else if(d<b) b=d; } vec2 r=sqrt(vec2(a,b)); cG/=max(r.x,1e-3); return r; }
`, BUMP = A.GLSL_BUMP = `vec3 bump(vec3 n,float h,float k){ vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition),r1=cross(py,n),r2=cross(n,px); float det=dot(px,r1); vec3 g=sign(det)*(dFdx(h)*r1+dFdy(h)*r2); return normalize(abs(det)*n-k*g); }
/* G: gradient of the height field in the space of q, a varying that runs over the surface */
vec3 bumpG(vec3 n,vec3 G,vec3 q,float k){ vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition),r1=cross(py,n),r2=cross(n,px); float det=dot(px,r1); vec3 g=sign(det)*(dot(G,dFdx(q))*r1+dot(G,dFdy(q))*r2); return normalize(abs(det)*n-k*g); }`;
  const FRAG = {
    pars: `varying vec4 vK; varying vec3 vTint,vOb; varying float vGlow,vExt; varying vec4 vHurt; uniform vec3 uSSS; uniform vec4 uSh,uRay,uDet; uniform float uFlash,uHasEm,uMode,uFinA; uniform sampler2D uEm,uTA,uTN;
float fRay=0.,fH=0.,dRough=0.,dAO=1.,dSil=0.; vec3 dG=vec3(0.); float dSl=0.,dSk=0.; uniform float uF0;
vec3 hue(float h){ return .5+.5*cos(6.2831*(h+vec3(0.,.33,.67))); }
${NOISE}${BUMP}`,
    /* uMode: 1 baked fish skin · 2 fish fins (procedural rays) · 0 vertex colour + procedural tissue · 3 plain texture */
    map: `float isEye=step(8.5,vK.x)*step(vK.x,9.5); float isT=step(-.5,vK.z)*(1.-isEye); vec4 tn=vec4(.5,.5,.4,1.);
if(isT>.5&&uMode>.5){
 if(uMode<1.5){ vec4 tx=texture2D(uTA,vK.zw); diffuseColor.rgb*=pow(tx.rgb,vec3(2.2)); dSil=tx.a; tn=texture2D(uTN,vK.zw); dAO=tn.a; }
 else if(uMode<2.5){
  vec4 tx=texture2D(uTA,vK.zw); diffuseColor*=tx; float qx=vK.z*4.,c=floor(qx),s=(qx-c-.04)/.92,r=(vK.w-.02)/.96; float N=c<.5?uRay.x:c<1.5?uRay.y:c<2.5?uRay.z:uRay.w;
  if(N>.5){
   float q=s*N,f=fract(q)-.5,fw=fwidth(q)*.9+1e-4,b1=smoothstep(.34,.72,r),b2=smoothstep(.66,.95,r),d=abs(abs(abs(f)-b1*.235)-b2*.105),w=mix(.105,.026,smoothstep(0.,.85,r))*(.8+.4*h31(vec3(floor(q),c,7.)));
   float ray=1.-smoothstep(w-fw*.5,w+fw,d); ray=mix(ray,.3,smoothstep(.35,1.1,fw)); float vis=1.-smoothstep(.25,.8,fw);
   float jr=r*22.+h31(vec3(floor(q),c,1.))*3.,jt=smoothstep(.16,.02,abs(fract(jr)-.5))*smoothstep(.2,.4,r)*(1.-smoothstep(.12,.4,fwidth(jr)));
   fRay=ray; fH=(1.-smoothstep(0.,w*1.8+fw,d))*(1.-smoothstep(.08,.35,fw)); float mem=n3(vec3(s*N*1.7,r*13.,c*7.))*.6+n3(vec3(s*N*5.,r*41.,c*3.))*.4;
   diffuseColor.rgb*=mix(.82+.36*mem,mix(1.05,.7,step(.9,uFinA)*.6),ray*.7*(1.-.45*smoothstep(.1,.5,fw)))*(1.-jt*ray*.22)*(.9+.2*h31(vec3(floor(q),c,2.))); diffuseColor.a=clamp(diffuseColor.a*mix(.5+.26*mem,1.15,max(ray*.85,1.-smoothstep(.0,.24,r))),0.,1.);
   float ed=1.-(.012*pow(abs(f)*2.,2.)+.03*n3(vec3(s*N*.45,c,3.))+.05*pow(n3(vec3(s*N*1.3,c,9.)),5.)); diffuseColor.a*=1.-smoothstep(ed-.02,ed+.004+fwidth(r),r); diffuseColor.a*=mix(1.,smoothstep(0.,.07,r)+.55,step(uFinA,.9)); if(uFinA<.9) diffuseColor.a*=mix(.9,1.,vis);
  } }
 else { vec4 tx=texture2D(uTA,vK.zw); diffuseColor*=tx; }
}
if(isT<.5&&isEye<.5) diffuseColor.a*=clamp(vK.w,0.,1.);
if(uDet.x>.5&&isEye<.5){ vec3 p=vOb*uDet.y; float fwp=length(fwidth(p)),dT=vK.z<-2.5?2.:uDet.x;
 if(dT<1.5){ vec2 c=cel(p*2.7); float vp=1.-smoothstep(.35,1.1,fwp*2.7),pit=smoothstep(.24,.06,c.x)*vp,bl=smoothstep(.55,.72,fb(p*1.6+9.)); vec4 nd=fbd(p*.5),md=n3d(p*7.5),xd=n3d(p*19.); float n=nd.x,mi=md.x*.7+xd.x*.3; dG=(nd.yzw*.3+md.yzw*.9*(1.-smoothstep(.1,.4,fwp))+xd.yzw*1.3*(1.-smoothstep(.04,.16,fwp))+cG*step(.06,c.x)*step(c.x,.24)*2.4*vp)*uDet.z; diffuseColor.rgb*=1.+uDet.w*((n-.5)*1.1+(mi-.5)*.26-pit*.12); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.66,.6,.58),bl*.45*uDet.w); dRough=(n-.5)*.35+pit*.12+(mi-.5)*.1; vec2 cp=cel(p*5.3+7.); float cv=1.-smoothstep(.35,1.1,fwp*5.3),cw=smoothstep(.34,.6,fb(p*.55+3.)); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.5,.36,.34),smoothstep(.3,.1,cp.x)*cv*cw*.75*uDet.w); diffuseColor.rgb=mix(diffuseColor.rgb,min(diffuseColor.rgb*1.7+.05,1.),smoothstep(.2,.08,cel(p*7.1+31.).x)*cv*(1.-cw)*.5*uDet.w); }
 else if(dT<2.5){ vec2 c=cel(p*3.6); float vp=1.-smoothstep(.4,1.2,fwp*3.6); vec4 nd=fbd(p*.8),md=n3d(p*8.); float n=nd.x; dG=(nd.yzw*.88+md.yzw*.8*(1.-smoothstep(.1,.4,fwp))-cG*smoothstep(.55,.3,c.x)*smoothstep(.0,.2,c.x)*1.25*vp)*uDet.z; float ch=smoothstep(.36,.14,c.x)*vp; vec2 c2=cel(p*8.7+4.); float v2=1.-smoothstep(.3,1.,fwp*8.7),c3=smoothstep(.3,.16,c2.x)*v2; diffuseColor.rgb*=1.+uDet.w*((n-.5)*1.3+(md.x-.5)*.3); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.62,.42,.36),clamp(ch*.5+c3*.42,0.,.8)*uDet.w); diffuseColor.rgb*=1.+.14*uDet.w*smoothstep(.62,.8,md.x)*(1.-c3); dRough=(n-.5)*.25+(md.x-.5)*.12; }
 else if(dT<3.5){ float n=fb(p*.5),q=vK.y*230.+n*3.,l=(sin(q)*.6+sin(q*.37+1.)*.4)*(1.-smoothstep(1.,3.,fwidth(q))); vec4 md=n3d(p*9.); dG=(fbd(p*.5).yzw*.45+md.yzw*.35*(1.-smoothstep(.1,.35,fwp)))*uDet.z; float qf=1.-smoothstep(1.2,3.2,fwidth(q)); dSl=q; dSk=.00055*qf; diffuseColor.rgb*=1.+uDet.w*(l*.09+(n-.5)*1.+(md.x-.5)*.18); dRough=(n-.5)*.35; }
 else if(dT<4.5){ vec2 c=cel(p*1.3); float e=smoothstep(.02,.16,c.y-c.x); vec4 nd=fbd(p),md=n3d(p*9.); float n=nd.x; dG=(nd.yzw*.5+md.yzw*.5*(1.-smoothstep(.1,.4,fwp))-cG*smoothstep(.25,.6,c.x)*1.1)*uDet.z; diffuseColor.rgb*=mix(1.-.45*uDet.w,1.+.2*(n-.5),e); dRough=(1.-e)*.25+(n-.5)*.2; }
 else { vec4 nd=fbd(p),md=n3d(p*11.); float n=nd.x*.8+md.x*.2; dG=(nd.yzw+md.yzw*.6*(1.-smoothstep(.1,.35,fwp)))*uDet.z; diffuseColor.rgb*=1.+uDet.w*(n-.5); }
 float dk=vK.z<-1.5&&vK.z>-2.5?.2:1.; dG*=uDet.y*(1.-smoothstep(.5,1.6,fwp))*dk; dRough*=dk; }`,
    color: `diffuseColor.rgb*=vTint; bool cmp=vK.z>4.; float eR=length(vK.zw);
if(isEye>.5&&cmp){ vec2 q=(vK.zw-8.)*15.,r=vec2(1.,1.732),a=mod(q,r)-r*.5,b=mod(q-r*.5,r)-r*.5,g=dot(a,a)<dot(b,b)?a:b; float d=length(g),fw=fwidth(q.x),lens=mix(smoothstep(.56,.2,d),.6,smoothstep(.3,.9,fw)); float pp=exp(-dot(q,q)*.05)+exp(-dot(q-vec2(6.,1.),q-vec2(6.,1.))*.16)*.7; diffuseColor.rgb=vColor*(.45+.75*lens)*(1.-.75*min(pp,1.)); diffuseColor.a=1.; eR=0.; }
else if(isEye>.5){ float an=atan(vK.w,vK.z),fw=fwidth(eR)+.004,pu=.37+.035*pow(max(0.,cos(an)),6.); float fib=n3(vec3(cos(an)*7.,sin(an)*7.,eR*2.5))*.5+n3(vec3(cos(an)*22.,sin(an)*22.,eR*3.))*.5;
 float fl=n3(vec3(vK.zw*26.,2.)),bz=n3(vec3(vK.zw*7.,5.)); vec3 vc=mix(vec3(dot(vColor,vec3(.3,.59,.11))),vColor,.82); float lid=smoothstep(-.35,.62,vK.w+.12*bz);
 vec3 ir=vc*mix(1.05,.5,smoothstep(.4,.74,eR))*(.5+.85*fib)*(.75+.5*bz); ir=mix(ir,ir*.22,lid*.8); ir+=vc*smoothstep(.72,.86,fl)*.5*(1.-lid); ir=mix(vc*.5+vec3(.34,.27,.12),ir,smoothstep(pu+.008,pu+.045,eR)); ir=mix(ir,vc*.05,smoothstep(.62,.8,eR)); diffuseColor.rgb=mix(vec3(.0025,.0035,.005),ir,smoothstep(pu-fw,pu+fw,eR)); diffuseColor.a=1.; }
if(uFlash>0.&&isEye<.5){ float f=sin(vOb.x*26.-uTime*(1.5+vExt*7.)+sin(vOb.z*18.)*1.5); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.35,.2,.5)+vec3(.12,.0,.05),smoothstep(.1,.6,f)*uFlash); }
diffuseColor.rgb*=mix(.35,1.,dAO);
/* vHurt: x wounds · y sickness · z which (1 fungus 2 white spot 3 bacterial 4 cast-off shell) · w seed */
if(vHurt.x+vHurt.y+vHurt.z>.02&&isEye<.5){ float sd=vHurt.w*37.,wd=vHurt.x,il=vHurt.y;
 if(vHurt.z>3.5){ float g=dot(diffuseColor.rgb,vec3(.35,.5,.15)); diffuseColor.rgb=mix(vec3(g),vec3(.86,.74,.56),.5)*(.75+.5*n3(vOb*30.)); dRough=.3; }
 else { bool fin=uMode>1.5&&uMode<2.5; if(fin&&wd>.02){ float q=vK.z*4.,c=floor(q),s=q-c,r=(vK.w-.02)/.96,t=n3(vec3(s*6.,c*3.+sd,1.))*.62+n3(vec3(s*21.,c*3.+sd,4.))*.38,cut=1.-min(1.,wd*1.25)*.85*smoothstep(.34,.66,t); diffuseColor.a*=1.-smoothstep(cut-.02,cut+.012+fwidth(r),r); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.5,.07,.06),smoothstep(cut-.2,cut,r)*min(1.,wd*1.6)*.75); }
  float a=n3(vOb*vec3(7.,11.,3.)+sd),b=n3(vOb*vec3(26.,40.,14.)+sd*2.),m=a*.72+b*.28;
  if(!fin&&wd>.02){ float th=mix(.86,.52,min(1.,wd*1.15)),raw=smoothstep(th,th+.05,m),rim=smoothstep(th-.05,th,m)*(1.-raw),st=smoothstep(.62,.72,n3(vec3(vOb.x*5.+vOb.y*9.,vOb.y*52.-vOb.x*30.,sd))); vec3 flesh=mix(vec3(.62,.13,.1),vec3(.86,.45,.38),b); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.8,.72,.66),(rim*.8+st*.35*min(1.,wd*1.6))); diffuseColor.rgb=mix(diffuseColor.rgb,flesh,raw*.9); dRough-=raw*.25; }
  if(il>.02){ if(vHurt.z>1.5&&vHurt.z<2.5){ vec3 p=vOb*30.+sd; vec2 c=cel(p); float on=step(1.-min(1.,il*1.15)*.75,n3(floor(p*.5)*3.7+sd)),fp=length(fwidth(p)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.93,.95,.92),smoothstep(.34+fp*.2,.2,c.x)*on*(1.-smoothstep(.8,2.2,fp))); diffuseColor.a=max(diffuseColor.a,smoothstep(.3,.2,c.x)*on); }
   else if(vHurt.z<1.5){ float f=smoothstep(mix(.8,.5,il),mix(.86,.6,il),m); f*=.6+.6*n3(vOb*90.+sd); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.88,.84),clamp(f,0.,1.)*.92); if(fin) diffuseColor.a=max(diffuseColor.a,f*.8); }
   else { float f=smoothstep(mix(.8,.5,il),mix(.88,.62,il),m); diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.5,.05,.05),vec3(.78,.66,.4),smoothstep(.5,.8,b)),f*.8); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.33))),il*.3); } }
 } }`,
    rough: `if(isEye>.5) roughnessFactor=.05; else if(uMode>.5&&uMode<1.5&&isT>.5) roughnessFactor=clamp(roughnessFactor*(tn.b*2.),.08,1.); else if(uMode>1.5&&uMode<2.5) roughnessFactor=.62; roughnessFactor=clamp(roughnessFactor+dRough,.06,1.);`,
    normal: `if(isEye<.5){ if(uMode>.5&&uMode<1.5&&isT>.5){ vec3 e0=dFdx(-vViewPosition),e1=dFdy(-vViewPosition); vec2 s0=dFdx(vK.zw),s1=dFdy(vK.zw); vec3 a1=cross(e1,normal),a0=cross(normal,e0),T=a1*s0.x+a0*s1.x,B2=a1*s0.y+a0*s1.y; float dt=max(dot(T,T),dot(B2,B2)),sc=dt==0.?0.:inversesqrt(dt); vec2 nm=(tn.xy*2.-1.)*1.35; normal=normalize(T*nm.x*sc+B2*nm.y*sc+normal); }
 else if(uMode>1.5&&uMode<2.5) normal=bump(normal,fH,.0007); if(uDet.x>.5){ normal=bumpG(normal,dG,vOb,.02); if(dSk>0.) normal=bump(normal,sin(dSl)*.6+sin(dSl*.37+1.)*.8,dSk); } }`,
    emis: `totalEmissiveRadiance+=diffuseColor.rgb*vGlow*(uGlow*.85+.12)*(1.+vExt*uSh.w);
if(uHasEm>.5&&isT>.5) totalEmissiveRadiance+=texture2D(uEm,vK.zw).rgb*(uGlow*2.1+.25);
if(uMode>1.5&&uMode<2.5) totalEmissiveRadiance+=diffuseColor.rgb*(1.-fRay*.55)*.34*uDay*depthDim(vWP.y);
if(abs(vK.x-11.)<.4){ totalEmissiveRadiance+=hue(vK.y*3.2-uTime*.55+vK.x)*pow(.5+.5*sin(vK.y*70.-uTime*9.),2.)*(.5+uGlow*1.6); }`,
    end: `{ float nv=saturate(dot(normal,normalize(vViewPosition))); float rim=pow(1.-nv,2.6); vec3 amb=waterCol(vWP.y)*.9+.1*uDay;
 outgoingLight+=uSSS*rim*(.25+.5*uDay)*depthDim(vWP.y);
 if(uSh.x>0.){ vec3 ir=hue(nv*1.15+vOb.x*.7+vOb.y*1.5); outgoingLight+=ir*uSh.x*(.03+.22*rim)*(.2+.8*uDay)*(.4+diffuseColor.rgb)*depthDim(vWP.y)*(1.-isEye); }
 outgoingLight+=amb*rim*.08*(.15+uDay)*(1.-isEye*.6); if(isEye>.5){ vec3 hl=normalize((viewMatrix*vec4(.22,.9,.55,0.)).xyz+vec3(0.,.1,1.05)); outgoingLight+=vec3(1.6)*smoothstep(.985,.994,dot(normal,hl))*(.15+.85*uDay)+vec3(.10,.16,.2)*pow(saturate(normal.y*.7+.3),3.)*(.1+uDay); } outgoingLight*=mix(.55,1.,dAO); }`,
  };

  /* coral skin: 6 porous walls dotted with corallites · 7 winding ridges with septa · 8 a honeycomb of cups */
  const CFRAG = {
    pars: `varying vec4 vK; varying vec3 vTint,vOb; varying float vGlow,vExt; uniform vec3 uSSS,uC2; uniform vec4 uSh,uDet,uPx; uniform float uF0; float dRough=0.,dAO=1.,dSil=0.,cGl=1.; vec3 dG=vec3(0.);
vec3 hue(float h){ return .5+.5*cos(6.2831*(h+vec3(0.,.33,.67))); }
vec3 hrot(vec3 c,float a){ const vec3 k=vec3(.57735); float s=sin(a),q=cos(a); return max(vec3(0.),c*q+cross(k,c)*s+k*dot(k,c)*(1.-q)); }
${NOISE}${BUMP}
/* integer hash: the sculptor in models-coral.js folds the very same cells into real relief */
vec3 cW=vec3(0.),cU=vec3(0.);
uvec3 pcg(uvec3 v){ v=v*1664525u+1013904223u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; v^=v>>16u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; return v; }
vec3 sd3(ivec3 i){ return vec3(pcg(uvec3(i+4096))&0xffffu)/65535.; }
float sed(vec3 p){ ivec3 I=ivec3(floor(p)); vec3 f=fract(p),ra=vec3(9.); float d1=99.; for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){ ivec3 g=ivec3(x,y,z); vec3 r=vec3(g)+sd3(I+g)-f; float d=dot(r,r); if(d<d1){ d1=d; ra=r; } } d1=sqrt(d1); cG=-ra/max(d1,1e-3); return d1; }
/* waves of one length from all sides: their zero lines wind over the dome like the ridges of a brain coral. x: value, yzw: slope */
const vec4 WV[13]=vec4[13](vec4(0.9993,0.0385,0.,0.),vec4(-0.7324,0.1154,0.671,2.683),vec4(0.0858,0.1923,-0.9776,2.909),vec4(0.586,0.2692,0.7643,0.678),vec4(-0.9238,0.3462,-0.1634,2.273),vec4(0.7645,0.4231,-0.4863,1.411),vec4(-0.2248,0.5,0.8363,4.375),vec4(-0.3765,0.5769,-0.7249,4.882),vec4(0.7107,0.6538,0.2596,2.932),vec4(-0.631,0.7308,0.2605,4.808),vec4(0.2499,0.8077,-0.534,4.227),vec4(0.1396,0.8846,0.4449,1.189),vec4(-0.2376,0.9615,-0.1377,1.977));
vec4 lab(vec3 p){ vec4 r=vec4(0.); for(int i=0;i<13;i++){ float a=dot(WV[i].xyz,p)+WV[i].w; r+=vec4(cos(a),-sin(a)*WV[i].xyz); } return r; }
/* x: distance to the polyp, y: to the nearest wall */
vec2 vor(vec3 p){ ivec3 I=ivec3(floor(p)),ca=ivec3(0); vec3 f=fract(p),ra=vec3(9.); float d1=99.,w=9.;
 for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){ ivec3 g=ivec3(x,y,z); vec3 h=sd3(I+g),r=vec3(g)+h-f; float d=dot(r,r); if(d<d1){ d1=d; ra=r; ca=g; } }
 for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){ ivec3 g=ca+ivec3(x,y,z); vec3 h=sd3(I+g),r=vec3(g)+h-f,q=r-ra; float l=length(q); if(l>.01){ float e=dot(.5*(ra+r),q/l); if(e<w){ w=e; cW=q/l; } } }
 d1=sqrt(d1); cG=-ra/max(d1,1e-3); return vec2(d1,w); }`,
    map: `float isEye=0.; bool skl=vK.z>-1.5; vec3 cA=diffuseColor.rgb; float bl=clamp(vExt,0.,1.),dd=clamp(vExt-1.,0.,1.),shd=1.;
cA*=vTint; vec3 cB=uC2;
if(skl){ vec3 q=vOb*uDet.y; float fw=length(fwidth(q));
 if(uDet.x<6.5){ vec2 c=vec2(sed(q),0.); float v=1.-smoothstep(.4,1.2,fw),pit=smoothstep(.27,.1,c.x)*v,rg=smoothstep(.2,.32,c.x)*smoothstep(.56,.38,c.x)*v; vec4 md=n3d(q*2.7),xd=n3d(q*7.3); float v2=1.-smoothstep(.12,.42,fw),v3=1.-smoothstep(.05,.17,fw);
  dG=cG*(smoothstep(.12,.24,c.x)*smoothstep(.36,.28,c.x)*2.2-smoothstep(.38,.46,c.x)*smoothstep(.62,.5,c.x)*1.3)*v+md.yzw*.55*v2+xd.yzw*1.1*v3; shd=1.+uDet.w*((md.x-.5)*.35*v2+(xd.x-.5)*.35*v3+rg*.28-pit*.3)+.1*(fb(q*.14)-.5); cA=mix(cA,cB,pit*.8*uDet.w); dAO=1.-pit*.35; cGl=1.+pit*.8; dRough=(md.x-.5)*.2; }
 else { vec3 no=normalize(cross(dFdx(vOb),dFdy(vOb)));
  if(uDet.x<7.5){ vec4 lb=lab(q); float gl=max(length(lb.yzw),1.1); cW=-lb.yzw/gl*sign(lb.x); vec2 c=vec2(sed(q*.42)/.42,abs(lb.x)/gl); float ww=uPx.w,fv=1.-smoothstep(.8,2.4,fw),wl=1.-smoothstep(ww*.35,ww,c.y),gr=(1.-smoothstep(.05,.26,c.y))*uPx.z; vec3 t=normalize(cross(no,cW)+1e-4); float s=dot(cG*c.x,t)*uPx.y,sv=(1.-smoothstep(.6,1.9,fwidth(s)))*fv,ln=(.5+.5*cos(s))*sv,sl=smoothstep(ww*.15,ww*.5,c.y)*smoothstep(ww*1.3,ww*.75,c.y); vec4 xd=n3d(q*9.);
   dG=cW*(sl*1.3-smoothstep(.0,.08,c.y)*smoothstep(.3,.16,c.y)*1.3*uPx.z)*fv-t*sin(s)*1.5*sv*smoothstep(ww*1.7,ww*.8,c.y)+xd.yzw*.35*(1.-smoothstep(.05,.16,fw)); cA=mix(cB,cA,mix(.55,wl,fv)); cA=mix(cA,cA*1.25+.03,smoothstep(ww*.7,ww*.2,c.y)*fv*(1.-gr)*.7); cA=mix(cA,cA*.68,gr*fv);
   shd=1.+uDet.w*((ln-.45*sv)*.85*smoothstep(ww*1.8,ww*.9,c.y)+(xd.x-.5)*.2); dAO=1.-.45*(1.-wl)*fv; cGl=mix(2.1,1.,wl); }
  else { vec2 c=vor(q); vec3 g1=cG; float e=c.y,v=1.-smoothstep(.35,1.1,fw); vec3 uu=normalize(cross(no,vec3(.31,.91,.27))),ww=cross(no,uu); float an=atan(dot(g1,ww),dot(g1,uu)),sv=(1.-smoothstep(.5,1.7,fwidth(an*uPx.y)))*smoothstep(.06,.16,c.x)*v,ln=(.5+.5*cos(an*uPx.y))*sv; vec4 xd=n3d(q*9.); vec3 ta=cross(no,g1);
   { float wl=1.-smoothstep(.03,uPx.w,e),mo=smoothstep(.2,.07,c.x)*v; dG=cW*smoothstep(uPx.w*1.2,.04,e)*2.6*v*smoothstep(.0,.05,e)-g1*mo*1.1-ta*sin(an*uPx.y)*.85*sv; cA=mix(cB,cA,mix(.5,wl,v)); cA=mix(cA,cA*1.3+.03,smoothstep(.09,.02,e)*v*uPx.z); cA=mix(cA,cB*.5,mo*.7); shd=1.+uDet.w*(ln-.45*sv)*.6; dAO=1.-.42*(1.-wl)*v*smoothstep(.5,.1,c.x); cGl=1.+(1.-wl)*1.4; }
   dG+=xd.yzw*.35*(1.-smoothstep(.05,.16,fw)); shd+=(xd.x-.5)*.16; } }
 dG*=uDet.y*uDet.z*(1.-smoothstep(.6,1.8,fw)); }
else { vec3 q=vOb*46.; float fw=length(fwidth(q)); vec4 a=n3d(q),b=n3d(q*3.3); float v=1.-smoothstep(.3,1.,fw); shd=1.+((a.x-.5)*.26+(b.x-.5)*.2)*v; dG=(a.yzw*.1+b.yzw*.12)*46.*v; }
diffuseColor.rgb=cA*shd;`,
    /* painted colour is in by now: turn the hue of this colony, then
       bleached tissue goes clear and the white bone shines through; a dead one is soon furred with algae */
    color: `{ vec3 cC=diffuseColor.rgb; if(abs(vK.y)>.001){ cC=hrot(cC,vK.y); float mx=max(cC.r,max(cC.g,cC.b)),sa=(mx-min(cC.r,min(cC.g,cC.b)))/max(mx,1e-3); cC=(mx-(mx-cC)*min(1.,.84/max(sa,1e-3)))*mix(1.,.8,smoothstep(.6,1.,sa)); } float w0=fb(vOb*5.+2.),loc=bl>0.?smoothstep(w0*.75,w0*.75+.35,bl*1.12):0.; vec3 wh=vec3(.86,.83,.77)*(skl?1.:.96); cC=mix(cC,wh*shd*dAO,loc*(skl?.95:.86)); if(dd>0.){ float t0=fb(vOb*7.+9.),k0=smoothstep(t0*.8,t0*.8+.25,dd*1.1); cC=mix(cC,mix(vec3(.2,.21,.09),vec3(.33,.2,.13),fb(vOb*17.))*(.6+.8*n3(vOb*90.)),k0*.92); } cGl*=1.-loc; diffuseColor.rgb=cC; }`,
    rough: `roughnessFactor=clamp(roughnessFactor*(skl?1.:.62)+dRough+dd*.2,.12,1.);`,
    normal: `normal=bumpG(normal,dG,vOb,.02);`,
    emis: `totalEmissiveRadiance+=diffuseColor.rgb*vGlow*(uGlow*.85+.14)*cGl; totalEmissiveRadiance+=diffuseColor.rgb*(skl?.045:.11)*(1.-.5*bl)*uDay*depthDim(vWP.y);`,
    end: FRAG.end,
  };

  /* ───────── skin baker: painted albedo → scales, gill plate, lateral line, nostrils, pores as albedo + normal/rough/AO ───────── */
  const BAKE = `varying vec2 vUv; uniform sampler2D t; uniform vec4 uS,uE; uniform vec3 uSC,uSh; uniform vec4 uP; uniform vec2 uM; uniform float uShA,uSkin,uSl,uOut,uGr;
float h2(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
float fb(vec2 p){ return vn(p)*.5+vn(p*2.03+5.)*.26+vn(p*4.1+9.)*.15+vn(p*8.3+2.)*.09; }
float gs(float x,float s){ return exp(-x*x/(s*s)); }
vec2 wv(vec2 p){ vec2 i=floor(p),f=fract(p); float a=9.,b=9.; for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){ vec2 g=vec2(x,y),q=g+vec2(h2(i+g),h2(i+g+17.))-f; float d=dot(q,q); if(d<a){b=a;a=d;}else if(d<b)b=d; } return sqrt(vec2(a,b)); }
float edge,lat,sid,ao,ro,cen,plate,gillE; vec2 ctr; uniform float uTx,uSil;
/* imbricate scales: the forward scale lies on top; returns relief, sets edge/id */
float scale(vec2 p){ vec2 q=vec2(p.x*uS.x,p.y*uS.y); float bx=1e9,h=0.; edge=0.; sid=.5; cen=0.; ctr=p; float row=floor(q.y*2.);
 for(int j=-1;j<=2;j++){ float r=row+float(j),of=mod(r,2.)*.5; float cx0=floor(q.x-of); for(int i=-1;i<=1;i++){ vec2 c=vec2(cx0+float(i)+of,r*.5); vec2 d=q-c; float R=.66+.05*(h2(c)-.5),e=length(vec2(d.x*(d.x>0.?.94:1.1),d.y*1.12)); if(e<R&&c.x<bx){ bx=c.x; float u=(d.x+R)/(2.*R); h=u*.75+.25*sqrt(max(0.,1.-e*e/(R*R))); h+=.007*sin(atan(d.y,d.x+.75)*60.+h2(c)*5.)*smoothstep(.35,.7,u)*(.4+.6*h2(c+5.))+.004*sin(e*95.)*(1.-smoothstep(.5,.9,u))+(h2(c+9.)-.5)*(d.x*.5+d.y*.4)*.5; ctr=c/uS.xy; edge=smoothstep(R*.8,R*.99,e)*smoothstep(-.1,.25,d.x); cen=1.-smoothstep(.1,.62,length(d-vec2(.1,0.))); sid=h2(c+3.); } } } return h; }
float H(vec2 p){ float x=p.x,y=p.y,h=0.; ao=1.; ro=.5; lat=0.; plate=0.; float n=fb(p*vec2(90.*uP.z,60.*uP.w*2.));
 float dy=y-.56,gx=uP.x-(dy>0.?.95:.6)*dy*dy,gm=step(.001,uP.x); float gu=uP.x-.024,nb=y<.36?mix(uE.x+uE.z*1.9+.012,gu,smoothstep(.0,.36,y)):gx,jg=(vn(p*vec2(70.,34.))-.5)*.02*smoothstep(.4,.2,y); float beh=gm>.5?smoothstep(nb-.004+jg,nb+mix(.05,.014,smoothstep(.2,.4,y))+jg,x):smoothstep(uS.z-.05,uS.z+.03,x);
 float sm=uS.w*beh*(1.-smoothstep(.955,1.,x));
 if(uS.x>0.){ float s=scale(p); float cheek=(1.-beh)*smoothstep(uE.x*.6,uE.x+.05,x)*.32*uS.w; h+=s*(sm+cheek)*.62/uS.x*1.1; edge*=max(sm,cheek); cen*=sm; ro=mix(.5,mix(.4,.75,edge),sm); ao*=1.-.42*edge; } else { edge=0.; cen=0.; }
 if(gm>.5){ float vv=smoothstep(.29,.42,y)*(1.-smoothstep(.9,.985,y)); float pl=smoothstep(gx-.075,gx-.012,x)*(1.-smoothstep(gx-.005,gx+.003,x))*vv; plate=pl; gillE=gs(x-gx-.003,.011)*vv; h+=pl*.0062; ao*=1.-.55*gs(x-gx-.004,.005)*vv; h-=.0026*gs(x-gx-.005,.005)*vv; h+=.0009*gs(x-gx+.012,.004)*vv;
  float px=mix(uE.x,uP.x,.6)-.55*(y-.6)*(y-.6),pv=smoothstep(.3,.45,y)*(1.-smoothstep(.8,.92,y)); h-=.0022*gs(x-px,.0045)*pv; ao*=1.-.3*gs(x-px,.005)*pv; h+=.0014*gs(x-px+.012,.009)*pv;
  h+=.0004*sin((y-.52+(x-gx)*.9)*95.+vn(p*40.)*4.)*plate*smoothstep(gx-.06,gx-.02,x); h+=(fb(p*vec2(34.*uP.z,30.*uP.w))-.5)*.0042*(1.-beh); }
 if(uSl>.5) for(float i=0.;i<uSl;i++){ float sx=.2+i*(uSkin>1.5&&uSkin<2.5?.02:.017),c=x-sx-.05*(y-.5)*(y-.5)*4.+.012,m=uSkin>1.5&&uSkin<2.5?smoothstep(.36,.42,y)*(1.-smoothstep(.7,.76,y)):gs(y-.45,.05); h-=.005*gs(c,.0035)*m; h+=.002*gs(c+.007,.005)*m; ao*=1.-.75*gs(c,.0032)*m; }
 vec2 e=(p-uE.xy)/uE.zw; float er=length(e); h+=.0045*gs(er-1.22,.2)*step(uE.x,1.); ao*=1.-.55*gs(er-1.,.13); h-=.0012*gs(er-1.62,.12);
 vec2 no=(p-vec2(uE.x*.5,uE.y-.045))*vec2(uP.z,uP.w); float nr=min(length(no),length(no-vec2(.014,-.004)))/.0042; h-=.003*gs(nr,.8); h+=.0012*gs(nr-1.6,.6); ao*=1.-.7*gs(nr,.85);
 float jm=gs((x-uM.x*1.02)+.25*(y-.5)*(y-.5),.007)*smoothstep(.48,.54,y)*(1.-smoothstep(.62,.72,y)); h-=.0022*jm; ao*=1.-.3*jm;
 for(float i=0.;i<9.;i++){ vec2 c=vec2(mix(uE.x*.5,uE.x+.07,i/8.),uE.y+uE.w*1.75+.03*sin(i*.55)); float d=length((p-c)*vec2(uP.z,uP.w))/.0024; h-=.0007*gs(d,.8); ao*=1.-.25*gs(d,.8); }
 float ls=mix(.35,1.,step(.001,uS.x)); float ly=mix(uE.y<1.?.36:.42,.5,smoothstep(uP.x,.75,x)),ld=(y-ly)*uP.w; lat=ls*gs(ld,.0036)*beh*(1.-smoothstep(.95,.99,x)); float nx=uS.x>0.?uS.x:70.; h+=lat*.0011*(.5+.5*sin(x*nx*6.283)); ao*=1.-.38*lat*smoothstep(.2,.9,sin(x*nx*6.283));
 if(uSkin<.5){ h+=(n-.5)*.0011+.00028*sin((x+abs(y-.48)*.32)*150.)*beh*(1.-abs(y-.5)*1.2); ro=.42+.3*(n-.5); }
 else if(uSkin<1.5){ h+=(n-.5)*.0007*(1.-sm*.6); ro+=.25*(n-.5); }
 else if(uSkin<2.5){ float g=vn(vec2(x*uP.z*700.,y*uP.w*900.)); h+=(g-.5)*.0011+(n-.5)*.0012; ro=.78+.2*(g-.5); }
 else if(uSkin>3.5){ vec2 q=p*vec2(uP.z,uP.w)*vec2(17.,17.),r=vec2(1.,1.732),a=mod(q,r)-r*.5,b=mod(q-r*.5,r)-r*.5,g=dot(a,a)<dot(b,b)?a:b; vec2 z=abs(g); float d=.5-max(dot(z,normalize(vec2(1.,1.732))),z.x),bd=beh*(1.-smoothstep(.72,.8,x)); edge=(1.-smoothstep(.015,.06,d))*.8*bd; h+=(smoothstep(0.,.12,d)*.0022+(n-.5)*.0008+.0006*sin(d*70.))*bd; ao*=1.-.25*edge; sid=.5; ro=.42; }
 else { vec2 w=wv(p*vec2(uP.z,uP.w)*vec2(60.,60.)); h+=.0075*smoothstep(.6,.05,w.x)*(.4+.6*vn(p*20.))+(n-.5)*.006; ao*=.72+.28*smoothstep(0.,.3,w.y-w.x); ro=.72; }
 h+=.0012*sin(y*150.)*smoothstep(.95,1.,x); return h; }
float x_(vec2 p){ return p.x; }
void main(){ vec2 p=vec2(vUv.x,1.-vUv.y); gillE=0.; ctr=p; float h=H(p); vec2 cc=ctr; float gE=gillE; float E=edge,A=ao,Rr=ro,C2=cen,S=sid,LT=lat,PL=plate;
 if(uOut<.5){ float er=length((p-uE.xy)/uE.zw),head=1.-smoothstep(uP.x-.05,uP.x+.03,x_(p)),body=1.-head; float sm=uS.x>0.?uS.w*smoothstep(uP.x-.02,uP.x+.03,p.x):0.;
  /* pigment follows the scales: every scale takes most of its colour from its own centre, so stripes get the ragged edge of real skin */
  vec2 q=mix(p,ctr,min(.58,sm*.8)*step(.001,uS.x)); q+=(vec2(fb(p*vec2(34.*uP.z,20.)),fb(p*vec2(34.*uP.z,20.)+40.))-.5)*vec2(.016,.026)*(1.-.75*gs(er,1.8)); q+=(vec2(vn(p*vec2(210.*uP.z,190.*uP.w)),vn(p*vec2(210.*uP.z,190.*uP.w)+9.))-.5)*vec2(.006,.012)*(1.-.75*gs(er,1.8));
  vec3 c=vec3(0.); for(int i=0;i<9;i++){ float a=float(i)*2.4,rr=sqrt(float(i)/8.); vec2 z=q+vec2(cos(a),sin(a)*2.)*rr*.0034; c+=texture2D(t,vec2(clamp(z.x,.001,.999),.5+.5*cos(3.14159265*clamp(z.y,0.,1.)))).rgb/9.; }
  float lu=dot(c,vec3(.3,.59,.11)); c=mix(vec3(lu),c,.9);
  float n=fb(p*vec2(26.*uP.z,14.)),n1=fb(p*vec2(7.*uP.z,5.)+3.),n2=vn(p*vec2(240.*uP.z,420.*uP.w)),n3=vn(p*vec2(620.*uP.z,620.*uP.w)+5.);
  float b=mix(1.,.8+.4*S,sm); c*=b*(.86+.28*n)*(.84+.32*n1)*(1.+(n2-.5)*.13*(1.+uGr));
  c+=(vec3(vn(p*vec2(15.,9.)),vn(p*vec2(15.,9.)+20.),vn(p*vec2(15.,9.)+40.))-.5)*.05*(.3+lu);
  float back=smoothstep(.4,.02,p.y),bel=smoothstep(.72,1.,p.y); c*=mix(1.,.78,back*back); c=mix(c,c*1.05+.015,bel);
  c*=1.-smoothstep(.62,.8,n3)*mix(.2,.05,smoothstep(.08,.6,p.y))*(.5+uGr*.5);
  /* melanin sits along the exposed rim of each scale, fading out toward the belly */
  float rim=E*(uSkin>3.5?.8:uS.w*mix(.62,.26,smoothstep(.35,.85,p.y))*(.45+1.1*n2)); c=mix(c,uSkin>3.5?c*.5:mix(c*.5,uSC,.28),clamp(rim,0.,1.));
  c=mix(c,mix(c,uSh,.5),C2*uShA*.5*(.4+.9*S)); c*=1.+PL*.05; c=mix(c,c*vec3(1.02,.74,.7),gillE*.5); c=mix(c,c*.7,LT*.35);
  c=mix(c,c*vec3(.72,.66,.66),gs(er-1.1,.16)*.8); c*=mix(1.,.9+.2*vn(p*vec2(90.*uP.z,90.*uP.w)),head);
  float sv=uSil*smoothstep(.1,.38,p.y)*mix(.45,1.,sm>0.?C2*.6+S*.5:n)*(.55+.45*smoothstep(.25,.7,lu))*(1.-E*.7)*mix(1.,.8,head); gl_FragColor=vec4(clamp(c,0.,1.),clamp(sv,0.,1.)); }
 else { vec2 d=vec2(uTx,uTx*2.); float hx=H(p+vec2(d.x,0.)),hy=H(p+vec2(0.,d.y)); vec2 g=vec2((hx-h)/(d.x*uP.z),-(hy-h)/(d.y*uP.w)); g*=1.; g/=max(1.,length(g)/1.4); gl_FragColor=vec4(-g*.35+.5,clamp(Rr,0.,1.),A); } }`;
  let bk = null;
  A.bakeSkin = (canvas, b, w) => {
    const r = A.engine.r, src = new THREE.CanvasTexture(canvas); src.colorSpace = THREE.NoColorSpace; src.generateMipmaps = false; src.minFilter = THREE.LinearFilter;
    if (!bk) { const v = n => ({ value: n }); bk = fsq(BAKE, { t: v(null), uS: v(new THREE.Vector4()), uE: v(new THREE.Vector4()), uSC: v(new THREE.Vector3()), uSh: v(new THREE.Vector3()), uP: v(new THREE.Vector4()), uM: v(new THREE.Vector2()), uShA: v(0), uSkin: v(0), uSl: v(0), uOut: v(0), uGr: v(0), uTx: v(0), uSil: v(0) }, { blending: THREE.NoBlending }); }
    const u = bk.uniforms, rgb = c => A.Paint.rgb(c).map(x => x / 255); u.t.value = src; u.uS.value.set(...b.sc); u.uE.value.set(...b.eye); u.uSC.value.set(...rgb(b.scol)); u.uSh.value.set(...rgb(b.shine || '#fff')); u.uShA.value = b.shine ? 1 : 0; u.uP.value.set(b.gill, 0, b.L, b.G); u.uM.value.set(b.jaw, 0); u.uSkin.value = b.skin; u.uSl.value = b.slits; u.uTx.value = 1.3 / w; u.uSil.value = b.sil || 0; u.uGr.value = b.grain || 0;
    const out = [0, 1].map(i => { const rt = new THREE.WebGLRenderTarget(w, w >> 1, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }); rt.texture.anisotropy = 8; u.uOut.value = i; A.engine.pass(bk, rt); return rt; });
    r.setRenderTarget(null); src.dispose(); return out;
  };

  const whiteTex = () => A._w || (A._w = (() => { const t = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); t.needsUpdate = true; return t; })());
  const tex = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };

  /* build (and cache) geometry + materials of a species */
  const cache = {};
  A.speciesAssets = sp => {
    const lo = !!A.paintLo, key = sp.id + (lo ? '|lo' : A.paintUltra ? '|ul' : ''); if (cache[key]) return cache[key];
    const M = A.buildModel(sp, lo), m = sp.m, sh = m.sheen || [M.sheen || 0, 0, M.rough || .4], model = M.model, fish = model === 'FISH';
    const W = m.wave || [5.2, .02, .02, .12];
    const X = fish ? [sp.gape > .6 ? .75 : .5, m.b === 'puffer' ? 1.15 : m.b === 'gulper' ? 1.6 : 0, sp.act === 'jaw' ? .1 : 0, m.flapV ? .1 : 0] : model === 'CRUST' ? [sp.act === 'punch' || sp.act === 'spear' ? .55 : .8, sp.act === 'punch' ? 2 : sp.act === 'spear' ? 2.6 : 1, 0, 0] : model === 'STAR' ? [M.snake || .2, 0, 0, 0] : model === 'CORAL' ? M.X : model === 'RAY' ? [M.wide || 0, 0, 0, 0] : [0, 0, 0, 0];
    const own = [], mk = (geo, fins) => {
      const canvas = fins ? M.finMap : M.map, tr = fins && !(M.finSolid) || !!m.trans && !fins || (M.add && fins); let ta = whiteTex(), tnm = whiteTex(), mode = 0;
      if (canvas && !fins && M.bake) { const hi = A.engine.q.hi, rts = A.bakeSkin(canvas, M.bake, A.paintUltra && hi ? 4096 : lo ? 512 : hi ? 2048 : 1024); own.push(...rts); ta = rts[0].texture; tnm = rts[1].texture; mode = 1; }
      else if (canvas) { ta = tex(canvas); own.push(ta); mode = fish && fins ? 2 : 3; }
      const em = M.emis && !fins ? tex(M.emis) : whiteTex(); if (M.emis && !fins) own.push(em);
      const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: fins ? Math.min(.7, sh[2] + .15) : sh[2], metalness: fins || mode === 1 ? 0 : sh[1] * .6, side: THREE.DoubleSide, transparent: !!tr, depthWrite: !tr, alphaTest: fins && M.finSolid ? .35 : tr && fins ? .03 : 0, alphaToCoverage: !!(fins && M.finSolid), opacity: m.trans && !fins ? m.trans : 1, envMapIntensity: M.add ? 2 : 1.15 });
      const det = !fish && M.det && !(fins && M.add) ? M.det : [0, 0, 0, 1];
      const uni = { uW: { value: new THREE.Vector4(...W) }, uX: { value: new THREE.Vector4(...X) }, uFl: { value: new THREE.Vector2(fish ? M.gx : 0, fish ? ({ betta: 1.7, paradise: 1.4 }[sp.id] || 1) : 0) }, uSSS: { value: C(M.sss || m.sss || '#000').multiplyScalar(.5) }, uSh: { value: new THREE.Vector4(sh[0], sh[1], sh[2], m.rings ? 6 : m.glow ? 1.5 : 0) }, uFlash: { value: M.flash || 0 }, uEm: { value: em }, uHasEm: { value: M.emis && !fins ? 1 : 0 }, uTA: { value: ta }, uTN: { value: tnm }, uMode: { value: mode }, uRay: { value: new THREE.Vector4(...(M.rays || [0, 0, 0, 0])) }, uDet: { value: new THREE.Vector4(...det) }, uFinA: { value: M.finSolid ? 1 : .5 }, uF0: { value: M.f0 || (fish ? .011 : model === 'CRUST' || model === 'CLAM' || model === 'SNAIL' ? .03 : model === 'JELLY' ? .035 : .016) } };
      if (model === 'CORAL') { uni.uC2 = { value: C(M.c2) }; uni.uPx = { value: new THREE.Vector4(...M.px) }; }
      patch(mat, { key: 'c' + model + (fins ? 'f' : ''), uniforms: uni, vert: { pars: ANIM_PARS, deform: HEAD + ANIM[model] }, frag: model === 'CORAL' ? CFRAG : FRAG, caus: fins ? .5 : 1, f0: 1 });
      let dep = null; if (!tr) { dep = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); dep.onBeforeCompile = s => { Object.assign(s.uniforms, U, uni); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform float uTime,uFlow;\n${ANIM_PARS}`).replace('#include <begin_vertex>', `vec3 dP=position,dN=vec3(0.,1.,0.);{${HEAD}${ANIM[model]}}\nvec3 transformed=dP;`); }; dep.customProgramCacheKey = () => 'd' + model; }
      return { geo, mat, dep, tr };
    };
    return cache[key] = { body: M.body ? mk(M.body, false) : null, fins: M.fins ? mk(M.fins, true) : null, model, own };
  };
  A.disposeSpecies = id => { const a = cache[id]; if (!a) return; for (const k of ['body', 'fins']) if (a[k]) { a[k].geo.dispose(); a[k].mat.dispose(); if (a[k].dep) a[k].dep.dispose(); } a.own.forEach(t => t.dispose()); delete cache[id]; };

  /* per-species instanced meshes; write(slot, matrix, anim, tint) */
  class Pool {
    constructor(sp, cap, scene) {
      this.sp = sp; this.cap = cap; this.scene = scene; const a = A.speciesAssets(sp); this.model = a.model;
      this.iA = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); this.iB = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); this.iA.setUsage(THREE.DynamicDrawUsage); this.iB.setUsage(THREE.DynamicDrawUsage); this.iW = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); this.iW.setUsage(THREE.DynamicDrawUsage); this.sick = 0;
      this.meshes = []; let im = null;
      for (const p of [a.body, a.fins]) if (p) {
        const g = p.geo.clone(); g.setAttribute('iA', this.iA); g.setAttribute('iB', this.iB); g.setAttribute('iW', this.iW); const q = new THREE.InstancedMesh(g, p.mat, cap);
        if (im) q.instanceMatrix = im; else { im = q.instanceMatrix; im.setUsage(THREE.DynamicDrawUsage); }
        q.frustumCulled = false; q.count = 0; if (p.dep) { q.customDepthMaterial = p.dep; q.castShadow = true; } q.receiveShadow = !p.tr; q.userData.fin = p === a.fins && p.tr && a.body && !a.body.tr; q.renderOrder = p.tr ? 5 : 0; scene.add(q); this.meshes.push(q);
      } this.im = im;
    }
    set count(n) { this.meshes.forEach(m => m.count = n); } get count() { return this.meshes[0].count; }
    write(i, mtx, ph, amp, bend, act, r, g, b, ext) { mtx.toArray(this.im.array, i * 16); const a = this.iA.array, c = this.iB.array, j = i * 4; a[j] = ph; a[j + 1] = amp; a[j + 2] = bend; a[j + 3] = act; c[j] = r; c[j + 1] = g; c[j + 2] = b; c[j + 3] = ext; }
    /* wounds and sickness: uploaded only while someone in the pool has any */
    mark(i, wd, il, k, seed) { const w = this.iW.array, j = i * 4; w[j] = wd; w[j + 1] = il; w[j + 2] = k; w[j + 3] = seed; if (wd > 0 || il > 0 || k > 0) this.sick = 3; }
    flush() { this.im.needsUpdate = this.iA.needsUpdate = this.iB.needsUpdate = true; if (this.sick > 0) { this.sick--; this.iW.needsUpdate = true; } }
    dispose() { this.meshes.forEach(m => { this.scene.remove(m); m.geometry.dispose(); m.dispose(); }); }
  }
  A.Pool = Pool; const T0 = () => ({ value: null });

  /* ───────── renderer & passes ───────── */
  A.Engine = class {
    constructor(canvas) {
      A.engine = this; { const t = new THREE.Data3DTexture(new Uint8Array(1), 1, 1, 1); t.format = THREE.RedFormat; t.needsUpdate = true; U.uOcc.value = t; } const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: false, alpha: false });
      r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMapping = THREE.NoToneMapping; r.setClearColor('#05070a', 1); r.info.autoReset = false;
      this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(36, 1, .3, 420); this.quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.qs = new THREE.Scene(); this.qs.add(this.quad);
      const gl = r.getContext(); this.half = r.extensions.has('EXT_color_buffer_float') || r.extensions.has('EXT_color_buffer_half_float'); this.type = this.half ? THREE.HalfFloatType : THREE.UnsignedByteType;
      const touch = matchMedia('(pointer:coarse)').matches; this.q = { ms: touch ? 2 : 4, pr: Math.min(devicePixelRatio || 1, touch ? 1.6 : 1.75), vol: 1, shadow: touch ? 1024 : 2048, steps: touch ? 14 : 22, hi: !touch };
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
float coc(float d){ return clamp((abs(d-focus)-focus*.07)/focus*ap,0.,1.); }
vec3 aces(vec3 v){ v=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*v; vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.432951)+.238081; return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(a/b),0.,1.); }
void main(){ vec2 q=vUv-.5; float r2=dot(q,q); vec2 ca=q*r2*.006; vec3 c=vec3(texture2D(tC,vUv+ca).r,texture2D(tC,vUv).g,texture2D(tC,vUv-ca).b);
 if(ap>.02){ float d=lin(texture2D(tD,vUv).r),co=coc(d),H=1./px.y,R=co*H*.0105; if(R>.35){ vec3 s=vec3(0.); float w=0.,a0=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.283;
  /* round bokeh; a sharp subject in front never smears into the soft background */
  for(int i=0;i<24;i++){ float fi=float(i),r=sqrt((fi+.5)/24.)*R,an=fi*2.39996+a0; vec2 u=vUv+vec2(cos(an),sin(an))*r*px; float dz=lin(texture2D(tD,u).r),k=dz<d-.4?clamp(coc(dz)*H*.0105-r+.6,0.,1.):1.; s+=min(texture2D(tH,u).rgb,vec3(6.))*k; w+=k; }
  if(w>.01) c=mix(c,s/w,smoothstep(.35,1.6,R)); } }
 c+=texture2D(tV,vUv).rgb; c+=texture2D(tB,vUv).rgb*bloom; c*=expo*tintc; c=aces(c); float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,sat);
 c=pow(c,vec3(1./2.2)); c*=1.-r2*.62; c+=(fract(sin(dot(gl_FragCoord.xy+time,vec2(12.9898,78.233)))*43758.5453)-.5)*.014; gl_FragColor=vec4(c*fade,1.); }`, { tC: T(), tB: T(), tV: T(), tH: T(), tD: T(), bloom: { value: .16 }, expo: { value: 1.05 }, time: { value: 0 }, near: { value: .3 }, far: { value: 420 }, focus: { value: 20 }, ap: { value: 0 }, fade: { value: 1 }, sat: { value: 1.12 }, px: { value: new THREE.Vector2() }, tintc: { value: C('#fff') } });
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
      if (!this.ps) { this.ps = new THREE.Scene(); const k = new THREE.DirectionalLight('#fff', 3.4); k.position.set(2, 5, 5); const b = new THREE.DirectionalLight('#7ad8ff', 1.6); b.position.set(-4, 2, -4); this.ps.add(k, b, new THREE.HemisphereLight('#dff4ff', '#4a5a5a', 1.3)); this.pc = new THREE.PerspectiveCamera(24, w / h, .1, 50); this.pt = new THREE.WebGLRenderTarget(w * 2, h * 2, { samples: 4, type: this.type }); this.pt2 = new THREE.WebGLRenderTarget(w * 2, h * 2, { depthBuffer: false }); k.castShadow = true; k.shadow.mapSize.set(1024, 1024); const sc = k.shadow.camera; sc.left = sc.bottom = -1.1; sc.right = sc.top = 1.1; sc.near = 1; sc.far = 14; k.shadow.bias = -.0012; k.shadow.normalBias = .006; k.shadow.radius = 4;
        this.mTone = fsq(`varying vec2 vUv; uniform sampler2D t; void main(){ vec4 s=texture2D(t,vUv); vec3 c=s.rgb/max(s.a,.004)*.62; c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14); float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,1.12); gl_FragColor=vec4(pow(clamp(c,0.,1.),vec3(1./2.2)),s.a); }`, { t: T0() }); }
      this.pc.aspect = w / h; this.pc.updateProjectionMatrix(); if (this.pt.width !== w * 2 || this.pt.height !== h * 2) { this.pt.setSize(w * 2, h * 2); this.pt2.setSize(w * 2, h * 2); }
      this.ps.environment = this.scene.environment; const keep = {}, set = (k, v) => { keep[k] = U[k].value; U[k].value = v; };
      set('uFog', 0); set('uMurk', 0); set('uAbs', new THREE.Vector3()); set('uCauStr', 0); set('uGlow', .9); set('uDay', 1); set('uLevel', 99); set('uOccOn', 0);
      A.paintLo = !A.portraitHi; const pool = new Pool(sp, 1, this.ps); A.paintLo = false; const mt = new THREE.Matrix4(), md = pool.model, up = ['CRUST', 'OCTO', 'SNAIL', 'CLAM', 'ANEM', 'CORAL', 'STAR', 'STALK'].includes(md) || sp.id === 'urchin';
      const box = new THREE.Box3(); pool.meshes.forEach(q => { q.geometry.computeBoundingBox(); box.union(q.geometry.boundingBox); }); if (md === 'JELLY') box.min.y = Math.max(box.min.y, -1.15);
      const yaw = md === 'STAR' ? .3 : md === 'RAY' ? .9 : md === 'TURTLE' ? .55 : up ? .5 : md === 'FISH' ? .28 : .5, el = md === 'STAR' ? 1.05 : md === 'RAY' ? .75 : up ? .38 : sp.id === 'moon' ? .5 : md === 'TURTLE' || md === 'DUMBO' ? .45 : .08;
      const c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3()); mt.makeRotationY(-yaw); pool.write(0, mt, 1.2, md === 'CORAL' ? 0 : .35, 0, md === 'FISH' && sp.tier > 1 ? .45 : 0, 1, 1, 1, md === 'STALK' ? 1 : 0); pool.count = 1; pool.flush();
      const cw = c.clone().applyMatrix4(mt), wd = Math.hypot(s.x * Math.cos(yaw), s.z * Math.sin(yaw)) + s.z * .1, ht = s.y * Math.cos(el) + (s.z * .8 + s.x * .3) * Math.sin(el), dist = Math.max(ht / 2 / Math.tan(.2094), wd / 2 / Math.tan(.2094) / (w / h)) * 1.12 + s.z * .4;
      this.pc.position.set(cw.x, cw.y + Math.sin(el) * dist, cw.z + Math.cos(el) * dist); this.pc.lookAt(cw); const r = this.r, cc = new THREE.Color(); r.getClearColor(cc); r.setClearColor('#000', 0); r.setRenderTarget(this.pt); r.clear(); r.shadowMap.needsUpdate = true; r.render(this.ps, this.pc); this.mTone.uniforms.t.value = this.pt.texture; this.pass(this.mTone, this.pt2);
      const W = w * 2, H = h * 2, px = new Uint8Array(W * H * 4); r.readRenderTargetPixels(this.pt2, 0, 0, W, H, px); r.setRenderTarget(null); r.setClearColor(cc, 1); pool.dispose(); A.disposeSpecies(sp.id + (A.portraitHi ? '' : '|lo')); for (const k in keep) U[k].value = keep[k];
      const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'), im = g.createImageData(W, H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const a = ((H - 1 - y) * W + x) * 4, b = (y * W + x) * 4, al = px[a + 3]; for (let k = 0; k < 3; k++) im.data[b + k] = px[a + k]; im.data[b + 3] = al; } g.putImageData(im, 0, 0); return cv;
    }
  };
})(window.AQ);
