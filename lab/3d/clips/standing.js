// Batch 3: standing lower body – squats, hinges and lunges, with bodyweight, dumbbells or a kettlebell.
// Each clip is keyed by the move's id in data/moves.json.
//
// Facing +X, the character's left is -Z, the floor is y = 0 (fields as in floor-back.js and kneeling.js).
// Knees and elbows are placed by the reference limb lengths (thigh .45, shin .47, upper arm .26, forearm .255),
// so a pose is reachable as written; fitPose then fits it to each body.
//   side     the side the clip works ('L': the left leg is the working one); per-side timers mirror it
//   db       true: the rig's dumbbell in each hand; 'R' or 'L': one
//   props    kb or db held in one hand or 'both'; hold 'goblet' (at the chest) or 'rack' (on the back of the forearm)
import { V, pose } from '../kit.js';

const base = { frontDir: V(1, .15, 0), mat: true, view: 'angle' };
const FEET = ['footL', 'footR'], R = Math.PI / 180, T = .45, S = .47, U = .26, F = .255;
const side = s => s === 'L' ? -1 : 1;

// the joint between a and b (lengths l1, l2), bent toward pole
const ik = (a, b, l1, l2, pole) => {
  const d = b.clone().sub(a), L = Math.min(Math.max(d.length(), 1e-4), l1 + l2 - 1e-4), u = d.clone().normalize();
  const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  const pp = pole.clone().sub(u.clone().multiplyScalar(pole.dot(u))).normalize();
  return a.clone().add(u.multiplyScalar(x)).add(pp.multiplyScalar(h));
};
const dir = deg => V(Math.sin(deg * R), Math.cos(deg * R), 0); // forward lean from upright, in the side plane

// pelvis P, the trunk leaning forward by lean degrees, the head tipped up by look degrees from the trunk line
function trunk(P, lean, look = -6, turn = 0) {
  const d = dir(lean), C = P.clone().add(d.clone().multiplyScalar(.5)), H = C.clone().add(dir(lean - look).multiplyScalar(.2));
  const sh = C.clone().sub(d.clone().multiplyScalar(.03)), tz = Math.cos(turn * R), tx = Math.sin(turn * R);
  return { P, C, H, hL: P.clone().add(V(0, 0, -.1)), hR: P.clone().add(V(0, 0, .1)),
    sL: sh.clone().add(V(.18 * tx, 0, -.18 * tz)), sR: sh.clone().add(V(-.18 * tx, 0, .18 * tz)) };
}
// a foot flat at (x, z), toes turned out by out degrees; or up on the toes (heel lifted, toes at x + .13)
const flat = (s, x, z, out = 12) => ({ ['a' + s]: V(x, .08, z), ['t' + s]: V(x + .15 * Math.cos(out * R), .02, z + side(s) * .15 * Math.sin(out * R)) });
const toes = (s, x, z) => ({ ['a' + s]: V(x - .1, .15, z), ['t' + s]: V(x + .04, .02, z) });
const lifted = (s, a, t) => ({ ['a' + s]: a, ['t' + s]: t });
// knees from hips to ankles, bending the way the toes point (and out a little)
function legs(b, f, out = .25, pole = {}) {
  const o = {};
  for (const s of ['L', 'R']) {
    const a = f['a' + s], t = f['t' + s], fwd = t.clone().sub(a).setY(0).normalize();
    o['k' + s] = ik(b['h' + s], a, T, S, pole[s] || fwd.add(V(0, 0, side(s) * out)));
    o['a' + s] = a; o['t' + s] = t;
  }
  return o;
}
// an arm from its shoulder to the wrist w, the elbow toward pole; fingers carry on from the forearm (or along fd)
function arm(b, s, w, pole, fd) {
  const sh = b['s' + s], e = ik(sh, w, U, F, pole), f = w.clone().add((fd || w.clone().sub(e)).clone().normalize().multiplyScalar(.1));
  return { ['e' + s]: e, ['w' + s]: w, ['f' + s]: f };
}
const both = (b, wl, wr, pl, pr, fd) => ({ ...arm(b, 'L', wl, pl, fd), ...arm(b, 'R', wr, pr, fd) });
const hang = (b, dx = .03, dz = -.06) => both(b, b.sL.clone().add(V(dx, -.5, .02 + dz)), b.sR.clone().add(V(dx, -.5, -.02 - dz)), V(-1, 0, -.3), V(-1, 0, .3)); // beside the thighs
const reach = b => both(b, b.sL.clone().add(V(.5, 0, .04)), b.sR.clone().add(V(.5, 0, -.04)), V(0, -1, -.3), V(0, -1, .3)); // straight forward
// hands together in front of the chest (a goblet hold, or clasped)
// a kettlebell held by its horns at the chest: palms facing, thumbs up, the fingers pointing forward round the two sides of the handle
// (wrists about 20 cm apart, so the palms sit on the horns 15 cm apart); elbows down
export function horns(b, lean, out = .13, down = .14) {
  const d = dir(lean), fwd = V(d.y, -d.x, 0), g = b.C.clone().add(fwd.clone().multiplyScalar(out)).add(d.clone().multiplyScalar(-down));
  return both(b, g.clone().add(V(0, 0, -.1)), g.clone().add(V(0, 0, .1)), V(0, -1, -.6), V(0, -1, .6), fwd);
}
function chest(b, lean, gap = .05, out = .14, down = .14) {
  const d = dir(lean), fwd = V(d.y, -d.x, 0), g = b.C.clone().add(fwd.multiplyScalar(out)).add(d.clone().multiplyScalar(-down));
  return both(b, g.clone().add(V(0, 0, -gap)), g.clone().add(V(0, 0, gap)), V(0, -1, -.6), V(0, -1, .6), d);
}
const PALMS_IN = { pL: V(0, 0, 1), pR: V(0, 0, -1) }, PALMS_BACK = { pL: V(-1, 0, 0), pR: V(-1, 0, 0) }, PALMS_DOWN = { pL: V(0, -1, 0), pR: V(0, -1, 0) };
const mk = (b, f, arms, palms = PALMS_IN, out, pole) => ({ ...b, ...legs(b, f, out, pole), ...arms, ...palms });

