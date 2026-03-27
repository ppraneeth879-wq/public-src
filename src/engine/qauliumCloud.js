const DEFAULT_TEMPLATE_ID = 'bell-state-scan';

export const qauliumCloudTemplates = [
    {
        id: 'bell-state-scan',
        name: 'Bell State Scan',
        category: 'Starter',
        runtime: 'Statevector',
        summary: 'A compact entanglement workflow that verifies correlation drift across repeated shots.',
        tags: ['Entanglement', 'Validation'],
        code: [
            'OPENQASM 3.0;',
            'include "stdgates.inc";',
            '',
            'qubit[2] q;',
            'bit[2] c;',
            '',
            'h q[0];',
            'cx q[0], q[1];',
            'measure q -> c;',
        ].join('\n'),
        config: {
            shots: 1024,
            simulator: 'statevector',
            target: 'aws-sv1-compatible',
            queue: 'interactive',
            noiseModel: 'ideal',
            outputMode: 'counts',
            maxQubits: 24,
        },
    },
    {
        id: 'qaoa-portfolio',
        name: 'QAOA Portfolio Pass',
        category: 'Optimization',
        runtime: 'Batch',
        summary: 'Parameterized mixer-cost loop for cloud batch simulation with optimizer metadata.',
        tags: ['QAOA', 'Optimization'],
        code: [
            'from qiskit import QuantumCircuit',
            'from math import pi',
            '',
            'qc = QuantumCircuit(4, 4)',
            'for qubit in range(4):',
            '    qc.h(qubit)',
            '',
            'gamma = 0.82',
            'beta = 0.37',
            'qc.cx(0, 1)',
            'qc.rz(2 * gamma, 1)',
            'qc.cx(0, 1)',
            'qc.rx(2 * beta, 0)',
            'qc.rx(2 * beta, 1)',
            'qc.barrier()',
            'qc.measure(range(4), range(4))',
            'qc',
        ].join('\n'),
        config: {
            shots: 4096,
            simulator: 'tensor-network',
            target: 'aws-tn1-compatible',
            queue: 'priority',
            noiseModel: 'light-decoherence',
            outputMode: 'optimizer-report',
            maxQubits: 32,
        },
    },
    {
        id: 'vqe-h2',
        name: 'VQE H2 Estimation',
        category: 'Chemistry',
        runtime: 'Research',
        summary: 'A chemistry-flavored trial that emits energy traces, convergence logs, and state summaries.',
        tags: ['VQE', 'Chemistry'],
        code: [
            'import pennylane as qml',
            'from pennylane import numpy as np',
            '',
            'dev = qml.device("default.qubit", wires=4, shots=2000)',
            'theta = np.array([0.31, -0.12, 0.43], requires_grad=True)',
            '',
            '@qml.qnode(dev)',
            'def ansatz(params):',
            '    qml.BasisState(np.array([1, 1, 0, 0]), wires=range(4))',
            '    qml.DoubleExcitation(params[0], wires=[0, 1, 2, 3])',
            '    qml.SingleExcitation(params[1], wires=[0, 2])',
            '    qml.SingleExcitation(params[2], wires=[1, 3])',
            '    return qml.probs(wires=range(4))',
            '',
            'ansatz(theta)',
        ].join('\n'),
        config: {
            shots: 2000,
            simulator: 'density-matrix',
            target: 'aws-dm1-compatible',
            queue: 'research',
            noiseModel: 'device-profiled',
            outputMode: 'state-and-energy',
            maxQubits: 16,
        },
    },
];

const statusPalette = {
    queued: 'queued',
    provisioning: 'queued',
    running: 'running',
    success: 'success',
    failed: 'failed',
};

function createId(prefix) {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) {
        return `${prefix}-${crypto.randomUUID()}`;
    }
    return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

function clone(value) {
    return JSON.parse(JSON.stringify(value));
}

function templateById(templateId = DEFAULT_TEMPLATE_ID) {
    return qauliumCloudTemplates.find((template) => template.id === templateId) || qauliumCloudTemplates[0];
}

export function createCloudDraft(templateId = DEFAULT_TEMPLATE_ID) {
    const template = templateById(templateId);
    return {
        templateId: template.id,
        title: template.name,
        code: template.code,
        notes: template.summary,
        attachments: [],
        config: clone(template.config),
    };
}

export function listQauliumCloudTemplates() {
    return qauliumCloudTemplates.map((template) => ({ ...template, config: clone(template.config) }));
}

