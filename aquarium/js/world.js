/* world.js — everything you can see that is not alive: tank, water, sand, hardscape, flora, particles, light and camera */
'use strict';
(function (A) {
  const { clamp, lerp, smooth, rng, V, TAU } = A, U = A.U;
  const C = c => new THREE.Color(c), W3 = A.WATER_FN, N3 = A.GLSL_NOISE, NB = N3 + A.GLSL_BUMP;
  const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpP = V(0, 0, 0), tmpS = V(1, 1, 1), UP = V(0, 1, 0), tmpN = V(0, 1, 0), qa = new THREE.Quaternion(), tc = new THREE.Color();

  /* reflection off the inner faces of the tank: bounce the ray, find where it leaves the box, look that point up in the previous frame */
  const MIRROR = `
uniform sampler2D uPrev; uniform mat4 uVP;
vec3 mirrorTap(vec3 wp,vec3 rd,float blur){ rd+=vec3(1e-4); vec3 lo=vec3(-uBox.x,uLevel*.08,-uBox.z),hi=vec3(uBox.x,uLevel,uBox.z),t3=max((lo-wp)/rd,(hi-wp)/rd); float t=max(.2,min(t3.x,min(t3.y,t3.z)));
 vec3 acc=vec3(0.); float ws=0.; for(int i=0;i<3;i++){ float k=.45+.25*float(i); vec3 q=wp+rd*t*k; vec4 c=uVP*vec4(q,1.); vec2 uv=c.xy/c.w*.5+.5,e=smoothstep(vec2(0.),vec2(.05),uv)*smoothstep(vec2(1.),vec2(.95),uv); float g=e.x*e.y; vec3 s=min(texture2D(uPrev,clamp(uv,.003,.997)).rgb,vec3(2.2)); acc+=mix(waterCol(q.y)*.9,s,g); ws+=1.; }
 return mix(acc/ws,waterCol((wp+rd*t*.7).y),blur); }`;
  const basic = (frag, uniforms = {}, o = {}) => new THREE.ShaderMaterial(Object.assign({ uniforms: Object.assign({}, U, uniforms), vertexShader: `varying vec3 vWP,vN; varying vec2 vUv; ${o.vp || ''} void main(){ vUv=uv; vec3 p=position; ${o.vm || ''} vec4 w=modelMatrix*vec4(p,1.); vWP=w.xyz; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w; }`, fragmentShader: `varying vec3 vWP,vN; varying vec2 vUv; ${W3} ${N3} ${o.fp || ''} void main(){ ${frag} }` }, o.mat || {}));

  /* ───────── materials ───────── */
  const matSand = (E, eng) => { const T = A.tile(eng, E.id === 'aqua' ? 'soil' : 'sand'); return A.patchWater(new THREE.MeshStandardMaterial({ roughness: .93, metalness: 0, envMapIntensity: .35 }), {
    key: 'sand', uniforms: { uTa: { value: T.a }, uTn: { value: T.n }, cA: { value: C(E.sand[0]) }, cB: { value: C(E.sand[1]) }, uSoil: { value: E.id === 'aqua' ? 1 : 0 }, uRip: { value: E.w === 'S' && !E.dark ? 1 : E.id === 'mangrove' ? .5 : .2 } },
    frag: {
      pars: `${NB} uniform vec3 cA,cB; uniform float uSoil,uRip,uAlgae,uDetr; uniform sampler2D uTa,uTn; vec2 sG=vec2(0.);
float ripH(vec2 q){ float n=n3(vec3(q*.42,1.)),k=n3(vec3(q*.7,2.)); return pow(.5+.5*sin((q.y*2.3+q.x*.55+n*6.+k*1.8)*1.9),1.5)*smoothstep(.25,.6,n3(vec3(q*.23,7.))+.15); }`,
      color: `{ vec2 q=vWP.xz; vec4 a=texture2D(uTa,q*.115),b=texture2D(uTa,q.yx*.47+.3),na=texture2D(uTn,q*.115),nb=texture2D(uTn,q.yx*.47+.3),lo=texture2D(uTn,q*.021+.2); float rp=ripH(q)*uRip,e=.06; vec2 gr=vec2(ripH(q+vec2(e,0.)),ripH(q+vec2(0.,e)))*uRip-rp; sG=(na.xy*2.-1.)*(uSoil>.5?1.1:.75)+(nb.yx*2.-1.)*(uSoil>.5?.5:.55)+gr/e*.3;
 float t=clamp(lo.z*.9+rp*.22+(na.w-.5)*.5,0.,1.); vec3 c=uSoil>.5?mix(cB*.55,cA*1.15,clamp(t,0.,1.)):mix(cB,cA*1.05,t); c*=(a.r/.6)*mix(1.,b.r/.6,.55)*mix(.86,1.06,rp); 
 float dt=smoothstep(.66-.5*uDetr,.98-.36*uDetr,lo.w*.7+na.w*.4+(1.-rp)*.08*uRip); c=mix(c,vec3(.085,.066,.042)*(a.r/.6),dt*uDetr*.85); float al=smoothstep(.8-.5*uAlgae,1.05-.45*uAlgae,lo.z*.6+na.w*.5); c=mix(c,vec3(.05,.11,.03)*(a.r/.5),al*min(1.,uAlgae*1.3)*.75); diffuseColor.rgb=c*vColor; }`,
      normal: `{ vec3 nw=inverseTransformDirection(normal,viewMatrix); nw=normalize(nw-vec3(sG.x,0.,sG.y)*.6); normal=normalize((viewMatrix*vec4(nw,0.)).xyz); }`,
    },
  }); };
  U.uDetr = { value: 0 };
  const matProp = (kind, o = {}) => { const T = A.tile(o.eng, kind), K = { rock: [.105, 1], reef: [.12, 1.15], wood: [.17, 1], plain: [.16, .55] }[kind]; return A.patchWater(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: kind === 'wood' ? .8 : .86, metalness: 0, envMapIntensity: .4 }), {
    key: 'p_' + kind, box: kind === 'sand' ? 0 : 1, uniforms: { uTa: { value: T.a }, uTn: { value: T.n }, uSalt: { value: o.salt ? 1 : 0 }, uAge: U.uAge, uSed: { value: C(o.sand || '#cdbb98') } },
    vert: { pars: 'varying vec3 vOP,vON;', deform: 'vOP=position*length(modelMatrix[0].xyz)+modelMatrix[1].xyz*0.; vON=normal;' },
    frag: {
      pars: `${A.GLSL_TILE} uniform mat3 normalMatrix; varying vec3 vOP,vON; uniform float uSalt,uAge,uAlgae; uniform vec3 uSed; vec3 pG=vec3(0.); float pR=0.;`,
      color: `{ vec4 a,q,b,q2,c4,lo; vec3 g,g2,g3,no=normalize(vON); tri(vOP,no,${K[0]},a,q,g); tri(vOP.zxy+3.7,no.zxy,${(K[0] * 3.7).toFixed(3)},b,q2,g2); tri(vOP+7.,no,.022,c4,lo,g3); pG=(g*1.+g2.yzx*.5)*${K[1].toFixed(2)}; float up=inverseTransformDirection(normalize(vNormal),viewMatrix).y,alb=(a.r/.6)*mix(1.,b.r/.6,.6); vec3 c=diffuseColor.rgb*alb*mix(.78,1.22,lo.z); c=mix(c,c*vec3(1.12,.98,.84),smoothstep(.45,.65,lo.w)*.6); float cav=max(a.b,b.b*.5);
 if(uSalt>.5){ float co=q.z*.5+lo.w*.42+q2.z*.12+.07*uAge,cm=smoothstep(.5,.56,co),ed=cm*(1.-smoothstep(.56,.62,co)); vec3 cc=mix(mix(vec3(.46,.13,.29),vec3(.68,.32,.46),q.w),mix(vec3(.55,.2,.13),vec3(.36,.11,.34),smoothstep(.4,.6,q2.z)),smoothstep(.45,.55,lo.z)); c=mix(c,cc*mix(.75,1.15,alb*.7),cm*${kind === 'reef' ? '.8' : '.5'}*smoothstep(-.2,.5,uAge)*(1.-cav*.7)); c+=vec3(.14,.09,.1)*ed*.6; }
 float al=smoothstep(.86-.55*uAlgae,1.06-.45*uAlgae,q.w*.45+lo.z*.45+up*.2+cav*.1); c=mix(c,mix(vec3(.045,.095,.02),vec3(.14,.19,.045),b.r),al*min(1.,uAlgae*1.4+.1)*.85); float sd=smoothstep(.62,.95,up+(a.g-.5)*.5)*smoothstep(.42,.62,q2.w*.5+lo.w*.5); c=mix(c,uSed*.85,sd*.42); pR=(a.a-.5)*.8+al*.05; diffuseColor.rgb=c*(1.-cav*.35); }`,
      rough: 'roughnessFactor=clamp(roughnessFactor+pR,.25,1.);', normal: `{ vec3 no=normalize(vON); no=normalize(no-(pG-dot(pG,no)*no)*.85); normal=normalize(normalMatrix*no)*(gl_FrontFacing?1.:-1.); }`,
    },
  }); };
  U.uAge = { value: .3 };
  const CORAL = { staghorn: [3, 13, .8], table: [3, 16, .5], brain: [6, 1.5, 1], gorgon: [2, 17, .5], sponge: [4, 5, .9], toadstool: [5, 14, .3], zoa: [5, 14, .3], bubble: [5, 5, .2], monti: [2, 11, .8], torch: [5, 9, .2], tubeworm: [4, 9, .3], bamboo: [4, 9, .3], glass: [5, 8, .2] };
  const matFlora = (type, F) => {
    const k = CORAL[type] || [0, 6, .3], mat = new THREE.MeshPhysicalMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: type === 'bubble' ? .18 : F.coral ? .62 : .5, metalness: 0, envMapIntensity: F.coral ? .5 : .6, sheen: F.coral ? .35 : 0, sheenRoughness: .6, sheenColor: C('#ffe8f0') });
    const vert = {
      pars: 'attribute vec4 aS,aI; attribute vec3 aP; varying vec3 vOP; varying vec4 vS; varying float vHp;',
      deform: `float gr=aI.x,birth=clamp((gr*1.08-aS.y)/.12,0.,1.); birth=birth*birth*(3.-2.*birth); dP=mix(aP,dP,${F.coral ? 'birth' : '1.'}); vOP=position*length(instanceMatrix[0].xyz)+aI.y*7.; vS=aS; vHp=aI.z; float wp0=instanceMatrix[3].x*.35+instanceMatrix[3].z*.22,q=aS.x; q=q*q*.55+q*.45; float amp=${(F.sway || (F.coral ? .16 : 1)).toFixed(2)}*q;
 float s1=sin(uTime*.55*(.6+uFlow*.6)+wp0+dP.y*1.6),s2=sin(uTime*1.27*(.6+uFlow*.5)+wp0*1.7+dP.y*3.3+aI.y*6.),s3=cos(uTime*.83+aI.y*9.+dP.y*2.1);
 vec2 sw=(vec2(.1*s1+.035*s2+.04*uFlow,.05*s3)+aI.w*vec2(.22,.1)*sin(uTime*9.+dP.y*5.))*amp; dP.x+=sw.x; dP.z+=sw.y; dP.y-=dot(sw,sw)*.8; ${F.coral ? '' : 'dP.y*=mix(.55,1.,smoothstep(.0,.5,aI.z)); dP.x+=(1.-smoothstep(0.,.6,aI.z))*dP.y*.45;'}`,
    };
    A.patchWater(mat, {
      key: 'fl_' + type, caus: F.coral ? 1 : .8, cut: 1, box: 1, vert, uniforms: { uK: { value: new THREE.Vector3(...k) } },
      frag: {
        pars: `${NB} varying vec3 vOP; varying vec4 vS; varying float vHp; uniform vec3 uK; uniform float uAlgae; float fHt=0.;`,
        color: `{ vec3 p=vOP*uK.y; float n=fb(vOP*1.6),fw=length(fwidth(p)); if(uK.x>.5&&uK.x<1.5||uK.x>2.5&&uK.x<3.5){ vec2 c=cel(p); float v=1.-smoothstep(.5,1.6,fw),cup=smoothstep(.42,.12,c.x)*v; diffuseColor.rgb*=1.-cup*.42+smoothstep(.12,.0,c.x)*.5*v; fHt=(smoothstep(.55,.2,c.x)-smoothstep(.26,.05,c.x)*1.3)*v; } else if(uK.x>1.5&&uK.x<2.5){ vec2 c=cel(p); float v=1.-smoothstep(.5,1.6,fw); diffuseColor.rgb*=.8+.5*smoothstep(.4,.1,c.x)*v; fHt=smoothstep(.45,.05,c.x)*v; } else if(uK.x>5.5){ vec3 q=vOP*uK.y; float m=n3(q)*1.+n3(q*2.1+5.)*.55+n3(q*.5+9.)*.5,a=m*17.,fa=fwidth(a),rd=smoothstep(-.75,.75,cos(a)),v=1.-smoothstep(.5,1.5,fa); rd=mix(.5,rd,.35+.65*v); float sp=n3(vOP*26.)*(1.-smoothstep(.02,.08,length(fwidth(vOP)))); diffuseColor.rgb*=mix(vec3(.3,.42,.3),vec3(1.12,1.05,.98),rd)*(.88+.24*sp); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.25,.62,.32)*vColor,smoothstep(.22,.0,rd)*.55*v); fHt=rd*2.2*v*v+sp*.15*v; }
 else if(uK.x>3.5&&uK.x<4.5){ float v=1.-smoothstep(.5,1.6,fw),g=fb(p*.7); diffuseColor.rgb*=.7+.6*g; fHt=g*1.6*v; }
diffuseColor.rgb*=.78+.44*n; ${F.coral ? 'float bl=1.-smoothstep(.15,.75,vHp); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.84,.8)*(.7+.4*n),bl); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.09,.11,.05),(1.-smoothstep(.0,.16,vHp))*smoothstep(.35,.6,n));' : 'diffuseColor.rgb=mix(diffuseColor.rgb*vec3(.62,.46,.2),diffuseColor.rgb,smoothstep(.1,.7,vHp)); float al=smoothstep(.8-.5*uAlgae,1.05-.4*uAlgae,n+.25*n3(vOP*9.)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.045,.07,.02),al*uAlgae*.8);'} }`,
        normal: k[2] ? `normal=bump(normal,fHt,${(k[2] * .06).toFixed(4)});` : '',
        emis: `{ vec3 nw2=inverseTransformDirection(normal,viewMatrix); float tl=.35+.65*clamp(-nw2.y*.5+.5,0.,1.); totalEmissiveRadiance+=diffuseColor.rgb*vS.w*tl*uDay*depthDim(vWP.y)*volAO(vWP,vec3(0.,1.,0.))*(.35+caustic(vWP)*.8)*${F.coral ? '.75' : type === 'kelp' ? '.55' : '.85'}; ${F.coral ? 'totalEmissiveRadiance+=diffuseColor.rgb*diffuseColor.rgb*.34*uDay*depthDim(vWP.y)*smoothstep(.2,.7,vHp);' : ''} totalEmissiveRadiance+=diffuseColor.rgb*vS.z*(uGlow*.8+.05)*smoothstep(.2,.7,vHp); }`,
      },
    });
    const dep = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
    dep.onBeforeCompile = sh => { Object.assign(sh.uniforms, U); sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nuniform float uTime,uFlow;\n${vert.pars}`).replace('#include <begin_vertex>', `vec3 dP=position;{${vert.deform}}\nvec3 transformed=dP;`); }; dep.customProgramCacheKey = () => 'fd_' + type;
    return { mat, dep };
  };

  /* ───────── particles: one instanced billboard batch for bubbles, marine snow, silt, ink, sparks … ───────── */
  class Fx {
    constructor(scene, cap) {
      this.cap = cap; this.n = 0; const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
      const at = n => { const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * n), n); a.setUsage(THREE.DynamicDrawUsage); return a; };
      g.setAttribute('iP', this.aP = at(4)); g.setAttribute('iC', this.aC = at(4)); g.setAttribute('iT', this.aT = at(2)); g.instanceCount = 0; this.g = g;
      this.mat = new THREE.ShaderMaterial({ uniforms: Object.assign({}, U), transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation,
        vertexShader: `attribute vec4 iP,iC; attribute vec2 iT; varying vec4 vC; varying vec2 vT,vQ; varying vec3 vWP; void main(){ vC=iC; vT=iT; vQ=position.xy; vWP=iP.xyz; float c=cos(iT.y),s=sin(iT.y); vec2 q=mat2(c,s,-s,c)*position.xy*iP.w; vec4 mv=viewMatrix*vec4(iP.xyz,1.); mv.xy+=q; gl_Position=projectionMatrix*mv; }`,
        fragmentShader: `varying vec4 vC; varying vec2 vT,vQ; varying vec3 vWP; ${W3} ${N3}
void main(){ float d=length(vQ),t=vT.x,a=0.,add=0.; vec3 c=vC.rgb; if(d>1.) discard;
 if(t<.5){ float rim=smoothstep(.55,.93,d)*smoothstep(1.,.95,d); vec2 h=vQ-vec2(-.32,.42),h2=vQ-vec2(.3,-.42); float sp=smoothstep(.26,.06,length(h))+.45*smoothstep(.4,.1,length(h2*vec2(1.,1.5))); float up=.5+.5*vQ.y; a=(rim*.62+.08)*vC.a; c=mix(waterCol(vWP.y)*.35,uTop*1.5+.25,up)*(.35+uDay)*a+sp*vec3(1.6)*(.12+uDay)*vC.a; gl_FragColor=vec4(waterFog(c,vWP),clamp(a+sp*.8,0.,1.)); return; }
 else if(t<1.5){ float n=fb(vec3(vQ*1.7+vT.y,vC.a*3.+vT.y)); a=smoothstep(1.,.15,d+(n-.5)*.9)*vC.a; c*=.6+.7*n; }
 else if(t<2.5){ add=1.; a=pow(1.-d,3.)*vC.a; }
 else if(t<3.5){ a=smoothstep(1.,.2,d)*vC.a; }
 else if(t<4.5){ float r=smoothstep(.78,.92,d)*smoothstep(1.,.94,d); a=r*vC.a; add=.7; }
 else { a=smoothstep(1.,.75,d)*vC.a; float z=sqrt(max(0.,1.-d*d)); c*=.35+.75*max(0.,dot(vec3(vQ,z),normalize(vec3(.2,.9,.4)))); c+=pow(max(0.,dot(vec3(vQ,z),normalize(vec3(.1,.8,.6)))),30.)*.6; }
 vec3 col=t>1.5&&t<2.5||t>3.5&&t<4.5?c*a*3.:waterFog(c*(vC.a>0.?1.:0.),vWP)*a; gl_FragColor=vec4(col,a*(1.-add)); }` });
      this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 8; scene.add(this.mesh);
      this.x = new Float32Array(cap * 3); this.v = new Float32Array(cap * 3); this.s = new Float32Array(cap * 8); this.k = new Uint8Array(cap); this.i = 0; for (let i = 0; i < cap; i++) this.s[i * 8] = -1;
    }
    /* kind: 0 bubble 1 puff 2 spark 3 mote 4 ring 5 bead | o: life, size, grow, r,g,b,a, drag, rise */
    add(kind, x, y, z, vx, vy, vz, size, life, col, a = 1, grow = 0) {
      let i = this.i, k = 0; while (this.s[i * 8] > 0 && k++ < 40) i = (i + 1) % this.cap; this.i = (i + 1) % this.cap; const s = i * 8; this.k[i] = kind; this.x[i * 3] = x; this.x[i * 3 + 1] = y; this.x[i * 3 + 2] = z; this.v[i * 3] = vx; this.v[i * 3 + 1] = vy; this.v[i * 3 + 2] = vz;
      this.s[s] = life; this.s[s + 1] = life; this.s[s + 2] = size; this.s[s + 3] = a; tc.set(col || '#fff'); this.s[s + 4] = tc.r; this.s[s + 5] = tc.g; this.s[s + 6] = tc.b; this.s[s + 7] = grow; return i;
    }
    update(dt, t, w) {
      const P = this.aP.array, Q = this.aC.array, T = this.aT.array, lv = w.levelNow - .05, fl = U.uFlow.value; let n = 0;
      for (let i = 0; i < this.cap; i++) {
        const s = i * 8, j = i * 3; if (this.s[s] <= 0) continue; this.s[s] -= dt; if (this.s[s] <= 0) continue; const k = this.k[i], f = this.s[s] / this.s[s + 1];
        if (k === 0) { this.v[j + 1] += (1.6 + 5 * this.s[s + 2] - this.v[j + 1]) * Math.min(1, dt * 3); this.x[j] += (this.v[j] + Math.sin(t * 7 + i) * .35) * dt; this.x[j + 2] += (this.v[j + 2] + Math.cos(t * 6 + i * 2) * .3) * dt; this.v[j] *= 1 - dt; this.v[j + 2] *= 1 - dt; this.x[j + 1] += this.v[j + 1] * dt; if (this.x[j + 1] > lv) { this.s[s] = 0; w.ripple(this.x[j], this.x[j + 2], this.s[s + 2]); continue; } }
        else if (k === 3) { this.x[j] += (this.v[j] + Math.sin(t * .4 + i * 1.7) * .12 * fl + .06 * fl) * dt; this.x[j + 1] += (this.v[j + 1] + Math.sin(t * .3 + i) * .05) * dt; this.x[j + 2] += (this.v[j + 2] + Math.cos(t * .33 + i * 2.3) * .1 * fl) * dt; }
        else { const dr = 1 - Math.min(1, dt * (k === 1 ? 1.6 : 3)); this.x[j] += this.v[j] * dt; this.x[j + 1] += this.v[j + 1] * dt; this.x[j + 2] += this.v[j + 2] * dt; this.v[j] *= dr; this.v[j + 1] *= dr; this.v[j + 2] *= dr; }
        P[n * 4] = this.x[j]; P[n * 4 + 1] = this.x[j + 1]; P[n * 4 + 2] = this.x[j + 2]; P[n * 4 + 3] = this.s[s + 2] * (1 + this.s[s + 7] * (1 - f)); Q[n * 4] = this.s[s + 4]; Q[n * 4 + 1] = this.s[s + 5]; Q[n * 4 + 2] = this.s[s + 6]; Q[n * 4 + 3] = this.s[s + 3] * (k === 0 ? 1 : k === 3 ? Math.min(1, f * 5, (1 - f) * 5) : Math.min(1, f * 1.6)); T[n * 2] = k; T[n * 2 + 1] = i * 1.7 + (k === 1 ? (1 - f) * .8 : 0); n++;
      }
      this.g.instanceCount = this.n = n; this.aP.needsUpdate = this.aC.needsUpdate = this.aT.needsUpdate = true;
    }
    clear() { for (let i = 0; i < this.cap; i++) this.s[i * 8] = -1; }
  }

  /* ───────── world ───────── */
  A.World = class {
    constructor(engine) {
      this.e = engine; this.scene = engine.scene; this.root = new THREE.Group(); this.scene.add(this.root); this.fx = new Fx(this.scene, engine.q.hi ? 1400 : 700); this.rip = []; this.t = 0; this.levelNow = 10; this.drain = 0; this.mat = {}; this.food = {};
      this.cam = { yaw: 0, pitch: .06, zoom: 1, tx: 0, ty: 0, tz: 0, gx: 0, gy: 0, gz: 0, gyaw: 0, gpitch: .06, gzoom: 1, follow: null }; this.algC = document.createElement('canvas'); this.algC.width = 192; this.algC.height = 96; this.algG = this.algC.getContext('2d', { willReadFrequently: true }); this.algA = new Float32Array(192 * 96); this.algT = new THREE.CanvasTexture(this.algC);
      this.ring = new THREE.Mesh(new THREE.RingGeometry(.86, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#d8fff0', transparent: true, opacity: .75, depthTest: false })); this.ring.visible = false; this.ring.renderOrder = 20; this.scene.add(this.ring);
    }
    _add(m, o = {}) { Object.assign(m, o); this.root.add(m); return m; }
    clear() { const seen = new Set(); this.root.traverse(o => { if (o.geometry && !o.userData.keep) o.geometry.dispose(); if (o.material && !seen.has(o.material)) { seen.add(o.material); o.material.dispose(); } if (o.isInstancedMesh) o.dispose(); }); this.root.clear(); this.fl = {}; this.pm = new Map(); this.fx.clear(); if (this.occT) this.occT.dispose(); }
    /* build all static scenery for an ecosystem */
    build(eco, ter) {
      this.clear(); this.eco = eco; this.ter = ter; const E = this.E = A.ENV[eco.env], { W, H, D, hx, hz, level } = ter; this.levelNow = level;
      U.uBox.value.set(hx, H, hz); U.uLevel.value = level; U.uTop.value.set(E.top); U.uDeep.value.set(E.deep); U.uFog.value = E.fog * lerp(1.25, .62, clamp((W - 19) / 37)); U.uAbs.value.set(...E.abs).multiplyScalar(.8); U.uCauScale.value = lerp(5, 8.5, clamp((W - 19) / 37));
      const salt = E.w !== 'F' || eco.w === 'S'; this.mat = { sand: matSand(E, this.e) }; const need = k => { if (!this.mat[k]) this.mat[k] = matProp(k, { eng: this.e, salt: k === 'wood' ? 0 : salt, sand: E.sand[0] }); return this.mat[k]; }; this.need = need; this.mat.sand.vertexColors = true;
      this.mat.glass = new THREE.MeshPhysicalMaterial({ color: '#cfeee6', transparent: true, opacity: .3, roughness: .05, metalness: 0, envMapIntensity: 2.2, side: THREE.DoubleSide, depthWrite: false }); this.mat.mirror = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .06, metalness: 1, envMapIntensity: 1.6 }); A.patchWater(this.mat.glass, { key: 'glass' }); A.patchWater(this.mat.mirror, { key: 'mirror' });
      this._ground(); this._tank(); this._room(); this.syncProps(); this.syncFlora(true); this._occ(); this._foods(); this._algae(true);
      const s = this.e.sun, r = Math.hypot(hx, hz) * 1.05; s.shadow.camera.left = -hx * 1.08; s.shadow.camera.right = hx * 1.08; s.shadow.camera.top = Math.max(hz, H * .4) * 1.35; s.shadow.camera.bottom = -s.shadow.camera.top; s.shadow.camera.near = 1; s.shadow.camera.far = H * 3.2; s.shadow.camera.updateProjectionMatrix(); s.shadow.normalBias = .035 * W / 27; this._r = r;
      this.snow = 0; for (let i = 0; i < (this.e.q.hi ? 260 : 120); i++) this._mote(true); this.resetCam(true);
    }
    _mote(any) { const { hx, hz, H } = this.ter, R = Math.random, deep = this.E.dark; this.fx.add(3, (R() * 2 - 1) * hx * .98, any ? H * .1 + R() * H * .8 : H * (.3 + R() * .6), (R() * 2 - 1) * hz * .96, 0, deep ? -.12 : -.03, 0, .012 + R() * .022, 8 + R() * 16, deep ? '#a8c4d8' : '#fff6e0', .2 + R() * .35); }
    _occ() { const t = this.ter, n = t.occ.length, d = this.occD && this.occD.length === n ? this.occD : (this.occD = new Uint8Array(n)); for (let i = 0; i < n; i++) d[i] = clamp(t.occ[i]) * 255; if (this.occT) this.occT.dispose(); const x = this.occT = new THREE.Data3DTexture(d, t.ox, t.oy, t.oz); x.format = THREE.RedFormat; x.type = THREE.UnsignedByteType; x.minFilter = x.magFilter = THREE.LinearFilter; x.unpackAlignment = 1; x.needsUpdate = true; U.uOcc.value = x; U.uOccS.value.set(1 / (t.ox * t.co), 1 / (t.oy * t.co), 1 / (t.oz * t.co)); U.uOccO.value.set(-t.hx - t.co * .5, -t.co * .5, -t.hz - t.co * .5); U.uOccOn.value = 1; }
    _ground() {
      const t = this.ter, { nx, nz } = t; let m = this.gm;
      if (!m || !m.parent || m.userData.k !== nx + '|' + nz) { const g = new THREE.PlaneGeometry(t.W, t.D, nx, nz).rotateX(-Math.PI / 2); m = this.gm = this._add(new THREE.Mesh(g, this.mat.sand)); m.userData.k = nx + '|' + nz; m.receiveShadow = true; g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)); }
      const p = m.geometry.attributes.position; for (let k = 0; k < p.count; k++) p.setY(k, t.gh[k]); p.needsUpdate = true; m.geometry.computeVertexNormals();
      /* cut face of the substrate seen through the glass */
      if (this.gs) { this.root.remove(this.gs); this.gs.geometry.dispose(); } const pos = [], uv = [], ix = []; const strip = (n, f, fl) => { const s = pos.length / 3; for (let i = 0; i <= n; i++) { const [x, z] = f(i / n), y = t.ground(x, z); pos.push(x, -.05, z, x, y, z); uv.push(i / n, 0, i / n, y); if (i) { const a = s + i * 2 - 2; fl ? ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) : ix.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } } };
      strip(nx, u => [(u - .5) * t.W, t.hz]); strip(nz, u => [t.hx, (u - .5) * t.D], 1); strip(nz, u => [-t.hx, (u - .5) * t.D]); strip(nx, u => [(u - .5) * t.W, -t.hz], 1);
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
      this.gsm = this.gsm || basic(`vec3 p=vWP; float d=max(0.,vUv.y-p.y); vec2 c=cel(p*(uSoil>.5?6.5:11.)),c2=cel(p*4.+3.); float n=fb(p*1.3),g=n3(p*24.); vec3 col=mix(cB,cA,clamp(n*.9+.1+smoothstep(.25,.0,d)*.4,0.,1.)); col*=.55+.75*smoothstep(.55,.1,c.x); col*=mix(.7,1.25,h31(floor(p*11.)))*(.8+.4*g); col=mix(col,vec3(.05,.045,.04),smoothstep(.62,.8,fb(vec3(p.x*.6,p.y*2.,p.z*.6)+9.))*.55*smoothstep(.2,1.,d)); col=mix(col,vec3(.06,.11,.03),uAlgae*.6*smoothstep(.5,.05,d)*smoothstep(.4,.7,n)); col*=(.16+.62*uDay)*exp(-d*.42)*mix(vec3(1.),depthDim(p.y),.6); gl_FragColor=vec4(col,1.);`, { cA: { value: C('#fff') }, cB: { value: C('#fff') }, uSoil: { value: 0 } }, { fp: 'uniform vec3 cA,cB; uniform float uSoil,uAlgae;', mat: { side: THREE.DoubleSide } });
      this.gsm.uniforms.cA.value.set(this.E.sand[0]); this.gsm.uniforms.cB.value.set(this.E.sand[1]); this.gsm.uniforms.uSoil.value = this.E.id === 'aqua' ? 1 : 0; this.gs = this._add(new THREE.Mesh(g, this.gsm));
    }
    _tank() {
      const { W, H, D, hx, hz, level } = this.ter, E = this.E, plane = (w, h, x, y, z, ry, mat, o = {}) => { const m = this._add(new THREE.Mesh(new THREE.PlaneGeometry(w, h, o.sx || 1, o.sy || 1), mat)); m.position.set(x, y, z); m.rotation.y = ry; m.renderOrder = o.ro || 0; return m; };
      /* back wall: a painted distance — silhouettes dissolving into open water */
      const kind = { reef: 0, temple: 0, wreck: 0, empty: 0, malawi: 1, abyss: 1, cave: 1, aqua: 2, amazon: 3, mangrove: 3, kelp: 4 }[E.id] || 0;
      const dist = `vec3 distant(vec2 q){ float y=q.y/uLevel; vec3 c=waterCol(q.y+.5)*(1.02+.3*exp(-dot(vec2(q.x*.06,(y-.9)*1.6),vec2(q.x*.06,(y-.9)*1.6)))); float sh=0.;
 for(int i=0;i<3;i++){ float f=float(i),k=1.6-f*.42,s=0.; vec2 p=q*vec2(.16,.2)*k+f*17.3; float n=fb(vec3(p.x,f*3.,1.5)),r=0.;
  if(uKind<.5){ r=(n*.62+n3(vec3(p.x*4.,f,2.))*.12-.02-f*.05)-y; s=smoothstep(-.01,.05+f*.03,r); }
  else if(uKind<1.5){ float a=n3(vec3(p.x*1.2+3.,f,4.)); r=(a*.75+n*.28-.06-f*.06)-y; s=smoothstep(-.01,.05+f*.03,r); }
  else if(uKind<2.5){ float b=abs(fract(q.x*(.5+f*.2)+n*2.+sin(q.y*.5+f*3.)*.12)-.5); r=(.3+.62*n3(vec3(floor(q.x*(.5+f*.2)+n*2.),f,7.)))-y; s=smoothstep(.3,.12,b+.3*max(0.,y-.2))*smoothstep(-.05,.12,r)*.75; }
  else if(uKind<3.5){ float b=abs(n3(vec3(q.x*(.34+f*.13)+sin(q.y*.24+f)*.5,q.y*.07,f*5.))-.5); s=smoothstep(.085,.03,b)*.9; }
  else { float cx=q.x*(.2+f*.07)+f*.37,b=abs(fract(cx+sin(q.y*.35+uTime*.12+f+floor(cx))*.05)-.5); float lf=n3(vec3(q.x*2.2,q.y*1.6-uTime*.03,f+floor(cx)*7.)); s=smoothstep(.16,.02,b+lf*.14)*.85; }
  sh=max(sh,s*(.62-f*.17)); }
 return mix(c,waterCol(q.y*.35)*.5,sh); }`;
      const wallFrag = m => `if(vWP.y>uLevel) discard; vec3 n=normalize(vN); vec2 q=vec2(dot(vWP.xz,vec2(n.z,-n.x)),vWP.y); vec3 c=distant(q); float al=smoothstep(.85-.55*uAlgae,1.1-.4*uAlgae,fb(vWP*.5+n*3.)+.2*n3(vWP*7.)); c=mix(c,vec3(.03,.06,.015)*(.2+uDay),al*uAlgae*.5); c*=mix(1.,volAO(vWP+n*.2,n),.6); c*=.12+.88*uDay; ${m} gl_FragColor=vec4(waterFog(c,vWP),1.);`;
      const wallU = { uKind: { value: kind } }, wallO = { fp: 'uniform float uKind,uAlgae;' + MIRROR + dist }, back = basic(wallFrag(''), wallU, wallO);
      this.panes = []; const wall = (m, nx, nz) => { m.userData.n = [nx, nz]; this.panes.push(m); return m; };
      wall(plane(W, H, 0, H / 2, -hz, 0, back), 0, 1); wall(plane(W, H, 0, H / 2, hz, Math.PI, back), 0, -1);
      const side = basic(wallFrag('vec3 rd=normalize(vWP-cameraPosition),r=reflect(rd,n); float dn=abs(dot(rd,n)),f=pow(1.-dn,1.4); if(dn<.82){ vec3 m=mirrorTap(vWP,r,.12)*mix(.8,.98,f); m=mix(m,waterCol(vWP.y)*.85,.15); c=mix(m,c,smoothstep(.5,.8,dn)); }'), wallU, wallO);
      wall(plane(D, H, -hx, H / 2, 0, Math.PI / 2, side), 1, 0); wall(plane(D, H, hx, H / 2, 0, -Math.PI / 2, side), -1, 0);
      /* water surface, seen from below as a rippling mirror and from above as glossy water */
      this.uRip = { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, -9, 0)) }; const RIP = `uniform vec4 uRip[8]; uniform float uFlow; float wh(vec2 p){ float t=uTime,h=0.; h+=sin(p.x*.9+t*1.3+sin(p.y*.7+t*.6))*.5; h+=sin(p.y*1.5-t*1.1+p.x*.6)*.32; h+=sin((p.x+p.y)*2.6+t*2.1)*.16+sin((p.x*1.9-p.y*2.9)*1.4-t*2.6)*.1+sin((p.x*4.1+p.y*3.3)+t*3.4)*.05; h*=.022*(.45+uFlow*.75); for(int i=0;i<8;i++){ float a=t-uRip[i].z; if(a>0.&&a<3.){ float d=distance(p,uRip[i].xy),w=d-a*2.6; h+=uRip[i].w*sin(w*6.)*exp(-w*w*1.8)*exp(-a*1.6); } } return h; }`;
      const surf = basic(`vec2 p=vWP.xz; float e=.05; vec3 n=normalize(vec3(wh(p-vec2(e,0.))-wh(p+vec2(e,0.)),2.*e,wh(p-vec2(0.,e))-wh(p+vec2(0.,e)))); vec3 rd=normalize(vWP-cameraPosition);
 if(cameraPosition.y<vWP.y){ vec3 r=reflect(rd,-n); r.y=-abs(r.y); vec3 c=mirrorTap(vWP,normalize(r+vec3(n.x,0.,n.z)*.6),.05); float g=max(0.,n.x*uSun.x+n.z*.4); vec3 cs=texture2D(uCaus,p/uCauScale*1.3).rgb; c=c*vec3(.82,.95,1.)+uTop*(.05+cs*.42)*uDay+uTop*pow(clamp(.5+8.*g,0.,1.),4.)*.1*uDay; gl_FragColor=vec4(waterFog(c,vWP),1.); }
 else { float f=.02+.98*pow(1.-max(0.,dot(-rd,n)),5.); vec3 r=reflect(rd,n); float dwn=smoothstep(.25,.62,-rd.y),lamp=smoothstep(.86,.99,r.y)*(1.-smoothstep(.0,.35,abs(r.z)))*uDay*(1.-dwn),gl=pow(max(0.,dot(n,normalize(vec3(.12,1.,.3)-rd*.35))),900.)*uDay*dwn; vec3 c=vec3(.03,.045,.05)*(.4+uDay)+vec3(3.2)*lamp*f*4.; gl_FragColor=vec4(c+uTop*.03+vec3(.9)*gl,clamp(f+lamp*.5+gl*.5+mix(.12,.05,dwn),0.,1.)); }`, { uRip: this.uRip }, { fp: MIRROR + RIP, vp: 'uniform float uTime;' + RIP, vm: 'p.y+=wh(p.xz);', mat: { side: THREE.DoubleSide, transparent: true } });
      this.surf = this._add(new THREE.Mesh(new THREE.PlaneGeometry(W, D, 90, 44).rotateX(-Math.PI / 2), surf)); this.surf.position.y = level; this.surf.renderOrder = 1;
      /* meniscus line where water meets the front pane */
      const men = basic(`float k=1.-abs(vUv.y*2.-1.); gl_FragColor=vec4(mix(uTop,vec3(1.),.6)*(.2+uDay)*k*k*.9,k*k*.75);`, {}, { mat: { transparent: true, depthWrite: false } }); this.men = this._add(new THREE.Group()); this.men.position.y = level; [[W, 0, hz + .005, 0], [W, 0, -hz - .005, Math.PI], [D, hx + .005, 0, Math.PI / 2], [D, -hx - .005, 0, -Math.PI / 2]].forEach(([w, x, z, ry]) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, .1), men); m.position.set(x, 0, z); m.rotation.y = ry; m.renderOrder = 9; this.men.add(m); });
      /* front pane: algae film + a ghost of the room */
      this.algT.minFilter = THREE.LinearFilter; const pane = basic(`vec4 a=texture2D(tA,vUv); float n=fb(vWP*1.8),sp=n3(vWP*9.); float k=clamp(a.r*(.55+.9*n)+smoothstep(.55,.95,a.r+sp*.5-.2)*.35,0.,1.); vec3 g=mix(vec3(.1,.16,.03),vec3(.05,.08,.015),sp)*(.12+uDay); vec3 rd=normalize(vWP-cameraPosition); float str=smoothstep(.05,.0,abs(vUv.x-.16-vUv.y*.05+dot(cameraPosition.xz,vec2(vN.z,-vN.x))*.012))*.5+smoothstep(.02,.0,abs(vUv.x-.235-vUv.y*.05+dot(cameraPosition.xz,vec2(vN.z,-vN.x))*.012))*.35; vec3 refl=vec3(.55,.75,.8)*str*.022*smoothstep(0.,.5,vUv.y); gl_FragColor=vec4(g*k+refl,k*.8);`, { tA: { value: this.algT } }, { fp: 'uniform sampler2D tA;', mat: { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } });
      this.pane = plane(W, H, 0, H / 2, hz + .02, 0, pane, { ro: 10 }); plane(W, H, 0, H / 2, -hz - .02, Math.PI, pane, { ro: 10 }); plane(D, H, hx + .02, H / 2, 0, Math.PI / 2, pane, { ro: 10 }); plane(D, H, -hx - .02, H / 2, 0, -Math.PI / 2, pane, { ro: 10 });
      /* glass edges & rim */
      const edge = basic(`float f=pow(1.-abs(dot(normalize(vWP-cameraPosition),normalize(vN))),2.); vec3 c=mix(vec3(.05,.2,.17),vec3(.35,.75,.66),f)*(.1+.55*uDay)+uTop*.05; gl_FragColor=vec4(c,.86);`, {}, { mat: { transparent: true } }), gT = .16, bx = (w, h, d, x, y, z, m) => { const q = this._add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m)); q.position.set(x, y, z); return q; };
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) bx(gT, H, gT, sx * (hx + gT / 2), H / 2, sz * (hz + gT / 2), edge).renderOrder = 11; for (const sz of [-1, 1]) bx(W, .07, gT, 0, H, sz * (hz + gT / 2), edge).renderOrder = 11; for (const sx of [-1, 1]) bx(gT, .07, D, sx * (hx + gT / 2), H, 0, edge).renderOrder = 11;
    }
    _room() {
      const { W, H, D, hx, hz } = this.ter, bx = (w, h, d, x, y, z, m) => { const q = this._add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m)); q.position.set(x, y, z); return q; };
      const room = basic(`vec3 rd=normalize(vWP-cameraPosition),ce=vec3(0.,uLevel*.55,0.)-cameraPosition; float tc=max(dot(ce,rd),0.); vec3 of=rd*tc-ce; vec2 q=vec2(length(of.xz)*sign(of.x+1e-4),of.y)/vec2(uBox.x*1.6,uLevel*1.35); float g=exp(-dot(q,q)*.9); vec3 wd=normalize(vWP); float pl=n3(wd*46.)*.5+n3(wd*140.)*.5; vec3 c=vec3(.0115,.0135,.014)*(.85+.3*pl)+uTop*g*.05*(.15+uDay)+vec3(.9,.85,.7)*exp(-dot(q-vec2(0.,1.1),q-vec2(0.,1.1))*2.6)*.035*uDay; gl_FragColor=vec4(c,1.);`, {}, { mat: { side: THREE.DoubleSide } });
      this._add(new THREE.Mesh(new THREE.SphereGeometry(150, 40, 24), room)); 
      const wood = basic(`vec3 p=vWP; float ex=step(.5,abs(vN.x)); vec3 g=mix(p,p.zyx,ex); float wv=fb(g*vec3(.12,.5,.5))*2.6,ring=fract((g.y+wv*1.4+g.z*.4)*1.15),v=smoothstep(0.,.7,ring)*(1.-smoothstep(.78,1.,ring))*.55+fb(vec3(g.x*.7,g.y*16.,g.z*16.)+wv)*.6,po=smoothstep(.62,.8,n3(vec3(g.x*2.2,g.y*42.,g.z*42.))); float wd=mix(uBox.x,uBox.z*1.35,ex),l=smoothstep(.0,.012,abs(fract(g.x/wd*1.5+.5)-.5)); vec3 c=mix(vec3(.03,.018,.011),vec3(.098,.058,.034),v)*(1.-po*.35)*(.55+.45*uDay); float t=max(0.,vN.y); c+=vec3(.05,.045,.04)*t*(.3+uDay)+uTop*t*.05*uDay; c*=mix(.4,1.,exp(-max(0.,-p.y)*.13)); c*=mix(1.,.55+.45*l,step(vN.y,.5)); gl_FragColor=vec4(c,1.);`);
      bx(W + 1.4, .5, D + 1.4, 0, -.28, 0, wood); bx(W + .7, 9, D + .7, 0, -5.03, 0, wood);
      const fl = basic(`float d=length(vWP.xz)/uBox.x; vec3 p=vWP; float bd=floor(p.z*.42),fw=clamp(1.-fwidth(p.z)*2.,0.,1.),g=mix(.5,fb(vec3(p.x*.5+h31(vec3(bd,1.,2.))*40.,bd,p.z*5.)),fw),sm=mix(1.,smoothstep(.0,.03,abs(fract(p.z*.42)-.5)*2.),fw); vec3 c=vec3(.02,.0165,.0135)*(.55+.9*g)*(.8+.3*h31(vec3(bd,3.,4.))*fw)*mix(.5,1.,sm); c=c*(.5+1.2*exp(-d*.7))+uTop*exp(-d*1.25)*.035*uDay*(.6+.5*g); c*=smoothstep(.95,1.7,max(abs(p.x)/(uBox.x+.35),abs(p.z)/(uBox.z+.35))*.95)*.75+.25; c=mix(c,vec3(.0105,.0125,.013),smoothstep(1.6,6.5,d)); gl_FragColor=vec4(c,1.);`), f = this._add(new THREE.Mesh(new THREE.CircleGeometry(149, 48).rotateX(-Math.PI / 2), fl)); f.position.y = -9.5;
      const met = basic(`float f=.5+.5*vN.y; gl_FragColor=vec4(vec3(.05,.055,.058)*(.35+f),1.);`), lamp = basic(`float s=.65+.35*smoothstep(.5,.2,abs(fract(vUv.x*24.)-.5)); gl_FragColor=vec4(uLC*s,1.);`, { uLC: this.uLC = { value: C('#fff') } }, { fp: 'uniform vec3 uLC;' });
      this.lampY = H + 2.4; const lg = this.lamp = this._add(new THREE.Group()), put = q => { lg.add(q); return q; }; put(bx(W * .82, .34, 1.7, 0, this.lampY, 0, met)); const L = put(new THREE.Mesh(new THREE.PlaneGeometry(W * .79, 1.3).rotateX(Math.PI / 2), lamp)); L.position.y = this.lampY - .18; for (const s of [-1, 1]) put(bx(.035, 60, .035, s * W * .3, this.lampY + 30, 0, met));
    }
    propMesh(p) {
      const e = A.PROPS[p.type], g = A.propGeo(p.type, p.seed), m = new THREE.Mesh(g, e.mat === 'glass' || e.mat === 'mirror' ? this.mat[e.mat] : this.need(e.mat)); m.userData.keep = 1; m.userData.id = p.id; m.matrixAutoUpdate = false; m.castShadow = e.mat !== 'glass'; m.receiveShadow = true; if (e.mat === 'glass') m.renderOrder = 7; return m;
    }
    syncProps() {
      const ids = new Set(); for (const p of this.eco.props) { ids.add(p.id); let m = this.pm.get(p.id); if (!m) { m = this.propMesh(p); this.root.add(m); this.pm.set(p.id, m); } this.ter.matrixOf(p, m.matrix); m.matrixWorldNeedsUpdate = true; }
      for (const [id, m] of this.pm) if (!ids.has(id)) { this.root.remove(m); this.pm.delete(id); } this.shadowDirty = 3;
    }
    /* props changed for good: new terrain grids, occlusion volume and sand */
    reshape() { this.ter.rebuild(); this._ground(); this.syncProps(); this._occ(); }
    syncFlora(all) {
      const groups = {}; for (const f of this.eco.flora) (groups[f.t + (f.v || 0)] = groups[f.t + (f.v || 0)] || []).push(f);
      for (const k in this.fl) if (!groups[k]) this.fl[k].im.count = 0;
      for (const k in groups) {
        const L = groups[k], type = L[0].t, F = A.FLORA[type]; let o = this.fl[k];
        if (!o || o.cap < L.length) { if (o) { this.root.remove(o.im); o.im.dispose(); } const cap = Math.ceil(L.length * 1.4) + 4, base = o ? o.base : (F.geo(rng(type.length * 97 + type.charCodeAt(1) * 7 + (L[0].v || 0) * 31)).build2()), g = o ? o.g : base; this.fmat = this.fmat || {}; const M = this.fmat[type] = this.fmat[type] || matFlora(type, F); const im = new THREE.InstancedMesh(g, M.mat, cap); im.customDepthMaterial = M.dep; im.castShadow = !F.litter && !['carpet', 'zoa', 'bubble', 'monti'].includes(type); im.receiveShadow = true; im.frustumCulled = false; im.userData.keep = 0; g.setAttribute('aI', new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4)); im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3); this.root.add(im); o = this.fl[k] = { im, cap, g, base, type }; }
        const a = o.g.attributes.aI, im = o.im; im.count = L.length;
        L.forEach((f, i) => {
          const s = f.s * (F.coral ? lerp(.5, 1.05, Math.min(1, f.g)) : lerp(.22, 1, Math.pow(Math.min(1, f.g), .7))); const cl = F.cling || (F.coral ? .5 : .15); tmpN.set(f.n ? f.n[0] * cl : 0, f.n ? lerp(1, Math.sqrt(Math.max(.02, 1 - f.n[0] * f.n[0] - f.n[1] * f.n[1])), cl) : 1, f.n ? f.n[1] * cl : 0).normalize(); tmpQ.setFromUnitVectors(UP, tmpN).multiply(qa.setFromAxisAngle(UP, f.r)); tmpM.compose(tmpP.set(f.x, f.y, f.z), tmpQ, tmpS.setScalar(s)); im.setMatrixAt(i, tmpM);
          a.setXYZW(i, F.coral ? .35 + f.g * .75 : 1, (f.r * 1.7) % 1, f.hp === undefined ? 1 : f.hp, f.sh || 0); if (F.hues) { tc.set(F.hues[f.h % F.hues.length]); im.setColorAt(i, tc); } else { const v = .82 + ((f.r * 7.3) % 1) * .34; im.setColorAt(i, tc.setRGB(v * (1 + ((f.r * 3.1) % 1) * .14), v, v)); }
        }); im.instanceMatrix.needsUpdate = true; a.needsUpdate = true; im.instanceColor.needsUpdate = true;
      } this.shadowDirty = Math.max(this.shadowDirty || 0, 1);
    }
    clearFloraCache() { this.fmat = null; }
    _foods() {
      const mk = (name, fn, col, cap, o = {}) => { const g = new A.Geo(); fn(g, rng(7)); const b = g.build(); ['aA', 'aP', 'aG', 'uv'].forEach(k => b.deleteAttribute(k)); const m = A.patchWater(new THREE.MeshStandardMaterial(Object.assign({ vertexColors: true, roughness: .7, side: THREE.DoubleSide }, o)), { key: 'food' }); const im = new THREE.InstancedMesh(b, m, cap); im.frustumCulled = false; im.castShadow = true; im.count = 0; this.food[name] = im; this.root.add(im); }, mx = A.mixc, n3 = A.noise3;
      const lump = (c1, c2, r, f, a) => g => g.ball([0, 0, 0], r, { su: 12, sv: 16, mod: d => 1 + (A.fbm3(d[0] * f + 3, d[1] * f, d[2] * f, 3) - .5) * a, col: d => mx(c1, c2, clamp(A.fbm3(d[0] * f * 1.6, d[1] * f * 1.6 + 5, d[2] * f * 1.6, 3) * 1.8 - .4)) });
      mk('flake', (g, R) => { g.grid(4, 12, (u, v) => { const a = v * TAU, r = u * (.8 + .35 * n3(Math.cos(a) * 2, Math.sin(a) * 2, 1)); return { p: [Math.cos(a) * r, .12 * n3(Math.cos(a) * r * 3, 5, Math.sin(a) * r * 3), Math.sin(a) * r], col: mx('#c8502a', '#e8a050', R()) }; }, { wrap: true }); }, 0, 160);
      mk('pellet', lump('#6a4a2a', '#9a7444', 1, 3, .3), 0, 120); mk('worm', g => { for (let i = 0; i < 4; i++) g.tube(Array.from({ length: 9 }, (_, k) => V(Math.sin(k * .9 + i * 2) * .5, Math.cos(k * .7 + i) * .4, (k - 4) * .22 + i * .1)), () => .07, 5, { col: '#c01c1c' }); }, 0, 60);
      mk('shrimp', g => { g.tube([V(-.9, .1, 0), V(-.4, .35, 0), V(.2, .32, 0), V(.7, 0, 0), V(.75, -.45, 0)], t => .26 * Math.sin(t * 2.5 + .45), 8, { col: t => mx('#e8b8a0', '#f0d8c8', Math.sin(t * 22) * .5 + .5) }); }, 0, 90);
      mk('meat', lump('#b8362e', '#e08878', [1.1, .7, .8], 1.8, .7), 0, 30, { roughness: .4 }); mk('fishmeat', lump('#e8d8cc', '#c8a094', [1.3, .6, .7], 1.6, .6), 0, 30, { roughness: .45 }); mk('leaf', g => { g.grid(8, 6, (u, v) => { const a = v * 2 - 1, w = Math.sin(clamp(u * .95 + .04) * Math.PI) * .62; return { p: [(u - .5) * 2.4, a * a * .18 + Math.sin(u * 9) * .06 * a, a * w], col: mx('#4a8a2a', '#a8d060', Math.abs(a) < .1 ? .9 : u * .4) }; }); }, 0, 24);
      mk('wafer', g => { g.grid(6, 18, (u, v) => { const a = v * TAU, q = u < .5 ? u * 2 : 1, y = u < .5 ? .16 : lerp(.16, -.16, (u - .5) * 2); return { p: [Math.cos(a) * q, y, Math.sin(a) * q], col: mx('#3a5a2a', '#6a8a3a', n3(Math.cos(a) * q * 5, 1, Math.sin(a) * q * 5)) }; }, { wrap: true }); }, 0, 40); mk('egg', g => g.ball([0, 0, 0], 1, { su: 6, sv: 9, col: d => mx('#ffffff', '#d8ccc0', clamp(.5 - d[1] * .6)) }), 0, 720, { roughness: .16 }); mk('foam', g => g.ball([0, 0, 0], 1, { su: 5, sv: 8, col: () => mx('#ffffff', '#ffffff', 0) }), 0, 240, { roughness: .04, transparent: true, opacity: .62, depthWrite: false }); this.food.foam.renderOrder = 6; this.food.foam.castShadow = false; for (const k of ['egg', 'foam']) { const m = this.food[k]; m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(m.instanceMatrix.count * 3).fill(1), 3); }
    }
    /* list = {kind:[{x,y,z,s,r}]} */
    drawFood(kind, list) { const im = this.food[kind]; if (!im) return; const n = Math.min(list.length, im.instanceMatrix.count); for (let i = 0; i < n; i++) { const f = list[i]; tmpM.compose(tmpP.set(f.x, f.y, f.z), tmpQ.setFromEuler(new THREE.Euler(f.rx || 0, f.r || 0, f.rz || 0)), tmpS.setScalar(f.s)); im.setMatrixAt(i, tmpM); if (f.c) im.setColorAt(i, f.c); } if (n && list[0].c) im.instanceColor.needsUpdate = true; im.count = n; im.instanceMatrix.needsUpdate = true; }
    /* algae on the front pane; amounts live in algA so scraping persists while running */
    _algae(init) { const a = this.algA, W = 192, H = 96, lv = this.eco.water ? this.eco.water.algae : 0; if (init) for (let i = 0; i < a.length; i++) a[i] = lv; const im = this._ai || (this._ai = this.algG.createImageData(W, H)); for (let i = 0; i < a.length; i++) { im.data[i * 4] = clamp(a[i]) * 255; im.data[i * 4 + 3] = 255; } this.algG.putImageData(im, 0, 0); this.algT.needsUpdate = true; }
    growAlgae(d) { const a = this.algA; for (let i = 0; i < a.length; i++) a[i] = clamp(a[i] + d * (.6 + .8 * A.hash2(i % 192 >> 2, i / 192 >> 2)), 0, 1); this._ad = 1; }
    scrape(g, r) { const { H } = this.ter, W = g.w, y = g.y, cx = g.u * 192, cy = (1 - y / H) * 96, k = 192 / W, R = r * k, a = this.algA; let got = 0; for (let j = Math.max(0, cy - R | 0); j < Math.min(96, cy + R); j++) for (let i = Math.max(0, cx - R | 0); i < Math.min(192, cx + R); i++) { const d = Math.hypot(i - cx, j - cy) / R; if (d < 1) { const q = a[j * 192 + i], n = q * smooth(.6, 1, d); got += q - n; a[j * 192 + i] = n; } } this._ad = 1; return got / a.length; }
    ripple(x, z, s = .1) { const u = this.uRip && this.uRip.value; if (!u) return; const i = (this._ri = ((this._ri || 0) + 1) % 8); u[i].set(x, z, U.uTime.value, Math.min(.12, s * .35)); }
    puff(x, y, z, n = 6, col, s = .3) { const R = Math.random, c = col || this.E.sand[1]; for (let i = 0; i < n; i++) this.fx.add(1, x + (R() - .5) * s, y + R() * s * .4, z + (R() - .5) * s, (R() - .5) * 1.6 * s * 3, R() * 1.4 * s * 3, (R() - .5) * 1.6 * s * 3, s * (.5 + R() * .7), 1.4 + R() * 1.6, c, .5, 1.6); }
    bubbles(x, y, z, n = 1, s = .06, sp = .15) { const R = Math.random; for (let i = 0; i < n; i++) this.fx.add(0, x + (R() - .5) * sp, y + (R() - .5) * sp, z + (R() - .5) * sp, (R() - .5) * .5, .5, (R() - .5) * .5, s * (.4 + R() * .9), 30, '#fff', 1); }

    /* ───────── light: hour 0-24, set.hours = photoperiod, set.light = intensity ───────── */
    light(hour, set, steady) {
      const E = this.E, L = set.hours === undefined ? 10 : set.hours, on = 12.5 - L / 2, off = 12.5 + L / 2; let f = smooth(on - .5, on + 1, hour) * (1 - smooth(off - 1, off + .5, hour)); if (L <= .01) f = 0; if (steady !== undefined) f = steady; this.day = f;
      const warm = 1 - smooth(on, on + 2.2, hour) * (1 - smooth(off - 2.2, off, hour)), k = (set.light === undefined ? .7 : set.light) / .7, e = this.e, H = this.ter.H; const a = (hour - 12.5) / 12 * 1.1;
      U.uSun.value.set(Math.sin(a) * .5 + .12, 1, .3).normalize(); e.sun.position.copy(U.uSun.value).multiplyScalar(H * 1.7).add(tmpP.set(0, this.ter.level * .3, 0)); e.sun.target.position.set(0, this.ter.level * .3, 0); e.sun.target.updateMatrixWorld();
      const night = E.dark ? .5 : 1; e.sun.color.set('#7aa4ff').lerp(tc.set(E.sun).lerp(new THREE.Color('#ffb070'), warm * .55), smooth(0, .35, f)); e.sun.intensity = lerp(.4 * night, E.sunI * 1.25 * (.35 + .65 * k), f); e.hemi.color.set('#22406a').lerp(tc.set(E.hemi[0]), f); e.hemi.groundColor.set('#0a1218').lerp(tc.set(E.hemi[1]), f); e.hemi.intensity = lerp(.55, E.dark ? .6 : 1.25, f); e.fill.color.set('#3a5a8a').lerp(tc.set(E.fill), f); e.fill.intensity = lerp(.34, E.dark ? .45 : 1.15, f); this.scene.environmentIntensity = 1;
      U.uDay.value = lerp(.1, 1, f) * lerp(.75, 1.12, clamp(k)); U.uGlow.value = clamp(1 - f * 1.1 + (E.dark ? E.dark * .85 : 0), .05, 1.1); U.uCauStr.value = lerp(.12, 1, f) * (E.dark ? 1 - E.dark * .9 : 1); U.uTop.value.set(E.top).multiplyScalar(lerp(.1, 1, f)); if (f < .7) U.uTop.value.lerp(tc.set('#123a66'), (1 - f) * .35); U.uDeep.value.set(E.deep).multiplyScalar(lerp(.28, 1, f)); if (warm > 0 && f > .05) U.uTop.value.lerp(tc.set('#e88a50'), warm * f * .22);
      e.mVol.uniforms.str.value = E.vol * lerp(.22, 1, f) * 1.5; e.mVol.uniforms.sc.value.copy(e.sun.color).lerp(tc.set(E.top), .45); if (this.uLC) this.uLC.value.copy(e.sun.color).multiplyScalar(lerp(.25, 7, f) * (E.dark ? .4 : 1)); e.mOut.uniforms.expo.value = lerp(1.4, 1.22, f); e.mat && 0;
      [this.mat.rock, this.mat.reef, this.mat.wood, this.mat.plain, this.mat.sand].forEach(m => m && (m.envMapIntensity = lerp(.06, .42, f)));
    }

    /* ───────── camera ───────── */
    /* distance at which the tank fits, for a view direction: nx,ny,nz points from the tank to the lens */
    baseDist(cover, yaw = 0, pitch = 0) {
      const { H, hx, hz } = this.ter, c = this.e.cam, tn = Math.tan(c.fov * Math.PI / 360), cy = Math.abs(Math.cos(yaw)), sy = Math.abs(Math.sin(yaw)), cp = Math.abs(Math.cos(pitch)), sp = Math.abs(Math.sin(pitch)), dep = (sy * hx + cy * hz) * cp + H / 2 * sp, dh = (H * .985 / 2 * cp + (sy * hx + cy * hz) * sp) / tn, dw = (cy * hx + sy * hz) / tn / c.aspect;
      /* head-on the picture fills the screen; turned away the whole tank is shown as an object */
      return lerp(cover ? Math.min(dh, dw) : Math.max(dh, dw), Math.max(dh, dw) * 1.06, smooth(.12, .8, Math.max(sy, sp))) + dep;
    }
    /* from the target toward the lens, how far to the outside of the glass */
    exitDist(n) { const c = this.cam, { hx, hz, H } = this.ter; return Math.max(0, Math.min((Math.sign(n.x || 1) * hx - c.tx) / (n.x || 1e-6), (Math.sign(n.z || 1) * hz - c.tz) / (n.z || 1e-6), ((n.y > 0 ? H : -.3) - c.ty) / (n.y || 1e-6))); }
    viewDir(yaw, pitch) { const cp = Math.cos(pitch); return V(Math.sin(yaw) * cp, Math.sin(pitch), Math.cos(yaw) * cp); }
    resetCam(now) { const c = this.cam; c.follow = null; c.gx = 0; c.gy = this.ter.H * .478; c.gz = 0; c.gyaw = 0; c.gpitch = .035; c.gzoom = 1; c.yaw = Math.atan2(Math.sin(c.yaw || 0), Math.cos(c.yaw || 0)); if (now) { c.tx = c.gx; c.ty = c.gy; c.tz = c.gz; c.yaw = c.gyaw; c.pitch = c.gpitch; c.zoom = c.gzoom; c.d = 0; c.oy = c.op = 0; } c.spin = 0; this.e.mOut.uniforms.ap.value = 0; }
    /* dx, dy in screen widths / heights: all the way round, up to straight down, and up from below the rim */
    orbit(dx, dy) { const c = this.cam; c.spin = 0; c.gyaw -= dx * 2.6; c.gpitch = clamp(c.gpitch + dy * 1.7, c.follow ? -.9 : -.42, 1.5); }
    look(yaw, pitch) { const c = this.cam; if (!c.follow) { c.gx = c.gz = 0; c.gy = this.ter.H * .478; c.gzoom = Math.min(c.gzoom, 1); } c.gyaw = yaw + Math.round((c.gyaw - yaw) / TAU) * TAU; c.gpitch = pitch; }
    _shift(rx, uy) { const c = this.cam, { H, hx, hz } = this.ter, sy = Math.sin(c.yaw), cy = Math.cos(c.yaw), sp = Math.sin(c.pitch), cp = Math.cos(c.pitch); c.gx = clamp(c.gx + rx * cy - uy * sy * sp, -hx, hx); c.gz = clamp(c.gz - rx * sy - uy * cy * sp, -hz, hz); c.gy = clamp(c.gy + uy * cp, H * .08, H * .94); }
    pan(dx, dy) { const c = this.cam; c.follow = null; const tn = Math.tan(this.e.cam.fov * Math.PI / 360), k = (c.d || 20) * tn * 2; this._shift(-dx * k * this.e.cam.aspect, dy * k); }
    zoomBy(k, nx = 0, ny = 0) { const c = this.cam, z0 = c.gzoom; c.gzoom = clamp(c.gzoom * k, .45, 7); if (!c.follow && c.gzoom > 1) { const tn = Math.tan(this.e.cam.fov * Math.PI / 360), d = this.baseDist(true, c.gyaw, c.gpitch), vh = d * tn * (1 / z0 - 1 / c.gzoom); this._shift(nx * vh * this.e.cam.aspect, ny * vh); } if (c.gzoom <= 1 && !c.follow) { c.gy = this.ter.H * lerp(.478, .42, clamp((1 - c.gzoom) * 2)); c.gx *= .7; c.gz *= .7; } }
    updateCam(dt) {
      const c = this.cam, { H, hz, hx, level } = this.ter, t = this.ter, k = 1 - Math.exp(-dt * 5.5), k2 = 1 - Math.exp(-dt * (c.follow ? 2.6 : 5.5)); let gx = c.gx, gy = c.gy, gz = c.gz, gd = 0; if (c.spin && !c.follow) c.gyaw += dt * c.spin;
      if (c.follow) { const f = c.follow(); if (!f) { c.follow = null; this.resetCam(); return; } gx = f.x; gy = f.y; gz = f.z; gd = Math.max(2.6, f.r * 4.8 + .5); U.uCut.value.set(c.tx, c.ty, c.tz, Math.min(1, U.uCut.value.w + dt * 1.6)); U.uCutR.value = Math.max(.3, f.r); } else { U.uCut.value.w = Math.max(0, U.uCut.value.w - dt * 2.5); if (!U.uCut.value.w) U.uCutR.value = 0; }
      if (c.follow) { /* drift round rocks and thickets that hide the subject */ if ((c.lt = (c.lt || 0) - dt) < 0) { c.lt = .35; const z = gd / Math.sqrt(c.gzoom), R = U.uCutR.value, near = []; for (const f of this.eco.flora) { const r = f.s * .32, x = f.x - gx, y = f.y + f.s * .45 - gy, q = f.z - gz; if (x * x + y * y + q * q < (z + r + .5) ** 2) near.push([x, y, q, r + R * .3]); } const clear = (a, p) => { let q = 0; const u = Math.cos(p), d = [Math.sin(a) * u, Math.sin(p), Math.cos(a) * u]; for (let i = 3; i < 13; i++) { const l = i / 12 * z; if (t.dens(gx + d[0] * l, gy + d[1] * l + .1, gz + d[2] * l) > .42) q++; } for (const [x, y, w, r] of near) { const l = x * d[0] + y * d[1] + w * d[2]; if (l < R || l > z) continue; const m = Math.sqrt(Math.max(0, x * x + y * y + w * w - l * l)); if (m < r) q += .5; } return q; }, a0 = c.gyaw, p0 = c.gpitch; let b = null, bs = 1e9; for (const da of [0, .3, -.3, .6, -.6, .95, -.95, 1.3, -1.3]) for (const dp of [0, .2, .42, .68]) { const s = clear(a0 + da, Math.min(p0 + dp, 1.3)) * 2.4 + Math.abs(da) * .8 + dp * 1.1 + (Math.abs(da - (c.oy || 0)) + Math.abs(dp - (c.op || 0))) * .5; if (s < bs) { bs = s; b = [da, dp]; } } c.gy2 = b[0]; c.gp2 = b[1]; } } else c.gy2 = c.gp2 = 0;
      const ko = 1 - Math.exp(-dt * 1.8); c.oy = (c.oy || 0) + ((c.gy2 || 0) - (c.oy || 0)) * ko; c.op = (c.op || 0) + ((c.gp2 || 0) - (c.op || 0)) * ko;
      c.tx += (gx - c.tx) * k2; c.ty += (gy - c.ty) * k2; c.tz += (gz - c.tz) * k2; c.yaw += (c.gyaw + c.oy - c.yaw) * k; c.pitch += (Math.min(c.gpitch + c.op, 1.52) - c.pitch) * k; const n = this.viewDir(c.yaw, c.pitch);
      if (c.follow) c.ex = 0; else c.ex = this.exitDist(n); let d = c.follow ? gd / Math.sqrt(c.gzoom) : c.ex + Math.max(1, this.baseDist(true, c.yaw, c.pitch) - c.ex) / c.gzoom; c.d = c.d ? c.d + (d - c.d) * (c.follow || c.was ? k2 : k) : d; if (Math.abs(c.d - d) < .4) c.was = !!c.follow; d = c.d;
      const cam = this.e.cam; let x = c.tx + n.x * d, y = c.ty + n.y * d, z = c.tz + n.z * d; if (c.follow) { const inn = Math.abs(x) < hx && Math.abs(z) < hz; if (inn) y = Math.max(y, t.ground(x, z) + .45); if (c.gpitch < .75) y = Math.min(y, level - .3); }
      const br = this.still ? 0 : 1; cam.position.set(x + Math.sin(this.t * .11) * .12 * br, Math.max(y + Math.sin(this.t * .13) * .06 * br, -7), z);
      /* panels cover part of the screen: keep the subject centred in what is left */
      const vx = c.shx || 0, vy = c.shy === undefined ? 0 : c.shy; c.vox = (c.vox || 0) + (vx - (c.vox || 0)) * k; c.vo = (c.vo || 0) + (vy - (c.vo || 0)) * k; if (Math.abs(c.vo) + Math.abs(c.vox) > .002) cam.setViewOffset(cam.aspect, 1, c.vox * cam.aspect, c.vo, cam.aspect, 1); else if (cam.view && cam.view.enabled) cam.clearViewOffset();
      this.e.fill.position.set(Math.sin(c.yaw - .2) * 20, 7, Math.cos(c.yaw - .2) * 20); cam.up.set(0, 1, 0); if (Math.abs(c.pitch) > 1.35) cam.up.set(-Math.sin(c.yaw) * .6, .8, -Math.cos(c.yaw) * .6).normalize(); cam.lookAt(c.tx, c.ty, c.tz); cam.updateMatrixWorld(); const o = this.e.mOut.uniforms; this.dof = o.ap.value > .05; o.focus.value = d; o.ap.value += ((c.follow ? .9 : clamp((c.gzoom - 1.6) * .35, 0, .7)) - o.ap.value) * k; U.uVP.value.copy(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
      /* only the far panes show a distance behind the water; the lamp is drawn up when you look in from above */
      if (this.panes) for (const m of this.panes) { const [a, b] = m.userData.n; m.visible = (cam.position.x + a * hx) * a + (cam.position.z + b * hz) * b > .02; } if (this.lamp) { const q = smooth(.16, .6, c.pitch) * (c.follow && y < level ? 0 : 1); this.lamp.position.y = q * 46; this.lamp.visible = q < .98; }
    }
    /* picking helpers in normalised device coordinates */
    ray(nx, ny) { const c = this.e.cam, o = c.position.clone(), d = V(nx, ny, .5).unproject(c).sub(o).normalize(); return { o, d }; }
    enter(r) { const { hx, hz, H } = this.ter; let t0 = 0, t1 = 1e9; for (const [o, d, a, b] of [[r.o.x, r.d.x, -hx, hx], [r.o.y, r.d.y, 0, H], [r.o.z, r.d.z, -hz, hz]]) { const u = (a - o) / (d || 1e-6), v = (b - o) / (d || 1e-6); t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v)); } return t1 > t0 ? [t0, t1] : null; }
    pickGround(r, onTop) { const e = this.enter(r); if (!e) return null; const f = onTop ? 'top' : 'ground'; for (let t = e[0]; t < e[1]; t += .12) { const x = r.o.x + r.d.x * t, y = r.o.y + r.d.y * t, z = r.o.z + r.d.z * t; if (y <= this.ter[f](x, z)) return V(x, this.ter[f](x, z), z); } const t = e[1] - .02, x = r.o.x + r.d.x * t, z = clamp(r.o.z + r.d.z * t, -this.ter.hz + 1, this.ter.hz - .5); return V(clamp(x, -this.ter.hx + .5, this.ter.hx - .5), this.ter[f](x, z), z); }
    pickMid(r, depth = .55) { const e = this.enter(r); if (!e) return null; const t = lerp(e[0], e[1], depth); return V(r.o.x + r.d.x * t, r.o.y + r.d.y * t, r.o.z + r.d.z * t); }
    /* nearest pane the ray enters by: point, plus u (0-1 left to right as seen from outside) and pane width */
    pickGlass(r) { const { hx, hz, H, W, D } = this.ter; let best = null; for (const [nx, nz, h, w] of [[0, 1, hz, W], [0, -1, hz, W], [1, 0, hx, D], [-1, 0, hx, D]]) { const dn = r.d.x * nx + r.d.z * nz; if (dn >= 0) continue; const t = (h - (r.o.x * nx + r.o.z * nz)) / dn, x = r.o.x + r.d.x * t, y = r.o.y + r.d.y * t, z = r.o.z + r.d.z * t, q = x * nz - z * nx; if (t > 0 && Math.abs(q) < w / 2 && y > 0 && y < H && (!best || t < best.t)) best = { t, x, y, z, nx, nz, u: q / w + .5, w }; } return best; }
    pickProp(r) { const rc = this._rc || (this._rc = new THREE.Raycaster()); rc.set(r.o, r.d); let best = null; for (const [id, m] of this.pm) { m.updateMatrixWorld(true); const h = rc.intersectObject(m, false)[0]; if (h && (!best || h.distance < best.d)) best = { id, d: h.distance }; } return best; }

    update(dt, now) {
      this.t += dt; U.uTime.value += dt; const w = this.eco.water, s = this.eco.set, R = Math.random, t = this.ter; U.uAlgae.value += (clamp((w.algae - .12) * 1.15) - U.uAlgae.value) * .05; U.uDetr.value += (clamp(w.detritus) - U.uDetr.value) * .05; U.uMurk.value += (clamp(w.turb) * .13 * (27 / t.W) - U.uMurk.value) * .04; U.uFlow.value = .25 + (s.flow === undefined ? this.E.flow : s.flow) * 1.1; U.uAge.value = clamp(this.eco.time / 60 * .7 + .3);
      if (this.drain > 0) { this.drain -= dt; } const lk = this.drain > 0 ? 1 - .16 * smooth(0, 1.6, 5 - this.drain) * smooth(0, 2.4, this.drain) : 1; this.levelNow = t.level * lk; U.uLevel.value = this.levelNow; if (this.surf) { this.surf.position.y = this.levelNow; this.men.position.y = this.levelNow; }
      if (this._ad && (this._at = (this._at || 0) + dt) > .08) { this._at = 0; this._ad = 0; this._algae(); }
      /* life in the water column */
      if (this.fx.n < this.fx.cap * .55 && R() < dt * 16) this._mote(); const air = .35 + (s.air || 0) * 1.4; for (const a of t.air) if (R() < dt * 9 * a.n * air) this.bubbles(a.x, a.y, a.z, 1, .07, .2 * a.s); if (s.air > .05 && !this.E.dark) { if (R() < dt * 26 * s.air) this.bubbles(t.hx * .93, t.ground(t.hx * .93, -t.hz * .8) + .2, -t.hz * .82, 1, .06, .35); }
      for (const a of t.smoke) { if (R() < dt * 13) this.fx.add(1, a.x + (R() - .5) * .1, a.y, a.z, (R() - .5) * .3 + .12, 2 + R(), (R() - .5) * .3, .22 * a.s * .3, 3.2, '#14161a', .6, 5); if (R() < dt * 6) this.fx.add(2, a.x, a.y, a.z, (R() - .5) * .4, 1.2 + R(), (R() - .5) * .4, .09, .7, '#ff7a30', .4); }
      if (this.day > .7 && R() < dt * 2.2) { const f = this.eco.flora[(R() * this.eco.flora.length) | 0]; if (f && A.FLORA[f.t].plant && f.hp > .7) this.bubbles(f.x, f.y + f.s * .6, f.z, 1, .025, .1); }
      this.fx.update(dt, this.t, this); this.updateCam(Math.min(dt * 1, .1)); U.uPrev.value = this.e.h1 ? this.e.h1.texture : null;
    }
  };
})(window.AQ);
