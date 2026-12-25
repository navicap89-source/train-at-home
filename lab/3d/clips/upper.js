// Batch 4: standing upper body and loaded carries – presses, curls, rows, reverse flys, swings, holds and carries.
// Each clip is keyed by the move's id in data/moves.json. Poses are built with the helpers in standing.js
// (facing +X, the character's left is -Z, the floor is y = 0). Carries walk on the spot: no contacts are named,
// so each frame rests on whichever foot is down.
import { V, pose } from '../kit.js';
import { trunk, flat, lifted, legs, arm, both, hang, chest, horns, kbRack, mk, PALMS_IN } from './standing.js';

const base = { frontDir: V(1, .15, 0), mat: true, view: 'angle' };
const FEET = ['footL', 'footR'], HIP = { ...flat('L', 0, -.1, 5), ...flat('R', 0, .1, 5) };
const side = s => s === 'L' ? -1 : 1;
// an arm set joint by joint: shoulder offset to the elbow, then elbow offset to the wrist; fingers carry on (or along fd)
const limb = (b, s, de, dw, fd) => { const e = b['s' + s].clone().add(de), w = e.clone().add(dw); return { ['e' + s]: e, ['w' + s]: w, ['f' + s]: w.clone().add((fd || dw).clone().normalize().multiplyScalar(.1)) }; };
const UP = V(0, 1, 0), DOWN = V(0, -1, 0);
const stB = trunk(V(0, .97, 0), 0);

/* ---------- presses ---------- */
// dumbbells at the shoulders, palms facing in, elbows under the wrists; press straight up, biceps by the ears
const atShoulders = b => both(b, b.sL.clone().add(V(.08, .12, -.1)), b.sR.clone().add(V(.08, .12, .1)), V(.3, -1, -.5), V(.3, -1, .5), UP);
const overhead = b => both(b, b.sL.clone().add(V(.02, .5, .05)), b.sR.clone().add(V(.02, .5, -.05)), V(0, 0, -1), V(0, 0, 1), UP);
const pressBot = mk(stB, HIP, atShoulders(stB)), pressTop = mk(stB, HIP, overhead(stB));
// Arnold press: starts with the palms facing the chest, elbows in front; the palms turn out on the way up
const arnBot = mk(stB, HIP, both(stB, stB.sL.clone().add(V(.13, .02, .1)), stB.sR.clone().add(V(.13, .02, -.1)), V(1, -1, 0), V(1, -1, 0), UP), { pL: V(-1, 0, 0), pR: V(-1, 0, 0) });
const arnMid = mk(stB, HIP, atShoulders(stB), { pL: V(1, 0, 0), pR: V(1, 0, 0) }), arnTop = mk(stB, HIP, overhead(stB), { pL: V(1, 0, 0), pR: V(1, 0, 0) });

/* ---------- curls ---------- */
// elbows stay by the ribs; the forearm swings up until the dumbbell is near the shoulder
const curlDown = b => both(b, b.sL.clone().add(V(.03, -.5, -.03)), b.sR.clone().add(V(.03, -.5, .03)), V(-1, 0, 0), V(-1, 0, 0), DOWN);
const curlUp = b => ({ ...limb(b, 'L', V(.03, -.258, -.01), V(.17, .19, 0)), ...limb(b, 'R', V(.03, -.258, .01), V(.17, .19, 0)) });
const curlMid = b => ({ ...limb(b, 'L', V(.02, -.259, -.01), V(.255, 0, 0)), ...limb(b, 'R', V(.02, -.259, .01), V(.255, 0, 0)) });
const curlBot = mk(stB, HIP, curlDown(stB), { pL: V(1, 0, 0), pR: V(1, 0, 0) });
const curlHalf = mk(stB, HIP, curlMid(stB), { pL: V(0, 1, 0), pR: V(0, 1, 0) });
const curlTop = mk(stB, HIP, curlUp(stB), { pL: V(-.75, .66, 0), pR: V(-.75, .66, 0) });
const hamBot = mk(stB, HIP, curlDown(stB)), hamHalf = mk(stB, HIP, curlMid(stB)), hamTop = mk(stB, HIP, curlUp(stB));

