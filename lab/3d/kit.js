// Shared helpers for writing exercise poses (see lab.js for the joint names).
import * as THREE from './vendor/three-lab.min.js';
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
// the same pose on the other side of the body: swap left and right, flip across the body's midline (Z)
export function mirror(p) {
  const o = {};
  for (const k in p) {
    const m = k.endsWith('L') ? k.slice(0, -1) + 'R' : k.endsWith('R') ? k.slice(0, -1) + 'L' : k;
    o[m] = /^q[LR]$/.test(k) ? p[k].clone() : V(p[k].x, p[k].y, -p[k].z); // q: collarbone angles, the same on either side
  }
  return o;
}
// a copy of base with some joints replaced
export function pose(base, over) { const o = {}; for (const k in base) o[k] = base[k].clone(); for (const k in over) o[k] = over[k]; return o; }
// roll a whole pose about the X axis (head-to-toe when lying down), around height y; palm directions turn too
export function rollX(p, deg, y = .1) {
  const q = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), deg * Math.PI / 180), o = {};
  for (const k in p) o[k] = /^q[LR]$/.test(k) ? p[k].clone() : /^p[LR]$/.test(k) ? p[k].clone().applyQuaternion(q) : p[k].clone().sub(V(0, y, 0)).applyQuaternion(q).add(V(0, y, 0));
  return o;
}
// a point along a limb: from a to b by f (0..1), then nudged by d
export const along = (a, b, f, d = V(0, 0, 0)) => a.clone().lerp(b, f).add(d);
// a joint at distance len from `from`, at angle deg in the side (X–Y) plane, same Z as given
export const at = (from, len, deg, z = from.z) => V(from.x + len * Math.cos(deg * Math.PI / 180), from.y + len * Math.sin(deg * Math.PI / 180), z);
