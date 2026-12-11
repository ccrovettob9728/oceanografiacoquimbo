import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';

/**
 * Animated 3D swimming scuba diver silhouette scaled accurately to 1.70 m
 * relative to each shark species' real length.
 * Local orientation: head at +Z (+0.75 m), fin tips at -Z (-0.95 m) -> total 1.70 m.
 */
export default function DiverSilhouette({ spec, visible = true, swimming = true, speed = 1 }) {
  const rootRef = useRef();
  const leftLegRef = useRef();
  const rightLegRef = useRef();
  const leftArmRef = useRef();
  const rightArmRef = useRef();

  const scaleFactor = useMemo(() => {
    const sharkMeters = spec.lengthMeters || 4.5;
    const sharkSceneUnits = spec.sceneLen || 5.2;
    return sharkSceneUnits / sharkMeters;
  }, [spec]);

  const silhouetteMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#4eb4c8',
        emissive: '#144d5e',
        emissiveIntensity: 0.45,
        roughness: 0.35,
        metalness: 0.1,
        transparent: true,
        opacity: 0.74,
      }),
    []
  );

  const gearMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#184454',
        emissive: '#0c2c38',
        emissiveIntensity: 0.35,
        roughness: 0.5,
        transparent: true,
        opacity: 0.88,
      }),
    []
  );

  useFrame(({ clock }) => {
    if (!visible) return;
    const t = clock.elapsedTime * (swimming ? speed : 0.15);

    if (rootRef.current) {
      rootRef.current.position.y = 0.25 + (swimming ? Math.sin(t * 1.6) * 0.045 : 0);
      rootRef.current.rotation.x = swimming ? Math.sin(t * 1.6 + 0.5) * 0.035 : 0;
    }

    // Alternating flutter kick
    const kick = swimming ? Math.sin(t * 4.4) * 0.28 : 0.06;
    if (leftLegRef.current) leftLegRef.current.rotation.x = kick;
    if (rightLegRef.current) rightLegRef.current.rotation.x = -kick;

    // Gentle stabilizing arm glide
    const armSway = swimming ? Math.sin(t * 2.2) * 0.07 : 0;
    if (leftArmRef.current) leftArmRef.current.rotation.x = armSway;
    if (rightArmRef.current) rightArmRef.current.rotation.x = -armSway;
  });

  if (!visible) return null;

  return (
    <group
      ref={rootRef}
      position={[-2.15, 0.25, -0.35]}
      rotation={[0, -0.35, 0]}
      scale={[scaleFactor, scaleFactor, scaleFactor]}
    >
      {/* Head + diving mask (facing +Z) */}
      <mesh position={[0, 0.04, 0.64]} material={silhouetteMat}>
        <sphereGeometry args={[0.105, 16, 14]} />
      </mesh>
      <mesh position={[0, 0.02, 0.735]} material={gearMat}>
        <boxGeometry args={[0.13, 0.055, 0.04]} />
      </mesh>

      {/* Neck & Horizontal Torso */}
      <mesh position={[0, 0.02, 0.51]} rotation={[Math.PI / 2, 0, 0]} material={silhouetteMat}>
        <cylinderGeometry args={[0.052, 0.065, 0.08, 12]} />
      </mesh>
      <mesh position={[0, 0, 0.24]} rotation={[Math.PI / 2, 0, 0]} material={silhouetteMat}>
        <capsuleGeometry args={[0.15, 0.34, 8, 16]} />
      </mesh>

      {/* Scuba Tank on back (+Y) */}
      <mesh position={[0, 0.175, 0.24]} rotation={[Math.PI / 2, 0, 0]} material={gearMat}>
        <capsuleGeometry args={[0.074, 0.36, 8, 14]} />
      </mesh>

      {/* Left & Right Arms (streamlined forward/outward) */}
      <group ref={leftArmRef} position={[-0.19, -0.02, 0.38]}>
        <mesh position={[-0.05, -0.04, -0.14]} rotation={[Math.PI / 2 + 0.18, 0, -0.22]} material={silhouetteMat}>
          <capsuleGeometry args={[0.045, 0.42, 6, 12]} />
        </mesh>
      </group>
      <group ref={rightArmRef} position={[0.19, -0.02, 0.38]}>
        <mesh position={[0.05, -0.04, -0.14]} rotation={[Math.PI / 2 + 0.18, 0, 0.22]} material={silhouetteMat}>
          <capsuleGeometry args={[0.045, 0.42, 6, 12]} />
        </mesh>
      </group>

      {/* Left Leg + Diving Fin (pivoting at hip) */}
      <group ref={leftLegRef} position={[-0.085, 0, -0.04]}>
        <mesh position={[0, 0, -0.32]} rotation={[Math.PI / 2, 0, 0]} material={silhouetteMat}>
          <capsuleGeometry args={[0.066, 0.58, 8, 12]} />
        </mesh>
        <mesh position={[0, -0.02, -0.74]} rotation={[0.12, 0, 0]} material={gearMat}>
          <boxGeometry args={[0.11, 0.022, 0.36]} />
        </mesh>
      </group>

      {/* Right Leg + Diving Fin (pivoting at hip) */}
      <group ref={rightLegRef} position={[0.085, 0, -0.04]}>
        <mesh position={[0, 0, -0.32]} rotation={[Math.PI / 2, 0, 0]} material={silhouetteMat}>
          <capsuleGeometry args={[0.066, 0.58, 8, 12]} />
        </mesh>
        <mesh position={[0, -0.02, -0.74]} rotation={[0.12, 0, 0]} material={gearMat}>
          <boxGeometry args={[0.11, 0.022, 0.36]} />
        </mesh>
      </group>

      {/* 1.70 m horizontal scale bracket above diver */}
      <group position={[0, 0.34, -0.09]}>
        <mesh position={[0, 0, 0]}>
          <boxGeometry args={[0.012, 0.012, 1.7]} />
          <meshBasicMaterial color="#73d5d0" transparent opacity={0.65} />
        </mesh>
        <mesh position={[0, -0.04, 0.85]}>
          <boxGeometry args={[0.012, 0.09, 0.012]} />
          <meshBasicMaterial color="#73d5d0" transparent opacity={0.75} />
        </mesh>
        <mesh position={[0, -0.04, -0.85]}>
          <boxGeometry args={[0.012, 0.09, 0.012]} />
          <meshBasicMaterial color="#73d5d0" transparent opacity={0.75} />
        </mesh>
        <Html position={[0, 0.11, 0]} center distanceFactor={8}>
          <div className="diver-label">Buzo nadando · 1,70 m</div>
        </Html>
      </group>
    </group>
  );
}
