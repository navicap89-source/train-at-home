// Batch 9: more standing and chair moves – walking and split-stance lunges, single-leg squats, band work,
// a chest-supported row, a concentration curl and an overhead triceps extension.
// Each clip is keyed by the move's id in data/moves.json.
//
// Facing +X, the character's left is -Z, the floor is y = 0 (as in standing.js, whose helpers these use).
//   fade   seconds: the clip travels (a walking lunge), so it fades out at the end of its loop and back in
//   matZ   metres: a wider mat, for a move that travels sideways
import { V, pose } from '../kit.js';
import { dir, trunk, flat, toes, lifted, arm, both, hang, chest, mk, PALMS_IN, PALMS_DOWN } from './standing.js';

const base = { frontDir: V(1, .15, 0), mat: true, view: 'angle' };
const FEET = ['footL', 'footR'];
const sd = s => s === 'L' ? -1 : 1;
const other = s => s === 'L' ? 'R' : 'L';
const add = (v, x, y, z) => v.clone().add(V(x, y, z));
const hold = (a, b, t0, t1, t2, back = t1 - t0) => [[0, a], [t0, a], [t1, b], [t2, b], [t2 + back, a]];
const breathe = (p, k = 1) => pose(p, { C: add(p.C, 0, .008 * k, 0), sL: add(p.sL, 0, .006 * k, 0), sR: add(p.sR, 0, .006 * k, 0) });
// hands on the hips
const hipHands = b => ({ ...arm(b, 'L', add(b.hL, .02, .02, -.12), V(-1, 0, -.5)), ...arm(b, 'R', add(b.hR, .02, .02, .12), V(-1, 0, .5)) });
const reach = (b, dy = 0) => both(b, add(b.sL, .5, dy, .04), add(b.sR, .5, dy, -.04), V(0, -1, -.3), V(0, -1, .3));

/* ---------- walking lunge: left step, right step, travelling forward along the mat ---------- */
const ST = .66; // the stride
const wlStand = x => { const b = trunk(V(x, .97, 0), 0); return mk(b, { ...flat('L', x, -.1, 5), ...flat('R', x, .1, 5) }, hipHands(b)); };
const wlMid = (x, s) => { const b = trunk(V(x + .08, .9, 0), 4), o = other(s);
  return mk(b, { ...lifted(s, V(x + .36, .18, sd(s) * .1), V(x + .5, .14, sd(s) * .1)), ...flat(o, x, sd(o) * .1, 5) }, hipHands(b), PALMS_IN, .05); };
const wlBottom = (x, s) => { const b = trunk(V(x + ST / 2, .5, 0), 6), o = other(s);
  return mk(b, { ...flat(s, x + ST, sd(s) * .1, 5), ...toes(o, x + .12, sd(o) * .12) }, hipHands(b), PALMS_IN, .05, { [o]: V(0, -1, 0) }); };
// rising out of it, the back leg swings through beside the front foot
const wlThrough = (x, s) => { const b = trunk(V(x + ST - .02, .9, 0), 3), o = other(s);
  return mk(b, { ...flat(s, x + ST, sd(s) * .1, 5), ...lifted(o, V(x + ST - .08, .2, sd(o) * .1), V(x + ST + .06, .15, sd(o) * .1)) }, hipHands(b), PALMS_IN, .05); };
const WL = [[0, wlStand(-ST)], [.3, wlStand(-ST)], [.9, wlMid(-ST, 'L')], [1.6, wlBottom(-ST, 'L')], [2.0, wlBottom(-ST, 'L')], [2.8, wlThrough(-ST, 'L')], [3.3, wlStand(0)],
  [3.9, wlMid(0, 'R')], [4.6, wlBottom(0, 'R')], [5.0, wlBottom(0, 'R')], [5.8, wlThrough(0, 'R')], [6.3, wlStand(ST)], [6.8, wlStand(ST)]];

