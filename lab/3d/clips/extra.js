// Batch 11: the last moves – standing mobility flows, wall stretches, seated and floor openers, and two grip holds.
// Each clip is keyed by the move's id in data/moves.json.
//
// Standing, kneeling and sitting: facing +X, the character's left is -Z, the floor is y = 0 (as in standing.js).
// Lying on the back: head toward -X (as in floor-back.js). The wall windmill is built facing +X with the wall on the
// right, then turned so the wall is behind (-X): the wall prop stands at a constant x.
//   props  kb with towel: hung from a towel held at both ends; db with hold 'pinch': hanging from the fingertips by its top end
import { V, pose } from '../kit.js';
import { trunk, flat, lifted, legs, arm, both, hang, mk, PALMS_IN, PALMS_DOWN } from './standing.js';
import { legBent } from './floor-back.js';
import { turn } from './floor2.js';

const base = { frontDir: V(1, .15, 0), mat: true, view: 'angle' };
const FEET = ['footL', 'footR'], R = Math.PI / 180, UP = V(0, 1, 0);
const sd = s => (s === 'L' ? -1 : 1);
const add = (v, x, y, z) => v.clone().add(V(x, y, z));
const unit = (x, y, z) => V(x, y, z).normalize();
const hold = (a, b, t0, t1, t2, back = t1 - t0) => [[0, a], [t0, a], [t1, b], [t2, b], [t2 + back, a]];
const FLAT_ON = { pL: V(1, 0, 0), pR: V(1, 0, 0) }; // palms flat on a wall in front
const HIP = { ...flat('L', 0, -.1, 5), ...flat('R', 0, .1, 5) }, stB = trunk(V(0, .97, 0), 0), stand = mk(stB, HIP, hang(stB, .03, -.1));
const reach = b => both(b, add(b.sL, .5, 0, .04), add(b.sR, .5, 0, -.04), V(0, -1, -.3), V(0, -1, .3));
// a straight arm from its shoulder along d (the elbow a little soft)
const longArm = (b, s, d, k = .5) => { const u = d.clone().normalize(), sh = b['s' + s], e = sh.clone().add(u.clone().multiplyScalar(.26)), w = sh.clone().add(u.clone().multiplyScalar(k));
  return { ['e' + s]: e, ['w' + s]: w, ['f' + s]: w.clone().add(u.clone().multiplyScalar(.1)) }; };

/* ---------- bent-knee soleus raise: a quarter squat, fingertips on the wall; the heels lift, the knees stay bent ---------- */
const srFeet = up => Object.assign({}, ...['L', 'R'].map(s => up ? lifted(s, V(.045, .13, sd(s) * .105), V(.149, .02, sd(s) * .113)) : flat(s, 0, sd(s) * .1, 5)));
const srB0 = trunk(V(-.1, .82, 0), 14), srB1 = trunk(V(-.09, .87, 0), 14), SRW = [add(srB0.sL, .42, -.08, .02), add(srB0.sR, .42, -.08, -.02)];
const srArms = b => ({ ...both(b, SRW[0], SRW[1], V(0, -1, -.5), V(0, -1, .5), V(1, .3, 0)), pL: V(.7, -.7, 0), pR: V(.7, -.7, 0) });
const srDown = mk(srB0, srFeet(false), srArms(srB0)), srUp = mk(srB1, srFeet(true), srArms(srB1));

/* ---------- squat-to-stand: fold and hold the shins, sink into a deep squat chest up, lift the hips, roll up ---------- */
const SQ = { ...flat('L', 0, -.2, 22), ...flat('R', 0, .2, 22) }, sqStand = mk(stB, SQ, hang(stB));
const shins = (b, x, y) => ({ ...both(b, V(x, y, -.11), V(x, y, .11), V(0, -1, -.6), V(0, -1, .6), V(0, -1, 0)), pL: V(-.4, 0, 1), pR: V(-.4, 0, -1) });
const sqFoldB = trunk(V(-.18, .66, 0), 95, 30), sqLowB = trunk(V(-.1, .38, 0), 45, 25), sqHipB = trunk(V(-.2, .84, 0), 110, 35);
const sqFold = mk(sqFoldB, SQ, shins(sqFoldB, .12, .2), PALMS_IN, .5), sqLow = mk(sqLowB, SQ, shins(sqLowB, .2, .24), PALMS_IN, .7), sqHips = mk(sqHipB, SQ, shins(sqHipB, .18, .22), PALMS_IN, .5);

