// Batch 6: more floor work – crunches and lying dumbbell moves, side-lying moves, seated moves and floor stretches.
// Each clip is keyed by the move's id in data/moves.json (fields as in floor-back.js and kneeling.js).
//
// Lying on the back: head toward -X, face up (as in floor-back.js). Lying on the right side: head toward -X,
// facing +Z, the left side on top (as lab.js's side-lying leg raise). Sitting and standing: facing +X.
// The character's left is -Z throughout.
//   props   block: hold 'hands' (pressed between the palms) or under 'chest' / 'head' (lying flat, or on its side with tall)
import { V, mirror, pose, rollX } from '../kit.js';
import { SUPINE, armsDown, leg, legBent, legTable, legFlat } from './floor-back.js';
import { arm, both, trunk, flat, lifted, legs, chest, mk, PALMS_IN } from './standing.js';

const R = Math.PI / 180, sd = s => (s === 'L' ? -1 : 1), UP = V(0, 1, 0);
const base = { frontDir: V(1, .15, 0), mat: true, view: 'angle' };
// v turned by deg about the axis through o along u
function rot(v, o, u, deg) {
  const p = v.clone().sub(o), k = u.clone().normalize(), c = Math.cos(deg * R), s = Math.sin(deg * R);
  return o.clone().add(p.clone().multiplyScalar(c)).add(k.clone().cross(p).multiplyScalar(s)).add(k.clone().multiplyScalar(k.dot(p) * (1 - c)));
}
// some joints of a pose turned together (palm directions turn too, about the origin)
function turn(p, keys, o, u, deg) {
  const q = pose(p, {});
  for (const k of keys) if (q[k]) q[k] = /^p[LR]$/.test(k) ? rot(q[k], V(0, 0, 0), u, deg) : rot(q[k], o, u, deg);
  return q;
}
const ARM = s => ['e' + s, 'w' + s, 'f' + s, 'p' + s];

/* ---------- on the back ---------- */
const sup = (C, H, M = V(-.25, .10, 0)) => ({ P: V(0, .10, 0), M, C, H, sL: C.clone().add(V(.02, 0, -.18)), sR: C.clone().add(V(.02, 0, .18)) });

// McGill curl-up: hands under the low back, left knee bent; head and shoulders lift a little, as one piece
const mgArms = b => ({ ...arm(b, 'L', V(-.2, .035, -.06), V(0, -.3, -1), V(1, 0, 0)), ...arm(b, 'R', V(-.2, .035, .06), V(0, -.3, 1), V(1, 0, 0)), pL: V(0, -1, 0), pR: V(0, -1, 0) });
const mgB0 = sup(V(-.5, .10, 0), V(-.72, .12, 0), V(-.25, .11, 0)), mgB1 = sup(V(-.48, .15, 0), V(-.69, .19, 0), V(-.25, .11, 0));
const mgFlat = { ...mgB0, ...mgArms(mgB0), ...legBent('L'), ...legFlat('R') }, mgUp = { ...mgB1, ...mgArms(mgB1), ...legBent('L'), ...legFlat('R') };

// block reach crunch: the block pressed between the palms over the chest; reach it up as the shoulder blades lift
const brArms = b => ({ ...both(b, b.sL.clone().add(V(0, .49, .07)), b.sR.clone().add(V(0, .49, -.07)), V(0, 0, -1), V(0, 0, 1), UP), pL: V(0, 0, 1), pR: V(0, 0, -1) });
const brB0 = sup(V(-.5, .10, 0), V(-.72, .12, 0)), brB1 = sup(V(-.46, .21, 0), V(-.65, .29, 0), V(-.25, .12, 0));
const brDown = { ...brB0, ...brArms(brB0), ...legBent('L'), ...legBent('R') }, brUp = { ...brB1, ...brArms(brB1), ...legBent('L'), ...legBent('R') };

