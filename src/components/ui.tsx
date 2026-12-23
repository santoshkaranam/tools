import { ExclamationTriangleIcon } from '@heroicons/react/24/outline';
import type { ReactNode, Ref, TextareaHTMLAttributes } from 'react';

/** Two-or-more option toggle, e.g. Encode | Decode. */
export function Segmented<T extends string | number>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="inline-flex rounded-xl border border-line bg-raised p-1"
    >
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-semibold transition ${
              active
                ? 'bg-neon-cyan text-bg shadow-glow-cyan'
                : 'text-muted hover:text-fg'
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function Toggle({
  checked,
  onChange,
  children,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  children: ReactNode;
}) {
  return (
    <label className="inline-flex cursor-pointer select-none items-center gap-2 text-sm text-muted hover:text-fg">
      <input
        type="checkbox"
        className="peer sr-only"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span
        aria-hidden="true"
        className="relative h-5 w-9 rounded-full border border-line bg-raised transition after:absolute after:left-0.5 after:top-0.5 after:size-3.5 after:rounded-full after:bg-muted after:transition peer-checked:border-neon-cyan peer-checked:after:translate-x-4 peer-checked:after:bg-neon-cyan peer-focus-visible:ring-2 peer-focus-visible:ring-neon-cyan"
      />
      {children}
    </label>
  );
}

/** Labelled monospace text area with an actions slot. */
export function CodeArea({
  id,
  label,
  actions,
  footer,
  invalid,
  className,
  ref,
  ...rest
}: TextareaHTMLAttributes<HTMLTextAreaElement> & {
  ref?: Ref<HTMLTextAreaElement>;
  id: string;
  label: string;
  actions?: ReactNode;
  footer?: ReactNode;
  invalid?: boolean;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="flex min-h-9 flex-wrap items-center justify-between gap-2">
        <label htmlFor={id} className="label">
          {label}
        </label>
        <div className="flex flex-wrap items-center gap-2">{actions}</div>
      </div>
      <textarea
        ref={ref}
        id={id}
        spellCheck={false}
        autoCapitalize="off"
        autoComplete="off"
        autoCorrect="off"
        className={`field min-h-48 resize-y leading-relaxed ${
          invalid ? 'border-danger focus:border-danger focus:ring-danger' : ''
        } ${className ?? ''}`}
        {...rest}
      />
      {footer}
    </div>
  );
}

export function ErrorNote({ children }: { children: ReactNode }) {
  return (
    <p
      role="alert"
      className="flex items-start gap-2 rounded-xl border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger"
    >
      <ExclamationTriangleIcon
        className="mt-0.5 size-4 shrink-0"
        aria-hidden="true"
      />
      <span>{children}</span>
    </p>
  );
}

export function Stat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <span className="text-xs text-muted">
      {label} <span className="font-mono text-fg">{value}</span>
    </span>
  );
}

export function Badge({
  children,
  tone = 'cyan',
}: {
  children: ReactNode;
  tone?: 'cyan' | 'lime' | 'pink' | 'yellow' | 'danger';
}) {
  const tones = {
    cyan: 'border-neon-cyan/50 text-neon-cyan bg-neon-cyan/10',
    lime: 'border-neon-lime/50 text-neon-lime bg-neon-lime/10',
    pink: 'border-neon-pink/50 text-neon-pink bg-neon-pink/10',
    yellow: 'border-neon-yellow/50 text-neon-yellow bg-neon-yellow/10',
    danger: 'border-danger/50 text-danger bg-danger/10',
  };
  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold ${tones[tone]}`}
    >
      {children}
    </span>
  );
}

/** Row with label + monospace value + copy. Used in result tables. */
export function ValueRow({
  label,
  value,
  action,
}: {
  label: ReactNode;
  value: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="grid grid-cols-1 items-center gap-1 border-b border-line/60 py-2.5 last:border-0 sm:grid-cols-[11rem_1fr_auto] sm:gap-3">
      <div className="text-sm text-muted">{label}</div>
      <div className="min-w-0 break-all font-mono text-sm text-fg">{value}</div>
      {action ? (
        <div className="justify-self-start sm:justify-self-end">{action}</div>
      ) : null}
    </div>
  );
}
