"use client";

import { useCallback, useEffect, useState } from "react";
import { api, errorMessage } from "./api";

type State<T> = { key: string | null; nonce: number; data: T | null; error: string | null };

/** Anything after "#" only distinguishes cache keys (e.g. per signed-in user); it is not sent. */
const defaultFetcher = <T,>(key: string) => api<T>(key.split("#")[0]);

/**
 * Loads data for `key` (by default an API path). State is only updated from
 * promise callbacks, results for an outdated key are ignored, and the previous
 * data stays visible while a `reload()` is in flight.
 *
 * `fetcher` must be stable (define it at module level).
 */
export function useApiQuery<T>(key: string | null, fetcher: (key: string) => Promise<T> = defaultFetcher<T>) {
  const [nonce, setNonce] = useState(0);
  const [state, setState] = useState<State<T>>({ key: null, nonce: -1, data: null, error: null });

  useEffect(() => {
    if (!key) return;
    let cancelled = false;
    fetcher(key).then(
      (data) => !cancelled && setState({ key, nonce, data, error: null }),
      (err) => !cancelled && setState((s) => ({ key, nonce, data: s.key === key ? s.data : null, error: errorMessage(err) })),
    );
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fetcher is required to be stable
  }, [key, nonce]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);
  const mutate = useCallback((update: (d: T) => T) => setState((s) => (s.data ? { ...s, data: update(s.data) } : s)), []);

  const sameKey = state.key === key;
  return {
    data: sameKey ? state.data : null,
    error: sameKey && state.nonce === nonce ? state.error : null,
    loading: !sameKey || state.nonce !== nonce,
    reload,
    mutate,
  };
}
