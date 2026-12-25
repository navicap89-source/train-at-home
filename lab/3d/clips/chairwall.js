// Batch 7: moves at a wall, a door frame or a chair. Each clip is keyed by the move's id in data/moves.json.
//
// Facing +X, the character's left is -Z, the floor is y = 0 (fields as in floor-back.js, kneeling.js and standing.js).
// The kit is placed against the body, so it fits each character:
//   wall   side 'front' (the hands or forearms on it) or 'back' (the back or the seat against it), touching the body at time t;
//          on: the parts that stay on it (checked), when: [from, to] if only for part of the move; place: the parts it is put against, if not those
//   steady 'all'  one height for the whole move even with contacts named (hands or feet held on the chair stay on it)
//   door   a door frame with the forearm of arm on its casing at time t; the body stands in the opening
//   chair  on: the parts resting on the seat at time t (it is put under them); back: where the backrest is ('x+', 'x-', 'z+', 'z-');
//          dx, dz: where the seat's middle is from those parts; dy: the seat that much lower or higher; when: as for the wall
// Hands or feet held on the wall or the seat are pinned, so they stay put on every body.
import { V, pose } from '../kit.js';
import { dir, trunk, flat, toes, lifted, legs, arm, both, hang, chest, mk, PALMS_IN, PALMS_DOWN } from './standing.js';
import { turn } from './floor2.js';

const sd = s => (s === 'L' ? -1 : 1), UP = V(0, 1, 0);
const base = { frontDir: V(1, .15, 0), mat: false, view: 'side' };
const FEET = ['footL', 'footR'];
const hold = (a, b, t0, t1, t2, back = t1 - t0) => [[0, a], [t0, a], [t1, b], [t2, b], [t2 + back, a]];
const add = (v, x, y, z) => v.clone().add(V(x, y, z));
const ARMS = ['eL', 'wL', 'fL', 'pL', 'eR', 'wR', 'fR', 'pR'];
const FLAT_ON = { pL: V(1, 0, 0), pR: V(1, 0, 0) }; // palms flat on a wall in front
// a straight body from the point A (the ankles) toward S (the shoulders): pelvis, chest and head along the line
function line(A, S, look = -4) { const u = S.clone().sub(A).normalize(), lean = Math.atan2(u.x, u.y) * 180 / Math.PI; return trunk(A.clone().add(u.multiplyScalar(.92)), lean, look); }

/* ---------- at a wall ---------- */
// wall sit: slide down the wall until the knees are at 90°, hold, slide back up
const wsFeet = { ...flat('L', .45, -.11, 8), ...flat('R', .45, .11, 8) };
const wsUpB = trunk(V(0, .88, 0), 0, 0), wsDownB = trunk(V(0, .55, 0), 0, 0);
const wsUp = mk(wsUpB, wsFeet, hang(wsUpB, 0, -.06)), wsDown = mk(wsDownB, wsFeet, hang(wsDownB, .02, -.08));

// wall tap hip hinge: a foot's length from the wall, push the hips straight back until they touch it
const hhFeet = { ...flat('L', 0, -.1, 8), ...flat('R', 0, .1, 8) };
const hhTopB = trunk(V(0, .96, 0), 0), hhBotB = trunk(V(-.18, .90, 0), 55, 20);
const hhTop = mk(hhTopB, hhFeet, chest(hhTopB, 0, .03, .19, .14)), hhBot = mk(hhBotB, hhFeet, chest(hhBotB, 55, .03, .19, .14));

// wall push-up: a straight body leaning on the hands; the elbows bend until the nose is near the wall
const wpFeet = { ...flat('L', 0, -.11, 5), ...flat('R', 0, .11, 5) }, WP = [V(.99, 1.20, -.25), V(.99, 1.20, .25)];
const wpArms = (b, pole) => ({ ...both(b, WP[0], WP[1], V(-.3, -1, -pole), V(-.3, -1, pole), UP), ...FLAT_ON });
const wpTopB = line(V(0, .08, 0), V(.5, 1.32, 0)), wpBotB = trunk(V(.4635, .851, 0), 31, -5);
const wpTop = mk(wpTopB, wpFeet, wpArms(wpTopB, .6)), wpBot = mk(wpBotB, wpFeet, wpArms(wpBotB, 1));

