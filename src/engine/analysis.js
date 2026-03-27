import {
    GATE_MATRICES,
    Rx,
    Ry,
    Rz,
    P,
    U,
    CRx,
    CRy,
    CRz,
    RXX,
    RZZ,
} from './gates';

const MEASUREMENT_GATES = new Set(['M', 'measure']);
const BARRIER_GATES = new Set(['Barrier']);
const PARAM_GATES = new Set(['Rx', 'Ry', 'Rz', 'RX', 'RY', 'RZ', 'P', 'U', 'CRx', 'CRy', 'CRz', 'RXX', 'RZZ']);
const TWO_QUBIT_GATES = new Set(['CX', 'CY', 'CZ', 'CH', 'Swap', 'SWAP', 'CRx', 'CRy', 'CRz', 'RXX', 'RZZ']);
const THREE_QUBIT_GATES = new Set(['CCX', 'RCCX', 'RC3X']);
const CANCELLING_PAIRS = new Map([
    ['H:H', 'Two consecutive Hadamards cancel to identity.'],
    ['X:X', 'Two consecutive X gates cancel to identity.'],
    ['Y:Y', 'Two consecutive Y gates cancel to identity.'],
    ['Z:Z', 'Two consecutive Z gates cancel to identity.'],
    ['CX:CX', 'Repeated CNOT on the same pair cancels to identity.'],
    ['CY:CY', 'Repeated controlled-Y on the same pair cancels to identity.'],
    ['CZ:CZ', 'Repeated controlled-Z on the same pair cancels to identity.'],
    ['Swap:Swap', 'Two SWAPs on the same pair cancel to identity.'],
    ['SWAP:SWAP', 'Two SWAPs on the same pair cancel to identity.'],
    ['S:Sdg', 'S followed by S† cancels to identity.'],
    ['Sdg:S', 'S† followed by S cancels to identity.'],
    ['T:Tdg', 'T followed by T† cancels to identity.'],
    ['Tdg:T', 'T† followed by T cancels to identity.'],
]);

function sortGates(gates = []) {
    return [...gates].sort((a, b) => (a.col - b.col) || (a.row - b.row) || a.gateId.localeCompare(b.gateId));
}

function gateTouchesQubit(gate, qubit) {
    return (gate.qubits || [gate.row]).includes(qubit);
}

function getGateQubits(gate) {
    return gate.qubits || [gate.row];
}

function gateKey(gate) {
    return `${gate.gateId}:${getGateQubits(gate).join(',')}`;
}

function isParameterized(gate) {
    return PARAM_GATES.has(gate.gateId);
}

function getPerQubitSequences(numQubits, gates) {
    return Array.from({ length: numQubits }, (_, qubit) => (
        sortGates(gates).filter((gate) => !BARRIER_GATES.has(gate.gateId) && gateTouchesQubit(gate, qubit))
    ));
}

function collectCancellationSuggestions(numQubits, gates) {
    const suggestions = [];
    const sequences = getPerQubitSequences(numQubits, gates);

    sequences.forEach((sequence, qubit) => {
        for (let index = 0; index < sequence.length - 1; index += 1) {
            const current = sequence[index];
            const next = sequence[index + 1];
            if (current.id === next.id) continue;
            if (current.col === next.col) continue;
            if (gateKey(current) !== gateKey(next) && !CANCELLING_PAIRS.has(`${current.gateId}:${next.gateId}`)) continue;

            const description = CANCELLING_PAIRS.get(`${current.gateId}:${next.gateId}`) || CANCELLING_PAIRS.get(`${current.gateId}:${current.gateId}`);
            if (!description) continue;

            const existing = suggestions.find((entry) => entry.gateIds.includes(current.id) || entry.gateIds.includes(next.id));
            if (existing) continue;

            suggestions.push({
                id: `cancel-${current.id}-${next.id}`,
                type: 'cancel_pair',
                priority: 'high',
                gateIds: [current.id, next.id],
                label: `Remove redundant ${current.gateId} pair on ${formatQubitLabel(qubit)}`,
                detail: description,
            });
        }
    });

    return suggestions;
}

