import { useRef, useMemo } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, Text } from '@react-three/drei';
import * as THREE from 'three';
import { useSimulationStore } from '../stores/simulationStore';
import { useCircuitStore } from '../stores/circuitStore';
import { getBlochVectors } from '../engine/simulator';
import { Icon } from './icons';

function BlochSphereWireframe() {
  return (
    <group>
      {/* Main sphere */}
      <mesh>
        <sphereGeometry args={[1, 56, 34]} />
        <meshBasicMaterial color="#8a8a8a" wireframe opacity={0.34} transparent />
      </mesh>
      {/* Equator circle */}
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.99, 1.01, 64]} />
        <meshBasicMaterial color="#555" side={THREE.DoubleSide} />
      </mesh>
      {/* Meridian */}
      <mesh>
        <ringGeometry args={[0.99, 1.01, 64]} />
        <meshBasicMaterial color="#444" side={THREE.DoubleSide} />
      </mesh>
      {/* Axes */}
      <arrowHelper args={[new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 0), 1.3, 0x888888, 0.08, 0.04]} />
      <arrowHelper args={[new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 0), 1.3, 0x888888, 0.08, 0.04]} />
      <arrowHelper args={[new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 0, 0), 1.3, 0x888888, 0.08, 0.04]} />
      {/* Labels */}
      <Text position={[0, 0, 1.5]} fontSize={0.15} color="#6a6a6a">|0⟩</Text>
      <Text position={[0, 0, -1.5]} fontSize={0.15} color="#6a6a6a">|1⟩</Text>
      <Text position={[1.5, 0, 0]} fontSize={0.12} color="#666">X</Text>
      <Text position={[0, 1.5, 0]} fontSize={0.12} color="#666">Y</Text>
    </group>
  );
}

function BlochVector({ vector, color }) {
  const ref = useRef();
  const targetPos = useMemo(() => new THREE.Vector3(vector.x, vector.y, vector.z), [vector]);

  useFrame(() => {
    if (ref.current) {
      ref.current.position.lerp(targetPos, 0.1);
    }
  });

  const arrowDir = targetPos.clone().normalize();
  const arrowLen = targetPos.length();

  return (
    <group>
      <arrowHelper args={[arrowDir, new THREE.Vector3(0, 0, 0), arrowLen, color, 0.12, 0.06]} />
      <mesh ref={ref} position={[vector.x, vector.y, vector.z]}>
        <sphereGeometry args={[0.06, 16, 8]} />
        <meshBasicMaterial color={color} />
      </mesh>
    </group>
  );
}

const QUBIT_COLORS = [0x4589ff, 0x08bdba, 0xbe95ff, 0xff7eb6, 0xfa4d56, 0xf1c21b, 0x24a148, 0x4589ff];

export default function BlochSphere() {
  const blochVectors = useSimulationStore(s => s.blochVectors);
  const stateVector = useSimulationStore(s => s.stateVector);
  const stateHistory = useSimulationStore(s => s.stateHistory);
  const debugStep = useSimulationStore(s => s.debugStep);
  const numQubits = useCircuitStore(s => s.numQubits);

  const currentBlochVectors = useMemo(() => {
    if (debugStep >= 0 && stateHistory?.[debugStep]?.stateVector) {
      return getBlochVectors(stateHistory[debugStep].stateVector, numQubits);
    }
    if (blochVectors?.length) return blochVectors;
    if (stateVector?.length) return getBlochVectors(stateVector, numQubits);
    return [];
  }, [blochVectors, debugStep, numQubits, stateHistory, stateVector]);

  if (!currentBlochVectors || currentBlochVectors.length === 0) {
    return (
      <div className="prob-empty">
        <div className="prob-empty-icon"><Icon name="globe" size={22} /></div>
        <div>Run to see Bloch sphere</div>
      </div>
    );
  }

  return (
    <div className="three-container">
      <Canvas dpr={[1, 1.8]} camera={{ position: [2.2, 1.55, 2.2], fov: 43 }}>
        <ambientLight intensity={0.62} />
        <BlochSphereWireframe />
        {currentBlochVectors.map((v, i) => (
          <BlochVector key={i} vector={v} color={QUBIT_COLORS[i % QUBIT_COLORS.length]} />
        ))}
        <OrbitControls enablePan={false} target={[0, 0, 0]} />
      </Canvas>
      <div className="viz-legend">
        {currentBlochVectors.map((_, i) => (
          <div key={i} className="viz-legend-item">
            <div className="viz-legend-dot" style={{ background: `#${QUBIT_COLORS[i % QUBIT_COLORS.length].toString(16).padStart(6, '0')}` }} />
            <span>q{i}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
