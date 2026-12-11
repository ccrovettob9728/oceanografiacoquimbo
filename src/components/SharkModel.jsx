import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { attachGlbSharkShader, createGlbSharkDepthMaterial } from '../utils/sharkMaterials.js';

const SPECIES_PRESETS = {
  blanco: {
    morphScale: [1.05, 1.05, 1.0],
    tailWhip: 0.0,
    snoutSharp: 0.0,
    pectoralReach: 0.0,
    tint: '#ffffff',
    tintStrength: 0.0,
  },
  azulejo: {
    morphScale: [0.76, 0.82, 1.12],
    tailWhip: 0.15,
    snoutSharp: 0.55,
    pectoralReach: 0.85,
    tint: '#2468b8',
    tintStrength: 0.82,
  },
  mako: {
    morphScale: [0.9, 0.94, 1.02],
    tailWhip: 0.0,
    snoutSharp: 0.92,
    pectoralReach: 0.0,
    tint: '#2275b5',
    tintStrength: 0.78,
  },
  zorro: {
    morphScale: [0.86, 0.9, 0.96],
    tailWhip: 1.05,
    snoutSharp: 0.1,
    pectoralReach: 0.25,
    tint: '#4d6f8a',
    tintStrength: 0.65,
  },
};

export default function SharkModel({ spec, swimming = true, speed = 1 }) {
  const root = useRef();
  const { scene } = useGLTF('/models/shark.glb');

  const sharedUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uSwimAmp: { value: 1 },
      uBodyHalfLen: { value: 2.35 },
      uMorphScale: { value: new THREE.Vector3(1, 1, 1) },
      uTailWhip: { value: 0 },
      uSnoutSharp: { value: 0 },
      uPectoralReach: { value: 0 },
      uSpeciesTint: { value: new THREE.Color('#ffffff') },
      uTintStrength: { value: 0 },
    }),
    []
  );

  const preset = SPECIES_PRESETS[spec.id] || SPECIES_PRESETS.blanco;
  const girth = spec.girthFactor || 1.0;
  sharedUniforms.uMorphScale.value.set(
    preset.morphScale[0] * girth,
    preset.morphScale[1] * girth,
    preset.morphScale[2]
  );
  sharedUniforms.uTailWhip.value = preset.tailWhip;
  sharedUniforms.uSnoutSharp.value = preset.snoutSharp;
  sharedUniforms.uPectoralReach.value = preset.pectoralReach;
  sharedUniforms.uSpeciesTint.value.set(preset.tint);
  sharedUniforms.uTintStrength.value = preset.tintStrength;

  const { geometry, material, depthMaterial } = useMemo(() => {
    let sourceMesh = null;
    scene.traverse((child) => {
      if (child.isMesh && !sourceMesh) {
        sourceMesh = child;
      }
    });

    const geo = sourceMesh.geometry.clone();
    geo.translate(-0.0824, -0.128, -0.0373);
    geo.rotateY(-1.0339);
    geo.scale(5.2, 5.2, 5.2);
    geo.computeBoundingBox();

    const mat = attachGlbSharkShader(sourceMesh.material, sharedUniforms);
    const dMat = createGlbSharkDepthMaterial(sharedUniforms);
    return { geometry: geo, material: mat, depthMaterial: dMat };
  }, [scene, sharedUniforms]);

  const stageScale = spec.stageScale || 1;

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    sharedUniforms.uTime.value += dt * (swimming ? speed : 0.18);
    sharedUniforms.uSwimAmp.value = THREE.MathUtils.lerp(
      sharedUniforms.uSwimAmp.value,
      swimming ? 1.0 : 0.08,
      0.08
    );

    if (root.current) {
      const t = sharedUniforms.uTime.value;
      root.current.position.y = swimming ? Math.sin(t * 1.1) * 0.055 * stageScale : 0;
      root.current.rotation.z = swimming ? Math.sin(t * 1.1) * 0.022 : 0;
    }
  });

  return (
    <group ref={root} rotation={[0, -0.35, 0]} scale={[stageScale, stageScale, stageScale]}>
      <mesh
        geometry={geometry}
        material={material}
        customDepthMaterial={depthMaterial}
        castShadow
        receiveShadow
      />
    </group>
  );
}

useGLTF.preload('/models/shark.glb');
