import { useMemo, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, Text } from '@react-three/drei';
import * as THREE from 'three';
import { useSimulationStore } from '../stores/simulationStore';
import { useCircuitStore } from '../stores/circuitStore';

function QSpherePoint({ position, size, color, label }) {
  return (
    <group position={position}>
      <mesh>
        <sphereGeometry args={[size, 16, 16]} />
        <meshStandardMaterial color={color} />
      </mesh>
      <Text
        position={[0, size + 0.08, 0]}
        fontSize={0.08}
        color="#ccc"
        anchorX="center"
        anchorY="bottom"
      >
        {label}
      </Text>
    </group>
  );
}

function QSphereWireframe() {
  return (
    <group>
      <mesh>
        <sphereGeometry args={[1, 56, 34]} />
        <meshBasicMaterial color="#a3a3a3" wireframe opacity={0.32} transparent />
      </mesh>
      <Text position={[0, 1.2, 0]} fontSize={0.1} color="#686868">|0...0⟩</Text>
      <Text position={[0, -1.2, 0]} fontSize={0.1} color="#686868">|1...1⟩</Text>
    </group>
  );
}

export default function QSphere() {
  const numQubits = useCircuitStore(s => s.numQubits);
  const [showStateLabels, setShowStateLabels] = useState(true);
  const [showPhaseLabels, setShowPhaseLabels] = useState(false);
  const stateVector = useSimulationStore(s => s.stateVector);
  const stateHistory = useSimulationStore(s => s.stateHistory);
  const debugStep = useSimulationStore(s => s.debugStep);

  if (numQubits > 5) {
    return (
      <div className="prob-empty">
        <div className="prob-empty-icon">!</div>
        <div>Q-sphere view supports up to 5 qubits. Current circuit has {numQubits} qubits.</div>
      </div>
    );
  }

  const currentState = useMemo(() => {
    if (debugStep >= 0 && stateHistory?.[debugStep]) {
      return stateHistory[debugStep].stateVector;
    }
    return stateVector;
  }, [debugStep, stateHistory, stateVector]);

  const points = useMemo(() => {
    if (!currentState || currentState.length === 0) return [];
    // stateVector is [[re,im], [re,im], ...]
    const n = currentState.length;
    const numQubits = Math.log2(n);
    const result = [];

    for (let i = 0; i < n; i++) {
      const [re, im] = currentState[i];
      const amplitude = Math.sqrt(re * re + im * im);
      if (amplitude < 1e-8) continue;

      const bits = i.toString(2).padStart(numQubits, '0');
      const hammingWeight = bits.split('').filter(b => b === '1').length;

      // Latitude based on Hamming weight
      const theta = (hammingWeight / numQubits) * Math.PI;
      // Longitude based on phase
      const phase = Math.atan2(im, re);
      const phi = phase + (i * 2 * Math.PI / n);

      const x = Math.sin(theta) * Math.cos(phi);
      const y = Math.cos(theta);
      const z = Math.sin(theta) * Math.sin(phi);

      // Color from phase: hue = phase mapped to [0, 360]
      const hue = ((phase + Math.PI) / (2 * Math.PI)) * 360;

      result.push({
        position: [x * 0.99, y * 0.99, z * 0.99],
        size: Math.max(0.03, amplitude * 0.15),
        color: `hsl(${hue}, 70%, 60%)`,
        label: `|${bits}⟩`,
        phase,
      });
    }
    return result;
  }, [currentState]);

  const fallbackPoint = {
    position: [0, 1, 0],
    size: 0.085,
    color: '#5f3dc4',
    label: '|000\u27e9',
  };

  const visiblePoints = points.map((point) => ({
    ...point,
    label: showStateLabels
      ? (showPhaseLabels ? `${point.label} @ ${(point.phase / Math.PI).toFixed(2)}pi` : point.label)
      : '',
  }));

  if (points.length === 0) {
    return (
      <div className="three-container">
        <Canvas dpr={[1, 1.8]} camera={{ position: [0, 0.4, 3.2], fov: 52 }}>
          <ambientLight intensity={0.72} />
          <pointLight position={[4, 4, 4]} intensity={0.45} />
          <QSphereWireframe />
          <QSpherePoint {...{ ...fallbackPoint, label: showStateLabels ? fallbackPoint.label : '' }} />
          <OrbitControls enablePan={false} target={[0, 0, 0]} />
        </Canvas>
        <div className="qsphere-labels-panel">
          <div className="qsphere-labels-title">Labels</div>
          <label className="qsphere-label-row">
            <input type="checkbox" checked={showStateLabels} onChange={e => setShowStateLabels(e.target.checked)} />
            <span>State</span>
          </label>
          <label className="qsphere-label-row">
            <input type="checkbox" checked={showPhaseLabels} onChange={e => setShowPhaseLabels(e.target.checked)} />
            <span>Phase angle</span>
          </label>
        </div>
      </div>
    );
  }

  return (
    <div className="three-container">
      <Canvas dpr={[1, 1.8]} camera={{ position: [0, 0.4, 3.2], fov: 52 }}>
        <ambientLight intensity={0.72} />
        <pointLight position={[4, 4, 4]} intensity={0.45} />
        <QSphereWireframe />
        {visiblePoints.map((p, i) => (
          <QSpherePoint key={i} {...p} />
        ))}
        <OrbitControls enablePan={false} target={[0, 0, 0]} />
      </Canvas>
      <div className="qsphere-labels-panel">
        <div className="qsphere-labels-title">Labels</div>
        <label className="qsphere-label-row">
          <input type="checkbox" checked={showStateLabels} onChange={e => setShowStateLabels(e.target.checked)} />
          <span>State</span>
        </label>
        <label className="qsphere-label-row">
          <input type="checkbox" checked={showPhaseLabels} onChange={e => setShowPhaseLabels(e.target.checked)} />
          <span>Phase angle</span>
        </label>
      </div>
    </div>
  );
}
