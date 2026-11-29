import { MouseEvent, ReactNode, useRef, useState } from 'react';

interface TiltedCardProps {
  children: ReactNode;
  className?: string;
  maxTilt?: number;
}

/**
 * React Bits-inspired 3D perspective tilt card with smooth spring return.
 */
export function TiltedCard({ children, className = '', maxTilt = 7 }: TiltedCardProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [transform, setTransform] = useState('perspective(900px) rotateX(0deg) rotateY(0deg)');

  const handleMove = (e: MouseEvent<HTMLDivElement>) => {
    if (!ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    const rotateY = px * maxTilt * 2;
    const rotateX = -py * maxTilt * 2;
    setTransform(`perspective(900px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) scale3d(1.01,1.01,1.01)`);
  };

  const handleLeave = () => {
    setTransform('perspective(900px) rotateX(0deg) rotateY(0deg) scale3d(1,1,1)');
  };

  return (
    <div
      ref={ref}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      style={{ transform, transition: 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)' }}
      className={className}
    >
      {children}
    </div>
  );
}
