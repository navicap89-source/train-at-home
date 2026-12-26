// 3D lab: a character player that drives any humanoid skeleton with the same exercise motions.
import * as THREE from './vendor/three-lab.min.js';
const { GLTFLoader, OrbitControls } = THREE;
import { buildRoom, buildDiorama, buildLodge, setLookMode, PAL, clayMat, lightAt, nowHour, dress, OUTFITS, buildChair, buildBlock, buildBand, buildKettlebell, buildDumbbell, buildBarbell, buildWall, buildDoor } from './room.js';
import { RoomEnvironment } from './vendor/three-extras.min.js';
import { V, mirror, pose } from './kit.js';
import FLOOR_BACK from './clips/floor-back.js';
import KNEELING from './clips/kneeling.js';
import STANDING from './clips/standing.js';
import UPPER from './clips/upper.js';
import PLANKS from './clips/planks.js';
import FLOOR2 from './clips/floor2.js';
import CHAIRWALL from './clips/chairwall.js';
import BARBELL from './clips/barbell.js';
import LOWER2 from './clips/lower2.js';
import FLOOR3 from './clips/floor3.js';
import EXTRA from './clips/extra.js';

/* ------------------------------------------------------------------ *
 * Skinning: dual quaternions instead of the standard linear blend.
 * Linear blending averages the bones' matrices, so a joint that bends far
 * (a knee in a lunge, an elbow in a curl) or twists (a forearm turning the
 * palm) loses volume and pinches. Blending the bones as dual quaternions
 * keeps the skin's volume. Blender calls this "Preserve Volume"; a model
 * file can't carry it, so it is done here, on the GPU for drawing and on the
 * CPU for the pose checks, which measure the same skin. DQS_MIX blends the
 * two methods (1: dual quaternions only).
 * ------------------------------------------------------------------ */
export const DQS_MIX = globalThis.LAB_DQS_MIX ?? 1;
// share of a forearm's turn (to face the palm) taken by the upper arm rolling in the shoulder while the elbow is near straight
export const ROLL_SHARE = globalThis.LAB_ROLL_SHARE ?? .5; // at most ROLL_MAX (radians) of it
export const ROLL_MAX = (globalThis.LAB_ROLL_MAX ?? 45) * Math.PI / 180;
if (DQS_MIX > 0) {
  const C = THREE.ShaderChunk;
  C.skinning_pars_vertex += /* glsl */`
#ifdef USE_SKINNING
	attribute float dqsMix; // per vertex: 1 dual quaternions, 0 linear (the hips, where dual quaternions bulge); meshes without it stay linear
	vec4 dqsQuat( mat3 m ) { // a rotation matrix as a quaternion (x, y, z, w)
		float tr = m[0][0] + m[1][1] + m[2][2]; float s;
		if ( tr > 0.0 ) { s = sqrt( tr + 1.0 ) * 2.0; return vec4( ( m[1][2] - m[2][1] ) / s, ( m[2][0] - m[0][2] ) / s, ( m[0][1] - m[1][0] ) / s, 0.25 * s ); }
		if ( m[0][0] > m[1][1] && m[0][0] > m[2][2] ) { s = sqrt( 1.0 + m[0][0] - m[1][1] - m[2][2] ) * 2.0; return vec4( 0.25 * s, ( m[1][0] + m[0][1] ) / s, ( m[2][0] + m[0][2] ) / s, ( m[1][2] - m[2][1] ) / s ); }
		if ( m[1][1] > m[2][2] ) { s = sqrt( 1.0 + m[1][1] - m[0][0] - m[2][2] ) * 2.0; return vec4( ( m[1][0] + m[0][1] ) / s, 0.25 * s, ( m[2][1] + m[1][2] ) / s, ( m[2][0] - m[0][2] ) / s ); }
		s = sqrt( 1.0 + m[2][2] - m[0][0] - m[1][1] ) * 2.0; return vec4( ( m[2][0] + m[0][2] ) / s, ( m[2][1] + m[1][2] ) / s, 0.25 * s, ( m[0][1] - m[1][0] ) / s );
	}
	void dqsBone( mat4 b, out vec4 r, out vec4 d, out float sc ) { // one bone's skin transform as a unit dual quaternion and a uniform scale
		mat4 S = bindMatrixInverse * b * bindMatrix; sc = length( S[0].xyz );
		r = dqsQuat( mat3( S ) / sc ); vec3 t = S[3].xyz;
		d = 0.5 * vec4( r.w * t + cross( t, r.xyz ), -dot( t, r.xyz ) );
	}
	void dqsBlend( mat4 bx, mat4 by, mat4 bz, mat4 bw, vec4 w, out vec4 R, out vec4 D, out float sc ) {
		vec4 r0, r1, r2, r3, d0, d1, d2, d3; float s0, s1, s2, s3;
		dqsBone( bx, r0, d0, s0 ); dqsBone( by, r1, d1, s1 ); dqsBone( bz, r2, d2, s2 ); dqsBone( bw, r3, d3, s3 );
		w /= max( w.x + w.y + w.z + w.w, 1e-6 );
		float w1 = dot( r0, r1 ) < 0.0 ? -w.y : w.y, w2 = dot( r0, r2 ) < 0.0 ? -w.z : w.z, w3 = dot( r0, r3 ) < 0.0 ? -w.w : w.w; // the shorter way round
		R = w.x * r0 + w1 * r1 + w2 * r2 + w3 * r3; D = w.x * d0 + w1 * d1 + w2 * d2 + w3 * d3;
		float n = length( R ); R /= n; D /= n; sc = w.x * s0 + w.y * s1 + w.z * s2 + w.w * s3;
	}
	vec3 dqsDir( vec4 R, vec3 v ) { return v + 2.0 * cross( R.xyz, cross( R.xyz, v ) + R.w * v ); }
	vec3 dqsPoint( vec4 R, vec4 D, vec3 p ) { return dqsDir( R, p ) + 2.0 * ( R.w * D.xyz - D.w * R.xyz + cross( R.xyz, D.xyz ) ); }
#endif
`;
  C.skinnormal_vertex = C.skinnormal_vertex.replace('objectNormal = vec4( skinMatrix * vec4( objectNormal, 0.0 ) ).xyz;',
    `vec4 dqR, dqD; float dqS; dqsBlend( boneMatX, boneMatY, boneMatZ, boneMatW, skinWeight, dqR, dqD, dqS );
	objectNormal = normalize( mix( vec4( skinMatrix * vec4( objectNormal, 0.0 ) ).xyz, dqsDir( dqR, objectNormal ), dqsMix ) );`)
    .replace('objectTangent = vec4( skinMatrix * vec4( objectTangent, 0.0 ) ).xyz;',
    `objectTangent = mix( vec4( skinMatrix * vec4( objectTangent, 0.0 ) ).xyz, dqsDir( dqR, objectTangent ), dqsMix );`);
  C.skinning_vertex = C.skinning_vertex.replace('transformed = ( bindMatrixInverse * skinned ).xyz;',
    `vec4 dqR2, dqD2; float dqS2; dqsBlend( boneMatX, boneMatY, boneMatZ, boneMatW, skinWeight, dqR2, dqD2, dqS2 );
	transformed = mix( ( bindMatrixInverse * skinned ).xyz, dqsPoint( dqR2, dqD2, transformed * dqS2 ), dqsMix );`);
  if (!/dqsPoint/.test(C.skinning_vertex) || !/dqsDir/.test(C.skinnormal_vertex)) console.warn('dual-quaternion skinning: shader chunks not as expected; using linear skinning');

  // the same on the CPU (the pose checks, the floor placement): each bone's dual quaternion is worked out once per pose
  const _m = new THREE.Matrix4(), _t = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _lin = new THREE.Vector3();
  const lin = THREE.SkinnedMesh.prototype.applyBoneTransform;
  THREE.SkinnedMesh.prototype.applyBoneTransform = function (index, target) {
    const sk = this.skeleton, bones = sk.bones, g = this.geometry;
    const mixA = g.attributes.dqsMix, mix = mixA ? mixA.getX(index) : 0; if (!mix) return lin.call(this, index, target);
    const rig = this.userData.rig; let key = rig ? rig.poseVer : 0; // the rig counts its poses; a mesh without one hashes its bones
    if (!rig) for (let i = 0; i < bones.length; i++) { const e = bones[i].matrixWorld.elements; key += (e[12] + 3.1 * e[13] + 7.3 * e[14] + 11.7 * e[0] + 13.3 * e[5] + 17.9 * e[10] + 19.1 * e[1]) * (i + 1); }
    if (!this._dq || this._dqKey !== key) {
      this._dqKey = key; const T = this._dq || (this._dq = bones.map(() => ({ r: new THREE.Quaternion(), d: new THREE.Quaternion(), s: 1 })));
      bones.forEach((b, i) => {
        _m.multiplyMatrices(b.matrixWorld, sk.boneInverses[i]).premultiply(this.bindMatrixInverse).multiply(this.bindMatrix).decompose(_t, _q, _s);
        const o = T[i]; o.r.copy(_q); o.s = _s.x;
        o.d.set(.5 * (_q.w * _t.x + _t.y * _q.z - _t.z * _q.y), .5 * (_q.w * _t.y + _t.z * _q.x - _t.x * _q.z), .5 * (_q.w * _t.z + _t.x * _q.y - _t.y * _q.x), -.5 * (_t.x * _q.x + _t.y * _q.y + _t.z * _q.z));
      });
    }
    const si = g.attributes.skinIndex, sw = g.attributes.skinWeight, T = this._dq;
    let R0 = null, rx = 0, ry = 0, rz = 0, rw = 0, dx = 0, dy = 0, dz = 0, dw = 0, sc = 0, wsum = 0;
    for (let k = 0; k < 4; k++) { const w = sw.getComponent(index, k); if (!w) continue; const o = T[si.getComponent(index, k)]; wsum += w;
      if (!R0) R0 = o.r; const ww = R0.dot(o.r) < 0 ? -w : w;
      rx += ww * o.r.x; ry += ww * o.r.y; rz += ww * o.r.z; rw += ww * o.r.w; dx += ww * o.d.x; dy += ww * o.d.y; dz += ww * o.d.z; dw += ww * o.d.w; sc += w * o.s; }
    if (!R0) return lin.call(this, index, target);
    const full = mix * DQS_MIX >= 1; if (!full) { _lin.copy(target); lin.call(this, index, _lin); }
    const n = Math.hypot(rx, ry, rz, rw); rx /= n; ry /= n; rz /= n; rw /= n; dx /= n; dy /= n; dz /= n; dw /= n; sc /= wsum;
    _p.copy(target).multiplyScalar(sc); // rotate, then translate (the dual part)
    const cx = ry * _p.z - rz * _p.y + rw * _p.x, cy = rz * _p.x - rx * _p.z + rw * _p.y, cz = rx * _p.y - ry * _p.x + rw * _p.z;
    _p.x += 2 * (ry * cz - rz * cy); _p.y += 2 * (rz * cx - rx * cz); _p.z += 2 * (rx * cy - ry * cx);
    _p.x += 2 * (rw * dx - dw * rx + ry * dz - rz * dy); _p.y += 2 * (rw * dy - dw * ry + rz * dx - rx * dz); _p.z += 2 * (rw * dz - dw * rz + rx * dy - ry * dx);
    return full ? target.copy(_p) : target.copy(_lin).lerp(_p, mix * DQS_MIX);
  };
}

/* ------------------------------------------------------------------ *
 * Exercise motions
 * Each pose is a set of 3D joint positions (metres, Y up). Only the
 * directions between joints are used, so any character size works.
 * Keys: P pelvis, C chest top, H head, s/e/w shoulder/elbow/wrist,
 * h/k/a/t hip/knee/ankle/toe, with L or R (the character's own side).
 * ------------------------------------------------------------------ */
// Glute bridge: lying on the back, head toward -X, face up. Character's left is -Z.
const bridgeDown = {
  P: V(0, .10, 0), C: V(-.5, .10, 0), H: V(-.72, .12, 0),
  sL: V(-.48, .10, -.18), eL: V(-.2, .05, -.22), wL: V(.06, .04, -.22), fL: V(.16, .03, -.22),
  sR: V(-.48, .10, .18), eR: V(-.2, .05, .22), wR: V(.06, .04, .22), fR: V(.16, .03, .22),
  hL: V(0, .10, -.1), kL: V(.21, .49, -.11), aL: V(.42, .08, -.12), tL: V(.58, .03, -.12),
  hR: V(0, .10, .1), kR: V(.21, .49, .11), aR: V(.42, .08, .12), tR: V(.58, .03, .12),
  pL: V(0, -1, 0), pR: V(0, -1, 0), // palms flat on the mat
};
// up: the shoulders, head and arms stay exactly where they were; the hips rise on an arc about the shoulder blades (the trunk keeps
// its length, so they come a little toward the head) and the knees travel forward over the planted feet
const bridgeUp = pose(bridgeDown, {
  P: V(-.056, .33, 0),
  hL: V(-.056, .33, -.1), kL: V(.36, .53, -.11), aL: V(.42, .08, -.12), tL: V(.58, .03, -.12),
  hR: V(-.056, .33, .1), kR: V(.36, .53, .11), aR: V(.42, .08, .12), tR: V(.58, .03, .12),
});

// Bird dog: on hands and knees, head toward +X, face down. Character's left is -Z.
const birdTable = {
  P: V(0, .53, 0), C: V(.5, .55, 0), H: V(.68, .61, 0), pL: V(0, -1, 0), pR: V(0, -1, 0), // palms flat on the mat (the fingers set the forearm's roll)
  sL: V(.5, .55, -.18), eL: V(.5, .33, -.17), wL: V(.5, .10, -.16), fL: V(.6, .095, -.16),
  sR: V(.5, .55, .18), eR: V(.5, .33, .17), wR: V(.5, .10, .16), fR: V(.6, .095, .16),
  hL: V(0, .53, -.1), kL: V(0, .08, -.1), aL: V(-.45, .06, -.1), tL: V(-.6, .04, -.1),
  hR: V(0, .53, .1), kR: V(0, .08, .1), aR: V(-.45, .06, .1), tR: V(-.6, .04, .1),
};
const birdReach = pose(birdTable, { // right arm forward, left leg back
  eR: V(.8, .57, .18), wR: V(1.08, .58, .18), fR: V(1.18, .58, .18), pR: V(0, 0, -1), // thumb up
  kL: V(-.45, .54, -.1), aL: V(-.9, .55, -.1), tL: V(-.95, .41, -.1),
});

/* ---- standing and kneeling moves face +X (character's left is -Z) ---- */
const hang = (sx, y = 1.45, fw = 0) => ({ // arms hanging from shoulders at height y, hands slightly forward by fw
  sL: V(sx, y, -.18), eL: V(sx + fw * .5, y - .28, -.2), wL: V(sx + fw, y - .55, -.2), fL: V(sx + fw, y - .65, -.2),
  sR: V(sx, y, .18), eR: V(sx + fw * .5, y - .28, .2), wR: V(sx + fw, y - .55, .2), fR: V(sx + fw, y - .65, .2),
  pL: V(0, 0, 1), pR: V(0, 0, -1),
});
// Romanian deadlift: hinge at the hips, back flat, dumbbells slide down the thighs
const rdlTop = {
  P: V(0, .98, 0), C: V(0, 1.48, 0), H: V(.02, 1.68, 0), ...hang(0, 1.45, .04),
  hL: V(0, .98, -.1), kL: V(.03, .53, -.1), aL: V(0, .08, -.1), tL: V(.15, .02, -.1),
  hR: V(0, .98, .1), kR: V(.03, .53, .1), aR: V(0, .08, .1), tR: V(.15, .02, .1),
};
// the bottom: the hips go well back (not the chest forward), the knees keep the same soft bend, the back stays straight at about
// 65 degrees, and the dumbbells hang at the knees, close to the legs (the arms a touch behind the shoulders)
const rdlBottom = {
  P: V(-.28, .92, 0), M: V(-.054, 1.026, 0), C: V(.173, 1.131, 0), H: V(.354, 1.246, 0), ...hang(.155, 1.1, -.05),
  hL: V(-.28, .92, -.1), kL: V(.03, .51, -.1), aL: V(0, .08, -.1), tL: V(.15, .02, -.1),
  hR: V(-.28, .92, .1), kR: V(.03, .51, .1), aR: V(0, .08, .1), tR: V(.15, .02, .1),
};
// Split squat: left foot forward, right heel up behind, drop the back knee toward the floor
const splitTop = {
  P: V(0, .9, 0), C: V(0, 1.4, 0), H: V(.02, 1.6, 0), ...hang(0, 1.37, 0),
  hL: V(0, .9, -.1), kL: V(.2, .48, -.12), aL: V(.32, .08, -.12), tL: V(.47, .02, -.12),
  hR: V(0, .9, .1), kR: V(-.16, .48, .12), aR: V(-.45, .12, .12), tR: V(-.35, .02, .12), // the back toes stay on one spot; the heel rises about them
};
const splitBottom = {
  P: V(.02, .56, 0), C: V(.02, 1.06, 0), H: V(.04, 1.26, 0), ...hang(.02, 1.03, 0),
  hL: V(.02, .56, -.1), kL: V(.4, .5, -.12), aL: V(.32, .08, -.12), tL: V(.47, .02, -.12), // the front foot stays where it was at the top
  hR: V(.02, .56, .1), kR: V(-.08, .12, .12), aR: V(-.41, .148, .12), tR: V(-.35, .02, .12),
};
// Half-kneeling hip flexor stretch: right knee down, tuck the pelvis and shift forward
const hipKneel = {
  P: V(0, .53, 0), C: V(0, 1.03, 0), H: V(.02, 1.23, 0), ...hang(0, 1.0, .03),
  hL: V(0, .53, -.1), kL: V(.44, .52, -.12), aL: V(.46, .08, -.12), tL: V(.61, .02, -.12),
  hR: V(0, .53, .1), kR: V(0, .08, .12), aR: V(-.46, .07, .12), tR: V(-.6, .03, .12),
};
const hipStretch = {
  P: V(.12, .5, 0), C: V(.1, 1.0, 0), H: V(.12, 1.2, 0), ...hang(.1, .97, .03),
  hL: V(.12, .5, -.1), kL: V(.54, .48, -.12), aL: V(.46, .08, -.12), tL: V(.61, .02, -.12),
  hR: V(.12, .5, .1), kR: V(0, .08, .12), aR: V(-.46, .07, .12), tR: V(-.6, .03, .12),
};
// Cat-cow: on hands and knees, the middle of the back (M) drops then rounds up
const table = { ...birdTable, M: V(.25, .56, 0) };
const cow = pose(table, { M: V(.25, .47, 0), H: V(.66, .77, 0) }); // chest forward, looking ahead
const cat = pose(table, { M: V(.25, .67, 0), C: V(.5, .53, 0), H: V(.64, .43, 0) }); // head drops gently, looking back towards the knees
// 90/90 hip switches: sitting, hands behind, both knees swing from one side to the other
const sit = {
  P: V(0, .12, 0), C: V(-.12, .61, 0), H: V(-.1, .81, 0),
  sL: V(-.12, .58, -.18), eL: V(-.25, .33, -.23), wL: V(-.36, .05, -.26), fL: V(-.46, .03, -.26),
  sR: V(-.12, .58, .18), eR: V(-.25, .33, .23), wR: V(-.36, .05, .26), fR: V(-.46, .03, .26), pL: V(0, -1, 0), pR: V(0, -1, 0),
  hL: V(0, .12, -.1), kL: V(.14, .5, -.36), aL: V(.36, .06, -.42), tL: V(.5, .02, -.45),
  hR: V(0, .12, .1), kR: V(.14, .5, .36), aR: V(.36, .06, .42), tR: V(.5, .02, .45),
};
// knees down to the left, feet wide (they pivot rather than travel): the left thigh points forward and out, its shin forward and in;
// the right thigh out to the side, its shin back; both hips and knees near 90°
const sit9090 = pose(sit, {
  kL: V(.25, .09, -.45), aL: V(.55, .07, -.15), tL: V(.64, .03, -.05),
  kR: V(.15, .09, .52), aR: V(-.25, .07, .68), tR: V(-.38, .03, .74),
});
// Lying on the right side, facing the camera (+Z): the top (left) leg lifts
const sideDown = {
  P: V(0, .22, 0), C: V(-.5, .24, 0), H: V(-.72, .2, 0),
  sR: V(-.48, .08, 0), eR: V(-.76, .07, 0), wR: V(-1.02, .07, 0), fR: V(-1.12, .07, 0),
  sL: V(-.48, .42, 0), eL: V(-.43, .26, .16), wL: V(-.4, .03, .24), fL: V(-.38, .01, .34), pL: V(0, -1, 0), pR: V(0, 1, 0),
  // both legs straight at full length (a short pose leg bends at the knee); the top one rests on the bottom one, ankle on ankle
  hR: V(0, .12, 0), kR: V(.465, .1, 0), aR: V(.93, .08, 0), tR: V(.96, .04, .14),
  hL: V(0, .32, 0), kL: V(.465, .26, 0), aL: V(.93, .19, 0), tL: V(.96, .15, .14),
};
const sideUp = pose(sideDown, { kL: V(.4245, .513, 0), aL: V(.849, .7065, 0), tL: V(.889, .676, .14) });
// Side plank on the right forearm, facing the camera (+Z)
const plankUp = {
  P: V(0, .36, 0), C: V(-.5, .5, 0), H: V(-.7, .56, 0),
  sR: V(-.5, .32, 0), eR: V(-.5, .04, 0), wR: V(-.5, .04, .27), fR: V(-.5, .03, .37),
  sL: V(-.5, .68, 0), eL: V(-.27, .6, .06), wL: V(-.02, .5, .06), fL: V(.08, .47, .06), pL: V(1, 0, 0), pR: V(0, -1, 0),
  // straight legs at full length, the knees on the line from hip to ankle: lowering bends the body at the hips, never the knees
  hR: V(0, .26, 0), kR: V(.465, .165, 0), aR: V(.93, .07, 0), tR: V(.96, .03, .14),
  hL: V(0, .46, 0), kL: V(.47, .315, 0), aL: V(.94, .17, 0), tL: V(.97, .13, .14),
};
const plankDown = pose(plankUp, { P: V(0, .13, 0), hR: V(0, .04, 0), hL: V(0, .24, 0), kR: V(.465, .055, 0), kL: V(.47, .205, 0),
  wL: V(-.02, .36, .06), eL: V(-.27, .52, .06), fL: V(.08, .33, .06) });
