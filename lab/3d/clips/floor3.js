// Batch 10: more floor moves – a bridge march, a bird dog row, a forearm plank drag, the inchworm and the
// world's greatest stretch. Each clip is keyed by the move's id in data/moves.json.
//
// Lying on the back: head toward -X (as in floor-back.js). Face down, on hands and knees and standing:
// head toward +X, the character's left is -Z (as in kneeling.js, planks.js and standing.js).
//   props  db with drag: [[t0, t1, hand], ...] – a dumbbell on the mat, pulled along by that hand in each window
import { V, pose, mirror } from '../kit.js';
import { armsDown, legBent, hipX, bridgeDown, bridgeUp } from './floor-back.js';
import { onToes, forearms, plankPose } from './planks.js';
import { ik, trunk, flat, toes, lifted, legs, arm, hang, mk, PALMS_IN, PALMS_DOWN } from './standing.js';
import { turn } from './floor2.js';

const base = { frontDir: V(1, .15, 0), mat: true, view: 'angle' };
const FEET = ['footL', 'footR'], R = Math.PI / 180;
const sd = s => s === 'L' ? -1 : 1;
const add = (v, x, y, z) => v.clone().add(V(x, y, z));
const shift = (p, d, keys = Object.keys(p)) => { const q = pose(p, {}); for (const k of keys) if (!/^p[LR]$/.test(k)) q[k] = q[k].clone().add(d); return q; };

/* ---------- bridge march: hold the bridge, lift one knee a little, then the other; the pelvis stays level ---------- */
const BY = .33, BX = hipX(BY);
const marchLeg = s => { const h = V(BX, BY, sd(s) * .1), k = h.clone().add(V(Math.cos(45 * R), Math.sin(45 * R), 0).multiplyScalar(.45)).setZ(sd(s) * .12);
  const a = k.clone().add(V(.25, -.97, 0).multiplyScalar(.47)); return { ['h' + s]: h, ['k' + s]: k, ['a' + s]: a, ['t' + s]: add(a, .14, .02, 0) }; };
const bUp = bridgeUp(), bDown = bridgeDown();
const bmR = pose(bUp, marchLeg('R')), bmL = pose(bUp, marchLeg('L'));

/* ---------- bird dog row: on the left knee and right hand, the right leg long behind; the left hand rows a dumbbell ---------- */
const bdBase = { P: V(0, .53, 0), C: V(.5, .55, 0), H: V(.69, .6, 0),
  sL: V(.5, .55, -.18), sR: V(.5, .55, .18), eR: V(.5, .33, .17), wR: V(.5, .10, .16), fR: V(.6, .095, .16), pR: V(0, -1, 0),
  hL: V(0, .53, -.1), kL: V(0, .08, -.1), aL: V(-.45, .06, -.1), tL: V(-.6, .04, -.1), pL: V(0, 0, 1) };
const kneelR = { hR: V(0, .53, .1), kR: V(0, .08, .1), aR: V(-.45, .06, .1), tR: V(-.6, .04, .1) };
const longR = { hR: V(0, .53, .1), kR: V(-.45, .54, .1), aR: V(-.91, .55, .1), tR: V(-.96, .41, .1) };
const dbHang = { eL: V(.5, .38, -.18), wL: V(.5, .14, -.17), fL: V(.6, .13, -.17) };
const dbRow = { eL: V(.26, .62, -.2), wL: V(.32, .39, -.2), fL: V(.42, .38, -.2) };
const bdTable = { ...bdBase, ...kneelR, ...dbHang }, bdLong = { ...bdBase, ...longR, ...dbHang }, bdRow = { ...bdBase, ...longR, ...dbRow };

/* ---------- forearm plank drag: feet wide; a hand reaches under the chest and pulls the dumbbell across ---------- */
const fpB = onToes(-.86, .34, .22), fp = plankPose(fpB, forearms(fpB.b));
const DX = fpB.b.C.x - .27, DZ = .26; // where the dumbbell lies, beside the ribs
const under = (s, z, fz) => { const w = V(DX, .08, z); return { ...arm(fpB.b, s, w, V(-.3, -1, sd(s) * .5)), ['f' + s]: add(w, 0, -.01, fz) }; };
const fpLReach = pose(fp, under('L', DZ - .08, .1)), fpLDrag = pose(fp, under('L', -DZ - .08, .1));
const fpRReach = pose(fp, under('R', -DZ + .08, -.1)), fpRDrag = pose(fp, under('R', DZ + .08, -.1));

