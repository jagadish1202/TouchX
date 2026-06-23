import { useState, useEffect, useRef } from 'react';

export default function useSmoothValue(targetValue, speed = 0.15) {
  const [displayValue, setDisplayValue] = useState(targetValue);
  const animationRef = useRef();
  const targetRef = useRef(targetValue);
  const currentRef = useRef(targetValue);

  useEffect(() => {
    targetRef.current = targetValue;

    if (!animationRef.current) {
      const tick = () => {
        const diff = targetRef.current - currentRef.current;
        if (Math.abs(diff) < 0.01) {
          currentRef.current = targetRef.current;
          setDisplayValue(targetRef.current);
          animationRef.current = null;
          return;
        }
        const newVal = currentRef.current + diff * speed;
        currentRef.current = newVal;
        setDisplayValue(newVal);
        animationRef.current = requestAnimationFrame(tick);
      };
      animationRef.current = requestAnimationFrame(tick);
    }
  }, [targetValue, speed]);

  useEffect(() => {
    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, []);

  return displayValue;
}
