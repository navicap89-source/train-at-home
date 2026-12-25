// Batch 1: moves lying on the back. Each clip is keyed by the move's id in data/moves.json,
// so a recorded motion can replace it later without touching anything else.
//
// Lying on the back: head toward -X, face up, feet toward +X; the character's left is -Z.
// Joint keys are explained in lab.js. Extra fields used by the clean-up and checks:
//   pin      joints held exactly where the pose puts them (heels on a chair)
//   props    kit placed against the body: chair, block (between the knees), band (round the thighs)
//   hands    flat | relax | grip | fist, or { L, R }
//   contact  body regions that should stay on the mat for the whole move (checked, not forced)
//   touch    pairs of body parts that are meant to touch (a hand holding a shin), so the overlap check skips them
import { V, mirror, pose, rollX, at } from '../kit.js';

const side = s => (s === 'L' ? -1 : 1);
const trunk = { P: V(0, .10, 0), C: V(-.5, .10, 0), H: V(-.72, .12, 0) };
// hips lifted: the shoulders and head stay where they were on the mat, so the hips travel a little toward the head
const hipX = (y, c = .12) => -.5 + Math.sqrt(.25 - (y - c) ** 2);
const trunkUp = (y, c = .12) => ({ P: V(hipX(y, c), y, 0), C: V(-.5, c, 0), H: V(-.72, c + .04, 0) });
const armsDown = { // long arms by the sides, palms on the mat
  sL: V(-.48, .10, -.18), eL: V(-.2, .05, -.22), wL: V(.06, .04, -.22), fL: V(.16, .03, -.22),
  sR: V(-.48, .10, .18), eR: V(-.2, .05, .22), wR: V(.06, .04, .22), fR: V(.16, .03, .22), pL: V(0, -1, 0), pR: V(0, -1, 0),
};
const armsUp = { // straight up over the shoulders, palms facing each other
  sL: V(-.48, .10, -.18), eL: V(-.48, .38, -.18), wL: V(-.48, .64, -.18), fL: V(-.48, .74, -.18),
  sR: V(-.48, .10, .18), eR: V(-.48, .38, .18), wR: V(-.48, .64, .18), fR: V(-.48, .74, .18), pL: V(0, 0, 1), pR: V(0, 0, -1),
};
const leg = (s, h, k, a, t) => ({ ['h' + s]: h, ['k' + s]: k, ['a' + s]: a, ['t' + s]: t });
const z = (s, v) => side(s) * v;
// knee up, foot flat on the mat
const legBent = (s, o = {}) => leg(s, V(o.hx ?? 0, o.hy ?? .10, z(s, .1)), V(o.kx ?? .21, o.ky ?? .49, z(s, o.kz ?? .11)), V(.42, .08, z(s, o.az ?? .12)), V(.58, .03, z(s, o.az ?? .12)));
// knee over the hip, shin level, foot relaxed
const legTable = s => leg(s, V(0, .10, z(s, .1)), V(0, .54, z(s, .1)), V(.46, .54, z(s, .1)), V(.52, .68, z(s, .1)));
// straight on the mat, toes up
const legFlat = s => leg(s, V(0, .10, z(s, .1)), V(.44, .09, z(s, .1)), V(.90, .07, z(s, .1)), V(.94, .21, z(s, .12)));
const bridgeDown = (o = {}) => ({ ...trunk, ...armsDown, ...legBent('L', o), ...legBent('R', o) });
const bridgeUp = (o = {}) => { const y = o.y ?? .33, hx = hipX(y); return { ...trunkUp(y), ...armsDown, ...legBent('L', { ...o, hx, hy: y, kx: .40, ky: .53 }), ...legBent('R', { ...o, hx, hy: y, kx: .40, ky: .53 }) }; };
const bridgeKeys = (d, u) => [[0, d], [.5, d], [1.8, u], [3.0, u], [4.3, d]];
const base = { frontDir: V(1, .15, 0), mat: true, view: 'angle' };

/* ---------- bridges ---------- */
// single leg: the free knee stays drawn toward the chest; it turns with the pelvis as the hips rise
const slbDown = { ...trunk, ...armsDown, ...legBent('L'), ...leg('R', V(0, .10, .1), V(-.22, .48, .12), V(.22, .60, .12), V(.34, .68, .12)) };
const slbUp = { ...trunkUp(.33), ...armsDown, ...legBent('L', { hx: hipX(.33), hy: .33, kx: .40, ky: .53 }), ...leg('R', V(hipX(.33), .33, .1), V(-.09, .77, .12), V(.36, .68, .12), V(.50, .70, .12)) };

