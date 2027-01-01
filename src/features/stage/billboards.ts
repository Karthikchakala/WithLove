import * as THREE from "three";

/** Flat cards that always face the viewer; size and position come from each instance's matrix. */
const vertexShader = /* glsl */ `
  varying vec2 vUv;
  varying float vLife;
  void main() {
    vUv = uv;
    vLife = instanceMatrix[2][2];
    vec4 centre = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    centre.xy += position.xy * vec2(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz));
    gl_Position = projectionMatrix * centre;
  }
`;

const flat = { transparent: true, depthWrite: false, toneMapped: false } as const;

export const createFlameMaterial = () =>
  new THREE.ShaderMaterial({
    ...flat,
    vertexShader,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float t = clamp((p.y + 0.5) / 1.2, 0.0, 1.0);
        float width = 0.62 * pow(t, 0.55) * pow(1.0 - t, 0.85) + 0.0001;
        float edge = abs(p.x) / width;
        float body = smoothstep(1.0, 0.55, edge) * smoothstep(0.0, 0.12, t);
        vec3 colour = mix(vec3(1.0, 0.99, 0.86), vec3(1.0, 0.74, 0.25), smoothstep(0.25, 1.0, edge + t * 0.35));
        float halo = 0.42 * exp(-3.6 * dot(p * vec2(1.5, 1.15), p * vec2(1.5, 1.15)));
        halo *= smoothstep(1.0, 0.7, max(abs(p.x), abs(p.y)));
        gl_FragColor = vec4(mix(vec3(1.0, 0.86, 0.5), colour, body), max(body, halo));
      }
    `,
  });

export const createSmokeMaterial = () =>
  new THREE.ShaderMaterial({
    ...flat,
    vertexShader,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      varying float vLife;
      void main() {
        float d = length(vUv * 2.0 - 1.0);
        gl_FragColor = vec4(0.55, 0.49, 0.55, 0.17 * vLife * smoothstep(1.0, 0.0, d));
      }
    `,
  });

/** A soft round light. The third scale of each instance sets how strong it is. */
export const createGlowMaterial = (colour: string) =>
  new THREE.ShaderMaterial({
    ...flat,
    vertexShader,
    uniforms: { colour: { value: new THREE.Color().setStyle(colour, THREE.LinearSRGBColorSpace) } },
    fragmentShader: /* glsl */ `
      uniform vec3 colour;
      varying vec2 vUv;
      varying float vLife;
      void main() {
        float d = length(vUv * 2.0 - 1.0);
        float glow = pow(max(0.0, 1.0 - d), 2.2);
        gl_FragColor = vec4(colour, glow * vLife);
      }
    `,
  });

/** A ring spreading on water. The third scale of each instance fades it. */
export const createRippleMaterial = () =>
  new THREE.ShaderMaterial({
    ...flat,
    vertexShader,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      varying float vLife;
      void main() {
        float d = length(vUv * 2.0 - 1.0);
        float ring = smoothstep(0.7, 0.88, d) * smoothstep(1.0, 0.9, d) + 0.45 * smoothstep(0.35, 0.5, d) * smoothstep(0.64, 0.52, d);
        gl_FragColor = vec4(0.82, 0.88, 1.0, ring * vLife * 0.75);
      }
    `,
  });