/* ---------- squats ---------- */
const SQ = { ...flat('L', 0, -.15, 15), ...flat('R', 0, .15, 15) };
const sqTopB = trunk(V(0, .97, 0), 0), sqBotB = trunk(V(-.2, .53, 0), 38, 25);
const squatTop = mk(sqTopB, SQ, hang(sqTopB)), squatBottom = mk(sqBotB, SQ, reach(sqBotB), PALMS_DOWN);
const clasp = b => chest(b, b === sqBotB ? 38 : 0, .03, .16, .12);
const tempoTop = mk(sqTopB, SQ, clasp(sqTopB)), tempoBottom = mk(sqBotB, SQ, clasp(sqBotB));
// goblet: the bell (or the top end of a dumbbell) at the breastbone, elbows down; at the bottom the elbows sit inside the knees
const gobTop = mk(sqTopB, SQ, chest(sqTopB, 0, .06, .13, .14)), gobBottom = mk(sqBotB, SQ, chest(sqBotB, 38, .06, .13, .14));
const kbGobTop = mk(sqTopB, SQ, horns(sqTopB, 0), PALMS_IN), kbGobBottom = mk(sqBotB, SQ, horns(sqBotB, 38), PALMS_IN);
// front rack: a dumbbell on each shoulder, elbows forward and high; the trunk stays more upright
const frBotB = trunk(V(-.16, .52, 0), 26, 20);
const rack = (b, lean) => { const d = dir(lean), fwd = V(d.y, -d.x, 0);
  return both(b, b.sL.clone().add(fwd.clone().multiplyScalar(.1)).add(d.clone().multiplyScalar(.02)).add(V(0, 0, .06)),
    b.sR.clone().add(fwd.clone().multiplyScalar(.1)).add(d.clone().multiplyScalar(.02)).add(V(0, 0, -.06)), fwd.clone().add(V(0, -.3, -.2)), fwd.clone().add(V(0, -.3, .2)), d); };
const frontTop = mk(sqTopB, SQ, rack(sqTopB, 0)), frontBottom = mk(frBotB, SQ, rack(frBotB, 26));
// single kettlebell in the right front rack: fist under the chin, the free arm out a little for balance
const kbRack = (b, lean) => { const d = dir(lean), fwd = V(d.y, -d.x, 0), w = b.C.clone().add(fwd.clone().multiplyScalar(.13)).add(d.clone().multiplyScalar(.04)).add(V(0, 0, .07));
  return { ...arm(b, 'R', w, V(0, -1, .5), d), ...arm(b, 'L', b.sL.clone().add(V(.2, -.36, -.2)), V(-.5, -1, -.5)) }; };
