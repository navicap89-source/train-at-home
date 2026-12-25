// Batch 5: push-ups, planks and face-down moves. Each clip is keyed by the move's id in data/moves.json.
//
// Face down: head toward +X, the character's left is -Z (as in kneeling.js). Side planks lie on the right side,
// head toward -X, front toward +Z (as the side plank in lab.js). Knees, elbows and lengths follow standing.js:
// thigh .45, shin .47, trunk (pelvis to chest) .5, upper arm .26, forearm .255. A planted hand has its wrist
// at y .10 (the palm flat, the wrist bent back), a forearm on the mat lies at y .05. bendArms: the planted arms
// bend as posed (lab.js otherwise straightens an arm planted under its shoulder).
import { V, pose } from '../kit.js';
import { arm, PALMS_IN } from './standing.js';

const base = { frontDir: V(1, .15, 0), mat: true, view: 'angle' };
const sd = s => s === 'L' ? -1 : 1;
const R = Math.PI / 180;
const unit = th => V(Math.cos(th * R), Math.sin(th * R), 0);
const HANDS = ['handL', 'handR'], FEET = ['footL', 'footR'];
const PALMS_DOWN = { pL: V(0, -1, 0), pR: V(0, -1, 0) };

// the trunk from the chest C along u (toward the head); P sits .5 behind; the neck carries on, tipped down a little
function body(C, u, wide = .1, dip = 6) {
  const P = C.clone().sub(u.clone().multiplyScalar(.5)), hu = u.clone().applyAxisAngle(V(0, 0, 1), -dip * R), sh = C.clone().sub(u.clone().multiplyScalar(.03));
  return { P, C, H: C.clone().add(hu.multiplyScalar(.2)), sL: sh.clone().add(V(0, 0, -.18)), sR: sh.clone().add(V(0, 0, .18)), hL: P.clone().add(V(0, 0, -.1)), hR: P.clone().add(V(0, 0, .1)) };
}
// a straight body from the ankles (on the toes) to the chest at height cy; the ankles stay put as the body tips
function onToes(ax, cy, fz = .1, ay = .21) { // the rig's toes don't bend: the foot stands steep, toe tips on the mat
  const th = Math.asin((cy - ay) / 1.4) / R, u = unit(th), a = V(ax, ay, 0), C = a.clone().add(u.clone().multiplyScalar(1.4)), b = body(C, u);
  const feet = {}; for (const s of ['L', 'R']) { feet['a' + s] = V(ax, ay, sd(s) * fz); feet['t' + s] = V(ax + .04, .07, sd(s) * fz); }
  return { b, feet };
}
// the same from the knees (shins and feet flat on the mat behind)
// (the knee is posed just above the kneeling height, so fitPose bends it from the planted foot rather than
// setting the hips from a shallow thigh, which is unstable)
function onKnees(kx, cy) {
  const th = Math.asin((cy - .08) / .95) / R, u = unit(th), C = V(kx, .08, 0).add(u.clone().multiplyScalar(.95)), b = body(C, u);
  const o = {}; for (const s of ['L', 'R']) { const z = sd(s) * .1; Object.assign(o, { ['k' + s]: V(kx, .125, z), ['a' + s]: V(kx - .46, .06, z), ['t' + s]: V(kx - .61, .04, z) }); }
  return { b, legs: o };
}
const straightLegs = (b, f) => { const o = {}; for (const s of ['L', 'R']) { const h = b['h' + s], a = f['a' + s]; o['k' + s] = h.clone().lerp(a, .49).add(V(0, .01, 0)); o['a' + s] = a; o['t' + s] = f['t' + s]; } return o; };
// a hand planted on the mat (fingers forward, or turned by fz), the elbow bending toward pole
const planted = (b, s, x, z, pole, fz = 0) => { const w = V(x, .10, sd(s) * z), o = arm(b, s, w, pole); o['f' + s] = w.clone().add(V(.1, -.005, fz)); return o; };
const plankPose = (P, arms, palms = PALMS_DOWN) => ({ ...P.b, ...(P.feet ? straightLegs(P.b, P.feet) : P.legs), ...arms, ...palms });

