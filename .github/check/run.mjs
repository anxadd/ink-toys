// Browser check for Ink toys. Runs on claude/** branches only; harness.mjs has the helpers.
// Drives the real page with real touch and mouse input: beads, gems, the core, the panda, tabs, panel,
// the share link, a crafted link, saving, keys, the back gesture and the layout at three sizes.
import { serve, browser, open, shot, check, done, PHONE, LAPTOP, PHONE_LANDSCAPE } from './harness.mjs';
import { chromium } from '/tmp/pw/node_modules/playwright/index.mjs';
import { setTimeout as wait } from 'node:timers/promises';

const srv = await serve('.');
const b = await browser();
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
// real touch input through the DevTools protocol, which the page sees as pointer events of type touch
async function touchDrag(page, cdp, from, to, steps = 8, hold = 0, mid) {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: from.x, y: from.y, id: 1 }] });
  if (hold) await wait(hold);
  for (let i = 1; i <= steps; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: from.x + (to.x - from.x) * i / steps, y: from.y + (to.y - from.y) * i / steps, id: 1 }] }); await wait(40); }
  if (mid) await mid();
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}
const tapBtn = async (page, sel) => { const h = await page.$(sel); if (!h) return false; const box = await h.boundingBox(); if (!box) return false; await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2); return true; };
// header pills and dock must sit inside the screen without covering each other
async function layout(page, name) {
  const r = await ev(page, () => {
    const cs = e => getComputedStyle(e), vis = e => e && cs(e).display !== 'none' && cs(e).visibility !== 'hidden' && +cs(e).opacity > 0.05;
    const box = e => { const b = e.getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom }; };
    const els = [...document.querySelectorAll('header .pill, #dock, #pop')].filter(vis).map(e => ({ id: e.id || e.className, ...box(e) }));
    const W = innerWidth, H = innerHeight, out = els.filter(e => e.l < -1 || e.t < -1 || e.r > W + 1 || e.b > H + 1).map(e => e.id);
    const hit = []; for (let i = 0; i < els.length; i++) for (let j = i + 1; j < els.length; j++) { const a = els[i], c = els[j]; if (a.l < c.r - 1 && c.l < a.r - 1 && a.t < c.b - 1 && c.t < a.b - 1) hit.push(a.id + '/' + c.id); }
    const small = [...document.querySelectorAll('#dock button, header button')].filter(e => vis(e) && e.offsetParent).filter(e => { const b = e.getBoundingClientRect(); return b.width < 40 || b.height < 40; }).map(e => e.dataset.do || e.dataset.go || e.dataset.skinTo);
    return { out, hit, small };
  });
  check(!r.out.length, `${name}: controls inside the screen ${r.out.join(' ')}`);
  check(!r.hit.length, `${name}: controls don't overlap ${r.hit.join(' ')}`);
  check(!r.small.length, `${name}: touch targets at least 40px ${r.small.join(' ')}`);
}
const st = page => ev(page, () => !window.__ink ? { view: 'left the app' } : ({ view: __ink.view, play: __ink.S.play, show: __ink.show, panel: document.body.classList.contains('panel'), bare: document.body.classList.contains('bare'), pack: __ink.pack(), skin: __ink.G.uSkin.value }));
const turn = page => ev(page, () => { const p = __ink.camera.position, t = __ink.controls.target; return Math.atan2(p.x - t.x, p.z - t.z); });