function detectMeasuredThenMutated(numQubits, gates) {
    const warnings = [];
    for (let qubit = 0; qubit < numQubits; qubit += 1) {
        const sequence = sortGates(gates).filter((gate) => gateTouchesQubit(gate, qubit));
        const measurementIndex = sequence.findIndex((gate) => MEASUREMENT_GATES.has(gate.gateId));
        if (measurementIndex < 0) continue;

        const trailingQuantumGate = sequence.slice(measurementIndex + 1).find((gate) => !MEASUREMENT_GATES.has(gate.gateId) && gate.gateId !== 'Reset' && !BARRIER_GATES.has(gate.gateId));
        if (trailingQuantumGate) {
            warnings.push({
                id: `measure-order-${qubit}-${trailingQuantumGate.id}`,
                severity: 'high',
                title: `Quantum operation after measurement on ${formatQubitLabel(qubit)}`,
                detail: `${trailingQuantumGate.gateId} appears after measurement on the same wire. This breaks the usual state evolution assumptions.`,
            });
        }
    }
    return warnings;
}

function detectRepeatedMeasurements(numQubits, gates) {
    const warnings = [];
    for (let qubit = 0; qubit < numQubits; qubit += 1) {
        const measurements = sortGates(gates).filter((gate) => MEASUREMENT_GATES.has(gate.gateId) && gateTouchesQubit(gate, qubit));
        if (measurements.length > 1) {
            warnings.push({
                id: `repeat-measure-${qubit}`,
                severity: 'medium',
                title: `${formatQubitLabel(qubit)} is measured multiple times`,
                detail: `Detected ${measurements.length} measurements on the same wire. Add resets or collapse-aware logic if that is intentional.`,
            });
        }
    }
    return warnings;
}

function detectUnusedQubits(qubits = [], gates = []) {
    return qubits
        .map((qubit, index) => ({ qubit, index }))
        .filter(({ index }) => !gates.some((gate) => gateTouchesQubit(gate, index)))
        .map(({ qubit, index }) => ({
            id: `unused-${index}`,
            severity: 'low',
            title: `${qubit?.label || formatQubitLabel(index)} is idle`,
            detail: 'This wire has no gates yet. Remove it, repurpose it as ancilla, or keep it reserved intentionally.',
        }));
}

function detectDepthPressure(metrics) {
    if (metrics.depth <= Math.max(6, metrics.numQubits * 3)) return [];
    return [{
        id: 'depth-pressure',
        severity: 'medium',
        title: 'Circuit depth is climbing quickly',
        detail: `Depth ${metrics.depth} is high relative to ${metrics.numQubits} qubits. Consider cancellation or decomposition review before running on noisy targets.`,
    }];
}

function detectPatterns(numQubits, gates) {
    const sorted = sortGates(gates);
    const patterns = [];
    const hasBell = sorted.some((gate, index) => (
        gate.gateId === 'H'
        && gate.row === 0
        && sorted[index + 1]?.gateId === 'CX'
        && sorted[index + 1]?.qubits?.join(',') === '0,1'
    ));
    if (hasBell) {
        patterns.push({ id: 'bell', label: 'Bell-state preparation motif', confidence: 0.95 });
    }

    const leadingH = sorted.filter((gate) => gate.gateId === 'H' && gate.col === 0).length;
    if (leadingH === numQubits && numQubits > 1) {
        patterns.push({ id: 'superposition', label: 'Layered superposition opening', confidence: 0.87 });
    }

    const ghzLike = sorted.filter((gate) => gate.gateId === 'CX' && gate.qubits?.[0] === 0).length >= Math.max(1, numQubits - 1);
    if (ghzLike && sorted.some((gate) => gate.gateId === 'H' && gate.row === 0)) {
        patterns.push({ id: 'ghz', label: 'GHZ-style entanglement chain', confidence: 0.89 });
    }

    return patterns;
}