/* ---------- rows and flys (hinged) ---------- */
const rowB = trunk(V(-.14, .9, 0), 48, 30);
const rowHang = both(rowB, rowB.sL.clone().add(V(.08, -.49, .02)), rowB.sR.clone().add(V(.08, -.49, -.02)), V(-1, 0, -.4), V(-1, 0, .4));
const rowPull = { ...limb(rowB, 'L', V(-.2, -.16, -.05), V(.02, -.255, 0)), ...limb(rowB, 'R', V(-.2, -.16, .05), V(.02, -.255, 0)) };
const rowBot = mk(rowB, HIP, rowHang, PALMS_IN, .15), rowTop = mk(rowB, HIP, rowPull, PALMS_IN, .15);
// reverse fly: trunk nearly level, light dumbbells under the chest sweep out wide on soft elbows
const flyB = trunk(V(-.22, .86, 0), 74, 40);
const flyIn = both(flyB, flyB.sL.clone().add(V(.02, -.48, .06)), flyB.sR.clone().add(V(.02, -.48, -.06)), V(0, 0, -1), V(0, 0, 1));
const flyOut = both(flyB, flyB.sL.clone().add(V(-.02, -.1, -.47)), flyB.sR.clone().add(V(-.02, -.1, .47)), V(-.2, 1, 0), V(-.2, 1, 0));
const flyBot = mk(flyB, HIP, flyIn, PALMS_IN, .15), flyTop = mk(flyB, HIP, flyOut, { pL: V(0, -1, 0), pR: V(0, -1, 0) }, .15);
// gorilla row: wide stance over two kettlebells, deep hinge; the left hand presses on its bell while the right rows to the hip
const WIDE = { ...flat('L', 0, -.3, 20), ...flat('R', 0, .3, 20) };
const goB = trunk(V(-.28, .68, 0), 80, 50);
const onBell = s => arm(goB, s, V(.22, .25, side(s) * .1), V(0, 0, side(s)));
const goBot = mk(goB, WIDE, { ...onBell('L'), ...onBell('R') }, PALMS_IN, .5);
const goTop = mk(goB, WIDE, { ...onBell('L'), ...limb(goB, 'R', V(-.24, .08, .06), V(.02, -.255, 0)) }, PALMS_IN, .5);

/* ---------- single-arm swing ---------- */
const SW = { ...flat('L', 0, -.2, 12), ...flat('R', 0, .2, 12) };
const swHikeB = trunk(V(-.24, .74, 0), 58, 40), swTopB = trunk(V(0, .97, 0), -2, 5);
const s1Hike = mk(swHikeB, SW, { ...arm(swHikeB, 'R', V(-.06, .56, .01), V(1, 0, .2)), ...arm(swHikeB, 'L', V(.02, .6, -.26), V(1, 0, -.3)) }, PALMS_IN, .3);
const s1Top = mk(swTopB, SW, { ...arm(swTopB, 'R', V(.45, 1.27, .08), V(0, -1, .2)), ...arm(swTopB, 'L', V(.42, 1.22, -.12), V(0, -1, -.2)) }, { pL: V(0, -.3, 1), pR: V(0, -.3, -1) }, .3);

/* ---------- holds and carries (walking on the spot) ---------- */
// one step: the foot peels up heel first and comes down where it was; the pelvis drifts a little over the standing foot
const step = (s, armsOf, high) => {
  const b = trunk(V(0, .96, -side(s) * .02), 0), up = high ? lifted(s, V(.4, .5, side(s) * .1), V(.53, .44, side(s) * .1)) : lifted(s, V(.06, .17, side(s) * .1), V(.19, .08, side(s) * .1));
  const o = s === 'L' ? 'R' : 'L';
  return mk(b, { ...up, ...flat(o, 0, side(o) * .1, 5) }, armsOf(b));
};
const stand = armsOf => mk(stB, HIP, armsOf(stB));
const walk = (armsOf, k = 1) => { const A = stand(armsOf), L = step('L', armsOf), Rr = step('R', armsOf);
  return [[0, A], [.5 * k, L], [1 * k, A], [1.5 * k, Rr], [2 * k, A]]; };