/* ---------- push-ups ---------- */
const AX = -.8, WX = .52;
const flare = s => V(-.6, .5, sd(s) * .6); // elbows back and out about 45°
const puArms = (P, x = WX, z = .22, pole = flare, fz) => ({ ...planted(P.b, 'L', x, z, pole('L'), fz && -fz), ...planted(P.b, 'R', x, z, pole('R'), fz) });
const puTopB = onToes(AX, .55), puBotB = onToes(AX, .3);
const puTop = plankPose(puTopB, puArms(puTopB)), puBot = plankPose(puBotB, puArms(puBotB));
// knee push-up: the body pivots about the knees
const kpTopB = onKnees(-.25, .54), kpBotB = onKnees(-.25, .37);
const kpTop = plankPose(kpTopB, puArms(kpTopB, .58)), kpBot0 = plankPose(kpBotB, puArms(kpBotB, .58));
const kpBot = pose(kpBot0, { P: kpBot0.P.clone().add(V(0, .04, 0)), hL: kpBot0.hL.clone().add(V(0, .04, 0)), hR: kpBot0.hR.clone().add(V(0, .04, 0)) }); // hips a touch high at the bottom, thighs clear of the mat
// diamond: hands together under the breastbone, elbows travel back along the ribs
const tuck = s => V(-1, .6, sd(s) * .2);
const dpTopB = onToes(AX, .54), dpBotB = onToes(AX, .33);
const dpTop = plankPose(dpTopB, puArms(dpTopB, .55, .05, tuck, -.07)), dpBot = plankPose(dpBotB, puArms(dpBotB, .55, .05, tuck, -.07));
// scapular push-up: arms locked; the chest sinks between the shoulder blades, then pushes them apart
const scSag = pose(puTop, { C: puTop.C.clone().add(V(0, -.035, 0)), H: puTop.H.clone().add(V(0, -.03, 0)), P: puTop.P.clone().add(V(0, -.02, 0)), hL: puTop.hL.clone().add(V(0, -.02, 0)), hR: puTop.hR.clone().add(V(0, -.02, 0)) });
const scPush = pose(puTop, { C: puTop.C.clone().add(V(0, .02, 0)), H: puTop.H.clone().add(V(0, .015, 0)) });
// pike push-up: hips high in an upside-down V; the head lowers toward the mat in front of the hands
const pike = (P0, wx) => { const w = V(wx, .1, 0), u = w.clone().sub(P0).normalize(), C = P0.clone().add(u.clone().multiplyScalar(.5)), b = body(C, u, .1, -10);
  const f = {}; for (const s of ['L', 'R']) Object.assign(f, { ['a' + s]: V(-.73, .21, sd(s) * .1), ['t' + s]: V(-.69, .07, sd(s) * .1) });
  return { b, feet: f }; };
const pkTopB = pike(V(-.1, .87, 0), .4), pkBotB = pike(V(-.04, .83, 0), .4); // hips a leg's length from the ankles
const pkBack = s => V(-1, 0, sd(s) * .7);
const pkTop = plankPose(pkTopB, puArms(pkTopB, .4, .22, pkBack)), pkBot = plankPose(pkBotB, puArms(pkBotB, .4, .22, pkBack));

/* ---------- planks ---------- */
// forearm plank: elbows under the shoulders, forearms flat and angled in
const forearms = (b, ex = 0) => { const o = {}; for (const s of ['L', 'R']) { const e = V(b.sL.x + .005 + ex, .05, sd(s) * .16), w = V(e.x + .24, .05, sd(s) * .08);
  Object.assign(o, { ['e' + s]: e, ['w' + s]: w, ['f' + s]: w.clone().add(V(.09, -.01, -sd(s) * .03)) }); } return o; };
