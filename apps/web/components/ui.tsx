'use client';

import {
  cloneElement,
  isValidElement,
  useEffect,
  useId,
  useRef,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactElement,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import { IconChevronDown, IconX } from './icons';
import { STATUS_META, type DocumentStatus } from '@/lib/types';

export function cx(
  ...values: Array<string | false | null | undefined>
): string {
  return values.filter(Boolean).join(' ');
}

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
type ButtonSize = 'sm' | 'md';

const BUTTON_BASE =
  'inline-flex items-center justify-center gap-2 rounded-control font-medium transition-colors disabled:pointer-events-none disabled:opacity-50 whitespace-nowrap';

const BUTTON_VARIANT: Record<ButtonVariant, string> = {
  primary: 'bg-signal-strong text-white hover:bg-[#b64120] active:bg-[#a83c1c]',
  secondary:
    'border border-line bg-surface text-ink hover:bg-paper-2 active:bg-paper-2',
  ghost: 'text-ink-soft hover:bg-paper-2 hover:text-ink',
  danger: 'bg-danger text-white hover:bg-[#981a11]',
};

const BUTTON_SIZE: Record<ButtonSize, string> = {
  sm: 'h-10 px-3 text-[12.5px] sm:h-8 sm:px-2.5',
  md: 'h-10 px-3.5 text-[13.5px]',
};

export function Button({
  variant = 'primary',
  size = 'md',
  className,
  type = 'button',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
}) {
  return (
    <button
      type={type}
      className={cx(
        BUTTON_BASE,
        BUTTON_VARIANT[variant],
        BUTTON_SIZE[size],
        className,
      )}
      {...props}
    />
  );
}

export function IconButton({
  className,
  label,
  tone = 'default',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  label: string;
  tone?: 'default' | 'danger';
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cx(
        'inline-flex h-10 w-10 items-center justify-center rounded-control border border-transparent text-muted transition-colors hover:border-line hover:bg-paper-2 hover:text-ink disabled:pointer-events-none disabled:opacity-40 sm:h-8 sm:w-8',
        tone === 'danger' && 'hover:text-danger',
        className,
      )}
      {...props}
    />
  );
}

const FIELD_BASE =
  'w-full rounded-control border border-line bg-paper-2 text-ink placeholder:text-muted focus:border-signal focus:bg-surface disabled:opacity-60';

export function Input({
  className,
  ...props
}: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cx(FIELD_BASE, 'h-10 px-3 text-[13.5px]', className)}
      {...props}
    />
  );
}

export function Textarea({
  className,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cx(
        FIELD_BASE,
        'min-h-[96px] resize-y px-3 py-2.5 text-[13.5px] leading-relaxed',
        className,
      )}
      {...props}
    />
  );
}

export function Select({
  className,
  children,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className="relative w-full">
      <select
        className={cx(
          FIELD_BASE,
          'h-10 appearance-none pl-3 pr-9 text-[13.5px]',
          className,
        )}
        {...props}
      >
        {children}
      </select>
      <IconChevronDown
        width={14}
        height={14}
        className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted"
      />
    </div>
  );
}

export function Field({
  label,
  hint,
  htmlFor,
  children,
  className,
}: {
  label: string;
  hint?: string;
  htmlFor?: string;
  children: ReactNode;
  className?: string;
}) {
  const generatedId = useId();
  const element = isValidElement(children)
    ? (children as ReactElement<{ id?: string }>)
    : null;
  const id = htmlFor ?? element?.props.id ?? generatedId;
  const control =
    element && !element.props.id ? cloneElement(element, { id }) : children;

  return (
    <div className={cx('space-y-1.5', className)}>
      <label htmlFor={id} className="label-mono block text-muted">
        {label}
      </label>
      {control}
      {hint ? <p className="text-[11.5px] text-muted">{hint}</p> : null}
    </div>
  );
}

export function Panel({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return <section className={cx('panel min-w-0', className)}>{children}</section>;
}

export function PanelHeader({
  eyebrow,
  title,
  description,
  action,
  className,
}: {
  eyebrow?: string;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cx(
        'flex flex-wrap items-start justify-between gap-3 border-b border-line px-4 py-3.5 sm:px-5',
        className,
      )}
    >
      <div className="min-w-0">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <h2 className="font-display text-[15px] font-semibold tracking-tight text-ink">
            {title}
          </h2>
          {eyebrow ? (
            <span className="label-mono text-muted">{eyebrow}</span>
          ) : null}
        </div>
        {description ? (
          <p className="mt-1 text-[12.5px] leading-relaxed text-muted">
            {description}
          </p>
        ) : null}
      </div>
      {action ? <div className="flex shrink-0 items-center gap-2">{action}</div> : null}
    </div>
  );
}

type BadgeTone = 'neutral' | 'slate' | 'signal' | 'teal' | 'amber' | 'danger';