function buildVerificationChecks(metrics, warnings) {
    const failingMeasurementOrder = warnings.some((warning) => warning.id.startsWith('measure-order'));
    const repeatedMeasurements = warnings.some((warning) => warning.id.startsWith('repeat-measure'));
    return [
        {
            id: 'verifier-structure',
            status: failingMeasurementOrder ? 'fail' : 'pass',
            label: 'Measurement ordering',
            detail: failingMeasurementOrder
                ? 'At least one measured qubit is acted on again later.'
                : 'No post-measurement quantum operations were detected.',
        },
        {
            id: 'verifier-readout',
            status: repeatedMeasurements ? 'warn' : 'pass',
            label: 'Readout discipline',
            detail: repeatedMeasurements
                ? 'Repeated measurements were found on one or more qubits.'
                : 'Each qubit is measured at most once.',
        },
        {
            id: 'verifier-depth',
            status: metrics.depth > Math.max(8, metrics.numQubits * 4) ? 'warn' : 'pass',
            label: 'Depth budget',
            detail: `Estimated logical depth is ${metrics.depth}.`,
        },
    ];
}

function buildSmartSuggestions(numQubits, gates) {
    const suggestions = [];
    const sorted = sortGates(gates);
    const lastGate = sorted[sorted.length - 1] || null;

    if (numQubits >= 2 && lastGate?.gateId === 'H' && lastGate.row === 0 && !sorted.some((gate) => gate.gateId === 'CX' && gate.qubits?.join(',') === '0,1')) {
        suggestions.push({
            id: 'smart-bell',
            type: 'complete_bell',
            priority: 'medium',
            label: 'Complete a Bell pair',
            detail: 'You placed H on q[0]. Add CX from q[0] to q[1] to finish the canonical Bell-state pattern.',
        });
    }

    const measuredQubits = new Set(sorted.filter((gate) => MEASUREMENT_GATES.has(gate.gateId)).flatMap((gate) => getGateQubits(gate)));
    if (sorted.length > 0 && measuredQubits.size < numQubits) {
        suggestions.push({
            id: 'smart-measure-all',
            type: 'measure_all',
            priority: 'low',
            label: 'Measure remaining qubits',
            detail: 'Some wires are never measured. Add readout gates if this circuit is intended for sampling or export.',
        });
    }

    return suggestions;
}

function computeMetrics(numQubits, gates) {
    const sorted = sortGates(gates).filter((gate) => !BARRIER_GATES.has(gate.gateId));
    const occupiedCols = new Set(sorted.map((gate) => gate.col));
    const twoQubit = sorted.filter((gate) => TWO_QUBIT_GATES.has(gate.gateId)).length;
    const threePlusQubit = sorted.filter((gate) => THREE_QUBIT_GATES.has(gate.gateId) || getGateQubits(gate).length >= 3).length;
    const measurementCount = sorted.filter((gate) => MEASUREMENT_GATES.has(gate.gateId)).length;
    const parameterized = sorted.filter(isParameterized).length;
    const singleQubit = sorted.length - twoQubit - threePlusQubit;
    const tGateCount = sorted.filter((gate) => gate.gateId === 'T' || gate.gateId === 'Tdg').length;
    const lastCol = sorted.length ? Math.max(...sorted.map((gate) => gate.col)) : 0;
    const perQubitLoad = Array.from({ length: numQubits }, (_, qubit) => (
        sorted.filter((gate) => gateTouchesQubit(gate, qubit)).length
    ));
    const busiestQubit = perQubitLoad.reduce((best, load, qubit) => (load > best.load ? { qubit, load } : best), { qubit: 0, load: 0 });

    return {
        totalGates: sorted.length,
        depth: sorted.length ? lastCol + 1 : 0,
        occupiedColumns: occupiedCols.size,
        singleQubit,
        twoQubit,
        threePlusQubit,
        measurements: measurementCount,
        parameterized,
        numQubits,
        busiestQubit,
        entanglingRatio: sorted.length ? Number((twoQubit / sorted.length).toFixed(2)) : 0,
        tGateCount,
    };
}