const fpB = onToes(-.86, .34), fp = plankPose(fpB, forearms(fpB.b));
const fpBreath = pose(fp, { C: fp.C.clone().add(V(0, .008, 0)), sL: fp.sL.clone().add(V(0, .006, 0)), sR: fp.sR.clone().add(V(0, .006, 0)) });
// long-lever plank: the elbows walk out ahead of the shoulders
const llB = onToes(-.9, .32), ll = plankPose(llB, forearms(llB.b, .12));
const llBreath = pose(ll, { C: ll.C.clone().add(V(0, .008, 0)) });
// shoulder tap: high plank, feet wide; the right hand taps the left shoulder, the hips stay square
const stB = onToes(AX, .58, .22), stPlank = plankPose(stB, puArms(stB));
const tapHand = stB.b.sL.clone().add(V(.04, .06, .07));
const stMid = pose(stPlank, { ...arm(stB.b, 'R', V(.68, .38, .1), V(0, -1, .6), V(0, .3, -1)), P: stPlank.P.clone().add(V(0, 0, -.01)), pR: V(0, -.3, -1) });
const stTap = pose(stPlank, { ...arm(stB.b, 'R', tapHand, V(0, -1, .6), V(0, 0, -1)), P: stPlank.P.clone().add(V(0, 0, -.015)), pR: V(0, 0, -1) });
// renegade row: high plank on two dumbbells, feet wide; row the right one to the hip
const rrB = onToes(-.78, .62, .26);
const onBells = s => { const w = V(WX, .12, sd(s) * .2); return { ...arm(rrB.b, s, w, flare(s)), ['f' + s]: w.clone().add(V(.02, -.09, -sd(s) * .02)) }; };
const rrPlank = plankPose(rrB, { ...onBells('L'), ...onBells('R') }, PALMS_IN);
const rrE = rrB.b.sR.clone().add(V(-.18, .17, .04)), rrW = rrE.clone().add(V(.03, -.25, 0));
const rrRow = pose(rrPlank, { eR: rrE, wR: rrW, fR: rrW.clone().add(V(.02, -.09, 0)), P: rrPlank.P.clone().add(V(0, 0, -.015)) });

/* ---------- side planks (right forearm down, head toward -X, facing +Z) ---------- */
const sideArms = { sR: V(-.5, .32, 0), eR: V(-.5, .04, 0), wR: V(-.5, .04, .27), fR: V(-.5, .03, .37), pR: V(0, -1, 0),
  sL: V(-.5, .68, 0), eL: V(-.27, .6, .06), wL: V(-.02, .5, .06), fL: V(.08, .47, .06), pL: V(1, 0, 0) };
const spUp = { P: V(0, .36, 0), C: V(-.5, .5, 0), H: V(-.7, .56, 0), ...sideArms,
  hR: V(0, .26, 0), kR: V(.45, .16, 0), aR: V(.9, .07, 0), tR: V(.93, .03, .14), hL: V(0, .46, 0), kL: V(.45, .31, 0), aL: V(.92, .17, 0), tL: V(.95, .13, .14) };
const spDip = pose(spUp, { P: V(0, .22, 0), hR: V(0, .12, 0), hL: V(0, .32, 0), kR: V(.45, .09, 0), kL: V(.45, .26, 0), wL: V(-.02, .42, .06), eL: V(-.27, .56, .06), fL: V(.08, .39, .06) });
// on the knees: the thighs carry the line on from the trunk, the shins fold back behind (-Z)
const kneeSide = (py, ky = 0) => ({ P: V(-.03, py, 0), C: V(-.5, .5, 0), H: V(-.7, .56, 0), ...sideArms,
  hR: V(-.03, py - .1, 0), kR: V(.4, .06, 0), aR: V(.4, .07, -.44), tR: V(.38, .05, -.58),
  hL: V(-.03, py + .1, 0), kL: V(.4, .22 + ky, 0), aL: V(.4, .23, -.44), tL: V(.38, .21, -.58) });
