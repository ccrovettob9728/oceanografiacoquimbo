import * as THREE from 'three';

const GLB_VERTEX_COMMON = /* glsl */ `
uniform float uTime;
uniform float uSwimAmp;
uniform float uBodyHalfLen;
uniform vec3 uMorphScale;
uniform float uTailWhip;
uniform float uSnoutSharp;
uniform float uPectoralReach;
varying vec3 vSharkWorldPos;
varying vec3 vSharkWorldNormal;
`;

const GLB_VERTEX_TRANSFORM = /* glsl */ `
#include <begin_vertex>
transformed *= uMorphScale;

if (uTailWhip > 0.001) {
  float tailU = smoothstep(-1.45, -2.35, transformed.z) * smoothstep(0.04, 0.52, transformed.y);
  transformed.z -= tailU * uTailWhip * 1.25;
  transformed.y += tailU * uTailWhip * 0.58;
}

if (uSnoutSharp > 0.001) {
  float snoutU = smoothstep(1.35, 2.35, transformed.z);
  transformed.x *= 1.0 - snoutU * uSnoutSharp * 0.24;
  transformed.y *= 1.0 - snoutU * uSnoutSharp * 0.18;
  transformed.z += snoutU * uSnoutSharp * 0.28;
}

if (uPectoralReach > 0.001) {
  float pecU = smoothstep(0.32, 1.1, abs(transformed.x)) * smoothstep(0.2, -0.35, transformed.y);
  transformed.x += sign(transformed.x) * pecU * uPectoralReach * 0.36;
  transformed.z -= pecU * uPectoralReach * 0.24;
}

float tSpine = clamp((uBodyHalfLen - transformed.z) / (2.0 * uBodyHalfLen), 0.0, 1.6);
float waveAmp = (0.012 + 0.30 * pow(tSpine, 1.85)) * uSwimAmp;
float wavePhase = transformed.z * 1.45 + uTime * 2.5;
transformed.x += sin(wavePhase) * waveAmp;

vec4 sharkWp = modelMatrix * vec4(transformed, 1.0);
vSharkWorldPos = sharkWp.xyz;
vSharkWorldNormal = normalize(mat3(modelMatrix) * objectNormal);
`;

const DEPTH_VERTEX_TRANSFORM = /* glsl */ `
#include <begin_vertex>
transformed *= uMorphScale;
if (uTailWhip > 0.001) {
  float tailU = smoothstep(-1.45, -2.35, transformed.z) * smoothstep(0.04, 0.52, transformed.y);
  transformed.z -= tailU * uTailWhip * 1.25;
  transformed.y += tailU * uTailWhip * 0.58;
}
if (uSnoutSharp > 0.001) {
  float snoutU = smoothstep(1.35, 2.35, transformed.z);
  transformed.x *= 1.0 - snoutU * uSnoutSharp * 0.24;
  transformed.y *= 1.0 - snoutU * uSnoutSharp * 0.18;
  transformed.z += snoutU * uSnoutSharp * 0.28;
}
if (uPectoralReach > 0.001) {
  float pecU = smoothstep(0.32, 1.1, abs(transformed.x)) * smoothstep(0.2, -0.35, transformed.y);
  transformed.x += sign(transformed.x) * pecU * uPectoralReach * 0.36;
  transformed.z -= pecU * uPectoralReach * 0.24;
}
float tSpine = clamp((uBodyHalfLen - transformed.z) / (2.0 * uBodyHalfLen), 0.0, 1.6);
float waveAmp = (0.012 + 0.30 * pow(tSpine, 1.85)) * uSwimAmp;
float wavePhase = transformed.z * 1.45 + uTime * 2.5;
transformed.x += sin(wavePhase) * waveAmp;
`;

const GLB_FRAGMENT_COMMON = /* glsl */ `
uniform float uTime;
uniform vec3 uSpeciesTint;
uniform float uTintStrength;
varying vec3 vSharkWorldPos;
varying vec3 vSharkWorldNormal;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float voronoiCaustic(vec2 uv, float t) {
  vec2 g = floor(uv);
  vec2 f = fract(uv);
  float d1 = 8.0;
  float d2 = 8.0;
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 lattice = vec2(float(x), float(y));
      float h = hash21(g + lattice);
      vec2 offset = 0.5 + 0.42 * sin(t * 0.9 + 6.2831 * vec2(h, fract(h * 17.3)));
      vec2 diff = lattice + offset - f;
      float dist = length(diff);
      if (dist < d1) {
        d2 = d1;
        d1 = dist;
      } else if (dist < d2) {
        d2 = dist;
      }
    }
  }
  float edge = clamp(1.0 - (d2 - d1) * 2.55, 0.0, 1.0);
  return pow(edge, 2.35);
}
`;

const GLB_MAP_TINT = /* glsl */ `
#include <map_fragment>
float lum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
float dorsalMask = smoothstep(0.62, 0.24, lum);
vec3 tinted = diffuseColor.rgb * uSpeciesTint;
diffuseColor.rgb = mix(diffuseColor.rgb, tinted, dorsalMask * uTintStrength);
`;

