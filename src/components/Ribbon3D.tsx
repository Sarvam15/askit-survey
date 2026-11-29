import { MouseEvent, useState } from 'react';

const RIBBON_ITEMS = [
  { text: '100% SECURE', bold: true },
  { text: '•', bold: false },
  { text: 'ONE RESPONSE PER ROLL NUMBER', bold: false },
  { text: '•', bold: false },
  { text: 'PRIVATE BY DESIGN', bold: false },
  { text: '•', bold: false },
  { text: 'ZERO THIRD-PARTY TRACKERS', bold: false },
  { text: '•', bold: false },
];

/**
 * Interactive 3D tilted rolling ribbon positioned directly behind the Lock body,
 * merging with the dark green Hero above and bleeding to the screen edges.
 */
export function Ribbon3D() {
  const [tilt, setTilt] = useState({ rx: 14, rz: -5.5 });

  const handleMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    setTilt({
      rx: 14 - py * 10,
      rz: -5.5 + px * 2.5,
    });
  };

  const handleMouseLeave = () => {
    setTilt({ rx: 14, rz: -5.5 });
  };

  return (
    <div
      data-testid="ribbon-3d"
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      aria-hidden="true"
      className="pointer-events-auto absolute inset-x-[-10%] top-32 z-0 flex h-36 items-center justify-center overflow-visible sm:top-36 sm:h-44 lg:top-1/2 lg:h-52 lg:-translate-y-1/2"
      style={{ perspective: '1000px' }}
    >
      <div
        className="w-full border-y border-[#cdff8c]/35 bg-gradient-to-r from-[#061c13] via-[#0d3b27] to-[#061c13] py-4 shadow-[0_24px_60px_-15px_rgba(6,28,19,0.45)]"
        style={{
          transformStyle: 'preserve-3d',
          transition: 'transform 500ms cubic-bezier(0.16, 1, 0.3, 1)',
          transform: `rotateX(${tilt.rx.toFixed(1)}deg) rotateZ(${tilt.rz.toFixed(1)}deg)`,
        }}
      >
        <div className="ribbon-marquee flex w-max items-center gap-8 whitespace-nowrap font-mono text-xs uppercase tracking-[0.26em] text-[#cdff8c] sm:text-sm">
          {[...RIBBON_ITEMS, ...RIBBON_ITEMS, ...RIBBON_ITEMS].map((item, idx) => (
            <span
              key={`${item.text}-${idx}`}
              className={
                item.bold
                  ? 'font-extrabold tracking-[0.22em] text-white drop-shadow-[0_0_12px_rgba(205,255,140,0.7)]'
                  : item.text === '•'
                  ? 'text-white/40'
                  : 'font-semibold'
              }
            >
              {item.text}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
