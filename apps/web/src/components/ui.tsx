import {
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  CircleExclamationPoint,
  CircleX,
  Info,
  LoaderCircle,
  type LucideIcon,
  TriangleExclamationPoint,
} from 'lucide-react';
import Link from 'next/link';
import type { ComponentProps, ReactNode } from 'react';
import type { Formatter } from '@/lib/format';
import type { Dictionary } from '@/lib/i18n/dictionaries';
import type { Role, TransferStatus } from '@/lib/types';

// Presentational building blocks. None of them hold state, so they render in Server and Client Components.
// They hold no text of their own either: callers pass labels from the reader's dictionary.

export const cx = (...parts: (string | false | null | undefined)[]): string =>
  parts.filter(Boolean).join(' ');

/* ── Layout ──────────────────────────────────────────────────────────────────────────────────────────── */

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  back,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  back?: { href: string; label: string };
}) {
  return (
    <header className="mb-8">
      {back && (
        <Link
          href={back.href}
          className="mb-3 inline-flex items-center gap-1 text-sm text-stone-500 hover:text-stone-900"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden />
          {back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          {eyebrow && (
            <p className="text-xs font-semibold tracking-wider text-brand-700 uppercase">{eyebrow}</p>
          )}
          <h1 className="mt-1 font-serif text-3xl font-semibold tracking-tight text-stone-900">{title}</h1>
          {description && <div className="mt-2 max-w-3xl text-sm text-stone-600">{description}</div>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </header>
  );
}

export function Card({ className, children, ...rest }: ComponentProps<'section'>) {
  return (
    <section {...rest} className={cx('rounded-xl border border-stone-200 bg-white shadow-xs', className)}>
      {children}
    </section>
  );
}

export function CardHeader({
  title,
  description,
  action,
  icon: Icon,
}: {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  icon?: LucideIcon;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-stone-100 px-5 py-4">
      <div className="flex min-w-0 items-start gap-2.5">
        {Icon && <Icon className="mt-0.5 h-4.5 w-4.5 shrink-0 text-brand-700" aria-hidden />}
        <div className="min-w-0">
          <h2 className="text-[15px] font-semibold text-stone-900">{title}</h2>
          {description && <p className="mt-0.5 text-sm text-stone-500">{description}</p>}
        </div>
      </div>
      {action}
    </div>
  );
}

export function CardBody({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cx('px-5 py-4', className)}>{children}</div>;
}

/* ── Actions ─────────────────────────────────────────────────────────────────────────────────────────── */

const BUTTON_VARIANTS = {
  primary:
    'bg-brand-800 text-white shadow-xs hover:bg-brand-900 disabled:bg-stone-300 disabled:text-stone-500',
  secondary:
    'border border-stone-300 bg-white text-stone-800 shadow-xs hover:bg-stone-50 disabled:bg-stone-50 disabled:text-stone-400',
  danger: 'bg-red-700 text-white shadow-xs hover:bg-red-800 disabled:bg-red-200',
  ghost: 'text-stone-600 hover:bg-stone-100 hover:text-stone-900 disabled:text-stone-400',
} as const;

const BUTTON_SIZES = {
  sm: 'h-8 px-3 text-[13px]',
  md: 'h-9.5 px-4 text-sm',
} as const;

export type ButtonVariant = keyof typeof BUTTON_VARIANTS;
export type ButtonSize = keyof typeof BUTTON_SIZES;

export function buttonClass(
  variant: ButtonVariant = 'primary',
  size: ButtonSize = 'md',
  className?: string,
): string {
  return cx(
    'inline-flex items-center justify-center gap-2 rounded-lg font-medium whitespace-nowrap transition-colors disabled:cursor-not-allowed',
    BUTTON_SIZES[size],
    BUTTON_VARIANTS[variant],
    className,
  );
}

export function Button({
  variant,
  size,
  loading = false,
  className,
  children,
  disabled,
  type = 'button',
  ...rest
}: ComponentProps<'button'> & { variant?: ButtonVariant; size?: ButtonSize; loading?: boolean }) {
  return (
    <button
      {...rest}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={buttonClass(variant, size, className)}
    >
      {loading && <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

export function ButtonLink({
  variant,
  size,
  className,
  ...rest
}: ComponentProps<typeof Link> & { variant?: ButtonVariant; size?: ButtonSize }) {
  return <Link {...rest} className={buttonClass(variant, size, className)} />;
}

export const linkClass = 'font-medium text-brand-700 underline-offset-2 hover:text-brand-900 hover:underline';

/* ── Status ──────────────────────────────────────────────────────────────────────────────────────────── */

const BADGE_TONES = {
  neutral: 'bg-stone-100 text-stone-700 ring-stone-200',
  green: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
  amber: 'bg-amber-50 text-amber-800 ring-amber-200',
  red: 'bg-red-50 text-red-800 ring-red-200',
  blue: 'bg-sky-50 text-sky-800 ring-sky-200',
  violet: 'bg-violet-50 text-violet-800 ring-violet-200',
} as const;

export type BadgeTone = keyof typeof BADGE_TONES;

export function Badge({
  tone = 'neutral',
  children,
  className,
}: {
  tone?: BadgeTone;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset',
        BADGE_TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

const TRANSFER_TONES: Record<TransferStatus, BadgeTone> = {
  PENDING: 'amber',
  COMPLETED: 'green',
  CANCELLED: 'neutral',
};

export function TransferStatusBadge({ status, label }: { status: TransferStatus; label: string }) {
  return <Badge tone={TRANSFER_TONES[status]}>{label}</Badge>;
}

const ROLE_TONES: Record<Role, BadgeTone> = {
  ADMIN: 'violet',
  REGISTRAR: 'green',
  CONVEYANCER: 'blue',
  AGENT: 'amber',
  AUDITOR: 'neutral',
};

export function RoleBadge({ role, label }: { role: Role; label: string }) {
  return <Badge tone={ROLE_TONES[role]}>{label}</Badge>;
}

const ALERT_STYLES = {
  info: { box: 'border-sky-200 bg-sky-50 text-sky-900', icon: Info, iconClass: 'text-sky-600' },
  success: {
    box: 'border-emerald-200 bg-emerald-50 text-emerald-900',
    icon: CircleCheck,
    iconClass: 'text-emerald-600',
  },
  warning: {
    box: 'border-amber-200 bg-amber-50 text-amber-900',
    icon: TriangleExclamationPoint,
    iconClass: 'text-amber-600',
  },
  error: { box: 'border-red-200 bg-red-50 text-red-900', icon: CircleX, iconClass: 'text-red-600' },
} as const;

export function Alert({
  tone = 'info',
  title,
  children,
  className,
  action,
}: {
  tone?: keyof typeof ALERT_STYLES;
  title?: ReactNode;
  children?: ReactNode;
  className?: string;
  action?: ReactNode;
}) {
  const style = ALERT_STYLES[tone];
  const Icon = style.icon;
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={cx('flex gap-3 rounded-lg border px-4 py-3 text-sm', style.box, className)}
    >
      <Icon className={cx('mt-0.5 h-4 w-4 shrink-0', style.iconClass)} aria-hidden />
      <div className="min-w-0 flex-1">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className={cx(Boolean(title) && 'mt-0.5', 'leading-relaxed')}>{children}</div>}
      </div>
      {action && <div className="shrink-0 self-center">{action}</div>}
    </div>
  );
}

/** A labelled pass/fail mark for integrity and verification results. */
export function CheckMark({ ok, label }: { ok: boolean; label: ReactNode }) {
  const Icon = ok ? CircleCheck : CircleExclamationPoint;
  return (
    <span
      className={cx('inline-flex items-center gap-1.5 font-medium', ok ? 'text-emerald-700' : 'text-red-700')}
    >
      <Icon className="h-4 w-4 shrink-0" aria-hidden />
      {label}
    </span>
  );
}

/* ── Data display ────────────────────────────────────────────────────────────────────────────────────── */

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  titleAs: Title = 'p',
}: {
  icon: LucideIcon;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  /** 'h1' when the empty state is the whole page, so the page still has a heading. */
  titleAs?: 'p' | 'h1' | 'h2';
}) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      <div className="flex h-11 w-11 items-center justify-center rounded-full bg-stone-100">
        <Icon className="h-5 w-5 text-stone-500" aria-hidden />
      </div>
      <Title className="mt-3 text-sm font-semibold text-stone-900">{title}</Title>
      {description && <p className="mt-1 max-w-sm text-sm text-stone-500">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export interface DetailItem {
  label: ReactNode;
  value: ReactNode;
  hint?: ReactNode;
}

export function DetailList({ items, className }: { items: DetailItem[]; className?: string }) {
  return (
    <dl className={cx('divide-y divide-stone-100', className)}>
      {items.map((item, index) => (
        <div key={index} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-3 px-5 py-2.5 text-sm">
          <dt className="text-stone-500">{item.label}</dt>
          <dd className="min-w-0 text-stone-900">
            {item.value}
            {item.hint && <p className="mt-0.5 text-xs text-stone-500">{item.hint}</p>}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function Stat({
  label,
  value,
  hint,
  icon: Icon,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon: LucideIcon;
}) {
  return (
    <Card className="px-5 py-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-stone-500">{label}</p>
        <Icon className="h-4 w-4 text-stone-400" aria-hidden />
      </div>
      <p className="mt-2 font-serif text-3xl font-semibold tracking-tight text-stone-900 tabular-nums">
        {value}
      </p>
      {hint && <p className="mt-1 text-xs text-stone-500">{hint}</p>}
    </Card>
  );
}

export function Table({
  children,
  caption,
  minWidth = 'min-w-[640px]',
}: {
  children: ReactNode;
  caption: string;
  /** Below this width the table scrolls sideways instead of squeezing its columns. */
  minWidth?: string;
}) {
  return (
    <div className="overflow-x-auto">
      <table className={cx('w-full border-collapse text-left text-sm', minWidth)}>
        <caption className="sr-only">{caption}</caption>
        {children}
      </table>
    </div>
  );
}

export function Th({ children, className }: { children?: ReactNode; className?: string }) {
  return (
    <th
      scope="col"
      className={cx(
        'border-b border-stone-200 bg-stone-50/70 px-4 py-2.5 text-xs font-semibold tracking-wide text-stone-500 uppercase first:pl-5 last:pr-5',
        className,
      )}
    >
      {children}
    </th>
  );
}

export function Td({ children, className }: { children?: ReactNode; className?: string }) {
  return (
    <td className={cx('border-b border-stone-100 px-4 py-3 align-top first:pl-5 last:pr-5', className)}>
      {children}
    </td>
  );
}

/** Previous/next paging for list pages; `href` builds the URL for a page number. */
export function Pagination({
  page,
  pageSize,
  total,
  href,
  t,
  f,
}: {
  page: number;
  pageSize: number;
  total: number;
  href: (page: number) => string;
  t: Dictionary;
  f: Formatter;
}) {
  if (total === 0) return null;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const first = (page - 1) * pageSize + 1;
  const last = Math.min(total, page * pageSize);
  return (
    <nav
      aria-label={t.common.pagination}
      className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-sm text-stone-600"
    >
      <p className="tabular-nums">{t.common.range(f.count(first), f.count(last), f.count(total))}</p>
      {pages > 1 && (
        <div className="flex items-center gap-2">
          {page > 1 && (
            <ButtonLink href={href(page - 1)} variant="secondary" size="sm">
              <ChevronLeft className="h-4 w-4" aria-hidden /> {t.common.previous}
            </ButtonLink>
          )}
          <span className="tabular-nums">{t.common.pageOf(f.count(page), f.count(pages))}</span>
          {page < pages && (
            <ButtonLink href={href(page + 1)} variant="secondary" size="sm">
              {t.common.next} <ChevronRight className="h-4 w-4" aria-hidden />
            </ButtonLink>
          )}
        </div>
      )}
    </nav>
  );
}

/* ── Forms ───────────────────────────────────────────────────────────────────────────────────────────── */

export const inputClass =
  'block w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 shadow-xs placeholder:text-stone-400 focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20 focus:outline-none disabled:bg-stone-50 disabled:text-stone-500';

export function Field({
  label,
  htmlFor,
  hint,
  optional = false,
  children,
  className,
}: {
  label: ReactNode;
  htmlFor: string;
  hint?: ReactNode;
  /** The reader's word for "(optional)", shown after the label of a field that may be left empty. */
  optional?: string | false;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium text-stone-800">
        {label}
        {optional && <span className="ml-1 font-normal text-stone-400">{optional}</span>}
      </label>
      {children}
      {hint && (
        <p id={`${htmlFor}-hint`} className="mt-1.5 text-xs text-stone-500">
          {hint}
        </p>
      )}
    </div>
  );
}

export function Input({ className, ...rest }: ComponentProps<'input'>) {
  return <input {...rest} className={cx(inputClass, className)} />;
}

export function Select({ className, children, ...rest }: ComponentProps<'select'>) {
  return (
    <select {...rest} className={cx(inputClass, 'pr-8', className)}>
      {children}
    </select>
  );
}

export function Textarea({ className, ...rest }: ComponentProps<'textarea'>) {
  return <textarea {...rest} className={cx(inputClass, 'min-h-20', className)} />;
}

/** Inline error under a form, announced to screen readers. */
export function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <Alert tone="error" className="mt-4">
      {message}
    </Alert>
  );
}