// calf raises: fingertips on the wall; the heels lift, the body rises a few centimetres
const crFeet = (up, sides = ['L', 'R']) => Object.assign({}, ...sides.map(s => up ? lifted(s, V(.045, .13, sd(s) * .105), V(.149, .02, sd(s) * .113)) : flat(s, 0, sd(s) * .1, 5)));
const crArms = b => ({ ...both(b, add(b.sL, .40, -.14, .02), add(b.sR, .40, -.14, -.02), V(0, -1, -.5), V(0, -1, .5), V(1, .3, 0)), pL: V(.7, -.7, 0), pR: V(.7, -.7, 0) });
const crB0 = trunk(V(0, .97, 0), 0), crB1 = trunk(V(.01, 1.02, 0), 0);
const crDown = mk(crB0, crFeet(false), crArms(crB0)), crUp = mk(crB1, crFeet(true), crArms(crB1));
// single leg: the right foot tucked up behind, knee bent, shin about level
const slFree = up => lifted('R', V(-.33, .50 + (up ? .05 : 0), .08), V(-.40, .40 + (up ? .05 : 0), .08));
const slPole = { R: V(1, 0, .1) }; // the free knee bends forward, the shin back
const slDown = mk(crB0, { ...crFeet(false, ['L']), ...slFree(false) }, crArms(crB0), PALMS_IN, .25, slPole), slUp = mk(crB1, { ...crFeet(true, ['L']), ...slFree(true) }, crArms(crB1), PALMS_IN, .25, slPole);

// tibialis raise: leaning back on the wall, heels a foot ahead; the toes pull up toward the shins
const tbB = line(V(0, .08, 0), V(-.25, 1.45, 0), 0);
const tbToes = up => Object.assign({}, ...['L', 'R'].map(s => up ? lifted(s, V(0, .08, sd(s) * .1), V(.13, .11, sd(s) * .11)) : flat(s, 0, sd(s) * .1, 5)));
const tbDown = mk(tbB, tbToes(false), hang(tbB, .07, -.06)), tbUp = mk(tbB, tbToes(true), hang(tbB, .07, -.06));

// serratus wall press: forearms flat up the wall; the chest eases back as the shoulder blades spread
const szB0 = trunk(V(0, .97, 0), 0), szArms = b => { const o = {}; for (const s of ['L', 'R']) { const e = add(b['s' + s], .26, -.02, -sd(s) * .01), w = add(e, 0, .255, -sd(s) * .01);
  Object.assign(o, { ['e' + s]: e, ['w' + s]: w, ['f' + s]: add(w, -.025, .1, 0) }); } return { ...o, ...PALMS_IN }; };
const szIn = mk(szB0, wpFeet, szArms(szB0)), szOut = pose(szIn, { C: V(-.015, 1.47, 0), H: V(-.01, 1.67, 0) });

// calf stretch: right leg back, heel down; hands on the wall, the hips ease forward
const cwFeet = { ...flat('L', .35, -.11, 5), ...flat('R', -.45, .11, 5) }, CW = [V(.60, 1.30, -.25), V(.60, 1.30, .25)];
const cwArms = b => ({ ...both(b, CW[0], CW[1], V(-.3, -1, -.6), V(-.3, -1, .6), UP), ...FLAT_ON });
const cwB0 = trunk(V(0, .87, 0), 15), cwB1 = trunk(V(.06, .855, 0), 18);
const cwOff = mk(cwB0, cwFeet, cwArms(cwB0)), cwOn = mk(cwB1, cwFeet, cwArms(cwB1));

