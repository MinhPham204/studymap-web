import { useEffect, useRef, type ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";

type DirectionalTabPanelProps = {
  activeIndex: number;
  children: ReactNode;
  className?: string;
};

export default function DirectionalTabPanel({
  activeIndex,
  children,
  className,
}: DirectionalTabPanelProps) {
  const previousIndex = useRef(activeIndex);
  const reduceMotion = useReducedMotion();
  const direction = activeIndex >= previousIndex.current ? 1 : -1;

  useEffect(() => {
    previousIndex.current = activeIndex;
  }, [activeIndex]);

  return (
    <motion.div
      key={activeIndex}
      className={className}
      initial={{ opacity: 0, x: reduceMotion ? 0 : direction * 24 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: reduceMotion ? 0 : 0.2, ease: "easeOut" }}
    >
      {children}
    </motion.div>
  );
}
