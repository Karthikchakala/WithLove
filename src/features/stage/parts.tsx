"use client";

import { useThree } from "@react-three/fiber";
import { useLayoutEffect, useRef } from "react";
import * as THREE from "three";
import { createStudio } from "./studio";

const dummy = new THREE.Object3D();

/** Repeatable randomness: a scene looks the same on every visit. */
export function seeded(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
}

export type Item = {
  at: readonly [number, number, number];
  scale: number | readonly [number, number, number];
  colour?: string;
  /** Points the shape's top this way. */
  up?: THREE.Vector3;
  spin?: number;
};

/** Reflections and soft light for everything in the scene. */
export function Studio() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  useLayoutEffect(() => {
    const studio = createStudio(gl);
    // Keeps pastels true instead of washing them out.
    gl.toneMapping = THREE.NeutralToneMapping;
    scene.environment = studio.texture;
    return () => {
      scene.environment = null;
      studio.dispose();
    };
  }, [gl, scene]);
  return null;
}

/** Draws any number of copies of one shape in a single call. */
export function Many({ geometry, items, roughness, metalness = 0, painted = true, twoSided = false }: { geometry: THREE.BufferGeometry; items: readonly Item[]; roughness: number; metalness?: number; painted?: boolean; twoSided?: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current!;
    const colour = new THREE.Color();
    const yAxis = new THREE.Vector3(0, 1, 0);
    const turn = new THREE.Quaternion();
    items.forEach((item, i) => {
      dummy.position.set(...item.at);
      dummy.quaternion.setFromUnitVectors(yAxis, item.up ?? yAxis).multiply(turn.setFromAxisAngle(yAxis, item.spin ?? 0));
      if (typeof item.scale === "number") dummy.scale.setScalar(item.scale);
      else dummy.scale.set(...item.scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, colour.set(item.colour ?? "#fff8f4"));
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor!.needsUpdate = true;
  }, [items]);

  return (
    <instancedMesh key={items.length} ref={ref} args={[geometry, undefined, items.length]} frustumCulled={false} castShadow receiveShadow>
      <meshStandardMaterial roughness={roughness} metalness={metalness} vertexColors={painted} side={twoSided ? THREE.DoubleSide : THREE.FrontSide} />
    </instancedMesh>
  );
}
