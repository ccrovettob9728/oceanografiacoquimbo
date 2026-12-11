import React, { Suspense, useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Environment, Lightformer, OrbitControls, Float, Html } from '@react-three/drei';
import * as THREE from 'three';
import SharkModel from './SharkModel.jsx';
import DiverSilhouette from './DiverSilhouette.jsx';
import SharkRuler from './SharkRuler.jsx';
import { createBokehParticleTexture, createGodRayTexture } from '../utils/sharkTextures.js';

function OceanSurface({ env }) {
  const matRef = useRef();

  const shaderArgs = useMemo(
    () => ({
      uniforms: {
        uTime: { value: 0 },
        uDeep: { value: new THREE.Color().setRGB(...env.surfaceDeep) },
        uBright: { value: new THREE.Color().setRGB(...env.surfaceBright) },
      },
      vertexShader: /* glsl */ `
        uniform float uTime;
        varying vec2 vUv;
        varying float vWave;
        void main() {
          vUv = uv;
          vec3 pos = position;
          float w = sin(pos.x * 0.55 + uTime * 0.9) * 0.22 + cos(pos.y * 0.7 - uTime * 0.75) * 0.18;
          pos.z += w;
          vWave = w;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uDeep;
        uniform vec3 uBright;
        varying vec2 vUv;
        varying float vWave;
        void main() {
          float dist = length(vUv - 0.5) * 2.0;
          float radial = smoothstep(1.0, 0.1, dist);
          float shimmer = 0.5 + 0.5 * sin(vUv.x * 26.0 + uTime * 1.4 + vWave * 4.0) * cos(vUv.y * 22.0 - uTime * 1.1);
          vec3 col = mix(uDeep, uBright, pow(shimmer, 2.2) * 0.75 + radial * 0.25);
          float alpha = radial * (0.38 + 0.3 * pow(shimmer, 2.0));
          gl_FragColor = vec4(col, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    []
  );

  useEffect(() => {
    if (matRef.current) {
      matRef.current.uniforms.uDeep.value.setRGB(...env.surfaceDeep);
      matRef.current.uniforms.uBright.value.setRGB(...env.surfaceBright);
    }
  }, [env]);

  useFrame((_, delta) => {
    if (matRef.current) {
      matRef.current.uniforms.uTime.value += Math.min(delta, 0.05);
    }
  });

  return (
    <mesh position={[0, 4.4, -1.0]} rotation={[Math.PI / 2, 0, 0]}>
      <planeGeometry args={[28, 28, 48, 48]} />
      <shaderMaterial ref={matRef} args={[shaderArgs]} />
    </mesh>
  );
}

function Seafloor({ env }) {
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(36, 36, 64, 64);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const dune =
        Math.sin(x * 0.45) * 0.24 +
        Math.cos(y * 0.38) * 0.22 +
        Math.sin((x + y) * 1.1) * 0.07;
      pos.setZ(i, dune);
    }
    g.computeVertexNormals();
    return g;
  }, []);

  return (
    <mesh geometry={geo} position={[0, env.seafloorY, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <meshStandardMaterial color={env.seafloorColor} roughness={0.92} metalness={0.05} />
    </mesh>
  );
}

function MarineSnow({ env }) {
  const ref = useRef();
  const sprite = useMemo(() => createBokehParticleTexture(64), []);

  const positions = useMemo(() => {
    const count = 520;
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      arr[i * 3] = (Math.random() - 0.5) * 16;
      arr[i * 3 + 1] = (Math.random() - 0.5) * 8;
      arr[i * 3 + 2] = (Math.random() - 0.5) * 14;
    }
    return arr;
  }, []);

  useFrame((_, delta) => {
    if (ref.current) {
      ref.current.rotation.y += delta * 0.014;
    }
  });

  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial
        map={sprite}
        color={env.snowColor}
        size={0.095}
        transparent
        opacity={env.snowOpacity}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        sizeAttenuation
      />
    </points>
  );
}

function GodRays({ env }) {
  const group = useRef();
  const rayTex = useMemo(() => createGodRayTexture(128, 256), []);

  const rays = useMemo(
    () => [
      { pos: [-2.6, 2.2, -2.5], rot: [0.1, 0.2, -0.22], scale: [2.3, 8.8, 1], mult: 0.9 },
      { pos: [0.2, 2.6, -3.2], rot: [0.08, -0.1, -0.18], scale: [3.0, 9.4, 1], mult: 1.15 },
      { pos: [2.7, 2.4, -2.0], rot: [0.12, -0.25, -0.24], scale: [2.1, 8.2, 1], mult: 0.8 },
      { pos: [-0.9, 2.5, 1.2], rot: [-0.06, 0.3, -0.16], scale: [1.9, 7.8, 1], mult: 0.65 },
    ],
    []
  );

  useFrame(({ clock }) => {
    if (group.current) {
      const t = clock.elapsedTime;
      group.current.children.forEach((child, idx) => {
        child.material.opacity =
          env.rayOpacity * rays[idx].mult * (0.82 + 0.18 * Math.sin(t * 0.55 + idx * 1.4));
      });
    }
  });

  return (
    <group ref={group}>
      {rays.map((r, i) => (
        <mesh key={i} position={r.pos} rotation={r.rot} scale={r.scale}>
          <planeGeometry args={[1, 1]} />
          <meshBasicMaterial
            map={rayTex}
            color={env.rayColor}
            transparent
            opacity={env.rayOpacity * r.mult}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
            side={THREE.DoubleSide}
          />
        </mesh>
      ))}
    </group>
  );
}

function Loading() {
  return (
    <Html center>
      <div className="loading">Cargando modelo 3D y entorno submarino…</div>
    </Html>
  );
}

const DEFAULT_ENV = {
  bgColor: '#061621',
  fogColor: '#081d2b',
  fogNear: 6.2,
  fogFar: 16.0,
  surfaceDeep: [0.06, 0.24, 0.34],
  surfaceBright: [0.62, 0.9, 0.96],
  seafloorColor: '#0d2633',
  seafloorY: -2.95,
  rayColor: '#c4ecfa',
  rayOpacity: 0.18,
  snowColor: '#cce8f2',
  snowOpacity: 0.56,
  ambientColor: '#7ab2c4',
  hemiSky: '#b8e6f2',
  hemiGround: '#0a222e',
  keyColor: '#e4f5fa',
  rimColor: '#297994',
};

export default function OceanScene({ spec, swimming, speed, showDiver = true, showRuler = true }) {
  const env = spec.environment || DEFAULT_ENV;

  return (
    <Canvas
      shadows
      dpr={[1, 1.8]}
      camera={{ position: [2.2, 0.55, 6.7], fov: 38 }}
      gl={{ antialias: true, alpha: false, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.08 }}
    >
      <color attach="background" args={[env.bgColor]} />
      <fog attach="fog" args={[env.fogColor, env.fogNear, env.fogFar]} />

      <ambientLight intensity={0.5} color={env.ambientColor} />
      <hemisphereLight args={[env.hemiSky, env.hemiGround, 0.95]} />
      <directionalLight
        position={[2.5, 7.5, 4.0]}
        intensity={2.45}
        color={env.keyColor}
        castShadow
        shadow-mapSize={[1024, 1024]}
      />
      <directionalLight position={[-4.5, -2.5, -3.5]} intensity={1.05} color={env.rimColor} />
      <spotLight position={[0, 7, 1]} angle={0.62} penumbra={0.9} intensity={24} color={env.hemiSky} />

      <Suspense fallback={<Loading />}>
        <Environment resolution={256}>
          <Lightformer
            form="rect"
            intensity={2.8}
            color={env.hemiSky}
            scale={[12, 8, 1]}
            position={[0, 6, 0]}
            rotation={[Math.PI / 2, 0, 0]}
          />
          <Lightformer
            form="circle"
            intensity={1.3}
            color={env.rimColor}
            scale={6}
            position={[-6, 1, -4]}
            rotation={[0, Math.PI / 2, 0]}
          />
          <Lightformer
            form="rect"
            intensity={0.55}
            color={env.seafloorColor}
            scale={[14, 14, 1]}
            position={[0, -5, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
          />
        </Environment>

        <OceanSurface env={env} />
        <Seafloor env={env} />
        <GodRays env={env} />
        <Float speed={0.65} floatIntensity={0.07} rotationIntensity={0.02}>
          <SharkModel spec={spec} swimming={swimming} speed={speed} />
        </Float>
        <DiverSilhouette spec={spec} visible={showDiver} swimming={swimming} speed={speed} />
        <SharkRuler spec={spec} visible={showRuler} />
      </Suspense>

      <MarineSnow env={env} />
      <OrbitControls
        makeDefault
        enablePan={false}
        minDistance={3.0}
        maxDistance={10.5}
        minPolarAngle={0.35}
        maxPolarAngle={2.55}
        rotateSpeed={0.65}
        zoomSpeed={0.75}
      />
    </Canvas>
  );
}
