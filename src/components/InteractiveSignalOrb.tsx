import { MouseEvent, useEffect, useRef, useState } from 'react';

interface Node {
  x: number;
  y: number;
  baseX: number;
  baseY: number;
  vx: number;
  vy: number;
  radius: number;
  phase: number;
}

interface PulseWave {
  x: number;
  y: number;
  r: number;
  alpha: number;
}

/**
 * Pure visual, zero-text interactive kinetic signal constellation.
 * Responds to cursor movement with magnetic attraction and click-to-pulse waves.
 */
export function InteractiveSignalOrb() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointerRef = useRef<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });
  const wavesRef = useRef<PulseWave[]>([]);
  const [hovered, setHovered] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    let width = canvas.offsetWidth || 460;
    let height = canvas.offsetHeight || 460;

    const resize = () => {
      if (!canvas) return;
      width = canvas.offsetWidth || 460;
      height = canvas.offsetHeight || 460;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const cx = width / 2;
    const cy = height / 2;
    const ringCount = 22;
    const nodes: Node[] = Array.from({ length: ringCount }, (_, i) => {
      const angle = (i / ringCount) * Math.PI * 2;
      const ring = i % 3 === 0 ? 0.36 : i % 2 === 0 ? 0.25 : 0.14;
      const dist = Math.min(width, height) * ring;
      const bx = cx + Math.cos(angle) * dist;
      const by = cy + Math.sin(angle) * dist;
      return {
        x: bx,
        y: by,
        baseX: bx,
        baseY: by,
        vx: 0,
        vy: 0,
        radius: i % 3 === 0 ? 4.5 : 3,
        phase: i * 0.45,
      };
    });

    let rafId = 0;
    let t = 0;

    const render = () => {
      t += 0.018;
      ctx.clearRect(0, 0, width, height);

      const centerX = width / 2;
      const centerY = height / 2;
      const maxR = Math.min(width, height) * 0.42;

      // Subtle concentric orbital rings
      for (let rIdx = 1; rIdx <= 3; rIdx++) {
        const ringR = (maxR / 3) * rIdx;
        ctx.beginPath();
        ctx.arc(centerX, centerY, ringR, 0, Math.PI * 2);
        ctx.strokeStyle =
          rIdx === 2 ? 'rgba(205, 255, 140, 0.2)' : 'rgba(205, 255, 140, 0.09)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      // Rotating orbital sweep arc
      ctx.beginPath();
      ctx.arc(centerX, centerY, maxR * 0.68, t * 0.7, t * 0.7 + Math.PI * 0.65);
      ctx.strokeStyle = 'rgba(205, 255, 140, 0.55)';
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.stroke();

      // Update nodes with organic orbit + cursor magnetism
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        const angle = (i / nodes.length) * Math.PI * 2 + t * (i % 2 === 0 ? 0.14 : -0.1);
        const ring = i % 3 === 0 ? 0.37 : i % 2 === 0 ? 0.25 : 0.13;
        const dist = Math.min(width, height) * ring;
        const targetX = centerX + Math.cos(angle) * dist;
        const targetY = centerY + Math.sin(angle) * dist;

        let dx = targetX - n.x;
        let dy = targetY - n.y;

        if (pointerRef.current.active) {
          const pdx = pointerRef.current.x - n.x;
          const pdy = pointerRef.current.y - n.y;
          const pDist = Math.hypot(pdx, pdy);
          if (pDist < 140 && pDist > 1) {
            const force = ((140 - pDist) / 140) * 1.4;
            dx += (pdx / pDist) * force * 18;
            dy += (pdy / pDist) * force * 18;
          }
        }

        n.vx = (n.vx + dx * 0.06) * 0.82;
        n.vy = (n.vy + dy * 0.06) * 0.82;
        n.x += n.vx;
        n.y += n.vy;
      }

      // Draw glowing connections between nearby nodes
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const a = nodes[i];
          const b = nodes[j];
          const d = Math.hypot(a.x - b.x, a.y - b.y);
          if (d < 130) {
            const alpha = (1 - d / 130) * 0.42;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.strokeStyle = `rgba(205, 255, 140, ${alpha.toFixed(3)})`;
            ctx.lineWidth = 1.1;
            ctx.stroke();
          }
        }
      }

      // Draw central pulsing core
      const corePulse = 14 + Math.sin(t * 2.2) * 3;
      const coreGrad = ctx.createRadialGradient(centerX, centerY, 2, centerX, centerY, corePulse * 2.6);
      coreGrad.addColorStop(0, 'rgba(205, 255, 140, 0.95)');
      coreGrad.addColorStop(0.45, 'rgba(205, 255, 140, 0.25)');
      coreGrad.addColorStop(1, 'rgba(205, 255, 140, 0)');
      ctx.beginPath();
      ctx.arc(centerX, centerY, corePulse * 2.6, 0, Math.PI * 2);
      ctx.fillStyle = coreGrad;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(centerX, centerY, 7, 0, Math.PI * 2);
      ctx.fillStyle = '#cdff8c';
      ctx.fill();

      // Draw nodes
      for (const n of nodes) {
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.radius, 0, Math.PI * 2);
        ctx.fillStyle = n.radius > 3.5 ? '#cdff8c' : 'rgba(255, 255, 255, 0.85)';
        ctx.fill();
      }

      // Draw click pulse waves
      wavesRef.current = wavesRef.current.filter((w) => w.alpha > 0.02);
      for (const w of wavesRef.current) {
        w.r += 3.2;
        w.alpha *= 0.94;
        ctx.beginPath();
        ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(205, 255, 140, ${w.alpha.toFixed(3)})`;
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      if (!prefersReducedMotion) {
        rafId = requestAnimationFrame(render);
      }
    };

    render();
    return () => {
      window.removeEventListener('resize', resize);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, []);

  const handleMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    pointerRef.current = {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      active: true,
    };
  };

  const handleClick = (e: MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    wavesRef.current.push({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      r: 8,
      alpha: 0.9,
    });
  };

  return (
    <div
      data-testid="interactive-hero-orb"
      onMouseMove={handleMouseMove}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => {
        setHovered(false);
        pointerRef.current.active = false;
      }}
      onClick={handleClick}
      className={`relative aspect-square w-full cursor-pointer select-none rounded-full transition-transform duration-500 ${
        hovered ? 'scale-[1.02]' : 'scale-100'
      }`}
    >
      <canvas ref={canvasRef} className="h-full w-full" />
    </div>
  );
}
