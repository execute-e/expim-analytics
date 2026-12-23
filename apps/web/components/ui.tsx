'use client';

import { useEffect, useId, useRef, type ReactNode } from 'react';
import type { Loaded } from '@/lib/api';

/** Модальное окно или боковая панель на нативном <dialog>: ловушка фокуса и Esc из коробки. */
export function Dialog({
  title,
  side,
  onClose,
  children,
}: {
  title: string;
  side?: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const opener = document.activeElement as HTMLElement | null;
    if (!dialog.open) dialog.showModal();
    return () => {
      dialog.close();
      if (opener?.isConnected) opener.focus();
    };
  }, []);

  return (
    <dialog
      ref={ref}
      className={side ? 'dialog drawer' : 'dialog modal'}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onMouseDown={(event) => {
        if (side && event.target === event.currentTarget) onClose();
      }}
    >
      <div className="dialogBody">
        <header className="dialogHead">
          <h2 id={titleId}>{title}</h2>
          <button type="button" className="btn quiet" onClick={onClose}>
            Закрыть
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="errorBox" role="alert">
      <p>{message}</p>
      {onRetry && (
        <button type="button" className="btn" onClick={onRetry}>
          Повторить
        </button>
      )}
    </div>
  );
}

/** Единые состояния загрузки и ошибки. Дочерняя функция получает готовые данные. */
export function Load<T>({ state, children }: { state: Loaded<T>; children: (data: T) => ReactNode }) {
  if (state.error) return <ErrorBox message={state.error} onRetry={state.retry} />;
  if (state.data === undefined) return <p className="loading" role="status">Загружаем…</p>;
  return (
    <div className={state.loading ? 'stale' : undefined} aria-busy={state.loading}>
      {children(state.data)}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>;
}