// Lying spinal twist: on the back, arms out, both knees drop to one side
const supine = pose(bridgeDown, {
  eL: V(-.48, .08, -.46), wL: V(-.48, .06, -.72), fL: V(-.48, .05, -.82),
  eR: V(-.48, .08, .46), wR: V(-.48, .06, .72), fR: V(-.48, .05, .82), pL: V(0, 1, 0), pR: V(0, 1, 0),
});
const twisted = pose(supine, {
  P: V(0, .14, 0), hL: V(0, .22, -.06), hR: V(0, .06, .08),
  kR: V(.3, .06, .4), aR: V(.55, .06, .06), tR: V(.7, .03, .06),
  kL: V(.28, .18, .3), aL: V(.55, .17, 0), tL: V(.7, .14, 0),
});

const stand = {
  P: V(0, 1, 0), C: V(0, 1.5, 0), H: V(0, 1.7, 0),
  sL: V(.18, 1.45, 0), eL: V(.2, 1.17, 0), wL: V(.21, .9, 0), fL: V(.21, .8, 0), sR: V(-.18, 1.45, 0), eR: V(-.2, 1.17, 0), wR: V(-.21, .9, 0), fR: V(-.21, .8, 0),
  hL: V(.1, 1, 0), kL: V(.1, .55, 0), aL: V(.1, .08, 0), tL: V(.1, 0, .15), hR: V(-.1, 1, 0), kR: V(-.1, .55, 0), aR: V(-.1, .08, 0), tR: V(-.1, 0, .15),
  pL: V(-1, 0, 0), pR: V(1, 0, 0),
};
export const DEBUG_POSES = { stand };
export const EXERCISES = {
  rdl: {
    name: 'Romanian deadlift', cue: 'Push the hips back, soft knees, back flat – dumbbells close to the legs.',
    frontDir: V(1, .15, 0), mat: true, view: 'side', thumbT: 2.9, db: true, hands: 'grip', // the fingers close round the handles
    keys: [[0, rdlTop], [.6, rdlTop], [2.6, rdlBottom], [3.2, rdlBottom], [4.6, rdlTop]],
  },
  side: {
    name: 'Side-lying leg raise', cue: 'Lift the top leg slowly, toes forward – don\u2019t roll back.',
    frontDir: V(0, .15, 1), mat: true, view: 'side', thumbT: 2.0, hands: 'flat', contact: ['torso', 'upArmR', 'foreArmR', 'shinR', 'footR', 'handL'], // open hands, flat on the mat; the top hand rests on it
    keys: [[0, sideDown], [.5, sideDown], [1.7, sideUp], [2.3, sideUp], [3.6, sideDown]],
  },
  plank: {
    name: 'Side plank', cue: 'Elbow under the shoulder, hips up, one straight line.',
    frontDir: V(0, .15, 1), mat: true, view: 'angle', thumbT: 3.0, side: 'R', hands: { R: 'flat' }, // the hand on the floor lies flat
    keys: [[0, plankDown], [.6, plankDown], [1.8, plankUp], [5.0, plankUp], [6.2, plankDown]],
  },
  split: {
    name: 'Split squat', cue: 'Drop straight down, front knee over the foot, chest tall.',
    frontDir: V(1, .15, 0), mat: true, view: 'side', thumbT: 2.5, db: true, hands: 'grip', // fingers round the handles
    pin: ['aR'], contact: ['footL', 'footR'], // the back foot stays planted where it is (the heel lifts, the toes don't slide)
    keys: [[0, splitTop], [.5, splitTop], [2.2, splitBottom], [2.7, splitBottom], [4.2, splitTop]],
  },
  hipflex: {
    name: 'Hip flexor stretch', cue: 'Tuck the tailbone, squeeze the back glute, shift forward a little.',
    frontDir: V(1, .15, 0), mat: true, view: 'side', thumbT: 4.0, steady: true, side: 'R',
    keys: [[0, hipKneel], [.8, hipKneel], [2.6, hipStretch], [6.0, hipStretch], [7.6, hipKneel]],
  },
  hips9090: {
    name: '90/90 hip switches', cue: 'Slow switches, chest tall, hands behind you.',
    frontDir: V(1, .35, 0), mat: true, view: 'front', thumbT: 2.7,
    keys: [[0, sit], [.3, sit], [2.0, sit9090], [3.4, sit9090], [5.1, sit], [5.4, sit], [7.1, mirror(sit9090)], [8.5, mirror(sit9090)], [10.2, sit]],
  },
  catcow: {
    name: 'Cat-cow', cue: 'Inhale: belly drops, look forward. Exhale: round the back up.',
    frontDir: V(1, .15, 0), mat: true, view: 'side', thumbT: 6.0, steady: true, contact: ['shinL', 'shinR', 'footL', 'footR', 'handL', 'handR'], hands: 'flat',
    keys: [[0, table], [.3, table], [2.3, cow], [3.1, cow], [5.6, cat], [6.4, cat], [8.4, table]],
  },
  twist: {
    name: 'Lying spinal twist', cue: 'Shoulders heavy on the floor, knees drop to one side, breathe slowly.',
    frontDir: V(1, .15, 0), mat: true, view: 'top', thumbT: 4.0, side: 'L', // one side, held (the timer runs left, then right)
    keys: [[0, supine], [.4, supine], [2.4, mirror(twisted)], [6.4, mirror(twisted)], [8.4, supine], [8.8, supine]],
  },
  bridge: {
    name: 'Glute bridge', cue: 'Squeeze your glutes to lift, ribs down, pause at the top.',
    frontDir: V(1, .15, 0), mat: true, view: 'angle', thumbT: 2.4, hands: 'flat', // palms flat on the mat, held there
    contact: ['torso', 'head', 'handL', 'handR', 'footL', 'footR'], anchor: ['upArmL', 'upArmR'], // the shoulders (and so the arms) never slide
    keys: [[0, bridgeDown], [.5, bridgeDown], [1.8, bridgeUp], [3.0, bridgeUp], [4.3, bridgeDown]],
  },
  birddog: {
    name: 'Bird dog', cue: 'Reach long through the opposite hand and heel – keep the hips level.',
    frontDir: V(1, .15, 0), mat: true, view: 'side', thumbT: 2.6, steady: true, hands: 'flat', toes: false, autoContact: true, // the lifting foot just follows the leg; planted hands sit on the mat
    keys: [[0, birdTable], [.4, birdTable], [1.9, birdReach], [3.4, birdReach], [4.7, birdTable], [5.1, birdTable],
      [6.6, mirror(birdReach)], [8.1, mirror(birdReach)], [9.4, birdTable]],
  },
};
Object.assign(EXERCISES, FLOOR_BACK, KNEELING, STANDING, UPPER, PLANKS, FLOOR2, CHAIRWALL, BARBELL, LOWER2, FLOOR3, EXTRA); // batch 1: moves lying on the back; batch 2: hands and knees, kneeling
// standing at rest, for the character preview in the app's settings (breathing comes from the life layer)
EXERCISES.idle = { name: 'Standing', cue: 'Relaxed and tall.', frontDir: V(.35, .12, 1), view: 'front', thumbT: 0, keys: [[0, stand], [6, stand]] };
const ease = t => t * t * (3 - 2 * t);

/* Rep timing. Between two key poses the body used to glide at one even
 * rhythm. Real reps don't: the lift (the body or weight going up against
 * gravity) is quicker, speeds up fast and slows into the top; the lowering is
 * slower and steady, easing in and out. Each moving segment is sorted by how
 * far it raises the body's centre of mass (weights in the hands count):
 * lifting, lowering, or neither (stretches, circles, steps). Then
 *  - the lifting and lowering segments of a move share their time up to
 *    1 : 1.6, unless the clip is already timed that way (tempo squat, curls);
 *  - each gets its speed curve: velocity rising and falling on smooth ramps
 *    (short ramp up, long ramp down for a lift; equal ones for a lowering).
 * The cycle keeps its length and holds keep theirs. Stretches (any hold of
 * 3 s or more) and clips with tempo: false (swings, which snap, and the
 * mobility flows, which move evenly both ways) keep the even glide. */
const ramp = x => x * x * x - x * x * x * x / 2; // the distance covered while speed rises smoothly from 0 to 1 over x in 0..1, per unit of time
function speedCurve(u, a1, a2) { // 0..1 → 0..1: speed ramps up over a1, holds, ramps down over a2
  const v = 1 / (1 - (a1 + a2) / 2);
  if (u < a1) return v * a1 * ramp(u / a1);
  if (u > 1 - a2) return 1 - v * a2 * ramp((1 - u) / a2);
  return v * (a1 / 2 + u - a1);
}
const SHAPE = { up: [.2, .42], down: [.32, .32] };
function centreY(p, load) { // the body's centre of mass height (rough segment masses), with any weight in the hands
  const mid = (a, b) => a && b ? (a.y + b.y) / 2 : (a || b || { y: 0 }).y, parts = [[mid(p.P, p.C), .43], [p.H && p.H.y, .08]];
  for (const s of 'LR') parts.push([mid(p['h' + s] || p.P, p['k' + s]), .1], [mid(p['k' + s], p['a' + s]), .045], [p['a' + s] && p['a' + s].y, .015],
    [mid(p['s' + s], p['e' + s]), .028], [mid(p['e' + s], p['w' + s]), .022], [p['w' + s] && p['w' + s].y, load[s]]);
  let y = 0, m = 0; for (const [h, w] of parts) if (h != null && w) { y += h * w; m += w; } return y / m;
}
function handLoad(ex) { // weights held, as a share of body mass
  const h = { L: 0, R: 0 };
  for (const q of ex.props || []) { const w = { bar: .3, kb: .15, db: .12 }[q.type]; if (!w) continue;
    if (q.hand === 'both' || q.type === 'bar') { h.L += w / 2; h.R += w / 2; } else h[q.hand || 'R'] += w; }
  if (ex.db === true) { h.L += .1; h.R += .1; } else if (ex.db) h[ex.db] += .1;
  return h;
}
export function retime(ex) {
  const K = ex.keys; if (!K || ex.tempo === false || K.some((k, i) => i && k[1] === K[i - 1][1] && k[0] - K[i - 1][0] >= 3)) return ex;
  const load = handLoad(ex), seg = K.slice(1).map((k, i) => { const d = k[0] - K[i][0], hold = k[1] === K[i][1], dy = hold ? 0 : centreY(k[1], load) - centreY(K[i][1], load);
    const s = Math.min(1, Math.max(0, (Math.abs(dy) - .015) / .05)); return { d, dy, s, kind: s > 0 ? (dy > 0 ? 'up' : 'down') : '' }; });
  const big = Math.max(...seg.map(g => Math.abs(g.dy))); if (big < .04) return ex; // nothing much lifts: leave it
  const Tu = seg.reduce((a, g) => a + (g.kind === 'up' ? g.d : 0), 0), Td = seg.reduce((a, g) => a + (g.kind === 'down' ? g.d : 0), 0);
  const R = 1 + .6 * Math.min(1, (big - .04) / .06); // lowering : lifting, up to 1.6
  if (Tu > 0 && Td > 0 && Td / Tu < R) { const a = (Tu + Td) / ((1 + R) * Tu), b = R * a * Tu / Td; for (const g of seg) g.d *= g.kind === 'up' ? a : g.kind === 'down' ? b : 1; }
  const T = [K[0][0]]; for (const g of seg) T.push(T[T.length - 1] + g.d);
  const remap = t => { if (t == null) return t; let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++; const f = (t - K[i][0]) / (K[i + 1][0] - K[i][0] || 1); return T[i] + (T[i + 1] - T[i]) * Math.min(1, Math.max(0, f)); };
  const keys = K.map((k, i) => { const g = seg[i - 1], out = [+T[i].toFixed(4), k[1]]; if (g && g.kind) out.push({ shape: SHAPE[g.kind], s: g.s }); return out; });
  const props = ex.props && ex.props.map(q => q.t != null || q.when ? { ...q, ...(q.t != null ? { t: remap(q.t) } : {}), ...(q.when ? { when: q.when.map(remap) } : {}) } : q); // a prop's moment (t) and window (when) move with the keys
  return { ...ex, keys, thumbT: remap(ex.thumbT), ...(props ? { props } : {}), timedFrom: K };
}
// Strokes: consecutive moving segments that keep going the same way (the halves of a curl, the step and drop of a lunge, the points of a
// circle) play as one stroke, with one speed curve across them, instead of stopping at every key. A stroke ends at a hold, where the motion
// turns back or sharply (over about 70°), or where a lift turns into a lowering. Clips with flow: false stop at every key
// (steps of the hands or along a wall, and a few whose clean-up is tuned to it).
const JOINT = /^(P|M|C|H|[sewfhkat][LR])$/;
function strokes(ex) {
  const K = ex.keys; if (!K || K.length < 2 || ex.flow === false) return ex;
  const moving = i => K[i + 1][1] !== K[i][1], kind = i => { const m = K[i + 1][2]; return m && m.shape ? (m.shape === SHAPE.up ? 'up' : 'down') : ''; };
  const disp = i => { const a = K[i][1], b = K[i + 1][1], d = {}; for (const k in a) if (JOINT.test(k) && b[k]) d[k] = b[k].clone().sub(a[k]); return d; };
  const goesOn = i => { const d1 = disp(i), d2 = disp(i + 1); let dot = 0, n1 = 0, n2 = 0; for (const k in d1) if (d2[k]) { dot += d1[k].dot(d2[k]); n1 += d1[k].lengthSq(); n2 += d2[k].lengthSq(); }
    const ka = kind(i), kb = kind(i + 1); return n1 > 1e-8 && n2 > 1e-8 && dot / Math.sqrt(n1 * n2) > .34 && !(ka && kb && ka !== kb); };
  const keys = K.map(k => [...k]);
  for (let i = 0; i < K.length - 1;) { if (!moving(i)) { i++; continue; }
    let j = i + 1; while (j < K.length - 1 && moving(j) && goesOn(j - 1)) j++; // segments i..j-1 make one stroke, keys i..j
    let best = null; for (let q = i; q < j; q++) { const m = K[q + 1][2]; if (m && m.shape && (!best || m.s > best.s)) best = m; }
    for (let q = i; q < j; q++) keys[q + 1][2] = { ...(best || {}), c0: i, c1: j };
    i = j; }
  return { ...ex, keys };
}
for (const id in EXERCISES) EXERCISES[id] = strokes(retime(EXERCISES[id]));

// the pose at a point x along the path through the keys (in the clip's own time, but straight from key to key: no speed curve)
export function poseOnPath(ex, x) {
  const K = ex.keys; let j = 0; while (j < K.length - 2 && x > K[j + 1][0]) j++;
  const [s0, a] = K[j], [s1, b] = K[j + 1], f = Math.min(1, Math.max(0, (x - s0) / (s1 - s0 || 1)));
  const o = {}; for (const k in a) o[k] = b[k] ? a[k].clone().lerp(b[k], f) : a[k].clone(); for (const k in b) if (!a[k]) o[k] = b[k].clone(); // optional keys (qL, qR) may be on one pose only
  return o;
}
export function poseAt(ex, time) { return poseOn(ex, pathAt(ex, time)); }
// how far along the path through the keys the body is at a time: each stroke follows its speed curve
export function pathAt(ex, time) {
  const K = ex.keys, dur = K[K.length - 1][0], t = time >= 0 && time <= dur ? time : ((time % dur) + dur) % dur; // the very end stays the end
  let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++;
  const tm = K[i + 1][2], clamp = x => Math.min(1, Math.max(0, x)),
    curve = u => tm && tm.shape ? ease(u) + (speedCurve(u, ...tm.shape) - ease(u)) * tm.s : ease(u),
    T0 = K[tm ? tm.c0 : i][0], T1 = K[tm ? tm.c1 : i + 1][0],
    at = T0 + curve(clamp((t - T0) / (T1 - T0 || 1))) * (T1 - T0);
  return at;
}
function poseOn(ex, at) { // the pose at a point along the path, with the clean-up's offsets for this body
  const clamp = x => Math.min(1, Math.max(0, x)), o = markW(poseOnPath(ex, at));
  if (ex.adj) { // the clean-up's offsets for this body, measured at points along the path, blended between them
    const A = ex.adj; let n = 0; while (n < A.length - 2 && at > A[n + 1][0]) n++;
    const [p0, d0] = A[n], [p1, d1] = A[n + 1], g = p1 - p0 > 1e-6 ? clamp((at - p0) / (p1 - p0)) : 0;
    for (const k in d0) o[k].addScaledVector(d0[k], 1 - g); for (const k in d1) o[k].addScaledVector(d1[k], g);
  }
  return o;
}

/* ------------------------------------------------------------------ *
 * Fitting: the poses are drawn for a reference body (legs .92 m from hip
 * to ankle). Each character gets them scaled to its size, then adjusted
 * to its own limb lengths so whatever touches the floor stays on it.
 * ------------------------------------------------------------------ */