// bicycle crunch: fingertips at the temples, elbows wide; the right armpit turns toward the left knee as the right leg reaches long
function bcPose() {
  const b = sup(V(-.46, .20, 0), V(-.65, .28, 0), V(-.25, .12, 0)), ax = b.C.clone().sub(b.P);
  const pick = d => turn(b, ['sL', 'sR'], b.C, ax, d), t = pick(28).sR.y > pick(-28).sR.y ? 28 : -28, q = pick(t);
  q.H = rot(b.H, b.C, ax, t * .6);
  const ear = s => rot(b.H.clone().add(V(-.02, -.01, sd(s) * .1)), b.C, ax, t * .6);
  return { ...q, ...arm(q, 'L', ear('L'), rot(V(.2, .3, -1), V(0, 0, 0), ax, t), V(-1, .2, 0)), ...arm(q, 'R', ear('R'), rot(V(.2, .3, 1), V(0, 0, 0), ax, t), V(-1, .2, 0)),
    pL: V(0, 0, 1), pR: V(0, 0, -1),
    ...leg('L', V(0, .10, -.1), V(-.13, .53, -.1), V(.33, .55, -.1), V(.41, .67, -.1)), ...leg('R', V(0, .10, .1), V(.43, .22, .1), V(.89, .32, .1), V(.97, .45, .1)) };
}
const bcA = bcPose(), bcB = mirror(bcA);

// pullover: one dumbbell in both hands over the chest, arms long; it lowers in an arc behind the head and comes back
const poArms = (b, deg) => { const d = V(Math.cos(deg * R), Math.sin(deg * R), 0), palm = V(Math.sin(deg * R), -Math.cos(deg * R), 0);
  return { ...both(b, b.sL.clone().add(d.clone().multiplyScalar(.49)).setZ(-.05), b.sR.clone().add(d.clone().multiplyScalar(.49)).setZ(.05), V(0, 0, -1), V(0, 0, 1), d), pL: palm, pR: palm.clone() }; };
const poB = sup(V(-.5, .10, 0), V(-.72, .12, 0)), poL = { ...legBent('L'), ...legBent('R') };
const poTop = { ...poB, ...poArms(poB, 95), ...poL }, poLow = { ...poB, ...poArms(poB, 158), ...poL };

// skull crusher: upper arms a little back of vertical and still; the bells lower beside the temples
const scArm = (b, s, bend) => { const sh = b['s' + s], e = sh.clone().add(V(-.045, .256, 0)), d = V(Math.cos((100 + bend) * R), Math.sin((100 + bend) * R), 0);
  const w = e.clone().add(d.clone().multiplyScalar(.255)); return { ['e' + s]: e, ['w' + s]: w, ['f' + s]: w.clone().add(d.clone().multiplyScalar(.1)) }; };
const scTop = { ...poB, ...scArm(poB, 'L', 0), ...scArm(poB, 'R', 0), ...PALMS_IN, ...poL }, scLow = { ...poB, ...scArm(poB, 'L', 115), ...scArm(poB, 'R', 115), ...PALMS_IN, ...poL };

// single-arm floor press: the left hand flat on the mat, the right presses
const sfTop = { ...poB, ...armsDown, eR: V(-.48, .37, .20), wR: V(-.48, .63, .20), fR: V(-.48, .73, .20), pR: V(0, 0, -1), ...poL };
const sfLow = pose(sfTop, { eR: V(-.30, .07, .40), wR: V(-.30, .33, .40), fR: V(-.30, .43, .40) });

// happy baby: knees wide outside the ribs, shins up, hands holding the inside of the shins
const hbLeg = s => leg(s, V(0, .10, sd(s) * .1), V(-.40, .18, sd(s) * .32), V(-.40, .65, sd(s) * .32), V(-.53, .66, sd(s) * .32));
const hbHold = { ...poB, ...hbLeg('L'), ...hbLeg('R'), ...arm(poB, 'L', V(-.42, .61, -.25), V(.3, 0, -1), V(0, 1, 0)), ...arm(poB, 'R', V(-.42, .61, .25), V(.3, 0, 1), V(0, 1, 0)),
  pL: V(0, 0, -1), pR: V(0, 0, 1) };

// belly breathing: left hand on the chest, right hand on the belly; the belly hand rises on the breath in
const dbArms = lift => ({ ...arm(poB, 'L', V(-.37, .235, -.04), V(0, -1, -.5), V(.3, 0, 1)), ...arm(poB, 'R', V(-.14, .215 + lift, .05), V(0, -1, .5), V(.2, 0, -1)), pL: V(0, -1, 0), pR: V(0, -1, 0) });
const dbOut = { ...poB, ...dbArms(0), ...poL }, dbIn = { ...poB, ...dbArms(.025), ...poL, M: V(-.25, .105, 0) };

