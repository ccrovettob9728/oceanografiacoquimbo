import * as THREE from 'three';

/**
 * Generates a tileable dermal denticle / placoid scale bump map
 * for realistic wet shark skin micro-texture.
 */
export function createDermalBumpTexture(size = 512) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  // Subtle organic skin mottling
  for (let i = 0; i < 1800; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 3 + Math.random() * 14;
    const shade = 116 + Math.floor(Math.random() * 24);
    ctx.fillStyle = `rgba(${shade},${shade},${shade},0.14)`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine directional dermal denticle ridges
  const step = 6;
  for (let y = 0; y < size; y += step) {
    const offset = ((y / step) % 2) * (step * 0.5);
    for (let x = 0; x < size; x += step) {
      const px = (x + offset) % size;
      const v = 136 + Math.floor(Math.random() * 28);
      ctx.fillStyle = `rgba(${v},${v},${v},0.35)`;
      ctx.fillRect(px, y, 2.2, 3.2);
      ctx.fillStyle = 'rgba(95,95,95,0.28)';
      ctx.fillRect(px + 2.2, y + 1, 1.5, 2.2);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 10);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a soft circular bokeh sprite for underwater marine snow particles.
 */
export function createBokehParticleTexture(size = 64) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0.0, 'rgba(235, 250, 255, 1.0)');
  grad.addColorStop(0.35, 'rgba(190, 235, 248, 0.75)');
  grad.addColorStop(0.7, 'rgba(130, 205, 228, 0.22)');
  grad.addColorStop(1.0, 'rgba(130, 205, 228, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a soft vertical light-shaft gradient texture for volumetric god rays.
 */
export function createGodRayTexture(width = 128, height = 256) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  // Horizontal soft falloff
  const hGrad = ctx.createLinearGradient(0, 0, width, 0);
  hGrad.addColorStop(0.0, 'rgba(165, 235, 252, 0.0)');
  hGrad.addColorStop(0.28, 'rgba(175, 240, 255, 0.25)');
  hGrad.addColorStop(0.5, 'rgba(205, 248, 255, 0.55)');
  hGrad.addColorStop(0.72, 'rgba(175, 240, 255, 0.25)');
  hGrad.addColorStop(1.0, 'rgba(165, 235, 252, 0.0)');
  ctx.fillStyle = hGrad;
  ctx.fillRect(0, 0, width, height);

  // Vertical fade from top to bottom
  ctx.globalCompositeOperation = 'destination-in';
  const vGrad = ctx.createLinearGradient(0, 0, 0, height);
  vGrad.addColorStop(0.0, 'rgba(255, 255, 255, 0.0)');
  vGrad.addColorStop(0.15, 'rgba(255, 255, 255, 0.95)');
  vGrad.addColorStop(0.65, 'rgba(255, 255, 255, 0.35)');
  vGrad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = vGrad;
  ctx.fillRect(0, 0, width, height);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}
