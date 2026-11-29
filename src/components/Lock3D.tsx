import { MouseEvent, useRef, useState } from 'react';

/**
 * Interactive 3D Padlock UI with layered metallic/emerald depth and cursor tilt.
 */
export function Lock3D() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [tilt, setTilt] = useState({ x: -6, y: 12 });

  const handleMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      x: -py * 22,
      y: px * 26,
    });
  };

  const handleMouseLeave = () => {
    setTilt({ x: -6, y: 12 });
  };

  return (
    <div
      ref={containerRef}
      data-testid="lock-3d"
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className="relative mx-auto flex h-64 w-64 cursor-pointer items-center justify-center sm:h-72 sm:w-72"
      style={{ perspective: '900px' }}
    >
      {/* Ambient lime glow behind lock */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute h-44 w-44 rounded-full bg-[#cdff8c]/30 blur-3xl"
      />

      {/* 3D Lock Assembly */}
      <div
        className="relative flex flex-col items-center transition-transform duration-300 ease-out"
        style={{
          transformStyle: 'preserve-3d',
          transform: `rotateX(${tilt.x.toFixed(1)}deg) rotateY(${tilt.y.toFixed(1)}deg)`,
        }}
      >
        {/* 3D Shackle */}
        <div
          className="h-20 w-28 rounded-t-full border-[14px] border-[#164e36] shadow-[inset_0_4px_8px_rgba(205,255,140,0.28),0_8px_16px_rgba(6,28,19,0.25)]"
          style={{
            transform: 'translateZ(8px) translateY(14px)',
          }}
        />

        {/* 3D Lock Body */}
        <div
          className="relative flex h-32 w-40 flex-col items-center justify-center rounded-3xl border border-[#cdff8c]/35 bg-gradient-to-br from-[#0d3b27] via-[#082a1c] to-[#04150e] shadow-[0_24px_48px_-12px_rgba(6,28,19,0.55),inset_0_2px_4px_rgba(255,255,255,0.18)]"
          style={{
            transform: 'translateZ(24px)',
          }}
        >
          {/* Specular top highlight */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-4 top-1.5 h-px bg-gradient-to-r from-transparent via-[#cdff8c]/60 to-transparent"
          />

          {/* Keyhole */}
          <div className="flex flex-col items-center">
            <div className="h-6 w-6 rounded-full bg-[#cdff8c] shadow-[0_0_18px_rgba(205,255,140,0.8)]" />
            <div className="-mt-1.5 h-7 w-3 rounded-b-md bg-[#cdff8c] shadow-[0_0_16px_rgba(205,255,140,0.65)]" />
          </div>
        </div>
      </div>
    </div>
  );
}