/* ---------- split-squat hold: left foot forward, the back knee hovers just above the mat ---------- */
const SPLIT = { ...flat('L', 0, -.1, 5), ...toes('R', -.76, .12) };
const ssTopB = trunk(V(-.33, .84, 0), 3), ssLowB = trunk(V(-.3, .5, 0), 5);
const ssTop = mk(ssTopB, SPLIT, hipHands(ssTopB), PALMS_IN, .05, { R: V(0, -1, 0) }), ssLow = mk(ssLowB, SPLIT, hipHands(ssLowB), PALMS_IN, .05, { R: V(0, -1, 0) });

/* ---------- single-leg squats (on the left leg) ---------- */
// skater squat: the right knee bent, its foot behind; sit back and down until the right knee taps a block, arms reach forward
const skFoot = (b, kx, ky) => { const k = V(b.hR.x + kx, ky, .1), a = add(k, -.36, .3, 0);
  return { kR: k, aR: a, tR: add(a, -.06, -.13, 0) }; };
const skTopB = trunk(V(0, .97, 0), 6), skBotB = trunk(V(-.2, .53, 0), 45, 28);
const skLeg = (b, kx, ky) => { const q = mk(b, { ...flat('L', 0, -.08, 5), ...lifted('R', V(0, .5, .1), V(.1, .4, .1)) }, {}, PALMS_IN, .1); return { ...q, ...skFoot(b, kx, ky) }; };
const skTop = { ...skLeg(skTopB, -.08, .53), ...hang(skTopB), ...PALMS_IN }, skBot = { ...skLeg(skBotB, -.26, .16), ...reach(skBotB), ...PALMS_DOWN };
// single-leg chair squat: the right leg held straight out in front; sit down onto the seat, stand back up on the left leg
const legOut = (b, deg) => { const u = V(Math.sin(deg * Math.PI / 180), -Math.cos(deg * Math.PI / 180), 0), h = b.hR, k = h.clone().addScaledVector(u, .45), a = h.clone().addScaledVector(u, .915);
  return { kR: k, aR: a, tR: add(a, .07, .13, 0) }; };
const scTopB = trunk(V(0, .97, 0), 10), scBotB = trunk(V(-.24, .55, 0), 38, 22);
const scTop = { ...mk(scTopB, { ...flat('L', 0, -.08, 5), ...flat('R', .3, .1, 5) }, reach(scTopB, -.25), PALMS_DOWN, .1), ...legOut(scTopB, 32) };
const scBot = { ...mk(scBotB, { ...flat('L', 0, -.08, 5), ...flat('R', .3, .1, 5) }, reach(scBotB), PALMS_DOWN, .1), ...legOut(scBotB, 75) };

/* ---------- mini-band moves: the band just above the knees ---------- */
const SQ = { ...flat('L', 0, -.14, 12), ...flat('R', 0, .14, 12) };
const mbTopB = trunk(V(0, .97, 0), 0), mbBotB = trunk(V(-.2, .53, 0), 38, 25);
const clasp = (b, lean) => chest(b, lean, .03, .16, .12);
const mbTop = mk(mbTopB, SQ, clasp(mbTopB, 0), PALMS_IN, .4), mbBot = mk(mbBotB, SQ, clasp(mbBotB, 38), PALMS_IN, .4);
// lateral band walk: half squat, step the left foot wide, the right follows; two steps left, then two back to the right
const bwPose = (zl, zr, lift) => { const b = trunk(V(-.08, .8, (zl + zr) / 2), 18, 10);
  const foot = (s, z) => lift === s ? lifted(s, V(0, .13, z), V(.15, .1, z)) : flat(s, 0, z, 8);
  return mk(b, { ...foot('L', zl), ...foot('R', zr) }, clasp(b, 18), PALMS_IN, .3); };