// thoracic extension over a block under the shoulder blades: hands cradle the head, which lowers back as the upper back extends
const tbBody = (C, H) => { const b = sup(C, H, V(-.25, .16, 0)), ear = s => H.clone().add(V(-.07, -.03, sd(s) * .06));
  return { ...b, ...arm(b, 'L', ear('L'), V(.6, 1, -.5), V(-.2, 0, 1)), ...arm(b, 'R', ear('R'), V(.6, 1, .5), V(-.2, 0, -1)), pL: V(0, 0, 1), pR: V(0, 0, -1), ...poL }; };
const tbUp = tbBody(V(-.47, .22, 0), V(-.66, .31, 0)), tbBack = tbBody(V(-.49, .19, 0), V(-.69, .15, 0));

// 90/90 breathing: calves resting on a chair seat, hips and knees at 90°, block between the knees; the exhale tucks the tailbone a little
const nnLeg = s => leg(s, V(0, .10, sd(s) * .1), V(0, .54, sd(s) * .125), V(.46, .54, sd(s) * .125), V(.52, .68, sd(s) * .125));
const nnIn = { ...poB, ...armsDown, ...nnLeg('L'), ...nnLeg('R'), M: V(-.25, .11, 0) };
const nnOut = pose(nnIn, { P: V(0, .11, 0), M: V(-.25, .10, 0), hL: V(0, .11, -.1), hR: V(0, .11, .1) });

/* ---------- sitting ---------- */
const SEAT = V(0, .07, 0); // the rig's seat is deep: the pelvis joint sits low when sitting
// Russian twist: leaning back 45°, heels down, hands together; the ribs turn side to side about the spine
const rtB = trunk(SEAT.clone(), -45, -8), rtF = { ...flat('L', .44, -.12, 5), ...flat('R', .44, .12, 5) };
const rtMid = mk(rtB, rtF, chest(rtB, -45, .03, .22, .08), PALMS_IN, .15, { L: V(0, 1, -.2), R: V(0, 1, .2) });
const rtTurn = deg => turn(rtMid, ['sL', 'sR', 'H', ...ARM('L'), ...ARM('R')], rtB.P, rtB.C.clone().sub(rtB.P), deg);
const rtL = rtTurn(40), rtR = rtTurn(-40);

// Z-press: sitting tall, legs long in a V; press the dumbbells straight up
const zpB = trunk(V(0, .03, 0), 0), zpLegs = { ...leg('L', zpB.hL, V(.45, .065, -.24), V(.91, .055, -.34), V(.95, .195, -.36)), ...leg('R', zpB.hR, V(.45, .065, .24), V(.91, .055, .34), V(.95, .195, .36)) };
const zpBot = { ...zpB, ...zpLegs, ...both(zpB, zpB.sL.clone().add(V(.08, .12, -.1)), zpB.sR.clone().add(V(.08, .12, .1)), V(.3, -1, -.5), V(.3, -1, .5), UP), ...PALMS_IN };
const zpTop = { ...zpB, ...zpLegs, ...both(zpB, zpB.sL.clone().add(V(.02, .5, .05)), zpB.sR.clone().add(V(.02, .5, -.05)), V(0, 0, -1), V(0, 0, 1), UP), ...PALMS_IN };

// butterfly: soles together, knees falling wide, hands on the feet; a slight hinge forward on the breath out
const bfFeet = { ...lifted('L', V(.34, .045, -.06), V(.47, .03, -.035)), ...lifted('R', V(.34, .045, .06), V(.47, .03, .035)) };
const bfPose = (lean, wx) => { const b = trunk(SEAT.clone(), lean); return mk(b, bfFeet, both(b, V(wx, .12, -.09), V(wx, .12, .09), V(0, -.3, -1), V(0, -.3, 1), V(1, -.4, 0)), { pL: V(0, -1, 0), pR: V(0, -1, 0) }, 0, { L: V(0, .3, -1), R: V(0, .3, 1) }); };
const bfTall = bfPose(20, .40), bfFold = bfPose(27, .42);

// box breathing: sitting cross-legged (left shin in front), hands resting on the thighs; the chest rises a little on the breath in
const xlLegs = { ...leg('L', V(0, .12, -.1), V(.33, .15, -.40), V(.38, .07, .06), V(.42, .05, .19)), ...leg('R', V(0, .12, .1), V(.33, .15, .40), V(.26, .07, -.06), V(.28, .05, -.19)) };
const xlPose = lift => { const b = trunk(SEAT.clone(), 3); b.C.y += lift; b.sL.y += lift * .8; b.sR.y += lift * .8; b.H.y += lift;
  return { ...b, ...xlLegs, ...both(b, V(.27, .22, -.31), V(.27, .22, .31), V(0, -.3, -1), V(0, -.3, 1), V(1, -.2, 0)), pL: V(0, -1, 0), pR: V(0, -1, 0) }; };