const BADGE_TONE: Record<BadgeTone, string> = {
  neutral: 'bg-paper-2 text-ink-soft',
  slate: 'bg-slate-soft text-slate',
  signal: 'bg-signal-soft text-signal-ink',
  teal: 'bg-teal-soft text-teal',
  amber: 'bg-amber-soft text-amber',
  danger: 'bg-danger-soft text-danger',
};

export function Badge({
  tone = 'neutral',
  className,
  children,
}: {
  tone?: BadgeTone;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10.5px] font-medium uppercase tracking-[0.09em]',
        BADGE_TONE[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

const DOT_TONE: Record<BadgeTone, string> = {
  neutral: 'bg-muted',
  slate: 'bg-slate',
  signal: 'bg-signal',
  teal: 'bg-teal',
  amber: 'bg-amber',
  danger: 'bg-danger',
};

export function StatusPill({ status }: { status: DocumentStatus }) {
  const meta = STATUS_META[status];
  return (
    <Badge tone={meta.tone}>
      <span
        className={cx(
          'h-1.5 w-1.5 rounded-full',
          DOT_TONE[meta.tone],
          status === 'PROCESSING' && 'animate-pulse',
        )}
      />
      {meta.label}
    </Badge>
  );
}

export function Spinner({
  size = 16,
  className,
}: {
  size?: number;
  className?: string;
}) {
  return (
    <span
      role="status"
      aria-label="Loading"
      className={cx(
        'inline-block animate-spin rounded-full border-2 border-line-strong border-t-signal',
        className,
      )}
      style={{ width: size, height: size }}
    />
  );
}

export function EmptyState({
  title,
  description,
  action,
  className,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cx(
        'flex flex-col items-start gap-2 px-5 py-10 sm:items-center sm:text-center',
        className,
      )}
    >
      <h3 className="font-display text-[16px] font-semibold tracking-tight">
        {title}
      </h3>
      {description ? (
        <p className="max-w-sm text-[12.5px] leading-relaxed text-muted">
          {description}
        </p>
      ) : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}

export function useDialogBehavior(open: boolean, onClose: () => void) {
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const panel = panelRef.current;
    const previous = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusables = () =>
      panel
        ? Array.from(
            panel.querySelectorAll<HTMLElement>(
              'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
            ),
          ).filter((element) => element.offsetParent !== null)
        : [];

    const initial =
      panel?.querySelector<HTMLElement>(
        '[data-autofocus], input:not([type="hidden"]):not([disabled]), textarea:not([disabled]), select:not([disabled])',
      ) ?? focusables()[0];
    const frame = window.requestAnimationFrame(() => initial?.focus());

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeRef.current();
        return;
      }
      if (event.key !== 'Tab') return;

      const items = focusables();
      if (!panel || items.length === 0) {
        event.preventDefault();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;

      if (!panel.contains(active)) {
        event.preventDefault();
        first.focus();
        return;
      }
      if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKey);
    return () => {
      window.cancelAnimationFrame(frame);
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
      if (previous && document.contains(previous)) previous.focus();
    };
  }, [open]);

  return panelRef;
}

export function Modal({
  open,
  title,
  description,
  onClose,
  children,
  footer,
}: {
  open: boolean;
  title: string;
  description?: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const panelRef = useDialogBehavior(open, onClose);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="absolute inset-0"
        style={{ backgroundColor: 'rgba(21, 23, 26, 0.55)' }}
        onClick={onClose}
      />
      <div
        ref={panelRef}
        tabIndex={-1}
        className="animate-rise relative max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-panel border border-line bg-surface p-5 shadow-lift"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-display text-[17px] font-semibold tracking-tight">
              {title}
            </h2>
            {description ? (
              <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted">
                {description}
              </p>
            ) : null}
          </div>
          <IconButton label="Close dialog" onClick={onClose}>
            <IconX width={15} height={15} />
          </IconButton>
        </div>
        <div className="mt-4">{children}</div>
        {footer ? (
          <div className="mt-5 flex justify-end gap-2">{footer}</div>
        ) : null}
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  busy,
  tone = 'danger',
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  description?: string;
  confirmLabel?: string;
  busy?: boolean;
  tone?: 'danger' | 'primary';
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const panelRef = useDialogBehavior(open, onCancel);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="absolute inset-0"
        style={{ backgroundColor: 'rgba(21, 23, 26, 0.55)' }}
        onClick={onCancel}
      />
      <div
        ref={panelRef}
        tabIndex={-1}
        className="animate-rise relative w-full max-w-md rounded-panel border border-line bg-surface p-5 shadow-lift"
      >
        <h2 className="font-display text-[17px] font-semibold tracking-tight">
          {title}
        </h2>
        {description ? (
          <p className="mt-2 text-[13px] leading-relaxed text-muted">
            {description}
          </p>
        ) : null}
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" onClick={onCancel} disabled={busy}>
            Cancel
          </Button>
          <Button
            variant={tone === 'danger' ? 'danger' : 'primary'}
            onClick={onConfirm}
            disabled={busy}
          >
            {busy ? <Spinner size={14} /> : null}
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