const kbRackTop = mk(sqTopB, SQ, kbRack(sqTopB, 0), { pL: V(0, 0, 1), pR: V(-1, 0, 0) }), kbRackBottom = mk(frBotB, SQ, kbRack(frBotB, 26), { pL: V(0, 0, 1), pR: V(-1, 0, 0) });

/* ---------- hinges ---------- */
const DL = { ...flat('L', 0, -.2, 12), ...flat('R', 0, .2, 12) };
const dlTopB = trunk(V(0, .97, 0), 0), dlBotB = trunk(V(-.3, .56, 0), 62, 40);
const bellHands = (b, x, y) => both(b, V(x, y, -.045), V(x, y, .045), V(-1, 0, -.4), V(-1, 0, .4), V(0, -1, 0));
// overhand on the bell's handle: palms toward the body, knuckles forward, the hands side by side; at the top the arms angle forward a little so the bell clears the thighs
const kbDlTop = mk(dlTopB, DL, bellHands(dlTopB, .22, .76), PALMS_BACK, .3), kbDlBottom = mk(dlBotB, DL, bellHands(dlBotB, .1, .25), PALMS_BACK, .3);
// sumo: wide stance, toes out, knees pushed out over the toes, chest higher
const SUMO = { ...flat('L', 0, -.34, 30), ...flat('R', 0, .34, 30) };
const suTopB = trunk(V(0, .93, 0), 0), suBotB = trunk(V(-.12, .44, 0), 36, 25);
const sumoTop = mk(suTopB, SUMO, bellHands(suTopB, .2, .74), PALMS_BACK, .35), sumoBottom = mk(suBotB, SUMO, bellHands(suBotB, .06, .25), PALMS_BACK, .35);
// staggered-stance RDL: left foot flat in front, right foot back on its toes as a kickstand; a dumbbell in each hand
const STAG = { ...flat('L', .06, -.1, 5), ...toes('R', -.24, .12) };
const stTopB = trunk(V(-.04, .96, 0), 0), stBotB = trunk(V(-.2, .9, 0), 68, 40);
const stagTop = mk(stTopB, STAG, hang(stTopB), PALMS_IN, .05), stagBottom = mk(stBotB, STAG, hang(stBotB, .02, -.04), PALMS_IN, .05);
// single-leg RDL: stand on the left leg, the right leg reaches straight back as the trunk tips forward; dumbbell in the right hand
const slTopB = trunk(V(0, .97, 0), 0), slBotB = trunk(V(-.04, .92, 0), 82, 45);
const slFoot = (b, back) => { const h = b.hR, a = back ? h.clone().add(V(-.88, -.16, .01)) : V(-.12, .16, .12); return lifted('R', a, back ? a.clone().add(V(.02, -.14, 0)) : a.clone().add(V(.12, -.06, 0))); };
const slTop = mk(slTopB, { ...flat('L', 0, -.1, 5), ...slFoot(slTopB, false) }, hang(slTopB), PALMS_IN, .05, { R: V(1, 0, 0) });
const slBottom = mk(slBotB, { ...flat('L', 0, -.1, 5), ...slFoot(slBotB, true) }, hang(slBotB, .02, -.04), PALMS_IN, .05, { R: V(0, -1, 0) });
// good morning: fingertips behind the ears, elbows wide, soft knees, hinge until the hamstrings pull
const ears = (b, lean) => { const d = dir(lean), back = V(-d.y, d.x, 0); return both(b,
  b.H.clone().add(back.clone().multiplyScalar(.04)).add(V(0, 0, -.1)), b.H.clone().add(back.clone().multiplyScalar(.04)).add(V(0, 0, .1)),
  V(0, 0, -1).add(d.clone().multiplyScalar(.3)), V(0, 0, 1).add(d.clone().multiplyScalar(.3)), d); };
