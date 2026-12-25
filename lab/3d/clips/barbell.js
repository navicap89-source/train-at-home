// Batch 8a: barbell moves. Standing ones face +X (as in standing.js), lying ones as in floor-back.js.
// The bar (props: [{ type: 'bar' }]) sits across both palms; floor: true where the plates start on the floor.
// Plates are 40 cm across, so a bar resting on the floor is 20 cm up; the hands are 24 cm either side of the middle.
import { V, pose } from '../kit.js';
import { ik, dir, trunk, flat, legs, arm, both, mk } from './standing.js';
import { SUPINE, armsDown, leg, legBent } from './floor-back.js';

const base = { frontDir: V(1, .15, 0), mat: true, view: 'side' };
const FEET = ['footL', 'footR'], GZ = .24, PLATE = .2, BAR = [{ type: 'bar' }], FLOOR = [{ type: 'bar', floor: true }];
const OVER = { pL: V(-1, 0, 0), pR: V(-1, 0, 0) }; // overhand, palms toward the body
const UP = { pL: V(0, 1, 0), pR: V(0, 1, 0) };
const loop = (a, b, t1, t2, t3, t4) => [[0, a], [t1, a], [t2, b], [t3, b], [t4, a]];
// hands hanging on a bar whose middle is at (x, y): fingers down, the wrist a little above the bar and in front of it
// (the bar sits in the palm, between the palm and the fingers, so the wrist is a palm's depth forward of it)
const onBar = (b, x, y, pole = V(-1, 0, 0), gz = GZ) => both(b, V(x + .03, y + .055, -gz), V(x + .03, y + .055, gz), pole.clone().add(V(0, 0, -.3)), pole.clone().add(V(0, 0, .3)), V(0, -1, 0));

/* ---------- deadlifts ---------- */
// conventional: feet under the hips, the bar over the middle of the foot, shins close; it travels straight up the legs
const DLF = { ...flat('L', 0, -.11, 6), ...flat('R', 0, .11, 6) };
const dlBotB = trunk(V(-.34, .625, 0), 66, 38), dlKneeB = trunk(V(-.36, .76, 0), 55, 30), dlTopB = trunk(V(0, .97, 0), 0, 0);
const dlBottom = mk(dlBotB, DLF, onBar(dlBotB, .1, PLATE - .02, undefined, .27), OVER, 0);
const dlKnee = mk(dlKneeB, DLF, onBar(dlKneeB, .11, .55, undefined, .27), OVER, 0);
const dlTop = mk(dlTopB, DLF, onBar(dlTopB, .13, .86, undefined, .27), OVER, 0);
// Romanian: start standing, soft knees, the hips go back and the bar slides down to just below the knees
const rdlBotB = trunk(V(-.3, .86, 0), 70, 40), rdlMidB = trunk(V(-.16, .93, 0), 38, 15);
const rdlBottom = mk(rdlBotB, DLF, onBar(rdlBotB, .14, .44), OVER, 0), rdlMid = mk(rdlMidB, DLF, onBar(rdlMidB, .14, .66), OVER, 0);
// stiff-leg: the knees stay almost straight, the hips hinge further; the bar reaches mid-shin
const sldBotB = trunk(V(-.33, .9, 0), 95, 55), sldMidB = trunk(V(-.2, .94, 0), 50, 20);
const sldBottom = mk(sldBotB, DLF, onBar(sldBotB, .15, .33), OVER, 0), sldMid = mk(sldMidB, DLF, onBar(sldMidB, .14, .6), OVER, 0);

/* ---------- front squat ---------- */
// the bar rests on the front of the shoulders, fingertips under it, elbows high and forward
const SQF = { ...flat('L', 0, -.16, 15), ...flat('R', 0, .16, 15) };
const fsTopB = trunk(V(0, .97, 0), 0, 0), fsBotB = trunk(V(-.14, .5, 0), 22, 18);
const frontRack = b => { const d = b.C.clone().sub(b.P).normalize(), fwd = V(d.y, -d.x, 0), at = sd => b['s' + sd].clone().add(fwd.clone().multiplyScalar(.13)).add(d.clone().multiplyScalar(.03));
  const wl = at('L').setZ(-GZ), wr = at('R').setZ(GZ), fd = fwd.clone().negate().add(d).normalize();
  return both(b, wl, wr, fwd.clone().add(V(0, -.2, -.25)), fwd.clone().add(V(0, -.2, .25)), fd); };
