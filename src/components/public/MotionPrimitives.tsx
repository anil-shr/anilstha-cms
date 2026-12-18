import React from 'react';
import { motion, useScroll, useSpring, useReducedMotion } from 'motion/react';
import { useTheme } from '../../context/ThemeContext';
import { getMotionPreset } from '../../lib/motionConfig';

export const EASE_EDITORIAL = [0.22, 1, 0.36, 1] as const;

/**
 * Top hairline reading progress indicator synced with scroll position.
 */
export const ScrollProgressBar: React.FC = () => {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 280,
    damping: 36,
    restDelta: 0.001,
  });

  return (
    <motion.div
      aria-hidden="true"
      className="fixed top-0 left-0 right-0 h-[2px] z-[60] origin-left bg-blue-600 dark:bg-sky-400 pointer-events-none print:hidden"
      style={{ scaleX }}
    />
  );
};

/**
 * Page transition wrapper paired with <AnimatePresence mode="wait">,
 * synced live with the admin-selected Site Animation Style.
 */
export const PageTransition: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { animationStyle } = useTheme();
  const prefersReduced = useReducedMotion();
  const preset = getMotionPreset(prefersReduced ? 'none' : animationStyle);

  if (prefersReduced || animationStyle === 'none') {
    return <>{children}</>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: Math.min(preset.yOffset, 10) }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: preset.yOffset > 0 ? -6 : 0 }}
      transition={{ duration: preset.pageDuration, ease: preset.ease }}
    >
      {children}
    </motion.div>
  );
};

interface RevealProps {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  y?: number;
}

/**
 * Smooth viewport-triggered scroll reveal obeying admin animation style
 * and user reduced-motion preferences.
 */
export const Reveal: React.FC<RevealProps> = ({
  children,
  className = '',
  delay = 0,
  y,
}) => {
  const { animationStyle } = useTheme();
  const prefersReduced = useReducedMotion();
  const preset = getMotionPreset(prefersReduced ? 'none' : animationStyle);

  if (prefersReduced || animationStyle === 'none') {
    return <div className={className}>{children}</div>;
  }

  const effectiveY = animationStyle === 'minimal' ? 0 : y ?? preset.yOffset;

  return (
    <motion.div
      initial={{ opacity: 0, y: effectiveY }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 'some' }}
      transition={{
        duration: preset.duration,
        delay: Math.min(delay, 0.25),
        ease: preset.ease,
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
};
