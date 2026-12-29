'use client';

import { useEffect, useState } from 'react';
import { BiCheckCircle, BiErrorCircle, BiInfoCircle, BiLoaderAlt, BiX } from 'react-icons/bi';

const listeners = new Set();
let toasts = [];
let nextId = 1;

function emit() {
  const snapshot = [...toasts];
  for (const listener of listeners) listener(snapshot);
}

function removeToast(id) {
  toasts = toasts.filter((t) => t.id !== id);
  emit();
}

function pushToast({ type = 'info', message = '', duration = 3800, id } = {}) {
  const toastId = id || `toast-${nextId++}`;
  const entry = {
    id: toastId,
    type,
    message: String(message || ''),
    duration,
  };
  const existingIdx = toasts.findIndex((t) => t.id === toastId);
  if (existingIdx >= 0) {
    toasts = toasts.map((t, i) => (i === existingIdx ? entry : t));
  } else {
    toasts = [entry, ...toasts].slice(0, 5);
  }
  emit();

  if (duration > 0 && type !== 'loading') {
    setTimeout(() => removeToast(toastId), duration);
  }
  return toastId;
}

export const toast = {
  success: (message, opts = {}) => pushToast({ type: 'success', message, duration: 3500, ...opts }),
  error: (message, opts = {}) => pushToast({ type: 'error', message, duration: 5000, ...opts }),
  info: (message, opts = {}) => pushToast({ type: 'info', message, duration: 3500, ...opts }),
  loading: (message, opts = {}) => pushToast({ type: 'loading', message, duration: 0, ...opts }),
  dismiss: (id) => {
    if (id) removeToast(id);
    else {
      toasts = [];
      emit();
    }
  },
};

function ToastIcon({ type }) {
  if (type === 'success') return <BiCheckCircle className="h-4 w-4 shrink-0 text-[var(--secondary)]" />;
  if (type === 'error') return <BiErrorCircle className="h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />;
  if (type === 'loading') return <BiLoaderAlt className="h-4 w-4 shrink-0 animate-spin text-[var(--primary)]" />;
  return <BiInfoCircle className="h-4 w-4 shrink-0 text-[var(--primary)]" />;
}

export default function Toaster() {
  const [items, setItems] = useState([]);

  useEffect(() => {
    listeners.add(setItems);
    return () => {
      listeners.delete(setItems);
    };
  }, []);

  if (items.length === 0) return null;

  return (
    <div
      className="fixed top-4 right-4 z-[100] flex w-full max-w-sm flex-col gap-2 pointer-events-none px-3 sm:px-0"
      aria-live="polite"
      aria-atomic="false"
    >
      {items.map((item) => {
        const accentClass =
          item.type === 'success'
            ? 'border-l-[var(--secondary)]'
            : item.type === 'error'
              ? 'border-l-red-600'
              : 'border-l-[var(--primary)]';

        return (
          <div
            key={item.id}
            role={item.type === 'error' ? 'alert' : 'status'}
            className={`toast-enter pointer-events-auto flex items-start gap-2.5 rounded-md border border-[var(--border)] border-l-2 ${accentClass} bg-[var(--bg)] px-3.5 py-2.5 text-sm text-[var(--fg)]`}
          >
            <span className="mt-0.5">
              <ToastIcon type={item.type} />
            </span>
            <p className="min-w-0 flex-1 leading-snug break-words">{item.message}</p>
            <button
              type="button"
              onClick={() => removeToast(item.id)}
              className="mt-0.5 shrink-0 text-[var(--fg-subtle)] hover:text-[var(--fg)] cursor-pointer"
              aria-label="Dismiss notification"
            >
              <BiX className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
