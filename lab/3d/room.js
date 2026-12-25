// Room, time-of-day lighting and painted-on outfits for the 3D stage.
// Everything here is built in code (no downloads), so it stays small and works offline.
import * as THREE from './vendor/three-lab.min.js';
import { RoundedBoxGeometry } from './vendor/three-extras.min.js';

const C = c => new THREE.Color(c);

/* ------------------------------------------------------------------ *
 * Lighting through the day. Each key is an hour; values in between are
 * blended, so the room changes gradually as the day goes on.
 *  sky: window colours (top, horizon) · hemi: soft fill (sky, floor, strength)
 *  key: main light with the shadow · sun: light from the window · lamp: 0–1
 * ------------------------------------------------------------------ */
const DAY = [
  { h: 0,    sky: ['#0b1630', '#1b2b4d'], hemi: ['#6d7593', '#2a241f', .45], key: ['#ffd4a8', .62], sun: ['#8fa6d9', .25], lamp: 1, exp: 1 },
  { h: 5.5,  sky: ['#26325a', '#c88b6c'], hemi: ['#8d91aa', '#3d352d', .7],  key: ['#ffd6ae', .85], sun: ['#ff9f6e', .35], lamp: .8, exp: 1 },
  { h: 7,    sky: ['#7fb0e0', '#ffc590'], hemi: ['#d3dbea', '#8a7a66', 1.15], key: ['#ffe4c4', 1.3], sun: ['#ffb274', 1.3], lamp: .15, exp: 1 },
  { h: 10,   sky: ['#6aa6ea', '#d2e8ff'], hemi: ['#eef3ff', '#b9b2a6', 1.45], key: ['#fff5e8', 1.8], sun: ['#fff1d8', 1.4], lamp: 0, exp: 1 },
  { h: 14,   sky: ['#5c9ee6', '#dcedff'], hemi: ['#ffffff', '#b9b2a6', 1.6],  key: ['#ffffff', 1.9], sun: ['#ffffff', 1.3], lamp: 0, exp: 1 },
  { h: 17.5, sky: ['#6f9fd4', '#ffd69c'], hemi: ['#fff1de', '#b3a38d', 1.35], key: ['#ffe8c8', 1.75], sun: ['#ffc07a', 1.7], lamp: 0, exp: 1 },
  { h: 19.5, sky: ['#46507c', '#ff9160'], hemi: ['#cdbccb', '#6e5a4a', .95], key: ['#ffd4ab', 1.1], sun: ['#ff8c52', .9], lamp: .6, exp: 1 },
  { h: 21.5, sky: ['#111d3b', '#2d3662'], hemi: ['#737a98', '#332a23', .5],  key: ['#ffd6ab', .7], sun: ['#8fa6d9', .2], lamp: 1, exp: 1 },
  { h: 24,   sky: ['#0b1630', '#1b2b4d'], hemi: ['#6d7593', '#2a241f', .45], key: ['#ffd4a8', .62], sun: ['#8fa6d9', .25], lamp: 1, exp: 1 },
];
export function lightAt(hour) {
  const h = ((hour % 24) + 24) % 24; let i = 0; while (DAY[i + 1].h < h) i++;
  const a = DAY[i], b = DAY[i + 1], f = (h - a.h) / (b.h - a.h), s = f * f * (3 - 2 * f);
  const col = (x, y) => C(x).lerp(C(y), s), num = (x, y) => x + (y - x) * s;
  return {
    sky: [col(a.sky[0], b.sky[0]), col(a.sky[1], b.sky[1])],
    hemi: [col(a.hemi[0], b.hemi[0]), col(a.hemi[1], b.hemi[1]), num(a.hemi[2], b.hemi[2])],
    key: [col(a.key[0], b.key[0]), num(a.key[1], b.key[1])],
    sun: [col(a.sun[0], b.sun[0]), num(a.sun[1], b.sun[1])],
    lamp: num(a.lamp, b.lamp), exp: num(a.exp, b.exp), h,
  };
}
export const nowHour = () => { const d = new Date(); return d.getHours() + d.getMinutes() / 60; };

/* ------------------------------------------------------------------ *
 * Textures drawn on a canvas
 * ------------------------------------------------------------------ */
function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}
// light oak planks with soft grain
function woodTex() {
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return canvasTex(512, 512, (g, w, h) => {
    const rows = 6, ph = h / rows;
    for (let r = 0; r < rows; r++) {
      let x = -rnd() * w * .5;
      while (x < w) {
        const len = w * (.45 + rnd() * .5), l = 71 + rnd() * 5, hue = 31 + rnd() * 4;
        g.fillStyle = `hsl(${hue},${34 + rnd() * 10}%,${l}%)`; g.fillRect(x, r * ph, len, ph);
        for (let k = 0; k < 14; k++) { // grain lines
          g.strokeStyle = `hsla(${hue},40%,${l - 10 - rnd() * 8}%,${.12 + rnd() * .12})`; g.lineWidth = .6 + rnd();
          const y = r * ph + rnd() * ph; g.beginPath(); g.moveTo(x, y);
          g.bezierCurveTo(x + len * .3, y + (rnd() - .5) * 6, x + len * .7, y + (rnd() - .5) * 6, x + len, y + (rnd() - .5) * 4); g.stroke();
        }
        g.fillStyle = 'rgba(70,45,25,.35)'; g.fillRect(x + len - 1.5, r * ph, 1.5, ph); // plank end
        x += len;
      }
      g.fillStyle = 'rgba(70,45,25,.4)'; g.fillRect(0, r * ph, w, 1.5); // gap between rows
    }
  }, [6, 6]);
}
// soft vertical sky gradient for the window
function skyTex() { return canvasTex(4, 64, () => {}); }
function paintSky(tex, top, bottom) {
  const c = tex.image, g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, c.height);
  gr.addColorStop(0, '#' + top.getHexString()); gr.addColorStop(1, '#' + bottom.getHexString());
  g.fillStyle = gr; g.fillRect(0, 0, c.width, c.height); tex.needsUpdate = true;
}
/* ------------------------------------------------------------------ *
 * Looks. 'classic' is the original room and kit; 'clay' is soft matte
 * plastic with rounded edges, in a small pastel palette, on a floating
 * diorama tile. The kit builders below read the current look.
 * ------------------------------------------------------------------ */
let LOOK = 'classic';
export const setLookMode = l => { LOOK = l; };
const clay = () => LOOK === 'clay';
export const PAL = {
  bg: '#f3eee8', floor: '#efdfca', floorEdge: '#e9d3b6', base: '#e8907c', wall: '#f7f1ea', trim: '#ffffff',
  chair: '#f3c25a', wood: '#e6c69c', lilac: '#a995ea', blue: '#7f96e4', mint: '#9ccfae', coral: '#f0957d', leaf: '#8cc76a', leafDark: '#6fb257',
  steel: '#cfd3de', ink: '#4a4f63', sky: '#cfe6ff', yellow: '#ffd36b', pot: '#e8896c', mat: '#9fcbb0',
};
// matte plastic: soft and slightly rough, no metal
export const clayMat = (color, rough = .62) => new THREE.MeshStandardMaterial({ color: new THREE.Color(color), roughness: rough, metalness: 0 });
// a box with rounded edges (r: the radius, kept below half the thinnest side)
// put a mesh at x, y, z and return it
const at = (m, x, y, z) => { m.position.set(x, y, z); return m; };
export const rbox = (w, h, d, r, mat) => new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4)), mat);

/* ------------------------------------------------------------------ *
 * The diorama: a floating tile (a floor slab on a coloured base) with
 * two walls at the back and left, a window, a shelf, a lamp and a plant.
 * Sizes are in metres for a 1.75 m person; the stage scales it. A wall
 * hides while the camera is behind it, so the view is never blocked.
 * ------------------------------------------------------------------ */
