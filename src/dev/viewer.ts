// Developer pose viewer: renders a strip of athletes for visual inspection. Not part of the shipped game.
import * as THREE from 'three';
import { loadAthletes, Athlete, randomLook, boneTex } from '../render/athletes';
import { kitTexture } from '../render/kits';
import { CLIPS } from '../anim/clips';
const q = new URLSearchParams(location.search);
(async () => {
  const W = +(q.get('w') ?? 1400), H = +(q.get('h') ?? 700); const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(W, H); document.body.append(r.domElement); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
  const sc = new THREE.Scene(); sc.background = new THREE.Color('#5a6670'); const cam = new THREE.PerspectiveCamera(+(q.get('fov') ?? 24), W / H, .05, 100);
  const pm = new THREE.PMREMGenerator(r), es = new THREE.Scene(); es.background = new THREE.Color('#2a3038'); for (const [x, y, z, i] of [[-6, 7, 6, 14], [6, 7, 6, 14], [-6, 7, -6, 14], [6, 7, -6, 14]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(3, 1.4), new THREE.MeshBasicMaterial({ color: new THREE.Color(i, i, i), side: 2 })); m.position.set(x, y, z); m.lookAt(0, 0, 0); es.add(m); } const gr = new THREE.Mesh(new THREE.CircleGeometry(20, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#1c2f12' })); gr.position.y = -1; es.add(gr); sc.environment = pm.fromScene(es).texture; sc.environmentIntensity = .8;
  const L = new THREE.DirectionalLight('#fff4e6', 2.6); L.position.set(5, 9, 6); L.castShadow = true; L.shadow.mapSize.set(2048, 2048); Object.assign(L.shadow.camera, { left: -9, right: 9, top: 5, bottom: -5 }); L.shadow.normalBias = .02; sc.add(L); const L2 = new THREE.DirectionalLight('#dfe9ff', 1.6); L2.position.set(-7, 7, -4); sc.add(L2);
  const g = new THREE.Mesh(new THREE.PlaneGeometry(40, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#33521f', roughness: 1 })); g.receiveShadow = true; sc.add(g);
  const A = await loadAthletes('/assets/');
  const kit = kitTexture({ base: '#7fc4ec', second: '#ffffff', accent: '#ffffff', shorts: '#14161c', socks: '#ffffff', sockTop: '#7fc4ec', number: '#101218', outline: '#ffffff', pattern: 'stripes' }, 'AR');
  const n = +(q.get('n') ?? 8), gap = +(q.get('gap') ?? 1.1), clip = q.get('clip'), sp = q.get('speed'), yaw = +(q.get('yaw') ?? 0) * Math.PI / 180, lod = +(q.get('lod') ?? 0), mir = q.has('mirror');
  const list: Athlete[] = []; for (let i = 0; i < n; i++) { const lk = randomLook(+(q.get('seed') ?? 1) + i * 13, 180); if (q.has('variant')) lk.variant = +q.get('variant')!; else lk.variant = i % 8; if (!q.has('variant') && [1, 4].includes(lk.variant)) lk.skin = 6; const a = new Athlete(A, lk, i); a.setLod(lod); a.dress({ kit, number: 7 + i, numColor: '#101218', numOutline: '#ffffff', gloves: q.has('gk') ? '#eaff4a' : null, sleeves: q.has('gk'), pants: q.has('pants') }); sc.add(a.mesh); list.push(a);
    const x = (i - (n - 1) / 2) * -gap * -1; const v = sp ? (q.has('ramp') ? i * +sp / (n - 1) : +sp) : 0;
    const an = a.anim; const dt = 1 / 60;
    if (sp) { const dir = (+(q.get('dir') ?? 0)) * Math.PI / 180, vx = Math.sin(yaw + dir) * v, vz = Math.cos(yaw + dir) * v; const T = 60 + (q.has('ramp') ? 0 : i * (60 / 1.8 / n)); const N = Math.round(T); for (let k = 0; k < N; k++) an.update(dt, x + vx * (k - N) * dt, vz * (k - N) * dt, vx, vz, yaw); an.update(0, x, 0, vx, vz, yaw); if (k0(a)) {} }
    else if (clip) { const c = CLIPS[clip]; const t = q.has('t') ? +q.get('t')! : i / (n - 1) * c.dur * (c.loop ? (n - 1) / n : 1); for (let k = 0; k < 30; k++) an.update(dt, x, 0, 0, 0, yaw); an.play(clip, { fadeIn: .001, at: t, speed: 0, hold: true, mirror: mir }); for (let k = 0; k < 20; k++) an.update(dt, x, 0, 0, 0, yaw); }
    else for (let k = 0; k < 40; k++) an.update(dt, x, 0, 0, 0, yaw);
    a.commit(); }
  function k0(_: Athlete) { return false; }
  boneTex.needsUpdate = true;
  const [cx, cy, cz] = (q.get('cam') ?? '0,1.3,9').split(',').map(Number), [tx, ty, tz] = (q.get('at') ?? '0,.95,0').split(',').map(Number); cam.position.set(cx, cy, cz); cam.lookAt(tx, ty, tz); r.render(sc, cam); r.render(sc, cam); (window as any).READY = true;
})().catch(e => { console.error(e); (window as any).READY = 'err ' + e; });
