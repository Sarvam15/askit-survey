import { MouseEvent, useRef, useState } from 'react';

// 7x9 pixel matrix for a bold tech "?"
// 1 = outer body block, 2 = inner-edge glowing block
const QUESTION_MATRIX = [
  [0, 1, 1, 1, 1, 1, 0],
  [1, 2, 2, 1, 2, 2, 1],
  [1, 2, 0, 0, 0, 2, 1],
  [0, 0, 0, 0, 2, 1, 0],
  [0, 0, 0, 2, 1, 0, 0],
  [0, 0, 1, 2, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0],
  [0, 0, 1, 2, 1, 0, 0],
  [0, 0, 1, 2, 1, 0, 0],
];

const EXTRUSION_LAYERS = [-6, -12, -18, -24];

/**
 * True 3D extruded pixel-block question mark with deep rear extrusion layers
 * and glowing green inner edges.
 */
export function PixelQuestionMark3D() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [tilt, setTilt] = useState({ x: 10, y: 18 });
  const [pulsing, setPulsing] = useState(false);

  const handleMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      x: 10 - py * 26,
      y: 18 + px * 32,
    });
  };

  const handleMouseLeave = () => {
    setTilt({ x: 10, y: 18 });
  };

  const handleClick = () => {
    setPulsing(true);
    window.setTimeout(() => setPulsing(false), 600);
  };

  return (
    <div
      ref={containerRef}
      data-testid="pixel-question-3d"
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      onClick={handleClick}
      className="relative flex h-[280px] w-[220px] cursor-pointer select-none items-center justify-center sm:h-[340px] sm:w-[270px] lg:h-[380px] lg:w-[310px]"
    >
      {/* Smooth radial green aura outside the 3D perspective context (no blur-3xl box or Z-plane intersection) */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute -inset-16 z-0 rounded-full transition-transform duration-500 ease-out ${
          pulsing ? 'scale-115 opacity-100' : 'scale-100 opacity-90'
        }`}
        style={{
          background:
            'radial-gradient(circle, rgba(34, 197, 94, 0.28) 0%, rgba(34, 197, 94, 0.08) 44%, transparent 70%)',
        }}
      />

      {/* 3D Perspective Wrapper */}
      <div className="relative z-10 flex items-center justify-center" style={{ perspective: '950px' }}>
        {/* 3D Voxel Assembly */}
      <div
        className="relative grid grid-cols-7 gap-1.5 sm:gap-2"
        style={{
          transformStyle: 'preserve-3d',
          transition: 'transform 480ms cubic-bezier(0.16, 1, 0.3, 1)',
          transform: `rotateX(${tilt.x.toFixed(1)}deg) rotateY(${tilt.y.toFixed(1)}deg) ${
            pulsing ? 'scale3d(1.07, 1.07, 1.07)' : 'scale3d(1, 1, 1)'
          }`,
        }}
      >
        {QUESTION_MATRIX.flatMap((row, rIdx) =>
          row.map((cell, cIdx) => {
            const key = `${rIdx}-${cIdx}`;
            if (cell === 0) {
              return <div key={key} className="h-6 w-6 sm:h-7 sm:w-7 lg:h-8 lg:w-8" />;
            }

            const isInnerGlow = cell === 2;
            const frontZ = isInnerGlow ? 20 : 12;

            return (
              <div
                key={key}
                style={{
                  transformStyle: 'preserve-3d',
                  transform: `translateZ(${frontZ}px)`,
                  transition: 'transform 420ms cubic-bezier(0.16, 1, 0.3, 1)',
                }}
                className="group relative h-6 w-6 sm:h-7 sm:w-7 lg:h-8 lg:w-8"
              >
                {/* Stacked rear extrusion slices for solid 3D depth */}
                {EXTRUSION_LAYERS.map((z, layerIdx) => (
                  <div
                    key={z}
                    aria-hidden="true"
                    style={{ transform: `translateZ(${z}px)` }}
                    className={`absolute inset-0 rounded-[6px] ${
                      isInnerGlow
                        ? layerIdx < 2
                          ? 'bg-[#15803d]/90 border border-[#4ade80]/40'
                          : 'bg-[#062e1b]'
                        : 'bg-[#03120b] border border-[#0b2e1e]/60'
                    }`}
                  />
                ))}

                {/* Front 3D face */}
                <div
                  className={`absolute inset-0 rounded-[6px] transition-all duration-400 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:translate-z-[6px] ${
                    isInnerGlow
                      ? 'border border-[#cdff8c] bg-gradient-to-br from-[#14532d] via-[#166534] to-[#082a1c] shadow-[inset_0_0_14px_rgba(205,255,140,0.95),0_0_20px_rgba(34,197,94,0.75)]'
                      : 'border border-[#4ade80]/30 bg-gradient-to-br from-[#12452e] to-[#061c13] shadow-[inset_0_1px_2px_rgba(205,255,140,0.25)]'
                  }`}
                />
              </div>
            );
          })
        )}
      </div>
      </div>
    </div>
  );
}
