import { ReactNode } from 'react';
import { ArrowRight } from 'lucide-react';

interface UiverseGlowButtonProps {
  children: ReactNode;
  onClick?: () => void;
  className?: string;
  variant?: 'lime' | 'dark';
}

/**
 * Uiverse-inspired kinetic pill button with sliding icon & glowing halo.
 */
export function UiverseGlowButton({
  children,
  onClick,
  className = '',
  variant = 'lime',
}: UiverseGlowButtonProps) {
  const isLime = variant === 'lime';

  return (
    <button
      type="button"
      onClick={onClick}
      className={`group relative inline-flex min-h-[52px] cursor-pointer items-center gap-3 overflow-hidden rounded-full px-7 py-3.5 text-sm font-semibold tracking-tight transition-all duration-400 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-0.5 active:scale-[0.97] ${
        isLime
          ? 'bg-[#cdff8c] text-[#061c13] shadow-[0_0_32px_rgba(205,255,140,0.35)] hover:shadow-[0_0_46px_rgba(205,255,140,0.6)]'
          : 'bg-[#082a1c] text-white shadow-lg hover:bg-[#0f3d29]'
      } ${className}`}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/35 to-transparent transition-transform duration-700 group-hover:translate-x-full"
      />
      <span className="relative z-10 flex items-center gap-2.5">
        {children}
        <span
          className={`flex h-6 w-6 items-center justify-center rounded-full transition-transform duration-300 group-hover:translate-x-1 ${
            isLime ? 'bg-[#061c13] text-[#cdff8c]' : 'bg-[#cdff8c] text-[#061c13]'
          }`}
        >
          <ArrowRight className="h-3.5 w-3.5" />
        </span>
      </span>
    </button>
  );
}