/* ---------- inchworm: fold down, walk the hands out to a plank, walk them back and stand ---------- */
// the shoulder a trunk's length from the hips and an arm's length from the wrist (the higher of the two answers)
const shoulderAt = (P, w, l1 = .47, l2 = .5) => { const d = w.clone().sub(P), L = d.length(), x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  const u = d.clone().normalize(), n = V(-u.y, u.x, 0); if (n.y < 0) n.negate(); return P.clone().add(u.multiplyScalar(x)).add(n.multiplyScalar(h)); };
const iwFlat = { ...flat('L', 0, -.1, 5), ...flat('R', 0, .1, 5) }, iwToes = { aL: V(.11, .17, -.1), tL: V(.14, .03, -.1), aR: V(.11, .17, .1), tR: V(.14, .03, .1) }; // up on the ball, the toes bent flat (as onToes in planks.js)
const iwPose = (P, xl, xr, heel) => { // hips at P, the hands planted at xl and xr; heel: 0 flat feet, 1 up on the toes
  const wl = V(xl, .1, -.2), wr = V(xr, .1, .2), sh = shoulderAt(P, V((xl + xr) / 2, .1, 0)), u = sh.clone().sub(P).normalize(), C = P.clone().add(u.clone().multiplyScalar(.5));
  const hu = u.clone().applyAxisAngle(V(0, 0, 1), -15 * R), b = { P, C, H: C.clone().add(hu.multiplyScalar(.2)), sL: add(sh, 0, 0, -.18), sR: add(sh, 0, 0, .18), hL: add(P, 0, 0, -.1), hR: add(P, 0, 0, .1) };
  const f = {}; for (const k of ['aL', 'tL', 'aR', 'tR']) f[k] = iwFlat[k].clone().lerp(iwToes[k], heel);
  const o = { ...b, ...legs(b, f, .05, { L: V(1, 0, 0), R: V(1, 0, 0) }), ...PALMS_DOWN };
  for (const [s, w] of [['L', wl], ['R', wr]]) Object.assign(o, arm(b, s, w, V(-1, 0, sd(s) * .3)), { ['f' + s]: add(w, .1, -.005, 0) });
  return o; };
// the plank: a straight line from the ankles (on the toes) through the hips to the shoulders over the wrists
const IA = iwToes.aL.clone().setZ(0), IWX = 1.42, ish = V(IWX, .6, 0), iP = IA.clone().add(ish.clone().sub(IA).normalize().multiplyScalar(.9));
const iwStandB = trunk(V(0, .97, 0), 0), iwStand = mk(iwStandB, iwFlat, hang(iwStandB));
const iwFold = iwPose(V(.04, .84, 0), .36, .36, 0);
const iw1 = iwPose(V(.18, .8, 0), .62, .36, 0), iw2 = iwPose(V(.3, .76, 0), .62, .88, .2), iw3 = iwPose(V(.5, .68, 0), 1.14, .88, .8);
const iw4 = iwPose(V(.66, .58, 0), 1.14, IWX, .85), iwPlank = iwPose(iP, IWX, IWX, 1);
// halfway from iw3 to iw4, a key of its own so the floor clean-up holds the hands and feet down there too
const iw34 = iwPose(V(.58, .63, 0), 1.14, (.88 + IWX) / 2, .83);
const IW = [[0, iwStand], [.4, iwStand], [1.8, iwFold], [2.5, iw1], [3.1, iw2], [3.7, iw3], [4.0, iw34], [4.3, iw4], [4.9, iwPlank], [6.1, iwPlank],
  [6.7, iw4], [7.0, iw34], [7.3, iw3], [7.9, iw2], [8.5, iw1], [9.1, iwFold], [10.6, iwStand], [11, iwStand]];

/* ---------- world's greatest stretch: a long lunge with the left foot, hands inside it; the left elbow drops to the instep,
   the left arm opens to the ceiling, then the hips push back over a straight front leg ---------- */
// the back foot stays where it stood and rolls up onto the ball, nearly upright with the toes bent flat, so the back knee stays off the mat
const WB = { aR: V(-.2, .18, .12), tR: V(-.09, .03, .12) };
const wgStandB = trunk(V(-.23, .97, 0), 0), wgStand = mk(wgStandB, { ...flat('L', -.23, -.1, 5), ...flat('R', -.23, .1, 5) }, hang(wgStandB));
const wgStepB = trunk(V(.0, .9, 0), 12), wgStep = mk(wgStepB, { ...lifted('L', V(.4, .18, -.12), V(.54, .14, -.12)), ...flat('R', -.23, .1, 5) }, hang(wgStepB), PALMS_IN, .05);
const WF = { ...flat('L', 1.05, -.12, 5), ...WB };
const planted = (b, s, w, pole) => ({ ...arm(b, s, w, pole), ['f' + s]: add(w, .1, -.005, 0) });
const wgLungeB = trunk(V(.45, .47, .03), 75, 30);
const wgLunge = mk(wgLungeB, WF, { ...planted(wgLungeB, 'L', V(1.12, .1, -.01), V(-1, 0, -.3)), ...planted(wgLungeB, 'R', V(1.06, .1, .16), V(-1, 0, .3)) }, PALMS_DOWN, .05, { R: V(0, -1, 0) });
const wgElbowB = trunk(V(.43, .47, .12), 84, 40); // low, but the back knee stays off the mat
const wgElbow = mk(wgElbowB, WF, { eL: V(.92, .14, -.02), wL: V(1.16, .1, -.02), fL: V(1.26, .095, -.02), ...planted(wgElbowB, 'R', V(1.06, .1, .2), V(-1, 0, .3)) }, PALMS_DOWN, .05, { R: V(0, -1, 0) });
const wgOpen = (() => { const q = turn(wgLunge, ['sL', 'sR', 'H'], wgLungeB.P, wgLungeB.C.clone().sub(wgLungeB.P), 70);
  const s = q.sL; return { ...q, eL: add(s, 0, .26, 0), wL: add(s, 0, .515, 0), fL: add(s, 0, .615, 0), pL: V(1, 0, 0),
    ...planted({ sR: q.sR }, 'R', V(1.06, .1, .16), V(-1, 0, .3)) }; })();