// wall angel: back, head and arms on the wall; the arms slide from a goal post up toward a Y and back
const waB = trunk(V(0, .94, 0), 0, 0), waFeet = { ...flat('L', .15, -.1, 8), ...flat('R', .15, .1, 8) };
const waArms = (up) => { const o = {}; for (const s of ['L', 'R']) { const z = sd(s);
  const e = up ? add(waB['s' + s], -.05, .16, z * .19) : add(waB['s' + s], -.05, 0, z * .255), w = up ? add(e, 0, .245, z * .07) : add(e, 0, .255, 0);
  Object.assign(o, { ['e' + s]: e, ['w' + s]: w, ['f' + s]: add(w, 0, .1, up ? z * .02 : 0) }); } return { ...o, ...FLAT_ON }; };
const waLow = { ...mk(waB, waFeet, waArms(false)), qL: V(0, 4, 0), qR: V(0, 4, 0) }, waUp = { ...mk(waB, waFeet, waArms(true)), qL: V(0, 7, 0), qR: V(0, 7, 0) }; // qL/qR: the blades stay a little forward, so the backs of the hands just touch the wall

// knee to wall: half-kneeling, front toes a few inches from the wall; the knee drives forward over the toes to touch it
const kwLegs = (P, kL) => ({ hL: add(P, 0, 0, -.1), hR: add(P, 0, 0, .1), kL, aL: V(.46, .08, -.12), tL: V(.61, .02, -.12), kR: V(0, .08, .12), aR: V(-.46, .07, .12), tR: V(-.6, .03, .12) });
const kwPose = (P, kL) => { const b = trunk(P, 0); return { ...b, ...kwLegs(P, kL), ...arm(b, 'L', add(P, 0, .08, -.21), V(-1, 0, -1), V(1, -1, 0)), ...arm(b, 'R', add(P, 0, .08, .21), V(-1, 0, 1), V(1, -1, 0)), pL: V(0, 0, 1), pR: V(0, 0, -1) }; };
const kwBack = kwPose(V(0, .53, 0), V(.44, .52, -.12)), kwFwd = kwPose(V(.29, .42, 0), V(.73, .465, -.12));

/* ---------- in a doorway ---------- */
// right forearm up the door frame, elbow at shoulder height; a small lean forward through the doorway, chest turned a little away
const dwFeet = { ...flat('L', .28, -.11, 5), ...flat('R', -.08, .11, 5) }, dwB0 = trunk(V(.06, .95, 0), 2), dwB1 = trunk(V(.12, .94, 0), 3, -6, -10);
const DW = { eR: add(dwB0.sR, 0, 0, .26), wR: add(dwB0.sR, 0, .255, .26), fR: add(dwB0.sR, 0, .355, .26), pR: V(1, 0, 0) };
const dwPose = b => { const h = hang(b, .02, -.06); return mk(b, dwFeet, { eL: h.eL, wL: h.wL, fL: h.fL, pL: V(0, 0, 1), ...DW }); };
const dwIn = dwPose(dwB0), dwOut = dwPose(dwB1);

/* ---------- at a chair ---------- */
const reach = b => both(b, add(b.sL, .5, 0, .04), add(b.sR, .5, 0, -.04), V(0, -1, -.3), V(0, -1, .3));
// box squat: sit back until the seat is just touched, then stand
const bsFeet = { ...flat('L', 0, -.15, 15), ...flat('R', 0, .15, 15) }, bsTopB = trunk(V(0, .97, 0), 0), bsBotB = trunk(V(-.24, .55, 0), 36, 22);
const bsTop = mk(bsTopB, bsFeet, hang(bsTopB)), bsBot = mk(bsBotB, bsFeet, reach(bsBotB), PALMS_DOWN);

// step-up: left foot on the seat the whole time; stand up on it, the right foot comes up beside the seat's edge, lower slowly
const suL = lifted('L', V(.36, .53, -.1), V(.51, .47, -.1));
const suBotB = trunk(V(.05, .97, 0), 15), suTopB = trunk(V(.32, 1.42, 0), 3);
const suBot = mk(suBotB, { ...suL, ...flat('R', -.05, .1, 8) }, hang(suBotB, .03, -.13)), suTop = mk(suTopB, { ...suL, ...lifted('R', V(.07, .62, .12), V(.13, .51, .12)) }, hang(suTopB));

