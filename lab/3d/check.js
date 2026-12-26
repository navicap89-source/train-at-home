// Automatic checks for exercise clips (a development tool; the app does not load it).
// For each move it samples the motion on a real character and reports:
//  contact  body parts that should stay on the mat but lift off or sink in, or slide along it
//  overlap  body parts passing into each other (simple capsules round the bones)
//  joints   knees and elbows bent past their range or the wrong way, hips and neck beyond normal limits
//  props    parts off the chair seat (the heels, or what the chair's on names), off a wall or door frame, or through one
//  bar      a barbell's plates going into the floor (or not reaching it where the move starts there), the bar going into the legs
//  loop     the last key differs from the first, so the loop jumps
import { THREE, EXERCISES, fitPose, poseAt } from './lab.js';
const V3 = THREE.Vector3, deg = r => r * 180 / Math.PI;
const SEGS = [['torso', 'P', 'C', .115], ['head', 'H', 'H', .095], ['upArmL', 'sL', 'eL', .045], ['foreArmL', 'eL', 'wL', .035], ['handL', 'wL', 'fL', .03],
  ['upArmR', 'sR', 'eR', .045], ['foreArmR', 'eR', 'wR', .035], ['handR', 'wR', 'fR', .03], ['thighL', 'hL', 'kL', .07], ['shinL', 'kL', 'aL', .048], ['footL', 'aL', 'tL', .035],
  ['thighR', 'hR', 'kR', .07], ['shinR', 'kR', 'aR', .048], ['footR', 'aR', 'tR', .035]];