const N = .13, W = .26; // half the stance, the length of a step
const BW = [[0, bwPose(N, N + 2 * N)], [.3, bwPose(N, 3 * N)],
  [.75, bwPose(N - W / 2, 3 * N, 'L')], [1.2, bwPose(-N, 3 * N)], [1.65, bwPose(-N, N + W / 2, 'R')], [2.1, bwPose(-N, N)],
  [2.55, bwPose(-N - W / 2, N, 'L')], [3.0, bwPose(-3 * N, N)], [3.45, bwPose(-3 * N, -N + W / 2, 'R')], [3.9, bwPose(-3 * N, -N)], [4.3, bwPose(-3 * N, -N)],
  [4.75, bwPose(-3 * N, -N + W / 2, 'R')], [5.2, bwPose(-3 * N, N)], [5.65, bwPose(-N - W / 2, N, 'L')], [6.1, bwPose(-N, N)],
  [6.55, bwPose(-N, N + W / 2, 'R')], [7.0, bwPose(-N, 3 * N)], [7.45, bwPose(N - W / 2, 3 * N, 'L')], [7.9, bwPose(N, 3 * N)], [8.3, bwPose(N, 3 * N)]];

/* ---------- chest-supported row: hinged over the back of a chair, the lower chest on its top rail ---------- */
// (the back is narrower than the shoulders, so the arms hang in front of it, the dumbbells just above the seat)
const crB = trunk(V(-.3, .86, 0), 70, 45), crFeet = { ...flat('L', -.28, -.13, 8), ...flat('R', -.28, .13, 8) };
const crArms = row => row ? both(crB, V(.02, .83, -.24), V(.02, .83, .24), V(-1, .4, -.3), V(-1, .4, .3)) : both(crB, V(.17, .55, -.2), V(.17, .55, .2), V(-1, 0, -.3), V(-1, 0, .3));
const crHang = mk(crB, crFeet, crArms(false), PALMS_IN, .15), crRow = mk(crB, crFeet, crArms(true), PALMS_IN, .15);

/* ---------- concentration curl: seated, feet wide, the right elbow braced on the inside of the right thigh ---------- */
const ccB = trunk(V(0, .53, 0), 57, 30), ccFeet = { ...flat('L', .5, -.3, 22), ...flat('R', .5, .3, 22) };
const ccE = V(.42, .53, .2);
const ccArm = up => { const u = up ? V(.62, .62, -.36).normalize() : V(.06, -1, -.02).normalize(), w = ccE.clone().addScaledVector(u, .255);
  return { eR: ccE, wR: w, fR: w.clone().addScaledVector(u, .1), pR: up ? V(-1, .2, -.3) : V(-.2, 0, -1) }; };
const ccPose = up => { const q = mk(ccB, ccFeet, {}, PALMS_IN, .2);
  return { ...q, ...arm(ccB, 'L', add(q.kL, -.1, .07, .03), V(0, -.2, -1)), pL: V(0, -1, 0), ...ccArm(up) }; };
const ccDown = ccPose(false), ccUp = ccPose(true);

/* ---------- overhead triceps extension: one dumbbell held overhead in both hands, lowered behind the head ---------- */
const otB = trunk(V(0, .97, 0), 0, 2), otFeet = { ...flat('L', 0, -.12, 8), ...flat('R', 0, .12, 8) };
const otTop = mk(otB, otFeet, both(otB, V(.02, 1.92, -.04), V(.02, 1.92, .04), V(1, 0, -.4), V(1, 0, .4)), { pL: V(0, 1, .3), pR: V(0, 1, -.3) });
const otLow = { ...otTop, eL: V(.02, 1.69, -.19), eR: V(.02, 1.69, .19), wL: V(-.17, 1.54, -.07), wR: V(-.17, 1.54, .07),
  fL: V(-.19, 1.64, -.05), fR: V(-.19, 1.64, .05), pL: V(.3, 1, .3), pR: V(.3, 1, -.3) };

