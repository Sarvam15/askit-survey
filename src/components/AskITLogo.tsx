interface AskITLogoProps {
  className?: string;
}

/**
 * Transparent-background 3D cylindrical checkmark logo in AskIT's signature green palette.
 */
export function AskITLogo({ className = 'h-9 w-9' }: AskITLogoProps) {
  return (
    <svg
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="askit-long-arm" x1="48" y1="98" x2="104" y2="14" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#16a34a" />
          <stop offset="55%" stopColor="#22c55e" />
          <stop offset="100%" stopColor="#cdff8c" />
        </linearGradient>
        <linearGradient id="askit-short-arm" x1="16" y1="62" x2="64" y2="96" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0f5132" />
          <stop offset="50%" stopColor="#16a34a" />
          <stop offset="100%" stopColor="#4ade80" />
        </linearGradient>
        <linearGradient id="askit-cap" x1="12" y1="54" x2="36" y2="78" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#082a1c" />
          <stop offset="100%" stopColor="#15803d" />
        </linearGradient>
      </defs>

      {/* Long upward cylindrical arm */}
      <path
        d="M 46 92 L 98 18"
        stroke="url(#askit-long-arm)"
        strokeWidth="22"
        strokeLinecap="round"
      />

      {/* Short angled cylindrical arm */}
      <path
        d="M 22 66 L 56 92"
        stroke="url(#askit-short-arm)"
        strokeWidth="22"
        strokeLinecap="round"
      />

      {/* 3D extruded front circular end-cap */}
      <circle cx="22" cy="66" r="11" fill="url(#askit-cap)" />
      <circle cx="22" cy="66" r="10.2" stroke="#cdff8c" strokeOpacity="0.45" strokeWidth="1.2" />
    </svg>
  );
}
