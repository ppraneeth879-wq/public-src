/**
 * Circuit export utilities — SVG, JSON, and file-download helpers.
 */

const CELL_W = 64;
const CELL_H = 48;
const LABEL_W = 120;
const RULER_H = 30;
const PAD = 24;

const GATE_STROKE = {
    H: '#2563eb', X: '#2563eb', Y: '#2563eb', Z: '#2563eb',
    S: '#2563eb', Sdg: '#2563eb', I: '#2563eb',
    CX: '#2563eb', CY: '#2563eb', CZ: '#2563eb', CH: '#2563eb',
    Swap: '#2563eb', SWAP: '#2563eb',
    T: '#d97706', Tdg: '#d97706',
    P: '#7c3aed', U: '#7c3aed',
    Rx: '#db2777', Ry: '#db2777', Rz: '#db2777',
    RX: '#db2777', RY: '#db2777', RZ: '#db2777',
    CRx: '#db2777', CRy: '#db2777', CRz: '#db2777',
    CCX: '#0d8177', RCCX: '#0d8177', RC3X: '#0d8177',
    RXX: '#0d8177', RZZ: '#0d8177',
    M: '#16a34a', Reset: '#6e7f8d', Barrier: '#9ca3af',
};

const GATE_FILL = {
    H: '#dbeafe', X: '#dbeafe', Y: '#dbeafe', Z: '#dbeafe',
    S: '#dbeafe', Sdg: '#dbeafe', I: '#dbeafe',
    CX: '#dbeafe', CY: '#dbeafe', CZ: '#dbeafe', CH: '#dbeafe',
    Swap: '#dbeafe', SWAP: '#dbeafe',
    T: '#fef3c7', Tdg: '#fef3c7',
    P: '#ede9fe', U: '#ede9fe',
    Rx: '#fce7f3', Ry: '#fce7f3', Rz: '#fce7f3',
    RX: '#fce7f3', RY: '#fce7f3', RZ: '#fce7f3',
    CRx: '#fce7f3', CRy: '#fce7f3', CRz: '#fce7f3',
    CCX: '#ccfbf1', RCCX: '#ccfbf1', RC3X: '#ccfbf1',
    RXX: '#ccfbf1', RZZ: '#ccfbf1',
    M: '#dcfce7', Reset: '#f5f7fc', Barrier: 'transparent',
};

const GATE_DISPLAY_LABELS = {
    H: 'H', X: 'X', Y: 'Y', Z: 'Z', S: 'S', Sdg: 'S†', T: 'T', Tdg: 'T†', I: 'I',
    CX: 'X', CY: 'Y', CZ: 'Z', CH: 'H', P: 'P', U: 'U',
    Rx: 'Rx', Ry: 'Ry', Rz: 'Rz', RX: 'RX', RY: 'RY', RZ: 'RZ',
    Swap: '×', SWAP: '×',
    CCX: 'X', RCCX: 'X', RC3X: 'X',
    RXX: 'XX', RZZ: 'ZZ', CRx: 'Rx', CRy: 'Ry', CRz: 'Rz',
    M: 'M', Reset: '|0⟩',
};

const CONTROLLED_GATES = new Set([
    'CX', 'CY', 'CZ', 'CH', 'CRx', 'CRy', 'CRz',
]);
const DOUBLE_CONTROLLED = new Set(['CCX', 'RCCX']);
const TRIPLE_CONTROLLED = new Set(['RC3X']);

function xe(col) {
    return PAD + LABEL_W + col * CELL_W + CELL_W / 2;
}
function ye(row) {
    return PAD + RULER_H + row * CELL_H + CELL_H / 2;
}

