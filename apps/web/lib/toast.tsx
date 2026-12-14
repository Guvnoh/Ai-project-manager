'use client';

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { IconX } from '@/components/icons';

type ToastKind = 'success' | 'error' | 'info';

interface ToastItem {
  id: number;
  kind: ToastKind;
  message: string;
}

interface ToastContextValue {
  push: (kind: ToastKind, message: string) => void;
  success: (message: string) => void;
  error: (message: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const TONE: Record<ToastKind, { bar: string; text: string }> = {
  success: { bar: 'bg-teal', text: 'text-ink' },
  error: { bar: 'bg-danger', text: 'text-ink' },
  info: { bar: 'bg-signal', text: 'text-ink' },
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const counter = useRef(0);

  const remove = useCallback((id: number) => {
    setItems((current) => current.filter((item) => item.id !== id));
  }, []);

  const push = useCallback(
    (kind: ToastKind, message: string) => {
      const id = ++counter.current;
      setItems((current) => [...current.slice(-3), { id, kind, message }]);
      window.setTimeout(() => remove(id), 4600);
    },
    [remove],
  );

  const value = useMemo<ToastContextValue>(
    () => ({
      push,
      success: (message: string) => push('success', message),
      error: (message: string) => push('error', message),
    }),
    [push],
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-4 z-[80] flex flex-col items-center gap-2 px-4 sm:items-end sm:pr-6">
        {items.map((item) => (
          <div
            key={item.id}
            role={item.kind === 'error' ? 'alert' : 'status'}
            className="animate-rise pointer-events-auto flex w-full max-w-sm items-stretch overflow-hidden rounded-control border border-line bg-surface shadow-lift"
          >
            <span
              className={`ml-3.5 mt-3.5 h-1.5 w-1.5 shrink-0 rounded-full ${TONE[item.kind].bar}`}
            />
            <p
              className={`flex-1 py-3 pl-2.5 pr-1 text-[13px] leading-snug ${TONE[item.kind].text}`}
            >
              {item.message}
            </p>
            <button
              type="button"
              onClick={() => remove(item.id)}
              className="grid h-11 w-11 shrink-0 place-items-center text-muted transition-colors hover:text-ink"
              aria-label="Dismiss notification"
            >
              <IconX width={14} height={14} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within ToastProvider');
  }
  return context;
}
