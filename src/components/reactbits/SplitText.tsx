import { motion, useReducedMotion } from 'framer-motion';

interface SplitTextProps {
  text: string;
  className?: string;
  delay?: number;
  ready?: boolean;
}

export function SplitText({
  text,
  className = '',
  delay = 0,
  ready = true,
}: SplitTextProps) {
  const shouldReduceMotion = useReducedMotion();
  const words = text.split(' ');

  if (shouldReduceMotion) {
    return <span className={className}>{text}</span>;
  }

  return (
    <span className={`inline-flex flex-wrap gap-x-[0.26em] ${className}`}>
      {words.map((word, idx) => (
        <span key={`${word}-${idx}`} className="inline-block overflow-hidden">
          <motion.span
            className="inline-block"
            initial={{ y: '105%', opacity: 0 }}
            animate={ready ? { y: '0%', opacity: 1 } : { y: '105%', opacity: 0 }}
            transition={{
              type: 'spring',
              damping: 26,
              stiffness: 220,
              delay: ready ? delay + idx * 0.045 : 0,
            }}
          >
            {word}
          </motion.span>
        </span>
      ))}
    </span>
  );
}