const REF_LEG = .92, LOW = .12, LOW_W = .17;
// a wrist planted in the clip (below LOW there) stays planted up to LOW_W once the clean-up lifts it: the body's own chest can sit lower
// than the pose's (a rounded back), and its straight arms then need the hand higher. Wrists the clip holds up, or whose forearm lies
// on the floor too, are judged as before
const markW = (o, src = o) => { if (o.wL || o.wR) Object.defineProperty(o, 'wp', { value: { L: !!src.wL && src.wL.y < LOW && !(src.eL && src.eL.y < LOW), R: !!src.wR && src.wR.y < LOW && !(src.eR && src.eR.y < LOW) }, enumerable: false, configurable: true }); return o; };
const lowOf = (p, k) => p[k].y < (k[0] === 'w' && p.wp && p.wp[k[1]] ? LOW_W : LOW);
const dirTo = (a, b) => b.clone().sub(a).normalize();
function ik2(root, end, l1, l2, poleAt) { // knee/elbow position for a two-bone limb
  const d = end.clone().sub(root), dist = Math.min(d.length(), (l1 + l2) * .999), u = d.normalize();
  const a = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  const pole = poleAt.clone().sub(root); pole.sub(u.clone().multiplyScalar(pole.dot(u)));
  if (pole.lengthSq() < 1e-10) pole.set(0, 1, 0).sub(u.clone().multiplyScalar(u.y));
  return root.clone().add(u.clone().multiplyScalar(a)).add(pole.normalize().multiplyScalar(h));
}
export function fitPose(p0, D, pins, bendArms) { // pins: joints held where the pose puts them (a heel on a chair), like those on the floor;
  // bendArms: planted hands keep the elbows as posed (push-ups), rather than straightening the arm under the shoulder
  const sc = (D.thigh + D.shin) / REF_LEG, p = {};
  for (const k in p0) p[k] = /^[pq][LR]$/.test(k) ? p0[k].clone() : p0[k].clone().multiplyScalar(sc);
  const low = k => lowOf(p0, k) || !!(pins && pins.includes(k)), shift = (keys, dy) => keys.forEach(k => { if (p[k]) p[k].y += dy; });
  // legs: a kneeling knee sets the hip height; a planted foot bends the knee to reach it
  const dys = [];
  for (const s of ['L', 'R']) { // the hip sits a thigh's length from the knee, keeping its distance along the floor (upright, or sitting back toward the heels)
    const k = p['k' + s], h = p['h' + s], d = dirTo(k, h); if (!low('k' + s) || d.y <= .2) continue;
    const across = Math.hypot(h.x - k.x, h.z - k.z);
    dys.push(k.y + (across < D.thigh * .98 ? Math.sqrt(D.thigh * D.thigh - across * across) : d.y * D.thigh) - h.y);
  }
  if (dys.length) {
    const dy = dys.reduce((a, b) => a + b) / dys.length;
    shift(['P', 'M', 'C', 'H', 'G', 'hL', 'hR', 'sL', 'sR', 'eL', 'eR', 'wL', 'wR', 'fL', 'fR'], dy);
    for (const s of ['L', 'R']) if (!low('k' + s)) shift(low('a' + s) ? ['k' + s] : ['k' + s, 'a' + s, 't' + s], dy); // a planted front foot stays put
  }
  for (const s of ['L', 'R']) {
    const h = p['h' + s], k = p['k' + s], a = p['a' + s], t = p['t' + s], ta = t.clone().sub(a);
    if (low('k' + s) && dys.length) { const na = k.clone().add(dirTo(k, a).multiplyScalar(D.shin)); p['a' + s] = na; p['t' + s] = na.clone().add(ta); }
    else if (low('a' + s)) p['k' + s] = ik2(h, a, D.thigh, D.shin, k);
    else { const nk = h.clone().add(dirTo(h, k).multiplyScalar(D.thigh)), na = nk.clone().add(dirTo(k, a).multiplyScalar(D.shin)); p['k' + s] = nk; p['a' + s] = na; p['t' + s] = na.clone().add(ta); }
  }
  // arms: a hand pressing into the floor sets the shoulder height
  const arm = D.upArm + D.foreArm, ady = [];
  const onElbow = s => low('e' + s) && dirTo(p['e' + s], p['s' + s]).y > .7; // forearm on the floor (side plank)
  for (const s of ['L', 'R']) {
    if (onElbow(s)) ady.push(p['e' + s].y + dirTo(p['e' + s], p['s' + s]).y * D.upArm - p['s' + s].y);
    else if (low('w' + s) && dirTo(p['w' + s], p['s' + s]).y > .7 && !bendArms) ady.push(p['w' + s].y + dirTo(p['w' + s], p['s' + s]).y * arm * .985 - p['s' + s].y);
  }
  if (ady.length) {
    const dy = ady.reduce((a, b) => a + b) / ady.length;
    shift(['C', 'H', 'sL', 'sR'], dy); if (p.M) p.M.y += dy / 2;
    for (const s of ['L', 'R']) if (!low('w' + s)) shift(['e' + s, 'w' + s, 'f' + s], dy);
  }
  // the body's own shoulders sit wider than the clip's: hands brought together (one weight in both hands, hands clasped) stay where
  // the clip put them, the arms reaching in from the real shoulders; hands held well apart keep their arm angles, as before
  const acr = p.sL.clone().sub(p.sR), widen = D.shW ? Math.max(0, (D.shW - acr.length()) / 2) : 0; acr.normalize();
  const gap0 = p0.wL && p0.wR ? p0.wL.distanceTo(p0.wR) * sc : 1, keep = 1 - THREE.MathUtils.clamp((gap0 - .2) / .2, 0, 1);
  for (const s of ['L', 'R']) {
    const sh = p['s' + s], e = p['e' + s], w = p['w' + s], fw = p['f' + s].clone().sub(w);
    if (onElbow(s)) { const nw = e.clone().add(dirTo(e, w).multiplyScalar(D.foreArm)); p['w' + s] = nw; p['f' + s] = nw.clone().add(fw); }
    else if (low('w' + s)) p['e' + s] = ik2(sh, w, D.upArm, D.foreArm, e);
    else { let ne = sh.clone().add(dirTo(sh, e).multiplyScalar(D.upArm)), nw = ne.clone().add(dirTo(e, w).multiplyScalar(D.foreArm));
      if (widen > .002 && keep > 0) { const out = acr.clone().multiplyScalar(s === 'L' ? widen : -widen), sh2 = sh.clone().add(out), tw = nw.clone().addScaledVector(out, 1 - keep).addScaledVector(acr, w.clone().sub(nw).dot(acr) * keep); // and their spacing across the body as posed
        ne = ik2(sh2, tw, D.upArm, D.foreArm, ne.clone().add(out)); nw = tw; p['s' + s] = sh2; }
      p['e' + s] = ne; p['w' + s] = nw; p['f' + s] = nw.clone().add(fw); }
  }
  // hands planted on the floor, a wall or a seat: the collarbones must not drag them off it (see Rig.apply)
  const pl = s => low('e' + s) ? 'elbow' : low('w' + s) ? 'hand' : ''; // forearm planted (side plank, forearms on a wall) or only the hand
  Object.defineProperty(p, 'plant', { value: { L: pl('L'), R: pl('R') }, enumerable: false });
  return p;
}

/* ------------------------------------------------------------------ *
 * Built-in mannequin (made here, no licence needed). Mixamo-style names.
 * ------------------------------------------------------------------ */
export function buildMannequin() {
  const root = new THREE.Group(); root.name = 'Mannequin';
  const M = c => new THREE.MeshStandardMaterial({ color: c, roughness: .75 });
  const shirt = M(0x3f74c4), pants = M(0x2c3140), skin = M(0xe2a57e), hair = M(0x4a2c1d), shoe = M(0x1c1e22), dark = M(0x202124);
  const B = (name, parent, x, y, z) => { const b = new THREE.Bone(); b.name = name; b.position.set(x, y, z); parent.add(b); return b; };
  const add = (bone, geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; bone.add(m); return m; };
  const seg = (bone, to, r, mat) => { // capsule from bone origin to a local point
    const d = to.clone(), len = d.length(), g = new THREE.CapsuleGeometry(r, Math.max(.001, len - r * .6), 6, 14);
    const m = add(bone, g, mat); m.position.copy(d.clone().multiplyScalar(.5));
    m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); return m;
  };
  const hips = B('Hips', root, 0, .95, 0);
  const sp = B('Spine', hips, 0, .10, 0), sp1 = B('Spine1', sp, 0, .13, 0), sp2 = B('Spine2', sp1, 0, .13, 0);
  const neck = B('Neck', sp2, 0, .17, 0), head = B('Head', neck, 0, .09, 0); B('HeadTop_End', head, 0, .22, 0);
  const pel = add(hips, new THREE.CapsuleGeometry(.11, .14, 6, 14), pants, 0, .0, 0); pel.rotation.z = Math.PI / 2; pel.scale.set(1, 1, .9);
  const torso = add(sp1, new THREE.CapsuleGeometry(.15, .3, 8, 18), shirt, 0, .03, 0); torso.scale.set(1.12, 1, .66);
  seg(neck, V(0, .11, 0), .05, skin);
  add(head, new THREE.SphereGeometry(.115, 24, 16), skin, 0, .1, 0);
  const hr = add(head, new THREE.SphereGeometry(.122, 24, 12, 0, Math.PI * 2, 0, Math.PI * .5), hair, 0, .11, -.012); hr.rotation.x = -.42;
  add(head, new THREE.SphereGeometry(.026, 10, 8), skin, 0, .085, .118);
  add(head, new THREE.SphereGeometry(.014, 8, 6), dark, .042, .12, .1);
  add(head, new THREE.SphereGeometry(.014, 8, 6), dark, -.042, .12, .1);
  for (const [S, sx] of [['Left', 1], ['Right', -1]]) {
    const sh = B(S + 'Shoulder', sp2, .04 * sx, .12, 0), arm = B(S + 'Arm', sh, .15 * sx, -.02, 0);
    const fa = B(S + 'ForeArm', arm, .02 * sx, -.29, 0), hand = B(S + 'Hand', fa, 0, -.27, 0); B(S + 'HandEnd', hand, 0, -.09, 0);
    add(arm, new THREE.SphereGeometry(.062, 14, 10), shirt);
    seg(arm, V(.02 * sx, -.29, 0), .054, shirt); seg(fa, V(0, -.27, 0), .042, skin);
    const hm = add(hand, new THREE.SphereGeometry(.05, 12, 10), skin, 0, -.045, 0); hm.scale.set(.75, 1.2, 1);
    const ul = B(S + 'UpLeg', hips, .1 * sx, -.05, 0), lg = B(S + 'Leg', ul, 0, -.43, 0), ft = B(S + 'Foot', lg, 0, -.41, 0);
    const toe = B(S + 'ToeBase', ft, 0, -.04, .13); B(S + 'Toe_End', toe, 0, 0, .06);
    seg(ul, V(0, -.43, 0), .078, pants); seg(lg, V(0, -.41, 0), .06, pants);
    add(ft, new THREE.BoxGeometry(.1, .075, .25), shoe, 0, -.03, .06);
  }
  return root;
}

/* ------------------------------------------------------------------ *
 * Finding the humanoid bones in any model
 * ------------------------------------------------------------------ */
const SLOT_NAMES = ['upLegL', 'upLegR', 'lowLegL', 'lowLegR', 'footL', 'footR', 'upArmL', 'upArmR', 'lowArmL', 'lowArmR', 'handL', 'handR', 'neck', 'head'];
const REQUIRED = ['upLegL', 'upLegR', 'lowLegL', 'lowLegR', 'upArmL', 'upArmR', 'lowArmL', 'lowArmR'];
function sideOf(raw) {
  const n = raw.replace(/_\d+$/, ''), lo = n.toLowerCase();
  if (lo.includes('left')) return 'L';
  if (lo.includes('right')) return 'R';
  const tok = lo.split(/[^a-z0-9]+/);
  if (tok.includes('l')) return 'L';
  if (tok.includes('r')) return 'R';
  if (/[a-z0-9]L$/.test(n) || /^L[A-Z_]/.test(n)) return 'L';
  if (/[a-z0-9]R$/.test(n) || /^R[A-Z_]/.test(n)) return 'R';
  return '';
}
function baseOf(raw) {
  let s = raw.replace(/_\d+$/, '');
  s = s.replace(/[._\- ](l|r|L|R)$/, '').replace(/^(l|r|L|R)[._\- ]/, '').replace(/([a-z0-9])(L|R)$/, '$1');
  s = s.toLowerCase().replace(/mixamorig\d*/g, '').replace(/left|right/g, '');
  s = s.split(/[^a-z0-9]+/).filter(t => !['l', 'r', 'c', 'j', 'bip', 'bip01', 'def', 'org', 'jbip'].includes(t)).join('');
  return s;
}
const BAD = /(end|tip|nub|pole|target|ik|twist|roll|helper|null|finger|thumb|index|middle|ring|pinky|eye|jaw|hair|^ears?$|tongue|teeth)/;
function slotOf(base) {
  if (BAD.test(base)) return null;
  if (/(upleg|upperleg|thigh|femur)/.test(base)) return 'upLeg';
  if (/(lowerleg|lowleg|calf|shin|knee|^leg$|^legs$)/.test(base)) return 'lowLeg';
  if (/(foot|ankle)$/.test(base) || base === 'foot') return 'foot';
  if (/(forearm|lowerarm|lowarm|elbow)/.test(base)) return 'lowArm';
  if (/(upperarm|uparm|^arm$)/.test(base)) return 'upArm';
  if (/^(hand|wrist)$/.test(base)) return 'hand';
  if (/neck/.test(base)) return 'neck';
  if (/^head$/.test(base)) return 'head';
  return null;
}
const depth = o => { let d = 0; while (o.parent) { d++; o = o.parent; } return d; };
const isAncestor = (a, o) => { for (let p = o.parent; p; p = p.parent) if (p === a) return true; return false; };

function findBones(model, gltf) {
  const found = {};
  // 1) VRM avatars carry an explicit humanoid map
  const ext = gltf && gltf.parser && gltf.parser.json.extensions;
  if (ext && (ext.VRMC_vrm || ext.VRM)) {
    const byNode = {}; model.traverse(o => { const a = gltf.parser.associations.get(o); if (a && a.nodes !== undefined) byNode[a.nodes] = o; });
    const map = { leftUpperLeg: 'upLegL', rightUpperLeg: 'upLegR', leftLowerLeg: 'lowLegL', rightLowerLeg: 'lowLegR', leftFoot: 'footL', rightFoot: 'footR',
      leftUpperArm: 'upArmL', rightUpperArm: 'upArmR', leftLowerArm: 'lowArmL', rightLowerArm: 'lowArmR', neck: 'neck', head: 'head', leftToes: 'toeL', rightToes: 'toeR', leftHand: 'handL', rightHand: 'handR' };
    const hb = ext.VRMC_vrm ? Object.entries(ext.VRMC_vrm.humanoid.humanBones).map(([k, v]) => [k, v.node]) : ext.VRM.humanoid.humanBones.map(b => [b.bone, b.node]);
    for (const [k, n] of hb) if (map[k] && byNode[n]) found[map[k]] = byNode[n];
  }
  // 2) otherwise match by name
  if (REQUIRED.some(k => !found[k])) {
    const all = []; model.traverse(o => { if (o.isBone) all.push(o); });
    if (!all.length) model.traverse(o => { if (!o.isMesh && o !== model) all.push(o); });
    for (const o of all) {
      const slot = slotOf(baseOf(o.name)); if (!slot) continue;
      const key = slot === 'neck' || slot === 'head' ? slot : slot + sideOf(o.name);
      if (key.length === slot.length && slot !== 'neck' && slot !== 'head') continue; // no side found
      if (!found[key] || depth(o) < depth(found[key])) found[key] = o;
    }
  }
  if (!found.neck && found.head) found.neck = found.head;
  const missing = REQUIRED.filter(k => !found[k]);
  if (!found.neck) missing.push('neck');
  return { found, missing, count: SLOT_NAMES.filter(k => found[k]).length, of: SLOT_NAMES.length };
}

/* ------------------------------------------------------------------ *
 * Rig: maps a pose onto the model's own skeleton
 * ------------------------------------------------------------------ */
const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _m = new THREE.Matrix4();
const wpos = o => o.getWorldPosition(new THREE.Vector3());
// a quadratic curve from the hips (P) to the chest (C) that passes through the middle of the back (M) half way
const spineCurve = p => { const Q = p.M.clone().multiplyScalar(2).sub(p.P.clone().add(p.C).multiplyScalar(.5));
  return u => p.P.clone().multiplyScalar((1 - u) * (1 - u)).addScaledVector(Q, 2 * (1 - u) * u).addScaledVector(p.C, u * u); };
function frameQ(left, up) {
  const x = left.clone().normalize(), y = up.clone().sub(x.clone().multiplyScalar(up.dot(x))).normalize(), z = new THREE.Vector3().crossVectors(x, y);
  return new THREE.Quaternion().setFromRotationMatrix(_m.makeBasis(x, y, z));
}
function farthestChild(o) {
  let best = null, bd = 1e-9; const p = wpos(o);
  o.traverse(c => { if (c === o || c.isMesh || c.userData.notBone) return; const d = wpos(c).distanceTo(p); if (d > bd && depth(c) <= depth(o) + 2) { bd = d; best = c; } });
  return best;
}

/* ------------------------------------------------------------------ *
 * Auto-rig: gives a skeleton to a standing humanoid with none
 * (A- or T-pose, facing +Z). Joints are estimated from the body shape,
 * then every vertex is attached to its nearest bones.
 * ------------------------------------------------------------------ */
export function autoRig(src) {
  src.updateMatrixWorld(true);
  const parts = [], pts = [];
  src.traverse(o => { if (o.isMesh && o.geometry.attributes.position) { const g = o.geometry.clone().applyMatrix4(o.matrixWorld); parts.push({ g, mat: o.material, name: o.name }); const a = g.attributes.position; for (let i = 0; i < a.count; i++) pts.push(new THREE.Vector3(a.getX(i), a.getY(i), a.getZ(i))); } });
  if (!pts.length) return null;
  const box = new THREE.Box3().setFromPoints(pts), H = box.max.y - box.min.y, y0 = box.min.y, cx = (box.min.x + box.max.x) / 2;
  if (box.max.z - box.min.z > (box.max.x - box.min.x) * 1.1) return null; // not facing the camera in a T/A pose
  const Y = f => y0 + f * H;
  const centroid = (list, fb) => { if (!list.length) return fb; const c = new THREE.Vector3(); list.forEach(p => c.add(p)); return c.divideScalar(list.length); };
  const slab = (f, pred, fb) => centroid(pts.filter(p => Math.abs(p.y - Y(f)) < .015 * H && pred(p)), fb);
  const mid = p => Math.abs(p.x - cx) < .08 * H;
  const J = {};
  for (const [k, f] of [['hips', .53], ['spine', .63], ['chest', .73], ['neck', .82], ['headB', .87], ['headM', .93]]) J[k] = slab(f, mid, new THREE.Vector3(cx, Y(f), 0));
  J.top = new THREE.Vector3(J.headM.x, box.max.y, J.headM.z);
  for (const [S, sg] of [['L', 1], ['R', -1]]) {
    const side = p => (p.x - cx) * sg > .01 * H, leg = p => side(p) && Math.abs(p.x - cx) < .2 * H;
    const knee = slab(.28, leg, new THREE.Vector3(cx + sg * .06 * H, Y(.28), 0));
    const thigh = slab(.45, leg, knee);
    J['hip' + S] = new THREE.Vector3(thigh.x, Y(.5), J.hips.z); J['knee' + S] = knee;
    J['ankle' + S] = slab(.065, leg, new THREE.Vector3(knee.x, Y(.065), knee.z));
    let toe = null; for (const p of pts) if (leg(p) && p.y < Y(.05) && (!toe || p.z > toe.z)) toe = p;
    J['toe' + S] = toe ? new THREE.Vector3(J['ankle' + S].x, Y(.02), toe.z) : J['ankle' + S].clone().add(new THREE.Vector3(0, -.04 * H, .08 * H));
    let tip = null; for (const p of pts) if (side(p) && (!tip || (p.x - cx) * sg > (tip.x - cx) * sg)) tip = p;
    const sh = new THREE.Vector3(cx + sg * .105 * H, Y(.815), J.chest.z); J['sh' + S] = sh; J['tip' + S] = tip.clone();
    const dir = tip.clone().sub(sh), L = dir.length(); dir.normalize();
    const along = u => { const c = centroid(pts.filter(p => { const v = p.clone().sub(sh), t = v.dot(dir); return Math.abs(t - u * L) < .02 * H && v.sub(dir.clone().multiplyScalar(t)).length() < .07 * H; }), sh.clone().add(dir.clone().multiplyScalar(u * L))); return c; };
    J['elbow' + S] = along(.40); J['wrist' + S] = along(.75);
  }
  // bones (Mixamo-style names so the normal bone finder picks them up)
  const root = new THREE.Group(); root.name = src.name || 'AutoRigged';
  const bones = [], byName = {};
  const B = (name, parent, at) => { const b = new THREE.Bone(); b.name = name; const pw = parent.isBone ? parent.userData.at : new THREE.Vector3(); b.position.copy(at.clone().sub(pw)); b.userData.at = at.clone(); parent.add(b); bones.push(b); byName[name] = b; return b; };
  const hips = B('Hips', root, J.hips), spine = B('Spine', hips, J.spine), chest = B('Spine2', spine, J.chest), neck = B('Neck', chest, J.neck), head = B('Head', neck, J.headB); B('HeadTop_End', head, J.top);
  const segs = [['Hips', J.hips, J.spine, 0], ['Spine', J.spine, J.chest, 0], ['Spine2', J.chest, J.neck, 0], ['Neck', J.neck, J.headB, 0], ['Head', J.headB, J.top, 0]];
  for (const [S, N, sg] of [['L', 'Left', 1], ['R', 'Right', -1]]) {
    const a = B(N + 'Arm', chest, J['sh' + S]), fa = B(N + 'ForeArm', a, J['elbow' + S]), h = B(N + 'Hand', fa, J['wrist' + S]); B(N + 'HandEnd', h, J['tip' + S]);
    const ul = B(N + 'UpLeg', hips, J['hip' + S]), lg = B(N + 'Leg', ul, J['knee' + S]), ft = B(N + 'Foot', lg, J['ankle' + S]); B(N + 'Toe_End', ft, J['toe' + S]);
    segs.push([N + 'Arm', J['sh' + S], J['elbow' + S], sg], [N + 'ForeArm', J['elbow' + S], J['wrist' + S], sg], [N + 'Hand', J['wrist' + S], J['tip' + S], sg],
      [N + 'UpLeg', J['hip' + S], J['knee' + S], sg], [N + 'Leg', J['knee' + S], J['ankle' + S], sg], [N + 'Foot', J['ankle' + S], J['toe' + S], sg]);
  }
  const skel = new THREE.Skeleton(bones), bi = Object.fromEntries(bones.map((b, i) => [b.name, i]));
  const segD = (p, a, b) => { const ab = b.clone().sub(a), t = Math.max(0, Math.min(1, p.clone().sub(a).dot(ab) / ab.lengthSq())); return p.distanceTo(a.clone().add(ab.multiplyScalar(t))); };
  root.add(hips); root.updateMatrixWorld(true);
  for (const { g, mat, name } of parts) {
    const a = g.attributes.position, n = a.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), p = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      p.set(a.getX(i), a.getY(i), a.getZ(i));
      const ds = segs.map(([bn, s0, s1, sg]) => [bn, sg && (p.x - cx) * sg < -.01 * H ? Infinity : segD(p, s0, s1)]).sort((x, y) => x[1] - y[1]).slice(0, 3);
      let tot = 0; const w = ds.map(([, d]) => { const v = 1 / Math.pow(d * d + 1e-6, 2); tot += v; return v; });
      ds.forEach(([bn], k) => { si[i * 4 + k] = bi[bn]; sw[i * 4 + k] = w[k] / tot; });
    }
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
    const m = new THREE.SkinnedMesh(g, mat); m.name = name; root.add(m); m.bind(skel);
  }
  root.userData.autoRigged = true;
  return root;
}