function esc(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

export function exportCircuitSVG(gates, qubits, numClassical, numCols) {
    return exportCircuitSVGWithOptions(gates, qubits, numClassical, numCols, {});
}

export function exportCircuitSVGWithOptions(gates, qubits, numClassical, numCols, options = {}) {
    const theme = options.theme === 'dark' ? 'dark' : 'light';
    const maxColsPerLine = Math.max(1, Number(options.lineWrap) || Number.MAX_SAFE_INTEGER);

    const colors = theme === 'dark'
        ? {
            bg: '#0b0f18',
            textPrimary: '#ecf2ff',
            textSecondary: '#9fb0ca',
            wireClassical: '#7f8ca3',
            shadeA: 'rgba(255,255,255,0.03)',
            shadeB: 'transparent',
        }
        : {
            bg: '#eff2f9',
            textPrimary: '#1e2a3a',
            textSecondary: '#8796a5',
            wireClassical: '#9aa3ae',
            shadeA: 'rgba(0,0,0,0.02)',
            shadeB: 'transparent',
        };

    const numQ = qubits.length;
    const totalCols = Math.max(numCols + 2, 8);
    const sectionCols = Math.min(totalCols, maxColsPerLine);
    const sectionCount = Math.ceil(totalCols / sectionCols);
    const sectionHeight = RULER_H + (numQ + 1) * CELL_H + 12;
    const svgW = PAD * 2 + LABEL_W + totalCols * CELL_W;
    const wrappedSvgW = PAD * 2 + LABEL_W + sectionCols * CELL_W;
    const svgH = PAD * 2 + (sectionHeight * sectionCount) + 4;
    const parts = [];

    parts.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${wrappedSvgW} ${svgH}" width="${wrappedSvgW}" height="${svgH}" style="font-family:\'Sora\',\'IBM Plex Sans\',sans-serif;">`);

    // Background
    parts.push(`<rect width="${wrappedSvgW}" height="${svgH}" fill="${colors.bg}" rx="8"/>`);

    for (let section = 0; section < sectionCount; section++) {
        const colStart = section * sectionCols;
        const colEnd = Math.min(totalCols, colStart + sectionCols);
        const yOffset = PAD + section * sectionHeight;

        for (let col = colStart; col < colEnd; col++) {
            const localCol = col - colStart;
            const cx_ = PAD + LABEL_W + localCol * CELL_W + CELL_W / 2;
            const shade = localCol % 2 === 0 ? colors.shadeA : colors.shadeB;
            parts.push(`<rect x="${cx_ - CELL_W / 2}" y="${yOffset}" width="${CELL_W}" height="${sectionHeight}" fill="${shade}"/>`);
            parts.push(`<text x="${cx_}" y="${yOffset + RULER_H - 8}" text-anchor="middle" font-size="9" fill="${colors.textSecondary}" font-weight="500">${col}</text>`);
        }

        for (let q = 0; q < numQ; q++) {
            const wireY = yOffset + RULER_H + q * CELL_H + CELL_H / 2;
            const color = qubits[q]?.color || colors.wireClassical;
            const x1 = PAD + LABEL_W;
            const x2 = PAD + LABEL_W + (colEnd - colStart) * CELL_W;
            parts.push(`<line x1="${x1}" y1="${wireY}" x2="${x2}" y2="${wireY}" stroke="${color}" stroke-width="1.5" opacity="0.7"/>`);
            const label = esc(qubits[q]?.label || `q[${q}]`);
            parts.push(`<text x="${PAD + LABEL_W - 8}" y="${wireY + 4}" text-anchor="end" font-size="11" fill="${colors.textPrimary}" font-weight="600">${label}</text>`);
        }

        const cY = yOffset + RULER_H + numQ * CELL_H + CELL_H / 2;
        parts.push(`<line x1="${PAD + LABEL_W}" y1="${cY - 2}" x2="${PAD + LABEL_W + (colEnd - colStart) * CELL_W}" y2="${cY - 2}" stroke="${colors.wireClassical}" stroke-width="1"/>`);
        parts.push(`<line x1="${PAD + LABEL_W}" y1="${cY + 2}" x2="${PAD + LABEL_W + (colEnd - colStart) * CELL_W}" y2="${cY + 2}" stroke="${colors.wireClassical}" stroke-width="1"/>`);
        parts.push(`<text x="${PAD + LABEL_W - 8}" y="${cY + 4}" text-anchor="end" font-size="11" fill="${colors.textSecondary}" font-weight="500">c${numClassical}</text>`);

        const sorted = [...gates].sort((a, b) => a.col - b.col);
        const inSection = sorted.filter((gate) => gate.col >= colStart && gate.col < colEnd);

        inSection.forEach((gate) => {
            const qs = gate.qubits || [gate.row];
            if (qs.length <= 1) return;
            const minQ = Math.min(...qs);
            const maxQ = Math.max(...qs);
            const localCol = gate.col - colStart;
            const gx = PAD + LABEL_W + localCol * CELL_W + CELL_W / 2;
            const gy1 = yOffset + RULER_H + minQ * CELL_H + CELL_H / 2;
            const gy2 = yOffset + RULER_H + maxQ * CELL_H + CELL_H / 2;
            const stroke = GATE_STROKE[gate.gateId] || '#6e7f8d';
            parts.push(`<line x1="${gx}" y1="${gy1}" x2="${gx}" y2="${gy2}" stroke="${stroke}" stroke-width="2"/>`);
        });

        inSection.forEach((gate) => {
            const localCol = gate.col - colStart;
            const gx = PAD + LABEL_W + localCol * CELL_W + CELL_W / 2;
            const stroke = GATE_STROKE[gate.gateId] || '#6e7f8d';
            const fill = GATE_FILL[gate.gateId] || '#eff2f9';
            const label = esc(GATE_DISPLAY_LABELS[gate.gateId] || gate.gateId);
            const qs = gate.qubits || [gate.row];

            if (gate.gateId === 'Barrier') {
                const y1 = yOffset + RULER_H;
                const y2 = yOffset + RULER_H + numQ * CELL_H;
                parts.push(`<line x1="${gx}" y1="${y1}" x2="${gx}" y2="${y2}" stroke="${stroke}" stroke-width="2" stroke-dasharray="4,4"/>`);
                return;
            }

            // Control dots
            const controls =
                TRIPLE_CONTROLLED.has(gate.gateId) ? qs.slice(0, 3) :
                    DOUBLE_CONTROLLED.has(gate.gateId) ? qs.slice(0, 2) :
                        CONTROLLED_GATES.has(gate.gateId) ? qs.slice(0, 1) :
                            [];

            controls.forEach((cq) => {
                const cy2 = yOffset + RULER_H + cq * CELL_H + CELL_H / 2;
                parts.push(`<circle cx="${gx}" cy="${cy2}" r="7" fill="${stroke}"/>`);
            });

            // Swap X marks
            if (gate.gateId === 'Swap' || gate.gateId === 'SWAP') {
                qs.forEach((q) => {
                    const qy = yOffset + RULER_H + q * CELL_H + CELL_H / 2;
                    const r = 10;
                    parts.push(`<line x1="${gx - r}" y1="${qy - r}" x2="${gx + r}" y2="${qy + r}" stroke="${stroke}" stroke-width="2.5"/>`);
                    parts.push(`<line x1="${gx - r}" y1="${qy + r}" x2="${gx + r}" y2="${qy - r}" stroke="${stroke}" stroke-width="2.5"/>`);
                });
                return;
            }

            // Target / main gate box for each non-control qubit
            const nonControls = qs.filter((q) => !controls.includes(q));
            nonControls.forEach((q) => {
                const qy = yOffset + RULER_H + q * CELL_H + CELL_H / 2;

                if (gate.gateId === 'M') {
                    // Measurement: circle
                    parts.push(`<circle cx="${gx}" cy="${qy}" r="14" fill="${fill}" stroke="${stroke}" stroke-width="1.5"/>`);
                    parts.push(`<text x="${gx}" y="${qy + 5}" text-anchor="middle" font-size="11" font-weight="700" fill="${stroke}">${label}</text>`);
                    return;
                }

                // Standard gate box
                const bw = 34;
                const bh = 28;

                // CX target circles
                if ((gate.gateId === 'CX' || gate.gateId === 'CCX' || gate.gateId === 'RCCX' || gate.gateId === 'RC3X') && q === qs[qs.length - 1]) {
                    parts.push(`<circle cx="${gx}" cy="${qy}" r="12" fill="${fill}" stroke="${stroke}" stroke-width="1.5"/>`);
                    parts.push(`<line x1="${gx}" y1="${qy - 12}" x2="${gx}" y2="${qy + 12}" stroke="${stroke}" stroke-width="2"/>`);
                    parts.push(`<line x1="${gx - 12}" y1="${qy}" x2="${gx + 12}" y2="${qy}" stroke="${stroke}" stroke-width="2"/>`);
                    return;
                }

                parts.push(`<rect x="${gx - bw / 2}" y="${qy - bh / 2}" width="${bw}" height="${bh}" rx="4" fill="${fill}" stroke="${stroke}" stroke-width="1.5"/>`);
                parts.push(`<text x="${gx}" y="${qy + 5}" text-anchor="middle" font-size="11" font-weight="700" fill="${stroke}">${label}</text>`);
            });
        });
    }

    parts.push('</svg>');
    return parts.join('\n');
}

export async function exportCircuitPNG(svgMarkup, options = {}) {
    const scale = Math.max(1, Number(options.scale) || 2);
    const blob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    try {
        const image = await new Promise((resolve, reject) => {
            const img = new Image();
            img.onload = () => resolve(img);
            img.onerror = reject;
            img.src = url;
        });

        const canvas = document.createElement('canvas');
        canvas.width = Math.ceil(image.width * scale);
        canvas.height = Math.ceil(image.height * scale);
        const context = canvas.getContext('2d');
        context.setTransform(scale, 0, 0, scale, 0, 0);
        context.drawImage(image, 0, 0);

        return await new Promise((resolve) => {
            canvas.toBlob((pngBlob) => resolve(pngBlob), 'image/png');
        });
    } finally {
        URL.revokeObjectURL(url);
    }
}

export function exportCircuitJSON(circuit) {
    return JSON.stringify({
        version: '1.0',
        numQubits: circuit.numQubits,
        numClassical: circuit.numClassical,
        qubits: circuit.qubits,
        gates: circuit.gates.map((g) => ({
            gateId: g.gateId,
            qubits: g.qubits,
            col: g.col,
            params: g.params || {},
        })),
        bookmarks: circuit.bookmarks || [],
        circuitNotes: circuit.circuitNotes || [],
        customOperations: circuit.customOperations || [],
    }, null, 2);
}

export function downloadFile(content, filename, mimeType = 'text/plain') {
    const blob = content instanceof Blob ? content : new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

/**
 * Export circuit as LaTeX/TikZ (quantikz package).
 * Produces a compilable LaTeX snippet.
 */
export function exportCircuitLatex(gates, qubits, numCols) {
    const numQ = qubits.length;
    const totalCols = Math.max(numCols + 1, 4);

    // Build per-qubit, per-column gate map
    const gateMap = {}; // key: `${row}-${col}` → gate
    const sorted = [...gates].sort((a, b) => a.col - b.col);
    sorted.forEach(g => {
        const qs = g.qubits || [g.row];
        qs.forEach(q => { gateMap[`${q}-${g.col}`] = g; });
    });

    const LATEX_LABELS = {
        H: '\\gate{H}', X: '\\gate{X}', Y: '\\gate{Y}', Z: '\\gate{Z}',
        S: '\\gate{S}', Sdg: '\\gate{S^\\dagger}', T: '\\gate{T}', Tdg: '\\gate{T^\\dagger}',
        I: '\\gate{I}', P: '\\gate{P}', U: '\\gate{U}',
        Rx: '\\gate{R_x}', Ry: '\\gate{R_y}', Rz: '\\gate{R_z}',
        CX: '\\targ{}', CY: '\\gate{Y}', CZ: '\\gate{Z}',
        M: '\\meter{}', Reset: '\\gate{|0\\rangle}', Barrier: '\\barrier{}',
        Swap: '\\swap{}', SWAP: '\\swap{}',
        CCX: '\\targ{}',
    };

    const rows = Array.from({ length: numQ }, (_, q) => {
        const label = (qubits[q]?.label || `q[${q}]`).replace(/_/g, '\\_');
        const cells = [`\\lstick{\\ket{${label}}}`];
        for (let col = 0; col < totalCols; col++) {
            const g = gateMap[`${q}-${col}`];
            if (!g) { cells.push('\\qw'); continue; }
            const qs = g.qubits || [g.row];
            const isControl = (g.gateId === 'CX' || g.gateId === 'CCX') && qs[0] === q;
            const isSwap = (g.gateId === 'Swap' || g.gateId === 'SWAP') && qs[0] === q;
            if (isControl) {
                const target = qs[qs.length - 1];
                cells.push(`\\ctrl{${target - q}}`);
            } else if (isSwap) {
                cells.push(`\\swap{${qs[1] - q}}`);
            } else {
                cells.push(LATEX_LABELS[g.gateId] || `\\gate{${g.gateId}}`);
            }
        }
        cells.push('\\qw');
        return cells.join(' & ');
    });

    return [
        '% Requires: \\usepackage{quantikz}',
        '\\begin{quantikz}',
        rows.map(r => `  ${r} \\\\`).join('\n'),
        '\\end{quantikz}',
    ].join('\n');
}