// incline push-up: hands on the front of the seat, on the toes, body straight; the chest lowers toward the seat's edge
const ipFeet = { ...toes('L', 0, -.1), ...toes('R', 0, .1) }, IP = [V(1.0, .53, -.22), V(1.0, .53, .22)];
const ipArms = b => ({ ...both(b, IP[0], IP[1], V(-1, 0, -1), V(-1, 0, 1), V(1, 0, 0)), ...PALMS_DOWN });
const ipTopB = line(V(-.1, .15, 0), V(.98, 1.03, 0)), ipBotB = line(V(-.1, .15, 0), V(1.14, .78, 0));
const ipTop = mk(ipTopB, ipFeet, ipArms(ipTopB)), ipBot = mk(ipBotB, ipFeet, ipArms(ipBotB));

// decline push-up: toes on the seat, hands on the mat; the body lowers toward the floor head first
const dpFeet = { ...lifted('L', V(-1.36, .63, -.1), V(-1.32, .49, -.1)), ...lifted('R', V(-1.36, .63, .1), V(-1.32, .49, .1)) }, DP = [V(0, .10, -.22), V(0, .10, .22)];
const dpArms = b => ({ ...both(b, DP[0], DP[1], V(-1, 0, -1), V(-1, 0, 1), V(1, 0, 0)), ...PALMS_DOWN });
const dpTopB = line(V(-1.36, .63, 0), V(.02, .50, 0)), dpBotB = line(V(-1.36, .63, 0), V(.06, .32, 0));
const dpTop = mk(dpTopB, dpFeet, dpArms(dpTopB)), dpBot = mk(dpBotB, dpFeet, dpArms(dpBotB));

// chair dip: hands on the front edge of the seat behind, feet flat ahead; the elbows bend back to 90°
const cdFeet = { ...flat('L', .74, -.12, 5), ...flat('R', .74, .12, 5) }, CD = [V(0, .50, -.2), V(0, .50, .2)];
const cdArms = b => ({ ...both(b, CD[0], CD[1], V(-1, 0, -.2), V(-1, 0, .2), V(1, 0, 0)), ...PALMS_DOWN });
const cdTopB = trunk(V(.19, .49, 0), 0, 0), cdBotB = trunk(V(.19, .27, 0), 0, 0);
const cdTop = mk(cdTopB, cdFeet, cdArms(cdTopB), PALMS_DOWN, .25, { L: V(0, 1, -.2), R: V(0, 1, .2) }), cdBot = mk(cdBotB, cdFeet, cdArms(cdBotB), PALMS_DOWN, .25, { L: V(0, 1, -.2), R: V(0, 1, .2) });

// sitting tall on the seat, feet flat
const sitB = trunk(V(0, .53, 0), 4);
// seated calf raise: a dumbbell across the knees, held at both ends; the heels lift
const scFeet = up => Object.assign({}, ...['L', 'R'].map(s => up ? lifted(s, V(.505, .175, sd(s) * .12), V(.609, .045, sd(s) * .133)) // set a little high, so the pelvis stays on the seat on these models
   : flat(s, .46, sd(s) * .12, 5)));
const scPose = up => { const q = mk(sitB, scFeet(up), {}, PALMS_DOWN, .1); return { ...q, ...both(sitB, add(q.kL, -.05, .14, -.02), add(q.kR, -.05, .14, .02), V(0, -1, -1), V(0, -1, 1), V(1, -.2, 0)), ...PALMS_DOWN }; };
const scDown = scPose(false), scUp = scPose(true);