export function buildDiorama() {
  const g = new THREE.Group(), T = 3.4, half = T / 2, H = 2.05, th = .16, add = (m, x, y, z) => { m.position.set(x, y, z); g.add(m); return m; };
  const floor = add(rbox(T, .16, T, .07, clayMat(PAL.floor, .7)), 0, -.08, 0); floor.receiveShadow = true;
  add(rbox(T - .02, .14, T - .02, .07, clayMat(PAL.base, .7)), 0, -.21, 0);
  // the walls stand on the floor; the inside faces are at z = -half (back) and x = -half (left)
  const wallM = clayMat(PAL.wall, .8), walls = [];
  const back = new THREE.Group(), left = new THREE.Group();
  back.add(at(rbox(T, H, th, .05, wallM), 0, H / 2, -half - th / 2));
  left.add(at(rbox(th, H, T + th, .05, wallM), -half - th / 2, H / 2, -th / 2)); // runs on behind the back wall, so the corner is closed
  // skirting
  const trim = clayMat(PAL.trim, .6);
  back.add(at(rbox(T - .02, .08, .03, .012, trim), 0, .04, -half + .012));
  left.add(at(rbox(.03, .08, T - .02, .012, trim), -half + .012, .04, 0));
  g.add(back, left); walls.push({ obj: back, n: new THREE.Vector3(0, 0, 1), p: new THREE.Vector3(0, 0, -half) }, { obj: left, n: new THREE.Vector3(1, 0, 0), p: new THREE.Vector3(-half, 0, 0) });
  const decor = []; // things that hide while they stand between the camera and the body
  // a window on the back wall: a rounded frame round a sky that follows the time of day
  const sky = skyTex(), win = new THREE.Group(), ww = 1.2, wh = 1.05;
  const frameM = clayMat(PAL.trim, .55);
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(ww, wh), new THREE.MeshBasicMaterial({ map: sky, toneMapped: false })); pane.position.z = .005; win.add(pane);
  const bar = (w, h, x, y) => win.add(at(rbox(w, h, .06, .025, frameM), x, y, .03));
  bar(ww + .12, .08, 0, wh / 2); bar(ww + .12, .08, 0, -wh / 2); bar(.08, wh, -ww / 2, 0); bar(.08, wh, ww / 2, 0); bar(.05, wh, 0, 0);
  win.add(at(rbox(ww + .26, .05, .14, .02, frameM), 0, -wh / 2 - .05, .07));
  win.position.set(.35, 1.25, -half); back.add(win); back.userData.decor = win;
  // a shelf on the left wall with a few soft things on it
  const shelf = new THREE.Group();
  shelf.add(at(rbox(.24, .045, .8, .02, clayMat(PAL.wood, .6)), .12, 0, 0));
  const book = (h, z, c, tilt = 0) => { const b = rbox(.17, h, .045, .012, clayMat(c, .6)); b.position.set(.11, .0225 + h / 2, z); b.rotation.x = tilt; shelf.add(b); };
  book(.22, -.3, PAL.lilac); book(.19, -.25, PAL.blue); book(.21, -.2, PAL.coral); book(.17, -.13, PAL.mint, .25);
  const mug = new THREE.Mesh(new THREE.CylinderGeometry(.045, .042, .09, 24), clayMat(PAL.yellow, .55)); mug.position.set(.1, .068, .12); shelf.add(mug);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(.028, .01, 10, 20), clayMat(PAL.yellow, .55)); handle.position.set(.1, .07, .175); handle.rotation.y = Math.PI / 2; shelf.add(handle);
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(.06, .045, .09, 24), clayMat(PAL.pot, .65)); pot.position.set(.1, .068, .3); shelf.add(pot);
  for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(.045 - i * .004, 16, 12), clayMat(i % 2 ? PAL.leafDark : PAL.leaf, .7)); b.position.set(.1 + Math.cos(i * 1.7) * .03, .14 + i * .025, .3 + Math.sin(i * 1.7) * .03); shelf.add(b); }
  shelf.position.set(-half, 1.35, -.35); left.add(shelf); left.userData.decor = shelf;
  // a floor lamp in the back-left corner
  const lamp = new THREE.Group(), lampM = clayMat(PAL.ink, .5);
  lamp.add(at(new THREE.Mesh(new THREE.CylinderGeometry(.15, .17, .045, 32), lampM), 0, .0225, 0));
  lamp.add(at(new THREE.Mesh(new THREE.CylinderGeometry(.018, .018, 1.25, 12), lampM), 0, .65, 0));
  const shadeM = new THREE.MeshStandardMaterial({ color: new THREE.Color(PAL.yellow), roughness: .6, emissive: new THREE.Color('#ffc46b'), emissiveIntensity: 0 });
  const shade = new THREE.Mesh(new THREE.SphereGeometry(.2, 32, 16, 0, Math.PI * 2, 0, Math.PI * .55), shadeM); shade.position.y = 1.42; shade.material.side = THREE.DoubleSide; lamp.add(shade);
  const bulb = new THREE.PointLight(0xffc489, 0, 5, 1.6); bulb.position.y = 1.3; lamp.add(bulb);
  lamp.position.set(-half + .35, 0, -half + .35); g.add(lamp); decor.push({ obj: lamp, c: new THREE.Vector3(0, .75, 0), r: .3 });
  // a plant in a round pot, back right: soft round leaves on short stems, like a little tree
  const plant = new THREE.Group();
  plant.add(at(rbox(.36, .34, .36, .1, clayMat(PAL.pot, .65)), 0, .17, 0));
  const stem = clayMat('#a8795a', .7);
  plant.add(at(new THREE.Mesh(new THREE.CylinderGeometry(.025, .03, .5, 10), stem), 0, .55, 0));
  [[0, 1.0, 0, .26], [.17, .86, .06, .19], [-.15, .9, -.05, .2], [.04, 1.2, -.04, .18], [-.06, .78, .14, .16]].forEach(([x, y, z, r], i) => {
    plant.add(at(new THREE.Mesh(new THREE.SphereGeometry(r, 28, 20), clayMat(i % 2 ? PAL.leafDark : PAL.leaf, .72)), x, y, z)); });
  plant.position.set(half - .38, 0, -half + .38); g.add(plant); decor.push({ obj: plant, c: new THREE.Vector3(0, .6, 0), r: .4 });
  g.traverse(o => { if (o.isMesh && o !== pane) { o.castShadow = o !== floor; o.receiveShadow = true; } });
  const W = new THREE.Color('#ffffff'), update = L => { paintSky(sky, L.sky[0].clone().lerp(W, .3), L.sky[1].clone().lerp(W, .35)); shadeM.emissiveIntensity = L.lamp * 1.2; bulb.intensity = L.lamp * 3; }; // a softer, pastel sky
  // hide a wall while the camera is behind it, and the lamp or plant while it stands between the camera and what it looks at
  const P = new THREE.Vector3(), N = new THREE.Vector3(), Q = new THREE.Vector3(), ray = new THREE.Ray();
  const tick = (camera, target) => {
    for (const w of walls) { P.copy(w.p).applyMatrix4(g.matrixWorld); N.copy(w.n).transformDirection(g.matrixWorld); const vis = camera.position.clone().sub(P).dot(N) > 0; if (w.obj.visible !== vis) w.obj.visible = vis; }
    if (!target) return; const far = camera.position.distanceTo(target);
    for (const d of decor) { d.obj.localToWorld(Q.copy(d.c)); ray.set(camera.position, target.clone().sub(camera.position).normalize());
      const along = Q.clone().sub(camera.position).dot(ray.direction); let vis = !(along > 0 && along < far && ray.distanceSqToPoint(Q) < (d.r * g.scale.x + .25 * g.scale.x) ** 2);
      if (d.off) vis = false; if (d.obj.visible !== vis) d.obj.visible = vis; }
  };
  // a move against a wall uses the diorama's own wall: turn the tile so its left wall stands where the move needs it
  // (x0, facing -X when side is 'front', +X when 'back'), with nothing hung on that part of it
  const useWall = (x0, side, s, cz) => {
    const front = side === 'front'; g.rotation.y = front ? Math.PI : 0; g.position.set(front ? x0 - half * s : x0 + half * s, 0, cz);
    left.userData.decor.visible = false;
  };
  const hideDecor = on => decor.forEach(d => { d.off = on; }); // e.g. nothing seen through a doorway
  return { group: g, update, tick, useWall, hideDecor, size: T, back: -half, left: -half, H };
}

/* ------------------------------------------------------------------ *
 * The lodge: a larger clay room (8.5 m square) under a tall A-frame
 * wooden roof that comes down to low side walls, with exposed beams, a huge window in the back gable looking
 * out on clay hills, trees and mountains, two pendant lamps, a floor lamp,
 * two plants and a shelf. The camera stays inside it (see bounds).
 * ------------------------------------------------------------------ */