// heels on a chair seat (about 45 cm): the heels are pinned, the knees follow
const feDown = { ...trunk, ...armsDown, ...leg('L', V(0, .10, -.1), V(.34, .58, -.11), V(.72, .50, -.12), V(.76, .65, -.12)), ...leg('R', V(0, .10, .1), V(.34, .58, .11), V(.72, .50, .12), V(.76, .65, .12)) };
const feUp = pose(feDown, { ...trunkUp(.44, .14), hL: V(hipX(.44, .14), .44, -.1), hR: V(hipX(.44, .14), .44, .1), kL: V(.27, .71, -.11), kR: V(.27, .71, .11) });

// frog pump: soles together, knees wide
const armsOut = pose(armsDown, { eL: V(-.24, .05, -.36), wL: V(-.02, .04, -.50), fL: V(.06, .03, -.56), eR: V(-.24, .05, .36), wR: V(-.02, .04, .50), fR: V(.06, .03, .56) });
const frogDown = { ...trunk, ...armsOut, ...leg('L', V(0, .10, -.1), V(.20, .25, -.46), V(.38, .07, -.05), V(.53, .04, -.09)), ...leg('R', V(0, .10, .1), V(.20, .25, .46), V(.38, .07, .05), V(.53, .04, .09)) };
const frogUp = pose(frogDown, { ...trunkUp(.30), hL: V(hipX(.30), .30, -.1), hR: V(hipX(.30), .30, .1), kL: V(.22, .38, -.46), kR: V(.22, .38, .46) });

/* ---------- dead bugs and crunches ---------- */
const bugTable = { ...trunk, ...armsUp, ...legTable('L'), ...legTable('R') };
const bugReach = pose(bugTable, { // right arm overhead, left leg long, both hovering just off the mat
  eR: V(-.76, .16, .18), wR: V(-1.02, .19, .18), fR: V(-1.12, .20, .18),
  ...leg('L', V(0, .10, -.1), V(.44, .15, -.1), V(.89, .21, -.1), V(.99, .29, -.1)),
});
const tapTable = { ...trunk, ...armsDown, ...legTable('L'), ...legTable('R') };
const tapL = pose(tapTable, leg('L', V(0, .10, -.1), V(.32, .40, -.1), V(.64, .07, -.1), V(.74, .19, -.1))); // knee stays bent, the heel lowers to touch

const rcStart = { ...trunk, ...armsDown, ...leg('L', V(0, .10, -.1), V(-.04, .54, -.1), V(.34, .28, -.1), V(.47, .24, -.1)), ...leg('R', V(0, .10, .1), V(-.04, .54, .1), V(.34, .28, .1), V(.47, .24, .1)) };
const rcEnd = pose(rcStart, { P: V(-.04, .20, 0), ...leg('L', V(-.04, .20, -.1), V(-.32, .54, -.1), V(.14, .54, -.1), V(.27, .50, -.1)), ...leg('R', V(-.04, .20, .1), V(-.32, .54, .1), V(.14, .54, .1), V(.27, .50, .1)) });

// hollow body: M is the middle of the back, so the upper back can curl while the low back stays down
const hbFlat = { ...trunk, M: V(-.25, .10, 0), ...armsDown, ...legFlat('L'), ...legFlat('R') };
const hbHold = { P: V(0, .10, 0), M: V(-.25, .12, 0), C: V(-.47, .22, 0), H: V(-.64, .32, 0),
  sL: V(-.45, .22, -.18), eL: V(-.19, .19, -.2), wL: V(.07, .16, -.2), fL: V(.17, .15, -.2), sR: V(-.45, .22, .18), eR: V(-.19, .19, .2), wR: V(.07, .16, .2), fR: V(.17, .15, .2),
  pL: V(0, -1, 0), pR: V(0, -1, 0), ...leg('L', V(0, .10, -.1), V(.42, .24, -.1), V(.86, .38, -.1), V(.99, .40, -.1)), ...leg('R', V(0, .10, .1), V(.42, .24, .1), V(.86, .38, .1), V(.99, .40, .1)) };

// pelvic tilt: from a small arch to the low back gently flat, the pelvis rocks a little
const ptArch = { ...trunk, M: V(-.25, .13, 0), ...armsDown, ...legBent('L'), ...legBent('R') };
const ptFlat = pose(ptArch, { P: V(0, .11, 0), M: V(-.25, .10, 0), hL: V(0, .11, -.1), hR: V(0, .11, .1), kL: V(.19, .50, -.11), kR: V(.19, .50, .11) });