// ---------- phone, portrait
{
  const page = await open(b, srv.url, PHONE, 'phone');
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin: srv.url });
  const cdp = await page.context().newCDPSession(page);
  check(await risen(page, 'citadel'), 'phone: citadel rises off the paper');
  await wait(600);
  await shot(page, 'phone-citadel');
  await layout(page, 'phone citadel');
  check(page.errors.length === 0, 'phone: no errors on load');

  // a bead toggles and the beat saves itself
  const before = (await st(page)).pack;
  let p0 = null; for (let i = 0; i < 12 && !p0; i++) p0 = await spot(page, 'bead', i);
  check(!!p0, 'phone: a bead can be found on screen');
  if (p0) { await page.touchscreen.tap(p0.x, p0.y); await wait(300); }
  const after = (await st(page)).pack;
  check(before !== after, `phone: tapping a bead changes the beat (${before} -> ${after})`);
  const saved = await ev(page, () => JSON.parse(localStorage.getItem('ink-toys') || '{}').beat);
  check(saved === after, `phone: the beat is saved (${saved})`);

  // a gem sets the chord
  const g = await spot(page, 'gem', 3);
  if (g) { await page.touchscreen.tap(g.x, g.y); await wait(200); }
  check(!!g && (await ev(page, () => __ink.S.chord)) === 3, 'phone: tapping a gem picks its chord');

  // holding the core makes it erupt
  const c = await spot(page, 'core');
  check(!!c, 'phone: core can be found');
  if (c) { await touchDrag(page, cdp, c, { x: c.x + 2, y: c.y + 2 }, 2, 1500); await wait(1200); }
  check(await ev(page, () => __ink.erupt > 0), 'phone: holding the core erupts');
  await shot(page, 'phone-erupt');
  await wait(4500);

  // play button
  await tapBtn(page, '#dock .play'); await wait(1500);
  check((await st(page)).play, 'phone: play starts the beat');
  check(await ev(page, () => __ink.S.bar > 0 || __ink.S.step > 0), 'phone: the sequencer is stepping');
  await tapBtn(page, '#dock .play'); await wait(200);
  check(!(await st(page)).play, 'phone: play again stops it');

  // panel and the back gesture
  await tapBtn(page, '[data-do=more]'); await wait(450);
  check((await st(page)).panel, 'phone: More opens the panel');
  await shot(page, 'phone-panel');
  await page.goBack(); await wait(500);
  let s = await st(page);
  check(!s.panel && s.view === 'citadel', `phone: back closes the panel and stays (${s.view})`);
  check(page.url().startsWith(srv.url), 'phone: back did not leave the page');

  // share link copies the exact beat
  await tapBtn(page, '[data-do=more]'); await wait(450);
  await tapBtn(page, '[data-do=share]'); await wait(600);
  const clip = await ev(page, async () => { try { return await navigator.clipboard.readText(); } catch (e) { return document.getElementById('link').value || 'ERR ' + e; } });
  const pk = (await st(page)).pack;
  check(clip.endsWith('#' + pk), `phone: share link carries the beat (${clip})`);
  if ((await st(page)).panel) { await page.goBack(); await wait(400); }

  // tabs, then back walks back through them
  await tapBtn(page, '[data-go=panda]'); check(await risen(page, 'panda'), 'phone: panda rises');
  await wait(500);
  await shot(page, 'phone-panda');
  await layout(page, 'phone panda');
  // grab and stretch the panda's head with a finger
  const hd = await spot(page, 'head');
  check(!!hd, 'phone: panda head found');
  let pulled = 0;
  if (hd) await touchDrag(page, cdp, hd, { x: hd.x + 120, y: hd.y - 90 }, 10, 0, async () => { pulled = await ev(page, () => __ink.G.uPull.value.length()); await shot(page, 'phone-panda-stretch'); });
  check(pulled > 0.3, `phone: dragging the head stretches him (${pulled.toFixed(2)})`);
  await wait(400);
  check(await ev(page, () => !__ink.grab), 'phone: letting go lets go');
  check(await ev(page, () => !!__ink.A.ctx && __ink.A.ctx.state === 'running'), 'phone: sound is running after the drag');
  // poke and toss
  await wait(1500);
  const bl = await spot(page, 'belly'); if (bl) { await page.touchscreen.tap(bl.x, bl.y); await wait(150); }
  check(!!bl && (await ev(page, () => __ink.G.uW.value > 0.001)), `phone: poking the belly wobbles him (${!!bl})`);
  await wait(800);
  await tapBtn(page, '#dock [data-do=toss]'); await wait(300);
  check(await ev(page, () => __ink.flip > 0), 'phone: Toss flips him');
  await wait(1500);
  await tapBtn(page, '#dock [data-skin-to="2"]'); await wait(1500);
  check((await st(page)).skin === 2, 'phone: skin button changes the skin');
  await shot(page, 'phone-panda-cosmos');

  await tapBtn(page, '[data-go=both]'); check(await risen(page, 'both'), 'phone: together rises');
  await layout(page, 'phone together');
  await tapBtn(page, '#dock [data-do=show]'); await wait(2500);
  s = await st(page); check(s.show && s.play, 'phone: Show plays and directs');
  await shot(page, 'phone-show');
  await page.goBack(); await wait(500);
  s = await st(page); check(!s.show && s.view === 'both', `phone: back ends the show first (${s.view} show=${s.show})`);
  await page.goBack(); await wait(800);
  s = await st(page); check(s.view === 'panda', `phone: back goes to the previous tab (${s.view})`);
  await page.goBack(); await wait(800);
  s = await st(page); check(s.view === 'citadel', `phone: back again goes to the first tab (${s.view})`);
  check(page.url().startsWith(srv.url), 'phone: still in the app at the first tab');

  // hide the buttons; back brings them back
  await tapBtn(page, '[data-do=more]'); await wait(400); await tapBtn(page, '[data-do=hide]'); await wait(400);
  check((await st(page)).bare, 'phone: Hide the buttons hides them');
  await page.goBack(); await wait(500);
  s = await st(page); check(!s.bare && s.view === 'citadel', 'phone: back brings the buttons back');
  console.log(`INFO phone pixel ratio after the run: ${await ev(page, () => __ink.pr)}, mirror ${await ev(page, () => __ink.mirror)}`);
  check(page.errors.length === 0, 'phone: no errors after the whole run');
  await page.context().close();
}

