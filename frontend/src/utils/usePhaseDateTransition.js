import { useEffect, useRef } from 'react';
import { getIndiaDateKey } from './phaseSelection';

export const usePhaseDateTransition = (onDateChange) => {
  const onDateChangeRef = useRef(onDateChange);

  useEffect(() => {
    onDateChangeRef.current = onDateChange;
  }, [onDateChange]);

  useEffect(() => {
    let lastDateKey = getIndiaDateKey();
    const intervalId = window.setInterval(() => {
      const currentDateKey = getIndiaDateKey();
      if (currentDateKey === lastDateKey) return;

      lastDateKey = currentDateKey;
      onDateChangeRef.current();
    }, 60_000);

    return () => window.clearInterval(intervalId);
  }, []);
};
