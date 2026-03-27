const SHARE_SCHEMA_VERSION = 1;

function toBase64Url(bytes) {
    let binary = '';
    for (let i = 0; i < bytes.length; i += 1) {
        binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(value) {
    const normalized = String(value || '').replace(/-/g, '+').replace(/_/g, '/');
    const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
        bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
}

function sanitizeQubitCount(numQubits) {
    const value = Number(numQubits);
    if (!Number.isInteger(value) || value <= 0 || value > 64) {
        throw new Error('Invalid qubit count in shared payload.');
    }
    return value;
}

function sanitizeCircuit(circuit = {}) {
    const numQubits = sanitizeQubitCount(circuit.numQubits);
    const rawGates = Array.isArray(circuit.gates) ? circuit.gates : [];
    const gates = rawGates.map((gate, index) => {
        const qubits = Array.isArray(gate?.qubits) ? gate.qubits.map((q) => Number(q)) : [];
        if (!gate?.gateId || !qubits.length || qubits.some((q) => !Number.isInteger(q) || q < 0 || q >= numQubits)) {
            throw new Error(`Invalid gate at index ${index} in shared payload.`);
        }
        return {
            gateId: String(gate.gateId),
            col: Number.isInteger(gate.col) ? gate.col : 0,
            qubits,
            params: gate.params && typeof gate.params === 'object' ? gate.params : {},
        };
    });

    return {
        numQubits,
        numClassical: Number.isInteger(circuit.numClassical) ? circuit.numClassical : numQubits,
        gates,
    };
}

function sanitizeSettings(settings = {}) {
    return {
        shots: Number.isInteger(settings.shots) ? settings.shots : 1024,
        backend: typeof settings.backend === 'string' ? settings.backend : 'statevector',
        noiseEnabled: !!settings.noiseEnabled,
        noiseModel: typeof settings.noiseModel === 'string' ? settings.noiseModel : 'ideal',
        noiseStrength: Number.isFinite(settings.noiseStrength) ? settings.noiseStrength : 1,
    };
}

export function buildSharePayload({ title = 'Shared circuit', circuit, settings }) {
    return {
        v: SHARE_SCHEMA_VERSION,
        title: String(title || 'Shared circuit').trim() || 'Shared circuit',
        circuit: sanitizeCircuit(circuit),
        settings: sanitizeSettings(settings),
        createdAt: new Date().toISOString(),
    };
}

export function encodeSharePayload(payload) {
    const raw = JSON.stringify(payload);
    const bytes = new TextEncoder().encode(raw);
    return toBase64Url(bytes);
}

export function decodeSharePayload(encoded) {
    try {
        const bytes = fromBase64Url(encoded);
        const raw = new TextDecoder().decode(bytes);
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object') {
            throw new Error('Malformed shared payload.');
        }
        if (parsed.v !== SHARE_SCHEMA_VERSION) {
            throw new Error('Unsupported shared payload version.');
        }
        return {
            v: parsed.v,
            title: String(parsed.title || 'Shared circuit'),
            createdAt: parsed.createdAt || null,
            circuit: sanitizeCircuit(parsed.circuit),
            settings: sanitizeSettings(parsed.settings),
        };
    } catch (error) {
        throw new Error(error?.message || 'Unable to decode shared link.');
    }
}

export function createShareUrl(pathname, payload) {
    const encoded = encodeSharePayload(payload);
    const url = new URL(window.location.origin + pathname);
    url.searchParams.set('share', encoded);
    return url.toString();
}