/* ---------- stretches ---------- */
// figure 4: right ankle across the left knee, then the left thigh comes toward the chest, hands behind it
const f4Cross = { ...trunk, ...armsOut, ...legBent('L'), ...leg('R', V(0, .10, .1), V(.26, .36, .36), V(.17, .55, -.06), V(.17, .61, -.20)) };
const f4Pull = { ...trunk, ...leg('L', V(0, .10, -.1), V(-.19, .50, -.11), V(.27, .46, -.12), V(.37, .57, -.12)), ...leg('R', V(0, .10, .1), V(.05, .40, .37), V(-.15, .51, -.06), V(-.15, .57, -.20)),
  sL: V(-.48, .10, -.18), eL: V(-.29, .19, -.31), wL: V(-.10, .37, -.20), fL: V(-.06, .35, -.15),
  sR: V(-.48, .10, .18), eR: V(-.29, .25, .14), wR: V(-.09, .37, -.02), fR: V(-.05, .35, -.07), pL: V(.4, 0, .9), pR: V(.4, 0, -.9) };

// on the way in the hands lift over the knees first, then the right one threads through the gap between the legs
const f4Reach = pose(f4Cross, { eL: V(-.34, .30, -.26), wL: V(-.24, .52, -.18), fL: V(-.20, .56, -.14), eR: V(-.34, .32, .20), wR: V(-.22, .56, .06), fR: V(-.18, .58, .02), pL: V(.4, 0, .9), pR: V(.4, 0, -.9) });

// glute hug: one leg long on the mat, the other knee hugged toward the same shoulder
const ghFlat = { ...trunk, ...armsDown, ...legFlat('L'), ...legFlat('R') };
const ghHug = { ...trunk, ...legFlat('L'), ...leg('R', V(0, .10, .1), V(-.25, .46, .12), V(.20, .38, .12), V(.33, .33, .12)),
  sL: V(-.48, .10, -.18), eL: V(-.34, .25, -.13), wL: V(-.19, .47, .08), fL: V(-.14, .45, .13),
  sR: V(-.48, .10, .18), eR: V(-.33, .26, .27), wR: V(-.17, .50, .17), fR: V(-.11, .48, .13), pL: V(0, -1, 0), pR: V(0, -1, 0) };

// knees to chest, hands on the shins, rock gently side to side
const kcHug = { ...trunk, ...leg('L', V(0, .10, -.1), V(-.25, .46, -.12), V(.19, .34, -.12), V(.32, .30, -.12)), ...leg('R', V(0, .10, .1), V(-.25, .46, .12), V(.19, .34, .12), V(.32, .30, .12)),
  sL: V(-.48, .10, -.18), eL: V(-.31, .25, -.27), wL: V(-.14, .49, -.15), fL: V(-.09, .47, -.10),
  sR: V(-.48, .10, .18), eR: V(-.31, .25, .27), wR: V(-.14, .49, .15), fR: V(-.09, .47, .10), pL: V(0, -1, 0), pR: V(0, -1, 0) };

// floor angel: arms sweep along the mat from the thighs, out to a T, then overhead; palms up
const angelArms = (e, w, f) => ({ eL: V(e[0], e[1], -e[2]), wL: V(w[0], w[1], -w[2]), fL: V(f[0], f[1], -f[2]), eR: V(...e), wR: V(...w), fR: V(...f) });
const angelDown = { ...trunk, ...armsDown, pL: V(0, 1, 0), pR: V(0, 1, 0), ...angelArms([-.22, .06, .26], [.04, .05, .28], [.14, .05, .28]), ...legBent('L'), ...legBent('R') };
const angelT = pose(angelDown, angelArms([-.48, .07, .46], [-.48, .06, .72], [-.48, .06, .82]));
const angelUp = pose(angelDown, angelArms([-.70, .07, .36], [-.90, .06, .52], [-.98, .06, .58]));

// hamstring stretch: hands behind the raised thigh, then the knee straightens (softly)
const hsBent = { ...trunk, ...legBent('L'), ...leg('R', V(0, .10, .1), V(-.08, .53, .1), V(.38, .53, .1), V(.44, .67, .1)),
  sL: V(-.46, .13, -.16), eL: V(-.25, .25, -.22), wL: V(0, .32, .03), fL: V(.05, .36, .06),
  sR: V(-.46, .13, .16), eR: V(-.25, .25, .25), wR: V(0, .32, .17), fR: V(.05, .36, .14), pL: V(-1, 0, 0), pR: V(-1, 0, 0) };