// where each eye socket is: its inside as the texture paints it (pixels of the 1024 map, u to the right and v down), and the iris colour
const EYES = {
  man: { boxes: [[125, 830, 155, 858], [225, 830, 255, 858]], iris: 0x5a3f2c },
  woman: { boxes: [[115, 827, 152, 852], [222, 827, 262, 852]], iris: 0x4a2e1e },
};
// An eyeball fills each socket, its front just proud of the lid rim so the lids frame it, looking straight ahead; the iris and pupil
// are caps on its front. Built in the rest pose and parented to the head bone, so the eyes go wherever the head turns.
function addEyes(body, head, E, k) {
  const uv = body.geometry.attributes.uv, v = new THREE.Vector3(), out = [];
  body.updateMatrixWorld(true); head.updateMatrixWorld(true);
  const sets = E.boxes.map(b => { const pts = [];
    for (let i = 0; i < uv.count; i++) { const x = uv.getX(i) * 1024, y = uv.getY(i) * 1024;
      if (x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3]) { body.getVertexPosition(i, v); pts.push(v.clone().applyMatrix4(body.matrixWorld)); } }
    return pts; });
  if (sets.some(p => p.length < 8)) return out;
  const all = sets.flat(), mid = all.reduce((a, p) => a.add(p), new THREE.Vector3()).multiplyScalar(1 / all.length);
  const fwd = mid.clone().sub(head.getWorldPosition(new THREE.Vector3())).setY(0).normalize(), up = new THREE.Vector3(0, 1, 0), side = new THREE.Vector3().crossVectors(up, fwd);
  const white = new THREE.MeshStandardMaterial({ color: 0xebe5dd, roughness: .2 }), iris = new THREE.MeshStandardMaterial({ color: E.iris, roughness: .28 }),
    pupil = new THREE.MeshStandardMaterial({ color: 0x0c0a09, roughness: .15 });
  const q = new THREE.Quaternion().setFromUnitVectors(up, fwd), inv = head.matrixWorld.clone().invert();
  for (const pts of sets) {
    const c = new THREE.Box3().setFromPoints(pts).getCenter(new THREE.Vector3()), ext = (ax) => { let lo = Infinity, hi = -Infinity;
      for (const p of pts) { const d = p.clone().sub(c).dot(ax); lo = Math.min(lo, d); hi = Math.max(hi, d); } return [lo, hi]; };
    const [s0, s1] = ext(side), R = .38 * (s1 - s0), rim = ext(fwd)[1];
    const at = c.clone().addScaledVector(fwd, rim + .001 * k - R);
    const eye = new THREE.Group(); eye.userData.notBone = true; // not part of the skeleton: the rig must not take it for the head's end
    eye.add(new THREE.Mesh(new THREE.SphereGeometry(R, 32, 24), white));
    // caps round the eyeball's +Y, which faces forward: the iris about 34° across its half-width, the pupil about 13°
    eye.add(new THREE.Mesh(new THREE.SphereGeometry(R * 1.004, 32, 6, 0, Math.PI * 2, 0, .6), iris));
    eye.add(new THREE.Mesh(new THREE.SphereGeometry(R * 1.008, 24, 4, 0, Math.PI * 2, 0, .22), pupil));
    inv.clone().multiply(new THREE.Matrix4().compose(at, q, new THREE.Vector3(1, 1, 1))).decompose(eye.position, eye.quaternion, eye.scale);
    head.add(eye); out.push(eye);
  }
  return out;
}