export function analyzeCircuit({ numQubits = 0, qubits = [], gates = [] }) {
    const metrics = computeMetrics(numQubits, gates);
    const warnings = [
        ...detectMeasuredThenMutated(numQubits, gates),
        ...detectRepeatedMeasurements(numQubits, gates),
        ...detectUnusedQubits(qubits, gates),
        ...detectDepthPressure(metrics),
    ];
    const optimizationSuggestions = collectCancellationSuggestions(numQubits, gates);
    const smartSuggestions = buildSmartSuggestions(numQubits, gates);
    const patterns = detectPatterns(numQubits, gates);
    const verification = buildVerificationChecks(metrics, warnings);

    return {
        metrics,
        warnings,
        patterns,
        suggestions: [...optimizationSuggestions, ...smartSuggestions],
        verification,
    };
}

export function formatQubitLabel(index) {
    return `q[${index}]`;
}

function formatComplex([re, im]) {
    const rePart = Number(re.toFixed(4));
    const imPart = Number(im.toFixed(4));
    if (Math.abs(imPart) < 1e-8) return `${rePart}`;
    if (Math.abs(rePart) < 1e-8) return `${imPart}i`;
    const sign = imPart >= 0 ? '+' : '-';
    return `${rePart} ${sign} ${Math.abs(imPart)}i`;
}

function getGateDefinition(gateId, params = {}) {
    if (gateId === 'Rx' || gateId === 'RX') return Rx(params.theta ?? 0);
    if (gateId === 'Ry' || gateId === 'RY') return Ry(params.theta ?? 0);
    if (gateId === 'Rz' || gateId === 'RZ') return Rz(params.theta ?? 0);
    if (gateId === 'P') return P(params.lambda ?? 0);
    if (gateId === 'U') return U(params.theta ?? 0, params.phi ?? 0, params.lambda ?? 0);
    if (gateId === 'CRx') return CRx(params.theta ?? 0);
    if (gateId === 'CRy') return CRy(params.theta ?? 0);
    if (gateId === 'CRz') return CRz(params.theta ?? 0);
    if (gateId === 'RXX') return RXX(params.theta ?? 0);
    if (gateId === 'RZZ') return RZZ(params.theta ?? 0);
    return GATE_MATRICES[gateId] || null;
}

export function getGateMatrixPreview(gateId, params = {}) {
    const definition = getGateDefinition(gateId, params);
    if (!definition?.matrix) {
        return {
            title: `${gateId} matrix preview unavailable`,
            lines: ['This gate is non-unitary or is handled structurally in the engine.'],
        };
    }

    const size = Math.sqrt(definition.matrix.length);
    const lines = [];
    for (let row = 0; row < size; row += 1) {
        const slice = definition.matrix.slice(row * size, row * size + size).map(formatComplex);
        lines.push(`[ ${slice.join(' , ')} ]`);
    }

    return {
        title: `${gateId} ${size}x${size} matrix`,
        lines,
    };
}

export function describeBlochEffect(gate) {
    switch (gate.gateId) {
        case 'H':
            return 'Hadamard rotates the Z-basis poles onto the X-axis, mapping |0⟩ to |+⟩ and |1⟩ to |−⟩.';
        case 'X':
            return 'Pauli-X flips the Bloch vector through the X axis, swapping |0⟩ and |1⟩.';
        case 'Y':
            return 'Pauli-Y rotates the state by π around the Y axis, flipping both amplitude orientation and phase sign.';
        case 'Z':
            return 'Pauli-Z rotates phase by π around the Z axis, leaving measurement probabilities unchanged in the computational basis.';
        case 'Rx':
        case 'RX':
            return `Rx rotates the Bloch vector around X by ${Number((gate.params?.theta ?? 0).toFixed(3))} radians.`;
        case 'Ry':
        case 'RY':
            return `Ry rotates the Bloch vector around Y by ${Number((gate.params?.theta ?? 0).toFixed(3))} radians.`;
        case 'Rz':
        case 'RZ':
            return `Rz rotates the Bloch vector around Z by ${Number((gate.params?.theta ?? 0).toFixed(3))} radians.`;
        case 'P':
            return 'Phase gate applies a Z-axis phase rotation without changing basis-state probabilities.';
        default:
            if (getGateQubits(gate).length > 1) {
                return `${gate.gateId} is multi-qubit. Inspect entanglement and relative phase flow rather than a single Bloch sphere.`;
            }
            return `${gate.gateId} changes the single-qubit state; inspect the Bloch sphere to confirm orientation and phase.`;
    }
}