const gmTopB = trunk(V(0, .97, 0), 0, 5), gmBotB = trunk(V(-.16, .91, 0), 62, 30);
const gmTop = mk(gmTopB, DL, ears(gmTopB, 0), PALMS_IN, .1), gmBottom = mk(gmBotB, DL, ears(gmBotB, 62), PALMS_IN, .1);
// kettlebell swing: hike the bell back between the thighs, snap the hips through, the bell floats to chest height
const SW = { ...flat('L', 0, -.2, 12), ...flat('R', 0, .2, 12) };
const swHikeB = trunk(V(-.24, .74, 0), 58, 40), swTopB = trunk(V(0, .97, 0), -2, 5);
const swHike = mk(swHikeB, SW, both(swHikeB, V(-.06, .56, -.035), V(-.06, .56, .035), V(1, 0, -.2), V(1, 0, .2)), PALMS_IN, .3);
const swTop = mk(swTopB, SW, both(swTopB, V(.45, 1.27, -.035), V(.45, 1.27, .035), V(0, -1, -.2), V(0, -1, .2)), { pL: V(0, -.3, 1), pR: V(0, -.3, -1) }, .3);

/* ---------- lunges (the left leg works; the right steps) ---------- */
const HIP = { ...flat('L', 0, -.1, 5), ...flat('R', 0, .1, 5) };
const stB = trunk(V(0, .97, 0), 0);
const standDb = mk(stB, HIP, hang(stB));
// reverse lunge: the right foot steps back onto its toes, the back knee drops to just above the mat
const rlMidB = trunk(V(-.08, .9, 0), 4), rlBotB = trunk(V(-.3, .5, 0), 6);
const rlMid = mk(rlMidB, { ...flat('L', 0, -.1, 5), ...lifted('R', V(-.42, .2, .11), V(-.3, .12, .11)) }, hang(rlMidB), PALMS_IN, .05, { R: V(0, -1, 0) });
const rlBottom = mk(rlBotB, { ...flat('L', 0, -.1, 5), ...toes('R', -.76, .12) }, hang(rlBotB), PALMS_IN, .05, { R: V(0, -1, 0) });
// forward lunge: the left foot steps out heel first, both knees bend, then push back
const flMidB = trunk(V(.08, .9, 0), 4), flBotB = trunk(V(.36, .5, 0), 6);
const flMid = mk(flMidB, { ...lifted('L', V(.38, .18, -.1), V(.52, .14, -.1)), ...flat('R', 0, .1, 5) }, hang(flMidB), PALMS_IN, .05);
const flBottom = mk(flBotB, { ...flat('L', .72, -.1, 5), ...toes('R', .12, .12) }, hang(flBotB), PALMS_IN, .05, { R: V(0, -1, 0) });
// lateral lunge: the left foot steps wide, the hips sit back over the left heel, the right leg stays straight
const LAT0 = { ...flat('L', 0, -.09, 8), ...flat('R', 0, .09, 8) };
const laMidB = trunk(V(-.02, .93, -.12), 3), laBotB = trunk(V(-.2, .56, -.38), 30, 20);
const laArms = (b, lean) => chest(b, lean, .03, .16, .12);
const latStand = mk(stB, LAT0, laArms(stB, 0)), latMid = mk(laMidB, { ...lifted('L', V(0, .2, -.42), V(.14, .16, -.44)), ...flat('R', 0, .09, 8) }, laArms(laMidB, 3));
const latBottom = mk(laBotB, { ...flat('L', 0, -.74, 10), ...flat('R', 0, .09, 8) }, laArms(laBotB, 30), PALMS_IN, .05);
const glStand = mk(stB, LAT0, chest(stB, 0, .06, .13, .14)), glMid = mk(laMidB, { ...lifted('L', V(0, .2, -.42), V(.14, .16, -.44)), ...flat('R', 0, .09, 8) }, chest(laMidB, 3, .06, .13, .14));
const glBottom = mk(laBotB, { ...flat('L', 0, -.74, 10), ...flat('R', 0, .09, 8) }, chest(laBotB, 30, .06, .13, .14), PALMS_IN, .05);
// curtsy lunge: the right foot steps back and across behind the left, both knees bend, chest square to the front
const cuMidB = trunk(V(-.06, .9, -.04), 3), cuBotB = trunk(V(-.18, .55, -.08), 10);
const cuHands = b => ({ ...arm(b, 'L', b.hL.clone().add(V(.02, .02, -.12)), V(-1, 0, -.5)), ...arm(b, 'R', b.hR.clone().add(V(.02, .02, .12)), V(-1, 0, .5)) }); // hands on the hips
const cuStand = mk(stB, HIP, cuHands(stB)), cuMid = mk(cuMidB, { ...flat('L', 0, -.1, 5), ...lifted('R', V(-.32, .2, -.06), V(-.2, .13, -.1)) }, cuHands(cuMidB), PALMS_IN, .05, { R: V(0, -1, 0) });
const cuBottom = mk(cuBotB, { ...flat('L', 0, -.1, 5), ...toes('R', -.56, -.3) }, cuHands(cuBotB), PALMS_IN, .05, { R: V(0, -1, 0) });