// ---------- a crafted link opens that exact beat, and a broken one is ignored
{
  const beat = 'b-a5f-212-150-2';
  const page = await open(b, srv.url + '#' + beat, PHONE, 'link');
  await risen(page);
  const s = await st(page);
  check(s.view === 'both', `link: opens on Together (${s.view})`);
  check(s.pack === beat, `link: exact beat restored (${s.pack})`);
  check(await ev(page, () => [...__ink.beads].map(b => b.on ? 1 : 0).join('') === '111110100101'), 'link: bead pattern matches the link');
  check(await ev(page, () => +document.getElementById('speed').value === 150), 'link: speed slider shows 150');
  check(/sent you a beat/i.test(await page.textContent('#say')), 'link: says a beat was sent');
  await shot(page, 'link-together');
  check(page.errors.length === 0, 'link: no errors');
  // a new link pasted into the same tab
  await page.evaluate(() => { location.hash = 'b-fff-000-95-1'; }); await wait(800);
  check((await st(page)).pack === 'b-fff-000-95-1', 'link: a second link in the same tab loads');
  await page.context().close();
  for (const bad of ['b-zzz-999-1-9', 'b-fff-339-120-0', 'garbage%20%3Cscript%3E', 'b-fff-000-9999-0']) {
    const p = await open(b, srv.url + '#' + bad, PHONE, 'bad');
    await risen(p);
    const q = await st(p);
    check(q.view === 'citadel' && p.errors.length === 0, `link: broken link #${bad} is ignored (${q.view} ${q.pack})`);
    await p.context().close();
  }
}

// ---------- the first touch wakes the sound under the browser's normal rules (no autoplay flag)
{
  const b2 = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await open(b2, srv.url, PHONE, 'nogesture');
  const cdp = await page.context().newCDPSession(page);
  await risen(page);
  // the first thing the finger does is turn the citadel, not tap a button
  await touchDrag(page, cdp, { x: 60, y: 300 }, { x: 260, y: 320 }, 8); await wait(400);
  const state = await ev(page, () => __ink.A.ctx ? __ink.A.ctx.state : 'none');
  check(state === 'running', `audio: a first drag wakes the sound (${state})`);
  await page.context().close(); await b2.close();
}

// ---------- opening a link keeps your own beat one tap away, drops the link from the address bar, and edits survive a reload
{
  const page = await open(b, srv.url, PHONE, 'mine');
  await risen(page, 'citadel');
  await tapBtn(page, '#dock [data-do=remix]'); await wait(300); await tapBtn(page, '#dock .play'); await wait(200);
  const own = (await st(page)).pack;
  const sentBeat = own === 'b-a5f-212-150-2' ? 'b-a5e-212-150-2' : 'b-a5f-212-150-2';
  const p2 = await page.context().newPage(); p2.errors = []; p2.on('pageerror', e => { p2.errors.push(String(e)); console.log('PAGEERROR [mine] ' + e); });
  await page.close();
  await p2.goto(srv.url + '#' + sentBeat); await risen(p2, 'both');
  check((await st(p2)).pack === sentBeat, 'mine: the sent beat is loaded');
  check(!p2.url().includes('#'), `mine: the link leaves the address bar (${p2.url()})`);
  check(/kept in the menu/.test(await p2.textContent('#say')), `mine: it says your beat is kept (${await p2.textContent('#say')})`);
  await tapBtn(p2, '[data-do=more]'); await wait(450);
  check(await p2.isVisible('#mine'), 'mine: Back to my own beat is in the menu');
  await shot(p2, 'mine-panel');
  await tapBtn(p2, '#mine'); await wait(300);
  check((await st(p2)).pack === own, `mine: your own beat comes back (${own})`);
  check(!(await p2.isVisible('#mine')), 'mine: the row goes away after');
  await p2.reload(); await risen(p2, 'both');
  check((await st(p2)).pack === own, 'mine: after a reload it is still your beat, not the link');
  check(p2.errors.length === 0, 'mine: no errors');
  await p2.context().close();
}