const xlOut = xlPose(0), xlIn = xlPose(.014);

/* ---------- lying on the right side ---------- */
// the upper body as in the side-lying leg raise: the bottom arm long under the head, the top hand on the mat in front
// (the bottom shoulder joint sits well above the mat: the rig's shoulder is broad)
const SIDE = { P: V(0, .17, 0), C: V(-.5, .25, 0), H: V(-.72, .25, 0),
  sR: V(-.48, .14, 0), eR: V(-.76, .13, 0), wR: V(-1.02, .125, 0), fR: V(-1.12, .125, 0), pR: V(0, 1, 0), // (posed just above the planted height, so the clean-up moves the arm as one piece)
  sL: V(-.48, .42, 0), eL: V(-.42, .24, .2), wL: V(-.38, .04, .3), fL: V(-.36, .02, .4), pL: V(0, -1, 0) };
// legs bent, hips flexed by phi degrees (thighs toward the front, +Z), knees by knee degrees; stacked
const fl = deg => V(Math.cos(deg * R), 0, Math.sin(deg * R));
function sideLegs(phi, knee = 90) {
  const o = {};
  for (const [s, y] of [['R', .07], ['L', .27]]) {
    const h = V(0, y, 0), k = h.clone().add(fl(phi).multiplyScalar(.45)).add(V(0, -.02, 0)), a = k.clone().add(fl(phi - knee).multiplyScalar(.47)).add(V(0, -.02, 0));
    Object.assign(o, leg(s, h, k, a, a.clone().add(fl(phi - knee + 60).multiplyScalar(.14)).add(V(0, -.01, 0))));
  }
  return o;
}
// clamshell: feet together, the top knee opens (turning about the line from hip to ankle)
const csShut = { ...SIDE, ...sideLegs(45) };
const csOpen = (() => { const h = csShut.hL, a = csShut.aL, u = a.clone().sub(h), up = rot(csShut.kL, h, u, 40), dn = rot(csShut.kL, h, u, -40); return pose(csShut, { kL: up.y > dn.y ? up : dn }); })();

// side-lying external rotation: top elbow on the ribs bent 90°; the forearm turns from across the belly up toward the ceiling
const erArm = th => { const e = V(-.22, .42, .03), d = V(0, Math.sin(th * R), Math.cos(th * R)), w = e.clone().add(d.clone().multiplyScalar(.255));
  return { eL: e, wL: w, fL: w.clone().add(d.clone().multiplyScalar(.1)), pL: V(0, -Math.cos(th * R), Math.sin(th * R)) }; };
const erDown = pose(csShut, erArm(-35)), erUp = pose(csShut, erArm(60));

// sleeper stretch: bottom upper arm straight out in front, elbow bent 90°, forearm up; the top hand eases the wrist down toward the feet.
// The head rests on a block on its side.
const slArm = th => { const e = V(-.48, .13, .25), d = V(Math.sin(th * R), Math.cos(th * R), 0), w = e.clone().add(d.clone().multiplyScalar(.255)), back = V(-Math.cos(th * R), Math.sin(th * R), 0);
  const wl = w.clone().add(back.clone().multiplyScalar(.05)).add(d.clone().multiplyScalar(-.03)).add(V(0, 0, .02));
  return { eR: e, wR: w, fR: w.clone().add(d.clone().multiplyScalar(.1)), pR: V(Math.cos(th * R), -Math.sin(th * R), 0),
    ...arm(SIDE, 'L', wl, V(0, .6, 1), d.clone().negate().add(V(0, 0, .3))), pL: back.clone().negate() }; };
const slHead = { H: V(-.72, .27, 0) };
const slStart = pose(csShut, { ...slHead, ...slArm(0) }), slStretch = pose(csShut, { ...slHead, ...slArm(48) });

