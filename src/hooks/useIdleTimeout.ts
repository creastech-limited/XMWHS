import { useCallback, useEffect, useRef, useState } from 'react';

const STORAGE_KEY = 'lastActivity';
const ACTIVITY_EVENTS = ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart', 'click'] as const;

interface Options {
  idleMs: number;      // time before the warning appears
  warningMs: number;   // time the user has to respond
  enabled: boolean;    // only run when logged in
  onTimeout: () => void;
}

const readLastActivity = (): number => {
  const v = Number(localStorage.getItem(STORAGE_KEY));
  return Number.isFinite(v) && v > 0 ? v : Date.now();
};

export const useIdleTimeout = ({ idleMs, warningMs, enabled, onTimeout }: Options) => {
  const [isWarning, setIsWarning] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(Math.ceil(warningMs / 1000));

  const warningRef = useRef(false);
  const timedOutRef = useRef(false);
  const lastWriteRef = useRef(0);
  const onTimeoutRef = useRef(onTimeout);

  useEffect(() => {
    onTimeoutRef.current = onTimeout;
  }, [onTimeout]);

  const markActive = useCallback(() => {
    const now = Date.now();
    lastWriteRef.current = now;
    localStorage.setItem(STORAGE_KEY, String(now));
  }, []);

  const stayLoggedIn = useCallback(() => {
    markActive();
    warningRef.current = false;
    setIsWarning(false);
  }, [markActive]);

  useEffect(() => {
    if (!enabled) return;

    timedOutRef.current = false;
    if (!localStorage.getItem(STORAGE_KEY)) markActive();

    const onActivity = () => {
      if (warningRef.current) return;                     
      if (Date.now() - lastWriteRef.current < 1000) return; // throttle writes to 1/sec
      markActive();
    };

    const tick = () => {
      if (timedOutRef.current) return;
      const idle = Date.now() - readLastActivity();

      if (idle >= idleMs + warningMs) {
        timedOutRef.current = true;
        warningRef.current = false;
        setIsWarning(false);
        onTimeoutRef.current();
        return;
      }

      if (idle >= idleMs) {
        warningRef.current = true;
        setIsWarning(true);
        setSecondsLeft(Math.ceil((idleMs + warningMs - idle) / 1000));
      } else if (warningRef.current) {
        warningRef.current = false;
        setIsWarning(false);
      }
    };

    ACTIVITY_EVENTS.forEach((e) =>
      window.addEventListener(e, onActivity, { passive: true, capture: true })
    );
    document.addEventListener('visibilitychange', tick);
    const id = setInterval(tick, 1000);
    tick();

    return () => {
      ACTIVITY_EVENTS.forEach((e) =>
        window.removeEventListener(e, onActivity, { capture: true })
      );
      document.removeEventListener('visibilitychange', tick);
      clearInterval(id);
    };
  }, [enabled, idleMs, warningMs, markActive]);

  return { isWarning, secondsLeft, stayLoggedIn };
};