export function getControlledVariant(gate, numQubits) {
    const mapping = {
        X: 'CX',
        Y: 'CY',
        Z: 'CZ',
        H: 'CH',
        Rx: 'CRx',
        Ry: 'CRy',
        Rz: 'CRz',
    };

    const nextGateId = mapping[gate.gateId];
    if (!nextGateId) {
        return { ok: false, error: `${gate.gateId} does not have a controlled variant in the current builder.` };
    }

    const target = gate.row;
    const preferred = target > 0 ? target - 1 : target + 1;
    if (preferred < 0 || preferred >= numQubits) {
        return { ok: false, error: 'No spare qubit is available for a control line.' };
    }

    return {
        ok: true,
        gateId: nextGateId,
        qubits: [preferred, target],
        params: { ...gate.params },
    };
}

export function decomposeGate(gate) {
    const qubits = getGateQubits(gate);
    if (gate.gateId === 'CZ' && qubits.length === 2) {
        return {
            ok: true,
            gates: [
                { gateId: 'H', qubits: [qubits[1]], row: qubits[1], colOffset: 0, params: {} },
                { gateId: 'CX', qubits, row: qubits[0], colOffset: 1, params: {} },
                { gateId: 'H', qubits: [qubits[1]], row: qubits[1], colOffset: 2, params: {} },
            ],
            label: 'Decomposed CZ into H-CX-H.',
        };
    }

    if ((gate.gateId === 'Swap' || gate.gateId === 'SWAP') && qubits.length === 2) {
        return {
            ok: true,
            gates: [
                { gateId: 'CX', qubits, row: qubits[0], colOffset: 0, params: {} },
                { gateId: 'CX', qubits: [qubits[1], qubits[0]], row: qubits[1], colOffset: 1, params: {} },
                { gateId: 'CX', qubits, row: qubits[0], colOffset: 2, params: {} },
            ],
            label: 'Decomposed SWAP into three CNOTs.',
        };
    }

    if (gate.gateId === 'CH' && qubits.length === 2) {
        return {
            ok: true,
            gates: [
                { gateId: 'Ry', qubits: [qubits[1]], row: qubits[1], colOffset: 0, params: { theta: Math.PI / 4 } },
                { gateId: 'CX', qubits, row: qubits[0], colOffset: 1, params: {} },
                { gateId: 'Ry', qubits: [qubits[1]], row: qubits[1], colOffset: 2, params: { theta: -Math.PI / 4 } },
            ],
            label: 'Decomposed CH into a simple Ry-CX-Ry sequence.',
        };
    }

    return { ok: false, error: `${gate.gateId} does not have a built-in decomposition recipe yet.` };
}

export function applySuggestionToCircuit(circuit, suggestion) {
    if (suggestion.type === 'cancel_pair') {
        return {
            ...circuit,
            gates: circuit.gates.filter((gate) => !suggestion.gateIds.includes(gate.id)),
        };
    }

    if (suggestion.type === 'complete_bell') {
        const maxCol = circuit.gates.length ? Math.max(...circuit.gates.map((gate) => gate.col)) : 0;
        return {
            ...circuit,
            gates: [...circuit.gates, { gateId: 'CX', col: maxCol + 1, qubits: [0, 1], params: {} }],
        };
    }

    if (suggestion.type === 'measure_all') {
        const measured = new Set(circuit.gates.filter((gate) => MEASUREMENT_GATES.has(gate.gateId)).flatMap((gate) => getGateQubits(gate)));
        const maxCol = circuit.gates.length ? Math.max(...circuit.gates.map((gate) => gate.col)) : 0;
        const additions = Array.from({ length: circuit.numQubits }, (_, qubit) => qubit)
            .filter((qubit) => !measured.has(qubit))
            .map((qubit) => ({ gateId: 'M', col: maxCol + 1, qubits: [qubit], params: {} }));
        return {
            ...circuit,
            gates: [...circuit.gates, ...additions],
        };
    }

    return circuit;
}