const hsLong = pose(hsBent, { aR: V(-.06, .99, .1), tR: V(-.18, 1.02, .1) });

/* ---------- with a dumbbell in each hand ---------- */
const fpTop = { ...trunk, ...armsUp, eL: V(-.48, .37, -.20), wL: V(-.48, .63, -.20), fL: V(-.48, .73, -.20), eR: V(-.48, .37, .20), wR: V(-.48, .63, .20), fR: V(-.48, .73, .20), ...legBent('L'), ...legBent('R') };
const fpLow = pose(fpTop, { eL: V(-.30, .07, -.40), wL: V(-.30, .33, -.40), fL: V(-.30, .43, -.40), eR: V(-.30, .07, .40), wR: V(-.30, .33, .40), fR: V(-.30, .43, .40) });

const HUG = ['handL-shinR', 'handR-shinR', 'foreArmL-shinR', 'foreArmR-shinR', 'handL-thighR', 'handR-thighR'];
export default {
  'single-leg-bridge': { ...base, name: 'Single-leg glute bridge', cue: 'Keep your belt line level and drive the planted heel down.', thumbT: 2.4, hands: 'flat',
    contact: ['torso', 'head', 'footL', 'handL', 'handR'], keys: bridgeKeys(slbDown, slbUp) },
  'feet-elevated-bridge': { ...base, name: 'Feet-elevated glute bridge', cue: 'Heels on the chair, drive the hips up in one straight line.', thumbT: 2.4, hands: 'flat',
    pin: ['aL', 'aR', 'tL', 'tR'], props: [{ type: 'chair', dx: .1 }], contact: ['torso', 'head', 'handL', 'handR'], keys: bridgeKeys(feDown, feUp) },
  'frog-pump': { ...base, name: 'Frog pump', cue: 'Soles together, knees wide – squeeze the glutes to lift.', thumbT: 2.4, hands: 'flat',
    contact: ['torso', 'head', 'footL', 'footR', 'handL', 'handR'], keys: bridgeKeys(frogDown, frogUp) },
  'block-squeeze-bridge': { ...base, name: 'Block-squeeze glute bridge', cue: 'Squeeze the block the whole time as you lift.', thumbT: 2.4, hands: 'flat',
    props: [{ type: 'block' }], contact: ['torso', 'head', 'footL', 'footR', 'handL', 'handR'], keys: bridgeKeys(bridgeDown(), bridgeUp()) },
  'band-glute-bridge': { ...base, name: 'Banded glute bridge', cue: 'Press the knees out into the band as you lift.', thumbT: 2.4, hands: 'flat',
    props: [{ type: 'band', at: .82 }], contact: ['torso', 'head', 'footL', 'footR', 'handL', 'handR'], keys: bridgeKeys(bridgeDown({ kz: .15, az: .11 }), bridgeUp({ kz: .15, az: .11 })) },
  'dead-bug': { tempo: false, ...base, name: 'Dead bug', cue: 'Low back stays heavy – reach the opposite arm and leg long and low.', thumbT: 2.4, hands: 'relax',
    contact: ['torso', 'head'], keys: [[0, bugTable], [.4, bugTable], [2.0, bugReach], [2.8, bugReach], [4.4, bugTable], [4.8, bugTable], [6.4, mirror(bugReach)], [7.2, mirror(bugReach)], [8.8, bugTable]] },
  'dead-bug-heel-tap': { ...base, name: 'Dead bug heel tap', cue: 'Keep the knee bent and lower the heel to tap the mat.', thumbT: 1.8, hands: 'flat',
    contact: ['torso', 'head', 'handL', 'handR'], keys: [[0, tapTable], [.4, tapTable], [1.6, tapL], [1.9, tapL], [3.1, tapTable], [3.4, tapTable], [4.6, mirror(tapL)], [4.9, mirror(tapL)], [6.1, tapTable]] },
  'reverse-crunch': { ...base, name: 'Reverse crunch', cue: 'Curl the pelvis up off the mat – slow on the way down.', thumbT: 1.8, hands: 'flat',
    contact: ['torso', 'head', 'handL', 'handR'], keys: [[0, rcStart], [.4, rcStart], [1.6, rcEnd], [2.0, rcEnd], [3.4, rcStart]] },
  'hollow-body-hold': { ...base, name: 'Hollow body hold', cue: 'Low back pressed down, shoulders and legs just off the mat.', thumbT: 4.0, hands: 'relax',
    contact: ['torso'], keys: [[0, hbFlat], [.6, hbFlat], [2.2, hbHold], [6.2, hbHold], [7.8, hbFlat]] },
  'supine-pelvic-tilt': { ...base, view: 'side', name: 'Pelvic tilt', cue: 'Gently flatten the low back into the mat, then let it ease off.', thumbT: 3.0, hands: 'flat',
    contact: ['torso', 'head', 'footL', 'footR', 'handL', 'handR'], keys: [[0, ptArch], [.5, ptArch], [2.5, ptFlat], [4.0, ptFlat], [6.0, ptArch]] },
  'figure-4-stretch': { ...base, side: 'R', name: 'Supine figure-4 stretch', cue: 'Ankle over the knee, draw the thigh in gently.', thumbT: 4.0, hands: 'grip',
    contact: ['torso', 'head'], touch: ['shinL-shinR', 'shinR-thighL', 'footR-thighL', 'footR-shinL', 'handL-thighL', 'handR-thighL', 'foreArmR-thighL', 'handR-shinR', 'foreArmR-shinR', 'handR-footR'],
    keys: [[0, f4Cross], [.6, f4Cross], [1.6, f4Reach], [2.8, f4Pull], [6.8, f4Pull], [7.8, f4Reach], [8.8, f4Cross]] },
  'lying-glute-hug': { ...base, side: 'R', name: 'Lying knee hug', cue: 'Draw the knee softly toward the same shoulder.', thumbT: 4.0, hands: 'grip',
    contact: ['torso', 'head'], touch: [...HUG, 'handL-handR', 'foreArmL-thighL', 'foreArmR-thighR', 'foreArmL-thighR', 'foreArmR-thighL', 'handL-shinL', 'handR-shinL', 'foreArmL-shinL', 'foreArmR-shinL', 'handL-thighL', 'handR-thighL'],
    keys: [[0, ghFlat], [.5, ghFlat], [2.5, ghHug], [6.0, ghHug], [8.0, ghFlat], [8.4, ghFlat], [10.4, mirror(ghHug)], [13.9, mirror(ghHug)], [15.9, ghFlat]] },
  'knees-to-chest-rock': { ...base, name: 'Knees-to-chest rock', cue: 'Hold the shins and rock gently side to side.', thumbT: .1, hands: 'grip',
    contact: ['torso'], touch: [...HUG, 'foreArmL-thighL', 'foreArmR-thighR', 'handL-shinL', 'handR-shinL', 'foreArmL-shinL', 'foreArmR-shinL', 'handL-thighL', 'handR-thighL', 'thighL-thighR', 'shinL-shinR'],
    keys: [[0, kcHug], [1.4, rollX(kcHug, 10)], [2.8, kcHug], [4.2, rollX(kcHug, -10)], [5.6, kcHug]] },
  'floor-angel': { ...base, view: 'top', name: 'Floor angel', cue: 'Slide the arms along the mat, palms up, ribs down.', thumbT: 2.2, hands: 'flat',
    contact: ['torso', 'head', 'handL', 'handR'], slideOk: ['handL', 'handR'], keys: [[0, angelDown], [.4, angelDown], [2.2, angelT], [3.8, angelUp], [4.6, angelUp], [6.2, angelT], [8.0, angelDown]] },
  'supine-hamstring-stretch': { ...base, side: 'R', name: 'Supine hamstring stretch', cue: 'Hold behind the thigh and straighten the knee until you feel a gentle stretch.', thumbT: 4.0, hands: 'grip',
    contact: ['torso', 'head', 'footL'], touch: ['handL-thighR', 'handR-thighR', 'foreArmL-thighR', 'foreArmR-thighR'],
    keys: [[0, hsBent], [.6, hsBent], [2.6, hsLong], [6.6, hsLong], [8.6, hsBent]] },
  'db-floor-press': { ...base, name: 'Dumbbell floor press', cue: 'Lower until the upper arms touch the floor, then press straight up.', thumbT: 2.6, hands: 'grip', db: true,
    contact: ['torso', 'head', 'footL', 'footR'], keys: [[0, fpTop], [.5, fpTop], [2.4, fpLow], [2.8, fpLow], [4.0, fpTop]] },
};
export { trunk as SUPINE, armsDown, armsUp, leg, legBent, legTable, legFlat, hipX, bridgeDown, bridgeUp };
