import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/** Every shape on the cake is calculated here, so there are no model files to download. */

type Point = [x: number, y: number, z: number, shade?: number];

/**
 * A smooth surface wrapped around `u`, running from top (v = 0) to bottom (v = 1).
 * `shade` darkens a vertex: painted-on contact shadow that costs nothing to draw.
 */
export function wrap(cols: number, rows: number, at: (u: number, v: number) => Point) {
  const positions: number[] = [];
  const colours: number[] = [];
  const index: number[] = [];
  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c < cols; c++) {
      const [x, y, z, shade = 1] = at(c / cols, r / rows);
      positions.push(x, y, z);
      colours.push(shade, shade, shade);
      if (r === rows) continue;
      const a = r * cols + c;
      const b = r * cols + ((c + 1) % cols);
      index.push(a, b, a + cols, b, b + cols, a + cols);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/** Spins an outline (listed top to bottom) around the vertical axis. */
function spin(cols: number, outline: readonly (readonly [r: number, y: number, shade?: number])[], wobble = 0) {
  return wrap(cols, outline.length - 1, (u, v) => {
    const [r, y, shade] = outline[Math.round(v * (outline.length - 1))]!;
    const a = u * Math.PI * 2;
    const radius = r + (r > 0.3 ? wobble * (Math.sin(a * 7 + y * 9) + Math.sin(a * 13 - y * 17)) : 0);
    return [Math.cos(a) * radius, y, Math.sin(a) * radius, shade];
  });
}

const TAU = Math.PI * 2;
const smoothstep = THREE.MathUtils.smoothstep;

export function tierGeometry(radius: number, height: number, cols: number) {
  const outline: [number, number, number?][] = [[0, height], [radius * 0.6, height], [radius - 0.09, height]];
  for (let i = 0; i <= 5; i++) {
    const a = (i / 5) * (Math.PI / 2);
    outline.push([radius - 0.06 + Math.sin(a) * 0.06, height - 0.06 + Math.cos(a) * 0.06]);
  }
  for (let i = 1; i <= 8; i++) {
    const t = i / 8;
    outline.push([radius, (height - 0.06) * (1 - t), 1 - 0.22 * smoothstep(t, 0.6, 1)]);
  }
  return spin(cols, outline, 0.0025);
}

/** Icing that covers the top and runs down the sides in rounded drips. */
export function dripGeometry(radius: number, cols: number) {
  const DRIPS = 23;
  const lengths = [0.3, 0.22, 0.34, 0.26, 0.31, 0.2, 0.33, 0.24, 0.29, 0.36, 0.23];
  const lengthAt = (u: number) => {
    const slot = u * DRIPS;
    const i = Math.floor(slot);
    const fromCentre = Math.abs(slot - i - 0.5) * 2;
    return 0.1 + lengths[i % lengths.length]! * (1 - smoothstep(fromCentre, 0.34, 0.76));
  };
  const TOP = 5;
  const SIDE = 14;
  return wrap(cols, TOP + SIDE, (u, v) => {
    const row = Math.round(v * (TOP + SIDE));
    const a = u * TAU;
    let r: number;
    let y: number;
    if (row <= TOP) {
      r = (radius - 0.05) * [0, 0.5, 0.85, 0.94, 0.98, 1][row]!;
      y = 0.035;
    } else {
      const t = (row - TOP) / SIDE;
      const round = Math.min(1, t / 0.18);
      // Full thickness along the drip, curling back to the cake at its edge.
      const thickness = 0.045 * Math.sqrt(Math.max(0, 1 - t ** 5));
      r = radius - 0.05 + 0.05 * Math.sin(round * (Math.PI / 2)) + thickness * round;
      y = 0.035 - t * lengthAt(u);
    }
    return [Math.cos(a) * r, y, Math.sin(a) * r];
  });
}

/** Whole china stand; its foot rests at y = 0 and the plate surface is at `STAND_TOP`. */
export const STAND_TOP = 0.92;
export function standGeometry(cols: number) {
  return spin(cols, [
    [0, 0.8], [1.2, 0.8, 0.94], [1.46, 0.805], [1.54, 0.83], [1.585, 0.835], [1.6, 0.815], [1.585, 0.785],
    [1.5, 0.755, 0.93], [1.2, 0.735, 0.88], [0.5, 0.71, 0.8], [0.34, 0.68, 0.8], [0.265, 0.6, 0.86],
    [0.25, 0.5, 0.93], [0.275, 0.4], [0.34, 0.3], [0.45, 0.21], [0.56, 0.15], [0.63, 0.1], [0.655, 0.06],
    [0.65, 0.025, 0.9], [0.62, 0, 0.8],
  ]).scale(1, STAND_TOP / 0.8, 1);
}

/** Piped meringue kiss with twisted ridges. */
export function meringueGeometry(cols: number) {
  const outline = [[0, 1.18], [0.05, 1.1], [0.13, 0.96], [0.28, 0.78], [0.5, 0.58], [0.72, 0.4], [0.88, 0.24], [0.94, 0.12], [0.84, 0]] as const;
  return wrap(cols, outline.length - 1, (u, v) => {
    const [r, y] = outline[Math.round(v * (outline.length - 1))]!;
    const a = u * TAU;
    const ridge = Math.cos(9 * (a + y * 0.7));
    const radius = r * (1 + 0.1 * ridge);
    return [Math.cos(a) * radius, y, Math.sin(a) * radius, 0.88 + 0.12 * ridge];
  });
}

/** Two shells with ruffled feet and a paler filling. Radius 1, lying flat, centred on the origin. */
export function macaronGeometry(cols: number) {
  const half: [r: number, y: number, ruffle: number, shade: number][] = [
    [0, 0.52, 0, 1], [0.35, 0.51, 0, 1], [0.65, 0.46, 0, 1], [0.86, 0.37, 0, 1], [0.96, 0.27, 0, 1],
    [0.97, 0.21, 0, 0.97], [1.01, 0.17, 1, 0.9], [0.98, 0.11, 1, 0.84], [0.88, 0.08, 0, 0.78],
  ];
  const outline = [...half, ...half.map(([r, y, f, s]) => [r, -y, f, s] as (typeof half)[number]).reverse()];
  return wrap(cols, outline.length - 1, (u, v) => {
    const [r, y, ruffle, shade] = outline[Math.round(v * (outline.length - 1))]!;
    const a = u * TAU;
    const radius = r + ruffle * 0.03 * (Math.sin(a * 11) + Math.sin(a * 17 + y * 20));
    return [Math.cos(a) * radius, y, Math.sin(a) * radius, shade];
  });
}

export function heartGeometry(cols: number) {
  return wrap(cols, 14, (u, v) => {
    const a = u * TAU;
    const swell = Math.sin(v * Math.PI);
    const x = Math.sin(a) ** 3;
    const y = (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 16;
    return [x * swell, y * swell, Math.cos(v * Math.PI) * 0.52];
  });
}

/** Twisted wax candle, radius 1 and height 1, standing on y = 0. */
export function candleGeometry(cols: number) {
  return wrap(cols, 30, (u, v) => {
    const a = u * TAU;
    if (v === 0) return [0, 1, 0];
    const y = 1 - (v - 1 / 30) / (29 / 30);
    const ridge = Math.cos(3 * a - y * 34);
    const radius = 1 + 0.13 * ridge;
    return [Math.cos(a) * radius, y, Math.sin(a) * radius, 0.88 + 0.12 * ridge];
  });
}

/* ---------- Foil number balloons ---------- */

const path = (draw: (p: THREE.Path) => void) => {
  const p = new THREE.Path();
  draw(p);
  return p;
};
const loop = (x: number, y: number, rx: number, ry: number) => ({
  closed: true,
  path: path((p) => p.absellipse(x, y, rx, ry, 0, TAU, false, 0)),
});
const line = (draw: (p: THREE.Path) => void) => ({ closed: false, path: path(draw) });

/** The centre line of each digit, 1 unit tall. */
const DIGITS: Record<string, { closed: boolean; path: THREE.Path }[]> = {
  "0": [loop(0.33, 0.5, 0.31, 0.5)],
  "1": [line((p) => p.moveTo(0.12, 0.76).lineTo(0.38, 1).lineTo(0.38, 0))],
  "2": [line((p) => p.moveTo(0.02, 0.7).bezierCurveTo(0.02, 1.1, 0.64, 1.1, 0.62, 0.7).bezierCurveTo(0.6, 0.46, 0.2, 0.28, 0.04, 0).lineTo(0.68, 0))],
  "3": [line((p) => p.moveTo(0.02, 0.84).bezierCurveTo(0.14, 1.08, 0.6, 1.06, 0.58, 0.77).bezierCurveTo(0.57, 0.6, 0.42, 0.54, 0.24, 0.54).bezierCurveTo(0.46, 0.54, 0.64, 0.46, 0.64, 0.27).bezierCurveTo(0.64, -0.08, 0.12, -0.08, 0, 0.17))],
  "4": [line((p) => p.moveTo(0.5, 0).lineTo(0.5, 1).lineTo(0, 0.32).lineTo(0.72, 0.32))],
  "5": [line((p) => p.moveTo(0.6, 1).lineTo(0.12, 1).lineTo(0.07, 0.56).bezierCurveTo(0.3, 0.72, 0.66, 0.62, 0.65, 0.31).bezierCurveTo(0.64, -0.08, 0.12, -0.1, 0, 0.15))],
  "6": [line((p) => p.moveTo(0.52, 1).bezierCurveTo(0.2, 0.86, 0.03, 0.56, 0.03, 0.3)), loop(0.33, 0.29, 0.3, 0.29)],
  "7": [line((p) => p.moveTo(0, 1).lineTo(0.64, 1).lineTo(0.22, 0))],
  "8": [loop(0.33, 0.76, 0.25, 0.24), loop(0.33, 0.26, 0.31, 0.26)],
  "9": [line((p) => p.moveTo(0.14, 0).bezierCurveTo(0.46, 0.14, 0.63, 0.44, 0.63, 0.7)), loop(0.33, 0.71, 0.3, 0.29)],
};

const FOIL = 0.155;
const samples = (points: THREE.Vector2[], closed: boolean, i: number) =>
  closed ? points[(i + points.length) % points.length]! : points[THREE.MathUtils.clamp(i, 0, points.length - 1)]!;

function strokeGeometry(stroke: { closed: boolean; path: THREE.Path }, detail: number) {
  const { closed } = stroke;
  let points = stroke.path.getSpacedPoints(detail);
  if (closed) points = points.slice(0, -1);
  // Softens sharp corners the way inflated foil does.
  for (let pass = 0; pass < 3; pass++) {
    points = points.map((p, i) =>
      closed || (i > 0 && i < points.length - 1)
        ? p.clone().multiplyScalar(2).add(samples(points, closed, i - 1)).add(samples(points, closed, i + 1)).divideScalar(4)
        : p,
    );
  }

  // Rows along the stroke. Open ends get extra rows that close into a rounded cap.
  const CAP = closed ? 0 : 5;
  const rows: { at: THREE.Vector2; tangent: THREE.Vector2; size: number }[] = [];
  const tangentAt = (i: number) =>
    samples(points, closed, i + 1).clone().sub(samples(points, closed, i - 1)).normalize();
  const cap = (i: number, direction: number) => {
    const tangent = tangentAt(i);
    for (let c = 1; c <= CAP; c++) {
      const a = (c / CAP) * (Math.PI / 2);
      const row = {
        at: points[i]!.clone().addScaledVector(tangent, direction * Math.sin(a)* FOIL * 0.8),
        tangent,
        size: Math.max(0.001, Math.cos(a) ** 0.7),
      };
      if (direction < 0) rows.unshift(row);
      else rows.push(row);
    }
  };
  if (CAP) cap(0, -1);
  const body = points.map((at, i) => ({ at, tangent: tangentAt(i), size: 1 }));
  rows.push(...body);
  if (closed) rows.push(body[0]!);
  if (CAP) cap(points.length - 1, 1);

  const surface = (cols: number, width: number, depth: number, crimp: number) =>
    wrap(cols, rows.length - 1, (u, v) => {
      const i = Math.round(v * (rows.length - 1));
      const { at, tangent, size } = rows[i]!;
      const a = u * TAU;
      const side = Math.cos(a);
      // Foil puckers next to the seam and is smooth across the front.
      const pucker = 1 + crimp * Math.cos(i * 2.1) * Math.abs(side) ** 5;
      const out = side * FOIL * width * size * pucker;
      return [at.x - tangent.y * out, at.y + tangent.x * out, Math.sin(a) * FOIL * depth * size];
    });
  return [surface(20, 1, 0.82, 0.05), surface(6, 1.17, 0.05, 0.03)];
}

/** An inflated foil digit about 1.3 units tall, centred on the origin. */
export function digitGeometry(digit: string, detail: number) {
  const parts = DIGITS[digit]!.flatMap((stroke) => strokeGeometry(stroke, detail));
  const merged = mergeGeometries(parts)!;
  parts.forEach((part) => part.dispose());
  merged.center();
  return merged;
}
