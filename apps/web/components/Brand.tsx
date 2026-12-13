import { IconGrid } from './icons';
import { cx } from './ui';

export function Brand({
  tone = 'light',
  compact = false,
}: {
  tone?: 'light' | 'dark';
  compact?: boolean;
}) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-control bg-signal text-white shadow-panel">
        <IconGrid width={17} height={17} />
      </span>
      <div className="min-w-0">
        <p
          className={cx(
            'font-display text-[14px] font-semibold leading-none tracking-tight',
            tone === 'dark' ? 'text-paper' : 'text-ink',
          )}
        >
          AI Project OS
        </p>
        {compact ? null : (
          <p
            className={cx(
              'label-mono mt-1',
              tone === 'dark' ? 'text-white/60' : 'text-muted',
            )}
          >
            Project intelligence
          </p>
        )}
      </div>
    </div>
  );
}
