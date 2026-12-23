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
    lamp: num(a.lamp, b.lamp), exp: num(a.exp, b.exp),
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
  left.add(at(rbox(th, H, T - th, .05, wallM), -half - th / 2, H / 2, th / 2));
  // skirting
  const trim = clayMat(PAL.trim, .6);
  back.add(at(rbox(T - .02, .08, .03, .012, trim), 0, .04, -half + .012));
  left.add(at(rbox(.03, .08, T - th - .02, .012, trim), -half + .012, .04, th / 2));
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
  man:   { top: '#35596f', bottom: '#2b2c31', shoe: '#f1f0ec', sole: '#9a9a9a', sleeve: .32, topHem: .93, botHem: .6, crop: false },
  woman: { top: '#c86a55', bottom: '#2c3047', shoe: '#f1f0ec', sole: '#9a9a9a', sleeve: 0, topHem: 1.16, botHem: .12, crop: true },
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
    uTop: { value: C(o.top) }, uBot: { value: C(o.bottom) }, uShoe: { value: C(o.shoe) }, uSole: { value: C(o.sole) },
    uCut: { value: new THREE.Vector4(o.sleeve, o.topHem, o.botHem, o.crop ? 1 : 0) },
  };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aRest;\nvarying vec3 vRest;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = aRest;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vRest; uniform vec3 uTop, uBot, uShoe, uSole; uniform vec4 uCut;`)
      .replace('#include <map_fragment>', `#include <map_fragment>
{
  float y = vRest.y, ax = abs(vRest.x), front = step(0.0, vRest.z);
  float lum = dot(diffuseColor.rgb, vec3(.3,.59,.11));
  float shade = clamp(.72 + lum * .55, .75, 1.12);
  // shoes: below the ankle
  float shoe = 1.0 - smoothstep(.105, .115, y);
  // bottoms: from the hem up to the waist (arms are out to the side in the rest pose)
  float bot = step(uCut.z, y) * (1.0 - step(1.0, y)) * (1.0 - step(.3, ax));
  // top: from the hem to the neckline; sleeves end at uCut.x from the centre (0 = no sleeves)
  float neck = mix(1.43 - .04 * front, 1.62, smoothstep(.07, .12, ax));
  float strap = uCut.w > .5 ? mix(1.0, 1.0 - step(.17, ax) * step(1.4, y), 1.0) : 1.0; // crop top: no shoulder cap
  float arm = uCut.x > 0.0 ? 1.0 - step(uCut.x, ax) : 1.0 - step(.2, ax);
  float top = step(uCut.y, y) * (1.0 - step(neck, y)) * arm * strap;
  if (shoe > .5) diffuseColor.rgb = mix(uShoe, uSole, 1.0 - step(.028, y)) * shade;
  else if (top > .5) diffuseColor.rgb = uTop * shade;
  else if (bot > .5) diffuseColor.rgb = uBot * shade;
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
  const r = .085 * s, hr = .05 * s;
  const handle = new THREE.Mesh(new THREE.TorusGeometry(hr, .011 * s, 10, 24, Math.PI), mat); handle.position.y = -hr; g.add(handle);
  const bell = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 18), mat); bell.scale.y = .92; bell.position.y = -hr - r * .92; g.add(bell);
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(r * .55, r * .55, .012 * s, 20), mat); foot.position.y = -hr - r * 1.8; g.add(foot);
  return shadowed(g);
}
// one dumbbell for a two-hand hold: the handle runs along Y
export function buildDumbbell(s) {
  const c = clay(), mat = c ? clayMat(PAL.blue, .5) : new THREE.MeshStandardMaterial({ color: 0x2b2f36, roughness: .5, metalness: .3 }), g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(.016 * s, .016 * s, .2 * s, 12), c ? clayMat(PAL.steel, .45) : mat));
  for (const e of [-1, 1]) { const pl = new THREE.Mesh(new THREE.CylinderGeometry(.05 * s, .05 * s, .045 * s, 18), mat); pl.position.y = e * .115 * s; g.add(pl); }
  return shadowed(g);
}
