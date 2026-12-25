// Browser check for the bunny: strokes her to sleep, wakes her, hops, folds her back into paper, at phone and laptop sizes.
import { serve, browser, open, shot, check, done, PHONE, LAPTOP } from './harness.mjs';
import { setTimeout as wait } from 'node:timers/promises';
const srv = await serve('.'), b = await browser(), ev = (p, f, a) => p.evaluate(f, a);
async function risen(page, ms = 400000, v = 'bunny') { const t = Date.now(); while (Date.now() - t < ms) { if (await ev(page, v => window.__ink && __ink.view === v && __ink.up && __ink.rise >= 1 && __ink.renderer.domElement.style.opacity === '1', v).catch(() => false)) return true; await wait(250); } return false; }
// a point on screen over one of her pieces
const spot = (page, name) => ev(page, name => { const I = __ink, cam = I.camera, cv = I.renderer.domElement, r = cv.getBoundingClientRect(), ray = new THREE.Raycaster(), v = new THREE.Vector3(), n = new THREE.Vector2();
  const o = I.pickB.find(o => o.userData.b === name); o.geometry.computeBoundingSphere(); v.copy(o.geometry.boundingSphere.center).applyMatrix4(o.matrixWorld).project(cam);
  const cx = (v.x + 1) / 2 * r.width + r.left, cy = (1 - v.y) / 2 * r.height + r.top;
  for (let rad = 0; rad < 80; rad += 3) for (let a = 0; a < 6.28; a += rad ? .4 : 7) { const x = cx + Math.cos(a) * rad, y = cy + Math.sin(a) * rad; n.set((x - r.left) / r.width * 2 - 1, 1 - (y - r.top) / r.height * 2); ray.setFromCamera(n, cam); const h = ray.intersectObjects(I.pickB, false)[0]; if (h && h.object.userData.b === name && document.elementFromPoint(x, y) === cv) return { x, y }; }
  return null; }, name);
async function stroke(page, cdp, a, c, steps = 14) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: a.x, y: a.y, id: 1 }] }); for (let i = 1; i <= steps; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: a.x + (c.x - a.x) * i / steps, y: a.y + (c.y - a.y) * i / steps, id: 1 }] }); await wait(35); } await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); }
const tapBtn = async (page, sel) => { const h = await page.$(sel); const box = h && await h.boundingBox(); if (!box) return false; await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2); return true; };
{ const page = await open(b, srv.url, { ...PHONE, deviceScaleFactor: 1 }, 'diag'); await wait(800); await page.keyboard.press('4'); await risen(page); await wait(1500);
  await shot(page, 'diag-a');
  await page.keyboard.press('3'); check(await risen(page, 400000, 'both'), 'together rises'); await wait(1500); check(await ev(page, () => __ink.bun.visible), 'together: the bunny is there'); await shot(page, 'diag-together');
  const st = await spot(page, 'body'); check(!!st, 'together: she is on screen'); if (st) { await page.mouse.click(st.x, st.y); await wait(400); }
  await page.keyboard.press(' '); await wait(2500); await shot(page, 'diag-together-play'); await page.keyboard.press(' ');
  await page.keyboard.press('2'); check(await risen(page, 400000, 'panda'), 'panda rises'); await wait(1200); await shot(page, 'diag-panda');
  check(!page.errors.length, `diag: no errors ${page.errors.join(' | ')}`); await page.context().close(); }