function summarizeRequest(request) {
    return {
        simulator: request.config.simulator,
        target: request.config.target,
        shots: request.config.shots,
        outputMode: request.config.outputMode,
        attachments: request.attachments.length,
    };
}

function buildCounts(templateId) {
    if (templateId === 'qaoa-portfolio') {
        return [
            { state: '0011', probability: 0.33 },
            { state: '1100', probability: 0.24 },
            { state: '1010', probability: 0.18 },
            { state: '0101', probability: 0.14 },
            { state: '1111', probability: 0.11 },
        ];
    }

    if (templateId === 'vqe-h2') {
        return [
            { state: '1100', probability: 0.41 },
            { state: '1010', probability: 0.23 },
            { state: '0110', probability: 0.16 },
            { state: '0011', probability: 0.12 },
            { state: '0000', probability: 0.08 },
        ];
    }

    return [
        { state: '00', probability: 0.492 },
        { state: '11', probability: 0.487 },
        { state: '01', probability: 0.012 },
        { state: '10', probability: 0.009 },
    ];
}

function buildMetrics(request) {
    const counts = buildCounts(request.templateId);
    const dominantState = counts[0]?.state || '00';
    const dominantProbability = counts[0]?.probability || 0;

    return {
        counts,
        dominantState,
        dominantProbability,
        executionTimeMs: request.config.queue === 'interactive' ? 4800 : request.config.queue === 'priority' ? 6900 : 8400,
        estimatedCostUsd: request.config.queue === 'priority' ? 1.92 : request.config.queue === 'research' ? 2.76 : 0.38,
        qubitsTouched: Math.min(request.config.maxQubits, Math.max(2, counts[0]?.state.length || 2)),
        fidelityEstimate: request.config.noiseModel === 'ideal' ? 0.998 : request.config.noiseModel === 'device-profiled' ? 0.943 : 0.967,
        depthEstimate: request.code.split('\n').filter((line) => line.trim() && !line.trim().startsWith('#')).length + 4,
    };
}

function buildArtifacts(request) {
    return [
        { label: 'Result bundle', kind: 'json', path: `/results/${request.jobId}/bundle.json` },
        { label: 'Execution log', kind: 'log', path: `/results/${request.jobId}/execution.log` },
        { label: 'Counts snapshot', kind: 'csv', path: `/results/${request.jobId}/counts.csv` },
    ];
}

function buildSummary(request, metrics) {
    if (request.templateId === 'vqe-h2') {
        return 'VQE pass converged under the configured tolerance with a stable dominant basis population.';
    }
    if (request.templateId === 'qaoa-portfolio') {
        return 'Optimizer-ready counts landed in the expected bitstring basin with moderate distribution spread.';
    }
    return `Bell pair remained correlated with ${Math.round(metrics.dominantProbability * 100)}% concentration on |${metrics.dominantState}>.`;
}

function buildLogFrames(request) {
    return [
        { at: 0.08, message: `Accepted job ${request.jobId} for ${request.config.target}.`, stage: 'queued' },
        { at: 0.22, message: `Prepared execution capsule with ${request.attachments.length} uploaded asset(s).`, stage: 'provisioning' },
        { at: 0.42, message: `Runtime ${request.config.simulator} loaded with ${request.config.noiseModel} noise profile.`, stage: 'running' },
        { at: 0.7, message: `Collected ${request.config.shots.toLocaleString()} shots and assembled ${request.config.outputMode} outputs.`, stage: 'running' },
        { at: 0.94, message: 'Persisted artifacts and promoted job to completed state.', stage: 'running' },
    ];
}

function createBaseJob(request) {
    return {
        jobId: request.jobId,
        title: request.title,
        templateId: request.templateId,
        status: 'queued',
        statusTone: statusPalette.queued,
        stageLabel: 'Queued for execution',
        progress: 4,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        requestSummary: summarizeRequest(request),
        request,
        logs: ['Submission accepted. Waiting for capacity.'],
        metrics: null,
        summary: 'Waiting for cloud capacity.',
        artifacts: [],
    };
}

/**
 * Frontend-only contract for future backend integration.
 * The request shape intentionally mirrors a future POST /v1/cloud/jobs payload.
 */