export class Rig {
  constructor(model, gltf) {
    let has = false; model.traverse(o => { if (o.isBone) has = true; });
    if (!has) { const r = autoRig(model); if (r) { model = r; gltf = null; this.autoRigged = true; } }
    this.model = model; this.holder = new THREE.Group(); this.holder.add(model);
    model.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
    model.traverse(o => { const n = o.isSkinnedMesh && o.material && o.material.name || ''; if (/Superhero_(Fe)?male/i.test(n)) dress(o, /Female/i.test(n) ? OUTFITS.woman : OUTFITS.man); });
    this.info = findBones(model, gltf);
    this.ok = !this.info.missing.length;
    this.holder.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(this.holder, true);
    this.height = Math.max(.01, box.max.y - box.min.y);
    this.restBox = box;
    if (!this.ok) return;
    // eyes: these characters were made with separate eyeballs that their files leave out, so the sockets show bare (their texture
    // there is socket lining). An eyeball goes in each socket, carried by the head bone
    { let body = null, E = null; model.traverse(o => { const n = o.isSkinnedMesh && o.material && o.material.name || '';
        if (!body && /Superhero_(Fe)?male/i.test(n)) { body = o; E = /Female/i.test(n) ? EYES.woman : EYES.man; } });
      if (body && this.info.found.head && body.geometry.attributes.uv) this.eyes = addEyes(body, this.info.found.head, E, this.height / 1.75); }
    const F = this.info.found;
    // pelvis = the bone that holds both legs and the spine
    const anc = []; for (let p = F.upLegL.parent; p; p = p.parent) anc.push(p);
    this.pelvis = anc.find(a => isAncestor(a, F.upLegR) && isAncestor(a, F.neck)) || F.upLegL.parent;
    const all = new Set(); model.traverse(o => all.add(o));
    for (const o of all) o.userData.restQ = o.quaternion.clone(), o.userData.restP = o.position.clone();
    // spine chain from pelvis up to the neck
    const chain = []; for (let p = F.neck.parent; p && p !== this.pelvis; p = p.parent) chain.unshift(p);
    const tipOf = (o, next) => {
      if (next && wpos(next).distanceTo(wpos(o)) > 1e-6) return next;
      return farthestChild(o);
    };
    const J = []; // ordered list of joints to solve
    const push = (obj, from, to, tip, logical) => { if (!obj) return; J.push({ obj, from, to, tip, logical }); };
    J.push({ obj: this.pelvis, frame: true });
    chain.forEach((o, i) => {
      let tip = null; for (let k = i + 1; k <= chain.length; k++) { const n = chain[k] || F.neck; if (wpos(n).distanceTo(wpos(o)) > 1e-6) { tip = n; break; } }
      push(o, 'P', 'C', tip); Object.assign(J[J.length - 1], { square: 's', spineI: i, spineN: chain.length });
    });
    if (F.neck !== F.head) { push(F.neck, 'C', 'H', tipOf(F.neck, F.head)); Object.assign(J[J.length - 1], { square: 's', neck: true }); }
    if (F.head) { push(F.head, 'C', 'H', tipOf(F.head, null)); J[J.length - 1].square = 's'; }
    for (const s of ['L', 'R']) {
      const clav = F['upArm' + s].parent; // the collarbone, between the chest and the upper arm
      if (clav && clav.isBone && !chain.includes(clav) && clav !== this.pelvis && clav !== F.neck && chain.length && isAncestor(chain[chain.length - 1], clav)) { push(clav, 's' + s, 's' + s, F['upArm' + s]); J[J.length - 1].clav = s; }
      push(F['upArm' + s], 's' + s, 'e' + s, tipOf(F['upArm' + s], F['lowArm' + s]));
      push(F['lowArm' + s], 'e' + s, 'w' + s, tipOf(F['lowArm' + s], F['hand' + s] || null));
      const hand = F['hand' + s];
      if (hand && isAncestor(F['lowArm' + s], hand)) { let tip = null, bd = 0; const b0 = wpos(hand); hand.traverse(o => { if (o !== hand && !o.isMesh && /middle|handend|hand_end/i.test(o.name)) { const d = wpos(o).distanceTo(b0); if (d > bd) { bd = d; tip = o; } } }); push(hand, 'w' + s, 'f' + s, tip || farthestChild(hand)); }
      push(F['upLeg' + s], 'h' + s, 'k' + s, tipOf(F['upLeg' + s], F['lowLeg' + s]));
      const foot = F['foot' + s], low = F['lowLeg' + s], attached = foot && isAncestor(low, foot);
      push(low, 'k' + s, 'a' + s, tipOf(low, attached ? foot : null));
      if (foot) J.push({ obj: foot, from: 'a' + s, to: 't' + s, tip: tipOf(foot, F['toe' + s] || null), logical: attached ? null : low, detachedFrom: attached ? null : low, square: 'h' });
    }
    this.J = J;
    // toes: the ball of each foot bends when the heel lifts, so the toes stay flat on the floor
    // skinning zones: dual quaternions everywhere but around the hips and ankles, where they bulge; easing in down the thigh (from about 45% of its
    // length to 80%, so the knee is fully covered) and up from the foot
    if (DQS_MIX > 0 && F.upLegL && F.upLegR && F.lowLegL && F.footL && F.footR && F.handL && F.handR) {
      const v = new THREE.Vector3(), bi = new THREE.Matrix4();
      model.traverse(o => { if (!o.isSkinnedMesh || !o.geometry.attributes.skinIndex) return; o.userData.rig = this;
        const sk = o.skeleton, at = b => { const i = sk.bones.indexOf(b); return i < 0 ? null : new THREE.Vector3().setFromMatrixPosition(bi.copy(sk.boneInverses[i]).invert()); }; // a joint where the skin was bound to it
        const hips = [at(F.upLegL), at(F.upLegR)].filter(Boolean), ankles = [at(F.footL), at(F.footR)].filter(Boolean), knees = [at(F.lowLegL), at(F.lowLegR)].filter(Boolean), wrists = [at(F.handL), at(F.handR)].filter(Boolean), knee = at(F.lowLegL), pos = o.geometry.attributes.position, n = pos.count, m = new Float32Array(n).fill(1);
        if (hips.length && knee) { const L = hips[0].distanceTo(knee);
          const ease = (x, a, b) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
          for (let i = 0; i < n; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(o.bindMatrix);
            const dh = Math.min(...hips.map(h => v.distanceTo(h))) / L, da = ankles.length ? Math.min(...ankles.map(h => v.distanceTo(h))) / L : 9;
            const dk = knees.length ? Math.min(...knees.map(h => v.distanceTo(h))) / L : 9; // a deep knee bend rounds the kneecap out a few cm: linear there
            const dw = wrists.length ? Math.min(...wrists.map(h => v.distanceTo(h))) / L : 9; // a hand bent back flat on the floor bulges the same way (the forearm's twist is at the elbow, not here)
            m[i] = ease(dh, .45, .8) * ease(da, .5, .75) * ease(dk, .2, .42) * ease(dw, .12, .3); } } // the whole foot, toes included, stays linear
        o.geometry.setAttribute('dqsMix', new THREE.BufferAttribute(m, 1)); });
    }
    this.toes = {};
    for (const s of ['L', 'R']) { const foot = F['foot' + s]; if (!foot) continue;
      const ball = foot.children.find(c => c.isBone && /ball|toe/i.test(c.name) && !/leaf|end/i.test(c.name)), leaf = ball && farthestChild(ball); if (!leaf) continue;
      const A = wpos(foot), B = wpos(ball), L = wpos(leaf); this.toes[s] = { foot, ball, leaf, La: A.distanceTo(B), Lt: B.distanceTo(L), hb: Math.max(.005, B.y - box.min.y), ht: Math.max(.003, L.y - box.min.y) }; } // hb, ht: the ball's and the toes' joint heights above the sole
    const solved = new Set(J.map(j => j.obj));
    for (const j of J) {
      j.restWQ = j.obj.getWorldQuaternion(new THREE.Quaternion());
      if (j.tip) { const d = wpos(j.tip).sub(wpos(j.obj)); if (d.length() > 1e-7) { j.restDir = d.normalize(); j.tipLocal = j.obj.worldToLocal(wpos(j.tip)); } }
      if (!j.logical) for (let p = j.obj.parent; p; p = p.parent) if (solved.has(p)) { j.logical = p; break; }
    }
    // shoulder line at rest, to keep the chest and head square
    this.left0 = { s: wpos(F.upArmL).sub(wpos(F.upArmR)).normalize(), h: wpos(F.upLegL).sub(wpos(F.upLegR)).normalize() };
    // limb lengths, for fitting the poses to this body
    const len = (a, b) => a && b ? wpos(a).distanceTo(wpos(b)) : 0, jt = o => { const j = J.find(x => x.obj === o); return j && j.tip; };
    const avg = (a, b) => (a + b) / 2 || a || b;
    this.dims = { thigh: avg(len(F.upLegL, F.lowLegL), len(F.upLegR, F.lowLegR)), shin: avg(len(F.lowLegL, jt(F.lowLegL)), len(F.lowLegR, jt(F.lowLegR))),
      upArm: avg(len(F.upArmL, F.lowArmL), len(F.upArmR, F.lowArmR)), foreArm: avg(len(F.lowArmL, jt(F.lowArmL)), len(F.lowArmR, jt(F.lowArmR))), shW: len(F.upArmL, F.upArmR) };
    // palm direction: from the index and little/ring/middle finger bones, if the hand has them
    for (const s of ['L', 'R']) {
      const la = F['lowArm' + s], j = J.find(x => x.obj === la); if (!j || !j.restDir) continue;
      const base = wpos(la), pickF = re => { let best = null, bd = -1; la.traverse(o => { if (o !== la && !o.isMesh && re.test(o.name.toLowerCase())) { const d = wpos(o).distanceTo(base); if (d > bd) { bd = d; best = o; } } }); return best; }; // fingertips
      const idx = pickF(/index/), other = pickF(/pinky|little/) || pickF(/ring/) || pickF(/middle/);
      if (!idx || !other) continue;
      const across = wpos(idx).sub(wpos(other)); if (across.length() < 1e-7) continue;
      j.palmN0 = new THREE.Vector3().crossVectors(j.restDir, across.normalize()).normalize().multiplyScalar(s === 'L' ? 1 : -1);
      j.palmKey = 'p' + s;
    }
    // detached feet follow the tip of their lower leg
    for (const j of J) if (j.detachedFrom) { const lj = J.find(x => x.obj === j.detachedFrom); j.legTip = lj && lj.tipLocal; }
    const PL = F.upLegL, PR = F.upLegR;
    // vertices that count for floor contact: only those driven by body bones (not hair, bags, capes, extra arms)
    const allowed = new Set(solved); allowed.add(this.pelvis);
    for (const k of ['lowArmL', 'lowArmR', 'lowLegL', 'lowLegR', 'footL', 'footR', 'handL', 'handR']) if (F[k]) F[k].traverse(o => { if (!/(sec|hair|bag|cape|skirt|tail|wing)/i.test(o.name)) allowed.add(o); });
    for (const k of ['upArmL', 'upArmR']) for (let p = F[k].parent; p && !solved.has(p); p = p.parent) allowed.add(p);
    const nearestBone = o => { for (let p = o.parent; p; p = p.parent) if (p.isBone || solved.has(p)) return p; return null; };
    this.floorPts = [];
    model.traverse(o => {
      if (!o.isMesh || o.userData.prop || !o.geometry.attributes.position || /hair|brow|lash/i.test(o.name + " " + (o.material && o.material.name || ""))) return; // hair and lashes give way on the mat; they never hold the body up
      const n = o.geometry.attributes.position.count, step = Math.max(1, Math.ceil(n / 6000)), idx = [];
      if (o.isSkinnedMesh && o.geometry.attributes.skinIndex) {
        const si = o.geometry.attributes.skinIndex, sw = o.geometry.attributes.skinWeight, bones = o.skeleton.bones;
        for (let i = 0; i < n; i += step) {
          let bi = 0, bw = -1; for (let c = 0; c < 4; c++) { const w = sw.getComponent(i, c); if (w > bw) { bw = w; bi = si.getComponent(i, c); } }
          if (allowed.has(bones[bi])) idx.push(i);
        }
      } else if (allowed.has(nearestBone(o))) for (let i = 0; i < n; i += step) idx.push(i);
      if (idx.length) this.floorPts.push({ mesh: o, idx });
    });
    // body region of every bone (for contact checks and props)
    const region = new Map(), mark = (o, r) => o && o.traverse(x => region.set(x, r));
    model.traverse(x => region.set(x, 'torso')); mark(this.pelvis, 'pelvis'); mark(chain[0] || F.neck, 'torso');
    for (const s of ['L', 'R']) { mark(F['upLeg' + s], 'thigh' + s); mark(F['lowLeg' + s], 'shin' + s); mark(F['foot' + s], 'foot' + s);
      mark(F['upArm' + s], 'upArm' + s); mark(F['lowArm' + s], 'foreArm' + s); mark(F['hand' + s], 'hand' + s); }
    mark(F.head || F.neck, 'head');
    for (const fp of this.floorPts) fp.reg = fp.idx.map(i => { const m = fp.mesh; if (!m.isSkinnedMesh) return region.get(nearestBone(m)) || 'torso';
      const si = m.geometry.attributes.skinIndex, sw = m.geometry.attributes.skinWeight; let bi = 0, bw = -1; for (let c = 0; c < 4; c++) { const w = sw.getComponent(i, c); if (w > bw) { bw = w; bi = si.getComponent(i, c); } } return region.get(m.skeleton.bones[bi]) || 'torso'; });
    // finger chains, so hands can be flat, relaxed or gripping
    this.fingers = { L: [], R: [] };
    for (const s of ['L', 'R']) {
      const hand = F['hand' + s], lj = J.find(x => x.obj === F['lowArm' + s]); if (!hand || !lj || !lj.palmN0) continue;
      const pick = {}; const size = o => { let n = 0; o.traverse(() => n++); return n; };
      hand.traverse(o => { const m = /(thumb|index|middle|ring|pinky)_0([123])/i.exec(o.name); if (!m || o === hand) return; const key = m[1].toLowerCase() + m[2]; if (!pick[key] || size(o) > size(pick[key])) pick[key] = o; });
      for (const key in pick) {
        const o = pick[key], nxt = pick[key.slice(0, -1) + (+key.slice(-1) + 1)] || farthestChild(o); if (!nxt) continue;
        const d = wpos(nxt).sub(wpos(o)); if (d.length() < 1e-6) continue;
        const axisW = new THREE.Vector3().crossVectors(d.normalize(), lj.palmN0).normalize();
        const axis = axisW.applyQuaternion(o.getWorldQuaternion(new THREE.Quaternion()).invert());
        this.fingers[s].push({ o, axis, thumb: key.startsWith('thumb'), name: key.slice(0, -1), n: +key.slice(-1) });
      }
    }
    // grips: where a handle sits in each palm and how far each finger curls round it, worked out once on this hand.
    // The handle lies across the palm just below the knuckles, slanting from the index to the little finger like a real fist;
    // then each finger closes joint by joint (knuckle, middle, end) until it meets the handle, the thumb wraps over the other side
    this.grips = { L: {}, R: {} };
    const k = this.height / 1.75, Y = new THREE.Vector3(0, 1, 0), R0 = { db: .016, kb: .011, bar: .014 };
    for (const s of ['L', 'R']) {
      const hand = F['hand' + s], lj = J.find(x => x.obj === F['lowArm' + s]), ch = {};
      for (const g of this.fingers[s]) (ch[g.name] = ch[g.name] || [])[g.n - 1] = g;
      const full = c => c && c[0] && c[1] && c[2];
      if (!hand || !lj || !lj.palmN0 || !full(ch.index) || !full(ch.middle) || !full(ch.pinky)) continue;
      const tipOf = c => { const t = farthestChild(c[2].o); return t ? wpos(t) : wpos(c[2].o).multiplyScalar(1.8).sub(wpos(c[1].o).multiplyScalar(.8)); };
      const curl = (c, d) => { c.forEach((g, i) => g.o.quaternion.copy(g.o.userData.restQ).multiply(new THREE.Quaternion().setFromAxisAngle(g.axis, (d[i] || 0) * Math.PI / 180))); hand.updateMatrixWorld(true); };
      const chains = Object.entries(ch).filter(([, c]) => full(c));
      chains.forEach(([, c]) => curl(c, [0, 0, 0]));
      const w0 = wpos(hand), i1 = wpos(ch.index[0].o), p1 = wpos(ch.pinky[0].o), axis = i1.clone().sub(p1).normalize();
      const along = wpos(ch.middle[0].o).sub(w0); along.sub(axis.clone().multiplyScalar(along.dot(axis))).normalize();
      const pd = new THREE.Vector3().crossVectors(along, axis); // toward the palm: the side the thumb sits on
      if (full(ch.thumb) && tipOf(ch.thumb).sub(i1).dot(pd) < 0) pd.negate();
      const mid = i1.clone().add(p1).multiplyScalar(.5);
      for (const type in R0) {
        const R = R0[type] * k, gap = (r, p, c) => { const q = p.clone().sub(c); return q.sub(axis.clone().multiplyScalar(q.dot(axis))).length() - R - r; };
        const touches = (c, cen, upto) => { const P = [...c.map(g => wpos(g.o)), tipOf(c)], rf = [.013, .0115, .01];
          for (let i = 0; i < 3; i++) for (let j = 1; j <= 6; j++) if (i >= upto - 1 && gap(rf[i] * k, P[i].clone().lerp(P[i + 1], j / 6), cen) < 0) return true; return false; };
        const close = (c, cen, cap) => { const d = [0, 0, 0]; for (let i = 0; i < 3; i++) { for (let a = 0; a <= cap[i]; a += 2) { d[i] = a; curl(c, d); if (touches(c, cen, i + 1)) { d[i] = Math.max(0, a - 2); break; } } curl(c, d); } return d; };
        const wrap = (c, cen) => { const q = tipOf(c).sub(cen), x = -q.dot(pd), y = q.dot(along); let a = Math.atan2(y, x) * 180 / Math.PI; if (a < -45) a += 360; return a; };
        let best = null;
        for (let da = -.015; da <= .0051; da += .005) {
          const cen = mid.clone().addScaledVector(pd, .017 * k + R).addScaledVector(along, da * k), deg = {}; let score = 0, n = 0;
          for (const [name, c] of chains) { if (name === 'thumb') continue; deg[name] = close(c, cen, [85, 105, 75]); score += wrap(c, cen); n++; curl(c, [0, 0, 0]); }
          if (!best || score / n > best.score + 2) best = { score: score / n, cen, deg, da };
        }
        if (full(ch.thumb)) { best.deg.thumb = close(ch.thumb, best.cen, [20, 55, 65]); curl(ch.thumb, [0, 0, 0]); }
        const inv = hand.getWorldQuaternion(new THREE.Quaternion()).invert();
        this.grips[s][type] = { pos: hand.worldToLocal(best.cen.clone()), axis: axis.clone().applyQuaternion(inv), deg: best.deg, wrap: Math.round(best.score), da: +(best.da * 100).toFixed(1) };
      }
    }
    // dumbbells, held in each palm (shown for exercises that use them)
    this.dumbbells = [];
    for (const s of ['L', 'R']) {
      const hand = F['hand' + s], G = this.grips[s].db; if (!hand || !G) continue;
      const g = new THREE.Group(), mat = new THREE.MeshStandardMaterial({ color: 0x2b2f36, roughness: .5, metalness: .3 });
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(.016 * k, .016 * k, .16 * k, 12), mat); g.add(bar);
      for (const e of [-1, 1]) { const pl = new THREE.Mesh(new THREE.CylinderGeometry(.05 * k, .05 * k, .045 * k, 18), mat); pl.position.y = e * .09 * k; g.add(pl); }
      g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.userData.prop = true; } });
      g.position.copy(hand.localToWorld(G.pos.clone()));
      g.quaternion.setFromUnitVectors(Y, G.axis.clone().applyQuaternion(hand.getWorldQuaternion(new THREE.Quaternion())).normalize());
      this.holder.add(g); g.updateMatrixWorld(true); hand.attach(g); g.visible = false; g.userData.side = s; this.dumbbells.push(g);
    }
    this.hands = { L: 'relax', R: 'relax' };
    this.restFrame = frameQ(wpos(PL).sub(wpos(PR)), wpos(F.neck).sub(wpos(PL).add(wpos(PR)).multiplyScalar(.5)));
    this.restPelvis = this.pelvis.getWorldPosition(new THREE.Vector3());
  }
  floorY() { // lowest point of the body itself, in world space
    if (!this.floorPts.length) return new THREE.Box3().setFromObject(this.holder, true).min.y;
    let m = Infinity; const v = new THREE.Vector3();
    for (const { mesh, idx } of this.floorPts) for (const i of idx) { mesh.getVertexPosition(i, v); v.applyMatrix4(mesh.matrixWorld); if (v.y < m) m = v.y; }
    return m;
  }
  extremeByRegion(axis, sign) { // the point of each body region farthest along axis ('x', 'y', 'z') in direction sign, in world space
    const out = {}, v = new THREE.Vector3();
    for (const { mesh, idx, reg } of this.floorPts) idx.forEach((i, n) => { mesh.getVertexPosition(i, v); v.applyMatrix4(mesh.matrixWorld); const r = reg[n], c = out[r]; if (!c || sign * v[axis] > sign * c[axis]) out[r] = v.clone(); });
    return out;
  }
  floorByRegion() { // lowest point of each body region, in world space
    const out = {}, v = new THREE.Vector3();
    for (const { mesh, idx, reg } of this.floorPts) idx.forEach((i, n) => { mesh.getVertexPosition(i, v); v.applyMatrix4(mesh.matrixWorld); const r = reg[n], c = out[r]; if (!c || v.y < c.y) out[r] = v.clone(); });
    return out;
  }
  shapeHands() { // each finger's curl (index, middle, ring, little) and the thumb's, in degrees at the middle joints
    // flat: palm on the floor; relax: soft curl, more toward the little finger; grip: round a handle or a shin; fist;
    // pinch: thumb and first two fingers holding something small; point: index straight
    const A = { flat: [[3, 3, 3, 3], 2], relax: [[10, 14, 19, 24], 10], grip: [[60, 62, 64, 66], 30], fist: [[85, 85, 85, 85], 40], pinch: [[36, 40, 30, 26], 30], point: [[5, 80, 85, 85], 35] };
    const I = { index: 0, middle: 1, ring: 2, pinky: 3 };
    for (const s of ['L', 'R']) { const k = this.hands[s], [f, t] = A[k] || A.relax;
      // flat under an upright forearm (hands and knees, a push-up): the thumb's base turns back out of its resting curl, so the thumb
      // lies on the floor beside the fingers instead of hanging under the palm. Elsewhere (a reach, hands on a wall) it stays as it was.
      // Set once per move (Stage.prepare), so the floor clean-up measures the same hand all the way through.
      const up = this.thumbFlat && this.thumbFlat[s] ? 1 : 0;
      const G = this.hands[s] === 'grip' && this.holding && this.holding[s] && this.grips && this.grips[s][this.holding[s]];
      for (const g of this.fingers[s]) { const deg = G && G.deg[g.name] ? G.deg[g.name][g.n - 1] : g.thumb ? (k === 'flat' && g.n === 1 ? t * .4 * (1 - up) - 30 * up : t * (g.n === 1 ? .4 : 1)) : f[I[g.name] ?? 1] * (g.n === 1 ? .75 : 1); g.o.quaternion.copy(g.o.userData.restQ).multiply(new THREE.Quaternion().setFromAxisAngle(g.axis, deg * Math.PI / 180)); }
    }
  }
  reset() { this.poseVer = (this.poseVer || 0) + 1; this.model.traverse(o => { if (o.userData.restQ) { o.quaternion.copy(o.userData.restQ); o.position.copy(o.userData.restP); } }); }
  apply(p) {
    this.poseVer = (this.poseVer || 0) + 1;
    if (!this.ok) return;
    this.holder.position.set(0, 0, 0); this.reset(); this.holder.updateMatrixWorld(true);
    const plant = p.plant || {};
    const delta = new Map();
    for (const j of this.J) {
      const o = j.obj, pd = j.logical ? delta.get(j.logical) || new THREE.Quaternion() : new THREE.Quaternion();
      let d;
      if (j.clav && j.restDir && plant[j.clav]) d = pd.clone(); // an arm bearing weight (hand or forearm on the floor, a wall, a seat): the shoulder blade stays; the torso moves
      else if (j.clav && j.restDir) { // the collarbone follows the arm: up as it rises past the shoulder, forward as it reaches, back as it rows
        const s = j.clav, up = p.C.clone().sub(p.P).normalize(), left = p.sL.clone().sub(p.sR); left.sub(up.clone().multiplyScalar(left.dot(up))).normalize();
        const fwd = new THREE.Vector3().crossVectors(left, up), lat = j.restDir.clone().applyQuaternion(pd), u = p['e' + s].clone().sub(p['s' + s]).normalize();
        const elev = Math.acos(THREE.MathUtils.clamp(-u.dot(up), -1, 1)) * 180 / Math.PI, f = u.dot(fwd), q = p['q' + s];
        // an arm hanging straight down leaves the shoulder blade at rest; a clip can add to it or keep it still (q: degrees up, forward; z = 1 for rest)
        const g = q && q.z >= 1 ? 0 : THREE.MathUtils.clamp((u.y + .85) / .6, 0, 1) * (q ? 1 - q.z : 1), away = THREE.MathUtils.clamp((elev - 25) / 45, 0, 1);
        const eDeg = THREE.MathUtils.clamp((elev - 30) / 150, 0, 1) * 24 * g + (q ? q.x : 0), pDeg = (f > 0 ? f * 12 : f * 16) * g * away + (q ? q.y : 0);
        const aE = new THREE.Vector3().crossVectors(lat, up).normalize(), aP = new THREE.Vector3().crossVectors(lat, fwd).normalize(), R = Math.PI / 180;
        const rot = k => new THREE.Quaternion().setFromAxisAngle(aP, pDeg * k * R).multiply(new THREE.Quaternion().setFromAxisAngle(aE, eDeg * k * R));
        const qC = rot(1);
        d = qC.clone().multiply(pd);
      } else if (j.frame) {
        // with a curved back (cat-cow) the pelvis tips with the curve: tailbone tucked under in cat, lifted in cow
        const pu = p.M ? spineCurve(p)(.2).sub(p.P) : p.C.clone().sub(p.P);
        d = frameQ(p.hL.clone().sub(p.hR), pu).multiply(this.restFrame.clone().invert());
      } else if (j.restDir) {
        const from = j.from, to = j.to;
        // curved back (cat-cow): the spine follows one smooth curve from the hips (P) through the middle of the back (M) to the chest (C),
        // each spine bone taking its share of the bend, rather than two straight pieces with a kink at M
        const curve = j.spineN && p.M ? spineCurve(p) : null;
        const cur = j.restDir.clone().applyQuaternion(pd), tgt = curve ? curve((j.spineI + 1) / j.spineN).sub(curve(j.spineI / j.spineN)) : p[to].clone().sub(p[from]);
        d = tgt.lengthSq() > 1e-10 ? new THREE.Quaternion().setFromUnitVectors(cur, tgt.normalize()).multiply(pd) : pd.clone();
        if (j.square) { // twist about the bone so the chest and head face the same way as the shoulders, feet as the hips
          const f = tgt, n = this.left0[j.square].clone().applyQuaternion(d), t = p[j.square + 'L'].clone().sub(p[j.square + 'R']);
          n.sub(f.clone().multiplyScalar(n.dot(f))); t.sub(f.clone().multiplyScalar(t.dot(f)));
          if (n.lengthSq() > 1e-4 && t.lengthSq() > 1e-4) { n.normalize(); t.normalize();
            d = new THREE.Quaternion().setFromAxisAngle(f, Math.atan2(f.dot(new THREE.Vector3().crossVectors(n, t)), n.dot(t))).multiply(d); }
        }
        if (j.palmN0 && p[j.palmKey]) { // roll the forearm so the palm faces the right way
          const f = j.restDir.clone().applyQuaternion(d), n = j.palmN0.clone().applyQuaternion(d), t = p[j.palmKey].clone();
          n.sub(f.clone().multiplyScalar(n.dot(f))); t.sub(f.clone().multiplyScalar(t.dot(f)));
          // a palm facing along the forearm (flat on the floor under an upright forearm) says nothing about the roll: then the fingers do.
          // The wrist bends back to lay the hand flat, so the forearm's palm side faces away from where the fingers point
          const sd = j.palmKey.slice(1), w = p['w' + sd], fi = p['f' + sd];
          if (w && fi && t.lengthSq() < .3) { const b = w.clone().sub(fi); b.sub(f.clone().multiplyScalar(b.dot(f)));
            if (b.lengthSq() > 1e-6) t.addScaledVector(b.normalize(), 1 - t.lengthSq() / .3); }
          if (n.lengthSq() > .04 && t.lengthSq() > .1) { n.normalize(); t.normalize();
            const ang = Math.atan2(f.dot(new THREE.Vector3().crossVectors(n, t)), n.dot(t));
            d = new THREE.Quaternion().setFromAxisAngle(f, ang).multiply(d);
            // a real arm turns the palm partly by rolling the upper arm in the shoulder, not only the forearm: with no twist bones the
            // whole turn would wring the skin at the elbow. While the elbow is nearly straight the upper arm's own roll changes no joint's
            // position, so it takes a share of the turn (bent, its roll sets which way the elbow bends, so it is left as it is)
            const U = o.parent; if (ROLL_SHARE > 0 && U && U.isBone) {
              const fu = new THREE.Vector3().setFromMatrixPosition(o.matrixWorld).sub(new THREE.Vector3().setFromMatrixPosition(U.matrixWorld));
              if (fu.lengthSq() > 1e-8) { fu.normalize();
                const k = THREE.MathUtils.clamp((f.clone().normalize().dot(fu) - Math.cos(35 * Math.PI / 180)) / (Math.cos(15 * Math.PI / 180) - Math.cos(35 * Math.PI / 180)), 0, 1);
                if (k > 0) { const uq = new THREE.Quaternion().setFromAxisAngle(fu, THREE.MathUtils.clamp(ang * ROLL_SHARE, -ROLL_MAX, ROLL_MAX) * k * k * (3 - 2 * k)).multiply(U.getWorldQuaternion(new THREE.Quaternion()));
                  U.parent.updateWorldMatrix(true, false); U.quaternion.copy(U.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(uq)); U.updateMatrixWorld(true); } } } }
        }
      } else d = pd.clone();
      delta.set(o, d);
      const wq = d.clone().multiply(j.restWQ);
      o.parent.updateWorldMatrix(true, false); o.parent.getWorldQuaternion(_q);
      o.quaternion.copy(_q.invert().multiply(wq));
      if (j.legTip) { o.updateWorldMatrix(true, false); const lt = j.detachedFrom.localToWorld(j.legTip.clone()); o.position.copy(o.parent.worldToLocal(lt)); }
      o.updateMatrixWorld(true);
    }
    // toes: with the heel up and the toes on the floor, the ball of the foot goes down to the floor and the toes bend flat along it
    const turnTo = (o, cur, tgt) => { if (cur.lengthSq() < 1e-10 || tgt.lengthSq() < 1e-10) return;
      const wq = new THREE.Quaternion().setFromUnitVectors(cur.normalize(), tgt.clone().normalize()).multiply(o.getWorldQuaternion(new THREE.Quaternion()));
      o.parent.getWorldQuaternion(_q); o.quaternion.copy(_q.invert().multiply(wq)); o.updateMatrixWorld(true); };
    const off = p.P ? p.P.clone().sub(wpos(this.pelvis)) : new THREE.Vector3(); // bone positions in the pose's frame (floor at y = 0), as the holder will place them
    for (const s of ['L', 'R']) {
      const T = !this.toesOff && this.toes && this.toes[s]; if (!T) continue; // toesOff: a clip whose feet only lift off (bird dog) keeps them as posed
      const a = wpos(T.foot).add(off), t = wpos(T.leaf).add(off), Bn = wpos(T.ball).add(off), by = T.hb;
      // only with the heel up and the toes down, faded in over a few cm rather than switched, so the clean-up has nothing to flip
      // between (a ball already on the floor just gets flat toes)
      const wt = THREE.MathUtils.clamp((.1 - t.y) / .03, 0, 1) * THREE.MathUtils.clamp((a.y - t.y - .075) / .03, 0, 1); if (wt <= 0) continue;
      const part = (cur, tgt) => cur.clone().normalize().lerp(tgt.clone().normalize(), wt);
      const h = t.clone().sub(a).setY(0); if (h.lengthSq() < 1e-6) continue; h.normalize();
      // the foot tips toward upright until the ball reaches the floor; with the ankle higher than that (a plank, a push-up) it stands
      // upright and the toes still bend, sloping down from the ball to the floor, rather than the foot standing on their tips
      const sn = THREE.MathUtils.clamp((a.y - by) / T.La, 0, 1), B = a.clone().addScaledVector(h, T.La * Math.sqrt(1 - sn * sn)).add(new THREE.Vector3(0, -T.La * sn, 0));
      { const cur = wpos(T.ball).sub(wpos(T.foot)); turnTo(T.foot, cur, part(cur, B.clone().sub(a))); }
      // the toes slope down from the ball until their pads meet the floor: lying flat, the tip sits its own sole height up;
      // sloping, the pad under it is thinner seen from below (about 30% of that when steep), so the tip goes lower
      const dy = Math.min(T.Lt * .95, Math.max(0, (Math.max(by, B.y) - T.ht) / (1 - .7 * T.ht / T.Lt)));
      { const cur = wpos(T.leaf).sub(wpos(T.ball)); turnTo(T.ball, cur, part(cur, h.clone().multiplyScalar(Math.sqrt(T.Lt * T.Lt - dy * dy)).setY(-dy))); }
    }
    // gaze: a key G (a point) turns the head to look at it, up to 55° from where the neck points; the neck keeps its line
    const head = this.info.found.head;
    if (p.G && head && p.H && p.C && p.sL && p.sR) {
      const n = p.H.clone().sub(p.C).normalize(), left = p.sL.clone().sub(p.sR); left.sub(n.clone().multiplyScalar(left.dot(n))).normalize();
      const f0 = new THREE.Vector3().crossVectors(left, n).normalize(), g = p.G.clone().sub(p.H).normalize(), full = new THREE.Quaternion().setFromUnitVectors(f0, g);
      const ang = f0.angleTo(g), qG = new THREE.Quaternion().slerp(full, ang > 0 ? Math.min(1, 55 * Math.PI / 180 / ang) : 0);
      const wq = qG.multiply(head.getWorldQuaternion(new THREE.Quaternion())); head.parent.getWorldQuaternion(_q); head.quaternion.copy(_q.invert().multiply(wq)); head.updateMatrixWorld(true);
    }
    if (this.fingers) { this.shapeHands(); this.model.updateMatrixWorld(true); }
  }
}

/* ------------------------------------------------------------------ *
 * Stage: renderer, camera, lights, floor, playback
 * ------------------------------------------------------------------ */