const wgBackB = trunk(V(.16, .63, .03), 112, 60);
const wgBack = mk(wgBackB, { ...flat('L', 1.05, -.12, 5), ...WB }, { ...planted(wgBackB, 'L', V(1.12, .1, -.01), V(-1, 0, -.3)), ...planted(wgBackB, 'R', V(1.06, .1, .16), V(-1, 0, .3)) }, PALMS_DOWN, .05, { L: V(1, 0, 0), R: V(0, -1, 0) });
const WG = [[0, wgStand], [.4, wgStand], [1.2, wgStep], [2.2, wgLunge], [2.8, wgLunge], [3.9, wgElbow], [4.7, wgElbow], [5.7, wgLunge], [6.9, wgOpen], [8.1, wgOpen],
  [9.3, wgLunge], [10.5, wgBack], [11.7, wgBack], [12.9, wgLunge], [13.5, wgLunge], [14.4, wgStep], [15.2, wgStand], [15.6, wgStand]];

export default {
  'bridge-march': { ...base, steady: 'all', pin: ['aL', 'aR', 'tL', 'tR'], name: 'Glute bridge march', cue: 'Hips up and level; lift one knee a little, then the other.', thumbT: 3.2, hands: 'flat',
    contact: ['torso', 'head', 'handL', 'handR'],
    keys: [[0, bDown], [.5, bDown], [1.8, bUp], [2.4, bUp], [3.2, bmR], [3.8, bUp], [4.6, bmL], [5.2, bUp], [6.0, bmR], [6.6, bUp], [7.4, bmL], [8.0, bUp], [9.3, bDown]] },
  'bird-dog-row': { ...base, side: 'L', view: 'side', steady: true, name: 'Bird dog row', cue: 'Right leg long, hips and shoulders level; row the elbow to the ribs.', thumbT: 2.7,
    contact: ['shinL', 'handR'], hands: { L: 'grip', R: 'flat' }, db: 'L',
    keys: [[0, bdTable], [.4, bdTable], [1.6, bdLong], [2.6, bdRow], [3.1, bdRow], [4.1, bdLong], [5.1, bdRow], [5.6, bdRow], [6.6, bdLong], [7.8, bdTable]] },
  'forearm-plank-drag': { ...base, name: 'Forearm plank dumbbell drag', cue: 'Feet wide, hips still; reach under and pull the weight across.', thumbT: 2.0, contact: FEET, hands: 'relax',
    touch: ['handL-handR', 'foreArmL-foreArmR', 'foreArmL-handR', 'handL-foreArmR', 'foreArmL-torso', 'foreArmR-torso', 'handL-torso', 'handR-torso', 'upArmL-torso', 'upArmR-torso',
      'foreArmL-upArmR', 'handL-upArmR', 'upArmL-handR', 'upArmL-foreArmR'], // the reaching arm brushes past the planted one
    props: [{ type: 'db', drag: [[1.0, 2.6, 'L'], [4.2, 5.8, 'R']] }],
    keys: [[0, fp], [.4, fp], [1.0, fpLReach], [1.3, fpLReach], [2.3, fpLDrag], [2.6, fpLDrag], [3.2, fp], [3.6, fp], [4.2, fpRReach], [4.5, fpRReach], [5.5, fpRDrag], [5.8, fpRDrag], [6.4, fp], [6.8, fp]] },
  'inchworm-to-plank': { flow: false, tempo: false, ...base, view: 'side', name: 'Inchworm to plank', cue: 'Fold down, knees soft; walk the hands out to a plank, then back.', thumbT: 5.5, contact: FEET, slideOk: FEET, hands: 'flat', // the heels roll up as the hands walk out
    limits: { hip: [-30, 165] }, keys: IW },
  // drawn with the left foot forward, played with the right (mirrored), so the usual camera sees the front leg and the arm opening
  'worlds-greatest-stretch': { tempo: false, ...base, side: 'R', name: 'World\u2019s greatest stretch', cue: 'Long lunge, elbow to the instep, open the arm to the ceiling, hips back.', thumbT: 7.5, contact: ['footL'], slideOk: ['footL'], hands: 'flat',
    touch: ['torso-thighR', 'upArmR-thighR', 'foreArmR-shinR', 'handR-footR', 'foreArmR-thighR', 'handR-thighR', 'handR-shinR', 'upArmR-shinR', 'torso-shinR', 'torso-foreArmR', 'head-foreArmR'],
    limits: { hip: [-180, 180] }, // the front hip folds right up, the chest beside the thigh; the bend measure wraps past 180°
    keys: WG.map(([t, p]) => [t, mirror(p)]) },
};
