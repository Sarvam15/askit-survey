import { useEffect, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { AskITLogo } from './AskITLogo';

interface OpeningCurtainProps {
  onComplete?: () => void;
}

/**
 * Choreographed SaaS opening animation:
 * Displays a brief kinetic brand lockup + progress sweep, then parts smoothly
 * into the Heroic Landing Page.
 */
export function OpeningCurtain({ onComplete }: OpeningCurtainProps) {
  const shouldReduceMotion = useReducedMotion();
  const [visible, setVisible] = useState(() => !shouldReduceMotion);

  useEffect(() => {
    if (shouldReduceMotion) {
      onComplete?.();
      return;
    }
    const timer = window.setTimeout(() => {
      setVisible(false);
    }, 950);
    return () => window.clearTimeout(timer);
  }, [shouldReduceMotion]);

  return (
    <AnimatePresence onExitComplete={() => onComplete?.()}>
      {visible && (
        <motion.div
          data-testid="opening-curtain"
          initial={{ clipPath: 'inset(0% 0% 0% 0%)' }}
          exit={{
            clipPath: 'inset(0% 0% 100% 0%)',
            transition: { duration: 0.72, ease: [0.76, 0, 0.24, 1] },
          }}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#061c13] text-white"
        >
          <div className="relative flex flex-col items-center">
            <motion.div
              initial={{ scale: 0.84, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', damping: 22, stiffness: 260 }}
              className="flex h-20 w-20 items-center justify-center drop-shadow-[0_0_32px_rgba(205,255,140,0.45)]"
            >
              <AskITLogo className="h-16 w-16" />
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.16, duration: 0.45 }}
              className="mt-3 flex items-center gap-2 font-mono text-xs uppercase tracking-[0.28em] text-white/80"
            >
              <span>AskIT</span>
              <span className="text-[#cdff8c]">•</span>
              <span>2026</span>
            </motion.div>

            <div className="mt-6 h-[2px] w-44 overflow-hidden rounded-full bg-white/10">
              <motion.div
                initial={{ x: '-100%' }}
                animate={{ x: '0%' }}
                transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
                className="h-full w-full bg-gradient-to-r from-transparent via-[#cdff8c] to-[#cdff8c]"
              />
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