const fsTop = mk(fsTopB, SQF, frontRack(fsTopB), UP, .2), fsBottom = mk(fsBotB, SQF, frontRack(fsBotB), UP, .25);

/* ---------- bent-over row ---------- */
// hinge to about 45 degrees, soft knees; the bar hangs under the shoulders, then rows to the lower ribs
const BOR = { ...flat('L', 0, -.14, 8), ...flat('R', 0, .14, 8) };
const borB = trunk(V(-.2, .86, 0), 52, 30);
const borHang = mk(borB, BOR, onBar(borB, .17, .6), OVER, .12);
const borUp = (() => { const d = dir(52), belly = borB.P.clone().add(d.clone().multiplyScalar(.24)).add(V(d.y, -d.x, 0).multiplyScalar(.16));
  return mk(borB, BOR, both(borB, belly.clone().add(V(0, .06, -GZ)), belly.clone().add(V(0, .06, GZ)), V(-1, .6, -.4), V(-1, .6, .4), V(.3, -1, 0)), { pL: V(-.5, -1, 0), pR: V(-.5, -1, 0) }, .12); })();

/* ---------- bridges with the bar over the hips (lying, head toward -X) ---------- */
// the bar rests in the hip crease, the hands hold it either side; at the bottom the plates touch the floor
const hipX = (y, c = .12) => -.5 + Math.sqrt(.25 - (y - c) ** 2);
// palms down on a bar at (x, y): it sits in the palm, a palm's depth below the wrist
const barArms = (x, y, shY = .10) => { const o = {}; for (const [sd, z] of [['L', -GZ], ['R', GZ]]) { const sh = armsDown['s' + sd].clone().setY(shY), w = V(x - .05, y + .158, z), e = ik(sh, w, .26, .255, V(0, -1, z * 2));
  Object.assign(o, { ['s' + sd]: sh, ['e' + sd]: e, ['w' + sd]: w, ['f' + sd]: w.clone().add(V(.08, -.04, 0)) }); } return { ...o, pL: V(0, -1, .2), pR: V(0, -1, -.2) }; };
const fbDown = { ...SUPINE, ...barArms(-.04, PLATE + .002), ...legBent('L'), ...legBent('R') };
const fbUp = (() => { const y = .33, hx = hipX(y); return { ...SUPINE, P: V(hx, y, 0), C: V(-.5, .12, 0), H: V(-.72, .16, 0), ...barArms(hx - .04, y + .13),
  ...legBent('L', { hx, hy: y, kx: .40, ky: .53 }), ...legBent('R', { hx, hy: y, kx: .40, ky: .53 }) }; })();

// hip thrust: the shoulder blades on the edge of a chair seat (about 45 cm), feet flat; the hips drop, then drive up level with the knees
const htShoulder = V(-.5, .52, 0); // the spine there; the back of the shoulder blades rests on the seat edge about 11 cm lower
const htPose = (py, px) => { const P = V(px, py, 0), d = P.clone().sub(htShoulder).normalize(), C = htShoulder.clone().add(d.clone().multiplyScalar(.02));
  const H = C.clone().add(V(-.18, .1 + (py - .45) * .3, 0));
  const o = { P, C, H, ...barArms(px - .02, Math.max(PLATE - .09, py + .1), C.y - .01) };
  for (const sd of ['L', 'R']) { const z = sd === 'L' ? -.11 : .11, h = V(px, py, z), a = V(.5, .08, z * 1.1), k = ik(h, a, .45, .47, V(.3, 1, 0));
    Object.assign(o, { ['h' + sd]: h, ['k' + sd]: k, ['a' + sd]: a, ['t' + sd]: V(.66, .03, z * 1.1) }); }
  return o; };
