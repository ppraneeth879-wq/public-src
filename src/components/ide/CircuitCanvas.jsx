import { useEffect, useRef, useCallback } from 'react';

const GATE_COLORS = {
  H: '#5fd0c4', X: '#f87171', Y: '#fb923c', Z: '#a78bfa',
  S: '#34d399', T: '#fbbf24', Sdg: '#34d399', Tdg: '#fbbf24',
  CX: '#60a5fa', CZ: '#818cf8', SWAP: '#e879f9', M: '#94a3b8',
};

function gateColor(id) { return GATE_COLORS[id] ?? '#5fd0c4'; }

export default function CircuitCanvas({
  numQubits, ops, selectedGate, twoQubitFirst, selectedOp,
  onQubitClick, onOpClick, theme,
}) {
  const canvasRef = useRef(null);
  const hitRef = useRef([]); // clickable regions

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const W = canvas.width;
    const H = canvas.height;
    const cx = W / 2;
    const cy = H / 2;

    const isDark = theme === 'dark';
    const bg        = isDark ? '#161f2b' : '#f5f7fc';
    const ringColor = isDark ? 'rgba(95,208,196,0.10)' : 'rgba(13,129,119,0.08)';
    const wireColor = isDark ? 'rgba(95,208,196,0.22)' : 'rgba(13,129,119,0.18)';
    const labelCol  = isDark ? '#95a3b7' : '#6e7f8d';
    const accentCol = isDark ? '#5fd0c4' : '#0d8177';
    const nodeBg    = isDark ? '#1a2635' : '#e8edf5';

    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    hitRef.current = [];

    const maxR = Math.min(W, H) * 0.38;
    const minR = maxR * 0.22;

    // ── concentric rings ──────────────────────────────────────────
    const numRings = 4;
    for (let r = 1; r <= numRings; r++) {
      const radius = minR + (maxR - minR) * (r / numRings);
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.strokeStyle = ringColor;
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // ── radial spokes ─────────────────────────────────────────────
    const spokeCount = Math.max(numQubits, 1);
    for (let i = 0; i < spokeCount; i++) {
      const angle = (i / spokeCount) * Math.PI * 2 - Math.PI / 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(angle) * minR * 0.6, cy + Math.sin(angle) * minR * 0.6);
      ctx.lineTo(cx + Math.cos(angle) * maxR * 1.08, cy + Math.sin(angle) * maxR * 1.08);
      ctx.strokeStyle = wireColor;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // ── center node ───────────────────────────────────────────────
    const centerR = minR * 0.52;
    ctx.beginPath();
    ctx.arc(cx, cy, centerR, 0, Math.PI * 2);
    ctx.fillStyle = isDark ? '#0f151f' : '#eff2f9';
    ctx.fill();
    ctx.strokeStyle = accentCol;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // inner glow ring
    ctx.beginPath();
    ctx.arc(cx, cy, centerR * 0.65, 0, Math.PI * 2);
    ctx.strokeStyle = isDark ? 'rgba(95,208,196,0.4)' : 'rgba(13,129,119,0.3)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.font = `bold ${Math.round(centerR * 0.55)}px "Sora", sans-serif`;
    ctx.fillStyle = accentCol;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Q', cx, cy);

    // ── qubit nodes (on outer ring) ───────────────────────────────
    const qubitPositions = [];
    for (let q = 0; q < numQubits; q++) {
      const angle = (q / numQubits) * Math.PI * 2 - Math.PI / 2;
      const r = maxR;
      const x = cx + Math.cos(angle) * r;
      const y = cy + Math.sin(angle) * r;
      qubitPositions.push({ x, y, angle });

      const nodeR = 18;
      const isTarget = twoQubitFirst?.qubit === q;
      const isHover = selectedGate !== null;

      // glow for interactive state
      if (isHover || isTarget) {
        const grd = ctx.createRadialGradient(x, y, 0, x, y, nodeR * 2.2);
        grd.addColorStop(0, isTarget ? 'rgba(251,146,60,0.35)' : 'rgba(95,208,196,0.2)');
        grd.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.beginPath();
        ctx.arc(x, y, nodeR * 2.2, 0, Math.PI * 2);
        ctx.fillStyle = grd;
        ctx.fill();
      }

      ctx.beginPath();
      ctx.arc(x, y, nodeR, 0, Math.PI * 2);
      ctx.fillStyle = isTarget ? 'rgba(251,146,60,0.25)' : nodeBg;
      ctx.fill();
      ctx.strokeStyle = isTarget ? '#fb923c' : accentCol;
      ctx.lineWidth = isTarget ? 2 : 1.5;
      ctx.stroke();

      ctx.font = `bold 11px "JetBrains Mono", monospace`;
      ctx.fillStyle = isTarget ? '#fb923c' : accentCol;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`q${q}`, x, y);

      // label outside
      const labelR = r + 28;
      const lx = cx + Math.cos(angle) * labelR;
      const ly = cy + Math.sin(angle) * labelR;
      ctx.font = `10px "Sora", sans-serif`;
      ctx.fillStyle = labelCol;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`qubit ${q}`, lx, ly);

      hitRef.current.push({ type: 'qubit', qubit: q, x, y, r: nodeR + 6 });
    }

    // ── op nodes (placed along spokes at increasing radii) ────────
    // Group ops by qubit
    const opsByQubit = {};
    for (let q = 0; q < numQubits; q++) opsByQubit[q] = [];
    ops.forEach((op, idx) => {
      opsByQubit[op.qubit] = opsByQubit[op.qubit] || [];
      opsByQubit[op.qubit].push({ op, idx });
    });

    const opPositions = {}; // idx -> {x,y}

    for (let q = 0; q < numQubits; q++) {
      const qOps = opsByQubit[q] || [];
      const angle = (q / numQubits) * Math.PI * 2 - Math.PI / 2;
      const outerR = maxR - 26;

      qOps.forEach(({ op, idx }, slot) => {
        const t = (slot + 1) / (qOps.length + 1);
        const r = minR * 0.9 + (outerR - minR * 0.9) * (1 - t);
        const x = cx + Math.cos(angle) * r;
        const y = cy + Math.sin(angle) * r;
        opPositions[idx] = { x, y };

        const isSelected = selectedOp === idx;
        const color = gateColor(op.gate);
        const nodeR = 14;

        // glow
        if (isSelected) {
          const grd = ctx.createRadialGradient(x, y, 0, x, y, nodeR * 2.5);
          grd.addColorStop(0, color + '55');
          grd.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.beginPath();
          ctx.arc(x, y, nodeR * 2.5, 0, Math.PI * 2);
          ctx.fillStyle = grd;
          ctx.fill();
        }

        ctx.beginPath();
        ctx.arc(x, y, nodeR, 0, Math.PI * 2);
        ctx.fillStyle = color + (isSelected ? 'cc' : '33');
        ctx.fill();
        ctx.strokeStyle = color;
        ctx.lineWidth = isSelected ? 2.5 : 1.5;
        ctx.stroke();

        ctx.font = `bold 10px "JetBrains Mono", monospace`;
        ctx.fillStyle = color;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(op.gate, x, y);

        hitRef.current.push({ type: 'op', idx, x, y, r: nodeR + 4 });
      });
    }

    // ── draw 2-qubit connection lines ─────────────────────────────
    ops.forEach((op, idx) => {
      if (op.target === undefined) return;
      const from = opPositions[idx];
      const toQ = op.target;
      const toAngle = (toQ / numQubits) * Math.PI * 2 - Math.PI / 2;
      const toR = maxR - 26;
      const toX = cx + Math.cos(toAngle) * toR;
      const toY = cy + Math.sin(toAngle) * toR;

      if (!from) return;
      const color = gateColor(op.gate);
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(toX, toY);
      ctx.strokeStyle = color + '88';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 3]);
      ctx.stroke();
      ctx.setLineDash([]);

      // target dot
      ctx.beginPath();
      ctx.arc(toX, toY, 6, 0, Math.PI * 2);
      ctx.fillStyle = color + '55';
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    });

    // ── legend bottom ─────────────────────────────────────────────
    const legendY = H - 18;
    const legendItems = Object.entries(GATE_COLORS).slice(0, 6);
    const spacing = W / (legendItems.length + 1);
    legendItems.forEach(([gate, color], i) => {
      const lx = spacing * (i + 1);
      ctx.beginPath();
      ctx.arc(lx, legendY, 5, 0, Math.PI * 2);
      ctx.fillStyle = color + '88';
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.font = `9px "JetBrains Mono", monospace`;
      ctx.fillStyle = labelCol;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(gate, lx, legendY + 12);
    });

  }, [numQubits, ops, selectedGate, twoQubitFirst, selectedOp, theme]);

  // Resize observer
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ro = new ResizeObserver(() => {
      const parent = canvas.parentElement;
      canvas.width = parent.clientWidth;
      canvas.height = parent.clientHeight;
      draw();
    });
    ro.observe(canvas.parentElement);
    return () => ro.disconnect();
  }, [draw]);

  useEffect(() => { draw(); }, [draw]);

  const handleClick = useCallback((e) => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const mx = (e.clientX - rect.left) * (canvas.width / rect.width);
    const my = (e.clientY - rect.top) * (canvas.height / rect.height);

    for (const hit of hitRef.current) {
      const dx = mx - hit.x;
      const dy = my - hit.y;
      if (dx * dx + dy * dy <= hit.r * hit.r) {
        if (hit.type === 'qubit') { onQubitClick(hit.qubit); return; }
        if (hit.type === 'op')    { onOpClick(hit.idx); return; }
      }
    }
  }, [onQubitClick, onOpClick]);

  return (
    <div className="cb-canvas-wrap">
      <canvas ref={canvasRef} className="cb-canvas" onClick={handleClick} />
    </div>
  );
}