// soft clay planks: gentle tone changes and thin gaps, no grain
function clayPlanks(hue, sat, light, rows = 8) {
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return canvasTex(512, 512, (g, w, h) => {
    const ph = h / rows;
    for (let r = 0; r < rows; r++) { let x = -rnd() * w * .6;
      while (x < w) { const len = w * (.5 + rnd() * .6); g.fillStyle = `hsl(${hue + (rnd() - .5) * 4},${sat}%,${light + (rnd() - .5) * 5}%)`; g.fillRect(x, r * ph, len, ph);
        g.fillStyle = `hsla(${hue},${sat}%,${light - 18}%,.35)`; g.fillRect(x + len - 2, r * ph, 2, ph); x += len; }
      g.fillStyle = `hsla(${hue},${sat}%,${light - 18}%,.4)`; g.fillRect(0, r * ph, w, 2); }
  });
}
// a plant in a rounded pot: soft round leaves on a short stem, like a little tree (size 1 is about 1.3 m tall)
function clayPlant(size = 1, potColor = PAL.pot) {
  const p = new THREE.Group(), k = size;
  p.add(at(rbox(.36 * k, .34 * k, .36 * k, .1 * k, clayMat(potColor, .65)), 0, .17 * k, 0));
  p.add(at(new THREE.Mesh(new THREE.CylinderGeometry(.025 * k, .03 * k, .5 * k, 10), clayMat('#a8795a', .7)), 0, .55 * k, 0));
  [[0, 1.0, 0, .26], [.17, .86, .06, .19], [-.15, .9, -.05, .2], [.04, 1.2, -.04, .18], [-.06, .78, .14, .16]].forEach(([x, y, z, r], i) =>
    p.add(at(new THREE.Mesh(new THREE.SphereGeometry(r * k, 28, 20), clayMat(i % 2 ? PAL.leafDark : PAL.leaf, .72)), x * k, y * k, z * k)));
  return p;
}
// a tall leafy plant: a few long round-tipped leaves fanning out of a low pot
function clayFan(size = 1) {
  const p = new THREE.Group(), k = size;
  p.add(at(new THREE.Mesh(new THREE.CylinderGeometry(.2 * k, .16 * k, .3 * k, 28), clayMat(PAL.blue, .6)), 0, .15 * k, 0));
  for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2, tilt = .25 + (i % 3) * .2, len = (.7 + (i % 4) * .12) * k;
    const leaf = new THREE.Mesh(new THREE.CapsuleGeometry(.06 * k, len, 6, 14), clayMat(i % 2 ? PAL.leafDark : PAL.leaf, .7)); leaf.scale.z = .45; leaf.position.y = len / 2;
    const pivot = new THREE.Group(); pivot.position.y = .28 * k; pivot.rotation.set(0, a, tilt); pivot.add(leaf); p.add(pivot); }
  return p;
}
// a floor lamp with a round yellow shade; returns the group, the shade's material and its bulb
function clayFloorLamp() {
  const l = new THREE.Group(), m = clayMat(PAL.ink, .5);
  l.add(at(new THREE.Mesh(new THREE.CylinderGeometry(.15, .17, .045, 32), m), 0, .0225, 0));
  l.add(at(new THREE.Mesh(new THREE.CylinderGeometry(.018, .018, 1.25, 12), m), 0, .65, 0));
  const shadeM = new THREE.MeshStandardMaterial({ color: new THREE.Color(PAL.yellow), roughness: .6, emissive: new THREE.Color('#ffc46b'), emissiveIntensity: 0, side: THREE.DoubleSide });
  l.add(at(new THREE.Mesh(new THREE.SphereGeometry(.2, 32, 16, 0, Math.PI * 2, 0, Math.PI * .55), shadeM), 0, 1.42, 0));
  const bulb = new THREE.PointLight(0xffc489, 0, 6, 1.6); bulb.position.y = 1.3; l.add(bulb);
  return { obj: l, shadeM, bulb };
}
export function buildLodge() {
  // an uneven A-frame: the ridge sits right of centre, so the left wall is low (1.5 m) and the right one tall (3.3 m)
  const g = new THREE.Group(), half = 4.25, eaveL = 1.5, eaveR = 3.3, xr = .9, ridge = 6.4, th = .2;
  const kL = (ridge - eaveL) / (xr + half), kR = (ridge - eaveR) / (half - xr);
  const yr = x => x < xr ? ridge - kL * (xr - x) : ridge - kR * (x - xr); // the roof's inside, over x
  const wallM = clayMat(PAL.wall, .82), beamM = clayMat('#c99466', .6), frameM = clayMat('#d6a777', .55), trimM = clayMat('#f4ece2', .6), shell = [], decor = [];
  let sd = 9; const rb = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  // floor: honey planks on a rounded slab
  const floorTex = clayPlanks(33, 52, 76); floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(4, 4);
  const floor = at(rbox(2 * half + .4, .2, 2 * half + 1.2, .05, new THREE.MeshStandardMaterial({ map: floorTex, roughness: .7 })), 0, -.1, .4); g.add(floor); shell.push(floor);
  // side walls (x = ±half) up to their eaves
  for (const [sx, h] of [[-1, eaveL], [1, eaveR]]) { const w = at(rbox(th, h, 2 * half + 2 * th, .04, wallM), sx * (half + th / 2), h / 2, 0); g.add(w); shell.push(w);
    const sk = at(rbox(.03, .09, 2 * half, .012, trimM), sx * (half - .015), .045, 0); g.add(sk); }
  // gable walls (z = ±half), up to the ridge. The back one has the big window cut out of it; the front one a notch for the bookcases
  const W = half + th, eL = eaveL - kL * th, eR = eaveR - kR * th;
  const gable = (hole, notches = []) => { const sh = new THREE.Shape(); sh.moveTo(-W, 0);
    for (const [a, b, h] of notches) { sh.lineTo(a, 0); sh.lineTo(a, h); sh.lineTo(b, h); sh.lineTo(b, 0); }
    sh.lineTo(W, 0); sh.lineTo(W, eR); sh.lineTo(xr, ridge + .05); sh.lineTo(-W, eL); sh.closePath();
    if (hole) { const p = new THREE.Path(); hole.forEach(([x, y], i) => i ? p.lineTo(x, y) : p.moveTo(x, y)); p.closePath(); sh.holes.push(p); }
    return new THREE.ExtrudeGeometry(sh, { depth: th - .04, bevelEnabled: true, bevelThickness: .02, bevelSize: .02, bevelSegments: 2, curveSegments: 4 }); };
  // the window, centred under the ridge, following the roof
  const xc = xr, wx = 2.4, wb = .45, tL = yr(xc - wx) - .45, tR = yr(xc + wx) - .45, wPeak = ridge - .8;
  const back = new THREE.Mesh(gable([[xc - wx, wb], [xc + wx, wb], [xc + wx, tR], [xc, wPeak], [xc - wx, tL]]), wallM); back.position.z = -half - th + .02; g.add(back); shell.push(back);
  const AL = [.6, 3.25, 2.6]; // the bookcase alcove: from x .6 to 3.25, 2.6 m high
  const dx = -2.4, dw = .92, dh = 2.08; // the front door: a real doorway, its door opening outwards
  const front = new THREE.Mesh(gable(null, [[dx - dw / 2, dx + dw / 2, dh], AL]), wallM); front.position.z = half + .02; g.add(front); shell.push(front);
  // the window's wooden frame and mullions
  const bar = (x1, y1, x2, y2, w = .1) => { const len = Math.hypot(x2 - x1, y2 - y1), m = rbox(len + w, w, th + .06, .03, frameM);
    m.position.set((x1 + x2) / 2, (y1 + y2) / 2, -half - th / 2); m.rotation.z = Math.atan2(y2 - y1, x2 - x1); g.add(m); };
  bar(xc - wx, wb, xc + wx, wb, .14); bar(xc + wx, wb, xc + wx, tR); bar(xc - wx, wb, xc - wx, tL); bar(xc + wx, tR, xc, wPeak); bar(xc - wx, tL, xc, wPeak);
  for (const d of [-1.2, 0, 1.2]) bar(xc + d, wb, xc + d, d < 0 ? tL + (wPeak - tL) * (1 + d / wx) : d > 0 ? tR + (wPeak - tR) * (1 - d / wx) : wPeak, .07);
  bar(xc - wx, 2.55, xc + wx, 2.55, .07);
  // a deep sill to sit things on, inside
  g.add(at(rbox(2 * wx + .5, .07, .4, .03, frameM), xc, wb - .04, -half + .12));
  // the roof: two planked slopes, with rafters, collar ties and a ridge beam underneath
  const roofTex = clayPlanks(28, 48, 70, 10); roofTex.wrapS = roofTex.wrapT = THREE.RepeatWrapping; roofTex.repeat.set(2, 3);
  const roofM = new THREE.MeshStandardMaterial({ map: roofTex, roughness: .7 });
  const slopes = [[-1, kL, -W, eL], [1, kR, W, eR]].map(([sx, k, x0, y0]) => { const L = Math.hypot(xr - x0, ridge - y0), ang = Math.atan(k), n = new THREE.Vector2(sx * Math.sin(ang), Math.cos(ang));
    return { sx, L, ang, n, cx: (x0 + xr) / 2, cy: (y0 + ridge) / 2 }; });
  for (const s of slopes) { const r = rbox(s.L + .3, .14, 2 * half + .6, .04, roofM); r.position.set(s.cx + s.n.x * .07, s.cy + s.n.y * .07, 0); r.rotation.z = -s.sx * s.ang; g.add(r); shell.push(r); }
  const yc = 4.6, xa = xr - (ridge - yc) / kL + .1, xb = xr + (ridge - yc) / kR - .1;
  for (const z of [-2.4, -.8, .8, 2.4]) {
    for (const s of slopes) { const b = rbox(s.L, .2, .14, .04, beamM); b.position.set(s.cx - s.n.x * .1, s.cy - s.n.y * .1, z); b.rotation.z = -s.sx * s.ang; g.add(b); }
    g.add(at(rbox(xb - xa, .18, .14, .04, beamM), (xa + xb) / 2, yc, z)); }
  g.add(at(rbox(.2, .24, 2 * half + .2, .05, beamM), xr, ridge - .2, 0));
  // pendant lamps from the collar ties, front and back of the room
  const pend = [], px = (xa + xb) / 2 - .5;
  for (const z of [-2.4, 2.4]) { const p = new THREE.Group(), cord = at(new THREE.Mesh(new THREE.CylinderGeometry(.008, .008, yc - 3.1, 6), clayMat(PAL.ink, .5)), 0, (yc + 3.1) / 2, 0);
    const sm = new THREE.MeshStandardMaterial({ color: new THREE.Color(PAL.coral), roughness: .55, emissive: new THREE.Color('#ffc46b'), emissiveIntensity: 0, side: THREE.DoubleSide });
    const shade = at(new THREE.Mesh(new THREE.SphereGeometry(.26, 32, 14, 0, Math.PI * 2, 0, Math.PI * .5), sm), 0, 3.1, 0);
    const bulb = new THREE.PointLight(0xffc489, 0, 9, 1.4); bulb.position.y = 2.95; p.add(cord, shade, bulb); p.position.set(px, 0, z); g.add(p);
    pend.push({ sm, bulb }); decor.push({ obj: p, c: new THREE.Vector3(0, 3.2, 0), r: .35, hang: true }); }

  // the fireplace: a stone chimney breast on the tall right wall, rising into the roof, with a raised hearth, a log fire and a wooden mantel
  const fz = .2, fd = .55, fx = half - fd, fw = 1.9, fh = yr(fx) + .5;
  const stoneTex = canvasTex(256, 256, (c, w) => { c.fillStyle = '#d8cdc1'; c.fillRect(0, 0, w, w); const rows = 6, rh = w / rows;
    for (let r = 0; r < rows; r++) { let x = -rb() * 40; while (x < w) { const sw = 34 + rb() * 46, l = 70 + rb() * 9;
      c.fillStyle = `hsl(${26 + rb() * 10},${12 + rb() * 8}%,${l}%)`; const x0 = x + 3, y0 = r * rh + 3, ww = sw - 6, hh = rh - 6;
      if (c.roundRect) { c.beginPath(); c.roundRect(x0, y0, ww, hh, 9); c.fill(); } else c.fillRect(x0, y0, ww, hh); x += sw; } } }, [fw / 1.1, fh / 1.1]);
  const breast = at(rbox(fd, fh, fw, .05, new THREE.MeshStandardMaterial({ map: stoneTex, roughness: .85 })), half - fd / 2, fh / 2, fz); g.add(breast); shell.push(breast);
  const ow = 1.0, ob = .32, oh = .78, sooty = clayMat('#3d302c', .9), stoneM = clayMat('#cbbfb2', .8);
  g.add(at(rbox(.03, oh, ow, .01, sooty), fx - .005, ob + oh / 2, fz)); // the dark back of the fire
  for (const s of [-1, 1]) g.add(at(rbox(.16, oh + .14, .22, .04, stoneM), fx - .07, ob + (oh + .14) / 2, fz + s * (ow / 2 + .11))); // jambs
  g.add(at(rbox(.16, .16, ow + .44, .04, stoneM), fx - .07, ob + oh + .07, fz)); // lintel
  const hearth = at(rbox(.6, ob, fw + .3, .05, stoneM), fx - .25, ob / 2, fz); g.add(hearth);
  g.add(at(rbox(.3, .14, fw + .2, .04, beamM), fx - .1, 1.5, fz)); // mantel beam
  for (const [dz, r, l] of [[-.18, .07, .62], [.16, .065, .58]]) { const lg = new THREE.Mesh(new THREE.CylinderGeometry(r, r, l, 14), clayMat('#9a6a4c', .75)); lg.rotation.set(Math.PI / 2, 0, (dz > 0 ? .25 : -.2)); lg.position.set(fx - .09, ob + r, fz + dz * .4); g.add(lg); }
  const flames = [], flameM = (c, e) => new THREE.MeshStandardMaterial({ color: new THREE.Color(c), emissive: new THREE.Color(e), emissiveIntensity: 1.6, roughness: .5 });
  [[0, .13, '#ff8a3d', '#ff7a2a'], [-.17, .1, '#ff9d4a', '#ff8a33'], [.17, .1, '#ff9d4a', '#ff8a33'], [0, .075, '#ffd36b', '#ffc24a'], [-.12, .06, '#ffd36b', '#ffc24a']].forEach(([dz, r, c, e], i) => {
    const f = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), flameM(c, e)); f.scale.set(.8, 2.3, 1); f.position.set(fx - .1 - (i > 2 ? .03 : 0), ob + .1 + r * 1.6, fz + dz); f.castShadow = false; g.add(f); flames.push({ f, y: f.position.y, h: 2.3, p: i * 1.7 }); });
  const fire = new THREE.PointLight(0xff8a3d, 0, 7, 1.5); fire.position.set(fx - .6, .75, fz); g.add(fire);
  // on the mantel: two candles, a small plant, and above it a round picture of the mountains
  for (const [dz, h] of [[-.7, .2], [-.55, .14]]) { g.add(at(new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, h, 16), clayMat('#fff5e4', .6)), fx - .1, 1.57 + h / 2, fz + dz)); }
  g.add(at(clayPlant(.32, PAL.lilac), fx - .12, 1.57, fz + .68));
  const picTex = canvasTex(256, 256, (c, w) => { const gr = c.createLinearGradient(0, 0, 0, w); gr.addColorStop(0, '#bcd6f5'); gr.addColorStop(1, '#fbe1cf'); c.fillStyle = gr; c.fillRect(0, 0, w, w);
    c.fillStyle = '#ffd36b'; c.beginPath(); c.arc(w * .7, w * .32, w * .08, 0, 7); c.fill();
    [['#a9b6d6', .3, .3, .78], ['#97a6cb', .62, .38, .78]].forEach(([col, x, y, b]) => { c.fillStyle = col; c.beginPath(); c.moveTo(w * (x - .32), w * b); c.lineTo(w * x, w * y); c.lineTo(w * (x + .32), w * b); c.fill(); });
    c.fillStyle = '#9fcf7c'; c.fillRect(0, w * .74, w, w); });
  const pic = new THREE.Group(); pic.add(new THREE.Mesh(new THREE.CylinderGeometry(.42, .42, .05, 40), beamM));
  const art = new THREE.Mesh(new THREE.CircleGeometry(.35, 40), new THREE.MeshStandardMaterial({ map: picTex, roughness: .8 })); art.rotation.x = -Math.PI / 2; art.position.y = .03; pic.add(art);
  pic.rotation.set(0, 0, Math.PI / 2); pic.position.set(fx - .03, 2.35, fz); g.add(pic);

  // the front wall: the door, and two tall bookcases sunk flush into an alcove
  const door = new THREE.Group(), leaf = new THREE.Group(), hinge = new THREE.Group(); // the leaf turns on its hinge (the left jamb, at the wall's outside face)
  leaf.add(at(rbox(dw - .02, dh - .01, .06, .02, beamM), 0, dh / 2, 0));
  for (const [y, h] of [[.55, .7], [1.45, .8]]) for (const s of [-1, 1]) leaf.add(at(rbox(.32, h, .03, .02, frameM), s * .2, y, -.035));
  leaf.add(at(new THREE.Mesh(new THREE.SphereGeometry(.035, 16, 12), clayMat(PAL.yellow, .4)), .34, 1.0, -.07));
  leaf.position.set(dw / 2, 0, -.04); hinge.position.set(-dw / 2, 0, .2); hinge.add(leaf); door.add(hinge);
  for (const s of [-1, 1]) door.add(at(rbox(.1, dh + .1, .05, .02, frameM), s * (dw / 2 + .05), (dh + .1) / 2, -.01));
  door.add(at(rbox(dw + .3, .1, .05, .02, frameM), 0, dh + .1, -.01));
  door.position.set(dx, 0, half - .03); g.add(door);
  g.add(at(rbox(1.0, .02, .6, .01, clayMat(PAL.coral, .85)), dx, .01, half - .45)); // a mat at the door
  // coat pegs beside the door, with a scarf
  const rail = new THREE.Group(); rail.add(at(rbox(.7, .08, .04, .02, frameM), 0, 0, 0));
  for (const x of [-.22, 0, .22]) rail.add(at(new THREE.Mesh(new THREE.CylinderGeometry(.018, .018, .1, 10), beamM), x, 0, -.06).rotateX(Math.PI / 2));
  rail.add(at(rbox(.14, .55, .05, .05, clayMat(PAL.mint, .85)), -.22, -.28, -.09), at(rbox(.14, .45, .05, .05, clayMat(PAL.lilac, .85)), -.17, -.25, -.12));
  rail.position.set(dx - 1.05, 1.65, half - .02); g.add(rail);
  // the alcove: back, sides and top behind the wall, and a trim round its opening
  const [aa, ab, ah] = AL, ad = .46, aw = ab - aa;
  for (const m of [at(rbox(aw + .1, ah + .1, .05, .01, wallM), (aa + ab) / 2, ah / 2, half + ad), at(rbox(.05, ah, ad, .01, wallM), aa - .02, ah / 2, half + ad / 2), at(rbox(.05, ah, ad, .01, wallM), ab + .02, ah / 2, half + ad / 2), at(rbox(aw, .05, ad, .01, wallM), (aa + ab) / 2, ah + .02, half + ad / 2), at(rbox(aw, .05, ad + .1, .01, frameM), (aa + ab) / 2, 0, half + ad / 2)]) { g.add(m); shell.push(m); }
  for (const s of [-1, 1]) g.add(at(rbox(.1, ah + .1, .04, .02, trimM), s < 0 ? aa - .05 : ab + .05, (ah + .1) / 2, half - .01));
  g.add(at(rbox(aw + .2, .1, .04, .02, trimM), (aa + ab) / 2, ah + .05, half - .01));
  // two bookcases, each with five shelves of clay books (one instanced mesh) and a few things between them
  const caseM = clayMat('#e3bf92', .6), bw = aw / 2, sh = [.1, .58, 1.06, 1.54, 2.02, 2.5];
  const BOOKS = ['#a995ea', '#7f96e4', '#f0957d', '#9ccfae', '#ffd36b', '#e8896c', '#c9b3f2', '#8fc3e8', '#f4b8a2', '#f6e7c8'], books = [];
  for (const i of [0, 1]) { const cx = aa + bw * (i + .5);
    for (const s of [-1, 1]) g.add(at(rbox(.04, ah, ad - .02, .01, caseM), cx + s * (bw / 2 - .02), ah / 2, half + ad / 2));
    sh.forEach(y => g.add(at(rbox(bw - .06, .035, ad - .04, .01, caseM), cx, y, half + ad / 2)));
    g.add(at(rbox(bw - .06, ah, .02, .005, clayMat('#d9b386', .7)), cx, ah / 2, half + ad - .03));
    for (let k = 0; k < 5; k++) { const y0 = sh[k] + .018, top = sh[k + 1] - y0 - .03; let x = cx - bw / 2 + .06; const end = cx + bw / 2 - .06, gap = rb() < .65 ? .2 + rb() * .35 : 0, gx = x + rb() * (end - x - gap);
      while (x < end - .03) { if (gap && x > gx && x < gx + gap) { // a little something in the gap: a pot, a box or a lying stack
          const what = (k + i) % 3; if (what === 0) g.add(at(clayPlant(.26, BOOKS[(k * 3 + i) % 10]), x + .1, y0, half + .22));
          else if (what === 1) g.add(at(rbox(.16, .1, .16, .03, clayMat(BOOKS[(k + 5) % 10], .7)), x + .1, y0 + .05, half + .24));
          else for (let j = 0; j < 3; j++) books.push([x + .11, y0 + .02 + j * .04, .24 - j * .02, .035, .17, (k + j * 3 + i) % 10, true]);
          x = gx + gap; continue; }
        const w = .03 + rb() * .035, h = Math.min(top, .26 + rb() * .14); if (x + w > end) break; books.push([x + w / 2, y0 + h / 2, w, h, .17 + rb() * .06, Math.floor(rb() * 10)]); x += w + .004; } } }
  const bookMesh = new THREE.InstancedMesh(new RoundedBoxGeometry(1, 1, 1, 2, .08), clayMat('#ffffff', .65), books.length), M4 = new THREE.Matrix4(), C = new THREE.Color();
  books.forEach(([x, y, w, h, d, c, lying], i) => { M4.makeScale(lying ? h : w, lying ? w : h, d); M4.setPosition(x, y, half + .06 + d / 2); bookMesh.setMatrixAt(i, M4); bookMesh.setColorAt(i, C.set(BOOKS[c])); });
  bookMesh.castShadow = false; bookMesh.receiveShadow = true; g.add(bookMesh);

  // furniture: floor lamps in both corners away from the window, well clear of the walls; three plants; a bench under the window
  const lamps = [[-1, 1], [1, 1]].map(([sx, sz]) => { const l = clayFloorLamp(); l.obj.position.set(sx * (half - .8), 0, sz * (half - .85)); g.add(l.obj); decor.push({ obj: l.obj, c: new THREE.Vector3(0, .75, 0), r: .3 }); return l; });
  const p1 = clayPlant(1.25); p1.position.set(half - 1.0, 0, -half + .95); g.add(p1); decor.push({ obj: p1, c: new THREE.Vector3(0, .8, 0), r: .6 });
  const p3 = clayPlant(.72, PAL.mint); p3.rotation.y = 1.3; p3.position.set(half - 1.75, 0, -half + .6); g.add(p3); decor.push({ obj: p3, c: new THREE.Vector3(0, .5, 0), r: .4 }); // a smaller one beside the big plant
  const p2 = clayFan(1.1); p2.position.set(-half + .95, 0, -half + .95); g.add(p2); decor.push({ obj: p2, c: new THREE.Vector3(0, .6, 0), r: .75 });
  // a reading armchair by the bookcases, against the tall wall, turned a little toward the room; the floor lamp stands at its side
  const arm = new THREE.Group(), upM = clayMat(PAL.coral, .85), cushM = clayMat('#f6b39f', .85);
  arm.add(at(rbox(.9, .3, .82, .08, upM), 0, .23, 0)); // the base
  arm.add(at(rbox(.6, .14, .66, .06, cushM), 0, .45, .06)); // the seat cushion
  arm.add(at(rbox(.9, .62, .2, .09, upM), 0, .64, -.31)); // the back
  for (const x of [-.36, .36]) arm.add(at(rbox(.18, .28, .8, .08, upM), x, .5, 0)); // the arms
  for (const [x, z] of [[-.37, -.33], [.37, -.33], [-.37, .33], [.37, .33]]) arm.add(at(new THREE.Mesh(new THREE.CylinderGeometry(.03, .022, .08, 12), frameM), x, .04, z));
  const pil = at(rbox(.4, .32, .12, .06, clayMat(PAL.mint, .85)), .06, .66, -.16); pil.rotation.set(-.25, 0, .12); arm.add(pil); // a cushion
  const throwM = clayMat(PAL.yellow, .9), thr = at(rbox(.4, .02, .5, .01, throwM), -.36, .65, .02); arm.add(thr); // a blanket folded over an arm
  arm.add(at(rbox(.04, .3, .5, .02, throwM), -.46, .5, .02));
  arm.rotation.y = -1.95; arm.position.set(half - .7, 0, half - 1.55); g.add(arm); decor.push({ obj: arm, c: new THREE.Vector3(0, .5, 0), r: .6 });
  const bench = new THREE.Group(); bench.add(at(rbox(1.6, .1, .45, .04, frameM), 0, .42, 0));
  for (const x of [-.65, .65]) bench.add(at(rbox(.1, .38, .38, .03, frameM), x, .19, 0));
  bench.add(at(rbox(.5, .12, .4, .06, clayMat(PAL.mint, .8)), -.4, .53, 0), at(rbox(.45, .12, .38, .06, clayMat(PAL.coral, .8)), .3, .53, 0));
  bench.position.set(xc, 0, -half + .45); g.add(bench); decor.push({ obj: bench, c: new THREE.Vector3(0, .4, 0), r: .6 });
  // outside, seen through the window: a sky, clay mountains with snow, soft hills, pines and round trees on a meadow
  const out = new THREE.Group(), sky = skyTex();
  out.add(at(new THREE.Mesh(new THREE.PlaneGeometry(260, 110), new THREE.MeshBasicMaterial({ map: sky, toneMapped: false, fog: false })), 0, 30, -70));
  const meadow = new THREE.Mesh(new THREE.CircleGeometry(80, 48), clayMat('#b5d98f', .8)); meadow.rotation.x = -Math.PI / 2; meadow.position.y = -.3; out.add(meadow);
  let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  [[-42, -52, 13, 17], [-24, -58, 15, 21], [25, -56, 14, 19], [45, -50, 12, 15]].forEach(([x, z, r, h]) => {
    out.add(at(new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), clayMat('#a9b6d6', .8)), x, h / 2 - .3, z));
    out.add(at(new THREE.Mesh(new THREE.ConeGeometry(r * .33, h * .33, 7), clayMat('#ffffff', .7)), x, h - h * .165 - .3 + .02, z)); });
  [[-22, -30, 11], [6, -34, 14], [30, -28, 10], [-6, -22, 8]].forEach(([x, z, r]) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 16), clayMat('#9fcf7c', .8)); m.scale.y = .35; m.position.set(x, -.3, z); out.add(m); });
  for (let i = 0; i < 60; i++) { const x = (rnd() - .5) * 56, z = -5.5 - rnd() * 22, sc = .7 + rnd() * .8, t = new THREE.Group();
    if (i % 3) { t.add(at(new THREE.Mesh(new THREE.CylinderGeometry(.12, .15, .7, 8), clayMat('#a8795a', .7)), 0, .35, 0));
      for (let j = 0; j < 3; j++) t.add(at(new THREE.Mesh(new THREE.ConeGeometry(.9 - j * .22, 1.1, 10), clayMat(j % 2 ? PAL.leafDark : '#5ea24c', .72)), 0, .9 + j * .55, 0)); }
    else { t.add(at(new THREE.Mesh(new THREE.CylinderGeometry(.1, .13, 1, 8), clayMat('#a8795a', .7)), 0, .5, 0)); t.add(at(new THREE.Mesh(new THREE.SphereGeometry(.75, 20, 14), clayMat(PAL.leaf, .72)), 0, 1.5, 0)); }
    t.scale.setScalar(sc); t.position.set(x, -.3, z); out.add(t); }
  // the sun crosses the sky from sunrise (left) to sunset (right), low enough to be seen through the window near the ends of the day;
  // at night a moon and stars come out
  const disc = (r, c) => new THREE.Mesh(new THREE.CircleGeometry(r, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(c), toneMapped: false, fog: false, transparent: true }));
  const glowTex = canvasTex(128, 128, (c, w) => { const gr = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(.25, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, w); });
  const glow = (r) => new THREE.Mesh(new THREE.PlaneGeometry(r, r), new THREE.MeshBasicMaterial({ map: glowTex, toneMapped: false, fog: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  const sun = new THREE.Group(), sunD = disc(3.2, '#fff2c8'), sunG = glow(22); sunG.position.z = -.1; sun.add(sunG, sunD); out.add(sun);
  const moon = new THREE.Group(), moonD = disc(2.2, '#fff6dc'), moonG = glow(12); moonG.position.z = -.1; moon.add(moonG, moonD); moon.position.set(-6, 21, -67); out.add(moon);
  const dot = canvasTex(32, 32, (c, w) => { const gr = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); gr.addColorStop(0, '#fff'); gr.addColorStop(.4, 'rgba(255,255,255,.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, w); });
  const stars = [];
  for (const [n, size] of [[260, 3], [40, 5.5]]) { const pos = []; for (let i = 0; i < n; i++) pos.push((rnd() - .5) * 240, 4 + rnd() * 75, -68.5);
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const st = new THREE.Points(geo, new THREE.PointsMaterial({ size, sizeAttenuation: false, map: dot, transparent: true, depthWrite: false, toneMapped: false, fog: false })); out.add(st); stars.push(st); }
  // and seen through the open front door: the same sky behind, soft hills and a few trees
  out.add(at(new THREE.Mesh(new THREE.PlaneGeometry(260, 110), new THREE.MeshBasicMaterial({ map: sky, toneMapped: false, fog: false })), 0, 30, 70).rotateY(Math.PI));
  [[-14, 32, 12], [10, 38, 15]].forEach(([x, z, r]) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 16), clayMat('#9fcf7c', .8)); m.scale.y = .3; m.position.set(x, -.3, z); out.add(m); });
  for (let i = 0; i < 14; i++) { const x = dx + (rnd() - .5) * 22, z = 8 + rnd() * 14, sc = .8 + rnd() * .7, t = new THREE.Group();
    if (i % 3) { t.add(at(new THREE.Mesh(new THREE.CylinderGeometry(.12, .15, .7, 8), clayMat('#a8795a', .7)), 0, .35, 0));
      for (let j = 0; j < 3; j++) t.add(at(new THREE.Mesh(new THREE.ConeGeometry(.9 - j * .22, 1.1, 10), clayMat(j % 2 ? PAL.leafDark : '#5ea24c', .72)), 0, .9 + j * .55, 0)); }
    else { t.add(at(new THREE.Mesh(new THREE.CylinderGeometry(.1, .13, 1, 8), clayMat('#a8795a', .7)), 0, .5, 0)); t.add(at(new THREE.Mesh(new THREE.SphereGeometry(.75, 20, 14), clayMat(PAL.leaf, .72)), 0, 1.5, 0)); }
    t.scale.setScalar(sc); t.position.set(x, -.3, z); out.add(t); }
  g.add(out);
  // the outdoors darkens and cools at night (the sky, sun, moon and stars keep their own colours)
  const outMats = []; out.traverse(o => { if (o.isMesh && o.material.isMeshStandardMaterial && !outMats.some(m => m.m === o.material)) outMats.push({ m: o.material, c: o.material.color.clone() }); });
  const NIGHT = new THREE.Color('#41507e');
  g.traverse(o => { if (o.isMesh) { o.castShadow = !shell.includes(o) && !out.children.includes(o); o.receiveShadow = true; } });
  out.traverse(o => { if (o.isMesh) o.castShadow = false; });
  g.traverse(o => { if (o.isMesh && o.material === beamM) o.castShadow = false; }); // the sun comes in through the roof: no stripes of beam shadow
  decor.filter(d => d.hang).forEach(d => d.obj.traverse(o => { o.castShadow = false; })); // nor a round pendant shadow, which reads as a hole
  const Wc = new THREE.Color('#ffffff');
  const update = L => {
    const day = 1 - Math.min(1, L.lamp), night = THREE.MathUtils.smoothstep(L.lamp, .55, .95); // pastel by day, properly dark at night
    paintSky(sky, L.sky[0].clone().lerp(Wc, .3 * day).multiplyScalar(1 - .35 * night), L.sky[1].clone().lerp(Wc, .4 * day).multiplyScalar(1 - .3 * night));
    for (const st of stars) st.material.opacity = night;
    for (const { m, c } of outMats) m.color.copy(c).lerp(NIGHT, .35 * night).multiplyScalar(1 - .55 * night);
    moon.visible = night > .01; moonD.material.opacity = night; moonG.material.opacity = night * .6;
    const t = (L.h - 5.6) / (20.3 - 5.6); sun.visible = t > 0 && t < 1; // 0 at sunrise, 1 at sunset
    if (sun.visible) { const low = 1 - Math.sin(Math.PI * t); sun.position.set(-11 + 22 * t, 3 + 42 * Math.sin(Math.PI * t) ** 1.5, -67); // it lingers near the horizon at the ends of the day
      sunD.material.color.set('#fff4d2').lerp(new THREE.Color('#ff9a4d').lerp(L.sun[0], .4), Math.min(1, low * 1.4)); sunG.material.color.copy(sunD.material.color); sunG.material.opacity = .75; }
    for (const l of lamps) { l.shadeM.emissiveIntensity = L.lamp * 1.2; l.bulb.intensity = L.lamp * 3; }
    for (const p of pend) { p.sm.emissiveIntensity = .15 + L.lamp * 1.1; p.bulb.intensity = .6 + L.lamp * 5; }
    fireBase = .8 + L.lamp * 3.2; };
  let fireBase = 1;
  // the inside, as planes facing in: the camera stays within them
  const nL = Math.hypot(kL, 1), nR = Math.hypot(kR, 1);
  const PL = [[0, 1, 0, 0], [1, 0, 0, half], [-1, 0, 0, fx - .05], [0, 0, 1, half], [0, 0, -1, half], [kL / nL, -1 / nL, 0, (ridge - kL * xr) / nL], [-kR / nR, -1 / nR, 0, (ridge + kR * xr) / nR]]
    .map(([x, y, z, c]) => new THREE.Plane(new THREE.Vector3(x, y, z), c));
  const bounds = () => PL.map(p => p.clone().applyMatrix4(g.matrixWorld));
  const P = new THREE.Vector3(), Q = new THREE.Vector3(), ray = new THREE.Ray();
  const tick = (camera, target) => {
    const ms = performance.now() / 1000; // the fire flickers
    for (const { f, y, h, p } of flames) { const w = Math.sin(ms * 7.3 + p) * .5 + Math.sin(ms * 11.1 + p * 2) * .3; f.scale.y = h * (1 + .12 * w); f.position.y = y + .012 * w; }
    fire.intensity = fireBase * (1 + .12 * Math.sin(ms * 9.7) + .08 * Math.sin(ms * 23.3));
    if (!target) return; const far = camera.position.distanceTo(target);
    ray.set(camera.position, target.clone().sub(camera.position).normalize());
    for (const d of decor) { d.obj.localToWorld(Q.copy(d.c)); const along = Q.clone().sub(camera.position).dot(ray.direction);
      const near = Math.hypot(Q.x - camera.position.x, Q.z - camera.position.z) < (d.r + .7) * g.scale.x; // or the camera is right by it
      let vis = !near && !(along > 0 && along < far && ray.distanceSqToPoint(Q) < ((d.r + .25) * g.scale.x) ** 2); if (d.off) vis = false; if (d.obj.visible !== vis) d.obj.visible = vis; } };
  // a move against a wall uses the plain stretch of the front wall between the door and the bookcases (x = xw),
  // turned to stand at x0: facing -X for a wall in front, +X behind
  const xw = -.67;
  const useWall = (x0, side, s, cz) => { const front = side === 'front'; g.rotation.y = front ? Math.PI / 2 : -Math.PI / 2; g.position.set(front ? x0 - half * s : x0 + half * s, 0, front ? cz + xw * s : cz - xw * s); };
  // the doorway move: the casing's face at x0 (the forearm rests on it), its inner edge at z0, the opening reaching on towards -k; the door swings out
  const casing = half - .065;
  // The forearm always goes on the right-hand jamb (the open side of the room, where the camera has space): for a move whose opening
  // reaches towards -z, the room is mirrored (nothing in it reads differently mirrored)
  const useDoor = (x0, z0, k, s) => { const sx = k > 0 ? -1 : 1; g.rotation.y = Math.PI / 2; g.scale.set(sx * s, s, s);
    g.position.set(x0 - casing * s, 0, z0 + sx * (dx + dw / 2) * s); hinge.rotation.y = -2.95; }; // the door folds right back against the outside wall
  const shut = () => { hinge.rotation.y = 0; };
  const hideDecor = on => decor.forEach(d => { d.off = on && !d.hang; }); // what stands on the floor (e.g. nothing seen through a doorway)
  return { group: g, update, tick, bounds, useWall, useDoor, shut, hideDecor, size: 2 * half, inside: true, back: -half, left: -half, H: eaveR };
}

/* ------------------------------------------------------------------ *
 * The room: a corner of a calm living room. Walls are drawn from the
 * inside only, so a wall between the camera and the character vanishes.
 * Sizes are in metres for a 1.75 m person.
 * ------------------------------------------------------------------ */
export function buildRoom() {
  const room = new THREE.Group(), W = 6.4, D = 6.4, H = 2.9, cz = -.9;
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xeee8de, roughness: .95, side: THREE.BackSide });
  const floorMat = new THREE.MeshStandardMaterial({ map: woodTex(), roughness: .72, side: THREE.BackSide });
  const none = new THREE.MeshBasicMaterial({ visible: false });
  const box = new THREE.Mesh(new THREE.BoxGeometry(W, H, D), [wallMat, wallMat, none, floorMat, wallMat, wallMat]);
  box.position.set(0, H / 2, cz); box.receiveShadow = true; room.add(box);
  const back = cz - D / 2, left = -W / 2;

  // skirting boards
  const skirt = new THREE.MeshStandardMaterial({ color: 0xf7f3ec, roughness: .8 });
  const sb = new THREE.Mesh(new THREE.BoxGeometry(W, .09, .015), skirt); sb.position.set(0, .045, back + .008); room.add(sb);
  const sl = new THREE.Mesh(new THREE.BoxGeometry(.015, .09, D), skirt); sl.position.set(left + .008, .045, cz); room.add(sl);

  // window on the back wall
  const sky = skyTex();
  const win = new THREE.Group(), ww = 1.5, wh = 1.45, wy = 1.65, wx = -1.1;
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(ww, wh), new THREE.MeshBasicMaterial({ map: sky, toneMapped: false }));
  win.add(glass);
  const frameM = new THREE.MeshStandardMaterial({ color: 0xfbfaf7, roughness: .6 });
  const bar = (w, h, x, y) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, .05), frameM); m.position.set(x, y, .02); win.add(m); };
  bar(ww + .1, .06, 0, wh / 2); bar(ww + .1, .08, 0, -wh / 2); bar(.06, wh, -ww / 2, 0); bar(.06, wh, ww / 2, 0); bar(.04, wh, 0, 0); bar(ww, .04, 0, .1);
  const sill = new THREE.Mesh(new THREE.BoxGeometry(ww + .3, .04, .2), frameM); sill.position.set(0, -wh / 2 - .05, .08); win.add(sill);
  win.position.set(wx, wy, back + .01); room.add(win);

  // floor lamp in the corner
  const lampG = new THREE.Group(), metal = new THREE.MeshStandardMaterial({ color: 0x2f2f33, roughness: .5, metalness: .6 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(.16, .18, .03, 28), metal); base.position.y = .015;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(.012, .012, 1.1, 10), metal); pole.position.y = .57;
  const shadeM = new THREE.MeshStandardMaterial({ color: 0xf3e9d8, roughness: .9, emissive: 0xffc98a, emissiveIntensity: 0, side: THREE.DoubleSide });
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(.17, .24, .3, 28, 1, true), shadeM); shade.position.y = 1.22;
  const bulb = new THREE.PointLight(0xffc489, 0, 6, 1.6); bulb.position.y = 1.15;
  lampG.add(base, pole, shade, bulb); lampG.position.set(left + .45, 0, back + .45); lampG.traverse(o => { if (o.isMesh) o.castShadow = true; }); room.add(lampG);

  // a plant
  const plant = new THREE.Group();
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(.17, .13, .32, 24), new THREE.MeshStandardMaterial({ color: 0xd8cbb8, roughness: .9 })); pot.position.y = .16;
  plant.add(pot);
  const leafM = new THREE.MeshStandardMaterial({ color: 0x4f7a52, roughness: .8, side: THREE.DoubleSide });
  for (let i = 0; i < 11; i++) {
    const a = i / 11 * Math.PI * 2 + (i % 2) * .3, tilt = .35 + (i % 3) * .2, len = .45 + (i % 4) * .08;
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6), leafM); leaf.scale.set(.07, len / 2, .018);
    const pivot = new THREE.Group(); pivot.position.y = .3; pivot.rotation.set(0, a, tilt); leaf.position.y = len / 2; pivot.add(leaf); plant.add(pivot);
  }
  plant.position.set(1.65, 0, back + .45); plant.traverse(o => { if (o.isMesh) o.castShadow = true; }); room.add(plant);

  // a framed print on the left wall
  const art = new THREE.Group();
  const frame = new THREE.Mesh(new THREE.BoxGeometry(.03, .72, .56), new THREE.MeshStandardMaterial({ color: 0x3b3a38, roughness: .6 }));
  const print = new THREE.Mesh(new THREE.PlaneGeometry(.48, .64), new THREE.MeshStandardMaterial({ roughness: .9, map: canvasTex(96, 128, (g, w, h) => {
    g.fillStyle = '#f4efe6'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#d9a07a'; g.beginPath(); g.arc(w * .55, h * .42, w * .26, 0, 7); g.fill();
    g.fillStyle = '#7d9b8a'; g.fillRect(w * .12, h * .62, w * .76, h * .22);
  }) }));
  print.rotation.y = Math.PI / 2; print.position.x = .017; art.add(frame, print);
  art.position.set(left + .02, 1.55, cz - .4); room.add(art);

  const update = L => {
    paintSky(sky, L.sky[0], L.sky[1]);
    shadeM.emissiveIntensity = L.lamp * .9; bulb.intensity = L.lamp * 3.2;
  };
  return { group: room, update, back, left, H };
}

