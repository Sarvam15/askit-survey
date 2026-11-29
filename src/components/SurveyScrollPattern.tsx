import { ReactNode, RefObject } from 'react';
import {
  motion,
  MotionValue,
  useReducedMotion,
  useScroll,
  useTransform,
} from 'framer-motion';

interface SurveyScrollPatternProps {
  targetRef: RefObject<HTMLElement | null>;
  variant?: 'survey' | 'privacy' | 'study';
}

interface Floating3DNodeProps {
  className: string;
  clipPath?: string;
  style?: {
    y: MotionValue<string>;
    rotate: MotionValue<number>;
    scale?: MotionValue<number>;
  };
  children?: ReactNode;
}

function Floating3DNode({ className, clipPath, style, children }: Floating3DNodeProps) {
  return (
    <motion.div
      style={style}
      whileHover={{
        scale: 1.14,
        rotate: 14,
        transition: { type: 'spring', stiffness: 260, damping: 18 },
      }}
      className={`pointer-events-auto cursor-pointer transition-shadow duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] hover:drop-shadow-[0_0_28px_rgba(34,197,94,0.55)] ${className}`}
    >
      {/* 3D green glow behind the shape */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-4 -z-10 rounded-3xl bg-radial from-[#4ade80]/30 via-[#22c55e]/14 to-transparent blur-xl"
      />
      <div
        style={clipPath ? { clipPath } : undefined}
        className="relative h-full w-full border-2 border-[#22c55e]/35 bg-gradient-to-br from-[#cdff8c]/20 via-[#22c55e]/10 to-transparent shadow-[0_20px_44px_-12px_rgba(22,163,74,0.24)] backdrop-blur-[2px]"
      >
        {children}
      </div>
    </motion.div>
  );
}

// Distinct non-repeating polygon clip-paths
const HEXAGON_CLIP = 'polygon(25% 4%, 75% 4%, 98% 50%, 75% 96%, 25% 96%, 2% 50%)';
const OCTAGON_CLIP =
  'polygon(30% 2%, 70% 2%, 98% 30%, 98% 70%, 70% 98%, 30% 98%, 2% 70%, 2% 30%)';
const PENTAGON_CLIP = 'polygon(50% 3%, 97% 37%, 79% 94%, 21% 94%, 3% 37%)';
const SHIELD_CLIP = 'polygon(12% 4%, 88% 4%, 96% 42%, 50% 97%, 4% 42%)';
const TRIANGLE_CLIP = 'polygon(50% 4%, 96% 92%, 4% 92%)';

/**
 * Scroll-triggered 3D geometric background patterns with glowing green depth.
 * Uses unique, non-repeating shapes across sections and reacts to scroll + hover.
 */
export function SurveyScrollPattern({
  targetRef,
  variant = 'survey',
}: SurveyScrollPatternProps) {
  const shouldReduceMotion = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: targetRef,
    offset: ['start end', 'end start'],
  });

  const ySlow = useTransform(scrollYProgress, [0, 1], ['-6%', '9%']);
  const yFast = useTransform(scrollYProgress, [0, 1], ['9%', '-11%']);
  const rotateSlow = useTransform(scrollYProgress, [0, 1], [-8, 52]);
  const rotateReverse = useTransform(scrollYProgress, [0, 1], [10, -45]);
  const scalePulse = useTransform(scrollYProgress, [0, 0.5, 1], [0.94, 1.07, 0.96]);

  return (
    <div
      aria-hidden="true"
      data-testid={`scroll-pattern-${variant}`}
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      {/* Visible shifting dot-grid layer */}
      <motion.div
        style={shouldReduceMotion ? undefined : { y: ySlow }}
        className={`bg-dot-grid absolute -inset-12 ${
          variant === 'privacy' ? 'opacity-55' : variant === 'study' ? 'opacity-50' : 'opacity-65'
        }`}
      />

      {/* Privacy / Lock section: Shield + Chamfered Octagon */}
      {variant === 'privacy' && (
        <>
          <Floating3DNode
            clipPath={SHIELD_CLIP}
            style={
              shouldReduceMotion
                ? undefined
                : { y: yFast, rotate: rotateSlow, scale: scalePulse }
            }
            className="absolute top-[10%] left-[4%] h-44 w-40"
          >
            <div
              style={{ clipPath: SHIELD_CLIP }}
              className="absolute inset-5 bg-[#cdff8c]/20"
            />
          </Floating3DNode>

          <Floating3DNode
            clipPath={OCTAGON_CLIP}
            style={
              shouldReduceMotion
                ? undefined
                : { y: ySlow, rotate: rotateReverse, scale: scalePulse }
            }
            className="absolute right-[5%] bottom-[12%] h-36 w-36"
          >
            <div
              style={{ clipPath: OCTAGON_CLIP }}
              className="absolute inset-5 border border-[#16a34a]/40 bg-[#22c55e]/15"
            />
          </Floating3DNode>
        </>
      )}

      {/* Study section: Pentagon + Tilted Rhombus */}
      {variant === 'study' && (
        <>
          <Floating3DNode
            clipPath={PENTAGON_CLIP}
            style={
              shouldReduceMotion
                ? undefined
                : { y: ySlow, rotate: rotateReverse, scale: scalePulse }
            }
            className="absolute top-[8%] right-[6%] h-44 w-44"
          >
            <div
              style={{ clipPath: PENTAGON_CLIP }}
              className="absolute inset-6 bg-[#cdff8c]/20"
            />
          </Floating3DNode>

          <Floating3DNode
            style={
              shouldReduceMotion
                ? undefined
                : { y: yFast, rotate: rotateSlow, scale: scalePulse }
            }
            className="absolute bottom-[14%] left-[4%] h-32 w-32 rotate-45 rounded-2xl"
          >
            <div className="absolute inset-5 rounded-xl border border-dashed border-[#16a34a]/45" />
          </Floating3DNode>
        </>
      )}

      {/* Survey section: 5 distinct non-repeating shapes along the 15-question scroll */}
      {variant === 'survey' && (
        <>
          {/* 1. Hexagon */}
          <Floating3DNode
            clipPath={HEXAGON_CLIP}
            style={
              shouldReduceMotion
                ? undefined
                : { y: yFast, rotate: rotateSlow, scale: scalePulse }
            }
            className="absolute top-[7%] left-[4%] h-44 w-48"
          >
            <div
              style={{ clipPath: HEXAGON_CLIP }}
              className="absolute inset-6 bg-[#cdff8c]/22"
            />
          </Floating3DNode>

          {/* 2. Tilted Diamond / Rhombus */}
          <Floating3DNode
            style={
              shouldReduceMotion
                ? undefined
                : { y: ySlow, rotate: rotateReverse, scale: scalePulse }
            }
            className="absolute top-[25%] right-[5%] h-36 w-36 rotate-45 rounded-2xl"
          >
            <div className="absolute inset-5 rounded-xl border border-dashed border-[#16a34a]/45" />
          </Floating3DNode>

          {/* 3. Octagon */}
          <Floating3DNode
            clipPath={OCTAGON_CLIP}
            style={
              shouldReduceMotion
                ? undefined
                : { y: yFast, rotate: rotateSlow, scale: scalePulse }
            }
            className="absolute top-[46%] left-[5%] h-44 w-44"
          >
            <div
              style={{ clipPath: OCTAGON_CLIP }}
              className="absolute inset-6 bg-[#22c55e]/18"
            />
          </Floating3DNode>

          {/* 4. Rounded Prism Triangle */}
          <Floating3DNode
            clipPath={TRIANGLE_CLIP}
            style={
              shouldReduceMotion
                ? undefined
                : { y: ySlow, rotate: rotateReverse, scale: scalePulse }
            }
            className="absolute top-[66%] right-[5%] h-44 w-44"
          >
            <div
              style={{ clipPath: TRIANGLE_CLIP }}
              className="absolute inset-6 bg-[#cdff8c]/20"
            />
          </Floating3DNode>

          {/* 5. Chamfered Pentagon */}
          <Floating3DNode
            clipPath={PENTAGON_CLIP}
            style={
              shouldReduceMotion
                ? undefined
                : { y: yFast, rotate: rotateSlow, scale: scalePulse }
            }
            className="absolute top-[85%] left-[6%] h-40 w-40"
          >
            <div
              style={{ clipPath: PENTAGON_CLIP }}
              className="absolute inset-5 bg-[#22c55e]/18"
            />
          </Floating3DNode>
        </>
      )}
    </div>
  );
}
