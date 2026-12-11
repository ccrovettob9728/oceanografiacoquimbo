import * as THREE from 'three';

/**
 * Evaluates the shark's anatomical body cross-section at longitudinal parameter t in [0, 1]
 * (0 = caudal peduncle base, 1 = snout tip) and angle a in [0, 2*PI] (0 = top dorsal spine).
 */
export function evaluateBodyPoint(t, a, spec) {
  const length = spec.body[2];
  const z = (t - 0.5) * length;

  // Main fusiform envelope: fuller in the anterior torso (around t = 0.58), tapering smoothly to tail and snout
  const spineT = Math.pow(t, 0.78);
  let profile = Math.pow(Math.max(0.0001, Math.sin(Math.PI * spineT)), 0.68);

  // Snout shaping
  const snoutStart = 0.74;
  let snoutFactor = 1.0;
  if (t > snoutStart) {
    const u = (t - snoutStart) / (1.0 - snoutStart);
    snoutFactor = Math.max(0.025, 1.0 - Math.pow(u, spec.snoutSharpness) * 0.96);
  }

  // Tail peduncle taper
  let tailFactor = 1.0;
  if (t < 0.22) {
    const u = t / 0.22;
    tailFactor = 0.16 + 0.84 * Math.pow(u, 0.75);
  }

  let rx = spec.body[0] * profile * snoutFactor * tailFactor;
  let ry = spec.body[1] * profile * snoutFactor * tailFactor;

  const cosA = Math.cos(a);
  const sinA = Math.sin(a);

  // Slight ventral flattening for realistic shark belly
  if (cosA < 0) {
    ry *= 0.92 + 0.08 * (1 + cosA);
    rx *= 1.0 + 0.05 * (-cosA);
  }

  // Subtle dorsal ridge ahead of and behind the dorsal fin
  const dorsalRidge = Math.pow(Math.max(0, cosA), 6.0) * Math.sin(Math.PI * t) * 0.045;

  // Lateral caudal keel flare near the tail peduncle (prominent on Mako & Great White)
  let keelFlare = 0;
  if (t > 0.03 && t < 0.20) {
    const kt = Math.sin(((t - 0.03) / 0.17) * Math.PI);
    keelFlare = Math.pow(Math.abs(sinA), 7.0) * kt * 0.085 * spec.keelStrength;
  }

  // Subtle gill arch ribbing on flanks (t = 0.63..0.74)
  let gillRipple = 0;
  if (t > 0.63 && t < 0.74 && Math.abs(sinA) > 0.68 && cosA > -0.45 && cosA < 0.45) {
    const gt = (t - 0.63) / 0.11;
    const archMask = Math.sin(gt * Math.PI) * (1 - Math.abs(cosA) / 0.45);
    gillRipple = Math.sin(gt * Math.PI * 10.0) * 0.008 * archMask;
  }

  let x = sinA * (rx + keelFlare + gillRipple);
  let y = cosA * ry + dorsalRidge;

  // Slight upward lift of the snout tip (hydrodynamic rostrum)
  if (t > 0.78) {
    const su = (t - 0.78) / 0.22;
    y += Math.pow(su, 1.8) * 0.065 * spec.snoutLength;
  }

  // Underslung mouth cavity recess on the ventral head (t = 0.79..0.89)
  let mouthDepth = 0;
  if (t > 0.785 && t < 0.90 && cosA < -0.15 && Math.abs(sinA) < spec.mouthWidth) {
    const mt = Math.sin(((t - 0.785) / 0.115) * Math.PI);
    const mx = Math.cos((Math.abs(sinA) / spec.mouthWidth) * (Math.PI * 0.5));
    const my = Math.min(1, (-cosA - 0.15) / 0.55);
    mouthDepth = mt * mx * my;
    y += mouthDepth * 0.135;
  }

  // Subtle lower jaw contour behind mouth
  if (t > 0.74 && t < 0.82 && cosA < -0.45) {
    const jt = Math.sin(((t - 0.74) / 0.08) * Math.PI);
    y -= jt * 0.024 * (-cosA);
  }

  // Subtle orbital brow ridge above eyes (t = 0.83..0.88)
  if (t > 0.83 && t < 0.88 && Math.abs(sinA) > 0.78 && cosA > 0.02 && cosA < 0.35) {
    const bt = Math.sin(((t - 0.83) / 0.05) * Math.PI);
    x += Math.sign(sinA) * bt * 0.015;
  }

  return { x, y, z, rx, ry, mouthDepth };
}

