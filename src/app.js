{
THREE.ColorManagement.legacyMode = false; // hex colours are sRGB
const $ = id => document.getElementById(id), cv = $('c'), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const lerp = (a, b, t) => a + (b - a) * t, clamp01 = t => Math.min(1, Math.max(0, t)), ease = t => t * t * (3 - 2 * t), U = .01;
const each = (id, f) => document.querySelectorAll(`[data-do=${id}]`).forEach(f);
const label = (id, text, on) => each(id, b => { b.lastElementChild.textContent = text; if (on !== undefined) b.setAttribute('aria-pressed', on); });
class Spring { constructor(k = 120, c = 9) { this.k = k; this.c = c; this.x = this.v = this.to = 0; } kick(v) { this.v += v; }
  step(dt) { for (let i = 0; i < 2; i++) { this.v += ((this.to - this.x) * this.k - this.v * this.c) * dt / 2; this.x += this.v * dt / 2; } return this.x; } }

// ================= stage
const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
let pr = Math.min(devicePixelRatio || 1, 2); renderer.setPixelRatio(pr);
renderer.outputEncoding = THREE.sRGBEncoding; renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false; // redrawn only when something moved
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(32, 1, .2, 120), controls = new THREE.OrbitControls(camera, cv);
Object.assign(controls, { enableDamping: true, dampingFactor: .07, enablePan: false, rotateSpeed: .8, minDistance: 3.2, maxDistance: 27, maxPolarAngle: 1.53 });
const pm = new THREE.PMREMGenerator(renderer);
const room = (wall, boxes) => { const r = new THREE.Scene(); r.add(new THREE.Mesh(new THREE.SphereGeometry(30, 16, 12), new THREE.MeshBasicMaterial({ color: wall, side: THREE.BackSide })));
  for (const [x, y, z, w, h, c, k] of boxes) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); r.add(m); }
  return pm.fromScene(r, .02).texture; };
const envC = room('#2a1622', [[0, 14, 0, 9, 5, '#ffe9dc', 9], [-13, 5, 6, 3, 9, '#ff9a78', 7], [12, 4, -8, 5, 7, '#c79bff', 5], [3, 3, 14, 10, 1.2, '#ffffff', 5]]);
const envP = room('#c4bcb2', [[-7, 11, 8, 8, 6, '#fff6ea', 5], [12, 4, 4, 3, 9, '#ffffff', 3], [-12, 2, -6, 5, 8, '#ffd37a', 2.5], [4, 6, -12, 9, 3, '#ffffff', 3]]);
const sun = new THREE.DirectionalLight('#fff1e6', 1); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -.0008; sun.shadow.normalBias = .025;
Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, far: 22 });
const rim = new THREE.DirectionalLight('#ff8fb0', 0), sky = new THREE.HemisphereLight('#ffffff', '#d8b8a0', 1);
rim.position.set(6, 3.5, 4); scene.add(sun, rim, sky);
const sheet = s => { const t = new THREE.TextureLoader().load(s); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; return t; };
const disc = (n, stops) => { const c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'), h = n / 2, r = x.createRadialGradient(h, h, 0, h, h, h); stops.forEach(([o, k]) => r.addColorStop(o, k)); x.fillStyle = r; x.fillRect(0, 0, n, n); return new THREE.CanvasTexture(c); };
const glowTex = disc(64, [[0, '#fff'], [.15, '#a0a0a0'], [.3, '#505050'], [.45, '#222'], [.6, '#0d0d0d'], [.75, '#040404'], [.88, '#010101'], [1, '#000']]);
const add = o => ({ map: glowTex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false, ...o });

// Every gem is a lamp, and the core is a seventh for eruptions. Worked out in the material itself, which is
// far cheaper than seven real lights: xyz is where it sits (camera space), w how bright it is right now.
const L = { uL: { value: Array.from({ length: 7 }, () => new THREE.Vector4(0, 0, 0, 0)) }, uLC: { value: Array.from({ length: 7 }, () => new THREE.Color('#ff7a2e')) } };
const LP = { uL: { value: L.uL.value.map(v => v.clone()) }, uLC: L.uLC };
const LAMP_HEAD = 'uniform vec4 uL[7];uniform vec3 uLC[7];\n';
const lamps = (reach, wrap, gloss, shine) => `#include <lights_fragment_end>
  for(int k=0;k<7;k++){ if(uL[k].w<.05)continue; vec3 td=uL[k].xyz+vViewPosition; float d2=dot(td,td); if(uL[k].w<.07*d2*${reach})continue; vec3 ld=td/sqrt(d2);
    float at=uL[k].w/(1.+d2*${reach}), df=max(0.,(dot(normal,ld)+${wrap})/(1.+${wrap})), sp=pow(max(0.,dot(normal,normalize(ld+geometry.viewDir))),${gloss});
    reflectedLight.directDiffuse+=material.diffuseColor*uLC[k]*df*df*at; reflectedLight.directSpecular+=uLC[k]*mix(vec3(1.),material.specularColor*3.,.5)*sp*at*${shine}; }`;

// ================= citadel, traced from the first drawing
const cit = new THREE.Group(), CX = 322, CY = 636; scene.add(cit);
const [, by, bw, bh] = CIT.box;
const cLit = new THREE.MeshStandardMaterial({ map: sheet(CIT.paper), roughness: .95, envMapIntensity: 0, transparent: true }), cDrawn = new THREE.MeshBasicMaterial({ map: sheet(CIT.drawn), toneMapped: false });
const cPaper = new THREE.Mesh(new THREE.PlaneGeometry(bw * U, bh * U), cLit); cPaper.rotation.x = -Math.PI / 2; cPaper.position.set((bw / 2 - CX) * U, -.004, (by + bh / 2 - CY) * U); cPaper.receiveShadow = true; cit.add(cPaper);

const H = { gem: .34, wall: .5, beads: .26, core: .86, arc: .42 }, LIFT = { gem: 0, wall: .75, beads: 1.55, core: 2.4, arc: 3.9 };
const ink = new THREE.MeshStandardMaterial({ color: '#2c1526', roughness: .27, metalness: .25, envMap: envC, envMapIntensity: 1.5 });
ink.onBeforeCompile = s => { Object.assign(s.uniforms, L); s.fragmentShader = LAMP_HEAD + s.fragmentShader.replace('#include <lights_fragment_end>', lamps('5.', '.1', '26.', '.8')); };
const pickC = [], units = [], beads = [], gems = [], HUE = ['#ffae22', '#ff6420', '#ff2f4a', '#ff2c9c', '#9a48ff', '#2b9dff'];
const path = (a, P) => { const p = new P(); for (let i = 0; i < a.length; i += 2) p[i ? 'lineTo' : 'moveTo']((a[i] - CX) * U, -(a[i + 1] - CY) * U); return p; };
CIT.pieces.forEach((d, i) => {
  const s = path(d.o, THREE.Shape); d.h.forEach(h => s.holes.push(path(h, THREE.Path)));
  const b = d.k === 'core' ? .05 : .014, g = new THREE.ExtrudeGeometry(s, { depth: H[d.k] - b * 2, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: d.k === 'core' ? 2 : 1, curveSegments: 1 });
  g.translate(0, 0, b); g.rotateX(-Math.PI / 2); g.computeBoundingBox(); const c = g.boundingBox.getCenter(new THREE.Vector3()); c.y = 0; g.translate(-c.x, 0, -c.z);
  const m = new THREE.Mesh(g, ink), u = { i, k: d.k, c, g: new THREE.Group(), y: new Spring(90, 7), glow: 0, beam: 0, cores: [], hue: '#ff7a3a', vel: new THREE.Vector3(), spin: new THREE.Vector3() };
  m.castShadow = m.receiveShadow = true; m.userData.u = u; u.g.add(m); pickC.push(m); units.push(u); cit.add(u.g); u.r = Math.hypot(c.x, c.z);
  if (d.k === 'gem') { u.hue = HUE[gems.length]; gems.push(u); }
  if (d.k === 'gem' || d.k === 'beads') { const z = g.boundingBox.getSize(new THREE.Vector3());
    u.spill = new THREE.Mesh(new THREE.PlaneGeometry(z.x + 1.5, z.z + 1.5), new THREE.MeshBasicMaterial(add({ color: u.hue }))); u.spill.rotation.x = -Math.PI / 2; u.spill.position.set(c.x,   .008 + i * .0006, c.z); cit.add(u.spill); }
});
gems.sort((a, b) => a.c.z - b.c.z).forEach((u, i) => { u.no = i; L.uLC.value[i].set(u.hue); }); const core = units.find(u => u.k === 'core');
CIT.fills.forEach(f => {
  const u = units[f.u], n = f.p.length / 3, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), gem = f.k === 'gem', b0 = gem ? 20 : 10;
  let top = 0, mx = 0, my = 0; for (let i = 0; i < n; i++) { top = Math.max(top, f.p[i * 3 + 2]); mx += f.p[i * 3] / n; my += f.p[i * 3 + 1] / n; }
  const ctr = new THREE.Vector3((mx - CX) * U, 0, (my - CY) * U), o = gem ? u.c : ctr, deep = new THREE.Color(gem ? u.hue : '#ff4a18'), tip = new THREE.Color(gem ? u.hue : '#ffc27a'), c = new THREE.Color(); if (gem) { deep.multiplyScalar(.5); tip.lerp(new THREE.Color('#fff4e6'), .42); }
  for (let i = 0; i < n; i++) { const x = f.p[i * 3], y = f.p[i * 3 + 1], z = f.p[i * 3 + 2]; pos.set([(x - CX) * U - o.x, z * U, (y - CY) * U - o.z], i * 3); c.lerpColors(deep, tip, Math.pow(clamp01((z - b0) / (top - b0)), 1.7)); col.set([c.r, c.g, c.b], i * 3); }
  const ix = []; for (let i = 0; i < f.t.length; i += 3) ix.push(f.t[i], f.t[i + 2], f.t[i + 1]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(ix); g.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ color: '#8a7a78', vertexColors: true, flatShading: gem, roughness: .16, envMap: envC, envMapIntensity: .8, emissive: '#ffffff' });
  mat.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= vColor*vColor*1.25;'); };
  const m = new THREE.Mesh(g, mat), q = { m, u, s: new Spring(150, 7), glow: 0, on: true, base: new THREE.Vector3(ctr.x - u.c.x, 0, ctr.z - u.c.z), ctr };
  if (gem) q.base.set(0, 0, 0); m.position.copy(q.base); m.userData.u = u; u.g.add(m); u.cores.push(q); pickC.push(m);
  if (gem) { q.halo = new THREE.Sprite(new THREE.SpriteMaterial(add({ color: u.hue, depthTest: false }))); q.halo.position.set(0, .5, 0); u.g.add(q.halo); } else { m.userData.bead = q; beads.push(q); }
});
// the twelve beads, in order round the arc, are the twelve steps of a bar
beads.sort((a, b) => Math.atan2(a.ctr.z, a.ctr.x + 1.75) - Math.atan2(b.ctr.z, b.ctr.x + 1.75));
[1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1].forEach((v, i) => { if (beads[i]) { beads[i].on = !!v; beads[i].no = i; } });

const points = (n, size, color) => { const a = new Float32Array(n * 3).fill(-50), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); const p = new THREE.Points(g, new THREE.PointsMaterial(add({ size, color }))); p.frustumCulled = false; cit.add(p); return { a, p, n, touch() { g.attributes.position.needsUpdate = true; } }; };
const embers = points(70, .07, '#ff9a5c'), ev = [], bolts = points(90, .3, '#ffb27a'), flying = [], lava = points(230, .5, '#ff9440'), lv = [];
lava.p.material.map = glowTex; const vent = new THREE.Sprite(new THREE.SpriteMaterial(add({ color: '#ff7a2e', depthTest: false, opacity: 0 }))); vent.position.set(core.c.x + .25, 1.1, core.c.z); cit.add(vent);
const born = i => { const u = units[Math.random() * units.length | 0], a = Math.random() * 6.3; embers.a.set([u.c.x + Math.cos(a) * .4, .3, u.c.z + Math.sin(a) * .5], i * 3); ev[i] = { v: .1 + Math.random() * .25, a, l: 1 + Math.random() * 2.6 }; };
for (let i = 0; i < 70; i++) { born(i); embers.a[i * 3 + 1] = Math.random() * 2.6; }

// ================= panda, inflated from the second drawing
const PX = 296, PY = 300, FLOOR = -(448 - PY) * U, pan = new THREE.Group(), body = new THREE.Group(); scene.add(pan); pan.add(body);
const blank = sheet(PAN.paper), drawn = sheet(PAN.drawn), hinge = new THREE.Group(); hinge.position.y = FLOOR; pan.add(hinge);
const pPaper = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 6.4), new THREE.MeshStandardMaterial({ map: drawn, emissiveMap: drawn, emissive: '#ffffff', toneMapped: false, roughness: .95, envMapIntensity: 0, side: THREE.DoubleSide, transparent: true })); pPaper.receiveShadow = true; hinge.add(pPaper);
const G = { uZ: { value: 0 }, uP: { value: new THREE.Vector3() }, uD: { value: new THREE.Vector3() }, uPull: { value: new THREE.Vector3() }, uA: { value: 0 }, uW: { value: 0 }, uT: { value: 0 }, uB: { value: 0 }, uS: { value: 1 }, uSkin: { value: 0 }, uMouth: { value: 0 }, uBlink: { value: 0 }, ...LP };
const skinned = (m, face) => { m.onBeforeCompile = s => { Object.assign(s.uniforms, G); s.uniforms.uFace = { value: face };
  // poke makes a dent, pull drags a soft lump along with the finger, and both ring out as a wobble
  s.vertexShader = 'uniform float uZ,uA,uW,uT,uB,uS;uniform vec3 uP,uD,uPull;varying vec3 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', `
    vec3 transformed=position; vec3 wp=(modelMatrix*vec4(position,1.)).xyz; float d=distance(wp,uP)/uS;
    vec3 off=uD*uA*exp(-d*d*2.6)*uS+normalize(wp-uP+.001)*uA*.35*uS*exp(-(d-1.05)*(d-1.05)*3.)+uPull*exp(-d*d*1.15);
    transformed+=(vec4(off,0.)*modelMatrix).xyz/dot(modelMatrix[0].xyz,modelMatrix[0].xyz)*uZ;
    transformed+=normal*(uW*sin(d*5.-uT*17.)*exp(-d*.7)+uB*exp(-d*.2))*uZ; vW=wp+off;`);
  s.fragmentShader = LAMP_HEAD + `uniform float uSkin,uT,uMouth,uBlink;uniform vec4 uFace;varying vec3 vW;float gInk;
    // blinking and singing move the drawn eyes and mouth: same ink, squeezed or stretched where it sits
    vec2 eye(vec2 q,vec2 c){vec2 p=q-c;if(dot(p/19.,p/19.)<1.)p.y=clamp(p.y*(1.+7.*uBlink),-17.,17.);return c+p;}
    vec2 faceUv(vec2 uv){if(uFace.z<1.)return uv;vec2 q=uFace.xy+vec2(uv.x,1.-uv.y)*uFace.zw;q=eye(eye(q,vec2(343.,221.)),vec2(416.5,215.));
      vec2 p=q-vec2(382.,247.5);if(dot(p/13.,p/13.)<1.){p.y/=1.+uMouth*2.3;p.x*=1.+uMouth*.35;}q=p+vec2(382.,247.5);q=(q-uFace.xy)/uFace.zw;return vec2(q.x,1.-q.y);}
    float h2(vec2 p){p=fract(p*vec2(123.3,456.2));p+=dot(p,p+45.3);return fract(p.x*p.y);}
    float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
    vec3 cosmos(vec2 q){float n=n2(q*2.+uT*.05)*.6+n2(q*5.-uT*.04)*.4;vec3 c=mix(vec3(.02,.01,.09),vec3(.75,.06,.45),smoothstep(.4,.85,n));c+=vec3(.02,.4,.75)*smoothstep(.55,.95,n2(q*1.6+7.));
      for(int k=0;k<2;k++){float z=k==0?26.:13.;vec2 g=q*z,i=floor(g);float r=h2(i+float(k)*9.);vec2 o=fract(g)-.5-(vec2(h2(i+3.),h2(i+5.))-.5)*.6;c+=step(.72,r)*smoothstep(.16,.0,length(o))*(.6+.6*sin(uT*3.+r*40.));}return c;}\n` + s.fragmentShader
    .replace('#include <map_fragment>', `vec4 tx=texture2D(map,faceUv(vUv));diffuseColor*=tx;gInk=1.-smoothstep(.08,.45,tx.g);
      if(uSkin>.5&&uSkin<1.5)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.43,.07),gInk);
      if(uSkin>2.5)diffuseColor.rgb=mix(vec3(.95,.96,1.),vec3(.03,.02,.04),gInk);`)
    .replace('#include <lights_fragment_end>', lamps('.24', '.18', 'mix(24.,70.,gInk)', '(.08+gInk*.8)'))
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nif(uSkin>.5&&uSkin<1.5)roughnessFactor=mix(.32,.24,gInk);if(uSkin>2.5)roughnessFactor=.07;')
    .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nif(uSkin>.5&&uSkin<1.5)metalnessFactor=gInk;if(uSkin>2.5)metalnessFactor=1.-gInk;')
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif(uSkin>1.5&&uSkin<2.5){vec3 e=normalize(vViewPosition);totalEmissiveRadiance+=gInk*cosmos(gl_FragCoord.xy/gl_FragCoord.w*.00018+vW.xy*.55+e.xy*.9);}'); };
  return m; };