const kspUp = kneeSide(.31), kspDown = pose(kneeSide(.15), { wL: V(-.02, .4, .06), eL: V(-.27, .55, .06), fL: V(.08, .37, .06) });

/* ---------- face down ---------- */
const PR = { P: V(0, .14, 0), C: V(.5, .13, 0), H: V(.71, .12, 0), sL: V(.47, .12, -.18), sR: V(.47, .12, .18), hL: V(0, .14, -.1), hR: V(0, .14, .1), // the hips sit higher than the chest joint: the rig's seat is deep
  kL: V(-.46, .08, -.1), aL: V(-.94, .06, -.1), tL: V(-1.08, .035, -.1), kR: V(-.46, .08, .1), aR: V(-.94, .06, .1), tR: V(-1.08, .035, .1) }; // legs a touch longer than the leg, so they lie straight
const PRONE = ['torso', 'footL', 'footR']; // the head rests lightly, nose down; not pinned
// arms set by elbow and wrist (left side given, right mirrored), lifted by up
const arms2 = (e, w, f, up = 0, eu = up * .6) => { const o = {}; for (const s of ['L', 'R']) { const m = v => V(v.x, v.y, -v.z * sd(s));
  Object.assign(o, { ['e' + s]: m(e).add(V(0, eu, 0)), ['w' + s]: m(w).add(V(0, up, 0)), ['f' + s]: m(f).add(V(0, up * 1.05, 0)) }); } return o; };
const lift = (up, ds = .02) => ({ sL: PR.sL.clone().add(V(-.01, ds, 0)), sR: PR.sR.clone().add(V(-.01, ds, 0)) });
const pal = (l, r = V(l.x, l.y, -l.z)) => ({ pL: l, pR: r });
const Y = [V(.69, .06, -.31), V(.9, .06, -.43), V(.99, .055, -.48)], T_ = [V(.47, .06, -.44), V(.47, .06, -.69), V(.47, .055, -.79)];
const I = [V(.73, .06, -.17), V(.98, .06, -.16), V(1.08, .055, -.16)], W = [V(.33, .06, -.4), V(.55, .06, -.52), V(.62, .055, -.6)];
const BY = [V(.22, .07, -.23), V(-.03, .07, -.25), V(-.13, .065, -.25)]; // by the sides, hands next to the thighs
const pr = (A, up, palms, ds) => ({ ...PR, ...arms2(...A, up), ...(up ? lift(up, ds) : {}), ...palms });
const thumbsUpY = pal(V(.5, 0, .87)), thumbsUpT = pal(V(1, 0, 0)), facing = pal(V(0, 0, 1)), thumbsUpW = pal(V(.5, 0, .85));
const raise = (A, palms) => { const d = pr(A, 0, palms), u = pr(A, .1, palms); return [[0, d], [.4, d], [1.3, u], [3.3, u], [4.3, d]]; };
// swimmer: arms hover overhead, sweep wide and down to the hips, and back; ytw: the three shapes in a row, held up
const swim = [[0, pr(I, .09, facing)], [.3, pr(I, .09, facing)], [1.5, pr(T_, .1, thumbsUpT)], [2.7, pr(BY, .1, pal(V(0, 1, 0)))], [3.0, pr(BY, .1, pal(V(0, 1, 0)))], [4.2, pr(T_, .1, thumbsUpT)], [5.4, pr(I, .09, facing)]];
const ytw = [[0, pr(Y, 0, thumbsUpY)], [.3, pr(Y, 0, thumbsUpY)], [1.1, pr(Y, .09, thumbsUpY)], [2.6, pr(Y, .09, thumbsUpY)], [3.4, pr(T_, .1, thumbsUpT)], [4.9, pr(T_, .1, thumbsUpT)],
  [5.7, pr(W, .1, thumbsUpW)], [7.2, pr(W, .1, thumbsUpW)], [8.2, pr(W, 0, thumbsUpW)], [9.2, pr(Y, 0, thumbsUpY)]];
