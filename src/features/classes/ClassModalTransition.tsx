import { forwardRef } from "react";
import Zoom, { type ZoomProps } from "@mui/material/Zoom";
import { useReducedMotion } from "framer-motion";

const ClassModalTransition = forwardRef<unknown, ZoomProps>(function ClassModalTransition(props, ref) {
  const reduceMotion = useReducedMotion();
  const { onEnter, style, timeout, ...transitionProps } = props;
  const handleEnter: ZoomProps["onEnter"] = (node, isAppearing) => {
    const trigger = document.activeElement;
    if (trigger instanceof HTMLElement && !node.contains(trigger) && node.offsetWidth && node.offsetHeight) {
      const triggerBounds = trigger.getBoundingClientRect();
      const modalBounds = node.getBoundingClientRect();
      const modalLeft = modalBounds.left + (modalBounds.width - node.offsetWidth) / 2;
      const modalTop = modalBounds.top + (modalBounds.height - node.offsetHeight) / 2;
      node.style.transformOrigin = `${triggerBounds.left + triggerBounds.width / 2 - modalLeft}px ${triggerBounds.top + triggerBounds.height / 2 - modalTop}px`;
    }
    onEnter?.(node, isAppearing);
  };

  return <Zoom
    {...transitionProps}
    ref={ref}
    onEnter={handleEnter}
    timeout={reduceMotion ? 0 : timeout}
    style={{ transformOrigin: "50% 50%", ...style }}
  />;
});

export default ClassModalTransition;