/* ------------------------------------------------------------------ *
 * Painted-on outfits: the body is coloured by region in the shader, so
 * clothes never poke through, whatever the pose. Regions come from each
 * vertex's position in the standing rest pose.
 * ------------------------------------------------------------------ */
export const OUTFITS = {
  // neck: [front height, then for a square neck where its sides curve up to the shoulders (from the centre); for a crew neck
  // (-1) the neck's radius: the round hole the neck comes out of]
  // barefoot (shoe: null), as on a mat at home: a shoe painted on the foot shows every toe, like a toe sock
  man:   { top: '#35596f', bottom: '#2b2c31', shoe: null, sole: '#9a9a9a', sleeve: .32, topHem: .93, botHem: .6, waist: 1.0, crop: false, neck: [1.45, -1, .075] },
  // high-waisted, ankle-length leggings: the waistband covers the model's own underwear, the hem sits clear of the ankle bone
  woman: { top: '#c86a55', bottom: '#2c3047', shoe: null, sole: '#9a9a9a', sleeve: 0, topHem: 1.16, botHem: .17, waist: 1.07, crop: true, neck: [1.39, .07, .12] },
};
export function dress(body, outfit) {
  if (!body || !body.isSkinnedMesh || body.userData.dressed) return;
  const g = body.geometry, n = g.attributes.position.count, rest = new Float32Array(n * 3), v = new THREE.Vector3();
  body.updateMatrixWorld(true);
  for (let i = 0; i < n; i++) { body.getVertexPosition(i, v); v.applyMatrix4(body.matrixWorld); rest[i * 3] = v.x; rest[i * 3 + 1] = v.y; rest[i * 3 + 2] = v.z; }
  // rest pose in metres for a 1.75 m person, feet on y = 0, facing +z
  let minY = Infinity, maxY = -Infinity; for (let i = 1; i < rest.length; i += 3) { minY = Math.min(minY, rest[i]); maxY = Math.max(maxY, rest[i]); }
  const k = 1.75 / (maxY - minY); for (let i = 0; i < n; i++) { rest[i * 3] *= k; rest[i * 3 + 1] = (rest[i * 3 + 1] - minY) * k; rest[i * 3 + 2] *= k; }
  g.setAttribute('aRest', new THREE.BufferAttribute(rest, 3));
  const o = outfit, m = body.material, U = {
    uTop: { value: C(o.top) }, uBot: { value: C(o.bottom) }, uShoe: { value: C(o.shoe || o.sole) }, uSole: { value: C(o.sole) },
    uCut: { value: new THREE.Vector4(o.sleeve, o.topHem, o.botHem, o.crop ? 1 : 0) },
    uMore: { value: new THREE.Vector4(o.waist || 1, o.shoe ? 1 : 0, 0, 0) },
    uNeck: { value: new THREE.Vector3(...(o.neck || [1.39, .07, .12])) },
  };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aRest;\nvarying vec3 vRest;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = aRest;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vRest; uniform vec3 uTop, uBot, uShoe, uSole; uniform vec4 uCut, uMore; uniform vec3 uNeck;
// a soft edge one pixel wide, so hems and necklines are smooth lines rather than stair steps
float edge(float e, float x) { float w = max(fwidth(x), 1e-4); return smoothstep(e - w, e + w, x); }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
{
  float y = vRest.y, ax = abs(vRest.x), front = step(0.0, vRest.z);
  // cloth takes only a little of the skin texture's shading, so the model's own underwear lines and skin detail do not show through
  float lum = dot(diffuseColor.rgb, vec3(.3,.59,.11));
  float shade = clamp(.97 + (lum - .5) * .12, .9, 1.03);
  // shoes (if any): below the ankle
  float shoe = uMore.y * (1.0 - edge(.115, y));
  // bottoms: from the hem up to the waist (arms are out to the side in the rest pose)
  float bot = edge(uCut.z, y) * (1.0 - edge(uMore.x, y)) * (1.0 - edge(.3, ax));
  // top: from the hem to the neckline; sleeves end at uCut.x from the centre (0 = no sleeves)
  // neckline: a square neck sits at its front height (the back 4 cm higher) and curves up to the shoulders; a crew neck is a round
  // hole the neck comes out of, the shirt up to the shoulders round it, dipping 2 cm at the front
  float neck = mix(uNeck.x + .04 * (1.0 - front), 1.62, smoothstep(uNeck.y, uNeck.z, ax));
  float crew = 0.0;
  // (the neck is an oval a little behind the centre line, shallower front to back; the shirt never reaches above the shoulders)
  float nr = length(vec2(vRest.x, (vRest.z + .01) * 1.15));
  if (uNeck.y < 0.0) { neck = 1.53; crew = edge(uNeck.x - .02 * smoothstep(.0, .05, vRest.z), y) * (1.0 - edge(uNeck.z, nr)); }
  float strap = uCut.w > .5 ? 1.0 - edge(.17, ax) * edge(1.4, y) : 1.0; // crop top: no shoulder cap
  float arm = uCut.x > 0.0 ? 1.0 - edge(uCut.x, ax) : 1.0 - edge(.2, ax);
  float top = edge(uCut.y, y) * (1.0 - edge(neck, y)) * arm * strap * (1.0 - crew);
  // hems and the waistband a shade darker, as a folded or stitched edge is
  float botHem = 1.0 - edge(uCut.z + .012, y), band = edge(uMore.x - .035, y);
  float topHem = 1.0 - edge(uCut.y + .012, y), cuff = uCut.x > 0.0 ? edge(uCut.x - .012, ax) : 0.0, collar = uNeck.y < 0.0 ? edge(uNeck.z - .012, nr) * edge(uNeck.x - .035, y) : edge(neck - .01, y);
  vec3 c = diffuseColor.rgb;
  c = mix(c, uBot * shade * (1.0 - .1 * max(botHem, band)), bot);
  c = mix(c, uTop * shade * (1.0 - .1 * max(max(topHem, cuff), collar)), top);
  c = mix(c, mix(uShoe, uSole, 1.0 - step(.028, y)) * shade, shoe);
  diffuseColor.rgb = c;
}`);
  };
  m.customProgramCacheKey = () => 'dressed';
  m.needsUpdate = true; body.userData.dressed = true;
}

/* ------------------------------------------------------------------ *
 * Kit used by some moves, made in code. Sizes are for a 1.75 m person
 * and scale with the character (s).
 * ------------------------------------------------------------------ */
const shadowed = g => { g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.userData.prop = true; } }); return g; };
// a plain wooden dining chair; the seat top sits at seatY, seat centre at the origin, backrest on the -X side
export function buildChair(s, seatY = .45 * s) {
  const g = new THREE.Group(), wood = clay() ? clayMat(PAL.chair, .55) : new THREE.MeshStandardMaterial({ color: 0x8b5e3c, roughness: .65 });
  const box = clay() ? (w, h, d, x, y, z) => { const m = rbox(w * s, h, d * s, .012 * s, wood); m.position.set(x * s, y, z * s); g.add(m); return m; }
    : (w, h, d, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w * s, h, d * s), wood); m.position.set(x * s, y, z * s); g.add(m); return m; };
  const t = .035 * s, legH = seatY - t, half = .2;
  box(.44, t, .44, 0, seatY - t / 2, 0);
  for (const x of [-half, half]) for (const z of [-half, half]) box(.035, legH, .035, x, legH / 2, z);
  for (const z of [-half, half]) box(.035, .42 * s, .035, -half, seatY + .21 * s, z);
  box(.025, .14 * s, .44, -half, seatY + .34 * s, 0);
  box(.025, .04 * s, .4, -half, seatY + .16 * s, 0);
  return shadowed(g);
}
// a section of painted wall, 1.4 m wide and 2.1 m high, 8 cm thick: its face is the plane x = 0, the wall itself lies toward +X
export function buildWall(s) {
  const m = clay() ? rbox(.08 * s, 2.1 * s, 1.4 * s, .03 * s, clayMat(PAL.wall, .8)) : new THREE.Mesh(new THREE.BoxGeometry(.08 * s, 2.1 * s, 1.4 * s), new THREE.MeshStandardMaterial({ color: 0xf3efe8, roughness: .9 }));
  m.position.set(.04 * s, 1.05 * s, 0); const g = new THREE.Group(); g.add(m); return shadowed(g);
}
// a door frame: an opening (open wide, 2.05 m high) between two short pieces of wall, with a wooden casing; the face is x = 0
export function buildDoor(s, open = .84) {
  const c = clay(), g = new THREE.Group(), wall = c ? clayMat(PAL.wall, .8) : new THREE.MeshStandardMaterial({ color: 0xf3efe8, roughness: .9 }), wood = c ? clayMat(PAL.lilac, .55) : new THREE.MeshStandardMaterial({ color: 0xd9c7a6, roughness: .7 });
  const box = (mat, w, h, d, x, y, z) => { const m = c ? rbox(w * s, h * s, d * s, .02 * s, mat) : new THREE.Mesh(new THREE.BoxGeometry(w * s, h * s, d * s), mat); m.position.set(x * s, y * s, z * s); g.add(m); };
  const o = open / 2, side = .45, H = 2.05, top = 2.3;
  // the wall pieces sit 5 mm back from the casing's faces, so no two faces touch
  for (const k of [-1, 1]) { box(wall, .12, top, side - .005, .07, top / 2, k * (o + .005 + (side - .005) / 2)); box(wood, .14, H, .07, .07, H / 2, k * (o + .035)); }
  box(wall, .12, top - H - .005, open + .01, .07, (top + H + .005) / 2, 0); box(wood, .14, .07, open + .14, .07, H + .035, 0);
  return shadowed(g);
}
// a foam yoga block, 23 × 15 × 10 cm; its width (X) is stretched to fit the gap it is squeezed into
export function buildBlock(s) {
  const w = .10 * s, m = clay() ? rbox(w, .23 * s, .15 * s, .018 * s, clayMat(PAL.lilac, .75)) : new THREE.Mesh(new THREE.BoxGeometry(w, .23 * s, .15 * s), new THREE.MeshStandardMaterial({ color: 0x8e7cc3, roughness: .95 }));
  const g = new THREE.Group(); g.add(m); g.userData.w = w; return shadowed(g);
}
// a flat mini band, 5 cm wide: an open loop round the Y axis, scaled to the thighs it goes round
export function buildBand(s, color = 0x2e9b5f) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, .05 * s, 40, 1, true), new THREE.MeshStandardMaterial({ color: clay() ? new THREE.Color(PAL.mint) : color, roughness: .6, side: THREE.DoubleSide }));
  const g = new THREE.Group(); g.add(m); return shadowed(g);
}

// a kettlebell (about 10 kg): the grip of the handle sits at the origin along X, the bell hangs toward -Y
export function buildKettlebell(s) {
  const mat = clay() ? clayMat(PAL.coral, .5) : new THREE.MeshStandardMaterial({ color: 0x2a2d33, roughness: .55, metalness: .25 }), g = new THREE.Group();
  // a 20 kg bell: the handle is wide enough for two hands side by side (about 15 cm across the top), its window about 6 cm tall;
  // the origin is the middle of the handle's top, where the hands close
  const r = .085 * s, hb = .14 * s;
  const path = new THREE.CatmullRomCurve3([[-.07, -.096], [-.076, -.05], [-.064, -.014], [-.036, 0], [.036, 0], [.064, -.014], [.076, -.05], [.07, -.096]].map(([x, y]) => new THREE.Vector3(x * s, y * s, 0)));
  g.add(new THREE.Mesh(new THREE.TubeGeometry(path, 40, .011 * s, 10, false), mat));
  const bell = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 18), mat); bell.scale.y = .92; bell.position.y = -hb; g.add(bell);
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(r * .55, r * .55, .012 * s, 20), mat); foot.position.y = -hb - r * .92 + .004 * s; g.add(foot);
  return shadowed(g);
}
// one dumbbell for a two-hand hold: the handle runs along Y
// a barbell: a 1.5 m bar with a 40 cm plate near each end and collars; the bar runs along local Y
export function buildBarbell(s) {
  const c = clay(), steel = c ? clayMat(PAL.steel, .45) : new THREE.MeshStandardMaterial({ color: 0xb9bfc9, roughness: .35, metalness: .6 }),
    plateM = c ? clayMat(PAL.lilac, .55) : new THREE.MeshStandardMaterial({ color: 0x23272e, roughness: .55, metalness: .2 }), g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(.014 * s, .014 * s, 1.5 * s, 14), steel));
  for (const e of [-1, 1]) {
    const sl = new THREE.Mesh(new THREE.CylinderGeometry(.025 * s, .025 * s, .3 * s, 16), steel); sl.position.y = e * .6 * s; g.add(sl);
    const pl = new THREE.Mesh(new THREE.CylinderGeometry(.2 * s, .2 * s, .05 * s, 44), plateM); pl.position.y = e * .5 * s; g.add(pl);
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(.07 * s, .07 * s, .056 * s, 28), c ? clayMat('#8f7fd6', .55) : steel); ring.position.y = e * .5 * s; g.add(ring);
    const col = new THREE.Mesh(new THREE.CylinderGeometry(.036 * s, .036 * s, .03 * s, 18), steel); col.position.y = e * .54 * s; g.add(col);
  }
  g.userData.plateR = .2;
  return shadowed(g);
}
export function buildDumbbell(s) {
  const c = clay(), mat = c ? clayMat(PAL.blue, .5) : new THREE.MeshStandardMaterial({ color: 0x2b2f36, roughness: .5, metalness: .3 }), g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(.016 * s, .016 * s, .2 * s, 12), c ? clayMat(PAL.steel, .45) : mat));
  for (const e of [-1, 1]) { const pl = new THREE.Mesh(new THREE.CylinderGeometry(.05 * s, .05 * s, .045 * s, 18), mat); pl.position.y = e * .115 * s; g.add(pl); }
  return shadowed(g);
}
