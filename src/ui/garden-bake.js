// Merges still scenery into a few big meshes, one per material, so phones draw the garden in far fewer calls.
// Anything that moves, sways in a shader, fades, or is switched on and off is marked userData.dynamic and left alone.
import * as THREE from '../vendor/three/three.module.min.js';
import { mergeGeometries } from '../vendor/three/addons/utils/BufferGeometryUtils.js';

const own = (m, k) => Object.prototype.hasOwnProperty.call(m, k);
function mergeable(o) {
  if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || !o.visible) return false;
  const m = o.material;
  if (!m || Array.isArray(m) || m.isShaderMaterial || m.transparent || own(m, 'onBeforeCompile')) return false;
  const g = o.geometry;
  if (!g || Object.keys(g.morphAttributes).length) return false; // groups don't matter with one material
  return true;
}

// Builders each make their own materials, often with the same colour; treat look-alikes as one.
function lookKey(m) {
  if (!m.isMeshLambertMaterial && !m.isMeshStandardMaterial && !m.isMeshBasicMaterial) return null;
  const c = (x) => (x ? x.getHexString() : '-');
  return [m.type, c(m.color), c(m.emissive), m.emissiveIntensity, m.side, m.map?.uuid, m.emissiveMap?.uuid, m.flatShading, m.vertexColors, m.fog,
    m.roughness, m.metalness].join('/');
}

/** Merge the still meshes under `root` (in root's own space). `keep` lists materials other code changes later,
 *  which are never swapped for a look-alike. Returns how many draw calls were saved. */
export function bake(root, keep = new Set()) {
  const same = new Map();
  const canon = (m) => {
    if (keep.has(m)) return m;
    const k = lookKey(m); if (!k) return m;
    if (!same.has(k)) same.set(k, m);
    return same.get(k);
  };
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const buckets = new Map();
  const walk = (o) => {
    if (o !== root && (o.userData.dynamic || !o.visible)) return;
    if (o !== root && mergeable(o)) {
      o.material = canon(o.material);
      const g = o.geometry;
      const key = [o.material.uuid, g.index ? 'i' : 'n', Object.keys(g.attributes).sort().join(','), o.castShadow, o.receiveShadow, o.renderOrder].join('|');
      if (!buckets.has(key)) buckets.set(key, []);
      buckets.get(key).push(o);
    }
    for (const c of o.children) walk(c);
  };
  walk(root);
  let folded = 0;
  const m = new THREE.Matrix4();
  for (const list of buckets.values()) {
    if (list.length < 2) continue;
    const geos = list.map((o) => {
      const g = o.geometry.clone(); g.clearGroups();
      for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k);
      m.multiplyMatrices(inv, o.matrixWorld); g.applyMatrix4(m);
      return g;
    });
    // all geometries need the same attribute list; drop any that differ (rare)
    const merged = mergeGeometries(geos, false);
    geos.forEach((g) => g.dispose());
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, list[0].material);
    mesh.castShadow = list[0].castShadow; mesh.receiveShadow = list[0].receiveShadow; mesh.renderOrder = list[0].renderOrder;
    mesh.name = 'baked';
    for (const o of list) {
      const p = o.parent;
      for (const c of [...o.children]) p.attach(c); // keep anything hung under it
      p.remove(o);
    }
    folded += list.length - 1;
    root.add(mesh);
  }
  // drop groups that are now empty
  const empties = [];
  root.traverse((o) => { if (o !== root && o.isGroup && !o.children.length && !o.userData.dynamic) empties.push(o); });
  for (const o of empties) o.parent?.remove(o);
  return folded;
}