export default {
  'walking-lunge': { ...base, view: 'side', fade: .35, name: 'Walking lunge', cue: 'Step through into each lunge; hips level, chest tall.', thumbT: 1.8, hands: 'relax',
    touch: ['handL-pelvis', 'handR-pelvis', 'handL-torso', 'handR-torso'], keys: WL },
  'iso-split-squat-hold': { ...base, side: 'L', view: 'side', pin: ['aR', 'tR'], name: 'Isometric split squat hold', cue: 'Back knee hovers just off the mat; both legs pushing, breathe.', thumbT: 3.0, contact: ['footL'], hands: 'relax',
    touch: ['handL-pelvis', 'handR-pelvis', 'handL-torso', 'handR-torso'],
    keys: [[0, ssTop], [.4, ssTop], [1.8, ssLow], [3.8, breathe(ssLow)], [5.8, ssLow], [7.8, breathe(ssLow)], [9.6, ssLow], [11, ssTop]] },
  'skater-squat': { ...base, side: 'L', view: 'side', name: 'Skater squat', cue: 'Arms reach forward; lower until the back knee taps the block, then stand.', thumbT: 2.2, contact: ['footL'], hands: 'relax',
    props: [{ type: 'block', floor: 'shinR', t: 2.2 }], keys: hold(skTop, skBot, .4, 2.2, 2.5, 1.5) },
  'single-leg-chair-squat': { ...base, side: 'L', name: 'Single-leg chair squat', cue: 'Leg out in front, arms forward; sit down slowly, stand up on one leg.', thumbT: 2.4, contact: ['footL'], hands: 'relax',
    props: [{ type: 'chair', on: ['pelvis'], t: 2.4, back: 'x-', dx: -.1, when: [2.4, 2.8] }], keys: hold(scTop, scBot, .4, 2.4, 2.8, 1.4) },
  'mini-band-squat': { ...base, name: 'Mini-band squat', cue: 'Knees press out into the band; whole foot down, squeeze up.', thumbT: 2.2, contact: FEET, hands: 'relax',
    props: [{ type: 'band', at: .85 }], touch: ['handL-handR', 'foreArmL-foreArmR', 'foreArmL-handR', 'handL-foreArmR'], keys: hold(mbTop, mbBot, .4, 2.0, 2.4, 1.4) },
  'lateral-band-walk': { ...base, view: 'front', matZ: 1.25, name: 'Lateral band walk', cue: 'Stay low; step wide, follow slowly, keep the band tight.', thumbT: .75, hands: 'relax',
    props: [{ type: 'band', at: .85 }], touch: ['handL-handR', 'foreArmL-foreArmR', 'foreArmL-handR', 'handL-foreArmR'], keys: BW },
  'chest-supported-row': { ...base, view: 'side', name: 'Chest-supported chair row', cue: 'Lower chest on the chair back; pull the elbows back, squeeze the blades.', thumbT: 1.4, contact: FEET, hands: 'grip', db: true,
    props: [{ type: 'chair', seat: .45, on: [], t: 0, back: 'x-', dx: .18 }], keys: hold(crHang, crRow, .4, 1.4, 1.9, 1.3) },
  'concentration-curl': { ...base, side: 'R', limits: { hip: [-30, 156] }, name: 'Concentration curl', cue: 'Elbow braced on the inner thigh; curl without swaying, lower all the way.', thumbT: 1.4, contact: FEET, hands: { L: 'flat', R: 'grip' }, db: 'R',
    touch: ['upArmR-thighR', 'foreArmR-thighR', 'handL-thighL', 'foreArmL-thighL', 'torso-handR', 'torso-foreArmR'], props: [{ type: 'chair', on: ['pelvis'], back: 'x-', dx: -.1 }], keys: hold(ccDown, ccUp, .4, 1.4, 1.8, 1.6) },
  'overhead-triceps-ext': { ...base, view: 'side', name: 'Overhead triceps extension', cue: 'Elbows point forward; lower the weight behind the crown, ribs down.', thumbT: 1.6, contact: FEET, hands: 'grip',
    props: [{ type: 'db', hand: 'both', hold: 'goblet' }], touch: ['handL-handR', 'foreArmL-foreArmR', 'foreArmL-handR', 'handL-foreArmR', 'head-foreArmL', 'head-foreArmR'], keys: hold(otTop, otLow, .4, 1.6, 2.0, 1.4) },
};