const NOTE = { band: 0, belly: 1, torso: 2, arm: 3, leg: 4, head: 5, foot1: 6, foot2: 7, earL: 8, earR: 9 }; // step on the scale for each part
// stretch and poke notes: the current chord while music plays, otherwise a scale with no wrong notes in it
const scale = k => S.play && inC() ? CHORD[S.chord][k % 3] + 12 * (1 + Math.min(2, k / 3 | 0)) : [57, 60, 62, 64, 67][k % 5] + 12 * (1 + (k / 5 | 0));
const PIVOT = { head: [372, 278], earL: [312, 218], earR: [440, 205], leg: [275, 345], foot1: [200, 430], foot2: [150, 430], arm: [470, 345], belly: [320, 400], band: [320, 450], torso: [420, 400] };
const P = {}, pickP = [], skins = [];
for (const d of PAN.parts) {
  const n = d.p.length / 4, [bx, y0, w, h] = d.box, [px, py] = PIVOT[d.n], uv = new Float32Array(n * 2), g = new THREE.Group();
  for (let i = 0; i < n; i++) { uv[i * 2] = (d.p[i * 4] - bx) / w; uv[i * 2 + 1] = 1 - (d.p[i * 4 + 1] - y0) / h; }
  g.position.set((px - PX) * U, -(py - PY) * U, 0);
  const half = (front, map) => { const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), N = front ? d.nf : d.nb, s = front ? 1 : -1, ix = [];
    for (let i = 0; i < n; i++) { pos.set([(d.p[i * 4] - px) * U, -(d.p[i * 4 + 1] - py) * U, s * d.p[i * 4 + (front ? 2 : 3)] * U], i * 3); nor.set([N[i * 3], -N[i * 3 + 1], s * N[i * 3 + 2]], i * 3); }
    for (let i = 0; i < d.t.length; i += 3) front ? ix.push(d.t[i], d.t[i + 2], d.t[i + 1]) : ix.push(d.t[i], d.t[i + 1], d.t[i + 2]);
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(pos, 3)); q.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); q.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); q.setIndex(ix);
    const mat = skinned(new THREE.MeshStandardMaterial({ map, roughness: .3, envMap: envP }), new THREE.Vector4(...(front && d.n === 'head' ? d.box : [0, 0, 0, 0]))), m = new THREE.Mesh(q, mat); skins.push(mat); m.castShadow = m.receiveShadow = true; m.userData.n = d.n; m.frustumCulled = false; g.add(m); pickP.push(m); };
  const t = sheet(d.tex); half(true, t); half(false, d.back ? sheet(d.back) : t); body.add(g);
  P[d.n] = { g, z: d.zc * U, x0: g.position.x, y0: g.position.y, rz: new Spring(110, 6), rx: new Spring(70, 7), ry: new Spring(50, 9) };
}
for (const e of ['earL', 'earR']) { const a = P[e], h = P.head; h.g.add(a.g); a.g.position.set(a.x0 - h.x0, a.y0 - h.y0, a.z - h.z); a.z -= h.z; }
const zzz = [0, 1, 2].map(() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.font = '58px "Gochi Hand",cursive'; x.fillStyle = '#fff'; x.fillText('z', 18, 46); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false })); s.visible = false; pan.add(s); return s; });

const lp = new THREE.Vector3();
// ================= bunny, inflated from the third drawing
// She lies on her belly with her feet kicked up, beside a tiny house and three trees. Stroking her plays a
// music-box lullaby one note at a time; the last note puts her to sleep and brings the night in with it.
const [, , BW, BH] = BUN.box, BS = .72, Q = U * BS, BCX = 345, BGY = 302, bun = new THREE.Group(), bbody = new THREE.Group(); bun.position.y = FLOOR; scene.add(bun); bun.add(bbody);
const BL = new Uint8Array(BW * BH); { let o = 0; for (let i = 0; i < BUN.runs.length; i += 2) { BL.fill(BUN.runs[i], o, o + BUN.runs[i + 1]); o += BUN.runs[i + 1]; } }
const btex = new THREE.TextureLoader().load(BUN.tex); btex.anisotropy = 8;
const BG = { uRim: { value: 0 }, uWarm: { value: 1 }, uGlow: { value: 0 }, uSheenC: { value: new THREE.Color('#a9c4ff') }, uGlowC: { value: new THREE.Color('#9fb8ff') }, uClose: { value: 0 }, uE0: { value: new THREE.Vector4(...BUN.eyes[0]) }, uE1: { value: new THREE.Vector4(...BUN.eyes[1]) }, uBP: { value: new THREE.Vector3(0, -50, 0) }, uBA: { value: 0 } };
const bmat = (back, face) => { const m = new THREE.MeshStandardMaterial({ map: btex, roughness: .8, envMap: envC, envMapIntensity: .3, alphaTest: .5, alphaToCoverage: true });
  m.onBeforeCompile = s => { Object.assign(s.uniforms, BG, L);
    // a fingertip pressing into her as it strokes
    s.vertexShader = 'uniform vec3 uBP;uniform float uBA;varying float vOZ;\n' + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=position;vOZ=normal.z;{vec3 wp=(modelMatrix*vec4(position,1.)).xyz;float d=distance(wp,uBP);transformed-=normal*uBA*exp(-d*d*10.)/length(modelMatrix[0].xyz);}');
    // closing her eyes squeezes the drawn ink of each eye into a sleepy curve, the same ink where it already sits
    s.fragmentShader = LAMP_HEAD + `uniform float uClose,uRim,uWarm,uGlow;uniform vec3 uSheenC,uGlowC;uniform vec4 uE0,uE1;varying float vOZ;float bInk,bSheen;
      vec2 lid(vec2 q,vec4 e){vec2 p=(q-e.xy)/e.zw;if(dot(p,p)>=1.)return q;float k=uClose;p.y=(p.y-k*.3*(1.-p.x*p.x))*(1.+9.*k)+k*.42;return e.xy+p*e.zw;}
      vec2 faceUv(vec2 uv){vec2 q=vec2(uv.x*${BW}.,(1.-uv.y)*${BH}.);q=lid(lid(q,uE0),uE1);return vec2(q.x/${BW}.,1.-q.y/${BH}.);}\n` + s.fragmentShader
      .replace('#include <map_fragment>', `vec4 tx=texture2D(map,${face ? 'faceUv(vUv)' : 'vUv'});bInk=${back ? 'tx.g' : 'tx.r'};diffuseColor.a*=texture2D(map,vUv).b;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      {float f=abs(dot(normal,normalize(vViewPosition)));bInk=max(bInk*smoothstep(.18,.5,abs(vOZ)),(1.-smoothstep(.07,.16,f))*uRim);
      diffuseColor.rgb*=mix(mix(vec3(.9,.93,1.),vec3(1.,.965,.93),uWarm),vec3(.06,.07,.19),bInk);roughnessFactor=mix(.9,.22,bInk);bSheen=pow(1.-f,2.4)*(1.-bInk)*uRim;}`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=(uSheenC*bSheen*.75+uGlowC*uGlow)*(1.-bInk*.9);')
      .replace('#include <lights_fragment_end>', lamps('.5', '.25', '20.', '.3')); };
  return m; };
const bFront = bmat(false, false), bBack = bmat(true, false), bFace = bmat(false, true);
// each piece: label in the traced map, how round it puffs, and the joint it turns on (drawing pixels)
const BODY = [5, 6, 7, 8], HEAD = [1, 4], BUMP = { 6: .55, 4: .6 }, BPART = { body: [5, .9, 380, 290, 0, BODY], paw: [6, .9, 335, 290, 0, BODY], head: [1, .82, 340, 238, 0, HEAD], earL: [2, .42, 222, 108, 'head'], earR: [3, .42, 392, 108, 'head'], bow: [4, .82, 303, 91, 'head', HEAD],
  leg1: [7, .9, 520, 196, 0, BODY], leg2: [8, .9, 575, 215, 0, BODY], house: [9, .5, 42, 305, 'v'], tree1: [10, .55, 98, 292, 'v'], tree2: [11, .55, 132, 294, 'v'], tree3: [12, .55, 164, 291, 'v'] };
const B = {}, pickB = [], bskin = [], bxy = (x, y) => [(x - BCX) * Q, -(y - BGY) * Q];
function chamW(D, w, h) { const r2 = Math.SQRT2; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; let v = D[i]; if (!v) continue; if (x) v = Math.min(v, D[i - 1] + 1); if (y) { v = Math.min(v, D[i - w] + 1); if (x) v = Math.min(v, D[i - w - 1] + r2); if (x < w - 1) v = Math.min(v, D[i - w + 1] + r2); } D[i] = v; }
  for (let y = h; y--;) for (let x = w; x--;) { const i = y * w + x; let v = D[i]; if (!v) continue; if (x < w - 1) v = Math.min(v, D[i + 1] + 1); if (y < h - 1) { v = Math.min(v, D[i + w] + 1); if (x < w - 1) v = Math.min(v, D[i + w + 1] + r2); if (x) v = Math.min(v, D[i + w - 1] + r2); } D[i] = v; } }
function inflate(k, round, M = [k]) { // a mesh for one traced piece: a grid inside its outline, puffed by how far each point is from the edge
  let x0 = BW, y0 = BH, x1 = 0, y1 = 0; for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) if (BL[y * BW + x] === k) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const p = 6; x0 = Math.max(0, x0 - p); y0 = Math.max(0, y0 - p); x1 = Math.min(BW - 1, x1 + p); y1 = Math.min(BH - 1, y1 + p); const w = x1 - x0 + 1, h = y1 - y0 + 1, din = new Float32Array(w * h), dout = new Float32Array(w * h), down_ = new Float32Array(w * h);
  let RU = 0; { const U_ = new Float32Array(BW * BH); for (let i = 0; i < BW * BH; i++) U_[i] = M.includes(BL[i]) ? 1e9 : 0; chamW(U_, BW, BH); for (let i = 0; i < BW * BH; i++) if (M.includes(BL[i])) RU = Math.max(RU, U_[i]); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) din[y * w + x] = U_[(y + y0) * BW + x + x0]; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, m = BL[(y + y0) * BW + x + x0] === k; down_[i] = m ? 1e9 : 0; dout[i] = m ? 0 : 1e9; }
  const cham = D => { const r2 = Math.SQRT2; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; let v = D[i]; if (x) v = Math.min(v, D[i - 1] + 1); if (y) { v = Math.min(v, D[i - w] + 1); if (x) v = Math.min(v, D[i - w - 1] + r2); if (x < w - 1) v = Math.min(v, D[i - w + 1] + r2); } D[i] = v; }
    for (let y = h; y--;) for (let x = w; x--;) { const i = y * w + x; let v = D[i]; if (x < w - 1) v = Math.min(v, D[i + 1] + 1); if (y < h - 1) { v = Math.min(v, D[i + w] + 1); if (x < w - 1) v = Math.min(v, D[i + w + 1] + r2); if (x) v = Math.min(v, D[i + w - 1] + r2); } D[i] = v; } };
  cham(down_); cham(dout); let R = RU, R2 = 0; for (const v of down_) R2 = Math.max(R2, v); const bump = BUMP[k] || 0;
  const st = R2 > 30 ? 3 : 2, nx = Math.ceil(w / st) + 1, ny = Math.ceil(h / st) + 1, id = new Int32Array(nx * ny).fill(-1), hs = new Float32Array(nx * ny), XY = [];
  const at = (x, y, D) => D[Math.min(h - 1, y) * w + Math.min(w - 1, x)];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const x = i * st, y = j * st; const od = at(x, y, dout); if (od > 6) continue; const di = at(x, y, din), d = Math.min(di ? di + 2.5 : Math.max(0, 2.5 - od), R + 2.5) / (R + 2.5), d2 = Math.min(at(x, y, down_), R2) / R2; hs[j * nx + i] = (R + 2.5) * round * Math.sqrt(Math.max(0, 1 - (1 - d) * (1 - d))) + R2 * bump * Math.sqrt(Math.max(0, 1 - (1 - d2) * (1 - d2))); id[j * nx + i] = XY.length / 2; XY.push(x + x0, y + y0); }
  for (let pass = 0; pass < 2; pass++) { const c = hs.slice(); for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const q = j * nx + i; if (id[q] < 0 || !c[q]) continue; let s = 0, n = 0; for (const o of [q, q - 1, q + 1, q - nx, q + nx]) if (id[o] >= 0) { s += c[o]; n++; } hs[q] = s / n; } }
  const n = XY.length / 2, ix = []; for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = id[j * nx + i], b = id[j * nx + i + 1], c = id[(j + 1) * nx + i], d = id[(j + 1) * nx + i + 1];
    if (a >= 0 && b >= 0 && c >= 0 && d >= 0) ix.push(a, c, b, b, c, d); else if (a >= 0 && b >= 0 && c >= 0) ix.push(a, c, b); else if (b >= 0 && c >= 0 && d >= 0) ix.push(b, c, d); else if (a >= 0 && c >= 0 && d >= 0) ix.push(a, c, d); else if (a >= 0 && b >= 0 && d >= 0) ix.push(a, d, b); }
  const half = s => { const pos = new Float32Array(n * 3), uv = new Float32Array(n * 2); for (let v = 0; v < n; v++) { const x = XY[v * 2], y = XY[v * 2 + 1], [X, Y] = bxy(x, y), hh = hs[Math.round((y - y0) / st) * nx + Math.round((x - x0) / st)]; pos.set([X, Y, s * hh * Q], v * 3); uv.set([x / BW, 1 - y / BH], v * 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(s > 0 ? ix : ix.map((_, i) => ix[i - i % 3 + [0, 2, 1][i % 3]])); g.computeVertexNormals(); return g; };
  return [half(1), half(-1)]; }
for (const name in BPART) { const [k, round, px, py, under, M] = BPART[name], [gf, gb] = inflate(k, round, M), g = new THREE.Group(), hold = new THREE.Group(), [X, Y] = bxy(px, py);
  const mf = new THREE.Mesh(gf, name === 'head' ? bFace : bFront), mb = new THREE.Mesh(gb, bBack); for (const m of [mf, mb]) { m.castShadow = true; m.userData.b = name; m.userData.pet = under !== 'v'; m.position.set(-X, -Y, 0); hold.add(m); pickB.push(m); }
  g.add(hold); g.position.set(X, Y, 0); B[name] = { g, hold, x: X, y: Y, rz: new Spring(110, 6), ry: new Spring(60, 8), s: new Spring(160, 7) }; (under === 'v' ? bun : under ? B[under].g : bbody).add(g);
  if (under === 'head') g.position.set(X - B.head.x, Y - B.head.y, 0); }
const PA = 6.5, PB = 3.6, PLX = .55, bworld = new THREE.Group(); bworld.position.set(PLX, FLOOR - PB, 0); scene.add(bworld);
{ const g = new THREE.IcosahedronGeometry(1, 5), p = g.attributes.position, c = []; for (let i = 0; i < p.count; i++) { const k = .82 + .3 * h0(p.getX(i) * 7 + p.getY(i) * 13 + p.getZ(i) * 5); c.push(k, k, k * 1.04); } g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  var planet = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: .95, color: '#6f7fb8' })); planet.scale.set(PA, PB, PA); planet.receiveShadow = true; bworld.add(planet); }
function h0(n) { const x = Math.sin(n * 127.1 + 3.7) * 43758.5; return x - Math.floor(x); }
const onPlanet = (u, v, lift = 0) => { const th = u * 6.283, ph = v, n = new THREE.Vector3(Math.sin(ph) * Math.cos(th), Math.cos(ph), Math.sin(ph) * Math.sin(th)), p = new THREE.Vector3(n.x * PA, n.y * PB, n.z * PA), nn = new THREE.Vector3(n.x / PA, n.y / PB, n.z / PA).normalize(); return [p.addScaledVector(nn, lift), nn]; };
const tufts = new THREE.InstancedMesh(new THREE.ConeGeometry(.03, .26, 4).translate(0, .12, 0), new THREE.MeshLambertMaterial({ color: '#8fa3e0' }), 520); { const M = new THREE.Matrix4(), Qn = new THREE.Quaternion(), Yv = new THREE.Vector3(0, 1, 0); let n = 0;
  for (let i = 0; n < 520 && i < 4000; i++) { const [p, nn] = onPlanet(h0(i + .3), Math.acos(1 - h0(i + .7) * .9)); const wx = p.x + PLX; if (wx > -1.4 && wx < 2.5 && Math.abs(p.z) < .7 && p.y > PB - .5) continue; Qn.setFromUnitVectors(Yv, nn); const s = .6 + h0(i + 9) * 1.1; tufts.setMatrixAt(n++, M.compose(p, Qn, new THREE.Vector3(s, s * (.7 + h0(i + 5)), s))); } tufts.count = n; } bworld.add(tufts);