const htDown = htPose(.1, -.16), htUp = htPose(.49, .02);

export default {
  'barbell-deadlift': { ...base, name: 'Barbell deadlift', cue: 'Bar over the middle of the foot, flat back; push the floor away and stand tall.', thumbT: .2, contact: FEET, hands: 'grip',
    limits: { hip: [-30, 158] }, props: FLOOR, touch: ['handL-thighL', 'handR-thighR', 'upArmL-thighL', 'upArmR-thighR', 'foreArmL-thighL', 'foreArmR-thighR', 'upArmL-shinL', 'upArmR-shinR'], keys: [[0, dlBottom], [.4, dlBottom], [1.2, dlKnee], [1.8, dlTop], [2.4, dlTop], [3.0, dlKnee], [3.8, dlBottom]] },
  'barbell-rdl': { ...base, name: 'Barbell Romanian deadlift', cue: 'Soft knees, push the hips back, bar brushing the legs; stop when the hamstrings pull.', thumbT: 2.3, contact: FEET, hands: 'grip',
    props: BAR, touch: ['handL-thighL', 'handR-thighR'], keys: [[0, dlTop], [.4, dlTop], [1.2, rdlMid], [2.1, rdlBottom], [2.5, rdlBottom], [3.3, rdlMid], [4.0, dlTop]] },
  'barbell-stiff-leg-deadlift': { ...base, name: 'Barbell stiff-leg deadlift', cue: 'Knees almost straight; hinge until the hamstrings stop you, back flat.', thumbT: 2.3, contact: FEET, hands: 'grip',
    limits: { hip: [-30, 158] }, props: BAR, touch: ['handL-thighL', 'handR-thighR'], keys: [[0, dlTop], [.4, dlTop], [1.2, sldMid], [2.1, sldBottom], [2.5, sldBottom], [3.3, sldMid], [4.0, dlTop]] },
  'barbell-front-squat': { ...base, view: 'angle', name: 'Barbell front squat', cue: 'Elbows high, bar on the shoulders; sit down between the hips, chest tall.', thumbT: 2.2, contact: FEET, hands: 'grip',
    props: BAR, keys: loop(fsTop, fsBottom, .4, 2.0, 2.4, 3.8) },
  'bent-over-barbell-row': { ...base, name: 'Bent-over barbell row', cue: 'Hinge and hold it; pull the bar to the lower ribs, elbows back.', thumbT: 1.6, contact: FEET, hands: 'grip',
    props: BAR, touch: ['handL-thighL', 'handR-thighR'], keys: [[0, borHang], [.4, borHang], [1.4, borUp], [1.8, borUp], [2.9, borHang]] },
  'barbell-floor-bridge': { ...base, view: 'angle', name: 'Barbell glute bridge', cue: 'Bar in the hip crease, hold it steady; drive the heels down and lift.', thumbT: 2.4, hands: 'grip',
    props: FLOOR, contact: ['torso', 'head', 'footL', 'footR'], touch: ['handL-torso', 'handR-torso', 'foreArmL-torso', 'foreArmR-torso'], keys: [[0, fbDown], [.5, fbDown], [1.8, fbUp], [3.0, fbUp], [4.3, fbDown]] },
  'barbell-hip-thrust': { ...base, view: 'angle', name: 'Barbell hip thrust', cue: 'Shoulder blades on the seat, chin tucked; drive up until the hips are level with the knees.', thumbT: 2.4, hands: 'grip',
    props: [{ type: 'chair', seat: .41, on: [], t: 0, back: 'x-', dx: -.16 }, { type: 'bar' }] /* the plates stop just short of the floor: the pelvis can't go lower */, contact: FEET, touch: ['handL-torso', 'handR-torso', 'foreArmL-torso', 'foreArmR-torso'],
    keys: [[0, htDown], [.5, htDown], [1.8, htUp], [3.0, htUp], [4.3, htDown]] },
};