/* ---------- hip hinge to overhead reach: arms ahead, hinge, stand and squeeze, sweep the arms overhead ---------- */
const hiB = trunk(V(-.17, .92, 0), 70, 18);
const hiStart = mk(stB, HIP, reach(stB), PALMS_DOWN), hiLow = mk(hiB, HIP, both(hiB, add(hiB.sL, .25, -.44, .02), add(hiB.sR, .25, -.44, -.02), V(-1, 0, -.3), V(-1, 0, .3)), PALMS_IN);
const hiTop = mk(stB, HIP, both(stB, add(stB.sL, .02, .5, .05), add(stB.sR, .02, .5, -.05), V(0, 0, -1), V(0, 0, 1), UP));

/* ---------- shoulder CARs, left arm: the biggest slow circle, up in front and down behind; then the other way ---------- */
const carDir = a => { const r = a * R, back = Math.sin(r) < 0; return unit(Math.sin(r) * (back ? .55 : 1), -Math.cos(r), back ? -.5 : -.12); };
const carPose = a => pose(stand, { ...longArm(stB, 'L', carDir(a), .505), pL: Math.sin(a * R) < 0 ? V(0, 0, -1) : V(0, 0, 1) });
const CAR_A = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330, 360];
const carKeys = [...CAR_A.map((a, i) => [.4 + i * .5, carPose(a)]), ...CAR_A.slice(0, -1).reverse().map((a, i) => [6.4 + (i + 1) * .6, carPose(a)])];
carKeys.unshift([0, carPose(0)]);

/* ---------- cross-body shoulder stretch: the left arm across the chest, the right forearm hooks it above the elbow ---------- */
const xbHold = pose(stand, { ...arm(stB, 'L', add(stB.sL, .2, -.04, .45), V(1, -.3, 0), V(0, 0, 1)), pL: V(-1, 0, 0),
  ...arm(stB, 'R', V(.2, 1.37, -.05), V(.2, -1, .4), V(0, 0, -1)), pR: V(-1, 0, 0) });

/* ---------- bent-knee soleus wall stretch: right foot back, heel down; both knees bend toward the wall ---------- */
const ssFeet = { ...flat('L', .28, -.11, 5), ...flat('R', -.18, .11, 5) }, SSW = [V(.58, 1.25, -.22), V(.58, 1.25, .22)];
const ssArms = b => ({ ...both(b, SSW[0], SSW[1], V(-.3, -1, -.6), V(-.3, -1, .6), UP), ...FLAT_ON });
const ssB0 = trunk(V(.04, .9, 0), 8), ssB1 = trunk(V(.08, .80, 0), 10);
const ssOff = mk(ssB0, ssFeet, ssArms(ssB0)), ssOn = mk(ssB1, ssFeet, ssArms(ssB1));

/* ---------- wall thoracic extension: palms on the wall; hips back, the chest sinks between the arms ---------- */
const teFeet = { ...flat('L', 0, -.1, 8), ...flat('R', 0, .1, 8) }, TEW = [V(.6, 1.2, -.2), V(.6, 1.2, .2)];
const teArms = b => ({ ...both(b, TEW[0], TEW[1], V(-.3, -1, -.6), V(-.3, -1, .6), UP), ...FLAT_ON });
const teB0 = trunk(V(-.05, .96, 0), 25), teB1 = trunk(V(-.25, .92, 0), 70, 10), teB2 = trunk(V(-.3, .9, 0), 85, 0);
const teUp = mk(teB0, teFeet, teArms(teB0)), teMid = mk(teB1, teFeet, teArms(teB1)), teDeep = mk(teB2, teFeet, teArms(teB2));

/* ---------- half-kneeling wall windmill: right knee down beside the wall; the right hand sweeps over the wall, eyes on it ---------- */
const hkLegs = { hL: V(0, .53, -.1), kL: V(.44, .52, -.12), aL: V(.46, .08, -.12), tL: V(.61, .02, -.12), hR: V(0, .53, .1), kR: V(0, .08, .12), aR: V(-.46, .07, .12), tR: V(-.6, .03, .12) };
const hkB = { P: V(0, .53, 0), C: V(0, 1.03, 0), H: V(.02, 1.23, 0), sL: V(0, 1.0, -.18), sR: V(0, 1.0, .18) };
const wmPose = (a, deg) => { const q = turn(hkB, ['sL', 'sR', 'H'], hkB.P, UP, deg), d = unit(Math.cos(a * R), Math.sin(a * R), .06);
  const H = add(q.H, d.x * .05, 0, .03);
  const RA = longArm(q, 'R', d, .49);
  return { ...q, H, ...hkLegs, ...RA, G: RA.fR.clone().addScaledVector(d, .15), pR: V(0, 0, 1), ...arm(q, 'L', V(.4, .58, -.13), V(0, -1, -.6), V(1, -.3, 0)), pL: V(0, -1, 0) }; };