// scapular retraction: arms by the sides; the shoulder blades squeeze back and down, the hands hover
const scDown = pr(BY, 0, PALMS_DOWN), scUp = { ...pr(BY, .05, PALMS_DOWN), sL: PR.sL.clone().add(V(-.04, .04, .01)), sR: PR.sR.clone().add(V(-.04, .04, -.01)) };
// sphinx: propped on the forearms, elbows under the shoulders, hips heavy; a long hold with slow breaths
const sphB = body(V(.453, .32, 0), unit(25), .1, 15); sphB.P = PR.P.clone(); sphB.hL = PR.hL.clone(); sphB.hR = PR.hR.clone();
const sphArms = { eL: V(.43, .05, -.17), wL: V(.68, .05, -.13), fL: V(.78, .04, -.12), eR: V(.43, .05, .17), wR: V(.68, .05, .13), fR: V(.78, .04, .12) };
const sph = { ...PR, ...sphB, ...sphArms, ...PALMS_DOWN }, sphIn = pose(sph, { C: sph.C.clone().add(V(0, .01, 0)) });
// McKenzie press-up: hands beside the shoulders press the chest up, the pelvis stays on the mat
const mkDownArms = { eL: V(.3, .25, -.3), wL: V(.5, .06, -.32), fL: V(.6, .05, -.31), eR: V(.3, .25, .3), wR: V(.5, .06, .32), fR: V(.6, .05, .31) };
const mkDown = { ...PR, C: V(.5, .17, 0), H: V(.71, .15, 0), sL: V(.47, .16, -.18), sR: V(.47, .16, .18), ...mkDownArms, ...PALMS_DOWN }; // the chest rests on the mat
const mkUpB = body(V(.415, .39, 0), unit(34), .1, 20); mkUpB.P = PR.P.clone(); mkUpB.hL = PR.hL.clone(); mkUpB.hR = PR.hR.clone();
const mkUp = { ...PR, ...mkUpB, ...arm(mkUpB, 'L', V(.5, .06, -.3), V(-1, .3, -.5)), ...arm(mkUpB, 'R', V(.5, .06, .3), V(-1, .3, .5)), fL: V(.6, .05, -.29), fR: V(.6, .05, .29), ...PALMS_DOWN };
// most of the way up: the spine can't follow the chest's straight path exactly, so the real shoulders ride a little high there and the hands with them;
// this pose sets the hands (and elbows, half as much) lower to keep them on the mat
const mkMid = (() => { const o = {}; for (const k in mkUp) o[k] = mkDown[k] ? mkDown[k].clone().lerp(mkUp[k], .6) : mkUp[k].clone();
  for (const k of ['wL', 'wR', 'fL', 'fR']) o[k].y -= .03; for (const k of ['eL', 'eR']) o[k].y -= .015; return o; })();
// crocodile breathing: forehead on the backs of the hands, elbows wide; the belly and low back swell with each breath in
const croc = { ...PR, H: V(.71, .19, 0), eL: V(.66, .05, -.33), wL: V(.76, .09, -.1), fL: V(.8, .09, -.01), eR: V(.66, .05, .33), wR: V(.76, .08, .1), fR: V(.8, .08, .01), ...pal(V(0, 1, 0), V(0, 1, 0)) };
const crocIn = pose(croc, { P: croc.P.clone().add(V(0, .012, 0)), hL: croc.hL.clone().add(V(0, .012, 0)), hR: croc.hR.clone().add(V(0, .012, 0)), C: croc.C.clone().add(V(0, .006, 0)) });