export class Stage {
  constructor(canvas, opts = {}) {
    this.canvas = canvas; this.useRoom = opts.room !== false; this.hour = null;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(35, 1, .01, 100);
    this.controls = new OrbitControls(this.camera, canvas);
    Object.assign(this.controls, { enableDamping: true, dampingFactor: .08, enablePan: false, rotateSpeed: .8, maxPolarAngle: Math.PI * .495 });
    this.controls.addEventListener('change', () => this.dirty = true);
    this.controls.addEventListener('start', () => { this.camAnim = null; });
    this.hemi = new THREE.HemisphereLight(0xffffff, 0xb9b2a6, 1.6); this.scene.add(this.hemi);
    this.win = new THREE.DirectionalLight(0xffffff, 0); this.scene.add(this.win, this.win.target); // daylight from the window
    // a soft light from straight above: its shadow sits right under the body, so contact with the floor reads clearly
    const top = this.top = new THREE.DirectionalLight(0xffffff, .22); top.castShadow = true; top.shadow.mapSize.set(512, 512); top.shadow.radius = 9; top.shadow.blurSamples = 16; top.shadow.bias = -.001;
    this.scene.add(top, top.target);
    const sun = this.sun = new THREE.DirectionalLight(0xffffff, 1.9); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -.0004; sun.shadow.normalBias = .02;
    this.scene.add(sun, sun.target);
    const bg = getComputedStyle(document.documentElement).getPropertyValue('--stage').trim() || '#efe9df';
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshBasicMaterial({ color: new THREE.Color(bg) }));
    ground.rotation.x = -Math.PI / 2; ground.position.y = -.002; this.scene.add(ground); this.ground = ground; // hides anything that pokes below the floor
    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: .16 })); this.floor.rotation.x = -Math.PI / 2; this.floor.receiveShadow = true; this.scene.add(this.floor);
    this.mat = new THREE.Mesh(new THREE.BoxGeometry(1, .006, 1), new THREE.MeshStandardMaterial({ color: 0x9db8a4, roughness: .9, map: matMap() })); this.mat.receiveShadow = true; this.scene.add(this.mat);
    this.actor = new THREE.Group(); this.scene.add(this.actor); // holds the character and the kit; mirrored to show the other side
    this.props = new THREE.Group(); this.actor.add(this.props);
    if (this.useRoom) { this.room = buildRoom(); this.scene.add(this.room.group); this.ground.visible = false; this.floor.visible = false; }
    this.look = 'classic'; this.ao = false; this.bg = bg;
    this.applyLight();
    this.time = 0; this.speed = 1; this.playing = true; this.view = 'angle'; this.dirty = true; this.fps = 0;
    this.last = performance.now(); this._frames = 0; this._fpsT = this.last;
    new ResizeObserver(() => this.resize()).observe(canvas); this.resize();
    const loop = now => { requestAnimationFrame(loop); this.tick(now); }; requestAnimationFrame(loop);
  }
  // the look: 'classic' (the original room) or 'clay' (soft matte plastic on a floating diorama, studio light);
  // ao: soft shading where things meet (screen-space ambient occlusion), clay look only, loaded when first asked for
  // roomKind: for the clay look, 'diorama' (a floating tile, seen from anywhere) or 'lodge' (a big A-frame room the camera stays inside)
  setLook(look, ao = this.ao, roomKind = this.roomKind || 'diorama') {
    const was = this.look + this.roomKind; this.look = look; this.ao = !!ao; this.roomKind = roomKind; setLookMode(look);
    const r = this.renderer, clay = look === 'clay';
    if (was !== look + roomKind && this.useRoom) {
      if (this.room) this.scene.remove(this.room.group);
      this.room = clay ? (roomKind === 'lodge' ? buildLodge() : buildDiorama()) : buildRoom(); this.scene.add(this.room.group);
    }
    this.camera.fov = this.room && this.room.inside ? 46 : 35; this.camera.updateProjectionMatrix(); // inside the lodge the camera stays closer, so it sees wider
    r.toneMapping = clay ? THREE.NeutralToneMapping : THREE.NoToneMapping; r.toneMappingExposure = 1;
    if (clay && !this.envTex) { const pm = new THREE.PMREMGenerator(r); this.envTex = pm.fromScene(new RoomEnvironment(), .04).texture; pm.dispose(); }
    this.scene.environment = clay ? this.envTex : null;
    this.scene.background = clay ? new THREE.Color(PAL.bg) : null;
    r.shadowMap.needsUpdate = true; this.scene.traverse(o => { if (o.material && o.material.isMaterial) o.material.needsUpdate = true; });
    this.sun.shadow.mapSize.set(clay ? 2048 : 1024, clay ? 2048 : 1024); this.sun.shadow.radius = clay ? 4 : 1;
    if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; }
    this.mat.material.roughness = clay ? .8 : .9;
    if (this.rig) this.dressKit(this.rig);
    if (clay && this.ao && !this.composer && !this._aoLoading) this._aoLoading = import('./vendor/three-ao.min.js').then(m => this.makeComposer(m)).catch(e => { console.warn('soft shading unavailable', e); this.ao = false; });
    this.applyLight(); this.prepare(); this.dirty = true;
  }
  makeComposer(m) {
    const r = this.renderer, w = this.canvas.clientWidth || 300, h = this.canvas.clientHeight || 300, c = new m.EffectComposer(r);
    const ao = this.aoPass = new m.N8AOPass(this.scene, this.camera, w, h);
    Object.assign(ao.configuration, { aoRadius: 1, distanceFalloff: 1, intensity: 2.6, color: new THREE.Color(0, 0, 0), gammaCorrection: false, halfRes: (devicePixelRatio || 1) > 1.5 });
    ao.setQualityMode('Medium'); c.addPass(ao); c.addPass(new m.OutputPass());
    c.setPixelRatio(r.getPixelRatio()); c.setSize(w, h); this.composer = c; this.dirty = true;
  }
  // inside a room (the lodge), the camera can turn all the way round but never zoom out through a wall or the roof
  keepInside() {
    const B = this.room && this.room.bounds; if (!B || !this.rig) return;
    const t = this.controls.target, cam = this.camera.position, dir = cam.clone().sub(t), d = dir.length(); if (d < 1e-4) return; dir.divideScalar(d);
    this.room.group.updateMatrixWorld(true); let tmax = Infinity;
    for (const pl of B()) { const rate = -pl.normal.dot(dir); if (rate > 1e-6) tmax = Math.min(tmax, pl.distanceToPoint(t) / rate); }
    const lim = Math.max(.3, tmax - .16 * (this.scale || 1));
    if (d > lim + 1e-3) { cam.copy(t).addScaledVector(dir, lim); this.dirty = true; }
  }
  // the room round the move: a clay room's own wall stands in for the kit's wall, and in the lodge its front door for the door frame.
  // Against a wall or in the doorway, the camera keeps to the room's side of it (it can't go all the way round)
  placeRoom() {
    const ctl = this.controls; ctl.minAzimuthAngle = -Infinity; ctl.maxAzimuthAngle = Infinity; this.wallN = 0; this.doorK = 0;
    if (!this.room || !this.box) return;
    const s = this.scale, c = this.box.getCenter(new THREE.Vector3()), g = this.room.group, mz = this.actor.scale.z, clay = this.look === 'clay', props = this.propList || [];
    g.scale.setScalar(s); g.position.set(c.x, 0, c.z); g.rotation.y = 0; if (this.room.shut) this.room.shut();
    if (this.room.useWall) g.traverse(o => { if (o.userData.decor) o.userData.decor.visible = true; });
    const W = clay && this.room.useWall && props.find(P => P.type === 'wall'), D = clay && this.room.useDoor && props.find(P => P.type === 'door');
    if (W) { this.room.useWall(W.obj.userData.x, W.side, s, c.z); W.obj.visible = false; }
    if (D) { const u = D.obj.userData; this.room.useDoor(u.x, u.z0 * mz, u.k * mz, s); D.obj.visible = false; this.doorK = u.k * mz; }
    if (this.room.hideDecor) this.room.hideDecor(!D && props.some(P => P.type === 'door')); // the diorama: nothing seen through the doorway
    const n = W ? (W.side === 'back' ? 1 : -1) : D ? -1 : 0; // which way the camera's side of the wall lies (along x)
    if (n && this.room.inside) { this.wallN = n; const a = Math.atan2(n, 0), LIM = 1.25; ctl.minAzimuthAngle = a - LIM; ctl.maxAzimuthAngle = a + LIM; }
  }
  // the character's own dumbbells follow the look
  dressKit(rig) {
    for (const d of rig.dumbbells || []) d.traverse(o => { if (!o.isMesh) return; o.userData.mat0 = o.userData.mat0 || o.material;
      o.material = this.look === 'clay' ? (o.geometry.parameters && o.geometry.parameters.radiusTop < .03 ? clayMat(PAL.steel, .45) : clayMat(PAL.blue, .5)) : o.userData.mat0; });
  }
  setBackground(c) {
    this.ground.material.color.set(c);
    if (this.useRoom) { const h = {}; new THREE.Color(c).getHSL(h);
      // the mat takes the move's colour, unless that is the floor's own warm tone (peach, sand), where it would vanish: then sage
      if (this.room && this.room.inside && Math.abs(h.h * 360 - 34) < 28) new THREE.Color(PAL.mat).getHSL(h);
      this.mat.material.color.setHSL(h.h, this.look === 'clay' ? Math.min(.45, h.s + .2) : Math.min(.3, h.s + .1), this.look === 'clay' ? .7 : .6); }
    this.dirty = true;
  }
  // light the room for an hour of the day (0–24); null follows the clock
  setHour(h) { this.hour = h; this.applyLight(); }
  applyLight() {
    const L = lightAt(this.hour == null ? nowHour() : this.hour); this._lightAt = performance.now();
    this.hemi.color.copy(L.hemi[0]); this.hemi.groundColor.copy(L.hemi[1]); this.hemi.intensity = L.hemi[2];
    this.sun.color.copy(L.key[0]); this.sun.intensity = L.key[1];
    this.win.color.copy(L.sun[0]); this.win.intensity = this.useRoom ? L.sun[1] * .8 : 0;
    this.top.intensity = .2 + L.hemi[2] * .08;
    if (this.look === 'clay') { // studio light: the environment does most of the fill, the key stays soft
      this.hemi.intensity *= .22; this.sun.intensity *= 1.05; this.scene.environmentIntensity = .12 + .26 * Math.min(1, L.hemi[2] / 1.6); }
    if (this.room) this.room.update(L);
    this.dirty = true;
  }
  resize() {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight; if (!w || !h) return;
    this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); this.dirty = true;
    if (this.composer) this.composer.setSize(w, h);
    if (this.box) this.setView(this.view, true);
  }
  setCharacter(rig) {
    if (this.rig) this.actor.remove(this.rig.holder);
    this.rig = rig; this.actor.add(rig.holder); this.dressKit(rig); this.prepare();
  }
  setExercise(id) { this.ex = EXERCISES[id]; this.exId = id; this.time = 0; this.intro = null; this.prepare(); }
  /* Life: the small motions a real body makes that the key poses leave out, added on top of the clip.
   * Breathing lifts the chest; standing, the body sways over planted feet (seated or kneeling, only the trunk);
   * the head leads a movement a little and free hands trail it; the head never quite stops. Holds stay holds,
   * and nothing planted moves. clock runs on while playing, so the breath and sway don't restart with each rep. */
  livePose(t, clock = t) {
    const ex = this.run, q = poseAt(ex, t), rig = this.rig, sc = (rig.dims.thigh + rig.dims.shin) / REF_LEG;
    if (this.life === false || ex.life === false || !q.P || !q.C || !q.H || !q.sL || !q.sR) return { p: fitPose(q, rig.dims, ex.pin, ex.bendArms), v: null };
    const off = this.lifeOff || {}, V3 = THREE.Vector3, TAU = Math.PI * 2, pins = ex.pin || [], low = k => !!q[k] && (lowOf(q, k) || pins.includes(k));
    const add = (keys, d, k = 1) => { for (const n of keys) if (q[n]) q[n].addScaledVector(d, k); };
    const up = q.C.clone().sub(q.P).normalize(), left = q.sL.clone().sub(q.sR); left.sub(up.clone().multiplyScalar(left.dot(up))).normalize();
    const fwd = new V3().crossVectors(left, up), lying = up.y < .5 && q.C.y < .5; // trunk along the floor (on the back, front or side, on all fours)
    const props = ex.props || [], walled = props.some(pr => pr.type === 'wall' || pr.type === 'door'), handsBusy = props.some(pr => pr.type === 'chair' && (pr.on || []).some(r => /hand|foreArm/.test(r)));
    const free = s => !low('w' + s) && !low('e' + s), armKeys = s => ['e' + s, 'w' + s, 'f' + s];
    const planted = !free('L') || !free('R') || handsBusy;
    // timing: the head arrives a little early, free hands a little late (relative to the chest and shoulders)
    const dur = this.dur, at = d => poseAt(ex, ((t + d) % dur + dur) % dur), ahead = at(.09), behind = at(-.08);
    if (!off.lead && !lying && ahead.H && ahead.C) q.H.addScaledVector(ahead.H.clone().sub(ahead.C).sub(q.H.clone().sub(q.C)), .6);
    const held = props.some(pr => /^(db|kb|bar|band)$/.test(pr.type)); // a weight or band in the hands moves with them, as one
    const trails = s => !off.trail && free(s) && !pins.includes('w' + s) && !held && !walled && q['w' + s].y > .2 && behind['w' + s] && behind['w' + s].y > .2; // not near the floor: a hand coming down lands where the pose puts it
    for (const s of ['L', 'R']) if (trails(s)) for (const n of armKeys(s)) if (behind[n] && behind['s' + s])
      q[n].addScaledVector(behind[n].clone().sub(behind['s' + s]).sub(q[n].clone().sub(q['s' + s])), .5);
    // breathing: about 14 breaths a minute; the breathing drills move the chest themselves
    if (!off.breath && !/breath/.test(this.exId || '')) {
      const b = Math.sin(TAU * clock / 4.3) * (walled ? .25 : planted || held ? 0 : 1); // lighter against a wall; none with the hands planted, or under a weight (the trunk is braced)
      if (lying) { add(['C', 'sL', 'sR'], fwd, .0015 * b); for (const s of ['L', 'R']) if (free(s)) add(armKeys(s), fwd, .0015 * b); } // lying down: only the rib cage rises; the back and head stay on the floor
      else { // breathing in, the chest lifts (the upper back straightens a touch) and the shoulders rise on the collarbones
        const dC = fwd.clone().multiplyScalar(-.003 * b);
        add(['C', 'H', 'sL', 'sR'], dC); if (q.M) add(['M'], dC, .4);
        for (const s of ['L', 'R']) if (free(s)) add(armKeys(s), dC);
        for (const s of ['L', 'R']) { const k = 'q' + s; q[k] = (q[k] ? q[k].clone() : new V3()).add(new V3(.8 * b, 0, 0)); } }
    }
    // the head never quite stops
    if (!off.head && !lying) add(['H'], fwd.clone().multiplyScalar(Math.sin(TAU * clock / 5.3) * .0025).addScaledVector(left, Math.sin(TAU * clock / 6.9 + 1) * .003));
    // sway, slow and uneven, never on a wall or with hands planted
    let v = null;
    if (!off.sway && !lying && !walled && !planted) {
      const sw = new V3(Math.sin(TAU * clock / 7.3) * .0055 + Math.sin(TAU * clock / 3.1 + 1) * .0015, 0, Math.sin(TAU * clock / 9.7 + 2) * .006 + Math.sin(TAU * clock / 4.3 + .5) * .0015);
      const standing = low('aL') && low('aR') && q.P.y > .7 && !low('kL') && !low('kR');
      if (standing) { // the whole body over the feet: everything above the ankles moves, the knees re-bend to keep the feet down
        for (const n in q) if (!/^[atpqkG][LR]?$/.test(n) || n === 'P') q[n].add(sw);
        v = sw.clone().multiplyScalar(sc);
      } else if (!held) { // seated or kneeling: the trunk alone, from the hips up (not with a weight held against the body)
        add(['C', 'H', 'sL', 'sR'], sw, .6); add([...armKeys('L'), ...armKeys('R')], sw, .45); if (q.M) add(['M'], sw, .3); // arms held in front move with the middle of the trunk
      }
    }
    return { p: fitPose(q, rig.dims, ex.pin, ex.bendArms), v };
  }
  // pose the character for time t: the clip, the life on top, and the floor placement worked out for the clip
  frame(t, clock = t) {
    const rig = this.rig, { p, v } = this.livePose(t, clock); rig.apply(p);
    const u = t / this.dur * (this.samples.length - 1), i = Math.min(Math.floor(u), this.samples.length - 1), f = u - i, a = this.samples[i], b = this.samples[Math.min(i + 1, this.samples.length - 1)];
    rig.holder.position.set(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f); if (v) rig.holder.position.add(v);
    rig.holder.updateMatrixWorld(true); this.correctives(); return p;
  }
  // corrective shapes (built in Blender from out/correct.js): a model may carry a shape for an arm position its skinning gets wrong,
  // named <fix>L / <fix>R, and in its extras ('correctives') where the left upper arm points for it (in the chest bone's frame), the
  // chest's side-to-side axis (to mirror it for the right arm), and the angles: each blends in as that upper arm comes within 'far'
  // degrees of the position, fully by 'near'
  correctives() {
    const rig = this.rig; if (!rig || !rig.ok) return;
    const C = rig._cor || (rig._cor = (() => { const M = [], B = {}; let F = {};
      rig.model.traverse(o => { if (o.isSkinnedMesh && o.morphTargetDictionary) M.push(o); if (o.isBone) B[o.name] = o;
        const x = o.userData && o.userData.correctives; if (x) try { Object.assign(F, typeof x === 'string' ? JSON.parse(x) : x); } catch (e) {} });
      return { M, B, F }; })());
    if (!C.M.length || !C.B.spine_03) return;
    const inv = new THREE.Matrix4().extractRotation(C.B.spine_03.matrixWorld).invert(), w = {};
    for (const [fix, F] of Object.entries(C.F)) for (const sd of ['L', 'R']) {
      const u = C.B['upperarm_' + sd.toLowerCase()], l = C.B['lowerarm_' + sd.toLowerCase()]; if (!u || !l) continue;
      const d = new THREE.Vector3().setFromMatrixPosition(l.matrixWorld).sub(new THREE.Vector3().setFromMatrixPosition(u.matrixWorld)).applyMatrix4(inv).normalize();
      const r = new THREE.Vector3(...F.dir), n = new THREE.Vector3(...F.side); if (sd === 'R') r.addScaledVector(n, -2 * r.dot(n)); // mirrored across the body
      const c0 = Math.cos(F.far * Math.PI / 180), c1 = Math.cos(F.near * Math.PI / 180), k = Math.min(1, Math.max(0, (d.dot(r) - c0) / (c1 - c0)));
      let g = 1; if (F.upright) { // some shapes are only for an upright chest (standing, sitting, kneeling tall): off when lying down
        const up = new THREE.Vector3(0, 1, 0).transformDirection(C.B.spine_03.matrixWorld).y; g = Math.min(1, Math.max(0, (up - F.upright[0]) / (F.upright[1] - F.upright[0]))); g = g * g * (3 - 2 * g); }
      w[fix + sd] = k * k * (3 - 2 * k) * g;
    }
    for (const m of C.M) for (const [name, i] of Object.entries(m.morphTargetDictionary)) if (name in w) m.morphTargetInfluences[i] = w[name];
  }
  // per-side moves: a clip works one side (ex.side, 'L' unless it says 'R'); mirror it to show the other
  setSide(side) { const m = !!side && !!this.ex && side !== (this.ex.side || 'L'); if (m !== this.actor.scale.z < 0) { this.actor.scale.z = m ? -1 : 1; this.dirty = true;
    if (this.box) { const b = this.box; [b.min.z, b.max.z] = [-b.max.z, -b.min.z]; this.placeRoom(); this.setView(this.view, true); } } }
  prepare() {
    const rig = this.rig; if (!rig || !this.ex) return;
    const mz = this.actor.scale.z; this.actor.scale.z = 1; this.actor.updateMatrixWorld(true); // work it out unmirrored
    rig.toesOff = this.ex.toes === false;
    const h0 = this.ex.hands; rig.hands = typeof h0 === 'string' ? { L: h0, R: h0 } : { L: 'relax', R: 'relax', ...(h0 || {}) }; // before the clean-up, which measures the hands
    // a flat hand's thumb lies flat when both hands stay down through the move, each under an upright forearm (cat-cow, push-ups, planks).
    // Push-ups (bendArms: the elbows are posed) qualify however the forearm leans. Where a hand comes up (a shoulder tap, a row), or a
    // straight arm reaches (child's pose), the clean-up is tuned to the resting thumb, so those keep it.
    { let ok = rig.hands.L === 'flat' && rig.hands.R === 'flat';
      for (const [t] of ok ? this.ex.keys : []) { const q = fitPose(poseAt(this.ex, t), rig.dims, this.ex.pin, this.ex.bendArms);
        if (['L', 'R'].some(s => !q['e' + s] || !q['w' + s] || q['w' + s].y >= LOW || (!this.ex.bendArms && (q['e' + s].y - q['w' + s].y) / q['e' + s].distanceTo(q['w' + s]) < .92))) { ok = false; break; } }
      rig.thumbFlat = { L: ok, R: ok }; }
    { const H = rig.holding = { L: null, R: null }, e = this.ex; // which handle each hand closes round (its fingers then wrap that handle)
      if (e.db === true) H.L = H.R = 'db'; else if (e.db === 'L' || e.db === 'R') H[e.db] = 'db';
      for (const pr of e.props || []) { const hs = pr.hand === 'both' ? ['L', 'R'] : [pr.hand || 'R'];
        if (pr.type === 'bar') H.L = H.R = 'bar'; else if (pr.type === 'kb' && pr.hold !== 'pinch') hs.forEach(h => H[h] = 'kb'); } }
    const ex = this.run = rig.ok ? this.pinToMat(this.ex) : this.ex; // the clip as played on this body
    this.dur = ex.keys[ex.keys.length - 1][0];
    if (rig.dumbbells) rig.dumbbells.forEach(d => d.visible = ex.db === true || ex.db === d.userData.side); // db: true for both hands, 'L' or 'R' for one
    this.props.clear(); this.propList = [];
    const s = rig.height / 1.75, box = new THREE.Box3(); this.samples = [];
    if (rig.ok) {
      const N = 48;
      for (let i = 0; i <= N; i++) {
        const t = this.dur * i / N, p = fitPose(poseAt(ex, t), rig.dims, ex.pin, ex.bendArms);
        rig.apply(p); const hp = rig.pelvis.getWorldPosition(new THREE.Vector3());
        rig.holder.position.set(p.P.x - hp.x, p.P.y - hp.y, p.P.z - hp.z); rig.holder.updateMatrixWorld(true);
        const low = rig.floorY(), R = ex.contact ? rig.floorByRegion() : null, cm = R ? Math.min(...ex.contact.map(r => R[r] ? R[r].y : Infinity)) : Infinity;
        this.samples.push([rig.holder.position.x, rig.holder.position.y, rig.holder.position.z, isFinite(cm) ? Math.min(cm, low + .008 * s) : low]);
      }
      // moves on hands and knees keep one steady height (no bobbing); lying moves rest each frame on the mat
      const lift = -Math.min(...this.samples.map(x => x[3]));
      const onMat = ex.mat ? .006 : 0;
      for (const x of this.samples) x[1] += (ex.steady && (!ex.contact || ex.steady === 'all') ? lift : -x[3]) + onMat; // with contacts named, each frame rests on them (steady 'all': one height still, for hands or feet held on a chair)
      for (let i = 0; i <= N; i += 4) { rig.apply(fitPose(poseAt(ex, this.dur * i / N), rig.dims, ex.pin, ex.bendArms)); rig.holder.position.set(...this.samples[i].slice(0, 3)); rig.holder.updateMatrixWorld(true); box.union(new THREE.Box3().setFromObject(rig.holder, true)); }
    } else {
      rig.holder.position.set(0, 0, 0); rig.holder.updateMatrixWorld(true);
      const b = new THREE.Box3().setFromObject(rig.holder, true), c = b.getCenter(new THREE.Vector3());
      rig.holder.position.set(-c.x, -b.min.y, -c.z); box.copy(b).translate(rig.holder.position);
    }
    if (rig.ok) this.buildProps(box, s);
    this.actor.scale.z = mz; if (mz < 0) [box.min.z, box.max.z] = [-box.max.z, -box.min.z];
    this.box = box; this.scale = s;
    const c = box.getCenter(new THREE.Vector3()), sz = box.getSize(new THREE.Vector3());
    this.mat.visible = rig.ok && ex.mat; this.mat.scale.set(Math.max(1.85 * s, sz.x + .3 * s), 1, (ex.matZ || .68) * s); this.mat.position.set(c.x, .003, 0); // matZ: a wider mat for a move that travels sideways
    this.placeRoom();
    const R = this.look === 'clay' && this.room ? Math.max(sz.length(), this.room.size * s * .8) : sz.length(); // in the diorama, the sun's shadow covers the whole tile
    this.sun.position.set(c.x + R * .6, R * 2.2, c.z + R * 1.1); this.sun.target.position.copy(c);
    const sc = this.sun.shadow.camera; sc.left = sc.bottom = -R; sc.right = sc.top = R; sc.near = .01; sc.far = R * 6; sc.updateProjectionMatrix();
    this.win.position.set(c.x - R * 1.2, R * 1.6, c.z - R * 1.8); this.win.target.position.copy(c);
    this.top.position.set(c.x, R * 2, c.z + .001); this.top.target.position.set(c.x, 0, c.z);
    const tc = this.top.shadow.camera, hx = sz.x / 2 + .25 * s, hz = Math.max(sz.z / 2, .2 * s) + .25 * s; tc.left = -hx; tc.right = hx; tc.bottom = -hz; tc.top = hz; tc.near = .01; tc.far = R * 3; tc.updateProjectionMatrix();
    this.setView(this.view, true); this.dirty = true;
  }
  // floor pinning: on this body, move each key's hands, feet and head so the parts meant to rest on the mat
  // (ex.contact) touch it at the same level as the back, and nothing else sinks below it
  pinToMat(ex) {
    const rig = this.rig, C = ex.contact || []; if (!C.length && !ex.autoContact) return ex;
    // autoContact: a hand planted in the pose itself (as low as in the first key) is a contact there, and stops being one as it lifts (bird dog)
    const AUTO = { handL: 'wL', handR: 'wR' }; let autoOn = new Set(); // the knees already sit on the mat (fitPose sets the hips over a kneeling knee)
    const sc = (rig.dims.thigh + rig.dims.shin) / REF_LEG, done = new Map(), on = r => C.includes(r) || autoOn.has(r);
    const PARTS = { head: ['H'], handL: ['wL', 'fL'], handR: ['wR', 'fR'], foreArmL: ['eL', 'wL', 'fL'], foreArmR: ['eR', 'wR', 'fR'], footL: ['aL', 'tL'], footR: ['aR', 'tR'] };
    // lying on the side, only when named as contacts: the bottom arm tips the whole upper body (the arm hangs from the chest, and the
    // head rests on it); the bottom thigh moves the whole lower body
    const UPPER = ['C', 'H', 'sL', 'sR', 'eL', 'wL', 'fL', 'eR', 'wR', 'fR'], LOWER = ['P', 'M', 'hL', 'hR', 'kL', 'kR', 'aL', 'aR', 'tL', 'tR'];
    const SIDE_PARTS = { upArmL: UPPER, upArmR: UPPER, thighL: LOWER, thighR: LOWER };
    const Y0 = (R, r) => R[r] ? R[r].y : 0;
    const barP = (ex.props || []).find(pr => pr.type === 'bar'), s0 = rig.height / 1.75, BAR_BODY = ['P', 'M', 'C', 'H', 'hL', 'hR', 'sL', 'sR', 'eL', 'eR', 'wL', 'wR', 'fL', 'fR'];
    const barMid = () => { const F = rig.info.found, m = []; for (const sd of ['L', 'R']) { const G = rig.grips && rig.grips[sd] && rig.grips[sd].bar, h = F['hand' + sd]; if (!G || !h) return null; m.push(h.localToWorld(G.pos.clone())); }
      return m[0].add(m[1]).multiplyScalar(.5); };
    let adj, k0, anchorRef = null; // how far each joint has been moved, capped so a part that cannot reach the mat is left alone rather than chased
    // a planted knee, foot, elbow or hand (below LOW) stays planted, and a raised one stays raised: fitPose treats the two differently
    const move = (q, keys, g, cap = .06, free) => { for (const k of keys) if (q[k]) { const a = adj[k] || 0; let n = Math.max(-cap, Math.min(cap, a - g / sc));
      if (!free && /^[kawe][LR]$/.test(k)) n = k0[k].y < LOW ? Math.min(n, (k[0] === 'w' && q.wp && q.wp[k[1]] ? LOW_W : LOW) - .002 - k0[k].y) : Math.max(n, LOW + .002 - k0[k].y);
      q[k] = q[k].clone().setY(q[k].y + n - a); adj[k] = n; } };
    // the pose's floor is y = 0: the holder puts the pelvis where the pose says, so each part's gap is its own height
    const fix = p0 => {
      const q = markW(pose(p0, {}), p0); adj = {}; k0 = p0; let barAdj = 0;
      autoOn = new Set(ex.autoContact ? Object.keys(AUTO).filter(r => { const j = AUTO[r], k = ex.keys[0][1][j]; return p0[j] && k && p0[j].y < LOW && p0[j].y <= k.y + .01; }) : []); // as low as at the start: a lifting one is free at once
      for (let it = 0; it < 16; it++) {
        const p = fitPose(q, rig.dims, ex.pin, ex.bendArms); rig.apply(p); const hp = wpos(rig.pelvis);
        rig.holder.position.set(p.P.x - hp.x, p.P.y - hp.y, p.P.z - hp.z); rig.holder.updateMatrixWorld(true);
        const R = rig.floorByRegion(), legsUp = !ex.pin && !['shinL', 'shinR', 'footL', 'footR'].some(on), seat = legsUp && Y0(R, 'pelvis') < 0 ? Y0(R, 'pelvis') : 0;
        const Y = r => R[r] ? R[r].y - (r === 'torso' || on('torso') ? seat : 0) : NaN, off = (r, d) => !isNaN(d) && (on(r) ? Math.abs(d) > .003 : d < -.003); // lying with the legs up, the back lies level with the seat, and the head and hands with it (the frame is then lifted onto them all)
        let moved = false;
        if (on('torso') && off('torso', Y('torso'))) { // lying: tip the upper body about the pelvis; arms on the floor re-bend at the elbow
          const d = Y('torso'), cap = .12; moved = true; move(q, ['C', 'H', 'sL', 'sR'], d, cap); if (q.M) move(q, ['M'], d * .5, cap); // up to 12 cm: a deep chest lying on its side
          for (const sd of ['L', 'R']) if (p0['w' + sd].y >= .12) move(q, ['e' + sd, 'w' + sd, 'f' + sd], d, cap);
        } else if (ex.pin && Y('pelvis') < -.003) { // feet held up on a chair: a seat in the floor comes up (the knees follow the held feet)
          const d = Y('pelvis'); moved = true; move(q, ['P', 'hL', 'hR'], d); if (q.M) move(q, ['M'], d * .5);
        } else if (Y('pelvis') > .003 && Y('pelvis') < .04 * sc && !on('shinL') && !on('shinR')) { // a seat that is nearly down goes down (a bridge is high on purpose)
          const d = Y('pelvis'); moved = true; move(q, ['P', 'hL', 'hR'], d); if (q.M) move(q, ['M'], d * .5);
        }
        for (const sd of ['L', 'R']) { // a kneeling knee: move the knee, and the hips with it where the thigh is not upright (fitPose sets the hips from an upright one)
          const d = Y('shin' + sd); if (!on('shin' + sd) || !off('shin' + sd, d)) continue; moved = true; move(q, ['k' + sd], d, .1);
          const th = q['h' + sd].clone().sub(q['k' + sd]).normalize();
          if (th.y < .7) move(q, ['P', 'M', 'C', 'H', 'hL', 'hR', 'sL', 'sR', ...['L', 'R'].flatMap(a => on('hand' + a) || on('foreArm' + a) ? [] : ['e' + a, 'w' + a, 'f' + a])], d * .5, .1);
        }
        for (const r in PARTS) { const d = Y(r); if (off(r, d)) { moved = true; move(q, PARTS[r], d, /^hand|^foreArm/.test(r) ? .12 : .06); } }
        if (barP) { // a barbell: the plates (40 cm across) never go into the floor, and where the clip starts them on it they reach it.
          // Standing, the whole body rises or sinks over the planted feet (the knees bend less or more). Lying, the hands take the bar
          // down into the hip crease, on a slant toward the head so it clears the thighs
          const c = barMid(); if (c) { const lying = on('torso'); let g = c.y - .2 * s0;
            if (lying) { const F = rig.info.found, thighIn = Math.max(...['L', 'R'].map(sd => { // how far the bar (across the body) sinks into a thigh, seen from the side
              const a = wpos(F['upLeg' + sd]).setZ(0), b = wpos(F['lowLeg' + sd]).setZ(0), p = c.clone().setZ(0), ab = b.clone().sub(a), u = Math.min(1, Math.max(0, p.clone().sub(a).dot(ab) / ab.lengthSq()));
              return .068 * s0 - p.distanceTo(a.add(ab.multiplyScalar(u))); })); // the bar (1.4 cm) may press a little into the soft thigh (7 cm)
              if (thighIn > .003) g = -thighIn; else if (g > 0) g = Math.min(g, -thighIn); } // down only as far as the thighs allow
            if (g < -.003 || (barP.floor && g > .003 && g < (lying ? .14 : .08) * s0)) { moved = true;
              if (!lying) move(q, BAR_BODY, g, .08);
              else { const n = Math.max(-.12, Math.min(.12, barAdj - g / sc)), dn = n - barAdj, hx = Math.sign(q.H.x - q.P.x) || -1; barAdj = n;
                for (const k of ['eL', 'eR', 'wL', 'wR', 'fL', 'fR']) if (q[k]) q[k] = q[k].clone().add(new THREE.Vector3(-dn * .6 * hx, dn * (k[0] === 'e' ? .5 : 1), 0)); } } } }
        for (const r in SIDE_PARTS) { const d = Y(r); if (on(r) && off(r, d)) { moved = true; move(q, SIDE_PARTS[r], d, .15, r.startsWith('upArm')); } } // the arm moves as one piece
        if (ex.autoContact) { // knees planted in the pose (as low as at the start) go down together, by their average gap: one at a time they fight
          // over the hip height that fitPose sets from them
          const ks = ['L', 'R'].filter(sd => { const k = ex.keys[0][1]['k' + sd]; return p0['k' + sd] && k && p0['k' + sd].y < LOW && p0['k' + sd].y <= k.y + .01; }), ds = ks.map(sd => Y('shin' + sd)).filter(d => !isNaN(d));
          if (ds.length) { const d = ds.reduce((a, b) => a + b) / ds.length; if (Math.abs(d) > .003) { moved = true; move(q, ks.map(sd => 'k' + sd), d, .06); } } }
        if (ex.anchor) { // parts that stay put along the mat (a bridge's shoulders): the hips slide under them, the planted feet re-bend the knees
          const F = rig.info.found, A = ex.anchor.map(k => F[k]).filter(Boolean);
          if (A.length) { const a = A.reduce((m, b) => m.add(wpos(b)), new THREE.Vector3()).multiplyScalar(1 / A.length);
            if (!anchorRef) anchorRef = a; else { const dx = a.x - anchorRef.x, dz = a.z - anchorRef.z;
              if (Math.hypot(dx, dz) > .002) { moved = true; for (const k of ['P', 'M', 'hL', 'hR']) if (q[k]) q[k] = q[k].clone().add(new THREE.Vector3(-dx / sc, 0, -dz / sc)); } } } }
        if (!moved) break;
      }
      return q;
    };
    // measure at each key and halfway between keys (a hand can dip below the knees mid-move); play the raw keys plus these offsets
    const K = ex.keys, T = K.flatMap(([t, p], i) => { if (!i || p === K[i - 1][1]) return [t]; // a hold needs no extra look
      const t0 = K[i - 1][0], m = K[i][2], n = Math.ceil((t - t0) / (m && m.c1 - m.c0 > 1 ? .3 : .5)); return [...Array(n).keys()].map(j => t0 + (t - t0) * (j + 1) / n); });
    // looks every half second or so (a third inside a stroke through several keys, whose path bends more between looks), each at the point along the path the body has reached then 
    const adjAt = t => { const p0 = poseOnPath(ex, t), key = K.find(k => Math.abs(k[0] - t) < 1e-6), id = key && key[1];
      if (id && done.has(id)) return [t, done.get(id)];
      const q = fix(p0), o = {}; for (const k in q) if (!/^p[LR]$/.test(k)) { const d = q[k].clone().sub(p0[k]); if (d.lengthSq() > 1e-10) o[k] = d; }
      if (id) done.set(id, o); return [t, o]; };
    const P = [...new Set([...T.map(t => +pathAt(ex, t).toFixed(5)), ...K.map(k => k[0])])].sort((a, b) => a - b); // and every key, even one a stroke passes through
    return { ...ex, adj: P.map(adjAt) };
  }
  buildProps(box, s) { // kit the move uses, sized and placed against the body at the start of the move
    const ex = this.run, rig = this.rig;
    const atTime = t => { // the body as it is at time t of the move
      const i = Math.round(((t || 0) / this.dur) * (this.samples.length - 1));
      rig.apply(fitPose(poseAt(ex, t || 0), rig.dims, ex.pin, ex.bendArms)); rig.holder.position.set(...this.samples[i].slice(0, 3)); rig.holder.updateMatrixWorld(true); };
    const BACK = { 'x-': 0, 'x+': Math.PI, 'z+': Math.PI / 2, 'z-': -Math.PI / 2 };
    for (const pr of ex.props || []) {
      const P = { ...pr };
      if (pr.type === 'chair' && pr.seat) { // a seat at a set height (pr.seat, metres) under the base of the neck at time t: the upper back rests on its front edge
        atTime(pr.t); const n = wpos(rig.info.found.neck), y = pr.seat * s;
        P.obj = buildChair(s, y); P.obj.userData.seatY = y; P.obj.position.set(n.x + (pr.dx || 0) * s, 0, n.z); P.obj.rotation.y = BACK[pr.back || 'x-'];
      } else if (pr.type === 'chair' && pr.on) { // the seat under the parts resting on it at time t (a seat, a foot, the hands); back: where the backrest is
        atTime(pr.t); const R = rig.floorByRegion(), pts = pr.on.map(r => R[r]).filter(Boolean), y = Math.min(...pts.map(v => v.y)) + (pr.dy || 0) * s; // dy: up or down from there
        const x = pts.reduce((a, v) => a + v.x, 0) / pts.length, z = pts.reduce((a, v) => a + v.z, 0) / pts.length;
        P.obj = buildChair(s, y); P.obj.userData.seatY = y; P.obj.position.set(x + (pr.dx || 0) * s, 0, z + (pr.dz || 0) * s); P.obj.rotation.y = BACK[pr.back || 'x-'];
      } else if (pr.type === 'wall') { // a wall touching the body at time t: in front of it (the hands, the forearms) or behind it (the back, the seat)
        atTime(pr.t); const b = new THREE.Box3().setFromObject(rig.holder, true), back = pr.side === 'back', E = rig.extremeByRegion('x', back ? -1 : 1), X = (pr.place || pr.on || Object.keys(E)).map(r => E[r]).filter(Boolean).map(v => v.x); // the parts that touch it (or the body's own surface: the box also holds the hidden dumbbells)
        const x = back ? Math.min(...X) : Math.max(...X);
        P.obj = buildWall(s); P.obj.position.set(x, 0, 0); P.obj.rotation.y = back ? Math.PI : 0; P.obj.userData.x = x;
        box.union(new THREE.Box3(V(x - .02 * s, 0, -.3 * s), V(x + .08 * s, b.max.y, .3 * s)));
      } else if (pr.type === 'door') { // a door frame with the forearm of arm on its casing at time t; the body stands in the opening
        atTime(pr.t); const F = rig.info.found, e = wpos(F['lowArm' + pr.arm]), k = Math.sign(e.z) || 1, open = .84;
        const x = rig.extremeByRegion('x', 1)['foreArm' + pr.arm].x, zin = e.z - k * .1 * s;
        P.obj = buildDoor(s, open); P.obj.position.set(x, 0, zin - k * open / 2 * s); Object.assign(P.obj.userData, { x, z0: zin, k });
        box.union(new THREE.Box3(V(x - .02 * s, 0, zin - k * .2 * s), V(x + .14 * s, 2.0 * s, zin + k * .2 * s)));
      } else if (pr.type === 'chair') {
        rig.apply(fitPose(poseAt(ex, 0), rig.dims, ex.pin, ex.bendArms)); rig.holder.position.set(...this.samples[0].slice(0, 3)); rig.holder.updateMatrixWorld(true);
        const r = rig.floorByRegion(), heels = [r.footL, r.footR].filter(Boolean), y = Math.min(...heels.map(v => v.y)), x = heels.reduce((a, v) => a + v.x, 0) / heels.length;
        P.obj = buildChair(s, y); P.obj.userData.seatY = y; P.obj.position.set(x + (pr.dx || .1) * s, 0, 0); P.obj.rotation.y = Math.PI; // seat faces the body
      } else if (pr.type === 'block' && pr.under) { // lying flat (10 cm high) or on its side (15 cm), across the body, under the chest or the head as the move starts
        rig.apply(fitPose(poseAt(ex, 0), rig.dims, ex.pin, ex.bendArms)); rig.holder.position.set(...this.samples[0].slice(0, 3)); rig.holder.updateMatrixWorld(true);
        const F = rig.info.found, at = pr.under === 'head' ? wpos(F.head) : wpos(F.neck).lerp(wpos(rig.pelvis), .25);
        P.obj = buildBlock(s); P.obj.position.set(at.x, (pr.tall ? .075 : .05) * s, at.z);
        if (pr.tall) P.obj.rotation.set(Math.PI / 2, 0, 0); else P.obj.rotation.set(0, Math.PI / 2, Math.PI / 2);
      } else if (pr.type === 'block' && pr.floor) { // lying flat on the mat under a body part at time t (a knee's target), its long side along the body
        atTime(pr.t); const v = rig.floorByRegion()[pr.floor];
        P.obj = buildBlock(s); P.obj.position.set(v.x + (pr.dx || 0) * s, .05 * s, v.z); P.obj.rotation.set(0, 0, Math.PI / 2); P.under = pr.floor;
      } else if (pr.type === 'block') P.obj = buildBlock(s);
      else if (pr.type === 'band') P.obj = buildBand(s, pr.color);
      else if (pr.type === 'kb' && pr.towel) { // hung from a towel looped through the handle; the hands hold its two ends
        const g = new THREE.Group(), kb = buildKettlebell(s), L = .2 * s; kb.position.y = -L; g.add(kb);
        const tm = clayMat(this.look === 'clay' ? PAL.mint : '#e8e4da', .95);
        for (const e of [-1, 1]) { const t = new THREE.Mesh(new THREE.BoxGeometry(.07 * s, L + .03 * s, .012 * s), tm); t.position.set(e * .03 * s, -L / 2, 0); t.rotation.z = -e * .12; t.castShadow = true; g.add(t); }
        P.obj = g;
      } else if (pr.type === 'kb') P.obj = buildKettlebell(s);
      else if (pr.type === 'db' && pr.drag) { // a dumbbell lying on the mat, dragged by a hand during each window [t0, t1, hand]; between them it rests where it was let go
        P.obj = buildDumbbell(s); P.rests = pr.drag.map(([, t1, hand]) => { atTime(t1); return { t: t1, v: this.palmOnMat(hand, s) }; });
      } else if (pr.type === 'db') P.obj = buildDumbbell(s);
      else if (pr.type === 'bar') P.obj = buildBarbell(s);
      if (!P.obj) continue;
      this.props.add(P.obj); this.propList.push(P);
      if (pr.type === 'chair') { P.obj.updateMatrixWorld(true); box.union(new THREE.Box3().setFromObject(P.obj)); }
      if (pr.type === 'wall' || pr.type === 'door') P.obj.updateMatrixWorld(true);
    }
    this.updateProps();
  }
  updateProps() { // a block squeezed between the knees, a band round the thighs just above them, weights in the hands
    if (!this.propList || !this.propList.length) return;
    const F = this.rig.info.found, s = this.scale || this.rig.height / 1.75; this.rig.holder.updateMatrixWorld(true);
    // the middle of each palm, the line across it (index to little finger side) and the way the forearm points
    const palm = (sd, type = 'db') => { const h = F['hand' + sd], G = this.rig.grips && this.rig.grips[sd][type]; if (!h || !G) return null;
      return { c: h.localToWorld(G.pos.clone()), across: G.axis.clone().applyQuaternion(h.getWorldQuaternion(new THREE.Quaternion())).normalize(), fore: wpos(h).sub(wpos(F['lowArm' + sd])).normalize() }; };
    const kL = wpos(F.lowLegL), kR = wpos(F.lowLegR), hL = wpos(F.upLegL), hR = wpos(F.upLegR);
    for (const P of this.propList) {
      if (P.type === 'block' && P.under) continue; // it stays where it was put
      if (P.type === 'db' && P.drag) {
        const t = this.time, w = P.drag.find(([a, b]) => t >= a && t <= b), R = P.rests, last = R.filter(r => r.t <= t).pop() || R[R.length - 1];
        P.obj.position.copy(w ? this.palmOnMat(w[2], s) : last.v); P.obj.quaternion.copy(frameQ(V(0, 0, 1), V(1, 0, 0))); // the handle along the body
        continue;
      }
      if (P.type === 'block' && P.hold === 'hands') { // pressed between the palms, its long side along the forearms
        const a = wpos(F.handL), b = wpos(F.handR), across = b.clone().sub(a), fore = a.clone().sub(wpos(F.lowArmL)).add(b).sub(wpos(F.lowArmR)).normalize();
        P.obj.position.copy(a).add(b).multiplyScalar(.5).addScaledVector(fore, .07 * s);
        P.obj.quaternion.copy(frameQ(across.clone().cross(fore), fore));
        continue;
      }
      if (P.type === 'block') {
        const across = kL.clone().sub(kR), w = Math.max(.04 * s, across.length() - .115 * s), thigh = hL.clone().sub(kL).add(hR).sub(kR).normalize();
        P.obj.scale.set(w / P.obj.userData.w, 1, 1); P.obj.position.copy(kL).add(kR).multiplyScalar(.5).add(thigh.clone().multiplyScalar(.06 * s));
        P.obj.quaternion.copy(frameQ(across.normalize(), thigh)).multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), Math.PI / 2));
      } else if (P.type === 'bar') { // a barbell across both palms
        const A = palm('L', 'bar'), B = palm('R', 'bar'); if (!A || !B) continue;
        const fore = A.fore.clone().add(B.fore).normalize(), across = B.c.clone().sub(A.c).normalize();
        P.obj.position.copy(A.c).add(B.c).multiplyScalar(.5); P.obj.quaternion.copy(frameQ(fore.sub(across.clone().multiplyScalar(fore.dot(across))).normalize(), across));
      } else if (P.type === 'kb' || P.type === 'db') {
        const two = P.hand === 'both', ty = P.type === 'kb' ? 'kb' : 'db', A = palm(two ? 'L' : P.hand || 'R', ty), B = two ? palm('R', ty) : null; if (!A) continue;
        const c = B ? A.c.clone().add(B.c).multiplyScalar(.5) : A.c, fore = B ? A.fore.clone().add(B.fore).normalize() : A.fore;
        let across = B && B.c.distanceTo(A.c) > .03 * s ? B.c.clone().sub(A.c).normalize() : A.across.clone();
        across.sub(fore.clone().multiplyScalar(across.dot(fore))).normalize();
        P.obj.position.copy(c);
        const up = V(0, 1, 0), flat = across.clone().setY(0).normalize();
        if (P.hold === 'goblet' && P.type === 'kb') { P.obj.quaternion.copy(frameQ(flat, up)); P.obj.position.addScaledVector(up, .055 * s); } // by the horns: the palms on the middle of the two sides of the handle, the bell upright against the chest
        else if (P.hold === 'goblet') { P.obj.quaternion.copy(frameQ(flat, up)); P.obj.position.addScaledVector(up, -.1 * s); } // upright, the top end cupped in the hands
        else if (P.hold === 'rack') { const back = across.clone().cross(fore).normalize().multiplyScalar(P.flip ? -1 : 1); P.obj.quaternion.copy(frameQ(across, fore)); P.obj.position.addScaledVector(back, .05 * s); } // the bell rests on the back of the forearm
        else if (P.hold === 'pinch') { P.obj.quaternion.copy(frameQ(across, fore)); P.obj.position.copy(wpos(F['hand' + (P.hand || 'R')])).addScaledVector(fore, .19 * s); } // hanging from the fingertips by its top end
        else if (P.type === 'kb') P.obj.quaternion.copy(frameQ(across, fore.clone().negate())); // the bell carries on past the fist along the forearm (hanging, swinging, or bottoms-up)
        else P.obj.quaternion.copy(frameQ(fore, across)); // handle across the palms
      } else if (P.type === 'band') {
        const f = P.at || .8, a = hL.clone().lerp(kL, f), b = hR.clone().lerp(kR, f), across = a.clone().sub(b), up = hL.clone().sub(kL).add(hR).sub(kR).normalize();
        P.obj.position.copy(a).add(b).multiplyScalar(.5); P.obj.scale.set(across.length() / 2 + .088 * s, 1, .092 * s);
        P.obj.quaternion.copy(frameQ(across.normalize(), up));
      }
    }
  }
  palmOnMat(hand, s) { // the middle of a palm, dropped onto the mat (where a dumbbell lying under it sits)
    const d = (this.rig.dumbbells || []).find(x => x.userData.side === hand), p = d ? wpos(d) : wpos(this.rig.info.found['hand' + hand]);
    return p.setY(.05 * s);
  }
  setFade(a) {
    a = Math.round(a * 40) / 40; if (this._fade === a || (this._fade === undefined && a === 1)) return; this._fade = a;
    this.actor.traverse(o => { if (!o.isMesh) return; o.castShadow = a > .6;
      for (const m of [].concat(o.material)) { const u = m.userData; if (u.op0 === undefined) { u.op0 = m.opacity; u.tr0 = m.transparent; }
        const tr = a < 1 || u.tr0; if (m.transparent !== tr) { m.transparent = tr; m.needsUpdate = true; } m.opacity = u.op0 * a; } });
  }
  setView(v, instant) {
    this.view = v; if (!this.box) return;
    const c = this.box.getCenter(new THREE.Vector3()), r = this.box.getBoundingSphere(new THREE.Sphere()).radius;
    const fx = this.ex ? this.ex.frontDir : V(1, .15, 0);
    const ins = this.room && this.room.inside; // inside the lodge, the 3/4 view sits lower, so the roof shows
    const dir = { angle: V(.95, ins ? .4 : .62, 1.35), side: V(0, .14, 1), front: fx.clone(), top: V(0, 1, .001) }[v].normalize();
    if (this.wallN && dir.x * this.wallN < 0) dir.x = -dir.x; // against a wall: look from the room's side of it
    if (this.doorK) dir.z = Math.abs(dir.z) * this.doorK; // in the doorway: from the side of the arm on the frame
    const vf = THREE.MathUtils.degToRad(this.camera.fov) / 2, hf = Math.atan(Math.tan(vf) * this.camera.aspect);
    const dist = r / Math.sin(Math.min(vf, hf)) * .92 * (this.look === 'clay' ? (this.room && this.room.inside ? 1.1 : 1.3) : 1); // the clay diorama stands back a little, to show it
    // a tall picture (desktop's half of the screen) has room to spare above and below: aim a little higher, so the figure sits
    // lower and the room shows over it, rather than a band of bare floor under it
    if (ins && v !== 'top' && this.camera.aspect < 1) c.y += Math.min(.25 * r, .3 * (dist * Math.tan(vf) - r));
    const to = c.clone().add(dir.multiplyScalar(dist));
    this.controls.minDistance = dist * .35; this.controls.maxDistance = dist * 2.5;
    if (instant) { this.camera.position.copy(to); this.controls.target.copy(c); this.controls.update(); this.camAnim = null; }
    else this.camAnim = { p0: this.camera.position.clone(), t0: this.controls.target.clone(), p1: to, t1: c, s: performance.now() };
    this.dirty = true;
  }
  // intro: a move starts from standing at rest and eases into its first position. Floor moves get down by way of a half-kneel
  // (and hands and knees, for those lying down) rather than tipping over. Each waypoint is its clip's first pose, placed on the
  // floor; the blend turns each bone from one to the next, so limbs keep their length
  snapOf(id) {
    const rig = this.rig, C = rig._snaps || (rig._snaps = {}); if (C[id]) return C[id]; const ex = EXERCISES[id]; if (!ex) return null;
    const p = fitPose(poseAt(ex, 0), rig.dims, ex.pin, ex.bendArms); rig.apply(p); const hp = rig.pelvis.getWorldPosition(new THREE.Vector3());
    rig.holder.position.set(p.P.x - hp.x, p.P.y - hp.y, p.P.z - hp.z); rig.holder.updateMatrixWorld(true); rig.holder.position.y -= rig.floorY() - (ex.mat ? .006 : 0);
    rig.holder.updateMatrixWorld(true); const sn = this.snap(); sn.box = new THREE.Box3().setFromObject(rig.holder, true); return C[id] = sn;
  }
  snap() { const B = this.rig._bones || (this.rig._bones = (() => { const L = []; this.rig.model.traverse(o => { if (o.isBone) L.push(o); }); return L; })());
    return { q: B.map(b => b.quaternion.clone()), p: B.map(b => b.position.clone()), at: this.rig.holder.position.clone() }; }
  startIntro(secs = 1.6) {
    const rig = this.rig; if (!rig || !rig.ok || !this.ex || this.exId === 'idle') { this.intro = null; return; }
    const k0 = poseAt(this.ex, 0), low = k0.P ? k0.P.y : 1, lying = !!(this.ex.contact || []).includes('torso') || low < .3;
    const back = lying && k0.H && k0.P && k0.H.x < k0.P.x; // lying with the head behind (on the back, on the side): sit down first, then lie back
    const mz = this.actor.scale.z; if (mz < 0) { this.actor.scale.z = 1; this.actor.updateMatrixWorld(true); }
    const way = ['idle', ...(low < .62 ? ['hipflex'] : []), ...(lying ? [back ? 'hips9090' : 'birddog'] : [])].map(id => this.snapOf(id)).filter(Boolean);
    if (mz < 0) { this.actor.scale.z = mz; this.actor.updateMatrixWorld(true); }
    this.intro = { t: 0, D: secs * way.length, way, box: this.box }; this.time = 0; this.dirty = true;
    if (this.box) { const b = this.box.clone(); for (const w of way) if (w.box) b.union(w.box); this.box = b; this.setView(this.view, true); this.box = this.intro.box; } // stand back to show them standing
  }
  blendIntro(dt) {
    const I = this.intro, B = this.rig._bones, tgt = this.snap(), pts = [...I.way, tgt], n = pts.length - 1;
    I.t += dt; const u = Math.max(0, Math.min(1, I.t / I.D)) * n, i = Math.min(n - 1, Math.floor(u)), f = ease(u - i), A = pts[i], Z = pts[i + 1];
    B.forEach((b, k) => { b.quaternion.slerpQuaternions(A.q[k], Z.q[k], f); b.position.lerpVectors(A.p[k], Z.p[k], f); });
    this.rig.holder.position.lerpVectors(A.at, Z.at, f); this.rig.holder.updateMatrixWorld(true);
    if (I.t >= I.D) { this.intro = null; this.setView(this.view); } // then ease in to the move's own framing
  }
  tick(now) {
    const dt = Math.min(.1, (now - this.last) / 1000); this.last = now;
    if (document.hidden || !this.canvas.isConnected) return;
    if (this.camAnim) {
      const a = this.camAnim, f = ease(Math.min(1, (now - a.s) / 600));
      this.camera.position.lerpVectors(a.p0, a.p1, f); this.controls.target.lerpVectors(a.t0, a.t1, f);
      if (f >= 1) this.camAnim = null; this.dirty = true;
    }
    this.controls.update(); this.keepInside();
    if (this.hour == null && now - this._lightAt > 60000) this.applyLight(); // follow the clock
    const rig = this.rig;
    if (rig && this.ex) {
      if (this.playing && rig.ok) { if (this.intro) this.time = 0; else this.time = (this.time + dt * this.speed) % this.dur; this.clock = (this.clock || 0) + dt; this.dirty = true; }
      if (this.dirty && rig.ok) {
        const mz = this.actor.scale.z; if (mz < 0) { this.actor.scale.z = 1; this.actor.updateMatrixWorld(true); } // pose it unmirrored: bone angles come from world rotations, which a flip spoils
        this.frame(this.time, this.clock || 0);
        if (this.intro) { this.blendIntro(dt); this.dirty = true; } // runs while the timer holds the start position too
        this.updateProps();
        // a clip that travels (a walking lunge) fades out at the end of its loop and back in, rather than jumping back
        const fd = this.run.fade; this.setFade(fd && this.playing ? Math.min(1, Math.min(this.time, this.dur - this.time) / fd) : 1);
        if (mz < 0) { this.actor.scale.z = mz; this.actor.updateMatrixWorld(true); }
      }
    }
    if (this.dirty) {
      if (this.room && this.room.tick) { this.room.group.updateMatrixWorld(true); this.room.tick(this.camera, this.controls.target); }
      if (this.composer && this.ao && this.look === 'clay') this.composer.render(); else this.renderer.render(this.scene, this.camera);
      this.dirty = false; this._frames++; }
    if (now - this._fpsT > 1000) { this.fps = Math.round(this._frames * 1000 / (now - this._fpsT)); this._frames = 0; this._fpsT = now; this.onfps && this.onfps(this.fps); }
  }
}

