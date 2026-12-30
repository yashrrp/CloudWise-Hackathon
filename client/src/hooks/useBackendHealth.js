import { useCallback, useEffect, useRef, useState } from 'react';
import { getHealth } from '../services/api';

/**
 * Polls GET /health and also listens to the API client's "backend waking"
 * events so the UI can explain Render's free-tier sleep (about a minute to
 * wake after 15 minutes idle).
 */
export default function useBackendHealth(intervalMs = 60000) {
  const [state, setState] = useState({
    status: 'checking',
    data: null,
    latencyMs: null,
    checkedAt: null,
    waking: false,
    error: null,
  });
  const checkingRef = useRef(false);

  const check = useCallback(async () => {
    if (checkingRef.current) return;
    checkingRef.current = true;
    const started = typeof performance !== 'undefined' ? performance.now() : Date.now();
    setState((prev) => ({ ...prev, status: prev.status === 'online' ? 'online' : 'checking' }));
    try {
      const data = await getHealth();
      const ended = typeof performance !== 'undefined' ? performance.now() : Date.now();
      setState({
        status: 'online',
        data,
        latencyMs: Math.round(ended - started),
        checkedAt: new Date(),
        waking: false,
        error: null,
      });
    } catch (error) {
      setState((prev) => ({
        ...prev,
        status: 'offline',
        error: error?.message || 'Unreachable',
        checkedAt: new Date(),
        waking: false,
      }));
    } finally {
      checkingRef.current = false;
    }
  }, []);

  useEffect(() => {
    check();
    const timer = window.setInterval(check, intervalMs);

    const onVisible = () => {
      if (document.visibilityState === 'visible') check();
    };
    const onWaking = () => setState((prev) => ({ ...prev, waking: true }));
    const onAwake = () => {
      setState((prev) => ({ ...prev, waking: false }));
      check();
    };

    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('cloudwise:backend-waking', onWaking);
    window.addEventListener('cloudwise:backend-awake', onAwake);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('cloudwise:backend-waking', onWaking);
      window.removeEventListener('cloudwise:backend-awake', onAwake);
    };
  }, [check, intervalMs]);

  return { ...state, refresh: check };
}