const free = (b, s) => arm(b, s, b['s' + s].clone().add(V(.03, -.5, side(s) * .04)), V(-1, 0, side(s) * .3)); // hanging, a little out
const twoHang = b => hang(b);
const suitcase = b => ({ ...free(b, 'L'), ...free(b, 'R') });
const goblet = b => ({ ...horns(b, 0), ...PALMS_IN }); // the bell by its horns
const racked = b => ({ ...kbRack(b, 0), ...free(b, 'L') }); // the free arm just hangs while walking
const overR = b => ({ ...free(b, 'L'), ...arm(b, 'R', b.sR.clone().add(V(.02, .51, -.03)), V(0, 0, 1), UP) });
const RACK_PALMS = { pL: V(0, 0, 1), pR: V(-1, 0, 0) };
const withPalms = (keys, palms) => keys.map(([t, p]) => [t, { ...p, ...palms }]);

// farmer hold: standing still; the shoulders draw slightly back and down as the grip tightens
const holdA = stand(twoHang), holdB = pose(holdA, { sL: holdA.sL.clone().add(V(-.015, -.01, 0)), sR: holdA.sR.clone().add(V(-.015, -.01, 0)), C: holdA.C.clone().add(V(0, .008, 0)) });
// suitcase march: the knee comes up to hip height and pauses, the shoulders stay level
const marchKeys = armsOf => { const A = stand(armsOf), L = step('L', armsOf, true), Rr = step('R', armsOf, true);
  return [[0, A], [.3, A], [1.0, L], [1.5, L], [2.2, A], [2.5, A], [3.2, Rr], [3.7, Rr], [4.4, A]]; };