/* ------------------------------------------------------------------ *
 * Loading models
 * ------------------------------------------------------------------ */
const loader = new GLTFLoader();
function matMap() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 128);
  for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * .06})`; g.fillRect(Math.random() * 256, Math.random() * 128, 1.5, 1.5); }
  g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 3; g.strokeRect(5, 5, 246, 118);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export function loadGLB(src) {
  return new Promise((res, rej) => {
    const done = g => res({ model: g.scene, gltf: g });
    if (src instanceof ArrayBuffer) loader.parse(src, '', done, rej); else loader.load(src, done, undefined, rej);
  });
}
export { THREE };

/* ------------------------------------------------------------------ *
 * Looks: the app's appearance choices, applied to a loaded character.
 * Skin swaps the body texture for another MakeHuman skin (same layout,
 * files in skins/). Hair and top keep their texture's folds and shading,
 * turned to grey and coloured. Anything left unset goes back as built.
 * ------------------------------------------------------------------ */
export const LOOK_OPTIONS = {
  // skin: id, label, swatch, texture (skins/<man|woman>-<file>.jpg), colour it is multiplied by
  skin: [['light', 'Light', '#e6bfa3', 'light', [1, 1, 1]], ['medium', 'Medium', '#c99a72', 'medium', [.95, .8, .66]], ['brown', 'Brown', '#94623f', 'medium', [.64, .47, .36]], ['deep', 'Deep', '#5e3b2a', 'deep', [1, 1, 1]]],
  hair: [['#1d1815', 'Black'], ['#3b2a20', 'Dark brown'], ['#6b4a32', 'Brown'], ['#7c3b22', 'Auburn'], ['#b8955f', 'Blonde'], ['#8e8b87', 'Grey']],
  top: [['#24262b', 'Black'], ['#e8e6e1', 'White'], ['#22345a', 'Navy'], ['#3f74c4', 'Blue'], ['#a8322d', 'Red'], ['#2f6b4a', 'Green'], ['#d0743a', 'Orange'], ['#5b4a8a', 'Purple']],
};
const _skinTex = {}, _greyTex = new WeakMap();
function greyOf(tex, floor = 40) { // the texture's brightness alone, its typical coloured part (the median of all but the near-black) brought to 85%; alpha kept
  const key = _greyTex.get(tex) || {}; if (key[floor]) return key[floor];
  const img = tex.image, w = img.width, h = img.height, cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const cx = cv.getContext('2d'); cx.drawImage(img, 0, 0); const d = cx.getImageData(0, 0, w, h), a = d.data, hist = new Uint32Array(256); let n = 0;
  for (let i = 0; i < a.length; i += 4) if (a[i + 3] > 128) { hist[Math.round(.2126 * a[i] + .7152 * a[i + 1] + .0722 * a[i + 2])]++; n++; }
  let m = 0, med = 128; for (let k = floor; k < 256; k++) m += hist[k]; for (let k = floor, c = 0; k < 256; k++) { c += hist[k]; if (c >= m / 2) { med = k; break; } }
  if (!m) med = 64; const sc = 217 / med; // black stays black (leggings), the rest takes the colour
  for (let i = 0; i < a.length; i += 4) { const l = Math.min(255, (.2126 * a[i] + .7152 * a[i + 1] + .0722 * a[i + 2]) * sc); a[i] = a[i + 1] = a[i + 2] = l; }
  cx.putImageData(d, 0, 0);
  const t = new THREE.CanvasTexture(cv); t.flipY = tex.flipY; t.colorSpace = tex.colorSpace; t.wrapS = tex.wrapS; t.wrapT = tex.wrapT; t.channel = tex.channel;
  key[floor] = t; _greyTex.set(tex, key); return t;
}
export function applyLook(model, look = {}, ch = 'man', base = 'lab/3d/') {
  const jobs = [];
  model.traverse(o => { if (!o.isMesh || !o.material || !o.material.name) return; const m = o.material, nm = m.name;
    if (!m.userData.orig) m.userData.orig = { map: m.map, color: m.color.clone() };
    const O = m.userData.orig, set = (map, col) => { if (m.map !== map) { m.map = map; m.needsUpdate = true; } m.color.copy(col); };
    const tint = (c, floor) => c && O.map ? set(greyOf(O.map, floor), new THREE.Color(c)) : set(O.map, O.color);
    if (nm === 'Human.body') {
      const S = look.skin && LOOK_OPTIONS.skin.find(x => x[0] === look.skin); if (!S) return set(O.map, O.color);
      const url = base + 'skins/' + ch + '-' + S[3] + '.jpg';
      const p = _skinTex[url] || (_skinTex[url] = new THREE.TextureLoader().loadAsync(url).then(t => { t.flipY = O.map ? O.map.flipY : false; t.colorSpace = THREE.SRGBColorSpace; if (O.map) t.channel = O.map.channel; return t; }));
      jobs.push(p.then(t => { if (look === model.userData.look) set(t, new THREE.Color(...S[4])); }).catch(() => set(O.map, O.color)));
    } else if (/^Hair\./.test(nm)) tint(look.hair, 0); // hair: all of it takes the colour
    else if (ch === 'man' ? /shirt/i.test(nm) : /sportsuit/i.test(nm)) tint(look.top);
  });
  model.userData.look = look; return Promise.all(jobs);
}