// seated thoracic twist: arms crossed on the chest; the chest turns, the hips stay square
const stFeet = { ...flat('L', .46, -.12, 5), ...flat('R', .46, .12, 5) };
const stMid = mk(sitB, stFeet, { ...arm(sitB, 'L', add(sitB.sR, .13, -.06, -.05), V(0, -1, -.3), V(-.2, .3, 1)), ...arm(sitB, 'R', add(sitB.sL, .15, -.11, .05), V(0, -1, .3), V(-.2, .3, -1)) }, { pL: V(-1, 0, 0), pR: V(-1, 0, 0) }, .1);
const stTurn = deg => turn(stMid, ['sL', 'sR', 'H', ...ARMS], sitB.P, UP, deg);

// Bulgarian split squat: the top of the right foot on the seat behind, the left foot well forward; drop the hips toward the back heel
const bgFeet = { ...flat('L', .32, -.12, 5), ...lifted('R', V(-.62, .52, .12), V(-.78, .47, .12)) }, bgPole = { R: V(0, -1, 0) };
const bgTopB = trunk(V(0, .86, 0), 10), bgBotB = trunk(V(-.02, .50, 0), 22);
const bgTop = mk(bgTopB, bgFeet, hang(bgTopB, .03, -.13), PALMS_IN, .25, bgPole), bgBot = mk(bgBotB, bgFeet, hang(bgBotB, .05, -.15), PALMS_IN, .25, bgPole);

// single-arm row: left hand on the seat, flat back; the right elbow pulls back toward the hip
const rwFeet = { ...flat('L', .10, -.16, 8), ...flat('R', -.30, .16, 8) }, rwB = trunk(V(-.15, .90, 0), 72, 10);
const rwLeft = { ...arm(rwB, 'L', V(.44, .57, -.22), V(-1, 0, -.5), V(1, 0, 0)), pL: V(0, -1, 0) };
const rwDown = mk(rwB, rwFeet, { ...rwLeft, ...arm(rwB, 'R', add(rwB.sR, .03, -.50, .03), V(-1, 0, .3)), pR: V(0, 0, -1) });
const rwUp = pose(rwDown, (() => { const e = add(rwB.sR, -.22, .12, .06), w = add(e, .03, -.25, 0); return { eR: e, wR: w, fR: add(w, 0, -.1, 0) }; })());

