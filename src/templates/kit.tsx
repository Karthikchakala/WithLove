"use client";

import { useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import type { GiftPhoto } from "@/features/gift/Gallery";

/** Shared by every template scene. */

const HEART = "M12 20C5 15.5 3 12 3 8.8A4.6 4.6 0 0 1 12 7a4.6 4.600 0 0 1 9 1.800C21 12 19 15.500 12 20z";
const PASTELS = [["#ffb3c7", "#ff7fa3"], ["#cdb7f6", "#9f7fe6"], ["#ffdc9a", "#ffb765"], ["#b0e8cd", "#6fcfa4"]] as const;

/** A white-bordered print with rounded corners. Small on purpose: full-size photos would fill a phone's graphics memory. */
function print(ratio: number, longSide: number, paint: (c: CanvasRenderingContext2D, w: number, h: number) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(ratio >= 1 ? longSide : longSide * ratio);
  canvas.height = Math.round(ratio >= 1 ? longSide / ratio : longSide);
  const context = canvas.getContext("2d")!;
  const border = longSide * 0.035;
  context.beginPath();
  context.roundRect(0, 0, canvas.width, canvas.height, longSide * 0.05);
  context.fillStyle = "#fffdfa";
  context.fill();
  context.beginPath();
  context.roundRect(border, border, canvas.width - border * 2, canvas.height - border * 2, longSide * 0.025);
  context.clip();
  paint(context, canvas.width, canvas.height);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

function heartPrint(index: number) {
  return print(0.8, 256, (c, w, h) => {
    const [light, deep] = PASTELS[index % PASTELS.length]!;
    const fade = c.createLinearGradient(0, 0, 0, h);
    fade.addColorStop(0, light);
    fade.addColorStop(1, deep);
    c.fillStyle = fade;
    c.fillRect(0, 0, w, h);
    c.translate(w / 2, h / 2);
    c.scale(w / 44, w / 44);
    c.translate(-12, -13);
    c.fillStyle = "#fffdfa";
    c.fill(new Path2D(HEART));
  });
}

export type Print = { map: THREE.Texture; ratio: number };

/** One print per photo, up to `most`. Hearts stand in while a photo loads, if it fails, or when there are none. */
export function usePrints(given: readonly GiftPhoto[], atLeast: number, longSide: number, most = Infinity): Print[] {
  // Compared by address: a new list of the same photos must not load them all again.
  const wanted = given.slice(0, most);
  const [photos, setPhotos] = useState(wanted);
  if (wanted.map((p) => p.src).join(" ") !== photos.map((p) => p.src).join(" ")) setPhotos(wanted);
  const count = Math.max(atLeast, photos.length);
  const hearts = useMemo(() => Array.from({ length: count }, (_, i) => ({ map: heartPrint(i), ratio: 0.8 })), [count]);
  const [loaded, setLoaded] = useState<Record<string, Print>>({});

  useEffect(() => () => hearts.forEach((h) => h.map.dispose()), [hearts]);
  useEffect(() => {
    let stopped = false;
    const made: THREE.Texture[] = [];
    const load = async () => {
      // One at a time, so decoding never causes one long freeze.
      for (const photo of photos) {
        const image = new Image();
        image.crossOrigin = "anonymous";
        image.src = photo.src;
        try {
          await image.decode();
        } catch {
          continue;
        }
        if (stopped) return;
        const ratio = Math.min(1.8, Math.max(0.6, photo.width / photo.height));
        const map = print(ratio, longSide, (c, w, h) => {
          const scale = Math.max(w / image.naturalWidth, h / image.naturalHeight);
          const [iw, ih] = [image.naturalWidth * scale, image.naturalHeight * scale];
          c.drawImage(image, (w - iw) / 2, (h - ih) / 2, iw, ih);
        });
        made.push(map);
        setLoaded((all) => ({ ...all, [photo.src]: { map, ratio } }));
      }
    };
    void load();
    return () => {
      stopped = true;
      made.forEach((map) => map.dispose());
    };
  }, [photos, longSide]);

  return hearts.map((heart, i) => (photos.length ? loaded[photos[i % photos.length]!.src] : undefined) ?? heart);
}

/** Two faces back to back, so a print reads the right way round from both sides. */
function printGeometry(gap: number) {
  const front = new THREE.PlaneGeometry(1, 1).translate(0, 0, gap);
  const back = new THREE.PlaneGeometry(1, 1).rotateY(Math.PI).translate(0, 0, -gap);
  const geometry = new THREE.BufferGeometry();
  for (const name of ["position", "normal", "uv"]) {
    const [a, b] = [front.getAttribute(name), back.getAttribute(name)];
    geometry.setAttribute(name, new THREE.Float32BufferAttribute([...a.array, ...b.array], a.itemSize));
  }
  geometry.setIndex([...front.index!.array, ...[...back.index!.array].map((i) => i + 4)]);
  front.dispose();
  back.dispose();
  return geometry;
}

/** The biggest size with this shape that fits. */
export function fit(ratio: number, maxWidth: number, maxHeight: number): [number, number] {
  const width = Math.min(maxWidth, maxHeight * ratio);
  return [width, width / ratio];
}

export function PrintMesh({ print: { map, ratio }, max, gap = 0.05, hang = false, tint = "#ffffff" }: {
  print: Print;
  max: [number, number];
  gap?: number;
  /** Hangs from its top edge instead of sitting around its centre. */
  hang?: boolean;
  tint?: string;
}) {
  const geometry = useMemo(() => printGeometry(gap), [gap]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const [width, height] = fit(ratio, ...max);
  return (
    <mesh geometry={geometry} scale={[width, height, 1]} position-y={hang ? -height / 2 : 0}>
      <meshBasicMaterial map={map} color={tint} alphaTest={0.5} toneMapped={false} />
    </mesh>
  );
}

/** Sideways swipes and drags, with a little glide afterwards. Up and down still scrolls the page. */
export function useDrag() {
  const canvas = useThree((s) => s.gl.domElement);
  const drag = useRef({ offset: 0, speed: 0 });
  useEffect(() => {
    let last: { x: number; time: number } | null = null;
    const down = (e: PointerEvent) => {
      last = { x: e.clientX, time: e.timeStamp };
      drag.current.speed = 0;
    };
    const move = (e: PointerEvent) => {
      if (!last) return;
      const turn = ((e.clientX - last.x) / canvas.clientWidth) * Math.PI;
      drag.current.offset += turn;
      drag.current.speed = THREE.MathUtils.clamp((turn / Math.max(8, e.timeStamp - last.time)) * 1000, -6, 6);
      last = { x: e.clientX, time: e.timeStamp };
    };
    const up = () => (last = null);
    canvas.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    return () => {
      canvas.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
  }, [canvas]);
  /** Call every frame. */
  return (delta: number) => {
    const d = drag.current;
    d.offset += d.speed * delta;
    d.speed = THREE.MathUtils.damp(d.speed, 0, 2.2, delta);
    return d.offset;
  };
}

/** Points the camera so an area this big always fits, on a tall phone or a wide laptop. */
export function useFraming({ fov, halfWidth, halfHeight, centre: middle, raise = 0, tilt = 0 }: {
  fov: number;
  halfWidth: number;
  halfHeight: number;
  centre: number;
  /** Moves the scene up on tall screens, clear of the controls. */
  raise?: number;
  tilt?: number;
}) {
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  useLayoutEffect(() => {
    if (!(camera instanceof THREE.PerspectiveCamera) || size.height === 0) return;
    const centre = size.width < size.height ? middle - raise : middle;
    camera.fov = fov;
    camera.far = 80;
    const half = Math.tan(THREE.MathUtils.degToRad(fov / 2));
    const distance = Math.max(halfHeight / half, halfWidth / (half * (size.width / size.height)));
    const angle = THREE.MathUtils.degToRad(tilt);
    camera.position.set(0, centre + Math.sin(angle) * distance, Math.cos(angle) * distance);
    camera.lookAt(0, centre, 0);
    camera.updateProjectionMatrix();
  }, [camera, size, fov, halfWidth, halfHeight, middle, raise, tilt]);
}

/** A round shape sewn from separate panels, like a tent roof or a balloon. `only` keeps every other panel. */
export function panelled(profile: readonly (readonly [radius: number, y: number])[], panels: number, options: { puff?: number; only?: 0 | 1; colours?: readonly [string, string] } = {}) {
  const { puff = 0, only, colours } = options;
  const COLS = 4;
  const position: number[] = [];
  const colour: number[] = [];
  const index: number[] = [];
  const paint = new THREE.Color();
  for (let panel = 0; panel < panels; panel++) {
    if (only !== undefined && panel % 2 !== only) continue;
    const start = position.length / 3;
    if (colours) paint.set(colours[panel % 2]!);
    for (const [radius, y] of profile) {
      for (let c = 0; c <= COLS; c++) {
        const angle = ((panel + c / COLS) / panels) * Math.PI * 2;
        const r = radius * (1 + puff * Math.sin((c / COLS) * Math.PI));
        position.push(Math.cos(angle) * r, y, Math.sin(angle) * r);
        if (colours) colour.push(paint.r, paint.g, paint.b);
      }
    }
    for (let row = 0; row < profile.length - 1; row++) {
      for (let c = 0; c < COLS; c++) {
        const a = start + row * (COLS + 1) + c;
        const b = a + COLS + 1;
        index.push(a, a + 1, b, b, a + 1, b + 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  if (colours) geometry.setAttribute("color", new THREE.Float32BufferAttribute(colour, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

const ONE = new THREE.Matrix4();

/** A single soft light. The glow material is written for many copies, so this draws one. */
export function Glow({ material, size: [width, height], strength, z = 0 }: { material: THREE.Material; size: [number, number]; strength: number; z?: number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    ref.current!.setMatrixAt(0, ONE.makeScale(width, height, strength));
    ref.current!.instanceMatrix.needsUpdate = true;
  }, [width, height, strength]);
  return (
    <instancedMesh ref={ref} args={[undefined, material, 1]} position-z={z} frustumCulled={false} renderOrder={1}>
      <planeGeometry />
    </instancedMesh>
  );
}

/** Frees shapes and materials made with useMemo. */
export function useDispose(things: Record<string, { dispose: () => void }>) {
  useEffect(() => () => Object.values(things).forEach((t) => t.dispose()), [things]);
}

/** One of the site's own fonts, for drawing words onto a texture. */
export const siteFont = (name: "display" | "script" | "body") =>
  `${getComputedStyle(document.documentElement).getPropertyValue(`--font-${name}`).trim() || "Georgia"}, "Segoe UI", sans-serif`;

/** A see-through picture drawn in code. `draw` must be stable, so wrap it in useCallback. */
export function useDrawing(width: number, height: number, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void) {
  const map = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    draw(canvas.getContext("2d")!, width, height);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    return texture;
  }, [width, height, draw]);
  useEffect(() => () => map.dispose(), [map]);
  return map;
}

/** Sets the font to the biggest size at which the words fit. */
export function fitText(c: CanvasRenderingContext2D, words: string, font: string, maxWidth: number, maxSize: number) {
  c.font = `${maxSize}px ${font}`;
  const size = Math.min(maxSize, (maxSize * maxWidth) / Math.max(1, c.measureText(words).width));
  c.font = `${size}px ${font}`;
  return size;
}