const ATTACHED = new Set(['torso-head', 'torso-upArmL', 'torso-upArmR', 'torso-thighL', 'torso-thighR', 'head-upArmL', 'head-upArmR', 'thighL-thighR']);
function segDist(p1, q1, p2, q2) { // closest distance between two segments
  const d1 = q1.clone().sub(p1), d2 = q2.clone().sub(p2), r = p1.clone().sub(p2), a = d1.dot(d1), e = d2.dot(d2), f = d2.dot(r);
  let s, t; if (a < 1e-9 && e < 1e-9) return r.length();
  if (a < 1e-9) { s = 0; t = Math.min(1, Math.max(0, f / e)); } else { const c = d1.dot(r);
    if (e < 1e-9) { t = 0; s = Math.min(1, Math.max(0, -c / a)); } else { const b = d1.dot(d2), den = a * e - b * b;
      s = den > 1e-9 ? Math.min(1, Math.max(0, (b * f - c * e) / den)) : 0; t = (b * s + f) / e;
      if (t < 0) { t = 0; s = Math.min(1, Math.max(0, -c / a)); } else if (t > 1) { t = 1; s = Math.min(1, Math.max(0, (b - c) / a)); } } }
  return p1.clone().add(d1.multiplyScalar(s)).distanceTo(p2.clone().add(d2.multiplyScalar(t)));
}
const ang = (a, b) => deg(a.angleTo(b));
const JOINT = { head: 'H', footL: 'aL', footR: 'aR', handL: 'wL', handR: 'wR', foreArmL: 'eL', foreArmR: 'eR', shinL: 'kL', shinR: 'kR' }; // the joint that shows a contact sliding
export function checkClip(stage, id) {
  const ex = EXERCISES[id], rig = stage.rig, out = { id, issues: [], stats: {} }; if (!ex || !rig || !rig.ok) { out.issues.push('no clip or character'); return out; }
  stage.setExercise(id); const run = stage.run;
  const s = rig.height / 1.75, matTop = ex.mat ? .006 : 0, add = (k, msg) => { if (!out.issues.some(x => x.startsWith(k))) out.issues.push(k + ': ' + msg); };
  const K = ex.keys, k0 = K[0][1], k1 = K[K.length - 1][1];
  const moved = ex.fade && k1.P ? k1.P.clone().sub(k0.P).setY(0) : new V3(); // a clip that travels ends where it went, the same pose further on
  for (const k in k0) if (!k1[k] || k0[k].distanceTo(k1[k].clone().sub(k[0] === 'p' ? new V3() : moved)) > 1e-4) { add('loop', `"${k}" differs between the first and last key`); break; }
  for (const [, p] of K) for (const k in k0) if (!p[k]) add('keys', `a key is missing "${k}"`);
  const contact = ex.contact || [], touch = new Set((ex.touch || []).flatMap(t => [t, t.split('-').reverse().join('-')]));
  const gaps = {}, slide = {}, over = {}, joints = {}, N = stage.samples.length - 1, chair = stage.propList && stage.propList.find(p => p.type === 'chair');
  let seatGap = 0; const seatOn = chair && (chair.on || ['footL', 'footR']), inWin = (P, t) => !P.when || (t >= P.when[0] - 1e-6 && t <= P.when[1] + 1e-6);
  const walls = (stage.propList || []).filter(p => p.type === 'wall' || p.type === 'door'), wallGap = {}, wallIn = {};
  const bar = (stage.propList || []).find(p => p.type === 'bar'), barIn = {}, W = o => o.getWorldPosition(new V3()); let barLow = 1e9;
  for (let i = 0; i <= N; i++) {
    const t = stage.dur * i / N, p = stage.frame(t, t * 1.37 + 1.1); // with the life layer on, at an uneven point of the breath and sway
    const R = rig.floorByRegion();
    for (const r of contact) { const v = R[r]; if (!v) continue; const g = v.y - matTop; gaps[r] = gaps[r] || [1e9, -1e9]; gaps[r][0] = Math.min(gaps[r][0], g); gaps[r][1] = Math.max(gaps[r][1], g);
      const j = JOINT[r]; if (j && p[j]) { slide[r] = slide[r] || []; slide[r].push(p[j].clone()); } }
    for (const r in R) if (R[r].y < matTop - .012 * s) add('sinks', `${r} goes ${Math.round((matTop - R[r].y) * 100)} cm into the mat at ${t.toFixed(1)} s`);
    if (chair && inWin(chair, t)) { const sy = chair.obj.userData.seatY, f = seatOn.map(r => R[r]).filter(Boolean); for (const v of f) seatGap = Math.max(seatGap, Math.abs(v.y - sy)); }
    // a front wall (or door) faces -X, a back wall +X: the parts named in on stay on it, and nothing goes through it
    // (in a doorway the body stands in the opening: only the arm on the casing is checked)
    for (const W of walls) {
      const sg = W.side === 'back' ? -1 : 1, X = rig.extremeByRegion('x', sg), x0 = W.obj.userData.x;
      const on = W.on || (W.type === 'door' ? ['foreArm' + W.arm] : []);
      if (inWin(W, t)) for (const r of on) if (X[r]) wallGap[r] = Math.max(wallGap[r] || 0, Math.abs(X[r].x - x0));
      for (const r in X) { const d = sg * (X[r].x - x0); if (W.type === 'door' && !on.includes(r)) continue; if (d > .015 * s) wallIn[r] = Math.max(wallIn[r] || 0, d); }
    }
    if (bar) { // the plates' lowest point, and how far the bar sinks into the shins or thighs
      stage.updateProps(); const o = bar.obj; o.updateMatrixWorld(true); { const m = new THREE.Box3().setFromObject(o, true).min.y; /* exact: a spun plate's quick box reaches 41% past its rim */ if (m < barLow) { barLow = m; out.barLowAt = +t.toFixed(2); } }
      const ax = new V3(0, 1, 0).applyQuaternion(o.getWorldQuaternion(new THREE.Quaternion())), c = W(o), e1 = c.clone().addScaledVector(ax, -.46 * s), e2 = c.clone().addScaledVector(ax, .46 * s), F = rig.info.found;
      for (const [nm, a, b, r] of [['shinL', F.lowLegL, F.footL, .048], ['shinR', F.lowLegR, F.footR, .048], ['thighL', F.upLegL, F.lowLegL, .07], ['thighR', F.upLegR, F.lowLegR, .07]]) {
        if (!a || !b) continue; const d = (r + .014) * s - segDist(e1, e2, W(a), W(b)); if (d > .02 * s) barIn[nm] = Math.max(barIn[nm] || 0, d); } }
    // overlap between body parts (pose space, scaled to this body)
    const sc = (rig.dims.thigh + rig.dims.shin) / .92;
    for (let a = 0; a < SEGS.length; a++) for (let b = a + 1; b < SEGS.length; b++) {
      const A = SEGS[a], B = SEGS[b], key = A[0] + '-' + B[0];
      if (ATTACHED.has(key) || touch.has(key) || A[1] === B[1] || A[1] === B[2] || A[2] === B[1] || A[2] === B[2]) continue;
      if (!p[A[1]] || !p[B[1]]) continue;
      const depth = (A[3] + B[3]) * sc - segDist(p[A[1]], p[A[2]], p[B[1]], p[B[2]]);
      if (depth > .02 * sc) over[key] = Math.max(over[key] || 0, depth);
    }
    // joints
    const left = p.hL.clone().sub(p.hR).normalize(), up = p.C.clone().sub(p.P).normalize(), fwd = new V3().crossVectors(left, up).normalize(), down = up.clone().negate();
    const J = (k, v) => { joints[k] = joints[k] || [1e9, -1e9]; joints[k][0] = Math.min(joints[k][0], v); joints[k][1] = Math.max(joints[k][1], v); };
    for (const sd of ['L', 'R']) {
      const h = p['h' + sd], k = p['k' + sd], a = p['a' + sd], to = p['t' + sd];
      const kin = ang(h.clone().sub(k), a.clone().sub(k)); J('knee' + sd, kin);
      if (kin < 165) { // which way does the knee bend? with the leg roughly in line with the body, the shin folds back behind the thigh
        const n = new V3().crossVectors(k.clone().sub(h), a.clone().sub(k)).normalize(), d = n.dot(left);
        if (d < -.5) add('knee' + sd, `bends backwards at ${t.toFixed(1)} s`);
      }
      const thigh = k.clone().sub(h).normalize(), ts = thigh.clone().sub(left.clone().multiplyScalar(thigh.dot(left)));
      if (ts.length() > .35) J('hip' + sd, deg(Math.atan2(ts.dot(fwd), ts.dot(down))));
      J('hipOut' + sd, deg(Math.asin(Math.min(1, Math.abs(thigh.dot(left))))));
      J('elbow' + sd, ang(p['s' + sd].clone().sub(p['e' + sd]), p['w' + sd].clone().sub(p['e' + sd])));
    }
    J('neck', ang(p.H.clone().sub(p.C), p.C.clone().sub(p.P)));
  }
  for (const r of contact) { const g = gaps[r]; if (!g) { add('contact', `no "${r}" on this body`); continue; }
    if (g[1] > .02 * s) add('contact ' + r, `lifts ${Math.round(g[1] * 100)} cm off the mat`);
    const pts = slide[r] || [g.map(() => new V3())[0]], xs = pts.map(v => v.x), zs = pts.map(v => v.z), sl = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs));
    if (sl > .05 * s && r !== 'torso' && !(ex.slideOk || []).includes(r)) add('slide ' + r, `moves ${Math.round(sl * 100)} cm along the mat`); }
  for (const k in over) add('overlap ' + k, `${Math.round(over[k] * 100)} cm`);
  const lim = (k, lo, hi, what) => { const j = joints[k]; if (j && (j[0] < lo || j[1] > hi)) add(k, `${what} ${Math.round(j[0])}–${Math.round(j[1])}° (allowed ${lo}–${hi})`); };
  const L = ex.limits || {}; // a clip can widen a limit where the move really goes there (sitting back on the heels)
  for (const sd of ['L', 'R']) { lim('knee' + sd, ...(L.knee || [25, 181]), 'inner angle'); lim('elbow' + sd, ...(L.elbow || [25, 181]), 'inner angle'); lim('hip' + sd, ...(L.hip || [-30, 150]), 'bend'); lim('hipOut' + sd, ...(L.hipOut || [0, 85]), 'out to the side'); }
  lim('neck', 0, 70, 'bend');
  if (chair && seatGap > .025 * s) add('chair', `${chair.on ? chair.on.join('/') : 'heels'} sit ${Math.round(seatGap * 100)} cm off the seat`);
  for (const r in wallGap) if (wallGap[r] > .025 * s) add('wall ' + r, `comes ${Math.round(wallGap[r] * 100)} cm off the wall`);
  for (const r in wallIn) add('through ' + r, `goes ${Math.round(wallIn[r] * 100)} cm into the wall`);
  if (bar) { if (barLow < -.01 * s) add('bar floor', `plates go ${Math.round(-barLow * 100)} cm into the floor at ${out.barLowAt} s`);
    if (bar.floor && barLow > .02 * s) add('bar floor', `plates never reach the floor (${Math.round(barLow * 100)} cm short)`);
    for (const k in barIn) add('bar ' + k, `goes ${Math.round(barIn[k] * 100)} cm into the ${k}`); }
  out.stats = { joints: Object.fromEntries(Object.entries(joints).map(([k, v]) => [k, v.map(Math.round)])), gaps: Object.fromEntries(Object.entries(gaps).map(([k, v]) => [k, v.map(x => +(x * 100).toFixed(1))])) };
  return out;
}
