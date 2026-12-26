import * as THREE from "three";

/**
 * A photo studio built from glowing panels, blurred once into a reflection map.
 * This is what makes china, wax and foil look real, for the cost of one texture lookup.
 */
export function createStudio(renderer: THREE.WebGLRenderer) {
  const scene = new THREE.Scene();
  const box = new THREE.BoxGeometry(1, 1, 1);
  const ball = new THREE.SphereGeometry(10, 24, 16);
  const materials: THREE.Material[] = [];
  const glow = (colour: string, strength: number, side: THREE.Side = THREE.FrontSide) => {
    const material = new THREE.MeshBasicMaterial({ color: new THREE.Color(colour).multiplyScalar(strength), side });
    materials.push(material);
    return material;
  };
  const panel = (material: THREE.Material, position: [number, number, number], size: [number, number]) => {
    const mesh = new THREE.Mesh(box, material);
    mesh.position.set(...position);
    mesh.scale.set(size[0], size[1], 0.1);
    mesh.lookAt(0, 0, 0);
    scene.add(mesh);
  };

  scene.add(new THREE.Mesh(ball, glow("#f6e2dd", 0.74, THREE.BackSide)));
  panel(glow("#ffffff", 3.4), [0, 8, 1.5], [7, 6]);
  panel(glow("#fff8f3", 1.9), [0, 5, 8], [9, 3.5]);
  panel(glow("#fff9f2", 7), [-7, 3, 5], [2, 6]);
  panel(glow("#fff1f6", 5), [7.5, 2.5, 3.5], [1.4, 6]);
  panel(glow("#b99cff", 1.6), [4.5, -1, 7], [1.6, 4]);
  panel(glow("#ffb27d", 1.4), [-3.5, -2.5, 7], [4, 1.4]);
  panel(glow("#e9b9c0", 0.6), [0, -8, 0], [14, 14]);

  const generator = new THREE.PMREMGenerator(renderer);
  const target = generator.fromScene(scene, 0.025);
  generator.dispose();
  box.dispose();
  ball.dispose();
  materials.forEach((m) => m.dispose());
  return target;
}