// open book: knees stacked at 90/90, both arms long in front; the top arm sweeps over to the floor behind and the chest turns to follow
const obArm = (sh, deg) => { const d = V(0, -Math.cos(deg * R), Math.sin(deg * R)), w = sh.clone().add(d.clone().multiplyScalar(.5)); // deg from straight down toward the front
  return { eL: sh.clone().lerp(w, .5), wL: w, fL: w.clone().add(d.clone().multiplyScalar(.1)), pL: rot(d, V(0, 0, 0), V(1, 0, 0), 90) }; };
const obShut = { ...SIDE, H: V(-.72, .25, 0), eR: V(-.48, .13, .25), wR: V(-.48, .125, .50), fR: V(-.48, .12, .60), pR: V(0, 1, 0), ...obArm(SIDE.sL, 53), ...sideLegs(90) };
const obTurn = (deg, armDeg, head = 1.15) => { const o = V(0, .14, 0), q = turn(obShut, ['C', 'sL', 'sR'], o, V(1, 0, 0), -deg); q.H = rot(obShut.H, o, V(1, 0, 0), -deg * head); return { ...q, ...obArm(q.sL, armDeg) }; };
const obUp = obTurn(30, 180), obOpen = obTurn(65, 290);

/* ---------- pigeon ---------- */
// (the left forearm rests against the front knee)
// left shin across the front of the mat, right leg long behind; hands on the mat, then a slow hinge forward over the front shin
const pgLegs = { ...leg('L', V(0, .16, -.1), V(.40, .06, -.24), V(.30, .07, .22), V(.29, .05, .36)), ...leg('R', V(0, .22, .1), V(-.44, .08, .12), V(-.90, .06, .12), V(-1.05, .03, .12)) };
const pgPose = (lean, wx) => { const b = trunk(V(0, .19, 0), lean, -10); delete b.hL; delete b.hR;
  return { ...b, ...pgLegs, ...both(b, V(wx, .085, -.24), V(wx, .085, .24), V(-1, 0, -.4), V(-1, 0, .4), V(1, 0, 0)), pL: V(0, -1, 0), pR: V(0, -1, 0) }; };
const pgTall = pgPose(40, .55), pgFold = pgPose(60, .78);

/* ---------- standing ---------- */
// Cossack squat: wide stance; sit down over the left heel, right leg straight with its toes up; through the middle to the other side
const coB0 = trunk(V(0, .86, 0), 0), coB1 = trunk(V(-.25, .48, -.30), 30, 20);
const coWide = { ...flat('L', 0, -.58, 20), ...flat('R', 0, .58, 20) };
const coMid = mk(coB0, coWide, chest(coB0, 0, .03, .16, .12));
const coLeft = mk(coB1, { ...flat('L', 0, -.58, 20), ...lifted('R', V(0, .08, .58), V(.09, .19, .60)) }, chest(coB1, 30, .03, .18, .12), PALMS_IN, .1);

