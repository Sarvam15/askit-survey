import { ReactNode } from 'react';
import { motion, useReducedMotion } from 'framer-motion';

interface AnimatedContentProps {
  children: ReactNode;
  delay?: number;
  className?: string;
  yOffset?: number;
}

export function AnimatedContent({
  children,
  delay = 0,
  className = '',
  yOffset = 26,
}: AnimatedContentProps) {
  const shouldReduceMotion = useReducedMotion();

  if (shouldReduceMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: yOffset, scale: 0.98 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: false, amount: 0.14 }}
      transition={{
        type: 'spring',
        damping: 26,
        stiffness: 210,
        delay,
      }}
    >
      {children}
    </motion.div>
  );
}