/**
 * Generates the high-resolution sculpted shark body BufferGeometry with organic countershading.
 */
export function makeRealisticBodyGeometry(spec) {
  const rings = 128;
  const sides = 72;
  const positions = [];
  const colors = [];
  const indices = [];
  const uvs = [];

  const dorsal = new THREE.Color(spec.color);
  const flank = new THREE.Color(spec.flankColor || spec.color);
  const belly = new THREE.Color(spec.belly);
  const mouthDark = new THREE.Color('#1a1216');

  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    for (let j = 0; j <= sides; j++) {
      const a = (j / sides) * Math.PI * 2;
      const { x, y, z, mouthDepth } = evaluateBodyPoint(t, a, spec);
      positions.push(x, y, z);

      const cosA = Math.cos(a);
      const sinA = Math.sin(a);

      // Organic countershading boundary with subtle wave
      const wave =
        0.055 * Math.sin(t * 26.0 + 0.5) +
        0.028 * Math.cos(t * 51.0) +
        0.015 * Math.sin(t * 95.0);

      // Great White & Mako have a dark eye-band dipping over the eye/snout
      let eyeMaskDip = 0;
      if (t > 0.80 && t < 0.94) {
        const em = Math.sin(((t - 0.80) / 0.14) * Math.PI);
        eyeMaskDip = -0.14 * em;
      }

      // Thresher (zorro) has white belly extending slightly up behind the pectoral fin
      let pectoralPatch = 0;
      if (spec.id === 'zorro' && t > 0.56 && t < 0.70) {
        pectoralPatch = 0.18 * Math.sin(((t - 0.56) / 0.14) * Math.PI);
      }

      const threshold = spec.countershadeLine + wave + eyeMaskDip + pectoralPatch;
      const sharpness = spec.countershadeSharpness;
      const halfBand = THREE.MathUtils.lerp(0.45, 0.09, sharpness);

      const bellyMix = THREE.MathUtils.smoothstep(-cosA, threshold - halfBand, threshold + halfBand);

      // Blend dorsal -> flank -> belly
      const flankMix = THREE.MathUtils.smoothstep(-cosA, -0.55, 0.15);
      const baseColor = dorsal.clone().lerp(flank, flankMix * 0.65);
      const c = baseColor.lerp(belly, bellyMix);

      // Subtle dark axil spot behind pectoral fin on Great White
      if (spec.id === 'blanco' && t > 0.55 && t < 0.61 && Math.abs(sinA) > 0.75 && cosA < 0.05 && cosA > -0.35) {
        const spot = Math.sin(((t - 0.55) / 0.06) * Math.PI);
        c.lerp(mouthDark, spot * 0.35);
      }

      // Subtle organic skin mottling
      const mottling = 0.97 + 0.03 * Math.sin(t * 73.0 + a * 5.0) * Math.cos(t * 37.0 - a * 3.0);
      c.multiplyScalar(mottling);

      // Darken inside mouth cavity
      if (mouthDepth > 0.05) {
        c.lerp(mouthDark, Math.min(1, mouthDepth * 1.4));
      }

      colors.push(c.r, c.g, c.b);
      uvs.push(j / sides, t);

      if (i < rings && j < sides) {
        const a0 = i * (sides + 1) + j;
        const b0 = a0 + sides + 1;
        indices.push(a0, b0, a0 + 1, b0, b0 + 1, a0 + 1);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates a realistic 3D hydrofoil fin geometry using a NACA-like airfoil cross section.
 * The fin grows along local +Y (0 to span), with leading edge toward +Z and trailing edge toward -Z.
 * Can then be rotated/translated into shark space so all vertices share the shark spine Z coordinate.
 */
export function makeSculptedFinGeometry({
  span = 1.0,
  rootChord = 0.6,
  tipChord = 0.08,
  sweep = 0.45,
  falcate = 0.16,
  thickness = 0.14,
  droop = 0.0,
  dorsalColor = '#3e4c56',
  ventralColor = '#3e4c56',
  tipColor = '#222b32',
  spanSegments = 22,
  chordSegments = 28,
}) {
  const positions = [];
  const colors = [];
  const uvs = [];
  const indices = [];

  const cTop = new THREE.Color(dorsalColor);
  const cBot = new THREE.Color(ventralColor);
  const cTip = new THREE.Color(tipColor);

  for (let i = 0; i <= spanSegments; i++) {
    const u = i / spanSegments;
    const y = u * span;

    // Smoothly tapered chord with rounded tip
    const tipRound = Math.sqrt(Math.max(0.015, 1.0 - Math.pow(u, 3.2)));
    const chord = THREE.MathUtils.lerp(tipChord, rootChord, tipRound);

    // Leading edge sweeps backward smoothly (quadratic + cubic curve)
    const zLE = -sweep * Math.pow(u, 1.45);
    // Trailing edge has a graceful falcate crescent notch
    const falcateOffset = falcate * Math.sin(u * Math.PI);
    const zTE = zLE - chord + falcateOffset;
    const effectiveChord = Math.max(0.025, zLE - zTE);

    // Thickness tapers smoothly toward tip
    const tRatio = thickness * (1.0 - 0.72 * Math.pow(u, 0.85));

    // Optional natural hydrodynamic camber/droop along span
    const xCamber = droop * Math.pow(u, 1.8);

    for (let j = 0; j <= chordSegments; j++) {
      const v = (j / chordSegments) * Math.PI * 2;
      // xc in [0, 1]: 0 at leading edge, 1 at trailing edge
      const xc = 0.5 * (1.0 - Math.cos(v));
      const sideSign = Math.sin(v) >= 0 ? 1 : -1;

      // NACA 4-digit symmetric hydrofoil thickness distribution
      const yt =
        5.0 *
        tRatio *
        (0.2969 * Math.sqrt(Math.max(0, xc)) -
          0.126 * xc -
          0.3516 * xc * xc +
          0.2843 * xc * xc * xc -
          0.1015 * xc * xc * xc * xc);

      const x = xCamber + sideSign * Math.abs(Math.sin(v)) * yt * 0.5 * effectiveChord * 1.65;
      const z = zLE - xc * effectiveChord;

      positions.push(x, y, z);
      uvs.push(xc, u);

      // Color blend: dorsal vs ventral (using sideSign), plus darker fin tip
      const sideColor = sideSign > 0 ? cTop : cBot;
      const tipMix = THREE.MathUtils.smoothstep(u, 0.55, 0.98);
      const col = sideColor.clone().lerp(cTip, tipMix * 0.75);
      colors.push(col.r, col.g, col.b);

      if (i < spanSegments && j < chordSegments) {
        const a0 = i * (chordSegments + 1) + j;
        const a1 = a0 + 1;
        const b0 = a0 + (chordSegments + 1);
        const b1 = b0 + 1;
        // Outward-facing winding
        indices.push(a0, a1, b0, a1, b1, b0);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates contoured, curved gill-slit meshes hugging the exact body surface.
 */
export function makeGillSlitsGeometry(spec) {
  const positions = [];
  const indices = [];
  let vertOffset = 0;

  const numSlits = spec.gills || 5;
  const tStart = 0.725;
  const tStep = 0.022;
  const segsY = 12;

  for (const side of [-1, 1]) {
    for (let g = 0; g < numSlits; g++) {
      const tCenter = tStart - g * tStep;
      const heightFactor = 1.0 - g * 0.08;

      for (let i = 0; i <= segsY; i++) {
        const v = i / segsY; // 0 (bottom) to 1 (top)
        const aBase = Math.PI * (0.5 - 0.24 * (v - 0.5) * heightFactor);
        const a = side > 0 ? aBase : Math.PI * 2 - aBase;
        // Subtle backward curve of the gill slit
        const tCurve = tCenter - Math.sin(v * Math.PI) * 0.008;
        const { x, y, z } = evaluateBodyPoint(tCurve, a, spec);

        // Two edges for a thin recessed slit ribbon hugging the hull
        const nx = Math.sin(a);
        const ny = Math.cos(a);
        const width = 0.011 * Math.sin(v * Math.PI);

        positions.push(x + nx * 0.003, y + ny * 0.003, z + width);
        positions.push(x + nx * 0.003, y + ny * 0.003, z - width);

        if (i < segsY) {
          const idx = vertOffset + i * 2;
          if (side > 0) {
            indices.push(idx, idx + 1, idx + 2, idx + 1, idx + 3, idx + 2);
          } else {
            indices.push(idx, idx + 2, idx + 1, idx + 1, idx + 2, idx + 3);
          }
        }
      }
      vertOffset += (segsY + 1) * 2;
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates subtle upper and lower dental arches (teeth) inside the slightly parted mouth.
 */
export function makeTeethGeometry(spec) {
  const positions = [];
  const indices = [];
  let offset = 0;

  const numTeeth = 14;
  const mouthZCenter = (0.845 - 0.5) * spec.body[2];
  const mouthHalfW = spec.body[0] * spec.mouthWidth * 0.52;
  const toothSize = 0.022 * spec.teethScale;

  // Upper jaw teeth
  for (let i = 0; i < numTeeth; i++) {
    const u = (i / (numTeeth - 1)) * 2 - 1; // -1 to 1
    const angle = u * 1.15;
    const x = Math.sin(angle) * mouthHalfW;
    const z = mouthZCenter + Math.cos(angle) * 0.16;
    const y = -spec.body[1] * 0.25 - Math.abs(u) * 0.015;

    const w = toothSize * (1 - Math.abs(u) * 0.38);
    const h = toothSize * 1.45 * (1 - Math.abs(u) * 0.35);

    // Simple 3D pyramid tooth pointing downward/slightly inward
    const p0 = [x - w * 0.6, y, z];
    const p1 = [x + w * 0.6, y, z];
    const p2 = [x, y, z - w * 0.8];
    const tip = [x * 0.96, y - h, z - 0.008];

    positions.push(...p0, ...p1, ...p2, ...tip);
    indices.push(
      offset, offset + 1, offset + 3,
      offset + 1, offset + 2, offset + 3,
      offset + 2, offset, offset + 3
    );
    offset += 4;
  }

  // Lower jaw teeth (slightly smaller)
  for (let i = 0; i < numTeeth - 2; i++) {
    const u = (i / (numTeeth - 3)) * 2 - 1;
    const angle = u * 1.05;
    const x = Math.sin(angle) * mouthHalfW * 0.88;
    const z = mouthZCenter + Math.cos(angle) * 0.13 - 0.02;
    const y = -spec.body[1] * 0.36 - Math.abs(u) * 0.01;

    const w = toothSize * 0.72 * (1 - Math.abs(u) * 0.35);
    const h = toothSize * 1.05 * (1 - Math.abs(u) * 0.35);

    const p0 = [x - w * 0.6, y, z];
    const p1 = [x + w * 0.6, y, z];
    const p2 = [x, y, z - w * 0.8];
    const tip = [x * 0.95, y + h, z - 0.005];

    positions.push(...p0, ...p1, ...p2, ...tip);
    indices.push(
      offset, offset + 3, offset + 1,
      offset + 1, offset + 3, offset + 2,
      offset + 2, offset + 3, offset
    );
    offset += 4;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}