const BACK = ['torso', 'head', 'footL', 'footR'], SEATED = ['pelvis', 'footL', 'footR'];
const BELLY = ['handL-torso', 'handR-torso', 'foreArmL-torso', 'foreArmR-torso'];
const hold = (a, b, t0, t1, t2) => [[0, a], [t0, a], [t1, b], [t2, b], [t2 + (t1 - t0), a]];
export default {
  /* core and lying dumbbell moves */
  'mcgill-curl-up': { ...base, view: 'side', name: 'McGill curl-up', cue: 'Hands under the low back; lift the head and shoulders a little, as one piece, and hold.', thumbT: 3.5, hands: 'flat',
    contact: ['torso', 'footL', 'footR'], touch: BELLY, keys: hold(mgFlat, mgUp, .6, 1.8, 5.8) },
  'block-reach-crunch': { ...base, name: 'Block reach crunch', cue: 'Breathe out and reach the block straight up as the shoulder blades lift.', thumbT: 2.0, hands: 'flat',
    props: [{ type: 'block', hold: 'hands' }], contact: ['torso', 'footL', 'footR'], keys: hold(brDown, brUp, .4, 1.6, 2.4) },
  'bicycle-crunch': { ...base, name: 'Bicycle crunch', cue: 'Turn the armpit toward the opposite knee, elbows wide; slow, with a pause each side.', thumbT: .6, hands: 'relax',
    contact: ['torso'], touch: ['handL-head', 'handR-head', 'foreArmL-head', 'foreArmR-head'], keys: hold(bcA, bcB, .6, 2.0, 2.6) },
  'db-pullover': { ...base, view: 'side', name: 'Dumbbell pullover', cue: 'Low back stays down; lower the bell behind the head, pull it back over the chest.', thumbT: 2.2, hands: 'grip',
    props: [{ type: 'db', hand: 'both' }], contact: BACK, touch: ['handL-handR'], keys: hold(poTop, poLow, .4, 2.4, 2.8) },
  'db-skull-crusher': { ...base, view: 'side', name: 'Dumbbell skull crusher', cue: 'Upper arms still, angled back a little; lower the bells beside the temples.', thumbT: 2.2, hands: 'grip', db: true,
    contact: BACK, keys: hold(scTop, scLow, .4, 2.2, 2.6) },
  'single-arm-floor-press': { ...base, side: 'R', name: 'Single-arm dumbbell floor press', cue: 'Free hand presses the floor; don\u2019t let the body roll toward the weight.', thumbT: 2.4, hands: { L: 'flat', R: 'grip' }, db: 'R',
    contact: [...BACK, 'handL'], keys: hold(sfTop, sfLow, .5, 2.4, 2.8) },
  /* breathing and stretches on the back */
  'happy-baby': { ...base, view: 'side', name: 'Happy baby', cue: 'Knees wide outside the ribs, tailbone heavy; rock a little if it feels good.', thumbT: .1, hands: 'grip',
    limits: { hip: [-30, 176] }, contact: ['torso', 'head'], touch: ['handL-shinL', 'handR-shinR', 'foreArmL-shinL', 'foreArmR-shinR', 'foreArmL-thighL', 'foreArmR-thighR', 'handL-thighL', 'handR-thighR'],
    keys: [[0, hbHold], [1.6, rollX(hbHold, 8)], [3.2, hbHold], [4.8, rollX(hbHold, -8)], [6.4, hbHold]] },
  'diaphragmatic-breathing': { ...base, name: 'Diaphragmatic belly breathing', cue: 'Breathe into the lower hand; long, slow breath out, shoulders soft.', thumbT: 3.0, hands: 'flat',
    contact: BACK, touch: BELLY, keys: [[0, dbOut], [.5, dbOut], [3.5, dbIn], [4.0, dbIn], [8.0, dbOut]] },
  'thoracic-block-extension': { ...base, view: 'side', name: 'Thoracic extension over a block', cue: 'Block under the shoulder blades, hands cradle the head; ease back on the breath out.', thumbT: 4.0, hands: 'relax',
    props: [{ type: 'block', under: 'chest' }], contact: ['pelvis', 'footL', 'footR'], touch: ['handL-head', 'handR-head', 'foreArmL-head', 'foreArmR-head', 'handL-handR', 'handL-foreArmR', 'foreArmL-handR'], keys: hold(tbUp, tbBack, .6, 2.6, 5.6) },
  '9090-breathing': { ...base, view: 'side', name: '90/90 breathing', cue: 'Calves on the chair, block between the knees; breathe out fully and let the ribs drop.', thumbT: 2.0, hands: 'flat',
    pin: ['aL', 'aR', 'tL', 'tR'], props: [{ type: 'chair', dx: -.1 }, { type: 'block' }], contact: ['torso', 'head', 'handL', 'handR'], keys: [[0, nnIn], [.5, nnIn], [3.5, nnOut], [6.0, nnOut], [9.0, nnIn]] },
  /* sitting */
  'russian-twist': { ...base, name: 'Russian twist', cue: 'Lean back, chest open; turn the ribs side to side, slowly.', thumbT: 1.2, hands: 'grip',
    contact: SEATED, touch: ['handL-handR', 'foreArmL-foreArmR', 'foreArmL-handR', 'handL-foreArmR'], keys: [[0, rtMid], [1.2, rtL], [1.6, rtL], [2.8, rtMid], [4.0, rtR], [4.4, rtR], [5.6, rtMid]] },
  'z-press': { ...base, name: 'Z-press', cue: 'Sit tall, ribs over the hips; press straight up without leaning back.', thumbT: 1.6, hands: 'grip', db: true,
    contact: ['pelvis'], keys: hold(zpBot, zpTop, .4, 1.6, 2.0) },
  'butterfly-stretch': { ...base, view: 'front', name: 'Butterfly stretch', cue: 'Soles together, let the knees fall wide; sit tall and hinge a little.', thumbT: 4.0, hands: 'grip',
    limits: { hip: [-30, 165] }, contact: ['pelvis'], // the feet rest on their outer edges, about 2 cm up on the broader body
    touch: ['footL-footR', 'handL-footL', 'handR-footR', 'handL-footR', 'handR-footL'], keys: hold(bfTall, bfFold, .8, 3.0, 6.0) },
  'box-breathing': { ...base, view: 'front', name: 'Box breathing', cue: 'In for four, hold for four, out for four, hold for four.', thumbT: 6.0, hands: 'flat',
    contact: ['pelvis'], touch: ['shinL-shinR', 'footL-shinR', 'footR-shinL', 'footL-footR', 'handL-thighL', 'handR-thighR'], keys: [[0, xlOut], [4, xlIn], [8, xlIn], [12, xlOut], [16, xlOut]] },
  /* lying on the side */
  'clamshell': { ...base, frontDir: V(0, .15, 1), name: 'Clamshell', cue: 'Feet together; open the top knee without rolling back.', thumbT: 1.8, hands: { L: 'flat', R: 'relax' },
    contact: ['upArmR', 'thighR'], touch: ['footL-footR', 'shinL-shinR', 'head-foreArmR', 'head-upArmR', 'head-handR'], keys: hold(csShut, csOpen, .4, 1.6, 2.2) },
  'side-lying-ext-rotation': { ...base, frontDir: V(0, .15, 1), side: 'L', name: 'Side-lying external rotation', cue: 'Elbow stays on the ribs; turn the forearm up, lower for three seconds.', thumbT: 1.8, hands: { L: 'grip', R: 'relax' }, db: 'L',
    contact: ['upArmR', 'thighR'], touch: ['footL-footR', 'shinL-shinR', 'upArmL-torso', 'head-foreArmR', 'head-upArmR', 'head-handR'], keys: [[0, erDown], [.4, erDown], [1.6, erUp], [2.0, erUp], [5.0, erDown]] },
  'sleeper-stretch': { ...base, frontDir: V(0, .15, 1), side: 'R', name: 'Gentle sleeper stretch', cue: 'Ease the wrist down gently; stop well before any pinch.', thumbT: 4.0, hands: { L: 'grip', R: 'relax' },
    props: [{ type: 'block', under: 'head', tall: true }], contact: ['upArmR', 'thighR'], touch: ['footL-footR', 'shinL-shinR', 'handL-handR', 'handL-foreArmR', 'foreArmL-foreArmR', 'foreArmL-handR'],
    keys: hold(slStart, slStretch, .6, 2.6, 6.0) },
  'open-book': { tempo: false, ...base, frontDir: V(0, .5, 1), side: 'L', name: 'Open book', cue: 'Knees stay together; sweep the top arm open and follow the hand with your eyes.', thumbT: 3.0, hands: { L: 'flat', R: 'flat' },
    contact: ['upArmR', 'thighR', 'handR'], touch: ['footL-footR', 'shinL-shinR', 'thighL-thighR', 'handL-handR', 'foreArmL-foreArmR', 'handL-foreArmR', 'foreArmL-handR', 'foreArmL-upArmR', 'upArmL-upArmR'], keys: [[0, obShut], [.4, obShut], [1.8, obUp], [3.0, obOpen], [5.0, obOpen], [6.2, obUp], [7.6, obShut]] },
  /* floor stretch and standing mobility */
  'pigeon-pose': { ...base, side: 'L', name: 'Pigeon pose', cue: 'Hips square to the front; hinge forward slowly, spine long.', thumbT: 4.0, hands: 'flat',
    limits: { hip: [-40, 158] }, slideOk: ['handL', 'handR'], contact: ['shinL', 'shinR', 'footR', 'handL', 'handR'], touch: ['shinL-thighR', 'footL-thighR', 'foreArmL-thighL'], keys: hold(pgTall, pgFold, .6, 2.6, 6.6) },
  'cossack-squat-mobility': { tempo: false, ...base, view: 'front', name: 'Cossack squat', cue: 'Planted heel stays down, straight leg\u2019s toes point up; shift low and slow.', thumbT: 2.0, hands: 'grip',
    contact: ['footL', 'footR'], touch: ['handL-handR', 'foreArmL-foreArmR', 'foreArmL-handR', 'handL-foreArmR'],
    keys: [[0, coMid], [.4, coMid], [2.0, coLeft], [2.8, coLeft], [4.4, coMid], [4.8, coMid], [6.4, mirror(coLeft)], [7.2, mirror(coLeft)], [8.8, coMid]] },
};
export { rot, turn };
