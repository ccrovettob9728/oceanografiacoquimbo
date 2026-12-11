import React, { useMemo } from 'react';
import { Html } from '@react-three/drei';

/**
 * 3D metric ruler displaying the shark's real length (largo) and pectoral span (ancho) in meters,
 * dynamically adapting to the selected life stage (cría, juvenil, adulta).
 */
export default function SharkRuler({ spec, visible = true }) {
  const { lengthMeters, sceneLen, widthMeters, sceneWidth, ticks } = useMemo(() => {
    const lMeters = spec.lengthMeters || 4.5;
    const sLen = spec.sceneLen || 5.2;
    const stageScale = spec.stageScale || 1;
    const girth = spec.girthFactor || 1;
    const px =
      (spec.id === 'blanco' ? 1.05 : spec.id === 'azulejo' ? 0.76 : spec.id === 'mako' ? 0.9 : 0.86) *
      girth;
    const reach = spec.id === 'azulejo' ? 0.85 : spec.id === 'zorro' ? 0.25 : 0;
    const sWidth = (2.25 * px + 2 * 0.36 * reach) * stageScale;
    const wMeters = +((sWidth / sLen) * lMeters).toFixed(2);

    const maxM = Math.floor(lMeters);
    const tickList = [];
    for (let m = 0; m <= maxM; m++) {
      tickList.push({
        label: `${m} m`,
        z: -sLen * 0.5 + (m / lMeters) * sLen - 0.5 * stageScale,
      });
    }
    if (lMeters - maxM >= 0.15) {
      tickList.push({
        label: `${lMeters.toFixed(2).replace(/0$/, '').replace('.', ',')} m`,
        z: sLen * 0.5 - 0.5 * stageScale,
      });
    }

    return {
      lengthMeters: lMeters,
      sceneLen: sLen,
      widthMeters: wMeters,
      sceneWidth: sWidth,
      ticks: tickList,
    };
  }, [spec]);

  if (!visible) return null;

  const stageScale = spec.stageScale || 1;
  const yFloor = -1.15 * Math.max(0.62, stageScale);
  const zCenter = -0.5 * stageScale;

  return (
    <group rotation={[0, -0.35, 0]}>
      {/* Length (Largo) ruler along Z */}
      <group position={[0, yFloor, zCenter]}>
        <mesh>
          <boxGeometry args={[0.014, 0.014, sceneLen]} />
          <meshBasicMaterial color="#f0b36c" transparent opacity={0.85} />
        </mesh>
        <mesh position={[0, 0.07, -sceneLen * 0.5]}>
          <boxGeometry args={[0.014, 0.15, 0.014]} />
          <meshBasicMaterial color="#f0b36c" transparent opacity={0.9} />
        </mesh>
        <mesh position={[0, 0.07, sceneLen * 0.5]}>
          <boxGeometry args={[0.014, 0.15, 0.014]} />
          <meshBasicMaterial color="#f0b36c" transparent opacity={0.9} />
        </mesh>
        <Html position={[0, -0.14, 0.15]} center distanceFactor={8}>
          <div className="ruler-label length-tag">
            Largo: {lengthMeters.toFixed(2).replace(/0$/, '').replace('.', ',')} m
          </div>
        </Html>
      </group>

      {/* Meter tick marks along length */}
      {ticks.map((tk) => (
        <group key={tk.label} position={[0, yFloor, tk.z]}>
          <mesh position={[0, 0.035, 0]}>
            <boxGeometry args={[0.012, 0.07, 0.012]} />
            <meshBasicMaterial color="#f0b36c" transparent opacity={0.85} />
          </mesh>
          <Html position={[0, -0.02, 0]} center distanceFactor={9}>
            <div className="ruler-tick">{tk.label}</div>
          </Html>
        </group>
      ))}

      {/* Width (Ancho / envergadura pectoral) ruler along X */}
      <group position={[0, yFloor, 0.45 * stageScale]}>
        <mesh>
          <boxGeometry args={[sceneWidth, 0.014, 0.014]} />
          <meshBasicMaterial color="#73d5d0" transparent opacity={0.85} />
        </mesh>
        <mesh position={[-sceneWidth * 0.5, 0.07, 0]}>
          <boxGeometry args={[0.014, 0.15, 0.014]} />
          <meshBasicMaterial color="#73d5d0" transparent opacity={0.9} />
        </mesh>
        <mesh position={[sceneWidth * 0.5, 0.07, 0]}>
          <boxGeometry args={[0.014, 0.15, 0.014]} />
          <meshBasicMaterial color="#73d5d0" transparent opacity={0.9} />
        </mesh>
        <Html position={[sceneWidth * 0.5 + 0.22, 0.05, 0]} center distanceFactor={8}>
          <div className="ruler-label width-tag">
            Ancho: {widthMeters.toFixed(2).replace('.', ',')} m
          </div>
        </Html>
      </group>
    </group>
  );
}