// ---------- offline: the installed copy opens without a network
{
  const page = await open(b, srv.url, PHONE, 'offline');
  await risen(page);
  const ok = await ev(page, async () => { const r = await Promise.race([navigator.serviceWorker.ready, new Promise(r => setTimeout(r, 15000))]); return !!r; });
  check(ok, 'offline: the service worker is ready');
  await page.reload(); await risen(page);
  await page.context().setOffline(true);
  await page.reload().catch(e => console.log('INFO offline reload: ' + e.message));
  check(await risen(page), 'offline: the page opens with no network');
  await page.context().setOffline(false);
  await page.context().close();
}

// ---------- phone, landscape
{
  const page = await open(b, srv.url, PHONE_LANDSCAPE, 'landscape');
  await risen(page); await wait(400);
  await shot(page, 'landscape-citadel'); await layout(page, 'landscape citadel');
  await tapBtn(page, '[data-do=more]'); await wait(450);
  const pb = await ev(page, () => { const r = document.getElementById('panel').getBoundingClientRect(), d = document.getElementById('dock').getBoundingClientRect(); return r.bottom <= innerHeight && r.top >= 0 && (r.bottom <= d.top || r.left >= d.right); });
  check(pb, 'landscape: panel fits on screen and clears the dock');
  await shot(page, 'landscape-panel');
  await page.goBack(); await wait(400);
  await tapBtn(page, '[data-go=panda]'); await risen(page, 'panda'); await wait(400);
  await shot(page, 'landscape-panda'); await layout(page, 'landscape panda');
  await tapBtn(page, '[data-go=both]'); await risen(page, 'both'); await wait(400);
  await shot(page, 'landscape-both'); await layout(page, 'landscape both');
  check(page.errors.length === 0, 'landscape: no errors');
  await page.context().close();
}