const blooms = points(170, .16, '#cfe0ff'); cit.remove(blooms.p); bworld.add(blooms.p); for (let i = 0; i < 170; i++) { const [p] = onPlanet(h0(i * 3 + .1), Math.acos(1 - h0(i * 3 + .2) * .8), .14); blooms.a.set([p.x, p.y, p.z], i * 3); } blooms.touch();
const starsB = points(900, .45, '#ffffff'); cit.remove(starsB.p); bworld.add(starsB.p); for (let i = 0; i < 900; i++) { const u = h0(i + .11) * 6.283, v = Math.acos(h0(i + .53) * 2 - 1), r = 38 + h0(i + .9) * 6; starsB.a.set([Math.sin(v) * Math.cos(u) * r, Math.cos(v) * r * .8 + 4, Math.sin(v) * Math.sin(u) * r], i * 3); } starsB.touch();
for (const o of [blooms.p, starsB.p]) o.renderOrder = 6;
// the paper she was drawn on, floating, that comes apart into stars as she steps out of it
const bHinge = new THREE.Group(), bDrawn = { value: 1 }; bHinge.position.set(0, -(BH - BGY) * Q, 0); bun.add(bHinge);
const bPaper = new THREE.Mesh(new THREE.PlaneGeometry(BW * Q, BH * Q), new THREE.MeshStandardMaterial({ map: btex, emissive: '#ffffff', toneMapped: false, roughness: .95, envMapIntensity: 0, side: THREE.DoubleSide, transparent: true }));
bPaper.material.onBeforeCompile = s => { s.uniforms.uDrawn = bDrawn; s.fragmentShader = 'uniform float uDrawn;\n' + s.fragmentShader.replace('#include <map_fragment>', 'vec3 pc=mix(vec3(.94,.925,.9),vec3(.06,.045,.075),texture2D(map,vUv).r*uDrawn);diffuseColor.rgb*=pc;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance*=pc;'); };
bPaper.position.set((BW / 2 - BCX) * Q, BH * Q / 2, 0); bPaper.receiveShadow = true; bHinge.add(bPaper);
const BPC = [(BW / 2 - BCX) * Q, FLOOR + bHinge.position.y + BH * Q / 2]; // where the paper's middle is, for the camera
// a warm light behind the little door, which comes on as night falls
const door = new THREE.Sprite(new THREE.SpriteMaterial(add({ color: '#ffb35c', opacity: 0 }))); { const [X, Y] = bxy(45, 296); door.position.set(X - B.house.x, Y - B.house.y, .09); door.scale.setScalar(.5); B.house.g.add(door); }
const sparks = points(80, .12, '#e3ecff'); cit.remove(sparks.p); bun.add(sparks.p); const sk = [...Array(80)].map(() => ({ l: 0 })); let skn = 0;
// her lullaby, eight bars of three: F, F, B flat, C, F, D minor, C, F
const LULL = [72, 77, 76, 72, 69, 72, 70, 74, 77, 76, 72, 67, 69, 72, 77, 81, 77, 74, 70, 72, 76, 77, 72, 65], BASS = [41, 41, 46, 48, 41, 50, 48, 41];
// palette for her meadow: dusk while she's awake, deep blue night once she's asleep, the moon coming up as she drifts
const BC = c => new THREE.Color(c), bt = o => ({ ...o, top: BC(o.top), hor: BC(o.hor), land: BC(o.land), hill: o.hill.map(BC), leaf: BC(o.leaf), sun: BC(o.sun), dir: new THREE.Vector3(...o.dir) });
const BDUSK = bt({ top: '#262c78', hor: '#b07fc0', land: '#7d8f66', hill: ['#5d4c86', '#83649a', '#b183a5'], leaf: '#3f6a5a', sun: '#ffe7d2', k: .95, sky: .58, night: .6, dir: [.55, .12, -1], shade: .46 });
const BNIGHT = bt({ top: '#03061c', hor: '#1b2a6c', land: '#2f4a70', hill: ['#121a46', '#1a275f', '#273a7a'], leaf: '#1c3e5c', sun: '#e4ecff', k: .62, sky: .48, night: 1, dir: [.5, .13, -1], shade: .38 });
const BT = bt({ top: '#000', hor: '#000', land: '#000', hill: ['#000', '#000', '#000'], leaf: '#000', sun: '#000', dir: [0, 0, 0], k: 1, sky: 1, night: 0, shade: 0 });
const PL0 = new THREE.Color('#7584c0'), PL1 = new THREE.Color('#23336e'), TU0 = new THREE.Color('#a3b4ec'), TU1 = new THREE.Color('#3a4f96'); let burst = false;
let bSleep = 0, lullI = 0, asleep = false, lastNote = -9, happy = 0, lull = false, lullAt = 0, hopT = 0, bBlink = 0, bBlinkAt = 3, lamp = 0, lampOn = false, breath = 0, pet = null, bLight = 0;
const mbox = (m, when = 0, v = .13) => { A.tone(hz(m), { v, t: 2.4, when, wet: true }); A.tone(hz(m) * 2, { v: v * .16, t: .7, when, wet: true }); A.tone(hz(m) * 5.4, { v: v * .05, t: .09, when, wet: true }); }; // a music-box tine
const clockS = () => performance.now() / 1000;
function lullNote(v = 1) { if (clockS() - lastNote < .11) return; lastNote = clockS(); A.wake(); const i = lullI % 24, n = A.ctx ? A.ctx.currentTime : 0, soft = asleep ? .5 : 1;
  if (view === 'both' && S.play) { mbox(CHORD[S.chord][lullI % 3] + 24 + 12 * (lullI % 2), n, .12); happy = Math.min(1, happy + .28); B.bow.s.kick(1.2); lullI = (lullI + 1) % 6; return; }
  mbox(LULL[i], n, .13 * v * soft); if (i % 3 === 0) A.tone(hz(BASS[i / 3]), { v: .07 * soft, t: 2.8, when: n, wet: true }); happy = Math.min(1, happy + .28); B.bow.s.kick(1.2);
  lullI++; if (lullI >= 24) { lullI = 0; if (!asleep) fallAsleep(); } }
function fallAsleep() { asleep = true; setLull(false); A.tone(196, { f2: 147, t: 1.6, v: .05, wet: true }); say('She’s asleep. Tap her to wake her.', 3600); }
function wakeUp() { asleep = false; lullI = 0; bBlink = 0; B.earL.rz.kick(8); B.earR.rz.kick(-8); B.head.rz.kick(-2); hopKick = 1; if (A.ctx) [77, 81, 84].forEach((m, i) => mbox(m, A.ctx.currentTime + i * .06, .09)); }
let hopKick = 0;
const setLull = v => { lull = v; lullAt = 0; each('lull', b => { b.setAttribute('aria-pressed', v); b.setAttribute('aria-label', v ? 'Stop the lullaby' : 'Sing her the lullaby'); }); };
// in her own tab she lies on the planet; in Together she lies on the island, facing you, small beside the citadel
function placeBun(v) { const both = v === 'both'; bun.scale.setScalar(both ? .5 : 1); bun.position.set(both ? -2.15 : 0, both ? -.02 : FLOOR, both ? 2.3 : 0); bun.rotation.y = both ? -Math.PI / 2 : 0;
  for (const n of ['house', 'tree1', 'tree2', 'tree3']) { const p = B[n], x = p.x - PLX, k = both ? 0 : 1, s = Math.sqrt(Math.max(.05, 1 - x * x / (PA * PA))); p.g.position.y = p.y - k * PB * (1 - s); p.tilt = k * Math.atan(-PB * x / (PA * PA * s)); }
  for (const m of pickB) m.castShadow = true; }
function bunBeat(i, on) { if (i % 3 === 0) { B.leg1.rz.kick(i % 6 ? 3.2 : -3.2); B.leg2.rz.kick(i % 6 ? -3.2 : 3.2); } if (on && i % 2) B.bow.s.kick(2.4); if (S.drums && i % 6 === 0) { B.body.s.kick(-2.2); B.earL.rz.kick(3); B.earR.rz.kick(-3); } happy = Math.max(happy, .55); }
function bHop() { if (!up) setUp(true); if (asleep) wakeUp(); if (hopT) return; hopT = .0001; A.tone(330, { f2: 520, t: .22, v: .07 }); }
function spark(p, up_ = .5) { const q = sk[skn = (skn + 1) % sk.length]; bun.worldToLocal(tmp.copy(p)); Object.assign(q, { x: tmp.x + (Math.random() - .5) * .15, y: tmp.y, z: tmp.z + .05, v: up_ * (.6 + Math.random() * .8), w: Math.random() * 6, l: 1 }); }
function petAt(p) { BG.uBP.value.copy(p); spark(p); }
function petMove(e) { const dx = e.clientX - pet.x, l = Math.hypot(dx, e.clientY - pet.y); pet.x = e.clientX; pet.y = e.clientY; pet.moved += l; idle = 0;
  aim(e); const h = ray.intersectObjects(pickB, false)[0]; pet.on = !!(h && h.object.userData.pet); if (!pet.on) return;
  petAt(h.point); pet.acc += l; if (pet.moved > 9) quiet(); B.head.ry.kick(Math.max(-1, Math.min(1, dx * .03))); while (pet.acc >= 40) { pet.acc -= 40; lullNote(); } }
function tapB(h, n) { A.wake(); const t = A.ctx ? A.ctx.currentTime : 0; if (asleep && BPART[n][4] !== 'v') { wakeUp(); return; }
  if (n === 'house') { lampOn = !lampOn; mbox(84, t, .08); mbox(lampOn ? 88 : 79, t + .12, .07); return; }
  if (n.startsWith('tree')) { B[n].rz.kick(h.point.x > B[n].g.getWorldPosition(tmp).x ? -6 : 6); mbox([79, 81, 84][n.slice(4) - 1], t, .1); for (let i = 0; i < 6; i++) spark(h.point, 1.2); return; }
  happy = Math.min(1, happy + .3); bBlink = 1;
  if (n.startsWith('ear')) { B[n].rz.kick(n === 'earL' ? 9 : -9); mbox(81, t); } else if (n === 'bow') { B.bow.s.kick(5); mbox(84, t); } else if (n === 'head') { B.head.rz.kick(2); mbox(77, t); }
  else if (n.startsWith('leg')) { B[n].rz.kick(6); mbox(n === 'leg1' ? 72 : 76, t); } else { B.leg1.rz.kick(4); B.leg2.rz.kick(-4); mbox(69, t); } }
function bunnyStep(dt, e) {
  if (lull && !asleep && clockS() - lullAt > .46 + bSleep * .2) { lullAt = clockS(); lullNote(.9); }
  if (!asleep && !lull && !pet && lullI && clockS() - lastNote > 5) { lastNote = clockS() - 3.9; lullI--; } // left alone half asleep, she slowly perks back up
  const to = asleep ? 1 : lullI / 24; bSleep += (to - bSleep) * Math.min(1, dt * (to < bSleep ? 2.5 : 1.1)); happy *= Math.exp(-dt * .6);
  if (!asleep && time > bBlinkAt) { bBlink = 1; bBlinkAt = time + 2 + Math.random() * 3.5; } bBlink = Math.max(0, bBlink - dt * 6);
  const s = calm ? to : bSleep; BG.uClose.value = Math.max(Math.pow(s, 1.6), happy * .34, Math.sin(Math.min(1, bBlink) * Math.PI)) * e;
  BG.uBA.value += ((pet && pet.on ? .05 : 0) - BG.uBA.value) * Math.min(1, dt * 14); BG.uRim.value = e;
  for (const c of ['top', 'hor', 'land', 'leaf', 'sun']) BT[c].lerpColors(BDUSK[c], BNIGHT[c], s); BT.hill.forEach((c, i) => c.lerpColors(BDUSK.hill[i], BNIGHT.hill[i], s)); BT.dir.lerpVectors(BDUSK.dir, BNIGHT.dir, s); for (const c of ['k', 'sky', 'night', 'shade']) BT[c] = lerp(BDUSK[c], BNIGHT[c], s);
  // happy, she kicks her feet; sleepy, they sink down and her ears droop
  const kick = calm ? 0 : happy * (1 - s * .7) * .26, w = time * 5.2; B.leg1.rz.to = -.5 * s + kick * Math.sin(w); B.leg2.rz.to = -.42 * s + kick * Math.sin(w + 2.4); B.earL.rz.to = .26 * s; B.earR.rz.to = -.26 * s; B.head.rz.to = .07 * s;
  angles(); B.head.ry.to = up && !asleep ? Math.max(-.3, Math.min(.3, (sph.theta + .5) * .3)) : 0;
  let lift = 0, tilt = 0; if (hopT) { hopT += dt / .85; if (hopT >= 1) { hopT = 0; hopKick = 1; A.tone(110, { f2: 55, t: .3, v: .3 }); B.earL.rz.kick(7); B.earR.rz.kick(-7); for (let i = 0; i < 8; i++) spark(B.body.g.getWorldPosition(tmp).setY(FLOOR + .05), .4); } else { lift = Math.sin(hopT * Math.PI) * 1.05; tilt = Math.sin(hopT * Math.PI * 2) * .13; B.leg1.rz.to += .5 * Math.sin(hopT * Math.PI); B.leg2.rz.to += .45 * Math.sin(hopT * Math.PI); } }
  if (hopKick) { B.body.s.kick(-6); hopKick = 0; } const sq = Math.max(-.4, B.body.s.step(dt));
  breath += dt * lerp(2.3, 1.15, s); const br = calm ? 0 : Math.sin(breath) * lerp(.012, .022, s);
  bbody.position.y = lift; bbody.rotation.z = tilt; bbody.scale.set(1 - sq * .25, 1 + sq * .45 + br, 1);
  const puff = Math.max(.02, e * (1 + (up ? Math.sin(clamp01(rise) * Math.PI) * .2 : 0)));
  for (const n in B) { const p = B[n]; p.g.rotation.set(0, p.ry.step(dt) * e * .5, p.rz.step(dt) * (n === 'head' ? .4 : n.startsWith('tree') ? .5 : 1) * e + (p.tilt || 0) * e); p.hold.scale.z = puff; p.hold.position.z = (1 - e) * .03; p.hold.visible = rise > .004; if (n === 'bow') { const k = 1 + p.s.step(dt) * .35; p.hold.scale.x = p.hold.scale.y = k; } }
  lamp += ((lampOn || s > .55 ? 1 : 0) - lamp) * Math.min(1, dt * 2); door.material.opacity = lamp * e * (.85 + Math.sin(time * 9) * .04 + Math.sin(time * 23) * .03);
  for (let i = 0; i < sk.length; i++) { const q = sk[i]; if (q.l > 0) { q.l -= dt * .55; q.y += q.v * dt; q.x += Math.sin(time * 2 + q.w) * .12 * dt; } sparks.a.set(q.l > 0 ? [q.x, q.y, q.z] : [0, -50, 0], i * 3); } sparks.touch(); sparks.p.material.opacity = e * .9; sparks.p.material.color.set(s > .5 ? '#ffe2a0' : '#e3ecff');
  const solo = view === 'bunny'; bDrawn.value = rise > .004 ? 0 : 1; const m = bPaper.material; m.color.setScalar(e * .8); m.emissive.setScalar(1 - e); m.opacity = 1 - ease(clamp01(e * 2.4)); bPaper.visible = solo && m.opacity > .01; bPaper.scale.setScalar(1 + e * .12);
  if (solo && up && rise > .01 && !burst) { burst = true; for (let i = 0; i < 60; i++) { tmp.set((Math.random() - .5) * BW * Q, bHinge.position.y + Math.random() * BH * Q, 0); bun.localToWorld(tmp); spark(tmp, .3 + Math.random() * .7); } } if (rise === 0) burst = false;
  const T = solo ? 1 - bSleep : 0; BG.uWarm.value = T * .6; BG.uGlow.value = bSleep * e * (.13 + Math.sin(breath) * .04); BG.uSheenC.value.set(solo ? '#a9c4ff' : '#ff9a6a');
  planet.material.color.lerpColors(PL0, PL1, bSleep); tufts.material.color.lerpColors(TU0, TU1, bSleep); blooms.p.material.opacity = e * (.25 + bSleep * .75); blooms.p.material.size = .12 + bSleep * .08; starsB.p.material.opacity = e * (.55 + bSleep * .45);
  for (const q of [bFront, bBack, bFace]) q.envMapIntensity = lerp(.1, .25, e) * lerp(1, .5, s) * (solo ? 1 : .3);
}

