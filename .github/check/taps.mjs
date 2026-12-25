// Tap sweep for Ink toys: on a phone (and phone sideways), every button and the drawn beads, gems
// and core are tapped once with real touch, and nothing else than what they are for may happen.
import { check, shot, PHONE, PHONE_LANDSCAPE } from './harness.mjs';
import { tapSweep, keyboardCheck } from './tapsweep.mjs';
import { setTimeout as wait } from 'node:timers/promises';
const ev = (p, f, a) => p.evaluate(f, a);
// waits until the scene for that tab has risen off the paper (the canvas fades for a moment while a tab changes)
async function risen(page, view, ms = 150000) {
  const t = Date.now();
  while (Date.now() - t < ms) { if (await ev(page, v => window.__ink && (!v || __ink.view === v) && __ink.up && __ink.rise >= 1 && __ink.renderer.domElement.style.opacity === '1', view).catch(() => false)) return true; await wait(250); }
  return false;
}
// finds a point on screen whose ray hits the thing asked for, using the app's own pick lists
async function spot(page, kind, i = 0) {
  return ev(page, ([kind, i]) => {
    const I = __ink, cam = I.camera, cv = I.renderer.domElement, r = cv.getBoundingClientRect(), ray = new THREE.Raycaster(), v = new THREE.Vector3(), n = new THREE.Vector2();
    let target, list = I.pickC;
    if (kind === 'bead') target = o => o.userData.bead === I.beads[i];
    else if (kind === 'gem') target = o => o.userData.u === I.gems[i] && !o.userData.bead;
    else if (kind === 'core') target = o => o.userData.u && o.userData.u.k === 'core';
    else { list = I.pickP; target = o => o.userData.n === kind; }
    const o = list.find(target); if (!o) return null;
    o.geometry.computeBoundingSphere(); v.copy(o.geometry.boundingSphere.center).applyMatrix4(o.matrixWorld).project(cam);
    const cx = (v.x + 1) / 2 * r.width + r.left, cy = (1 - v.y) / 2 * r.height + r.top;
    for (let rad = 0; rad < 60; rad += 3) for (let a = 0; a < 6.28; a += rad ? 0.5 : 7) {
      const x = cx + Math.cos(a) * rad, y = cy + Math.sin(a) * rad; n.set((x - r.left) / r.width * 2 - 1, 1 - (y - r.top) / r.height * 2); ray.setFromCamera(n, cam);
      const h = ray.intersectObjects([...(I.view !== 'panda' ? I.pickC : []), ...(I.view !== 'citadel' ? I.pickP : [])], false)[0];
      if (h && target(h.object) && document.elementFromPoint(x, y) === cv) return { x, y };
    }
    return null;
  }, [kind, i]);
}

// the drawn things you can tap, as spots on the screen
async function points(page) {
  const out = [];
  for (let i = 0; i < 12; i++) { const s = await spot(page, 'bead', i); if (s) out.push({ label: 'bead ' + i, ...s }); }
  for (let i = 0; i < 6; i++) { const s = await spot(page, 'gem', i); if (s) out.push({ label: 'gem ' + i, ...s }); }
  const c = await spot(page, 'core'); if (c) out.push({ label: 'core', ...c });
  return out.filter((_, i) => i % 2 === 0 || i >= 12);
}

export default async function taps(b, url) {
  for (const [vp, tag] of [[{ ...PHONE, deviceScaleFactor: 1 }, 'taps phone'], [{ ...PHONE_LANDSCAPE, deviceScaleFactor: 1 }, 'taps sideways']]) {
    const { width, height, ...rest } = vp;
    const ctx = await b.newContext({ viewport: { width, height }, ...rest });
    const p = await ctx.newPage(); p.errors = [];
    p.on('pageerror', (e) => { p.errors.push(String(e)); console.log(`PAGEERROR [${tag}] ${e}`); });
    await p.goto(url); await risen(p, null);
    // back to a calm screen on one tab, without reloading (the 3D takes long to start here)
    const calm = (view) => async (q) => {
      let ok = await ev(q, () => !!window.__ink).catch(() => false);
      if (ok) {
        await q.keyboard.press('Escape'); await wait(150);
        await ev(q, (v) => { const I = __ink; if (I.S.play) document.querySelector('#dock .play')?.click(); if (I.show) document.querySelector('[data-do=show]')?.click(); if (I.view !== v) document.querySelector(`[data-go=${v}]`).click(); }, view);
        if (!(await ev(q, () => __ink.up))) await q.keyboard.press('p');
        ok = await risen(q, view, 40000);
      }
      if (!ok) { await q.goto(url); await risen(q, null); await ev(q, (v) => { if (__ink.view !== v) document.querySelector(`[data-go=${v}]`).click(); }, view); await risen(q, view); }
      await wait(300);
    };
    for (const view of ['citadel', 'panda', 'both']) {
      await tapSweep(p, `${tag} ${view}`, { reset: calm(view), points: view === 'citadel' ? points : undefined, depth: 1, max: view === 'citadel' ? 60 : 30, settle: 800 });
    }
    await keyboardCheck(p, tag + ' keyboard', { reset: async (q) => { await calm('citadel')(q); await q.tap('[data-do=more]'); await wait(500); } });
    await shot(p, tag.replace(' ', '-'));
    check(p.errors.length === 0, `${tag}: no errors ${p.errors.slice(0, 2).join(' | ')}`);
    await ctx.close();
  }
}
