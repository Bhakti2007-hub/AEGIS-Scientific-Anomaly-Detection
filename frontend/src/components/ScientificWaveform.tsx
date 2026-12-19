import React, { useEffect, useRef } from 'react';

/**
 * Animated oscilloscope-style scientific waveform depicting a multi-channel
 * signal with highlighted transient anomaly spikes. Purely illustrative visual
 * artwork on the landing page (labelled accordingly).
 */
export const ScientificWaveform: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let rafId = 0;
    let phase = 0;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const anomalyPositions = [0.22, 0.56, 0.81];

    const draw = () => {
      const rect = canvas.getBoundingClientRect();
      const w = rect.width;
      const h = rect.height;
      ctx.clearRect(0, 0, w, h);

      // Background subtle grid
      ctx.strokeStyle = 'rgba(65, 73, 67, 0.25)';
      ctx.lineWidth = 1;
      const stepX = 48;
      const stepY = 40;
      ctx.beginPath();
      for (let x = 0; x <= w; x += stepX) {
        ctx.moveTo(x + 0.5, 0);
        ctx.lineTo(x + 0.5, h);
      }
      for (let y = 0; y <= h; y += stepY) {
        ctx.moveTo(0, y + 0.5);
        ctx.lineTo(w, y + 0.5);
      }
      ctx.stroke();

      // Baseline reference lines
      const midA = h * 0.42;
      const midB = h * 0.72;
      ctx.setLineDash([3, 5]);
      ctx.strokeStyle = 'rgba(216, 201, 173, 0.16)';
      ctx.beginPath();
      ctx.moveTo(0, midA);
      ctx.lineTo(w, midA);
      ctx.moveTo(0, midB);
      ctx.lineTo(w, midB);
      ctx.stroke();
      ctx.setLineDash([]);

      // Envelope band around Channel A
      ctx.fillStyle = 'rgba(197, 214, 106, 0.045)';
      ctx.beginPath();
      for (let x = 0; x <= w; x += 3) {
        const u = x / Math.max(w, 1);
        const y = midA + Math.sin(u * 13 + phase) * 18 + Math.cos(u * 29 - phase * 0.4) * 5 - 22;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      for (let x = w; x >= 0; x -= 3) {
        const u = x / Math.max(w, 1);
        const y = midA + Math.sin(u * 13 + phase) * 18 + Math.cos(u * 29 - phase * 0.4) * 5 + 22;
        ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();

      // Channel B (secondary baseline waveform)
      ctx.strokeStyle = 'rgba(163, 170, 162, 0.52)';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      for (let x = 0; x <= w; x += 2) {
        const u = x / Math.max(w, 1);
        let y = midB + Math.sin(u * 18 - phase * 0.7) * 12 + Math.cos(u * 42 + phase) * 3.5;
        for (const ap of anomalyPositions) {
          const dist = Math.abs(u - ap);
          if (dist < 0.025) {
            y += Math.exp(-Math.pow(dist / 0.008, 2)) * 22;
          }
        }
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Channel A (primary signal with sharp transient spikes)
      ctx.strokeStyle = '#F0EBDD';
      ctx.lineWidth = 1.65;
      ctx.beginPath();
      const spikes: { x: number; y: number; mag: number; idx: number }[] = [];
      for (let x = 0; x <= w; x += 2) {
        const u = x / Math.max(w, 1);
        let y = midA + Math.sin(u * 13 + phase) * 18 + Math.cos(u * 29 - phase * 0.4) * 5;
        anomalyPositions.forEach((ap, i) => {
          const dist = Math.abs(u - ap);
          const dir = i === 1 ? 1 : -1;
          const amp = i === 0 ? 58 : i === 1 ? 50 : 62;
          if (dist < 0.03) {
            y += dir * Math.exp(-Math.pow(dist / 0.007, 2)) * amp;
          }
        });
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Highlight anomalous markers
      anomalyPositions.forEach((ap, i) => {
        const x = ap * w;
        const dir = i === 1 ? 1 : -1;
        const amp = i === 0 ? 58 : i === 1 ? 50 : 62;
        const base = midA + Math.sin(ap * 13 + phase) * 18 + Math.cos(ap * 29 - phase * 0.4) * 5;
        const y = base + dir * amp;
        spikes.push({ x, y, mag: amp, idx: i });

        // Vertical guide crosshair
        ctx.strokeStyle = 'rgba(196, 119, 80, 0.35)';
        ctx.lineWidth = 1;
        ctx.setLineDash([2, 3]);
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
        ctx.setLineDash([]);

        // Expanding target ring
        const pulse = 0.5 + 0.5 * Math.sin(phase * 2.5 + i * 2.1);
        ctx.strokeStyle = `rgba(196, 119, 80, ${(0.35 + pulse * 0.4).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(x, y, 7 + pulse * 5, 0, Math.PI * 2);
        ctx.stroke();

        // Solid copper point
        ctx.fillStyle = '#C47750';
        ctx.beginPath();
        ctx.arc(x, y, 3.6, 0, Math.PI * 2);
        ctx.fill();

        // Technical tag
        ctx.font = '10px "IBM Plex Mono", monospace';
        ctx.fillStyle = '#D8C9AD';
        const tagY = dir < 0 ? Math.max(16, y - 14) : Math.min(h - 10, y + 20);
        ctx.fillText(`Δ${(2.9 + i * 0.6).toFixed(1)}σ`, x + 10, tagY);
      });

      // Moving scan cursor
      const scanX = ((phase * 0.08) % 1) * w;
      const grad = ctx.createLinearGradient(scanX - 50, 0, scanX, 0);
      grad.addColorStop(0, 'rgba(197, 214, 106, 0)');
      grad.addColorStop(1, 'rgba(197, 214, 106, 0.14)');
      ctx.fillStyle = grad;
      ctx.fillRect(scanX - 50, 0, 50, h);
      ctx.strokeStyle = 'rgba(197, 214, 106, 0.55)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(scanX, 0);
      ctx.lineTo(scanX, h);
      ctx.stroke();

      if (!prefersReducedMotion) {
        phase += 0.016;
        rafId = requestAnimationFrame(draw);
      }
    };

    resize();
    draw();
    window.addEventListener('resize', resize);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <div className="relative w-full h-full min-h-[260px] sm:min-h-[320px] bg-aegis-bg2 border border-aegis-border overflow-hidden">
      <div className="flex items-center justify-between px-3.5 py-2 border-b border-aegis-borderSoft bg-aegis-surface/60">
        <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-aegis-muted">
          CH-01 / Multi-Sensor Envelope
        </span>
        <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-aegis-citron flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 bg-aegis-citron inline-block" />
          Illustrative Preview
        </span>
      </div>
      <canvas ref={canvasRef} className="w-full h-[calc(100%-33px)] block" aria-label="Animated illustrative scientific waveform" />
      <div className="absolute bottom-2.5 left-3.5 right-3.5 flex items-center justify-between pointer-events-none">
        <span className="font-mono text-[10px] text-aegis-muted/80">NORMAL SIGNAL</span>
        <span className="font-mono text-[10px] text-aegis-copper">● FLAGGED TRANSIENT</span>
      </div>
    </div>
  );
};