export function createMockCloudExecution(submission) {
    const request = {
        ...clone(submission),
        jobId: createId('qcjob'),
        templateId: submission.templateId || DEFAULT_TEMPLATE_ID,
        attachments: submission.attachments || [],
    };

    const baseJob = createBaseJob(request);
    const frames = buildLogFrames(request);
    const failJob = /force_fail|raise_error|backend_failure/i.test(request.code || '');
    const metrics = buildMetrics(request);
    const artifacts = buildArtifacts(request);
    const durationMs = request.config.queue === 'interactive' ? 7600 : request.config.queue === 'priority' ? 9800 : 11800;
    const listeners = new Set();
    let intervalId = null;
    let frameIndex = 0;
    let current = baseJob;

    const emit = (nextJob) => {
        current = nextJob;
        listeners.forEach((listener) => listener(current));
    };

    const patch = (updates) => {
        emit({
            ...current,
            ...updates,
            updatedAt: new Date().toISOString(),
        });
    };

    return {
        jobId: request.jobId,
        initialJob: baseJob,
        subscribe(listener) {
            listeners.add(listener);
            listener(current);
            return () => listeners.delete(listener);
        },
        start() {
            const startedAt = Date.now();
            intervalId = window.setInterval(() => {
                const elapsed = Date.now() - startedAt;
                const ratio = Math.min(1, elapsed / durationMs);

                while (frameIndex < frames.length && ratio >= frames[frameIndex].at) {
                    const frame = frames[frameIndex];
                    patch({
                        logs: [...current.logs, frame.message],
                        stageLabel: frame.stage === 'queued'
                            ? 'Queued for execution'
                            : frame.stage === 'provisioning'
                                ? 'Provisioning runtime capsule'
                                : 'Running simulation workload',
                        status: frame.stage === 'running' ? 'running' : 'queued',
                        statusTone: frame.stage === 'running' ? statusPalette.running : statusPalette.queued,
                    });
                    frameIndex += 1;
                }

                if (ratio < 0.2) {
                    patch({ progress: 8 + Math.round(ratio * 50), status: 'queued', statusTone: statusPalette.queued, stageLabel: 'Queued for execution' });
                    return;
                }

                if (ratio < 0.4) {
                    patch({ progress: 22 + Math.round((ratio - 0.2) * 100), status: 'queued', statusTone: statusPalette.queued, stageLabel: 'Provisioning runtime capsule' });
                    return;
                }

                if (ratio < 0.92) {
                    patch({ progress: 44 + Math.round((ratio - 0.4) * 92), status: 'running', statusTone: statusPalette.running, stageLabel: 'Executing quantum workload' });
                    return;
                }

                if (ratio < 1) {
                    patch({ progress: 93 + Math.round((ratio - 0.92) * 87), status: 'running', statusTone: statusPalette.running, stageLabel: 'Packaging results' });
                    return;
                }

                window.clearInterval(intervalId);
                intervalId = null;

                if (failJob) {
                    patch({
                        progress: 100,
                        status: 'failed',
                        statusTone: statusPalette.failed,
                        stageLabel: 'Execution failed',
                        summary: 'Runtime adapter rejected the payload. Review the logs and try again.',
                        logs: [...current.logs, 'Execution aborted: backend adapter reported an invalid instruction sequence.'],
                    });
                    return;
                }

                patch({
                    progress: 100,
                    status: 'success',
                    statusTone: statusPalette.success,
                    stageLabel: 'Completed successfully',
                    summary: buildSummary(request, metrics),
                    metrics,
                    artifacts,
                    logs: [...current.logs, 'Execution complete. Results promoted to artifact storage.'],
                });
            }, 240);
        },
        dispose() {
            if (intervalId) {
                window.clearInterval(intervalId);
            }
            intervalId = null;
            listeners.clear();
        },
    };
}

export function createSeedCloudJobs() {
    const draft = createCloudDraft();
    const request = {
        ...draft,
        jobId: createId('qcjob'),
        attachments: [],
    };
    const metrics = buildMetrics(request);

    return [
        {
            ...createBaseJob(request),
            status: 'success',
            statusTone: statusPalette.success,
            stageLabel: 'Completed successfully',
            progress: 100,
            summary: buildSummary(request, metrics),
            logs: [
                'Accepted job and routed to interactive queue.',
                'Provisioned runtime capsule with ideal noise model.',
                'Execution complete. Results promoted to artifact storage.',
            ],
            metrics,
            artifacts: buildArtifacts(request),
            createdAt: new Date(Date.now() - 1000 * 60 * 18).toISOString(),
            updatedAt: new Date(Date.now() - 1000 * 60 * 15).toISOString(),
        },
    ];
}