// ================= worlds
// Low-poly scenery drawn with one small shader: flat facets, one light, mist that takes the colour of the horizon.
const rnd = (seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647)(20261), C = c => new THREE.Color(c);
const W0 = { uT: { value: 0 }, uGrow: { value: 0 }, uFog: { value: C('#7a2448') }, uSun: { value: new THREE.Vector3(1, .5, 0) }, uSunC: { value: C('#ffffff') }, uShade: { value: .4 }, uMid: { value: new THREE.Vector2() }, uPulse: { value: 0 }, uPulseC: { value: C('#ff7a2e') } };
const scenery = (tint, o = {}) => new THREE.ShaderMaterial({ vertexColors: true, side: THREE.DoubleSide, toneMapped: false, uniforms: { ...W0, uTint: { value: C(tint) }, uSway: { value: o.sway || 0 }, uDuck: { value: o.duck || 0 }, uMist: { value: o.mist || 0 }, uFar: { value: o.far || .022 }, uRise: { value: o.rise === false ? 0 : 1 } },
  vertexShader: `uniform float uGrow,uT,uSway,uDuck,uRise;uniform vec2 uMid;varying vec3 vC,vP;varying float vH;
  void main(){vec3 p=position;vC=color;vH=p.y;
  #ifdef USE_INSTANCING
    vec3 o=instanceMatrix[3].xyz;float g=clamp(uGrow*2.4-length(o.xz)*.08,0.,1.);g=g*g*(3.-2.*g);g*=1.+sin(g*3.1416)*.15;
    // anything standing between you and the subject ducks out of the way
    vec2 a=normalize(o.xz-uMid+.001),b=normalize(cameraPosition.xz-uMid+.001);g*=1.-uDuck*smoothstep(.05,.45,dot(a,b))*step(length(o.xz-uMid),length(cameraPosition.xz-uMid)+2.);
    p=(instanceMatrix*vec4(p*vec3(min(1.,g*2.),g,min(1.,g*2.)),1.)).xyz;float h=max(0.,position.y);p.x+=(sin(uT*1.1+o.x*1.7+o.z)+.4*sin(uT*2.7+o.z*3.))*uSway*h*h;p.z+=cos(uT*.9+o.x)*uSway*h*h*.6;
  #else
    p.y*=mix(1.,uGrow,uRise);
  #endif
    vec4 w=modelMatrix*vec4(p,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader: `uniform vec3 uFog,uSun,uSunC,uTint,uPulseC;uniform float uShade,uMist,uFar,uPulse;varying vec3 vC,vP;varying float vH;
  void main(){vec3 n=normalize(cross(dFdx(vP),dFdy(vP)));if(dot(n,cameraPosition-vP)<0.)n=-n;float l=clamp(dot(n,uSun)*.6+.4,0.,1.);
    vec3 c=vC*uTint*(uShade+l*uSunC*(1.-uShade)*1.35);float d=distance(vP,cameraPosition),f=1.-exp(-pow(d*uFar,2.));
    f=max(f,uMist*(1.-smoothstep(0.,3.2,vH)));c=mix(c,uFog+uPulseC*uPulse*.12,clamp(f,0.,1.));gl_FragColor=vec4(c,1.);
    #include <encodings_fragment>
  }` });
const SKYU = { uTop: { value: C('#12061f') }, uHor: { value: C('#8a2a4e') }, uFlat: { value: C('#c6bac2') }, uE: { value: 0 }, uOrb: { value: new THREE.Vector3(1, .06, 0) }, uOrbC: { value: C('#ffd9c2') }, uOrbR: { value: .15 }, uNight: { value: 1 }, uAur: { value: C('#ff7a2e') }, uAurK: { value: 0 }, uT: W0.uT };
const skyDome = new THREE.Mesh(new THREE.SphereGeometry(80, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, toneMapped: false, uniforms: SKYU,
  vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
  fragmentShader: `uniform vec3 uTop,uHor,uFlat,uOrb,uOrbC,uAur;uniform float uE,uOrbR,uNight,uAurK,uT;varying vec3 d;
  float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
  float h1(float n){return fract(sin(n)*43758.5);}float n1(float x){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(h1(i),h1(i+1.),f);}
  void main(){vec3 v=normalize(d);float y=max(0.,v.y);vec3 c=mix(uHor,uTop,1.-exp(-y*4.2));
    float a=acos(clamp(dot(v,normalize(uOrb)),-1.,1.)),disc=1.-smoothstep(uOrbR-.0035,uOrbR+.0035,a);
    c+=uOrbC*(exp(-max(0.,a-uOrbR)*7.)*mix(.3,.13,uNight))*(1.-disc);
    if(uNight>.01){vec3 g=v*62.,i=floor(g);float r=h3(i);c+=step(.986,r)*smoothstep(.42,.05,length(fract(g)-.5))*(.5+.5*sin(uT*2.+r*900.))*uNight*smoothstep(.02,.25,y)*vec3(1.,.9,.95);
      if(y>.12&&y<.8){// aurora curtains, dyed by the chord that is playing
      float az=atan(v.z,v.x),w=n1(az*3.+uT*.12)*.16+n1(az*9.-uT*.2)*.05+.16,k=smoothstep(w,w+.02,y)*exp(-max(0.,y-w)*9.)*(.45+.55*n1(az*42.+uT*.7));
      c+=mix(vec3(.12,.5,.42),uAur,uAurK)*k*(.3+uAurK*.45)*uNight*smoothstep(.0,.6,n1(az*1.6+4.+uT*.03));}}
    vec3 orb=uOrbC*(1.-uNight*.16*smoothstep(.45,.75,n1(v.y*31.+v.z*13.)*.6+n1(v.z*37.-v.x*19.)*.5));c=mix(c,orb,disc);
    gl_FragColor=vec4(mix(uFlat,c,uE),1.);
    #include <encodings_fragment>
  }` })); skyDome.frustumCulled = false; skyDome.renderOrder = 5; scene.add(skyDome);

const soup = (tris, cols) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(tris, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); g.computeBoundingSphere(); return g; };
const wob = (a, s) => Math.sin(a * 3 + s) * .5 + Math.sin(a * 7 + s * 2.3) * .3 + Math.sin(a * 13 + s * 4.1) * .2;
// a ring of peaks (sharp) or hills (soft), lower on the side where the moon or sun comes up
function range(radius, high, n, sharp, seed, dip) { const R = [], pos = [], col = [];
  for (let i = 0; i <= n; i++) { const a = i / n * 6.28319, q = i % n, gap = 1 - dip * Math.exp(-Math.pow(Math.atan2(Math.sin(a), Math.cos(a)) / .5, 2)); let h = (.55 + .45 * wob(a, seed)) * high; if (sharp) h *= .45 + 1.1 * (q % 2 ? h1(q + seed) : .25 + h1(q * 3 + seed) * .4); h = Math.max(.3, h) * gap;
    R.push([[radius * 1.0, -1, a], [radius * (1.05 + .04 * h1(q * 7 + seed)), h * .5, a + (h1(q + 9 * seed) - .5) * .06], [radius * 1.16, h, a], [radius * 1.5, -1, a]].map(([r, y, t]) => [Math.cos(t) * r, y, Math.sin(t) * r])); }
  R[n] = R[0]; for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) { const A = R[i][j], B = R[i + 1][j], D = R[i][j + 1], E = R[i + 1][j + 1], s = .88 + .24 * h1(i * 5 + j + seed); pos.push(...A, ...D, ...B, ...B, ...D, ...E); for (let k = 0; k < 6; k++) { const v = (sharp && j === 1 && (k === 1 || k === 4 || k === 5)) ? 1.5 : 1; col.push(s * v, s * v, s * v); } }
  return soup(pos, col); }
function h1(n) { const x = Math.sin(n * 127.1 + 3.7) * 43758.5; return x - Math.floor(x); }
const inst = (g, m, list, parent) => { const q = new THREE.InstancedMesh(g, m, list.length), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(); list.forEach(([x, y, z, sx, sy, r, tilt = 0], i) => { Q.setFromEuler(E.set(tilt, r, tilt * .6)); q.setMatrixAt(i, M.compose(new THREE.Vector3(x, y, z), Q, new THREE.Vector3(sx, sy, sx))); }); q.frustumCulled = false; parent.add(q); return q; };
const rock = (sides, rows, seed) => { const pos = [], col = [], P0 = []; rows.forEach(([r, y], j) => { P0.push([...Array(sides)].map((_, i) => { const a = (i + (j % 2) * .5) / sides * 6.283, k = r * (.8 + .4 * h1(i * 3 + j * 11 + seed)); return [Math.cos(a) * k, y, Math.sin(a) * k]; })); });
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < sides; i++) { const n = (i + 1) % sides, A = P0[j][i], B = P0[j][n], D = P0[j + 1][i], E = P0[j + 1][n], s = .8 + .4 * h1(i + j * 5 + seed); pos.push(...A, ...D, ...B, ...B, ...D, ...E); for (let k = 0; k < 6; k++) col.push(s, s, s); } return soup(pos, col); };

// ---- night lake
const lake = new THREE.Group(), LAKE = -.62; scene.add(lake);
const peaks = new THREE.Group(); lake.add(peaks); const pm1 = scenery('#3c1734', { mist: .75, far: .012 }), pm2 = scenery('#5a2145', { mist: .9, far: .013 }), pm3 = scenery('#7a2d52', { mist: 1, far: .013 });
[[33, 7, 46, 2.1, .8, pm1], [43, 11, 52, 5.3, .75, pm2], [55, 16, 58, 8.8, .6, pm3]].forEach(([r, h, n, s, d, m]) => { const q = new THREE.Mesh(range(r, h, n, true, s, d), m); q.position.y = LAKE; peaks.add(q); });
const stoneM = scenery('#4a2440', { duck: 1, far: .012 });
{ const L0 = []; for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283 + h1(i) * .25, r = 9 + h1(i + 40) * 15; if (Math.cos(a) < -.86) continue; const s = .35 + h1(i + 80) * .9; L0.push([Math.cos(a) * r + (Math.cos(a) > 0 ? 2.5 : 0), LAKE - .1, Math.sin(a) * r, s, s * (1.1 + h1(i + 7) * 2.6), i, (h1(i + 3) - .5) * .25]); } inst(rock(6, [[1.05, 0], [.8, .55], [.42, 1.25], [.02, 1.7]], 3), stoneM, L0, lake); }
// the island: a slab of basalt cut to follow the walls, with a second shelf behind it for whoever is sitting there
const slab = (cx, rx, rz, seed) => { const n = 44, ring = (k, y, j) => [...Array(n)].map((_, i) => { const a = i / n * 6.283, w = k * (1 + (h1(i + seed) - .5) * (j ? .16 : .07)); return [cx + Math.sign(Math.cos(a)) * Math.pow(Math.abs(Math.cos(a)), .72) * rx * w, y, Math.sign(Math.sin(a)) * Math.pow(Math.abs(Math.sin(a)), .72) * rz * w]; });
  const R = [ring(1, -.02, 0), ring(1.05, -.16, 1), ring(1.02, -.42, 2), ring(1.16, -.95, 3)], pos = [], uv = [], put = p => { pos.push(...p); uv.push((p[0] + 6) / 14, 1 - (p[2] + 7) / 14); };
  for (let i = 0; i < n; i++) { put([cx, -.02, 0]); put(R[0][(i + 1) % n]); put(R[0][i]); for (let j = 0; j < 3; j++) { const m = (i + 1) % n; [R[j][i], R[j][m], R[j + 1][i], R[j][m], R[j + 1][m], R[j + 1][i]].forEach(put); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g; };
const cv2 = (n, f) => { const c = document.createElement('canvas'); c.width = c.height = n; f(c.getContext('2d'), n); const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; return t; };
const T2 = (x, z, n) => [(x + 6) / 14 * n, (z + 7) / 14 * n];
const paving = cv2(1024, (x, n) => { x.fillStyle = '#6a5664'; x.fillRect(0, 0, n, n); const [ox, oz] = T2(-.9, 0, n), px = n / 14; // curved courses of paving, centred on the seat
  for (let r = 0; r < 26; r++) { const R0 = r * .42 * px, m = Math.max(5, Math.round(r * 3.4)), off = h1(r) * 6; for (let i = 0; i < m; i++) { const a = off + i / m * 6.283, b = off + (i + 1) / m * 6.283, k = 74 + h1(r * 31 + i) * 34; x.fillStyle = `rgb(${k + 12},${k - 8},${k + 6})`; x.beginPath(); x.arc(ox, oz, R0 + .39 * px, a + .035 / (r + 1), b - .035 / (r + 1)); x.arc(ox, oz, R0 + .02 * px, b - .05 / (r + 1), a + .05 / (r + 1), true); x.fill(); } }
  for (let i = 0; i < 5000; i++) { x.fillStyle = h1(i) > .5 ? '#ffffff0c' : '#00000022'; x.fillRect(h1(i + .3) * n, h1(i + .7) * n, 1 + h1(i) * 3, 1 + h1(i) * 3); } });
const veins = cv2(1024, (x, n) => { x.fillStyle = '#000'; x.fillRect(0, 0, n, n); x.lineCap = 'round'; for (const u of gems) { const [ax, az] = T2(core.c.x + .3, core.c.z, n), [bx, bz] = T2(u.c.x, u.c.z, n); for (const [w, a] of [[11, .16], [4.5, .6], [1.8, 1]]) { x.strokeStyle = u.hue; x.globalAlpha = a; x.lineWidth = w; x.beginPath(); x.moveTo(ax, az); for (let i = 1; i <= 9; i++) { const t = i / 9, k = i < 9 ? (h1(i * 7 + u.no * 13) - .5) * 26 : 0; x.lineTo(ax + (bx - ax) * t + k, az + (bz - az) * t - k * .7); } x.stroke(); } } });
const basalt = new THREE.MeshLambertMaterial({ map: paving, color: new THREE.Color(1.45, 1.15, 1.5), emissiveMap: veins, emissive: '#ffffff', flatShading: true });
basalt.onBeforeCompile = s => { Object.assign(s.uniforms, L); s.fragmentShader = LAMP_HEAD + s.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
  for(int k=0;k<7;k++){vec3 td=uL[k].xyz+vViewPosition;float d2=dot(td,td);if(uL[k].w<.05*(1.+d2))continue;reflectedLight.directDiffuse+=diffuseColor.rgb*uLC[k]*max(0.,dot(normal,td)/sqrt(d2)+.05)*uL[k].w/(1.+d2*1.6);}`); };
