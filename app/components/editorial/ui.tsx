import Link from 'next/link';

type Tone = 'paper' | 'ink';

export function ArrowIcon({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" fill="none" className={className} aria-hidden="true">
      <path d="M4 10h11m0 0-4.5-4.5M15 10l-4.5 4.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Pill button with a rotating Lemon arrow "stamp". */
export function InkButton({
  href,
  children,
  tone = 'ink',
}: {
  href: string;
  children: React.ReactNode;
  tone?: Tone;
}) {
  const isInk = tone === 'ink';
  return (
    <Link
      href={href}
      className={`group inline-flex items-center justify-between gap-4 rounded-full pl-7 pr-2 py-2 text-base font-bold transition-all duration-300 hover:-translate-y-0.5 active:translate-y-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-garden ${
        isInk
          ? 'bg-garden text-white shadow-[0_14px_30px_-12px_rgba(var(--shadow-rgb),0.55)] hover:bg-spruce hover:shadow-[0_18px_36px_-12px_rgba(var(--shadow-rgb),0.6)]'
          : 'bg-white text-spruce shadow-[0_14px_30px_-12px_rgba(0,0,0,0.5)]'
      }`}
    >
      {children}
      <span className="w-10 h-10 rounded-full bg-lemon text-spruce flex items-center justify-center transition-transform duration-300 group-hover:-rotate-45">
        <ArrowIcon className="w-5 h-5" />
      </span>
    </Link>
  );
}

/** Hand-painted brush stroke, used under emphasized words. */
export function BrushStroke({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 300 24" preserveAspectRatio="none" className={className} aria-hidden="true">
      <path
        d="M4 15c38-7 84-10 130-9 52 1 98 4 162-2-40 6-92 12-150 12-50 0-98-1-142-1z"
        fill="currentColor"
      />
    </svg>
  );
}
