import React, { useEffect, useRef, useState } from 'react';

interface RingCursorProps {
  disabled: boolean;
}

export const RingCursor: React.FC<RingCursorProps> = ({ disabled }) => {
  const ringRef = useRef<HTMLDivElement>(null);
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    if (disabled || typeof window === 'undefined') {
      setEnabled(false);
      return;
    }

    const finePointer = window.matchMedia('(pointer: fine) and (hover: hover)');
    if (!finePointer.matches) {
      setEnabled(false);
      return;
    }

    setEnabled(true);

    let rafId = 0;
    let targetX = -100;
    let targetY = -100;
    let currentX = -100;
    let currentY = -100;
    let visible = false;
    let hovering = false;

    const interactiveSelector = 'a, button, input, select, [data-cursor="interactive"]';

    const onMouseMove = (e: MouseEvent) => {
      targetX = e.clientX;
      targetY = e.clientY;
      if (!visible) {
        currentX = targetX;
        currentY = targetY;
        visible = true;
      }
      const target = e.target as HTMLElement | null;
      hovering = !!(target && target.closest(interactiveSelector));
    };

    const onMouseLeave = () => {
      visible = false;
    };

    const tick = () => {
      currentX += (targetX - currentX) * 0.2;
      currentY += (targetY - currentY) * 0.2;

      const el = ringRef.current;
      if (el) {
        const scale = hovering ? 1.45 : 1;
        el.style.opacity = visible ? '1' : '0';
        el.style.transform = `translate3d(${currentX - 16}px, ${currentY - 16}px, 0) scale(${scale})`;
        el.dataset.hover = hovering ? 'true' : 'false';
      }
      rafId = window.requestAnimationFrame(tick);
    };

    window.addEventListener('mousemove', onMouseMove, { passive: true });
    document.addEventListener('mouseleave', onMouseLeave);
    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseleave', onMouseLeave);
    };
  }, [disabled]);

  if (!enabled) return null;

  return <div ref={ringRef} className="landing-ring-cursor" aria-hidden="true" />;
};