const isle = new THREE.Mesh(slab(-.05, 3.05, 4.15, 5), basalt), shelf = new THREE.Mesh(slab(4.9, 2.5, 4.3, 9), basalt); isle.receiveShadow = shelf.receiveShadow = true; shelf.position.y = -.012; lake.add(isle, shelf);
// causeway with lamps, leading out towards you
const steps = []; for (let i = 0; i < 9; i++) steps.push([-3.75 - i * 1.18, LAKE - .22 + .05 * h1(i), (h1(i + 5) - .5) * .3, .62 + h1(i) * .1, .5, h1(i + 2) * .5]);
inst(rock(7, [[1, 0], [.98, .75], [.86, .95], [.01, .96]], 8), scenery('#7a5870', { far: .012 }), steps, lake);
const lampTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 34, 2, 32, 34, 32); g.addColorStop(0, 'rgba(255,190,110,.6)'); g.addColorStop(.35, 'rgba(255,130,50,.2)'); g.addColorStop(1, 'rgba(255,110,30,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); const b = x.createLinearGradient(0, 20, 0, 48); b.addColorStop(0, '#ff9b4a'); b.addColorStop(1, '#fff0c4'); x.fillStyle = b; x.beginPath(); x.moveTo(25, 47); x.quadraticCurveTo(21, 32, 25, 21); x.quadraticCurveTo(32, 17, 39, 21); x.quadraticCurveTo(43, 32, 39, 47); x.closePath(); x.fill(); const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t; })();
const LN = 52, la = new Float32Array(LN * 3), lg = new THREE.BufferGeometry(), li = []; for (let i = 0; i < LN; i++) { const fixed = i < 18, a = h1(i) * 6.283, r = 6.5 + h1(i + 30) * 17; li.push(fixed ? { x: steps[i >> 1][0], y: LAKE + 1.02, z: i % 2 ? .78 : -.78, f: 1 } : { x: Math.cos(a) * r + 1, y: h1(i + 60) * 12, z: Math.sin(a) * r, s: .1 + h1(i + 9) * .16, a }); }
lg.setAttribute('position', new THREE.BufferAttribute(la, 3)); const lanterns = new THREE.Points(lg, new THREE.PointsMaterial({ map: lampTex, size: .85, transparent: true, depthWrite: false, toneMapped: false })); lanterns.frustumCulled = false; lanterns.renderOrder = 6; lake.add(lanterns);

// the water: a real reflection, drawn small and broken up by ripples
const mirror = new THREE.WebGLRenderTarget(256, 256, { type: THREE.HalfFloatType }), mcam = new THREE.PerspectiveCamera(), texM = new THREE.Matrix4(); let mirrorOn = true;
const water = new THREE.Mesh(new THREE.CircleGeometry(75, 48), new THREE.ShaderMaterial({ toneMapped: false, uniforms: { ...W0, uTex: { value: mirror.texture }, uM: { value: texM }, uRef: { value: 1 }, uRing: { value: 9 }, uDeep: { value: C('#1a0819') } },
  vertexShader: 'uniform mat4 uM;varying vec4 q;varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;q=uM*p;gl_Position=projectionMatrix*viewMatrix*p;}',
  fragmentShader: `uniform sampler2D uTex;uniform vec3 uFog,uDeep,uPulseC;uniform float uT,uRef,uRing,uPulse,uGrow;varying vec4 q;varying vec3 w;
  float h(vec2 p){p=fract(p*vec2(123.3,456.2));p+=dot(p,p+45.3);return fract(p.x*p.y);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
  void main(){float d=distance(w,cameraPosition),near=1./(1.+d*.05);vec2 r=vec2(n(w.xz*vec2(1.3,2.6)+uT*.35),n(w.xz*vec2(1.7,3.1)-uT*.3+9.))-.5;
    float R=length((w.xz-vec2(.8,0.))*vec2(1.,.8)),ring=exp(-pow((R-uRing*7.)*1.5,2.))*exp(-uRing*1.3);r+=normalize(w.xz)*ring*.8;
    vec2 uv=q.xy/q.w+r*vec2(.045,.12)*near;vec3 m=texture2D(uTex,uv).rgb;m=min(m,vec3(1.6));float fr=pow(1.-clamp(normalize(cameraPosition-w).y,0.,1.),2.);
    vec3 c=mix(uDeep,mix(mix(uDeep,uFog,.35),m,uRef),.34+.6*fr);c+=uPulseC*(ring*.3+uPulse*.05*near);c+=smoothstep(.36,.5,r.y)*.12*uFog;
    c=mix(c,uFog,1.-exp(-pow(max(0.,d-12.)*.024,2.)));gl_FragColor=vec4(c,uGrow);
    #include <encodings_fragment>
  }` })); water.material.transparent = true; water.rotation.x = -Math.PI / 2; water.position.y = LAKE; water.renderOrder = 4; lake.add(water);
const rp = new THREE.Plane(), rq = new THREE.Vector4(), rc = new THREE.Vector4(), flipY = new THREE.Matrix4().makeScale(1, -1, 1);
function reflect() {
  const s = mirrorOn ? .36 : 0; if (!s) return; const w = Math.max(64, Math.round(renderer.domElement.width * s)), h = Math.max(64, Math.round(renderer.domElement.height * s)); if (mirror.width !== w || mirror.height !== h) mirror.setSize(w, h);
  // the same camera, seen from under the surface, with everything below the waterline clipped away
  const p = camera.position, dir = camera.getWorldDirection(lp); mcam.position.set(p.x, 2 * LAKE - p.y, p.z); mcam.up.set(0, 1, 0); mcam.lookAt(p.x + dir.x, 2 * LAKE - p.y - dir.y, p.z + dir.z); mcam.near = camera.near; mcam.far = camera.far; mcam.projectionMatrix.copy(camera.projectionMatrix); mcam.updateMatrixWorld(); 
  texM.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(mcam.projectionMatrix).multiply(mcam.matrixWorldInverse);
  rp.setComponents(0, 1, 0, -LAKE - .01).applyMatrix4(mcam.matrixWorldInverse); rc.set(rp.normal.x, rp.normal.y, rp.normal.z, rp.constant); const M = mcam.projectionMatrix, e = M.elements; rq.set((Math.sign(rc.x) + e[8]) / e[0], (Math.sign(rc.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); rc.multiplyScalar(2 / rc.dot(rq)); e[2] = rc.x; e[6] = rc.y; e[10] = rc.z + 1; e[14] = rc.w;
  water.visible = false; const nu = renderer.shadowMap.needsUpdate; renderer.shadowMap.needsUpdate = false; lampStep(ease(rise), mcam); renderer.setRenderTarget(mirror); renderer.render(scene, mcam); renderer.setRenderTarget(null); renderer.shadowMap.needsUpdate = nu; water.visible = true;
}

// ---- bamboo clearing
const grove = new THREE.Group(); grove.position.y = FLOOR; scene.add(grove);
const TIMES = [ // one for each skin
  { top: '#f29a1c', hor: '#ffe2a6', land: '#8fa63c', hill: ['#c98a34', '#dfa24a', '#efbd6c'], leaf: '#3f7d3a', sun: '#fff3cf', k: 1.25, sky: .55, night: 0, dir: [.12, .17, -1], shade: .5 },
  { top: '#3a0d2c', hor: '#ee6a3a', land: '#6d5a2c', hill: ['#5a1b34', '#8a2c3c', '#bb4440'], leaf: '#4a5230', sun: '#ffb46a', k: 1.05, sky: .4, night: .35, dir: [.12, .13, -1], shade: .36 },
  { top: '#0a0626', hor: '#5b34a8', land: '#2c4470', hill: ['#1d1650', '#2f2272', '#44309a'], leaf: '#1f5668', sun: '#cfe0ff', k: .8, sky: .42, night: 1, dir: [.12, .22, -1], shade: .42 },
  { top: '#e8604a', hor: '#ffe3d2', land: '#a3ab62', hill: ['#d9776a', '#ea9482', '#f5b5a0'], leaf: '#3f7a62', sun: '#fff6ec', k: 1.2, sky: .6, night: 0, dir: [.12, .18, -1], shade: .55 }].map(t => ({ ...t, top: C(t.top), hor: C(t.hor), land: C(t.land), hill: t.hill.map(C), leaf: C(t.leaf), sun: C(t.sun), dir: new THREE.Vector3(...t.dir) }));
const NIGHT = { top: C('#10051e'), hor: C('#74204a'), sun: C('#f3bd9f'), night: 1, shade: .3 };
const hillM = [0, 1, 2].map(i => scenery('#c98a34', { mist: .5 + i * .2, far: .008 })), hills = new THREE.Group(); grove.add(hills); [[27, 4.2, 40, 1.2, .5], [37, 7.5, 44, 3.9, .55], [50, 12, 48, 7.7, .6]].forEach(([r, h, n, s, d], i) => hills.add(new THREE.Mesh(range(r, h, n, false, s, d), hillM[i]))); hills.rotation.y = -Math.atan2(-1, .12);
const landM = scenery('#8fa63c', { far: .017, rise: false }), grassM = scenery('#8fa63c', { sway: .25, far: .017 }), leafM = scenery('#3f7d3a', { sway: .0028, duck: 1, far: .02 });
{ const n = 40, m = 16, pos = [], col = [], V = (i, j) => { const r = Math.pow(j / m, 1.9) * 58, a = (i % n + (j % 2) * .5) / n * 6.283, x = Math.cos(a) * r, z = Math.sin(a) * r; return [x, r < 5 ? 0 : (wob(a * 2, r * .3) * .5 + .35) * Math.min(2.4, (r - 5) * .09), z]; };
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const A = V(i, j), B = V(i + 1, j), D = V(i, j + 1), E = V(i + 1, j + 1), s = .9 + .2 * h1(i * 3 + j * 17); pos.push(...A, ...D, ...B, ...B, ...D, ...E); for (let k = 0; k < 6; k++) col.push(s, s, s * .95); } const q = new THREE.Mesh(soup(pos, col), landM); q.position.y = -.012; grove.add(q); }
{ const pos = [], col = [], tri = (a, b, c, k) => { pos.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) col.push(...k); }; // one stalk: ringed segments, then drooping sprays of leaves
  const sg = 9, H1 = 1.05; for (let s = 0; s < sg; s++) { const r0 = .1 * (1 - s * .06), r1 = r0 * .93, y0 = s * H1, y1 = y0 + H1 * .965, k = .95 + .15 * (s % 2); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283, b = (i + 1) / 6 * 6.283, p = (r, t, y) => [Math.cos(t) * r, y, Math.sin(t) * r], c1 = [1.5 * k, 1.35 * k, .9 * k], c2 = [.6, .75, .5]; tri(p(r0, a, y0), p(r1, a, y1), p(r0, b, y0), c1); tri(p(r0, b, y0), p(r1, a, y1), p(r1, b, y1), c1); tri(p(r1, a, y1), p(r1 * 1.18, a, y1 + .02), p(r1, b, y1), c2); tri(p(r1, b, y1), p(r1 * 1.18, a, y1 + .02), p(r1 * 1.18, b, y1 + .02), c2); } }
  for (let i = 0; i < 46; i++) { const y = 3 + h1(i) * 6.6, a = h1(i + 50) * 6.283, l = .75 + h1(i + 20) * .7, w = .085, o = .12 + h1(i + 70) * .75, dx = Math.cos(a), dz = Math.sin(a), b = [dx * o, y, dz * o], t = [dx * (o + l), y - l * (.35 + h1(i) * .6), dz * (o + l)], c = [dx * (o + l * .4), y + .04, dz * (o + l * .4)], s = .75 + h1(i + 5) * .6, k = [s, s * 1.05, s * .8]; tri(b, [c[0] - dz * w, c[1], c[2] + dx * w], t, k); tri(b, t, [c[0] + dz * w, c[1], c[2] - dx * w], k); }
  const L1 = []; for (let i = 0; i < 92 && L1.length < 62; i++) { const a = h1(i) * 6.283, r = 5 + Math.pow(h1(i + 31), 1.4) * 15, x = Math.cos(a) * r, z = Math.sin(a) * r; if (z < -2 && Math.abs(Math.atan2(z, x) - Math.atan2(-1, .3)) < .3) continue; const s = .75 + h1(i + 12) * .5; L1.push([x, -.05, z, s * 1.15, s, h1(i + 8) * 6, (h1(i + 4) - .5) * .13]); } bamboo = inst(soup(pos, col), leafM, L1, grove); }
{ const pos = [], col = []; for (let i = 0; i < 5; i++) { const a = i * 1.257, x = Math.cos(a) * .07, z = Math.sin(a) * .07, l = 1.6 + (i % 2) * .5; pos.push(x - .035, 0, z, x + .035, 0, z, x * l * 1.7, .2 + .14 * h1(i), z * l * 1.7); col.push(.7, .75, .55, .7, .75, .55, 1.3, 1.35, .9); }
  const G1 = []; for (let i = 0; i < 620; i++) { const a = h1(i + .5) * 6.283, r = 1.4 + Math.pow(h1(i + 11), 1.3) * 13, x = Math.cos(a) * r, z = Math.sin(a) * r; if (Math.abs(x) < 2.35 && z > -1 && z < 1.3) continue; const s = .7 + h1(i + 2) * .9; G1.push([x, 0, z, s, s, a * 9]); } inst(soup(pos, col), grassM, G1, grove);
  const fp = [], fc = [], P1 = (k, y, r) => [Math.cos(k) * r, y, Math.sin(k) * r]; fp.push(-.008, 0, 0, .008, 0, 0, 0, .3, 0); fc.push(.3, .5, .2, .3, .5, .2, .3, .5, .2); for (let i = 0; i < 5; i++) { fp.push(0, .3, 0, ...P1(i * 1.257, .37, .085), ...P1(i * 1.257 + 1, .37, .085)); fc.push(1, .75, .3, 1, .32, .2, 1, .32, .2); }
  const F1 = []; for (let i = 0; i < 70; i++) { const c = i % 9, a = c * .7 + .3, r = 3.2 + h1(c) * 4, x = Math.cos(a) * r + (h1(i + 3) - .5) * 1.6, z = Math.sin(a) * r + (h1(i + 6) - .5) * 1.6; if (Math.abs(x) < 2.4 && z > -1 && z < 1.4) continue; F1.push([x, 0, z, .8 + h1(i) * .5, .8 + h1(i + 1) * .5, i]); } inst(soup(fp, fc), flowerM = scenery('#ffffff', { sway: .25, far: .017 }), F1, grove);
  inst(rock(7, [[1.08, 0], [.86, .3], [.5, .58], [.02, .7]], 21), rockM = scenery('#a08a78', { far: .017 }), [[-3.1, -.05, -1.6, .7, .8, 1], [-3.7, -.05, -.9, .4, .5, 2], [3.3, -.05, -1.9, .95, 1.1, 3], [4.2, -.05, -1.2, .45, .5, 4], [-5.5, -.05, 2.8, .6, .6, 5], [5.4, -.05, 3, .7, .6, 6]], grove); }
var flowerM, rockM, bamboo;
const shade = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.ShadowMaterial({ color: '#2a2410', opacity: .35 })); shade.rotation.x = -Math.PI / 2; shade.position.y = .004; shade.receiveShadow = true; grove.add(shade);
// what drifts through the air: leaves by day, fireflies after dark
const motes = points(60, .16, '#ffe9a0'); cit.remove(motes.p); grove.add(motes.p); const mo = [...Array(60)].map((_, i) => ({ a: h1(i) * 6.283, r: 1.8 + h1(i + 5) * 7, y: h1(i + 9) * 5, s: .15 + h1(i + 2) * .3 }));
const lcur = { ...TIMES[0], top: TIMES[0].top.clone(), hor: TIMES[0].hor.clone(), land: TIMES[0].land.clone(), hill: TIMES[0].hill.map(c => c.clone()), leaf: TIMES[0].leaf.clone(), sun: TIMES[0].sun.clone(), dir: TIMES[0].dir.clone() }, auC = C('#ff7a2e'); let auK = 0, ring = 9;
function worldStep(dt, e) {
  const night = inC(), on = rise > .004, t = night ? NIGHT : lcur, S1 = SKYU; lake.visible = night && on; grove.visible = view === 'panda' && on; bworld.visible = view === 'bunny' && on; W0.uT.value = time; W0.uGrow.value = e; W0.uMid.value.set(night ? 1 : 0, 0);
  if (!night) { const T = view === 'bunny' ? BT : TIMES[G.uSkin.value], k = Math.min(1, dt * 3); for (const c of ['top', 'hor', 'land', 'leaf', 'sun', 'dir']) lcur[c].lerp(T[c], k); lcur.hill.forEach((c, i) => c.lerp(T.hill[i], k)); for (const c of ['k', 'sky', 'night', 'shade']) lcur[c] = lerp(lcur[c], T[c], k); landM.uniforms.uTint.value.copy(lcur.land); grassM.uniforms.uTint.value.copy(lcur.land); leafM.uniforms.uTint.value.copy(lcur.leaf); hillM.forEach((m, i) => m.uniforms.uTint.value.copy(lcur.hill[i])); const dim = lerp(1, .45, lcur.night); flowerM.uniforms.uTint.value.setScalar(lerp(1, .6, lcur.night)); rockM.uniforms.uTint.value.setRGB(.36 * dim, .27 * dim, .22 * dim); W0.uSun.value.set(-.25, .75, .6).normalize(); shade.material.opacity = .38 * e;
    motes.p.material.color.copy(lcur.night > .3 ? auC.set('#ffd873') : auC.set('#fff2c0')); motes.p.material.opacity = e * lerp(.5, 1, lcur.night); mo.forEach((q, i) => { q.a += dt * .05 * q.s; const y = (q.y + time * q.s * .4) % 5; motes.a.set([Math.cos(q.a) * q.r + Math.sin(time * .7 + i) * .3, y + .15, Math.sin(q.a) * q.r], i * 3); }); motes.touch(); }
  else { auK += ((S.play ? 1 : 0) * .8 + blast * .5 - auK) * Math.min(1, dt * 3); S1.uAur.value.lerp(auC.set(blast > .3 ? '#ff6a2a' : gems[S.chord].hue), Math.min(1, dt * 5)); S1.uAurK.value = Math.min(1, auK); W0.uPulse.value = thump * .8 + blast * 1.6; W0.uPulseC.value.copy(S1.uAur.value); W0.uSun.value.copy(S1.uOrb.value).setY(.45).normalize(); basalt.emissiveIntensity = (.35 + thump * .9 + blast * 1.6) * e; ring += dt; if (thump > .97) ring = .32; water.material.uniforms.uRing.value = ring; water.material.uniforms.uRef.value += ((mirrorOn ? 1 : 0) - water.material.uniforms.uRef.value) * .1;
    for (let i = 0; i < LN; i++) { const q = li[i]; if (q.f) { la.set([q.x, q.y * e + (1 - e) * -3, q.z], i * 3); continue; } q.y += q.s * dt; if (q.y > 13) q.y = LAKE; la.set([q.x + Math.sin(time * .3 + q.a) * .6, q.y + thump * .06 - (1 - e) * 6, q.z + Math.cos(time * .25 + q.a * 2) * .6], i * 3); } lg.attributes.position.needsUpdate = true; lanterns.material.opacity = e; }
  if (night) S1.uOrb.value.set(...(view === 'both' ? [1, .075, .05] : [.6, .07, -.8])); else S1.uOrb.value.copy(lcur.dir); if (night) peaks.rotation.y = -Math.atan2(S1.uOrb.value.z, S1.uOrb.value.x);
  S1.uOrbR.value = night ? .115 : view === 'bunny' ? lerp(.036, .052, lcur.night) : lerp(.1, .075, lcur.night); S1.uTop.value.copy(t.top); S1.uHor.value.copy(t.hor); S1.uOrbC.value.copy(t.sun); S1.uNight.value = t.night; S1.uFlat.value.copy(col[view].flat); S1.uE.value = e; W0.uFog.value.copy(t.hor).lerp(t.top, night ? .22 : .05); W0.uSunC.value.copy(t.sun); W0.uShade.value = t.shade;
}

// ================= sound
const A = { on: true, ctx: null,
  wake() { try { if (!this.ctx) { const c = this.ctx = new (window.AudioContext || window.webkitAudioContext)(), comp = c.createDynamicsCompressor(), d = c.createDelay(1), f = c.createGain(), w = c.createGain();
      this.out = c.createGain(); this.out.connect(comp); comp.connect(c.destination); d.delayTime.value = Math.min(.95, S.len * 3); this.delay = d; f.gain.value = .34; w.gain.value = .3; this.send = c.createGain(); this.send.connect(this.out); this.send.connect(d); d.connect(f); f.connect(d); d.connect(w); w.connect(this.out);
      const b = this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate), q = b.getChannelData(0); for (let i = 0; i < q.length; i++) q[i] = Math.random() * 2 - 1; } this.ctx.resume(); } catch (e) {} },
  tone(f, { f2 = f, t = 1.2, v = .14, type = 'sine', when = 0, wet = false } = {}) { if (!this.on || !this.ctx) return; const c = this.ctx, n = Math.max(c.currentTime, when), o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, n); o.frequency.exponentialRampToValueAtTime(f2, n + t * .5); g.gain.setValueAtTime(.0001, n); g.gain.linearRampToValueAtTime(v, n + .006); g.gain.exponentialRampToValueAtTime(.0004, n + t); o.connect(g); g.connect(wet ? this.send : this.out); o.start(n); o.stop(n + t + .05); },
  hat(when, v) { if (!this.on || !this.ctx) return; const c = this.ctx, s = c.createBufferSource(), g = c.createGain(), h = c.createBiquadFilter(); h.type = 'highpass'; h.frequency.value = 6500; s.buffer = this.noise; g.gain.setValueAtTime(v, when); g.gain.exponentialRampToValueAtTime(.0004, when + .06); s.connect(h); h.connect(g); g.connect(this.out); s.start(when); s.stop(when + .1); },
  boom(when, secs, v, f0, f1) { if (!this.on || !this.ctx) return; const c = this.ctx, s = c.createBufferSource(), g = c.createGain(), l = c.createBiquadFilter(); s.buffer = this.noise; s.loop = true; l.type = 'lowpass'; l.frequency.setValueAtTime(f0, when); l.frequency.exponentialRampToValueAtTime(f1, when + secs); g.gain.setValueAtTime(.001, when); g.gain.linearRampToValueAtTime(v, when + .05); g.gain.exponentialRampToValueAtTime(.0006, when + secs); s.connect(l); l.connect(g); g.connect(this.out); s.start(when); s.stop(when + secs); },
  // the panda's chime: a struck bar, like a celesta. In-tune overtones that fade faster than the note itself.
  chime(m, when = 0, v = .16) { if (!this.on || !this.ctx) return; const f = 440 * Math.pow(2, (m - 69) / 12); [[1, 1, 1.9], [2, .28, 1.1], [3, .16, .6], [6, .05, .18]].forEach(([k, a, t]) => this.tone(f * k, { v: v * a, t, when, wet: true })); } };