const rotY = p => { const o = {}; for (const k in p) o[k] = V(-p[k].z, p[k].y, p[k].x); return o; }; // facing +X, wall on the right → wall behind (-X)
const WM = [[-20, 0], [35, -5], [90, -12], [145, -25], [195, -38]].map(([a, d]) => ({ ...rotY(wmPose(a, d)), qR: V(0, 0, 1) })); // qR: the right collarbone stays at rest (z = 1), so the arm sweeps clear of the head and the wall
const wmKeys = [[0, WM[0]], [.5, WM[0]], [1.7, WM[1]], [2.9, WM[2]], [4.1, WM[3]], [5.3, WM[4]], [7.3, WM[4]], [8.5, WM[3]], [9.7, WM[2]], [10.9, WM[1]], [12.1, WM[0]]];

/* ---------- seated ankle circles: sitting tall, the right ankle across the left knee; the foot draws slow circles ---------- */
const acB = trunk(V(0, .53, 0), 4), AC = V(.32, .65, -.05), acU = unit(.15, 0, -1), acPole = { R: V(.3, .6, 1) };
const acPose = ph => { const t = AC.clone().add(acU.clone().add(V(Math.sin(ph * R) * .5, Math.cos(ph * R) * .5, 0)).normalize().multiplyScalar(.14));
  const q = mk(acB, { ...flat('L', .46, -.12, 5), aR: AC, tR: t }, {}, PALMS_DOWN, .1, acPole);
  return { ...q, ...arm(acB, 'L', add(AC, -.06, .07, .01), V(0, -1, -.5), V(1, -.2, 0)), ...arm(acB, 'R', add(q.kR, -.05, .08, -.02), V(0, -1, .5), V(1, -.2, 0)), ...PALMS_DOWN }; };
const acKeys = []; for (let i = 0; i <= 32; i++) acKeys.push([i * .4, acPose((i <= 16 ? i : 32 - i) * 45)]); // two circles one way, two back

/* ---------- seated chest opener: on the mat, knees up, hands behind with fingers pointing back; the breastbone lifts ---------- */
const coW = [V(-.28, .09, -.21), V(-.28, .09, .21)], coFeet = { ...flat('L', .5, -.13, 5), ...flat('R', .5, .13, 5) }, coPole = { L: V(.3, 1, -.1), R: V(.3, 1, .1) };
const coPose = b => mk(b, coFeet, both(b, coW[0], coW[1], V(1, 0, -.4), V(1, 0, .4), V(-1, 0, 0)), PALMS_DOWN, .1, coPole);
const coSit = coPose(trunk(V(0, .07, 0), -12, 0)), coOpen = coPose(trunk(V(0, .07, 0), -22, 12));

/* ---------- supine overhead block reach: the block between the palms over the chest; it lowers behind the crown ---------- */
const obB = { P: V(0, .10, 0), M: V(-.25, .10, 0), C: V(-.5, .10, 0), H: V(-.72, .12, 0), sL: V(-.48, .10, -.18), sR: V(-.48, .10, .18) };
const obArms = deg => { const d = V(Math.cos(deg * R), Math.sin(deg * R), 0), w = s => V(obB['s' + s].x + .49 * d.x, obB['s' + s].y + .49 * d.y, sd(s) * .11);
  return { ...both(obB, w('L'), w('R'), V(0, 0, -1), V(0, 0, 1), d), pL: V(0, 0, 1), pR: V(0, 0, -1) }; };
const obLegs = { ...legBent('L'), ...legBent('R') }, obUp = { ...obB, ...obArms(92), ...obLegs }, obLow = { ...obB, ...obArms(168), ...obLegs };

/* ---------- couch stretch: right knee down by the chair, the shin up its front and the foot on the seat; come upright slowly ---------- */
const csFeet = { ...flat('L', .22, -.12, 5), ...lifted('R', V(-.55, .52, .12), V(-.7, .48, .12)) }, csPole = { R: V(0, -1, 0), L: V(1, .1, -.05) }; // the front knee points forward over the foot (the default swung it 13 cm out)
const csPose = (lean, hands) => { const b = trunk(V(-.34, .52, 0), lean, lean > 10 ? 10 : -4), q = mk(b, csFeet, {}, PALMS_DOWN, .25, csPole);
  const h = hands === 'knee' ? q.kL : q.hL.clone().lerp(q.kL, .55);
  return { ...q, ...both(b, add(h, -.02, .08, -.05), add(h, -.02, .08, .06), V(-.3, -1, -.5), V(-.3, -1, .5), V(1, -.3, 0)), ...PALMS_DOWN }; };
