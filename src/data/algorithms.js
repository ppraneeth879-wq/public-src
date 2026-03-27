const algorithms = [
  {
    id: 'grovers-search',
    name: "Grover's Search Algorithm",
    category: 'Search',
    subcategory: 'Unstructured Search',
    difficulty: 'Intermediate',
    qubitCount: 4,
    gateDepth: 8,
    gateCount: 14,
    year: 1996,
    author: 'Lov Grover',
    shortDescription:
      'Searches an unsorted database quadratically faster than classical algorithms.',
    longDescription:
      "Grover's algorithm provides a quadratic speedup for searching an unstructured search space. It prepares a superposition, applies an oracle-like phase marking step, and then uses diffusion to amplify the target amplitude.",
    steps: [
      {
        stepNumber: 1,
        title: 'Initialize superposition',
        description: 'Apply Hadamard gates across all qubits.',
        gatesInvolved: ['H'],
      },
      {
        stepNumber: 2,
        title: 'Oracle-style marking',
        description: 'Use phase inversion logic to mark the target subspace.',
        gatesInvolved: ['X', 'CZ'],
      },
      {
        stepNumber: 3,
        title: 'Diffusion',
        description: 'Reflect amplitudes about the mean.',
        gatesInvolved: ['H', 'X', 'CCX'],
      },
      {
        stepNumber: 4,
        title: 'Measure',
        description: 'Read out the amplified state.',
        gatesInvolved: ['M'],
      },
    ],
    complexity: {
      classical: 'O(N)',
      quantum: 'O(√N)',
      speedup: 'Quadratic',
      spaceClassical: 'O(1)',
      spaceQuantum: 'O(log N)',
    },
    circuitData: {
      qubits: 4,
      gates: [
        { gate: 'H', qubit: 0, step: 0 },
        { gate: 'H', qubit: 1, step: 0 },
        { gate: 'H', qubit: 2, step: 0 },
        { gate: 'H', qubit: 3, step: 0 },

        { gate: 'X', qubit: 0, step: 1 },
        { gate: 'X', qubit: 1, step: 1 },
        { gate: 'CZ', qubits: [0, 3], step: 2 },
        { gate: 'X', qubit: 0, step: 3 },
        { gate: 'X', qubit: 1, step: 3 },

        { gate: 'H', qubit: 0, step: 4 },
        { gate: 'H', qubit: 1, step: 4 },
        { gate: 'H', qubit: 2, step: 4 },
        { gate: 'H', qubit: 3, step: 4 },

        { gate: 'M', qubit: 0, step: 5 },
        { gate: 'M', qubit: 1, step: 5 },
        { gate: 'M', qubit: 2, step: 5 },
        { gate: 'M', qubit: 3, step: 5 },
      ],
    },
    codeExamples: {
      qiskit: `from qiskit import QuantumCircuit

qc = QuantumCircuit(4, 4)
qc.h(range(4))
qc.cz(0, 3)
qc.h(range(4))
qc.measure(range(4), range(4))`,
      cirq: `import cirq

qubits = cirq.LineQubit.range(4)
circuit = cirq.Circuit()
circuit.append(cirq.H.on_each(*qubits))
circuit.append(cirq.CZ(qubits[0], qubits[3]))
circuit.append(cirq.measure(*qubits))`,
      openqasm: `OPENQASM 2.0;
include "qelib1.inc";
qreg q[4];
creg c[4];
h q[0];
h q[1];
h q[2];
h q[3];
cz q[0],q[3];
measure q -> c;`,
    },
    references: [
      {
        title: 'A Fast Quantum Mechanical Algorithm for Database Search',
        authors: 'Lov K. Grover',
        year: 1996,
        url: 'https://arxiv.org/abs/quant-ph/9605043',
        type: 'paper',
      },
    ],
    relatedAlgorithms: ['qaoa'],
    tags: ['search', 'oracle', 'amplitude-amplification', 'quadratic-speedup'],
    practicalApplications: [
      'Database search',
      'Optimization heuristics',
      'Constraint satisfaction',
    ],
  },

  {
    id: 'quantum-fourier-transform',
    name: 'Quantum Fourier Transform',
    category: 'Transforms',
    subcategory: 'Fourier Analysis',
    difficulty: 'Intermediate',
    qubitCount: 4,
    gateDepth: 8,
    gateCount: 12,
    year: 1994,
    author: 'Coppersmith',
    shortDescription:
      'Transforms amplitudes into the quantum frequency domain.',
    longDescription:
      'The Quantum Fourier Transform is a key primitive used in quantum phase estimation and period finding. This simplified library version uses supported gates to represent a compact transform-like structure.',
    steps: [
      {
        stepNumber: 1,
        title: 'Apply Hadamards',
        description: 'Spread amplitudes across the computational basis.',
        gatesInvolved: ['H'],
      },
      {
        stepNumber: 2,
        title: 'Apply phase structure',
        description: 'Introduce entangling phase relationships.',
        gatesInvolved: ['CZ', 'Z', 'S'],
      },
      {
        stepNumber: 3,
        title: 'Swap ordering',
        description: 'Reverse output ordering with swap operations.',
        gatesInvolved: ['Swap'],
      },
    ],
    complexity: {
      classical: 'O(N log N)',
      quantum: 'O(n²)',
      speedup: 'Structural',
      spaceClassical: 'O(N)',
      spaceQuantum: 'O(n)',
    },
    circuitData: {
      qubits: 4,
      gates: [
        { gate: 'H', qubit: 0, step: 0 },
        { gate: 'CZ', qubits: [0, 1], step: 1 },
        { gate: 'H', qubit: 1, step: 2 },
        { gate: 'CZ', qubits: [1, 2], step: 3 },
        { gate: 'H', qubit: 2, step: 4 },
        { gate: 'CZ', qubits: [2, 3], step: 5 },
        { gate: 'H', qubit: 3, step: 6 },
        { gate: 'Swap', qubits: [0, 3], step: 7 },
      ],
    },
    codeExamples: {
      qiskit: `from qiskit.circuit.library import QFT

qft = QFT(4)`,
      cirq: `import cirq
qubits = cirq.LineQubit.range(4)`,
      openqasm: `// QFT is often generated programmatically.`,
    },
    references: [
      {
        title: 'An Approximate Fourier Transform Useful in Quantum Factoring',
        authors: 'Coppersmith',
        year: 1994,
        url: 'https://arxiv.org/abs/quant-ph/9601018',
        type: 'paper',
      },
    ],
    relatedAlgorithms: ['phase-estimation', 'shors-algorithm'],
    tags: ['qft', 'transform', 'frequency', 'phase'],
    practicalApplications: [
      'Period finding',
      'Phase estimation',
      'Signal analysis',
    ],
  },

  {
    id: 'deutsch-jozsa',
    name: 'Deutsch-Jozsa Algorithm',
    category: 'Oracle Problems',
    subcategory: 'Promise Problems',
    difficulty: 'Beginner',
    qubitCount: 3,
    gateDepth: 5,
    gateCount: 9,
    year: 1992,
    author: 'Deutsch and Jozsa',
    shortDescription:
      'Determines whether a function is constant or balanced with a single oracle query.',
    longDescription:
      'Deutsch-Jozsa is an early quantum algorithm demonstrating quantum query advantage. It uses interference to identify whether a hidden function is constant or balanced.',
    steps: [
      {
        stepNumber: 1,
        title: 'Prepare ancilla',
        description: 'Set the final qubit to |1⟩.',
        gatesInvolved: ['X'],
      },
      {
        stepNumber: 2,
        title: 'Apply Hadamards',
        description: 'Create superposition and phase kickback structure.',
        gatesInvolved: ['H'],
      },
      {
        stepNumber: 3,
        title: 'Apply oracle model',
        description: 'Use supported entangling gates to represent a balanced oracle.',
        gatesInvolved: ['CX'],
      },
      {
        stepNumber: 4,
        title: 'Interfere and measure',
        description: 'Measure the work register.',
        gatesInvolved: ['H', 'M'],
      },
    ],
    complexity: {
      classical: 'O(2^(n-1)+1)',
      quantum: 'O(1)',
      speedup: 'Exponential query advantage',
      spaceClassical: 'O(1)',
      spaceQuantum: 'O(n)',
    },
    circuitData: {
      qubits: 3,
      gates: [
        { gate: 'X', qubit: 2, step: 0 },
        { gate: 'H', qubit: 0, step: 1 },
        { gate: 'H', qubit: 1, step: 1 },
        { gate: 'H', qubit: 2, step: 1 },
        { gate: 'CX', qubits: [0, 2], step: 2 },
        { gate: 'CX', qubits: [1, 2], step: 2 },
        { gate: 'H', qubit: 0, step: 3 },
        { gate: 'H', qubit: 1, step: 3 },
        { gate: 'M', qubit: 0, step: 4 },
        { gate: 'M', qubit: 1, step: 4 },
      ],
    },
    codeExamples: {
      qiskit: `from qiskit import QuantumCircuit

qc = QuantumCircuit(3, 2)
qc.x(2)
qc.h([0,1,2])
qc.cx(0,2)
qc.cx(1,2)
qc.h([0,1])
qc.measure([0,1],[0,1])`,
      cirq: `import cirq`,
      openqasm: `// Simplified Deutsch-Jozsa example`,
    },
    references: [
      {
        title: 'Rapid Solution of Problems by Quantum Computation',
        authors: 'Deutsch and Jozsa',
        year: 1992,
        url: 'https://royalsocietypublishing.org/doi/10.1098/rspa.1992.0167',
        type: 'paper',
      },
    ],
    relatedAlgorithms: ['bernstein-vazirani'],
    tags: ['oracle', 'interference', 'query-complexity'],
    practicalApplications: [
      'Teaching interference',
      'Oracle analysis',
      'Quantum query theory',
    ],
  },

  {
    id: 'bernstein-vazirani',
    name: 'Bernstein-Vazirani Algorithm',
    category: 'Oracle Problems',
    subcategory: 'Hidden String',
    difficulty: 'Beginner',
    qubitCount: 4,
    gateDepth: 5,
    gateCount: 10,
    year: 1993,
    author: 'Bernstein and Vazirani',
    shortDescription:
      'Finds a hidden bit string with a single oracle query.',
    longDescription:
      'Bernstein-Vazirani extracts a hidden linear bit string using one quantum query, demonstrating a clean phase-kickback based quantum advantage.',
    steps: [
      {
        stepNumber: 1,
        title: 'Prepare ancilla',
        description: 'Initialize the ancilla in |1⟩ and create superposition.',
        gatesInvolved: ['X', 'H'],
      },
      {
        stepNumber: 2,
        title: 'Apply hidden string oracle',
        description: 'Represent oracle action with selective controlled-NOT operations.',
        gatesInvolved: ['CX'],
      },
      {
        stepNumber: 3,
        title: 'Decode',
        description: 'Use Hadamards to reveal the hidden string.',
        gatesInvolved: ['H', 'M'],
      },
    ],
    complexity: {
      classical: 'O(n)',
      quantum: 'O(1)',
      speedup: 'Query advantage',
      spaceClassical: 'O(1)',
      spaceQuantum: 'O(n)',
    },
    circuitData: {
      qubits: 4,
      gates: [
        { gate: 'X', qubit: 3, step: 0 },
        { gate: 'H', qubit: 0, step: 1 },
        { gate: 'H', qubit: 1, step: 1 },
        { gate: 'H', qubit: 2, step: 1 },
        { gate: 'H', qubit: 3, step: 1 },
        { gate: 'CX', qubits: [0, 3], step: 2 },
        { gate: 'CX', qubits: [2, 3], step: 2 },
        { gate: 'H', qubit: 0, step: 3 },
        { gate: 'H', qubit: 1, step: 3 },
        { gate: 'H', qubit: 2, step: 3 },
        { gate: 'M', qubit: 0, step: 4 },
        { gate: 'M', qubit: 1, step: 4 },
        { gate: 'M', qubit: 2, step: 4 },
      ],
    },
    codeExamples: {
      qiskit: `from qiskit import QuantumCircuit`,
      cirq: `import cirq`,
      openqasm: `// Simplified BV example`,
    },
    references: [
      {
        title: 'Quantum Complexity Theory',
        authors: 'Bernstein and Vazirani',
        year: 1993,
        url: 'https://epubs.siam.org/doi/10.1137/S0097539796300921',
        type: 'paper',
      },
    ],
    relatedAlgorithms: ['deutsch-jozsa'],
    tags: ['hidden-string', 'oracle', 'phase-kickback'],
    practicalApplications: [
      'Pattern extraction',
      'Quantum learning',
      'Education',
    ],
  },

  {
    id: 'phase-estimation',
    name: 'Quantum Phase Estimation',
    category: 'Estimation',
    subcategory: 'Eigenphase Estimation',
    difficulty: 'Advanced',
    qubitCount: 4,
    gateDepth: 8,
    gateCount: 12,
    year: 1995,
    author: 'Kitaev and others',
    shortDescription:
      'Estimates eigenphases of unitary operators.',
    longDescription:
      'Quantum Phase Estimation is one of the foundational subroutines in quantum computing, underlying algorithms such as Shor’s factoring and many quantum simulation methods.',
    steps: [
      {
        stepNumber: 1,
        title: 'Prepare counting qubits',
        description: 'Apply Hadamards to the control register.',
        gatesInvolved: ['H'],
      },
      {
        stepNumber: 2,
        title: 'Apply controlled phase structure',
        description: 'Use controlled gates to encode phase information.',
        gatesInvolved: ['CZ'],
      },
      {
        stepNumber: 3,
        title: 'Decode and measure',
        description: 'Apply transform-like interference and measure.',
        gatesInvolved: ['H', 'M'],
      },
    ],
    complexity: {
      classical: 'Problem dependent',
      quantum: 'Polynomial',
      speedup: 'Foundational subroutine',
      spaceClassical: 'Problem dependent',
      spaceQuantum: 'Polynomial',
    },
    circuitData: {
      qubits: 4,
      gates: [
        { gate: 'H', qubit: 0, step: 0 },
        { gate: 'H', qubit: 1, step: 0 },
        { gate: 'H', qubit: 2, step: 0 },
        { gate: 'CZ', qubits: [0, 3], step: 1 },
        { gate: 'CZ', qubits: [1, 3], step: 2 },
        { gate: 'CZ', qubits: [2, 3], step: 3 },
        { gate: 'H', qubit: 2, step: 4 },
        { gate: 'H', qubit: 1, step: 5 },
        { gate: 'H', qubit: 0, step: 6 },
        { gate: 'M', qubit: 0, step: 7 },
        { gate: 'M', qubit: 1, step: 7 },
        { gate: 'M', qubit: 2, step: 7 },
      ],
    },
    codeExamples: {
      qiskit: `from qiskit import QuantumCircuit`,
      cirq: `import cirq`,
      openqasm: `// Simplified QPE example`,
    },
    references: [
      {
        title: 'Quantum Measurements and the Abelian Stabilizer Problem',
        authors: 'Kitaev',
        year: 1995,
        url: 'https://arxiv.org/abs/quant-ph/9511026',
        type: 'paper',
      },
    ],
    relatedAlgorithms: ['quantum-fourier-transform', 'shors-algorithm'],
    tags: ['phase-estimation', 'eigenvalue', 'phase'],
    practicalApplications: [
      'Quantum chemistry',
      'Eigenvalue estimation',
      'Simulation',
    ],
  },

  {
    id: 'shors-algorithm',
    name: "Shor's Algorithm",
    category: 'Cryptography',
    subcategory: 'Factoring',
    difficulty: 'Advanced',
    qubitCount: 5,
    gateDepth: 10,
    gateCount: 16,
    year: 1994,
    author: 'Peter Shor',
    shortDescription:
      'Factors integers exponentially faster than the best known classical methods for large inputs.',
    longDescription:
      'Shor’s algorithm combines modular arithmetic and phase estimation to efficiently solve integer factoring. It is one of the most important quantum algorithms because of its impact on cryptography.',
    steps: [
      {
        stepNumber: 1,
        title: 'Prepare superposition',
        description: 'Use Hadamards to prepare the period-finding register.',
        gatesInvolved: ['H'],
      },
      {
        stepNumber: 2,
        title: 'Entangle period information',
        description: 'Represent modular period structure with supported controlled phase interactions.',
        gatesInvolved: ['CZ', 'CX'],
      },
      {
        stepNumber: 3,
        title: 'Measure',
        description: 'Read out the period information after interference.',
        gatesInvolved: ['M'],
      },
    ],
    complexity: {
      classical: 'Sub-exponential',
      quantum: 'Polynomial',
      speedup: 'Exponential',
      spaceClassical: 'Polynomial',
      spaceQuantum: 'Polynomial',
    },
    circuitData: {
      qubits: 5,
      gates: [
        { gate: 'H', qubit: 0, step: 0 },
        { gate: 'H', qubit: 1, step: 0 },
        { gate: 'H', qubit: 2, step: 0 },
        { gate: 'CZ', qubits: [0, 4], step: 1 },
        { gate: 'CZ', qubits: [1, 4], step: 2 },
        { gate: 'CX', qubits: [2, 4], step: 3 },
        { gate: 'H', qubit: 2, step: 4 },
        { gate: 'H', qubit: 1, step: 5 },
        { gate: 'H', qubit: 0, step: 6 },
        { gate: 'M', qubit: 0, step: 7 },
        { gate: 'M', qubit: 1, step: 7 },
        { gate: 'M', qubit: 2, step: 7 },
      ],
    },
    codeExamples: {
      qiskit: `from qiskit.algorithms import Shor`,
      cirq: `import cirq`,
      openqasm: `// Simplified Shor example`,
    },
    references: [
      {
        title: 'Algorithms for Quantum Computation: Discrete Logarithms and Factoring',
        authors: 'Peter Shor',
        year: 1994,
        url: 'https://arxiv.org/abs/quant-ph/9508027',
        type: 'paper',
      },
    ],
    relatedAlgorithms: ['phase-estimation', 'quantum-fourier-transform'],
    tags: ['factoring', 'cryptography', 'period-finding', 'rsa'],
    practicalApplications: [
      'Factoring',
      'Cryptanalysis',
      'Cryptographic risk analysis',
    ],
  },

  {
    id: 'quantum-teleportation',
    name: 'Quantum Teleportation',
    category: 'Communication',
    subcategory: 'State Transfer',
    difficulty: 'Beginner',
    qubitCount: 3,
    gateDepth: 7,
    gateCount: 9,
    year: 1993,
    author: 'Bennett et al.',
    shortDescription:
      'Transfers an unknown quantum state using entanglement and classical communication.',
    longDescription:
      'Quantum teleportation transfers quantum state information from one qubit to another using a Bell pair and classical correction. It is a foundational protocol in quantum communication.',
    steps: [
      {
        stepNumber: 1,
        title: 'Create Bell pair',
        description: 'Prepare entanglement between sender and receiver.',
        gatesInvolved: ['H', 'CX'],
      },
      {
        stepNumber: 2,
        title: 'Bell measurement',
        description: 'Entangle the unknown state and measure.',
        gatesInvolved: ['CX', 'H', 'M'],
      },
      {
        stepNumber: 3,
        title: 'Correct receiver',
        description: 'Apply X/Z corrections based on classical bits.',
        gatesInvolved: ['X', 'Z'],
      },
    ],
    complexity: {
      classical: 'Not applicable',
      quantum: 'Constant depth primitive',
      speedup: 'Communication primitive',
      spaceClassical: 'N/A',
      spaceQuantum: 'O(1)',
    },
    circuitData: {
      qubits: 3,
      gates: [
        { gate: 'H', qubit: 1, step: 0 },
        { gate: 'CX', qubits: [1, 2], step: 1 },
        { gate: 'CX', qubits: [0, 1], step: 2 },
        { gate: 'H', qubit: 0, step: 3 },
        { gate: 'M', qubit: 0, step: 4 },
        { gate: 'M', qubit: 1, step: 4 },
        { gate: 'X', qubit: 2, step: 5 },
        { gate: 'Z', qubit: 2, step: 6 },
      ],
    },
    codeExamples: {
      qiskit: `from qiskit import QuantumCircuit`,
      cirq: `import cirq`,
      openqasm: `// Simplified teleportation example`,
    },
    references: [
      {
        title: 'Teleporting an Unknown Quantum State via Dual Classical and Einstein-Podolsky-Rosen Channels',
        authors: 'Bennett et al.',
        year: 1993,
        url: 'https://journals.aps.org/prl/abstract/10.1103/PhysRevLett.70.1895',
        type: 'paper',
      },
    ],
    relatedAlgorithms: [],
    tags: ['teleportation', 'entanglement', 'communication', 'bell-pair'],
    practicalApplications: [
      'Quantum networking',
      'State transfer',
      'Distributed protocols',
    ],
  },

  {
    id: 'vqe',
    name: 'Variational Quantum Eigensolver',
    category: 'Optimization',
    subcategory: 'Hybrid Quantum-Classical',
    difficulty: 'Advanced',
    qubitCount: 4,
    gateDepth: 8,
    gateCount: 12,
    year: 2014,
    author: 'Peruzzo et al.',
    shortDescription:
      'Uses a hybrid loop to estimate low-energy eigenstates of Hamiltonians.',
    longDescription:
      'VQE is a hybrid quantum-classical algorithm for estimating low-energy states of Hamiltonians. It is important for near-term quantum chemistry and optimization workflows.',
    steps: [
      {
        stepNumber: 1,
        title: 'Prepare ansatz',
        description: 'Use parameterized single-qubit rotations.',
        gatesInvolved: ['RY', 'RZ'],
      },
      {
        stepNumber: 2,
        title: 'Entangle qubits',
        description: 'Apply entangling gates.',
        gatesInvolved: ['CX'],
      },
      {
        stepNumber: 3,
        title: 'Measure',
        description: 'Estimate the expectation value for optimization.',
        gatesInvolved: ['M'],
      },
    ],
    complexity: {
      classical: 'Problem dependent',
      quantum: 'Hybrid / iterative',
      speedup: 'Heuristic / practical',
      spaceClassical: 'Problem dependent',
      spaceQuantum: 'Polynomial',
    },
    circuitData: {
      qubits: 4,
      gates: [
        { gate: 'RY', qubit: 0, step: 0, params: { theta: 'θ0' } },
        { gate: 'RY', qubit: 1, step: 0, params: { theta: 'θ1' } },
        { gate: 'RZ', qubit: 0, step: 1, params: { theta: 'φ0' } },
        { gate: 'RZ', qubit: 1, step: 1, params: { theta: 'φ1' } },
        { gate: 'CX', qubits: [0, 1], step: 2 },
        { gate: 'RY', qubit: 2, step: 3, params: { theta: 'θ2' } },
        { gate: 'CX', qubits: [1, 2], step: 4 },
        { gate: 'M', qubit: 0, step: 5 },
        { gate: 'M', qubit: 1, step: 5 },
        { gate: 'M', qubit: 2, step: 5 },
      ],
    },
    codeExamples: {
      qiskit: `from qiskit_algorithms import VQE`,
      cirq: `import cirq`,
      openqasm: `// VQE circuits are often generated dynamically`,
    },
    references: [
      {
        title: 'A Variational Eigenvalue Solver on a Photonic Quantum Processor',
        authors: 'Peruzzo et al.',
        year: 2014,
        url: 'https://www.nature.com/articles/ncomms5213',
        type: 'paper',
      },
    ],
    relatedAlgorithms: ['qaoa'],
    tags: ['vqe', 'quantum-chemistry', 'hybrid', 'variational'],
    practicalApplications: [
      'Quantum chemistry',
      'Ground-state search',
      'Materials simulation',
    ],
  },

  {
    id: 'qaoa',
    name: 'Quantum Approximate Optimization Algorithm',
    category: 'Optimization',
    subcategory: 'Approximation',
    difficulty: 'Advanced',
    qubitCount: 4,
    gateDepth: 8,
    gateCount: 12,
    year: 2014,
    author: 'Farhi et al.',
    shortDescription:
      'Alternates cost and mixer unitaries to approximately solve combinatorial optimization problems.',
    longDescription:
      'QAOA is a variational optimization algorithm that alternates problem-specific and mixer layers. It is one of the flagship NISQ-era algorithms.',
    steps: [
      {
        stepNumber: 1,
        title: 'Initialize superposition',
        description: 'Apply Hadamards to all qubits.',
        gatesInvolved: ['H'],
      },
      {
        stepNumber: 2,
        title: 'Apply cost unitary',
        description: 'Use phase-like operations to encode the cost function.',
        gatesInvolved: ['RZZ', 'RZ'],
      },
      {
        stepNumber: 3,
        title: 'Apply mixer',
        description: 'Apply X rotations to encourage exploration.',
        gatesInvolved: ['RX'],
      },
      {
        stepNumber: 4,
        title: 'Measure and optimize',
        description: 'Estimate cost and update angles classically.',
        gatesInvolved: ['M'],
      },
    ],
    complexity: {
      classical: 'NP-hard target class',
      quantum: 'Hybrid / heuristic',
      speedup: 'Problem dependent',
      spaceClassical: 'Problem dependent',
      spaceQuantum: 'Polynomial',
    },
    circuitData: {
      qubits: 4,
      gates: [
        { gate: 'H', qubit: 0, step: 0 },
        { gate: 'H', qubit: 1, step: 0 },
        { gate: 'H', qubit: 2, step: 0 },
        { gate: 'H', qubit: 3, step: 0 },
        { gate: 'RZZ', qubits: [0, 1], step: 1, params: { theta: 'γ' } },
        { gate: 'RZZ', qubits: [2, 3], step: 2, params: { theta: 'γ' } },
        { gate: 'RX', qubit: 0, step: 3, params: { theta: 'β' } },
        { gate: 'RX', qubit: 1, step: 3, params: { theta: 'β' } },
        { gate: 'RX', qubit: 2, step: 3, params: { theta: 'β' } },
        { gate: 'RX', qubit: 3, step: 3, params: { theta: 'β' } },
        { gate: 'M', qubit: 0, step: 4 },
        { gate: 'M', qubit: 1, step: 4 },
        { gate: 'M', qubit: 2, step: 4 },
        { gate: 'M', qubit: 3, step: 4 },
      ],
    },
    codeExamples: {
      qiskit: `from qiskit_algorithms import QAOA`,
      cirq: `import cirq`,
      openqasm: `// QAOA circuits are parameterized`,
    },
    references: [
      {
        title: 'A Quantum Approximate Optimization Algorithm',
        authors: 'Farhi, Goldstone, Gutmann',
        year: 2014,
        url: 'https://arxiv.org/abs/1411.4028',
        type: 'paper',
      },
    ],
    relatedAlgorithms: ['vqe', 'grovers-search'],
    tags: ['qaoa', 'optimization', 'variational', 'maxcut', 'hybrid'],
    practicalApplications: [
      'MaxCut',
      'Scheduling',
      'Routing',
      'Approximate optimization',
    ],
  },
];

export default algorithms;