const hz = m => 440 * Math.pow(2, (m - 69) / 12);
// Phones only let sound start inside a tap, so every touch, click or key wakes it until it is running.
// That covers a first touch that turns the view instead of pressing something, and coming back to the app.
for (const t of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) addEventListener(t, () => { if (!A.ctx || A.ctx.state !== 'running') A.wake(); }, true);
document.addEventListener('visibilitychange', () => { if (!document.hidden && A.ctx && A.ctx.state !== 'running') A.ctx.resume().catch(() => {}); });
const CHORD = [[57, 60, 64], [53, 57, 60], [60, 64, 67], [55, 59, 62], [52, 55, 59], [50, 53, 57]];
const S = { ph: 0, tune_: 0, round_: 0, on: 0, sing: 0, play: false, step: 0, next: 0, bar: 0, chord: 0, hold: 0, drums: 1, q: [], len: .17, tune: null };
const TUNES = [[0, -1, -1, 2, -1, 1, 3, -1, -1, 2, -1, -1], [2, -1, 1, 0, -1, -1, 2, -1, 3, 4, -1, -1], [3, -1, -1, -1, -1, 2, 1, -1, -1, 0, -1, -1], [0, -1, 1, 2, -1, -1, 4, -1, 3, 2, -1, -1]]; S.tune = TUNES[0];
const ROUNDS = [[0, 1, 2, 3, 0, 5, 4, 3], [0, 3, 1, 4, 0, 3, 5, 4], [2, 3, 0, 1, 2, 4, 5, 3], [5, 3, 2, 0, 5, 1, 0, 4]];
const bpm = () => Math.round(20 / S.len); // three steps to a beat
let time = 0;
const clock = () => A.ctx && A.ctx.state === 'running' ? A.ctx.currentTime : time;
function sequence() {
  const now = clock(); if (Math.abs(S.next - now) > 1) S.next = now + .06; // the clock changed, or the tab was away
  while (S.play && S.next < now + .1) {
    const i = S.step, t = S.next, b = beads[i];
    if (i === 0 && S.bar++ && --S.hold < 0) S.chord = ROUNDS[S.round_][S.bar % 8];
    const c = CHORD[S.chord];
    if (b && b.on) { const m = c[i % 3] + 12 * [1, 2, 2, 1][i / 3 | 0]; A.tone(hz(m), { v: .13, t: 1.1, when: t, wet: true }); A.tone(hz(m) * 2.76, { v: .03, t: .35, when: t, wet: true }); }
    if (i % 6 === 0) A.tone(hz(c[0] - 12), { v: .2, t: .8, when: t, type: 'triangle' });
    if (S.drums && (i === 0 || i === 6 || (S.drums > 1 && i === 9))) A.tone(120, { f2: 42, t: .34, v: .55, when: t });
    if (S.drums && (i % 3 === 0 || S.drums > 1)) A.hat(t, i % 3 ? .05 : .11);
    const singing = view === 'both' && (S.sing > 0 || S.bar % 8 > 4 || S.bar % 8 === 0); let sung = 0;
    if (singing && (S.tune[i] >= 0)) { const m = c[S.tune[i] % 3] + 12 + (S.tune[i] > 2 ? 12 : 0); sung = [3, 3, 6][i % 3] * S.len * .8; A.chime(m + 12, t, .15); }
    if (i === 11 && S.sing > 0) S.sing--;
    S.q.push({ t, i, c: S.chord, sung, bar: S.bar }); S.next += S.len; S.step = (i + 1) % 12;
  }
  while (S.q.length && S.q[0].t <= now) beat(S.q.shift());
}
const from = new THREE.Vector3();
function beat({ i, c, sung, bar }) {
  if (sung) { mouthTo = 1; mouthT = sung; } if (i === 0 && show_) director(bar);
  if (view === 'both' && i % 6 === 0) P.head.rz.kick(i ? 1.5 : -1.5);
  const b = beads[i], g = gems[c]; if (!b) return; b.glow = Math.max(b.glow, b.on ? 1.3 : .25);
  if (b.on) { b.s.kick(3); flying.push({ a: b.ctr.clone().setY(b.u.g.position.y + .4), b: g.c.clone().setY(g.g.position.y + .55), t: 0, u: g }); }
  if (S.drums && i % 6 === 0) { core.glow = 1; thump = 1; if (view === 'both') { P.head.rx.kick(2.6); wobble = Math.max(wobble, .5); hop.kick(-1.1); } }
  if (view === 'both') bunBeat(i, b.on);
  if (view === 'both' && b.on) { const e = P[i % 2 ? 'earL' : 'earR']; e.rz.kick(i % 2 ? 3 : -3); if (i % 3 === 0) P[i % 6 ? 'foot1' : 'foot2'].rz.kick(2); }
}

// ================= state
let mouthTo = 0, mouthT = 0, mouth = 0, blink = 0, blinkAt = 2, show_ = false, cam = 0, erupt = 0, shake = 0, hold = 0;
let view = '', up = false, rise = 0, riseTo = 0, apart = false, W = 1, Hh = 1, thump = 0, wobble = 0, wave = 0, idle = 0, still = 0, dirty = 2, smash = 0, flip = 0, spin = 1; const waves = [];
const hop = new Spring(170, 9), dent = new Spring(260, 10), pull = [new Spring(230, 7), new Spring(230, 7), new Spring(230, 7)]; let grab = null;
const VIEW = {
  citadel: { bg: '#4a1a33', flatBg: '#c6bac2', at: [.1, 1.25, 0], th: -.72, ph: 1.33, fov: 44, hx: 3.75, hy: 3.9, sky: .16, sun: .6, rim: 1.5, exp: 1.1, sunAt: [-4, 9, -3], say: 'Press play, or hold down the black core' },
  panda: { bg: '#f0ae2c', flatBg: '#bdb7bb', at: [0, .15, .2], th: -.42, ph: 1.45, fov: 40, hx: 2.35, hy: 2.8, sky: .55, sun: 1.25, rim: 0, exp: 1.02, sunAt: [-2.6, 9, 4], say: 'Grab him anywhere and pull. He chimes.' },
  bunny: { bg: '#33378a', flatBg: '#bdb7bb', at: [-.35, FLOOR + .95, 0], th: -.62, ph: 1.5, fov: 36, hx: 2.3, hy: 1.45, sky: .5, sun: 1, rim: 0, exp: 1.05, sunAt: [-3.5, 8, 5], say: 'Stroke her slowly. She hums herself to sleep.' },
  both: { bg: '#3d1530', at: [1.2, 2, 0], th: -1.57, ph: 1.4, fov: 44, hx: 3.6, hy: 4.2, sky: .07, sun: .16, rim: .5, exp: 1.15, sunAt: [-4, 9, -3], say: 'Press Show and watch him' } };
const col = {}; for (const k in VIEW) col[k] = { bg: new THREE.Color(VIEW[k].bg), flat: new THREE.Color(VIEW[k].flatBg || VIEW[k].bg) }; const SUN0 = new THREE.Color('#fff1e6');
const fit = flat => { const a = W / Hh, v = VIEW[view], t = Math.tan((flat ? 32 : v.fov) * Math.PI / 360); if (flat) return view === 'panda' ? Math.max(2.6 / t, 2.25 / (t * a)) : view === 'bunny' ? Math.max((BH * Q / 2 + .25) / t, (BW * Q / 2 + .2) / (t * a)) : Math.max(4.9 / t, 2.9 / (t * a)); return Math.max(v.hy * (Hh < 520 ? 1.16 : 1) / t, v.hx / (t * Math.max(a, .5))); }; // a short screen leaves room for the buttons above and below
const sph = new THREE.Spherical(), tmp = new THREE.Vector3(); let fly = null;
const angles = () => sph.setFromVector3(tmp.copy(camera.position).sub(controls.target));
function go(theta, phi, r, to, secs, free = true) { angles(); let d = (theta - sph.theta) % 6.28319; if (d > Math.PI) d -= 6.28319; if (d < -Math.PI) d += 6.28319; fly = { a: sph.clone(), th: sph.theta + d, phi, r, from: controls.target.clone(), to: new THREE.Vector3(...to), t: 0, secs: calm ? .01 : secs, free }; }
controls.addEventListener('start', () => { idle = 0; if (show_) setShow(false); if (fly && fly.free) fly = null; quiet(); });
let sayT = 0, greet = ''; const say = (t, ms = 1600) => { $('say').textContent = t; $('say').classList.remove('gone'); clearTimeout(sayT); sayT = setTimeout(quiet, ms); };
const quiet = () => $('say').classList.add('gone');
const inC = () => view === 'citadel' || view === 'both', inP = () => view === 'panda' || view === 'both';

// Cameras for the shared scene: where to look, where from, and how much width has to fit
const CAMS = [['Wide'], ['Inside', [1.4, 1.75, .75], -1.79, 1.9, 0, 66, 3.9], ['Face', [2.9, 3.25, 1.0], -1.75, 1.62, 1.75], ['Above', [.9, .5, 0], -1.57, .5, 4], ['Side', [1.5, 1.6, .4], -.62, 1.3, 3.6]];
const pose = i => { const c = CAMS[i], o = VIEW.both, t = Math.tan(16 * Math.PI / 180); return i ? { at: c[1], th: c[2], ph: c[3], fov: c[5] || 32, r: c[6] || Math.max(c[4] / (t * Math.min(1.1, Math.max(W / Hh, .5))), 5) } : { at: o.at, th: o.th, ph: o.ph, fov: o.fov, r: fit(false) }; };
let lens = 32;
function setCam(i, secs = 1.4) { cam = i % CAMS.length; const p = pose(cam); lens = p.fov; controls.maxPolarAngle = cam === 1 ? 1.95 : cam === 2 ? 1.7 : 1.53; go(p.th, p.ph, p.r, p.at, secs); }
// the show: cut on the bar line, drift through the shot, and save the big stuff for the end of each eight
function director(bar) { const b = (bar - 1) % 8;
  if (b % 2 === 0) { const i = [0, 2, 1, b === 6 && bar > 8 ? 4 : 0][b / 2], p = pose(i), s = b % 4 ? -1 : 1; cam = i; lens = p.fov; if (!calm) { camera.fov = lens; camera.updateProjectionMatrix(); } controls.maxPolarAngle = 1.95; controls.target.set(...p.at); if (!calm) camera.position.setFromSphericalCoords(p.r * 1.1, p.ph, p.th - .2 * s).add(controls.target); go(p.th + .2 * s, p.ph, p.r * .97, p.at, 4.2); }
  if (b === 5) toss(); if (b === 3 && !hopT) bHop(); if (b === 6) doErupt(); if (b === 0 && bar > 1) { nextSkin(); remix(); } }
function setShow(v) { show_ = v; document.body.classList.toggle('show', v); label('show', v ? 'End' : 'Show', v); shut(); if (v) { quiet(); setPlay(true); } }
function setSpeed(v) { v = Math.max(70, Math.min(170, Math.round(v) || 118)); S.len = 20 / v; if (A.delay) A.delay.delayTime.setTargetAtTime(Math.min(.95, S.len * 3), A.ctx.currentTime, .05); $('speed').value = v; $('bpm').textContent = v; }
function setTune(a, b) { S.tune_ = a; S.tune = TUNES[a]; S.round_ = b; }
function remix() { setSpeed([95, 105, 118, 133][Math.random() * 4 | 0]); beads.forEach((b, i) => { b.on = i % 6 === 0 || Math.random() < .58; b.s.kick(2); }); setTune(Math.random() * 4 | 0, Math.random() * 4 | 0); keep(); }
function doErupt() { if (!up) setUp(true); if (erupt) return; setApart(false); erupt = .0001; if (A.ctx) { const n = A.ctx.currentTime; A.boom(n, 1, .5, 60, 240); A.boom(n + .9, 3, .9, 1800, 70); A.tone(70, { f2: 26, t: 2.4, v: .6, when: n + .9 }); } }

function setUp(v, secs, auto) { up = v; riseTo = v ? 1 : 0; idle = 0; document.body.classList.toggle('up', v); document.body.classList.toggle('flat', !v); if (!auto) shut(); // the rise after a tab change leaves a menu opened meanwhile alone if (!v) { setApart(false); setPlay(false); smash = 0; wave = 0; flip = 0; erupt = 0; }
  const o = VIEW[view]; lens = v ? o.fov : 32; if (v) go(o.th, o.ph, fit(false), o.at, secs || 2); else go(0, view === 'citadel' ? .001 : Math.PI / 2, fit(true), view === 'panda' ? [0, 0, 0] : view === 'bunny' ? [BPC[0], BPC[1], 0] : [.1, 0, 0], 1.5, false); }
function setApart(v) { if (apart === v) return; apart = v; label('apart', v ? 'Join' : 'Split', v); units.forEach(u => { u.y.to = v ? LIFT[u.k] : 0; });
  if (up) { const o = VIEW[view]; angles(); go(sph.theta, v ? 1.3 : o.ph, fit(false) * (v ? 1.15 : 1), v ? [0, 2, 0] : o.at, 1.3); } }
function setPlay(v) { S.play = v; if (!v && show_) setShow(false); each('play', b => { b.setAttribute('aria-pressed', v); b.setAttribute('aria-label', v ? 'Stop the beat' : 'Play the beat'); }); if (v) { S.step = S.bar = 0; S.hold = 0; S.chord = 0; S.q.length = 0; S.next = clock() + .08; } else S.q.length = 0; }
function show(v) {
  if (v === view) return; const first = !view; view = v; { const k = trail.indexOf(v); if (k < 0) trail.push(v); else trail.length = k + 1; } document.body.dataset.view = v; for (const b of document.querySelectorAll('[data-go]')) b.setAttribute('aria-pressed', b.dataset.go === v); shut();
  cv.style.opacity = 0;
  setTimeout(() => {
    setApart(false); setPlay(false); smash = flip = wave = erupt = shake = 0; cam = 0; lens = camera.fov = v === 'both' ? VIEW.both.fov : 32; camera.updateProjectionMatrix(); controls.maxPolarAngle = 1.53; rise = 0; dirty = 3; grab = null; pull.forEach(p => { p.x = p.v = p.to = 0; });
    cit.visible = inC(); pan.visible = inP(); hinge.visible = v === 'panda'; bun.visible = v === 'bunny' || v === 'both'; placeBun(v); pet = null; hopT = 0; setLull(false); controls.maxPolarAngle = v === 'bunny' ? 1.64 : 1.53; sun.position.set(...VIEW[v].sunAt);
    const big = v === 'both' ? 1.55 : 1; pan.scale.setScalar(big); pan.position.set(big > 1 ? 3.75 : 0, big > 1 ? -FLOOR * big : 0, big > 1 ? .1 : 0); pan.rotation.y = big > 1 ? -Math.PI / 2 : 0; G.uS.value = big;
    pickP.forEach(m => { m.castShadow = v === 'panda'; }); if (renderer.getPixelRatio() !== cap()) { renderer.setPixelRatio(cap()); renderer.setSize(W, Hh, false); } rim.visible = inC(); // unused lights cost pixels
    fly = null; const flatV = v !== 'citadel'; if (v === 'both') { controls.target.set(...VIEW.both.at); camera.position.setFromSphericalCoords(fit(false) * 1.25, .8, -2.1).add(controls.target); } else { if (v === 'bunny') controls.target.set(BPC[0], BPC[1], 0); else controls.target.set(flatV ? 0 : .1, 0, 0); camera.position.copy(controls.target).add(flatV ? tmp.set(0, 0, fit(true)) : tmp.set(0, fit(true), .016)); }
    camera.lookAt(controls.target); controls.minAzimuthAngle = v === 'both' ? -2.7 : -Infinity; controls.maxAzimuthAngle = v === 'both' ? -.45 : Infinity;
    up = false; document.body.classList.remove('up', 'flat'); say(greet || VIEW[v].say, 6000); greet = ''; cv.style.opacity = 1;
    setTimeout(() => { if (view === v && !up) setUp(true, 2.3, true); }, calm || v === 'both' ? 0 : 650);
  }, first ? 0 : 230);
}

