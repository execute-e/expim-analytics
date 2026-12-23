'use client';

import type { ApiError } from '@expim/contracts';
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';

export class RequestError extends Error {}

const UNAVAILABLE = 'Нет связи с сервером данных. Проверьте, что API запущен, и повторите.';

export async function request<T>(path: string, init?: { method?: string; body?: unknown; signal?: AbortSignal }): Promise<T> {
  let response: Response;
  let text: string;
  try {
    response = await fetch(`/api${path}`, {
      method: init?.method ?? 'GET',
      signal: init?.signal,
      cache: 'no-store',
      headers: init?.body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: init?.body === undefined ? undefined : JSON.stringify(init.body),
    });
    text = await response.text();
  } catch (error) {
    if (init?.signal?.aborted) throw error;
    throw new RequestError(UNAVAILABLE);
  }
  if (!response.ok) {
    let message: string | undefined;
    if (response.status < 500) {
      try {
        message = (JSON.parse(text) as ApiError).message;
      } catch {
        message = `Запрос отклонён (${response.status}).`;
      }
    }
    throw new RequestError(message ?? UNAVAILABLE);
  }
  return (text ? JSON.parse(text) : undefined) as T;
}

/* Общий счётчик изменений: после записи все открытые запросы повторяются. */
let version = 0;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
export function refreshData(): void {
  version += 1;
  listeners.forEach((listener) => listener());
}

export interface Loaded<T> {
  data?: T;
  error?: string;
  loading: boolean;
  retry: () => void;
}

export function useApi<T>(path: string | null): Loaded<T> {
  const current = useSyncExternalStore(subscribe, () => version, () => 0);
  const [state, setState] = useState<{ path?: string; data?: T; error?: string; done?: string }>({});
  const [attempt, setAttempt] = useState(0);
  const token = `${path}|${current}|${attempt}`;

  useEffect(() => {
    if (path === null) return;
    const controller = new AbortController();
    request<T>(path, { signal: controller.signal }).then(
      (data) => setState({ path, data, done: token }),
      (error: Error) => {
        if (!controller.signal.aborted) setState({ path, error: error.message, done: token });
      },
    );
    return () => controller.abort();
  }, [path, token]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  // Старые данные показываем только для того же запроса, чтобы не выдать чужой фильтр за текущий.
  const same = state.path === path;
  return {
    data: same ? state.data : undefined,
    error: same && state.done === token ? state.error : undefined,
    loading: path !== null && state.done !== token,
    retry,
  };
}