const loop = (a, b, t1, t2, t3, t4) => [[0, a], [t1, a], [t2, b], [t3, b], [t4, a]];
export default {
  /* squats */
  'bodyweight-squat': { ...base, name: 'Bodyweight squat', cue: 'Brace, sit down between the hips, knees over the toes; stand tall.', thumbT: 2.2, contact: FEET, hands: 'relax',
    keys: loop(squatTop, squatBottom, .4, 2.0, 2.4, 3.8) },
  'tempo-squat': { ...base, name: 'Tempo squat', cue: 'Four seconds down, hold two, exhale and rise.', thumbT: 5.5, contact: FEET, hands: 'relax', touch: ['handL-handR', 'foreArmL-foreArmR', 'foreArmL-handR', 'handL-foreArmR'],
    keys: loop(tempoTop, tempoBottom, .4, 4.4, 6.4, 7.9) },
  'pause-squat': { ...base, name: 'Pause squat', cue: 'Weight at the chest; freeze at the bottom, then drive straight up.', thumbT: 3.2, contact: FEET, hands: 'grip',
    props: [{ type: 'db', hand: 'both', hold: 'goblet' }], touch: ['handL-handR', 'foreArmL-foreArmR', 'foreArmL-handR', 'handL-foreArmR'], keys: loop(gobTop, gobBottom, .4, 2.2, 4.2, 5.4) },
  'goblet-squat': { ...base, name: 'Goblet squat', cue: 'Bell tight to the chest, elbows inside the knees, torso tall.', thumbT: 2.2, contact: FEET, hands: 'grip',
    props: [{ type: 'kb', hand: 'both', hold: 'goblet' }], touch: ['handL-handR', 'foreArmL-foreArmR', 'foreArmL-handR', 'handL-foreArmR'], keys: loop(kbGobTop, kbGobBottom, .4, 2.0, 2.4, 3.8) },
  'dumbbell-front-squat': { ...base, name: 'Dumbbell front squat', cue: 'Dumbbells on the shoulders, elbows forward, sit down between the hips.', thumbT: 2.2, contact: FEET, hands: 'grip', db: true,
    keys: loop(frontTop, frontBottom, .4, 2.0, 2.4, 3.8) },
  'kettlebell-rack-squat': { ...base, name: 'Kettlebell rack squat', cue: 'Fist under the chin, wrist straight; don\u2019t lean toward the bell.', thumbT: 2.2, contact: FEET, hands: { L: 'relax', R: 'grip' }, side: 'R',
    props: [{ type: 'kb', hand: 'R', hold: 'rack' }], keys: loop(kbRackTop, kbRackBottom, .4, 2.0, 2.4, 3.8) },
  /* hinges */
  'kettlebell-deadlift': { ...base, view: 'side', limits: { hip: [-30, 158] }, // the bell starts on the floor between the ankles: a deep hip fold
    name: 'Kettlebell deadlift', cue: 'Hips back, flat back, straight arms; stand tall and squeeze.', thumbT: 2.1, contact: FEET, hands: 'grip',
    props: [{ type: 'kb', hand: 'both' }], touch: ['handL-handR', 'foreArmL-foreArmR', 'foreArmL-handR', 'handL-foreArmR'], keys: loop(kbDlTop, kbDlBottom, .4, 1.9, 2.3, 3.8) },
  'sumo-deadlift': { ...base, view: 'front', name: 'Sumo deadlift', cue: 'Wide stance, toes out, knees out over the toes, chest up.', thumbT: 2.1, contact: FEET, hands: 'grip',
    props: [{ type: 'kb', hand: 'both' }], touch: ['handL-handR', 'foreArmL-foreArmR', 'foreArmL-handR', 'handL-foreArmR'], keys: loop(sumoTop, sumoBottom, .4, 1.9, 2.3, 3.8) },
  'staggered-stance-rdl': { ...base, side: 'L', view: 'side', pin: ['aR', 'tR'], name: 'Staggered-stance RDL', cue: 'Most of the weight on the front foot; hinge, hips square.', thumbT: 2.3, contact: FEET, hands: 'grip', db: true,
    keys: loop(stagTop, stagBottom, .4, 2.1, 2.5, 4.0) },
  'single-leg-rdl': { ...base, side: 'L', view: 'side', name: 'Single-leg RDL', cue: 'Reach the back heel away, hips level; pause, then stand.', thumbT: 2.5, contact: ['footL'], hands: { L: 'relax', R: 'grip' }, db: 'R',
    keys: loop(slTop, slBottom, .4, 2.3, 2.8, 4.6) },
  'good-morning': { ...base, view: 'side', name: 'Good morning', cue: 'Soft knees, hips back until the hamstrings pull; squeeze up.', thumbT: 2.2, contact: FEET, hands: 'relax',
    touch: ['head-handL', 'head-handR', 'head-foreArmL', 'head-foreArmR'], keys: loop(gmTop, gmBottom, .4, 2.0, 2.4, 3.8) },
  'kettlebell-swing': { tempo: false, ...base, view: 'side', name: 'Kettlebell swing', cue: 'Hike it back, snap the hips; the bell floats, arms just guide it.', thumbT: .65, contact: FEET, hands: 'grip',
    props: [{ type: 'kb', hand: 'both' }], touch: ['handL-handR', 'foreArmL-foreArmR', 'foreArmL-handR', 'handL-foreArmR', 'foreArmL-thighL', 'foreArmR-thighR', 'handL-thighL', 'handR-thighR'],
    keys: [[0, swHike], [.55, swTop], [.75, swTop], [1.3, swHike]] },
  /* lunges */
  'reverse-lunge': { ...base, side: 'L', view: 'side', name: 'Reverse lunge', cue: 'Step back onto the toes, back knee just above the mat; push home.', thumbT: 2.0, contact: ['footL'], hands: 'grip', db: true,
    keys: [[0, standDb], [.3, standDb], [1.0, rlMid], [1.8, rlBottom], [2.2, rlBottom], [3.0, rlMid], [3.7, standDb]] },
  'forward-lunge': { ...base, side: 'L', view: 'side', pin: ['aR', 'tR'], name: 'Forward lunge', cue: 'Step out heel first, lower with control, drive back.', thumbT: 2.0, contact: ['footR'], hands: 'grip', db: true,
    keys: [[0, standDb], [.3, standDb], [1.0, flMid], [1.8, flBottom], [2.2, flBottom], [3.0, flMid], [3.7, standDb]] },
  'lateral-lunge': { ...base, side: 'L', view: 'front', name: 'Lateral lunge', cue: 'Step wide, toes forward, sit back over that heel; other leg straight.', thumbT: 2.0, contact: ['footR'], hands: 'relax', touch: ['handL-handR', 'foreArmL-foreArmR', 'foreArmL-handR', 'handL-foreArmR'],
    keys: [[0, latStand], [.3, latStand], [1.0, latMid], [1.8, latBottom], [2.2, latBottom], [3.0, latMid], [3.7, latStand]] },
  'goblet-lateral-lunge': { ...base, side: 'L', view: 'front', name: 'Goblet lateral lunge', cue: 'Weight tight to the ribs, push the hips deep to the side.', thumbT: 2.0, contact: ['footR'], hands: 'grip',
    props: [{ type: 'db', hand: 'both', hold: 'goblet' }], touch: ['handL-handR', 'foreArmL-foreArmR', 'foreArmL-handR', 'handL-foreArmR'],
    keys: [[0, glStand], [.3, glStand], [1.0, glMid], [1.8, glBottom], [2.2, glBottom], [3.0, glMid], [3.7, glStand]] },
  'curtsy-lunge': { ...base, side: 'L', name: 'Curtsy lunge', cue: 'Step back and across, chest facing forward, drive through the front foot.', thumbT: 2.0, contact: ['footL'], hands: 'relax',
    keys: [[0, cuStand], [.3, cuStand], [1.0, cuMid], [1.8, cuBottom], [2.2, cuBottom], [3.0, cuMid], [3.7, cuStand]] },
};

// the pose helpers, shared with the standing upper-body clips
export { R, T, S, U, F, ik, dir, trunk, flat, toes, lifted, legs, arm, both, hang, chest, kbRack, mk, PALMS_IN, PALMS_DOWN };