export default {
  /* wall */
  'wall-sit': { ...base, view: 'angle', name: 'Wall sit', cue: 'Back flat on the wall, knees at 90° over the ankles; breathe steadily.', thumbT: 5.0, hands: 'relax',
    contact: FEET, props: [{ type: 'wall', side: 'back', t: 5, place: ['torso', 'pelvis', 'head'], on: [] }], keys: hold(wsUp, wsDown, .6, 2.4, 7.4, 1.8) },
  'wall-hip-hinge': { ...base, view: 'side', name: 'Wall-tap hip hinge', cue: 'Push the hips straight back to tap the wall, spine long; squeeze the glutes to stand.', thumbT: 2.0, hands: 'grip',
    contact: FEET, touch: ['handL-handR', 'foreArmL-foreArmR', 'foreArmL-handR', 'handL-foreArmR'], props: [{ type: 'wall', side: 'back', t: 2.0, on: ['pelvis'], when: [1.8, 2.3] }], keys: hold(hhTop, hhBot, .4, 1.8, 2.3) },
  'wall-push-up': { ...base, name: 'Wall push-up', cue: 'One straight line from heels to head; lower the nose toward the wall, push away.', thumbT: 2.0, hands: 'flat', pin: ['wL', 'wR'], bendArms: true,
    contact: FEET, props: [{ type: 'wall', side: 'front', on: ['handL', 'handR'] }], keys: hold(wpTop, wpBot, .4, 1.8, 2.2) },
  'standing-calf-raise': { ...base, name: 'Standing calf raise', cue: 'Fingertips on the wall; rise high onto the balls of the feet, pause, lower slowly.', thumbT: 1.6, hands: 'relax',
    contact: FEET, props: [{ type: 'wall', side: 'front', on: ['handL', 'handR'] }], keys: hold(crDown, crUp, .4, 1.4, 2.4, 1.6) },
  'single-leg-calf-raise': { ...base, side: 'L', name: 'Single-leg calf raise', cue: 'Up through the big toe, pause at the top, three seconds down.', thumbT: 1.8, hands: 'relax',
    contact: ['footL'], props: [{ type: 'wall', side: 'front', on: ['handL', 'handR'] }], keys: hold(slDown, slUp, .4, 1.4, 2.4, 3.0) },
  'wall-tibialis-raise': { ...base, view: 'side', name: 'Wall tibialis raise', cue: 'Lean back on the wall, heels a foot ahead; pull the toes up, lower slowly.', thumbT: 1.4, hands: 'relax',
    contact: FEET, props: [{ type: 'wall', side: 'back', place: ['torso', 'pelvis', 'head'], on: [] }], keys: hold(tbDown, tbUp, .3, 1.0, 2.0, 1.5) },
  'serratus-wall-press': { ...base, name: 'Serratus wall press', cue: 'Forearms on the wall; press gently and let the shoulder blades spread apart.', thumbT: 1.6, hands: 'flat', pin: ['eL', 'eR', 'wL', 'wR'],
    contact: FEET, props: [{ type: 'wall', side: 'front', on: ['foreArmL', 'foreArmR'] }], keys: hold(szIn, szOut, .4, 1.4, 2.4) },
  'calf-wall-stretch': { ...base, side: 'R', name: 'Wall calf stretch', cue: 'Back leg straight, heel down, toes to the wall; ease the hips forward.', thumbT: 4.0, hands: 'flat', pin: ['wL', 'wR'],
    contact: FEET, props: [{ type: 'wall', side: 'front', on: ['handL', 'handR'] }], keys: hold(cwOff, cwOn, .6, 2.4, 6.4) },
  'wall-angel': { ...base, view: 'front', name: 'Wall angel', cue: 'Low back softly on the wall; slide the arms up only as far as the ribs stay down.', thumbT: 2.4, hands: 'relax',
    contact: FEET, props: [{ type: 'wall', side: 'back', place: ['torso', 'pelvis', 'head'], on: [] }], keys: hold(waLow, waUp, .4, 2.2, 2.8) },
  'knee-to-wall-ankle': { tempo: false, ...base, side: 'L', name: 'Knee-to-wall ankle mobility', cue: 'Heel stays down; drive the knee over the second toe to tap the wall, pause.', thumbT: 2.2, hands: 'relax', mat: true,
    limits: { hip: [-45, 150] }, contact: ['shinR', 'footR', 'footL'], props: [{ type: 'wall', side: 'front', t: 2.0, on: ['shinL'], when: [1.6, 3.6] }], keys: hold(kwBack, kwFwd, .4, 1.6, 3.6, 1.2) },
  /* door */
  'doorway-chest-stretch': { ...base, view: 'front', frontDir: V(-.8, .4, .75), side: 'R', name: 'Doorway chest stretch', cue: 'Forearm on the frame, ribs down; lean through gently and turn the chest a little away.', thumbT: 4.0, hands: { L: 'relax', R: 'flat' }, pin: ['eR', 'wR'],
    contact: FEET, props: [{ type: 'door', arm: 'R', t: 1.5 }], keys: hold(dwIn, dwOut, .6, 2.4, 6.4) },
  /* chair */
  'chair-box-squat': { ...base, view: 'angle', name: 'Chair box squat', cue: 'Sit the hips back to tap the seat softly, don\u2019t rest; drive up through the whole foot.', thumbT: 2.0, hands: 'relax',
    contact: FEET, props: [{ type: 'chair', on: ['pelvis'], t: 2.0, back: 'x-', dx: -.1, when: [1.8, 2.2] }], keys: hold(bsTop, bsBot, .4, 1.8, 2.2) },
  'chair-step-up': { ...base, view: 'angle', side: 'L', name: 'Chair step-up', cue: 'Lean a little over the front foot and drive up without pushing off the floor; three seconds down.', thumbT: 2.3, hands: 'relax', steady: true, pin: ['aL', 'tL'],
    props: [{ type: 'chair', on: ['footL'], back: 'x+', dx: .06 }], keys: hold(suBot, suTop, .5, 2.0, 2.6, 3.0) },
  'incline-push-up': { ...base, steady: 'all', view: 'angle', name: 'Incline push-up', cue: 'Hands on the seat, body plank-straight; lower the chest to the edge, elbows back at 45°.', thumbT: 1.8, hands: 'flat', pin: ['wL', 'wR'], bendArms: true,
    contact: FEET, props: [{ type: 'chair', on: ['handL', 'handR'], back: 'x+', dx: .17 }], keys: hold(ipTop, ipBot, .4, 1.8, 2.2) },
  'decline-push-up': { ...base, view: 'angle', mat: true, name: 'Decline push-up', cue: 'Toes on the seat, ribs braced; lower the head toward the mat, neck in line.', thumbT: 1.8, hands: 'flat', pin: ['wL', 'wR', 'aL', 'aR', 'tL', 'tR'], bendArms: true,
    contact: ['handL', 'handR'], props: [{ type: 'chair', on: ['footL', 'footR'], back: 'x-', dx: -.14 }], keys: hold(dpTop, dpBot, .4, 1.8, 2.2) },
  'chair-dip': { ...base, steady: 'all', view: 'angle', name: 'Chair dip', cue: 'Back close to the seat; lower until the elbows are at 90°, stop before the shoulders pinch.', thumbT: 1.8, hands: 'flat', pin: ['wL', 'wR'], bendArms: true,
    contact: FEET, props: [{ type: 'chair', on: ['handL', 'handR'], dy: .012, back: 'x-', dx: -.17 }], keys: hold(cdTop, cdBot, .4, 1.8, 2.2) },
  'seated-calf-raise': { ...base, view: 'angle', name: 'Seated calf raise', cue: 'Weight across the knees; press through the balls of the feet, hold two seconds, lower softly.', thumbT: 1.4, hands: 'grip',
    contact: FEET, props: [{ type: 'chair', on: ['pelvis'], back: 'x-', dx: -.1, dy: .012 }, { type: 'db', hand: 'both' }], keys: hold(scDown, scUp, .4, 1.2, 3.2) },
  'seated-thoracic-twist': { ...base, view: 'front', name: 'Seated thoracic twist', cue: 'Hips face forward; turn the breastbone gently to the side, sitting tall.', thumbT: 2.4, hands: 'flat',
    contact: FEET, touch: ['foreArmL-foreArmR', 'handL-torso', 'handR-torso', 'foreArmL-torso', 'foreArmR-torso', 'handL-foreArmR', 'foreArmL-handR'],
    props: [{ type: 'chair', on: ['pelvis'], back: 'x-', dx: -.1 }], keys: [[0, stMid], [1.6, stTurn(35)], [3.6, stTurn(35)], [5.2, stMid], [6.8, stTurn(-35)], [8.8, stTurn(-35)], [10.4, stMid]] },
  'bulgarian-split-squat': { ...base, steady: 'all', view: 'side', side: 'L', name: 'Bulgarian split squat', cue: 'Back foot on the seat; lower the hips toward the back heel, drive up through the front foot.', thumbT: 2.0, hands: 'relax', pin: ['aR', 'tR'],
    contact: ['footL'], props: [{ type: 'chair', on: ['footR'], back: 'x-', dx: -.08 }], keys: hold(bgTop, bgBot, .4, 1.8, 2.2) },
  'single-arm-db-row': { ...base, steady: 'all', view: 'angle', side: 'R', name: 'Single-arm dumbbell row', cue: 'Hand on the seat, back flat; pull the elbow back toward the hip, pause.', thumbT: 1.6, hands: { L: 'flat', R: 'grip' }, db: 'R', pin: ['wL'],
    contact: FEET, props: [{ type: 'chair', on: ['handL'], back: 'x+', dx: .12, dz: -.04 }], keys: hold(rwDown, rwUp, .4, 1.4, 2.0) },
};
