import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Single shared mesh per compact car. Vertex colours keep tyres, glass and lights in one draw.
export function makeCarGeometry(paint) {
  const parts = [];
  function part(geometry, color, x, y, z) {
    geometry.translate(x, y, z);
    const g = geometry.toNonIndexed();
    const rgb = new THREE.Color(color);
    const colors = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) rgb.toArray(colors, i);
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    parts.push(g);
    geometry.dispose();
  }
  function box(x, y, z, w, h, d, color) {
    part(new THREE.BoxGeometry(w, h, d), color, x, y, z);
  }
  box(0, .56, 0, 1.74, .55, 3.85, paint);
  box(0, .32, 0, 1.76, .12, 3.89, 0x303944);
  // Taper the top of the cabin for the windscreen and rear hatch.
  const cabin = new THREE.BoxGeometry(1.55, .66, 2.45);
  const pos = cabin.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    if (pos.getY(i) > 0) pos.setXYZ(i, pos.getX(i) * .87, pos.getY(i), pos.getZ(i) * .66 + .09);
  }
  cabin.computeVertexNormals();
  part(cabin, 0x304c64, 0, 1.12, .14);
  box(0, 1.45, .23, 1.37, .075, 1.64, paint);
  for (const side of [-1, 1]) {
    box(side * .745, 1.10, .22, .09, .66, .11, paint);
    box(side * .92, .99, -.65, .21, .14, .24, paint);
    box(side * .59, .66, -1.934, .45, .15, .035, 0xfff0cc);
    box(side * .64, .69, 1.934, .35, .15, .035, 0xe43430);
    for (const z of [-1.17, 1.18]) {
      const tyre = new THREE.CylinderGeometry(.31, .31, .20, 12);
      part(tyre.rotateZ(Math.PI / 2), 0x22262c, side * .81, .31, z);
      const hub = new THREE.CylinderGeometry(.17, .17, .025, 10);
      part(hub.rotateZ(Math.PI / 2), 0xc3c8cc, side * .918, .31, z);
    }
  }
  box(0, .55, -1.938, .55, .12, .035, 0x28313b);
  const merged = mergeGeometries(parts);
  parts.forEach(g => g.dispose());
  return merged;
}