for (const [name, vp] of [['phone', PHONE], ['small', { ...PHONE, width: 360, height: 740 }]]) {
  const page = await open(b, srv.url, vp, name); await wait(1500);
  const head = await ev(page, () => { const t = document.querySelector('header .tabs').getBoundingClientRect(), i = document.querySelector('header .ic').getBoundingClientRect(), s = [...document.querySelectorAll('[data-do=mute]')].filter(e => e.getClientRects().length).length; return { tr: t.right, il: i.left, ir: i.right, w: innerWidth, s }; });
  check(head.tr <= head.il - 4 && head.ir <= head.w && head.s === 1, `${name}: four tabs and the menu fit, with sound in one place (${JSON.stringify(head)})`);
  check(await tapBtn(page, '[data-go=bunny]'), `${name}: bunny tab`); check(await risen(page), `${name}: she rises`); await wait(1200); await shot(page, `${name}-bunny`);
  if (name === 'small') { check(!page.errors.length, `${name}: no errors ${page.errors.join(' | ')}`); continue; }
  const cdp = await page.context().newCDPSession(page);
  const body = await spot(page, 'body'), headP = await spot(page, 'head'); check(!!body && !!headP, `phone: found her body and head on screen ${JSON.stringify([body, headP])}`);
  const cam0 = await ev(page, () => __ink.camera.position.toArray());
  await stroke(page, cdp, { x: headP.x, y: headP.y }, { x: body.x + 40, y: body.y }); await wait(300);
  const s1 = await ev(page, () => ({ i: __ink.lullI, cam: __ink.camera.position.toArray() }));
  check(s1.i >= 1, `phone: stroking her plays the lullaby (${s1.i} notes)`);
  for (let k = 0; k < 3; k++) await stroke(page, cdp, { x: headP.x - 30, y: headP.y }, { x: body.x + 60, y: body.y + 10 }); await shot(page, 'phone-drowsy');
  await tapBtn(page, '#dock [data-do=lull]'); for (let t = 0; t < 120 && !(await ev(page, () => __ink.asleep)); t++) await wait(500);
  check(await ev(page, () => __ink.asleep), 'phone: the lullaby puts her to sleep'); for (let t = 0; t < 40 && await ev(page, () => __ink.sleep < .97); t++) await wait(250); await shot(page, 'phone-asleep');
  const ear = await spot(page, 'earR'); await page.touchscreen.tap(ear.x, ear.y); await wait(500); check(!(await ev(page, () => __ink.asleep)), 'phone: a tap wakes her');
  await tapBtn(page, '#dock [data-do=hop]'); await wait(380); check(await ev(page, () => __ink.hopT > 0), 'phone: Hop makes her hop'); await shot(page, 'phone-hop'); await wait(900);
  await tapBtn(page, '#dock [data-do=lull]'); await wait(1600); check(await ev(page, () => __ink.lullI > 0), 'phone: the moon button sings the lullaby'); await tapBtn(page, '#dock [data-do=lull]');
  const house = await spot(page, 'house'); check(!!house, 'phone: the little house is on screen'); if (house) { await page.touchscreen.tap(house.x, house.y); await wait(600); }
  check(await tapBtn(page, '#dock .u[data-do=flat]'), 'phone: Paper button'); for (let t = 0; t < 240 && await ev(page, () => __ink.rise > 0); t++) await wait(250); await wait(400); await shot(page, 'phone-paper');
  await tapBtn(page, '[data-do=more]'); await wait(400); await tapBtn(page, '#panel [data-do=mute]'); await wait(200); check(await ev(page, () => !__ink.A.on), 'phone: sound turns off from the menu'); await tapBtn(page, '#panel [data-do=mute]'); await tapBtn(page, '[data-do=more]'); await wait(300);
  await page.goBack().catch(() => {}); await wait(800); check(await ev(page, () => __ink.view), 'phone: back from the bunny goes to the tab before (' + await ev(page, () => __ink.view) + ')');
  check(!page.errors.length, `phone: no errors ${page.errors.join(' | ')}`); await page.context().close();
}
{ const page = await open(b, srv.url, LAPTOP, 'laptop'); await wait(1000); await page.keyboard.press('4'); check(await risen(page), 'laptop: 4 opens the bunny'); await wait(1500); await shot(page, 'laptop-bunny');
  await page.keyboard.press(' '); await wait(300); check(await ev(page, () => __ink.hopT > 0), 'laptop: space hops'); check(!page.errors.length, `laptop: no errors ${page.errors.join(' | ')}`); }
await b.close(); srv.stop(); done();