const csLean = csPose(32, 'knee'), csTall = csPose(-2, 'thigh');

/* ---------- grip holds ---------- */
// towel kettlebell hold: both hands round the towel's ends in front of the hips, the bell hanging below
const twB = trunk(V(0, .97, 0), 0), twArms = b => ({ ...both(b, V(.22, .99, -.045), V(.22, .99, .045), V(-1, 0, -.4), V(-1, 0, .4), V(0, -1, 0)), pL: V(0, 0, 1), pR: V(0, 0, -1) });
const twA = mk(twB, HIP, twArms(twB)), twTight = pose(twA, { sL: add(twA.sL, -.012, -.01, 0), sR: add(twA.sR, -.012, -.01, 0), C: add(twA.C, 0, .008, 0) });
// dumbbell pinch hold: the right arm long by the side, the bell hanging from the fingertips by its top end
const phArms = b => ({ ...hang(b), ...arm(b, 'R', add(b.sR, .04, -.5, .08), V(-1, 0, .2), V(0, -1, 0)), pR: V(0, 0, -1) });
const phA = mk(stB, HIP, phArms(stB)), phTight = pose(phA, { sR: add(phA.sR, -.01, -.01, 0), C: add(phA.C, 0, .006, 0) });

export default {
  'bent-knee-soleus-raise': { ...base, view: 'side', name: 'Bent-knee soleus raise', cue: 'Knees stay bent the same; lift the heels high, lower slowly.', thumbT: 1.8, hands: 'relax', pin: ['wL', 'wR'],
    contact: FEET, props: [{ type: 'wall', side: 'front', on: ['handL', 'handR'] }], keys: hold(srDown, srUp, .4, 1.4, 2.4, 1.6) },
  'squat-to-stand': { tempo: false, ...base, view: 'side', limits: { hip: [-30, 168] }, touch: ['handL-thighL', 'handR-thighR', 'foreArmL-thighL', 'foreArmR-thighR', 'upArmL-thighL', 'upArmR-thighR', 'handL-shinL', 'handR-shinR', 'foreArmL-shinL', 'foreArmR-shinR'], name: 'Squat-to-stand', cue: 'Hold the shins, sink the hips with the chest up, then lift the hips to stretch the hamstrings.', thumbT: 3.6, hands: 'grip',
    contact: FEET, keys: [[0, sqStand], [.4, sqStand], [1.8, sqFold], [2.2, sqFold], [3.4, sqLow], [4.6, sqLow], [5.8, sqHips], [6.8, sqHips], [8.4, sqStand]] },
  'hinge-to-overhead-reach': { tempo: false, ...base, view: 'side', name: 'Hinge to overhead reach', cue: 'Push the hips back, stand and squeeze, then sweep the arms up, ribs down.', thumbT: 4.4, hands: 'relax',
    contact: FEET, keys: [[0, hiStart], [.4, hiStart], [1.6, hiLow], [2.0, hiLow], [3.2, hiStart], [4.2, hiTop], [4.8, hiTop], [5.8, hiStart]] },
  'shoulder-cars': { ...base, view: 'front', frontDir: V(.8, .2, -.6), side: 'L', name: 'Shoulder CARs', cue: 'Ribs still; draw the biggest slow circle you can without pain, then reverse.', thumbT: 3.4,
    hands: { L: 'fist', R: 'relax' }, contact: FEET, keys: carKeys },
  'cross-body-shoulder': { ...base, view: 'front', side: 'L', name: 'Cross-body shoulder stretch', cue: 'Hook the arm above the elbow and draw it in; keep that shoulder low.', thumbT: 3.5, hands: 'relax',
    contact: FEET, touch: ['handL-handR', 'handL-foreArmR', 'handR-upArmL', 'foreArmR-upArmL', 'handR-foreArmL', 'foreArmR-foreArmL', 'upArmL-torso', 'foreArmL-torso', 'handL-torso', 'foreArmR-torso'], keys: hold(stand, xbHold, .5, 2.0, 6.0, 1.5) },
  'soleus-wall-stretch': { ...base, view: 'side', side: 'R', name: 'Bent-knee soleus wall stretch', cue: 'Back heel glued down; bend that knee toward the wall until the low calf pulls.', thumbT: 4.0, hands: 'flat', pin: ['wL', 'wR'],
    contact: FEET, props: [{ type: 'wall', side: 'front', on: ['handL', 'handR'] }], keys: hold(ssOff, ssOn, .6, 2.4, 6.4) },
  'wall-t-spine-extension': { flow: false, ...base, view: 'side', name: 'Wall thoracic extension', cue: 'Hands on the wall, hips back; let the upper back melt down, low back neutral.', thumbT: 5.0, hands: 'flat', pin: ['wL', 'wR'],
    contact: FEET, props: [{ type: 'wall', side: 'front', t: 2.2, on: ['handL', 'handR'] }], keys: [[0, teUp], [.5, teUp], [2.2, teMid], [3.0, teDeep], [7.0, teDeep], [8.0, teMid], [9.6, teUp]] },
  'wall-windmill': { ...base, view: 'front', frontDir: V(.75, .25, .65), side: 'R', name: 'Half-kneeling wall windmill', cue: 'Hips square; sweep the hand over the wall in a wide arc, eyes on the fingers.', thumbT: 5.3,
    hands: { L: 'flat', R: 'flat' }, contact: ['shinR', 'footR', 'footL'], touch: ['handL-thighL', 'foreArmL-thighL', 'handL-shinL', 'foreArmL-shinL'],
    props: [{ type: 'wall', side: 'back', t: 2.9, place: ['pelvis', 'handR', 'thighR'], on: [] }], keys: wmKeys },
  'seated-ankle-circles': { ...base, mat: false, side: 'R', name: 'Seated ankle circles', cue: 'Lower leg still; trace slow, wide circles with the toes, then reverse.', thumbT: 1.0, hands: 'flat',
    contact: ['footL'], touch: ['shinL-footR', 'handL-footR', 'handL-shinR', 'handR-thighR', 'handR-shinR', 'shinR-thighL', 'footR-thighL', 'foreArmL-thighR', 'foreArmL-shinR'],
    props: [{ type: 'chair', on: ['pelvis'], back: 'x-', dx: -.1 }], keys: acKeys },
  'tabletop-shoulder-opener': { ...base, name: 'Seated chest opener', cue: 'Fingers point back; lift the breastbone and draw the shoulder blades together.', thumbT: 4.0, hands: 'flat', pin: ['wL', 'wR'],
    contact: ['pelvis', 'footL', 'footR', 'handL', 'handR'], keys: hold(coSit, coOpen, .4, 2.4, 6.4, 1.6) },
  'overhead-block-reach': { ...base, name: 'Supine overhead block reach', cue: 'Low back quiet on the mat; lower the block behind the head, pause, breathe out.', thumbT: 3.2, hands: 'flat',
    props: [{ type: 'block', hold: 'hands' }], contact: ['torso', 'head', 'pelvis', 'footL', 'footR'], keys: [[0, obUp], [.4, obUp], [2.4, obLow], [4.4, obLow], [6.2, obUp]] },
  'couch-stretch': { ...base, steady: 'all', view: 'side', side: 'R', name: 'Couch stretch', cue: 'Tuck the tailbone first, then come upright only as far as is comfortable.', thumbT: 5.0, hands: 'flat', pin: ['aR', 'tR'],
    limits: { hip: [-45, 150] }, contact: ['footL'], touch: ['handL-thighL', 'handR-thighL', 'handL-shinL', 'handR-shinL', 'foreArmL-thighL', 'foreArmR-thighL', 'foreArmL-shinL', 'torso-foreArmR', 'torso-foreArmL'],
    props: [{ type: 'chair', on: ['footR'], back: 'x-', dx: -.08 }], keys: hold(csLean, csTall, .6, 3.0, 8.0, 2.0) },
  'towel-grip-hold': { ...base, name: 'Towel kettlebell grip hold', cue: 'Stand tall, towel straight; squeeze the cloth hard and breathe.', thumbT: 1.5, hands: 'grip',
    contact: FEET, touch: ['handL-handR', 'foreArmL-foreArmR'], props: [{ type: 'kb', hand: 'both', towel: true }], keys: [[0, twA], [1.5, twTight], [3, twA]] },
  'db-wrist-curl-isometric': { ...base, view: 'front', name: 'Dumbbell pinch hold', cue: 'Wrist straight; pinch the top of the bell with the thumb and fingers.', thumbT: 1.5, hands: { L: 'relax', R: 'pinch' },
    contact: FEET, props: [{ type: 'db', hand: 'R', hold: 'pinch' }], keys: [[0, phA], [1.5, phTight], [3, phA]] },
};