// ================= touching things
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(), hitP = new THREE.Vector3(); let down = null, fingers = new Set();
const aim = e => { const b = cv.getBoundingClientRect(); ndc.set((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2); ray.setFromCamera(ndc, camera); };
document.addEventListener('pointerdown', e => { if (e.target !== cv) return; fingers.add(e.pointerId); idle = 0;
  if (fingers.size > 1) { down = null; letGo(); return; }
  shut(); aim(e); const h = ray.intersectObjects([...(inC() ? pickC : []), ...(inP() ? pickP : []), ...(view === 'bunny' || view === 'both' ? pickB : [])], false)[0]; down = { x: e.clientX, y: e.clientY, t: performance.now(), h }; if (h && h.object.userData.u === core && up) hold = down.t;
  if (h && h.object.userData.n && up && rise > .9) { grab = { n: h.object.userData.n, p: h.point.clone(), id: e.pointerId }; G.uP.value.copy(h.point); plane.setFromNormalAndCoplanarPoint(camera.getWorldDirection(tmp), h.point); controls.enabled = false; try { cv.setPointerCapture(e.pointerId); } catch (x) {} }
  if (h && h.object.userData.pet && up && rise > .9) { pet = { id: e.pointerId, x: e.clientX, y: e.clientY, acc: 0, moved: 0, on: true }; petAt(h.point); controls.enabled = false; try { cv.setPointerCapture(e.pointerId); } catch (x) {} } }, true);
document.addEventListener('pointermove', e => { if (pet && e.pointerId === pet.id) { petMove(e); return; } if (!grab || e.pointerId !== grab.id) return; aim(e); if (!ray.ray.intersectPlane(plane, hitP)) return; hitP.sub(grab.p); const l = hitP.length(), m = 2.1 * G.uS.value; hitP.multiplyScalar(l ? m * (1 - Math.exp(-l / m)) / l : 0); [hitP.x, hitP.y, hitP.z].forEach((v, i) => { pull[i].to = v; }); grab.l = l / G.uS.value; idle = 0;
  if (grab.l > .18) { const k = Math.min(11, Math.floor((grab.l - .18) * 5.5)); if (k !== grab.k) { A.wake(); grab.k = k; A.chime(scale(k), 0, .15); } mouthTo = Math.min(1.2, .35 + grab.l * .5); mouthT = .2; } if (l > .15) quiet(); }, true);
function letGo() { pet = null; if (!grab) return; const l = grab.l || 0; pull.forEach(p => { p.to = 0; }); if (l > .25) { wobble = Math.min(1.6, .5 + l * .5); A.wake(); const top = Math.min(11, grab.k || 0), n = A.ctx ? A.ctx.currentTime : 0; for (let i = 0; i < 4; i++) if (top - i * 2 >= 0) A.chime(scale(top - i * 2), n + i * .075, .12); P.head.rz.kick(pull[0].x * 2.5); P.earL.rz.kick(6); P.earR.rz.kick(-6); if (l > 1.9) toss(); } grab = null; }
const pickAt = (x, y) => { aim({ clientX: x, clientY: y }); return ray.intersectObjects([...(inC() ? pickC : []), ...(inP() ? pickP : []), ...(view === 'bunny' || view === 'both' ? pickB : [])], false)[0]; };
// a fingertip is wider than a bead, so a tap that lands just beside something counts as a tap on it
const near = (x, y) => { for (const r of [10, 18]) for (let a = 0; a < 8; a++) { const h = pickAt(x + Math.cos(a * .785) * r, y + Math.sin(a * .785) * r); if (h) return h; } return null; };
const end = e => { fingers.delete(e.pointerId); const d = down; down = null; hold = 0; letGo(); if (e.type === 'pointercancel' || !d || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 9 || performance.now() - d.t > 600) return;
  if (!d.h && (!up || document.body.classList.contains('bare') || e.pointerType === 'mouse' || !(d.h = near(d.x, d.y)))) { document.body.classList.remove('bare'); return; }
  A.wake(); quiet(); if (!up) { setUp(true); return; } const o = d.h.object.userData; if (o.n) poke(d.h, o.n); else if (o.b) tapB(d.h, o.b); else tapC(d.h, o); };
document.addEventListener('pointerup', end, true); document.addEventListener('pointercancel', end, true);
function poke(h, n) { G.uP.value.copy(h.point); G.uD.value.copy(ray.ray.direction); dent.kick(5.2); wobble = 1; if (S.play && view === 'both') S.sing = 2; mouthTo = .9; mouthT = .18; blink = 1; A.chime(scale(NOTE[n]), 0, .2); const side = pan.worldToLocal(hitP.copy(h.point)).x > P[n].x0 ? 1 : -1;
  if (n === 'leg') wave = 1.6; if (n === 'head' || n.startsWith('ear')) { P.head.ry.kick(side * -3.2); P.head.rz.kick(-side * 1.4); if (n !== 'head') P[n].rz.kick(9); } else { P.head.rx.kick(1.8); if (n.startsWith('foot')) P[n].rz.kick(3.4); if (n === 'belly' || n === 'band') { P.earL.rz.kick(5); P.earR.rz.kick(-5); P.leg.rz.kick(1.5); } } }
function hitU(u, f) { u.glow = Math.max(u.glow, f); u.y.kick(2.1 * f); u.cores.forEach((q, i) => q.s.kick((u.k === 'gem' ? 2.4 : 3.4) * f * (1 - i * .15))); dirty = 30; }
function tapC(h, o) { const u = o.u;
  if (o.bead) { const b = o.bead; b.on = !b.on; b.s.kick(3.4); b.glow = 1; keep(); if (b.on || !S.play) A.tone(hz(CHORD[S.chord][b.no % 3] + 24), { t: .7, wet: true }); return; }
  if (u.k === 'gem') { S.chord = u.no; S.hold = 4; hitU(u, 1.1); if (!S.play) CHORD[u.no].forEach((m, i) => A.tone(hz(m + 12), { v: .11, t: 1.6, when: A.ctx ? A.ctx.currentTime + i * .05 : 0, wet: true })); }
  else if (u.k === 'core') { if (S.play) { S.drums = (S.drums + 1) % 3; keep(); } A.tone(82, { f2: 41, t: 2, v: .5 }); waves.push({ x: u.c.x, z: u.c.z, t: time, f: 1.25, seen: new Set([u]) }); hitU(u, 1.2); return; }
  else { hitU(u, 1); A.tone(u.k === 'wall' ? 110 : 330, { t: 1.4, wet: true }); }
  waves.push({ x: u.c.x, z: u.c.z, t: time, f: .28, seen: new Set([u]) }); }
const toss = () => { if (flip > 0 || !up) return; flip = .0001; if (A.ctx) for (let i = 0; i < 6; i++) A.chime(scale(i + 2), A.ctx.currentTime + i * .07, .1); };
function doSmash() { if (!up) setUp(true); setApart(false); if (smash) return; smash = .0001; A.tone(90, { f2: 30, t: 1.6, v: .6 }); if (A.ctx) for (let i = 0; i < 5; i++) A.hat(A.ctx.currentTime + i * .035, .35);
  units.forEach(u => { const a = Math.atan2(u.c.z, u.c.x - .2), s = u.k === 'core' ? .4 : 1.1 + Math.random() * 1.1; u.vel.set(Math.cos(a) * s, 4.2 + Math.random() * 2.6, Math.sin(a) * s); u.spin.set(Math.random() - .5, (Math.random() - .5) * .6, Math.random() - .5).multiplyScalar(5.5); u.glow = 1.3; }); }
const on = (id, f) => each(id, b => { b.onclick = () => { A.wake(); idle = 0; f(); }; });
const SKIN = ['Ink', 'Gold', 'Cosmos', 'Pearl'];
on('flat', () => setUp(!up)); on('play', () => { if (!up) setUp(true); setPlay(!S.play); }); on('apart', () => { if (!up) setUp(true); setApart(!apart); }); on('smash', doSmash);
on('toss', toss); on('hop', bHop); on('lull', () => { if (!up) setUp(true); if (asleep && !lull) wakeUp(); setLull(!lull); }); document.querySelectorAll('[data-skin-to]').forEach(b => { b.onclick = () => { A.wake(); idle = 0; setSkin(+b.dataset.skinTo); }; }); on('cam', () => { if (show_) setShow(false); setCam(cam + 1); }); on('show', () => { if (!up) setUp(true); if (show_) setPlay(false); else setShow(true); }); on('remix', () => { remix(); if (!S.play) setPlay(true); }); on('erupt', doErupt);
function nextSkin() { setSkin((G.uSkin.value + 1) % 4); }
function setSkin(k, silent) { G.uSkin.value = k; document.body.dataset.skin = k; for (const m of skins) m.envMap = k === 1 ? envC : envP; document.querySelectorAll('[data-skin-to]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.skinTo === k)); keep(); if (silent) return; if (!up) setUp(true); wobble = .7; G.uP.value.set(0, 0, 0).applyMatrix4(pan.matrixWorld); A.chime(scale(k * 2 + 3)); }
const setSound = v => { A.on = v; document.body.classList.toggle('muted', !v); each('mute', b => { b.setAttribute('aria-label', v ? 'Turn sound off' : 'Turn sound on'); }); keep(); };
on('mute', () => setSound(!A.on));

// ================= panel, saving, sharing
const open = v => { document.body.classList.toggle('panel', v); if (!v) document.body.classList.remove('manual'); $('panel').inert = !v; each('more', b => b.setAttribute('aria-expanded', v)); };
function shut() { open(false); }
on('more', () => open(!document.body.classList.contains('panel')));
on('hide', () => { shut(); say(matchMedia('(pointer:fine)').matches ? 'Click the background, or press H, to bring the buttons back' : 'Tap the background to bring the buttons back', 2600); document.body.classList.add('bare'); });
$('speed').oninput = e => { setSpeed(+e.target.value); keep(); };
// A beat is one short word, such as b-b6d-013-118-0: beads, then melody, chords and drums, then speed, then skin
const pack = () => ['b', beads.reduce((n, b, i) => n + (b.on ? 1 << i : 0), 0).toString(16).padStart(3, '0'), '' + S.tune_ + S.round_ + S.drums, bpm(), G.uSkin.value].join('-');
function unpack(t) { const m = /^#?b-([0-9a-f]{3})-([0-3])([0-3])([0-2])-(\d{2,3})-([0-3])$/.exec(t || ''); if (!m) return false; const n = parseInt(m[1], 16); beads.forEach((b, i) => { b.on = !!(n >> i & 1); }); setTune(+m[2], +m[3]); S.drums = +m[4]; setSpeed(+m[5]); setSkin(+m[6], true); return true; }
let ready = false; const KEY = 'ink-toys';
function keep() { if (ready) try { localStorage.setItem(KEY, JSON.stringify({ beat: pack(), sound: A.on, view, mine })); } catch (e) {} }
const HOME = 'https://anxadd.github.io/ink-toys/', hosted = /github\.io$|^localhost$|^127\./.test(location.hostname);
const sheet_ = !!navigator.share && matchMedia('(pointer:coarse)').matches; if (sheet_) each('share', b => { b.lastElementChild.textContent = 'Send a link to this beat'; });
on('share', async () => { const url = (hosted ? location.origin + location.pathname : HOME) + '#' + pack(); shut();
  if (sheet_) try { await navigator.share({ title: 'Ink toys', url }); return; } catch (e) { if (e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(url); say('Link copied. Whoever opens it hears this beat.', 3200); } catch (e) { $('link').value = url; document.body.classList.add('manual'); open(true); $('link').focus(); $('link').select(); } });
let mine = null; const mineRow = () => { $('mine').hidden = !mine; };
// called with the beat that was there before a link replaced it
function arrived(before) { if (before && before !== pack()) mine = before; mineRow(); try { history.replaceState(history.state, '', location.pathname + location.search); } catch (e) {} keep(); }
on('mine', () => { if (!mine) return; unpack(mine); mine = null; mineRow(); keep(); shut(); beads.forEach(b => b.s.kick(2)); say('Your own beat is back', 2200); });
addEventListener('hashchange', () => { const before = pack(); if (unpack(location.hash)) { arrived(before); greet = mine ? 'New beat loaded. Yours is kept in the menu.' : 'New beat loaded. Press play.'; if (view === 'both') { setPlay(false); say(greet, 5000); greet = ''; } else show('both'); } });
document.querySelectorAll('[data-go]').forEach(b => { b.onclick = () => { A.wake(); show(b.dataset.go); keep(); }; });
// after a mouse click or a tap a button lets go of the focus, so space and the other keys go back to the toy
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('button'); if (b && e.detail) b.blur(); });
const KEYS = { l: 'lull', m: 'mute', r: 'remix', e: 'erupt', x: 'smash', s: 'apart', t: 'toss', c: 'cam', w: 'show', p: 'flat' };
const press = id => { if (id === 'flat') { A.wake(); setUp(!up); return; } if (id === 'mute') { setSound(!A.on); return; } const b = [...document.querySelectorAll(`#dock [data-do=${id}], header [data-do=${id}]`)].find(b => b.getClientRects().length); if (b) b.click(); };
addEventListener('keydown', e => { const t = e.target.closest ? e.target : document.body, k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (k === 'Escape') { document.body.classList.remove('bare'); shut(); return; }
  if (t.closest('input') || e.ctrlKey || e.metaKey || e.altKey) return;
  const d = { ArrowLeft: [-.25, 0], ArrowRight: [.25, 0], ArrowUp: [0, -.12], ArrowDown: [0, .12] }[k];
  if (d) { e.preventDefault(); if (!up) return; idle = 0; if (show_) setShow(false); angles(); let th = sph.theta + d[0]; if (view === 'both') th = Math.max(-2.7, Math.min(-.45, th)); go(th, Math.max(.15, Math.min(controls.maxPolarAngle, sph.phi + d[1])), sph.radius, controls.target.toArray(), .25); return; }
  if (t.closest('button') && (k === ' ' || k === 'Enter') || e.repeat) return; // the focused button's own press
  if (k === ' ') { e.preventDefault(); press(show_ ? 'show' : view === 'panda' ? 'toss' : view === 'bunny' ? 'hop' : 'play'); }
  else if (k === 'h') document.body.classList.toggle('bare');
  else if ('1234'.includes(k)) { show(['citadel', 'panda', 'both', 'bunny'][k - 1]); keep(); }
  else if (KEYS[k]) press(KEYS[k]); });

// ================= every frame
function citadelStep(dt, e) {
  eruptStep(dt); if (S.play) sequence(); thump *= Math.exp(-dt * 6);
  for (let i = waves.length; i--;) { const w = waves[i], r = (time - w.t) * 5; for (const u of units) if (!w.seen.has(u) && Math.hypot(u.c.x - w.x, u.c.z - w.z) < r) { w.seen.add(u); hitU(u, w.f); if (w.f > 1 && u.k === 'gem') A.tone(hz(CHORD[u.no][0] + 12), { v: .08, t: 1.6, wet: true }); } if (r > 9) waves.splice(i, 1); }
  // smash: everything flies on simple ballistic paths, then time runs backwards
  let tau = 0; if (smash) { smash += dt; tau = smash < 1.5 ? smash : 1.5 * (1 - ease(clamp01((smash - 1.9) / 1.5))); if (smash > 3.4) { smash = 0; tau = 0; waves.push({ x: 0, z: 0, t: time, f: .5, seen: new Set() }); A.tone(262, { t: 1.5, wet: true }); } dirty = Math.max(dirty, 3); }
  const flat = rise < .004;
  for (const u of units) {
    const k = clamp01(rise * 1.9 - u.r * .22), o = u.y.step(dt); if (Math.abs(u.y.v) > .02) dirty = Math.max(dirty, 2);
    const fall = Math.max(0, u.vel.y * tau - 4.6 * tau * tau); u.g.visible = !flat;
    u.g.position.set(u.c.x + u.vel.x * tau, Math.max(-.02, o) * e + fall, u.c.z + u.vel.z * tau); u.g.rotation.set(u.spin.x * tau, u.spin.y * tau, u.spin.z * tau);
    u.g.scale.y = Math.max(.004, ease(k) * (up ? 1 + Math.sin(k * Math.PI) * .18 : 1)); u.glow *= Math.exp(-dt * 2.4);
    if (u.spill) { u.spill.visible = !flat; u.spill.material.opacity = k * (.34 + u.glow * .8) * (apart && u.k === 'beads' ? .3 : 1) * (1 - Math.min(1, tau) * .8); }
    for (const q of u.cores) { q.glow *= Math.exp(-dt * 5); const s = q.s.step(dt), lit = q.on ? 1 : .1; q.m.position.y = Math.max(-.08, s * .8); q.m.visible = k > .01;
      q.m.material.emissiveIntensity = (u.k === 'gem' ? .8 + (S.play && gems[S.chord] === u ? .5 : 0) : .85 * lit) + (u.glow + q.glow) * 1.7;
      if (q.halo) { q.halo.material.opacity = k * (.26 + u.glow * .6 + (S.play && gems[S.chord] === u ? .16 : 0)); q.halo.scale.setScalar(2.2 + u.glow); } }
  }
  for (let i = 0; i < embers.n; i++) { const q = ev[i]; embers.a[i * 3 + 1] += q.v * dt; embers.a[i * 3] += Math.sin(time + q.a) * .05 * dt; if ((q.l -= dt * .5) < 0) born(i); } embers.touch(); embers.p.visible = e > .02; embers.p.material.opacity = e * .8;
  bolts.a.fill(-50); let n = 0; for (let i = flying.length; i--;) { const f = flying[i]; f.t += dt / .34; if (f.t >= 1) { f.u.glow = Math.max(f.u.glow, .75); f.u.cores[0].s.kick(1); flying.splice(i, 1); continue; }
    for (let j = 0; j < 5 && n < bolts.n; j++, n++) { const t = Math.max(0, f.t - j * .05); from.lerpVectors(f.a, f.b, t); from.y += Math.sin(t * Math.PI) * 1.1; bolts.a.set([from.x, from.y, from.z], n * 3); } } bolts.touch();
  ink.emissive.setRGB(.35, .03, .06); ink.emissiveIntensity = thump * .5 + blast * .12; cPaper.material = flat ? cDrawn : cLit; cLit.color.setScalar(lerp(.9, .3, e)); cLit.opacity = 1 - ease(clamp01((e - .25) / .6)); cPaper.visible = cLit.opacity > .01;
}
const beamTex = (() => { const c = document.createElement('canvas'); c.width = 32; c.height = 128; const x = c.getContext('2d'), d = x.createImageData(32, 128); for (let y = 0; y < 128; y++) for (let i = 0; i < 32; i++) { const w = .25 + .75 * (1 - y / 127), u = Math.abs(i - 15.5) / 16 / w, k = Math.exp(-u * u * 7) * Math.pow(y / 127, 1.6) * (u < 1 ? 1 : 0), o = (y * 32 + i) * 4; d.data[o] = d.data[o + 1] = d.data[o + 2] = k * 255; d.data[o + 3] = 255; } x.putImageData(d, 0, 0); return new THREE.CanvasTexture(c); })();
const beams = gems.map((u, i) => { const g = new THREE.PlaneGeometry(1.7, 8); g.translate(0, 4, 0); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial(add({ map: beamTex, color: u.hue, opacity: 0, side: THREE.DoubleSide }))); m.position.set(u.c.x, .3, u.c.z); m.visible = false; cit.add(m); return m; });
for (const o of [...beams, embers.p, bolts.p, lava.p, vent, ...units.flatMap(u => u.cores.map(q => q.halo).filter(Boolean))]) o.renderOrder = 7; // glow goes over the water, not under it
function beamStep(e) { beams.forEach((m, i) => { const u = gems[i], k = e * (u.beam * .42 + u.glow * .2) * (view === 'both' ? 1 : .7); if (view !== 'both') u.beam += ((S.play && S.chord === i ? 1 : 0) - u.beam) * .12; m.visible = k > .01; if (!m.visible) return; m.material.opacity = k; m.rotation.order = 'YXZ'; m.rotation.set(0, sph.theta, (i - 2.5) * .11 * (Math.sin(sph.theta) < 0 ? -1 : 1) + Math.sin(time * 1.1 + i) * .06); }); }
function lampStep(e, eye = camera) { const both = view === 'both', m = eye.matrixWorldInverse;
  for (let i = 0; i < 7; i++) { const u = gems[i], v = L.uL.value[i], q = LP.uL.value[i], on = S.play && S.chord === i;
    const f = blast * (.85 + Math.sin(time * 31) * .1 + Math.sin(time * 47) * .08);
    if (u) lp.set(u.g.position.x, u.g.position.y + .62, u.g.position.z); else lp.set(core.c.x + .3, 1.7, core.c.z);
    lp.applyMatrix4(m); v.set(lp.x, lp.y, lp.z, (u ? (both ? .35 : .5) + u.glow * 1.4 + (on ? .5 : 0) : f * 2.6) * e);
    if (!both) continue;
    if (u) lp.set(lerp(u.g.position.x, .5, .6), u.g.position.y + 1.5, u.g.position.z * .95); else lp.set(.3, 2.6, 0);
    // resting, each gem just tints the side of him nearest to it; when its chord lands it takes over his whole face
    u && eye === camera && (u.beam += ((on ? 1 : 0) - u.beam) * .12); lp.applyMatrix4(m); q.set(lp.x, lp.y, lp.z, (u ? (S.play ? .03 : .55) + u.beam * 3.6 + u.glow * 1.5 : f * 3.4) * e); } }
let blast = 0;
function eruptStep(dt) {
  if (hold && down) { const k = (performance.now() - hold) / 1000; shake = Math.max(shake, k * .02); if (k > .55) { hold = 0; down = null; quiet(); doErupt(); } }
  if (erupt) { const was = erupt; erupt += dt; if (erupt < .9) shake = erupt * .035; else { if (was < .9) { shake = .13; thump = 1; units.forEach(u => { if (u !== core) hitU(u, 1.2); }); if (view === 'both') { P.head.rx.kick(-6); P.earL.rz.kick(9); P.earR.rz.kick(-9); hop.kick(-3); mouthTo = 1.2; mouthT = 1.6; blinkAt = time + 2; } } if (erupt < 3.3) shake = Math.max(shake, .03); } if (erupt > 5) erupt = 0; }
  const f = erupt > .9 ? Math.min(1, (erupt - .9) * 9) * clamp01((3.9 - erupt) / 1.2) : erupt * .5; blast += (f - blast) * Math.min(1, dt * 14); shake *= Math.exp(-dt * 4);
  let make = erupt > .9 && erupt < 3.1 ? 6 : 0; const a = lava.a;
  for (let i = 0; i < lava.n; i++) { let q = lv[i]; if (!q || q.l <= 0) { if (make > 0) { make--; const t = Math.random() * 6.283, s = .25 + Math.random() * 1.25; lv[i] = { x: Math.cos(t) * s, y: 4.5 + Math.random() * 3.2, z: Math.sin(t) * s, l: 2.2 }; a.set([core.c.x + .25, .9, core.c.z], i * 3); } else a[i * 3 + 1] = -50; continue; }
    q.l -= dt; q.y -= 8.2 * dt; a[i * 3] += q.x * dt; a[i * 3 + 1] += q.y * dt; a[i * 3 + 2] += q.z * dt; if (a[i * 3 + 1] < .03) { a[i * 3 + 1] = .03; q.y *= -.32; q.x *= .5; q.z *= .5; q.l -= .35; } }
  lava.touch(); vent.material.opacity = blast; vent.scale.setScalar(1.4 + blast * 2.6);
}
function pandaStep(dt, e) {
  mouthT -= dt; if (mouthT < 0) mouthTo = 0; mouth += (mouthTo - mouth) * Math.min(1, dt * 16); G.uMouth.value = mouth * e;
  if (time > blinkAt) { blink = 1; blinkAt = time + 1.6 + Math.random() * 3.4; } blink = Math.max(0, blink - dt * 7);
  G.uZ.value = e; G.uA.value = dent.step(dt); wobble *= Math.exp(-dt * 3.2); G.uW.value = wobble * .035; G.uT.value = time; const nap = view === 'panda' && !calm && idle > 14 ? clamp01((idle - 14) / 2) : 0;
  G.uBlink.value = Math.max(nap, Math.sin(Math.min(1, blink) * Math.PI)); G.uB.value = calm ? 0 : Math.sin(time * lerp(1.7, 1, nap)) * lerp(.012, .03, nap); pull.forEach((p, i) => { if (grab) { p.x += (p.to - p.x) * Math.min(1, dt * 22); p.v = 0; } else p.step(dt); }); G.uPull.value.set(pull[0].x, pull[1].x, pull[2].x);
  const puff = Math.max(.02, e * (1 + (up ? Math.sin(clamp01(rise) * Math.PI) * .22 : 0)));
  if (wave > 0) { wave -= dt; P.leg.rz.to = Math.sin((2.4 - wave) * 9) * .1; } else P.leg.rz.to = S.play && inC() ? Math.sin(S.ph * 6.2832 / 6) * .1 : 0; P.arm.rz.to = S.play && inC() ? Math.max(0, Math.sin(S.ph * 6.2832 / 12)) * .07 : 0;
  let lift = 0, turn = 0; if (flip) { flip += dt / 1.15; if (flip >= 1) { flip = 0; hop.kick(-7); wobble = 1.5; P.earL.rz.kick(8); P.earR.rz.kick(-8); A.tone(150, { f2: 60, t: .4, v: .5 }); if (view === 'both') { waves.push({ x: 3, z: 0, t: time, f: 1.25, seen: new Set() }); } } else { lift = Math.sin(flip * Math.PI) * 1.9; turn = ease(flip) * Math.PI * 2; } }
  const sq = Math.max(-.45, hop.step(dt)); body.scale.set(1 - sq * .35, 1 + sq * .6, 1); body.rotation.x = -turn; body.rotation.z = S.play && inC() && !calm ? Math.sin(S.ph * 6.2832 / 12) * .035 : 0; body.position.set(0, lift + FLOOR * -sq * -.6 - (turn ? 0 : 0), 0);
  angles(); const rel = sph.theta - pan.rotation.y, look = Math.abs(rel) < 2 ? rel : 0; P.head.ry.to = up && !nap ? Math.max(-.42, Math.min(.42, look * .45)) : 0; P.head.rx.to = nap * .75; P.head.rz.to = -nap * .5;
  for (const n in P) { const p = P[n], ear = n.startsWith('ear'); p.g.rotation.set(p.rx.step(dt) * .35 * e, p.ry.step(dt) * e, p.rz.step(dt) * (n === 'head' ? .35 : 1) * e); if (!ear) { p.g.scale.z = puff; p.g.position.z = p.z * puff + (1 - e) * (.01 + puff * .7); p.g.visible = rise > .004; } }
  if (view === 'both') body.scale.multiplyScalar(Math.max(.01, e));
  zzz.forEach((s, i) => { s.visible = nap > .5; if (s.visible) { const t = (time * .3 + i / 3) % 1; s.position.set(1.35 + t * .5 + Math.sin(t * 6) * .08, 1.35 + t * .9, .5); s.scale.setScalar(.15 + t * .3); s.material.opacity = Math.sin(t * Math.PI); s.material.color.set(G.uSkin.value % 3 ? '#ffe9d6' : '#24141b'); } });
  hinge.rotation.x = -Math.PI / 2 * e; pPaper.position.set((320 - PX) * U, lerp(-(320 - PY) * U - FLOOR, .35, e), 0); const m = pPaper.material, map = rise > .004 ? blank : drawn; if (m.map !== map) m.map = m.emissiveMap = map; m.color.setScalar(e * .8); m.emissive.setScalar(1 - e); m.opacity = 1 - ease(clamp01((e - .5) / .5)); pPaper.visible = m.opacity > .01;
  for (const q of skins) { q.envMapIntensity = lerp(.12, view === 'both' ? .055 : .42, e) * [1, 3, 1, view === 'both' ? 7 : 4.2][G.uSkin.value]; q.color.setRGB(lerp(.52, 1, e), lerp(.475, .985, e), lerp(.5, .96, e)); }
}
let frames = 0;
function step(dt) {
  time += dt; S.ph += dt / S.len; idle += dt; frames++; rise += Math.sign(riseTo - rise) * Math.min(Math.abs(riseTo - rise), dt / (calm ? .01 : view === 'panda' ? 1.5 : 1.9)); const e = ease(rise), v = VIEW[view];
  // a flat page that nobody is touching costs nothing
  still = !up && rise === 0 && !fly ? still + dt : 0; if (still > 1.2) return;
  if (rise < 1 || !up) dirty = Math.max(dirty, 2);
  controls.enabled = up && !grab && !pet;
  if (fly) { fly.t = Math.min(1, fly.t + dt / fly.secs); const k = ease(fly.t); controls.target.lerpVectors(fly.from, fly.to, k); sph.set(lerp(fly.a.radius, fly.r, k), lerp(fly.a.phi, fly.phi, k), lerp(fly.a.theta, fly.th, k)); camera.position.setFromSpherical(sph).add(controls.target); camera.lookAt(controls.target); if (fly.t === 1) fly = null; }
  else if (up) { controls.autoRotate = !calm && !grab && !pet && !fingers.size; controls.autoRotateSpeed = view === 'citadel' ? .7 : view === 'bunny' ? Math.sin(time * .13) * .85 : Math.cos(time * .35) * 1.1; if (!grab) controls.update(); }
  if (Math.abs(lens - camera.fov) > .05) { camera.fov += (lens - camera.fov) * Math.min(1, dt * 5); camera.updateProjectionMatrix(); }
  if (inC()) citadelStep(dt, e); if (inP()) pandaStep(dt, e); if (view === 'bunny' || view === 'both') bunnyStep(dt, e);
  worldStep(dt, e); const night = inC();
  sky.intensity = lerp(night ? 1.2 : 1, night ? v.sky : lcur.sky, e); sun.intensity = lerp(.25, night ? v.sun : lcur.k, e); sun.color.copy(night ? SUN0 : lcur.sun); rim.intensity = v.rim * e; renderer.toneMappingExposure = lerp(1, v.exp, e);
  camera.updateMatrixWorld(); if (inC() && rise > .02 && frames % 2 === 0) reflect(); if (inC()) { lampStep(e); angles(); beamStep(e); } else L.uL.value.forEach(q => { q.w = 0; });
  if (view === 'panda' && frames % 2 === 0 && (flip || wobble > .02 || grab || wave > 0 || idle < 3)) dirty = Math.max(dirty, 1);
  if ((view === 'bunny' || view === 'both') && frames % 2 === 0 && (hopT || pet || happy > .04 || idle < 3 || Math.abs(bSleep - (asleep ? 1 : lullI / 24)) > .01)) dirty = Math.max(dirty, 1);
  if (dirty > 0) { renderer.shadowMap.needsUpdate = true; dirty--; }
  if (shake > .002 && !calm) { const x = (Math.random() - .5) * shake, y = (Math.random() - .5) * shake; camera.position.x += x; camera.position.y += y; renderer.render(scene, camera); camera.position.x -= x; camera.position.y -= y; } else renderer.render(scene, camera);
}
const cap = () => Math.min(pr, view === 'both' ? 1.5 : view === 'citadel' ? 1.6 : 1.75);
function size() { W = innerWidth || 1; Hh = innerHeight || 1; renderer.setPixelRatio(cap()); renderer.setSize(W, Hh, false); camera.aspect = W / Hh; camera.updateProjectionMatrix(); still = 0; if (view && !fly) { tmp.copy(camera.position).sub(controls.target).setLength(fit(!up) * (apart ? 1.12 : 1)); camera.position.copy(controls.target).add(tmp); } }
addEventListener('resize', size); size();
cv.addEventListener('webglcontextrestored', () => { keep(); location.reload(); });
cv.addEventListener('contextmenu', e => e.preventDefault()); // a long press on the core is a hold, not a menu
// if the phone can't keep up, drop resolution a notch rather than frames
let last = 0, slow = 0, seen = 0;
function loop(t) { requestAnimationFrame(loop); if (window.__hold) return; const raw = (t - last) / 1000; last = t; if (raw > .5) return; step(Math.min(.05, raw || .016));
  if (up && rise === 1 && !still) { slow += raw; seen++; if (slow > 1.2) { if (slow / seen > .0225) lighter(); slow = seen = 0; } } }
function lighter() { if (pr > 1) { if (pr < 1.6) mirrorOn = false; pr = Math.max(1, cap() - .25); } else if (mirrorOn) { mirrorOn = false; return; } else if (pr > .75 && W * Hh > 7e5) pr = .75; else return;
  renderer.setPixelRatio(cap()); renderer.setSize(W, Hh, false); }
window.__ink = { bun, B, pickB, get sleep() { return bSleep; }, get asleep() { return asleep; }, get lullI() { return lullI; }, get hopT() { return hopT; }, A, W0, skyDome, basalt, isle, shelf, peaks, lanterns, set mir(v) { mirrorOn = v; }, lake, grove, water, reflect, setCam, doErupt, L, G, get erupt() { return erupt; }, get bar() { return S.bar; }, step, scene, camera, sun, cit, pan, units, pPaper, cPaper, embers, bolts, renderer, S, beads, gems, get pr() { return pr; }, P, pickC, pickP, pack, controls, get view() { return view; }, get up() { return up; }, get rise() { return rise; }, get flip() { return flip; }, get grab() { return grab; }, get show() { return show_; }, get mirror() { return mirrorOn; }, get fly() { return fly; } };
let was = {}; try { was = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {}
// The phone's back button and back swipe close what is open, one thing at a time, and only then leave the app.
// `open()` lists how to close each thing that is open right now, the top one last. `watch` is where opening and closing shows.
// Each open thing holds one step of the browser's history; a step whose thing was closed another way is walked over.
function backButton(open, watch = []) {
  const steps = () => history.state?.back || 0; let busy = 0, timer = 0;
  const sync = () => {
    clearTimeout(timer); if (busy) return; const want = open().length; let have = steps();
    while (have < want) history.pushState({ back: ++have }, '');
    if (have > want) { busy = setTimeout(() => { busy = 0; sync(); }, 500); history.go(want - have); }
  };
  const soon = ms => { clearTimeout(timer); timer = setTimeout(sync, ms); };
  history.scrollRestoration = 'manual';
  addEventListener('popstate', () => { if (busy) { clearTimeout(busy); busy = 0; return soon(0); } for (const shut of open().slice(steps()).reverse()) shut(); soon(120); });
  const seen = new MutationObserver(() => soon(40)); for (const n of watch) if (n) seen.observe(n, { attributes: true, childList: true, attributeFilter: ['hidden', 'class', 'open', 'data-mode'] });
  soon(0); return () => soon(40);
}
// The two drawings and the scene with both are pages, so back goes to the one before
const trail = [];
backButton(() => [...trail.slice(1).map(() => () => { trail.pop(); show(trail.at(-1)); keep(); }), show_ && (() => setShow(false)), document.body.classList.contains('bare') && (() => document.body.classList.remove('bare')), document.body.classList.contains('panel') && shut].filter(Boolean), [document.body]);
const sent = unpack(location.hash); if (!sent) unpack(was.beat); if (!sent && !was.beat) { setSpeed(118); setSkin(0, true); } if (was.sound === false) setSound(false);
if (typeof was.mine === 'string' && /^b-/.test(was.mine)) mine = was.mine; mineRow();
greet = sent ? 'Someone sent you a beat. Press play.' : ''; show(sent ? 'both' : VIEW[was.view] ? was.view : 'citadel'); ready = true;
if (sent) { arrived(was.beat); if (mine && mine === was.beat) greet = 'Someone sent you a beat. Yours is kept in the menu.'; }
renderer.compile(scene, camera); requestAnimationFrame(loop);
}