const loop = (a, b, t1, t2, t3, t4) => [[0, a], [t1, a], [t2, b], [t3, b], [t4, a]];
export default {
  /* presses */
  'db-overhead-press': { ...base, name: 'Dumbbell overhead press', cue: 'Glutes tight, ribs down; press straight up, biceps by the ears.', thumbT: 1.6, contact: FEET, hands: 'grip', db: true,
    keys: loop(pressBot, pressTop, .4, 1.4, 1.7, 3.2) },
  'arnold-press': { ...base, name: 'Arnold press', cue: 'Palms face you at the bottom and turn out as you press.', thumbT: 1.3, contact: FEET, hands: 'grip', db: true,
    keys: [[0, arnBot], [.4, arnBot], [1.1, arnMid], [1.8, arnTop], [2.1, arnTop], [2.8, arnMid], [3.5, arnBot]] },
  /* curls */
  'db-bicep-curl': { ...base, name: 'Dumbbell biceps curl', cue: 'Elbows pinned by the ribs; curl up, lower all the way slowly.', thumbT: 1.0, contact: FEET, hands: 'grip', db: true,
    touch: ['upArmL-torso', 'upArmR-torso'], keys: [[0, curlBot], [.4, curlBot], [.9, curlHalf], [1.4, curlTop], [1.7, curlTop], [2.5, curlHalf], [3.3, curlBot]] },
  'hammer-curl': { ...base, name: 'Hammer curl', cue: 'Thumbs forward, wrists straight; three seconds down.', thumbT: 1.0, contact: FEET, hands: 'grip', db: true,
    touch: ['upArmL-torso', 'upArmR-torso'], keys: [[0, hamBot], [.4, hamBot], [.9, hamHalf], [1.4, hamTop], [1.7, hamTop], [2.7, hamHalf], [3.7, hamBot]] },
  /* rows and flys */
  'bent-over-db-row': { ...base, view: 'side', name: 'Bent-over dumbbell row', cue: 'Hinge, spine rigid; row the dumbbells toward the hips.', thumbT: 1.4, contact: FEET, hands: 'grip', db: true,
    touch: ['upArmL-torso', 'upArmR-torso', 'foreArmL-torso', 'foreArmR-torso'], keys: loop(rowBot, rowTop, .4, 1.2, 1.5, 2.6) },
  'bent-over-reverse-fly': { ...base, name: 'Bent-over reverse fly', cue: 'Soft elbows, sweep the arms wide, squeeze the shoulder blades.', thumbT: 1.4, contact: FEET, hands: 'grip', db: true,
    keys: loop(flyBot, flyTop, .4, 1.3, 1.6, 2.8) },
  'gorilla-row': { ...base, view: 'side', limits: { hip: [-30, 158] }, // a deep hinge with the bells on the floor between the feet
    name: 'Gorilla row', cue: 'Press the other hand into its bell; row the working bell to the hip.', thumbT: 1.4, contact: FEET, hands: 'grip', side: 'R',
    props: [{ type: 'kb', hand: 'L' }, { type: 'kb', hand: 'R' }], touch: ['upArmR-torso', 'foreArmR-torso', 'upArmL-thighL', 'upArmR-thighR', 'foreArmL-thighL', 'handL-thighL', 'foreArmR-thighR', 'handR-thighR'], keys: loop(goBot, goTop, .4, 1.3, 1.6, 2.6) },
  'single-arm-kb-swing': { tempo: false, ...base, view: 'side', name: 'Single-arm kettlebell swing', cue: 'Shoulders square; the free arm mirrors, the hips snap.', thumbT: .65, contact: FEET, hands: { L: 'relax', R: 'grip' }, side: 'R',
    props: [{ type: 'kb', hand: 'R' }], touch: ['foreArmR-thighR', 'handR-thighR', 'foreArmR-thighL', 'handR-thighL', 'foreArmL-thighL', 'handL-thighL'],
    keys: [[0, s1Hike], [.55, s1Top], [.75, s1Top], [1.3, s1Hike]] },
  /* holds and carries */
  'db-farmer-hold': { ...base, name: 'Dumbbell farmer hold', cue: 'Crush the handles, shoulders slightly back; breathe and hold.', thumbT: 1.5, contact: FEET, hands: 'grip', db: true,
    keys: [[0, holdA], [1.5, holdB], [3, holdA]] },
  'farmer-carry': { ...base, name: 'Farmer carry', cue: 'Tall, shoulders packed; slow quiet steps (walk the room, or on the spot).', thumbT: .5, hands: 'grip', db: true, keys: walk(twoHang, 1.2) },
  'suitcase-carry': { ...base, name: 'Suitcase carry', cue: 'One weight, shoulders level; don\u2019t lean away from it.', thumbT: .6, hands: { L: 'relax', R: 'grip' }, db: 'R', side: 'R', keys: walk(suitcase, 1.2) },
  'goblet-carry': { ...base, name: 'Goblet carry', cue: 'Bell tight to the chest, elbows down, ribs over hips.', thumbT: .6, hands: 'grip',
    props: [{ type: 'kb', hand: 'both', hold: 'goblet' }], touch: ['handL-handR', 'foreArmL-foreArmR', 'foreArmL-handR', 'handL-foreArmR'], keys: walk(goblet, 1.2) },
  'kb-rack-carry': { ...base, name: 'Kettlebell rack carry', cue: 'Bell in the rack, wrist straight; stand tall, don\u2019t tilt.', thumbT: .6, hands: { L: 'relax', R: 'grip' }, side: 'R',
    props: [{ type: 'kb', hand: 'R', hold: 'rack' }], keys: withPalms(walk(racked, 1.2), RACK_PALMS) },
  'overhead-db-carry': { ...base, name: 'Overhead carry', cue: 'Elbow locked, biceps by the ear, ribs down; walk smoothly.', thumbT: .6, hands: { L: 'relax', R: 'grip' }, db: 'R', side: 'R',
    keys: walk(overR, 1.2) },
  'suitcase-march': { ...base, name: 'Suitcase march', cue: 'Knee up to hip height, pause; shoulders stay level.', thumbT: 1.3, hands: { L: 'relax', R: 'grip' }, db: 'R', side: 'R',
    keys: marchKeys(suitcase) },
};