const loop = (a, b, t1, t2, t3, t4) => [[0, a], [t1, a], [t2, b], [t3, b], [t4, a]];
const PLANK = [...HANDS, ...FEET];
export default {
  /* push-ups */
  'push-up': { ...base, bendArms: true, view: 'side', name: 'Push-up', cue: 'Rigid plank; lower the chest between the hands, elbows about 45°.', thumbT: 1.6, contact: PLANK, hands: 'flat',
    keys: loop(puTop, puBot, .4, 1.6, 1.8, 2.8) },
  'knee-push-up': { ...base, bendArms: true, view: 'side', name: 'Knee push-up', cue: 'Straight line from knees to head; chest down, press away.', thumbT: 1.6, contact: PLANK, hands: 'flat',
    keys: loop(kpTop, kpBot, .4, 1.6, 1.8, 2.8) },
  'diamond-push-up': { ...base, bendArms: true, name: 'Diamond push-up', cue: 'Hands together under the chest, elbows brush the ribs.', thumbT: 1.6, contact: PLANK, hands: 'flat',
    touch: ['handL-handR', 'upArmL-torso', 'upArmR-torso', 'foreArmL-torso', 'foreArmR-torso'], keys: loop(dpTop, dpBot, .4, 1.6, 1.8, 2.8) },
  'pike-push-up': { ...base, bendArms: true, view: 'side', name: 'Pike push-up', cue: 'Hips high; lower the head toward the mat in front of the hands.', thumbT: 1.6, contact: PLANK, hands: 'flat',
    limits: { hip: [-30, 160] }, keys: loop(pkTop, pkBot, .4, 1.6, 1.8, 2.8) },
  'scapular-push-up': { ...base, view: 'side', name: 'Scapular push-up', cue: 'Arms locked; let the chest sink, then push the floor away.', thumbT: 1.0, contact: PLANK, hands: 'flat',
    keys: [[0, puTop], [.3, puTop], [1.0, scSag], [1.3, scSag], [2.0, scPush], [2.3, scPush], [2.8, puTop]] },
  /* planks */
  'forearm-plank': { ...base, name: 'Forearm plank', cue: 'Elbows under the shoulders, squeeze the glutes, ribs down; breathe.', thumbT: 1.0, contact: ['foreArmL', 'foreArmR', ...FEET], hands: 'flat',
    touch: ['handL-handR'], keys: [[0, fp], [2, fpBreath], [4, fp]] },
  'long-lever-plank': { ...base, name: 'Long-lever plank', cue: 'Elbows a few inches ahead of the shoulders; brace hard.', thumbT: 1.0, contact: ['foreArmL', 'foreArmR', ...FEET], hands: 'flat',
    touch: ['handL-handR'], keys: [[0, ll], [2, llBreath], [4, ll]] },
  'plank-shoulder-tap': { ...base, name: 'Plank shoulder tap', cue: 'Feet wide; tap the opposite shoulder without rocking the hips.', thumbT: 1.1, contact: ['handL', ...FEET], hands: 'flat', side: 'R',
    touch: ['handR-upArmL', 'foreArmR-upArmL', 'handR-torso', 'foreArmR-torso', 'upArmR-torso'], // the arm brushes the chest on its way across
    keys: [[0, stPlank], [.4, stPlank], [.8, stMid], [1.1, stTap], [1.4, stTap], [1.8, stMid], [2.2, stPlank]] },
  'renegade-row': { ...base, view: 'side', name: 'Renegade row', cue: 'Hips square to the mat; row one dumbbell to the hip.', thumbT: 1.3, contact: FEET, hands: 'grip', db: true, side: 'R',
    touch: ['upArmR-torso', 'foreArmR-torso'], keys: loop(rrPlank, rrRow, .4, 1.3, 1.6, 2.5) },
  'knee-side-plank': { ...base, frontDir: V(0, .15, 1), name: 'Knee side plank', cue: 'Elbow under the shoulder, knees down; lift the hips in a line.', thumbT: 2.0, side: 'R', hands: { L: 'relax', R: 'flat' },
    keys: [[0, kspDown], [.6, kspDown], [1.8, kspUp], [5.0, kspUp], [6.2, kspDown]] },
  'side-plank-hip-dip': { ...base, frontDir: V(0, .15, 1), name: 'Side plank hip dip', cue: 'Lower the hips a few inches, then lift them back into line.', thumbT: .4, side: 'R', hands: { L: 'relax', R: 'flat' }, touch: ['handL-thighL', 'foreArmL-thighL', 'handL-torso', 'foreArmL-torso'],
    keys: [[0, spUp], [.4, spUp], [1.4, spDip], [1.6, spDip], [2.6, spUp]] },
  /* face down */
  'prone-y-raise': { ...base, name: 'Prone Y raise', cue: 'Forehead down; lift the arms in a Y, thumbs up, hold two seconds.', thumbT: 2.0, contact: PRONE, hands: 'relax', keys: raise(Y, thumbsUpY) },
  'prone-t-raise': { ...base, name: 'Prone T raise', cue: 'Arms out in a T; squeeze the shoulder blades and lift.', thumbT: 2.0, contact: PRONE, hands: 'relax', keys: raise(T_, thumbsUpT) },
  'prone-w-raise': { ...base, name: 'Prone W raise', cue: 'Elbows bent in a W; lift the forearms higher than the elbows.', thumbT: 2.0, contact: PRONE, hands: 'relax', keys: raise(W, thumbsUpW) },
  'prone-i-raise': { ...base, name: 'Prone I raise', cue: 'Arms long by the ears, palms in; reach, then lift.', thumbT: 2.0, contact: PRONE, hands: 'relax', keys: raise(I, facing) },
  'prone-swimmer-hover': { ...base, name: 'Prone swimmer', cue: 'Arms hover overhead, sweep wide to the hips and back.', thumbT: 1.5, contact: PRONE, hands: 'relax', keys: swim },
  'floor-ytw-squeeze': { ...base, name: 'Floor Y-T-W', cue: 'Y, then T, then W, each held up with the shoulder blades squeezed.', thumbT: 4.0, contact: PRONE, hands: 'relax', keys: ytw },
  'prone-scapular-retraction': { ...base, name: 'Prone scapular squeeze', cue: 'Draw the shoulder blades back and down; the hands just hover.', thumbT: 1.5, contact: PRONE, hands: 'relax',
    keys: [[0, scDown], [.4, scDown], [1.2, scUp], [3.2, scUp], [4.0, scDown]] },
  'sphinx-pose': { ...base, limits: { hip: [-45, 150] }, // the back arches; the check reads it at the hip name: 'Sphinx pose', cue: 'Elbows under the shoulders, hips heavy; breathe slowly.', thumbT: 1.0, contact: ['foreArmL', 'foreArmR', ...FEET], hands: 'flat',
    keys: [[0, sph], [2.5, sphIn], [5, sph]] },
  'mckenzie-press-up': { ...base, bendArms: true, view: 'side', limits: { hip: [-60, 150] }, // the back arches; the check reads it at the hip
    name: 'McKenzie press-up', cue: 'Pelvis stays down; press up only as far as feels calm.', thumbT: 1.8, contact: [...HANDS, ...FEET], hands: 'flat',
    keys: [[0, mkDown], [.4, mkDown], [1.12, mkMid], [1.6, mkUp], [2.2, mkUp], [2.8, mkMid], [3.6, mkDown]] },
  'crocodile-breathing': { ...base, name: 'Crocodile breathing', cue: 'Forehead on the hands; breathe into the belly and low back.', thumbT: 2.5, contact: ['torso', ...FEET], hands: 'relax',
    touch: ['head-handL', 'head-handR', 'handL-handR'], keys: [[0, croc], [2.5, crocIn], [3.0, crocIn], [6.0, croc]] },
};
// the pose helpers, shared with later batches
export { body, onToes, forearms, plankPose, planted, puArms, flare };