// ---------- laptop: mouse and keys
{
  const page = await open(b, srv.url, LAPTOP, 'laptop');
  await risen(page); await wait(400);
  await shot(page, 'laptop-citadel'); await layout(page, 'laptop citadel');
  // drag on empty sky turns the view
  const th0 = await turn(page);
  await page.mouse.move(300, 200); await page.mouse.down(); await page.mouse.move(600, 220, { steps: 8 }); await page.mouse.up(); await wait(300);
  check(Math.abs((await turn(page)) - th0) > 0.1, 'laptop: mouse drag turns the view');
  // keys straight after clicking a button, which is what people do
  await page.click('[data-do=more]'); await page.keyboard.press('Escape'); await wait(300);
  check(!(await st(page)).panel, 'laptop: Escape closes the panel');
  const a0 = await turn(page);
  await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowLeft'); await wait(700);
  for (let i = 0; i < 20 && (await ev(page, () => !!__ink.fly)); i++) await wait(250); // a slow test machine draws few frames
  const a1 = await turn(page);
  console.log('INFO arrows', a0, a1, await ev(page, () => JSON.stringify({ up: __ink.up, fly: !!__ink.fly, focus: document.activeElement && (document.activeElement.dataset.do || document.activeElement.tagName), cam: __ink.camera.position.toArray().map(v => +v.toFixed(2)) })));
  check(Math.abs(a1 - a0) > 0.15, `laptop: arrow keys turn the view (${(a1 - a0).toFixed(2)})`);
  await page.keyboard.press(' '); await wait(400);
  check((await st(page)).play, 'laptop: space plays');
  await page.keyboard.press(' '); await wait(200);
  check(!(await st(page)).play, 'laptop: space stops');
  await page.keyboard.press('m'); await wait(100);
  check(await ev(page, () => !__ink.A.on), 'laptop: m mutes');
  await page.keyboard.press('m');
  const r0 = (await st(page)).pack; await page.keyboard.press('r'); await wait(300);
  check((await st(page)).pack !== r0 || (await st(page)).play, 'laptop: r remixes');
  await page.keyboard.press(' '); await wait(100); if ((await st(page)).play) await page.keyboard.press(' ');
  await page.keyboard.press('e'); await wait(600);
  check(await ev(page, () => __ink.erupt > 0), 'laptop: e erupts');
  await wait(4500);
  await page.keyboard.press('2'); await risen(page, 'panda'); await wait(300);
  check((await st(page)).view === 'panda', 'laptop: 2 opens the panda');
  await shot(page, 'laptop-panda'); await layout(page, 'laptop panda');
  // mouse stretch on the panda
  const hd = await spot(page, 'head');
  if (hd) { await page.mouse.move(hd.x, hd.y); await page.mouse.down(); await page.mouse.move(hd.x - 160, hd.y - 60, { steps: 10 }); }
  const pulled = await ev(page, () => __ink.G.uPull.value.length());
  check(pulled > 0.3, `laptop: mouse drag stretches the panda (${pulled.toFixed(2)})`);
  await page.mouse.up(); await wait(1200);
  await page.keyboard.press(' '); await wait(300);
  check(await ev(page, () => __ink.flip > 0), 'laptop: space tosses the panda');
  await page.keyboard.press('3'); await risen(page, 'both'); await wait(300);
  check((await st(page)).view === 'both', 'laptop: 3 opens Together');
  await page.keyboard.press(' '); await wait(2500);
  await shot(page, 'laptop-both'); await layout(page, 'laptop both');
  await page.keyboard.press('h'); await wait(400);
  check((await st(page)).bare, 'laptop: h hides the buttons');
  await page.keyboard.press('h');
  await page.keyboard.press('1'); await risen(page, 'citadel');
  check((await st(page)).view === 'citadel', 'laptop: 1 opens the citadel');
  // the speed slider keeps its own arrow keys
  await page.click('[data-do=more]'); await wait(300); await page.focus('#speed');
  const v0 = await ev(page, () => +document.getElementById('speed').value), t0 = await turn(page);
  await page.keyboard.press('ArrowRight'); await wait(300);
  check((await ev(page, () => +document.getElementById('speed').value)) === v0 + 1, 'laptop: arrows on the speed slider change the speed');
  console.log(`INFO laptop pixel ratio after the run: ${await ev(page, () => __ink.pr)}, mirror ${await ev(page, () => __ink.mirror)}`);
  check(page.errors.length === 0, 'laptop: no errors');
  await page.context().close();
}

// ---------- reload keeps the beat, the tab and the sound setting
{
  const page = await open(b, srv.url, PHONE, 'reload');
  await risen(page);
  await tapBtn(page, '[data-go=panda]'); await wait(300); await tapBtn(page, '[data-do=more]'); await wait(400); await tapBtn(page, '#panel [data-do=mute]'); await wait(200); await tapBtn(page, '[data-do=more]'); await wait(200);
  const k = await st(page);
  await page.reload(); await risen(page, 'panda');
  const k2 = await st(page);
  check(k2.view === 'panda' && k2.pack === k.pack && (await ev(page, () => !__ink.A.on)), `reload: tab, beat and mute are kept (${k2.view} ${k2.pack})`);
  // the phone throws away the graphics: the page comes back by itself, as it was
  await ev(page, () => { const x = __ink.renderer.getContext().getExtension('WEBGL_lose_context'); window.__lost = 1; x.loseContext(); setTimeout(() => x.restoreContext(), 300); });
  await wait(1500); await page.waitForLoadState('load').catch(() => {}); check(await risen(page, 'panda'), 'reload: a lost graphics context comes back');
  check(await ev(page, () => !window.__lost && __ink.pack()) === k.pack, 'reload: and keeps the beat');
  check(page.errors.length === 0, 'reload: no errors');
  await page.context().close();
}

// ---------- a browser with no 3D says so instead of sitting on Loading
{
  const b3 = await chromium.launch({ args: ['--disable-3d-apis'] });
  const page = await b3.newPage(); await page.goto(srv.url); await wait(2500);
  const t = await page.textContent('#say');
  check(/can.t draw the 3D/.test(t), `no 3D: it says so (${t})`);
  await b3.close();
}

// ---------- tap sweep: every control tapped once on a phone, nothing else may happen
await (await import('./taps.mjs')).default(b, srv.url);
await b.close();
srv.stop();
done();
