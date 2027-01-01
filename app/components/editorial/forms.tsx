'use client';

import { useState, useEffect, useRef, forwardRef, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { nativePlugin } from '@/app/lib/nativeApp';
import { scrollBehavior } from '@/app/lib/scroll';
import Sifting from '@/app/components/Sifting';
import { FiEye, FiEyeOff } from 'react-icons/fi';

const inputClass =
  'w-full bg-white border border-field rounded-xl py-3 px-4 text-spruce placeholder:text-moss/75 ' +
  'focus:outline-none focus:ring-2 focus:ring-garden/40 focus:border-garden transition-colors';

type InputProps = React.InputHTMLAttributes<HTMLInputElement> & { label: string; id: string };

export const Field = forwardRef<HTMLInputElement, InputProps>(function Field({ label, id, className = '', ...props }, ref) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-bold text-spruce mb-2">{label}</label>
      <input ref={ref} id={id} className={`${inputClass} ${className}`} {...props} />
    </div>
  );
});

export function PasswordField({ label, id, ...props }: Omit<InputProps, 'type'>) {
  const [show, setShow] = useState(false);
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-bold text-spruce mb-2">{label}</label>
      <div className="relative">
        <input id={id} type={show ? 'text' : 'password'} className={`${inputClass} pr-12`} {...props} />
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full flex items-center justify-center text-moss hover:text-spruce transition-colors"
          aria-label={show ? 'Hide password' : 'Show password'}
        >
          {show ? <FiEyeOff className="w-4 h-4" /> : <FiEye className="w-4 h-4" />}
        </button>
      </div>
    </div>
  );
}

export function Spinner({ light = true }: { light?: boolean }) {
  return (
    <span
      className={`inline-block animate-spin h-4 w-4 border-2 rounded-full border-t-transparent ${light ? 'border-white' : 'border-spruce'}`}
      aria-hidden="true"
    />
  );
}

/** Full-width dark pill, the primary action on auth screens. */
export function InkSubmit({
  children,
  className = '',
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      className={`w-full flex items-center justify-center gap-2 rounded-full bg-garden text-white py-3.5 px-6 font-bold shadow-[0_14px_30px_-12px_rgba(var(--shadow-rgb),0.55)] transition-all duration-300 enabled:hover:-translate-y-0.5 disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-garden ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function OrDivider() {
  return (
    <div className="flex items-center gap-4 my-7 text-sm text-moss" role="separator">
      <span className="h-px flex-1 bg-spruce/15" />
      or
      <span className="h-px flex-1 bg-spruce/15" />
    </div>
  );
}

/**
 * Full-screen "working on it" screen: the sieve from the opening screen, and a line or two.
 * Matches the app's native reading screen (MainActivity.showOverlay), so a hand-off from one to
 * the other doesn't show.
 */
export function BusyScreen({ title, note }: { title: string; note: string }) {
  // Drawn on <body>, not in place: an animating parent would drag a fixed layer along with it.
  const onClient = useSyncExternalStore(() => () => {}, () => true, () => false);
  // In the app, its native reading screen waits for this one before uncovering the page.
  useEffect(() => {
    if (onClient) nativePlugin('RecipeReader')?.('handOff').catch(() => {});
  }, [onClient]);
  if (!onClient) return null;
  return createPortal(
    <motion.div
      role="status"
      aria-live="polite"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.25 }}
      className="fixed inset-0 z-[100] bg-mint flex flex-col items-center justify-center px-6 text-center"
    >
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: 0.05 }}>
        <Sifting />
      </motion.div>
      <h2 className="mt-5 font-display font-semibold text-spruce text-2xl leading-tight tracking-[-0.02em]">{title}</h2>
      <p className="mt-2 text-moss max-w-xs">{note}</p>
    </motion.div>,
    document.body,
  );
}

/** Once Google has handed back an account, until the app has signed in and moved on. */
export function SigningIn() {
  return <BusyScreen title="Signing you in." note="Getting your cookbook ready." />;
}

/** While a link is being read, until the filled-in form (or a way forward) shows. */
export function ReadingRecipe({ host }: { host?: string }) {
  return (
    <BusyScreen
      title="Reading the recipe."
      note={host ? `Pulling it from ${host}. This takes a few seconds.` : 'This takes a few seconds.'}
    />
  );
}

export function GoogleButton({ children, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className="w-full flex items-center justify-center gap-3 rounded-full bg-white border-2 border-spruce/15 text-spruce py-3 px-6 font-bold transition-colors hover:border-spruce/40 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-garden"
      {...props}
    >
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
        <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
        <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
        <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
        <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
      </svg>
      {children}
    </button>
  );
}

/**
 * Inline notice. "error" for failures, "note" for neutral heads-ups. It scrolls itself into view when
 * it appears, since the button that caused it can be a screen below on a phone. Clear the old one
 * before trying again, so a repeat shows up too.
 */
export function Notice({ tone = 'error', title, children }: { tone?: 'error' | 'note'; title?: string; children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    box.current?.scrollIntoView?.({ block: 'nearest', behavior: scrollBehavior() });
  }, []);

  return (
    <div
      ref={box}
      role={tone === 'error' ? 'alert' : 'status'}
      className={`scroll-my-24 mb-6 rounded-xl border-l-4 px-4 py-3 text-sm leading-relaxed ${
        tone === 'error' ? 'border-paprika bg-paprika/10 text-spruce' : 'border-garden bg-pistachio-soft text-spruce'
      }`}
    >
      {title && <p className="font-bold mb-0.5">{title}</p>}
      <div className="text-spruce/80">{children}</div>
    </div>
  );
}

export function AuthHeading({ title, lede, takeFocus = false }: {
  title: string;
  lede?: React.ReactNode;
  /** For a new step on the same page: moves screen readers and the keyboard to its heading. */
  takeFocus?: boolean;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (takeFocus) heading.current?.focus();
  }, [takeFocus]);

  return (
    <div className="mb-8">
      <h1 ref={heading} tabIndex={takeFocus ? -1 : undefined} className="font-display font-semibold text-spruce text-[clamp(2.25rem,4vw,3rem)] leading-[1] tracking-[-0.03em] mb-3 text-balance focus:outline-none">
        {title}
      </h1>
      {lede && <p className="text-moss leading-relaxed">{lede}</p>}
    </div>
  );
}

export function TextLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="font-bold text-spruce underline decoration-garden decoration-2 underline-offset-4 hover:decoration-[3px]">
      {children}
    </Link>
  );
}