const GLB_CAUSTIC_OUT = /* glsl */ `
vec3 nW = normalize(vSharkWorldNormal);
float upMask = smoothstep(-0.14, 0.72, nW.y);
vec2 cUV = vSharkWorldPos.xz * 1.42 + vec2(vSharkWorldPos.y * 0.18, -vSharkWorldPos.y * 0.08);
float c1 = voronoiCaustic(cUV, uTime * 0.85);
float c2 = voronoiCaustic(cUV * 1.72 + vec2(3.7, 1.9), uTime * 0.65);
float caustic = clamp(c1 * 0.74 + c2 * 0.46, 0.0, 1.35) * upMask;
vec3 causticTint = vec3(0.48, 0.90, 1.0) * caustic * 0.9;

vec3 vDir = normalize(vViewPosition);
float rim = pow(1.0 - max(dot(normalize(normal), vDir), 0.0), 3.0);
outgoingLight += causticTint * (0.45 + 0.55 * diffuseColor.rgb) + vec3(0.09, 0.38, 0.50) * rim * 0.42;

// Subtle underwater depth color absorption
float camDist = length(vViewPosition);
float waterScatter = smoothstep(3.8, 12.5, camDist) * 0.32;
outgoingLight = mix(outgoingLight, vec3(0.03, 0.14, 0.22), waterScatter);

#include <dithering_fragment>
`;

/**
 * Upgrades the GLB material to MeshPhysicalMaterial (wet clearcoat + sheen)
 * with synchronized swimming deformation, species proportions/tinting,
 * underwater caustics, and depth absorption.
 */
export function attachGlbSharkShader(baseMaterial, sharedUniforms) {
  const mat = new THREE.MeshPhysicalMaterial({
    map: baseMaterial.map || null,
    normalMap: baseMaterial.normalMap || null,
    normalScale: new THREE.Vector2(1.25, 1.25),
    roughnessMap: baseMaterial.roughnessMap || null,
    metalnessMap: baseMaterial.metalnessMap || null,
    roughness: 0.3,
    metalness: 0.06,
    clearcoat: 0.72,
    clearcoatRoughness: 0.16,
    ior: 1.45,
    sheen: 0.22,
    sheenColor: new THREE.Color('#5bc2db'),
    sheenRoughness: 0.45,
    envMapIntensity: 1.2,
  });

  mat.customProgramCacheKey = () => 'glb-shark-physical-v2';

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = sharedUniforms.uTime;
    shader.uniforms.uSwimAmp = sharedUniforms.uSwimAmp;
    shader.uniforms.uBodyHalfLen = sharedUniforms.uBodyHalfLen;
    shader.uniforms.uMorphScale = sharedUniforms.uMorphScale;
    shader.uniforms.uTailWhip = sharedUniforms.uTailWhip;
    shader.uniforms.uSnoutSharp = sharedUniforms.uSnoutSharp;
    shader.uniforms.uPectoralReach = sharedUniforms.uPectoralReach;
    shader.uniforms.uSpeciesTint = sharedUniforms.uSpeciesTint;
    shader.uniforms.uTintStrength = sharedUniforms.uTintStrength;

    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${GLB_VERTEX_COMMON}`)
      .replace('#include <begin_vertex>', GLB_VERTEX_TRANSFORM);

    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${GLB_FRAGMENT_COMMON}`)
      .replace('#include <map_fragment>', GLB_MAP_TINT)
      .replace('#include <dithering_fragment>', GLB_CAUSTIC_OUT);
  };

  return mat;
}

/**
 * Creates a synchronized MeshDepthMaterial so the swimming shark casts real-time animated shadows.
 */
export function createGlbSharkDepthMaterial(sharedUniforms) {
  const depthMat = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
  });
  depthMat.customProgramCacheKey = () => 'glb-shark-depth-v2';
  depthMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = sharedUniforms.uTime;
    shader.uniforms.uSwimAmp = sharedUniforms.uSwimAmp;
    shader.uniforms.uBodyHalfLen = sharedUniforms.uBodyHalfLen;
    shader.uniforms.uMorphScale = sharedUniforms.uMorphScale;
    shader.uniforms.uTailWhip = sharedUniforms.uTailWhip;
    shader.uniforms.uSnoutSharp = sharedUniforms.uSnoutSharp;
    shader.uniforms.uPectoralReach = sharedUniforms.uPectoralReach;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>\nuniform float uTime;\nuniform float uSwimAmp;\nuniform float uBodyHalfLen;\nuniform vec3 uMorphScale;\nuniform float uTailWhip;\nuniform float uSnoutSharp;\nuniform float uPectoralReach;`
      )
      .replace('#include <begin_vertex>', DEPTH_VERTEX_TRANSFORM);
  };
  return depthMat;
}
