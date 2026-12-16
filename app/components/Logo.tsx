/**
 * The Syft wordmark. Drawn from two transparent masks made from the brand logo, so the letters
 * follow the surrounding text colour (set it with a text-* class) and the rays and falling dots
 * take the accent: Paprika on light backgrounds, Lemon on dark ones.
 */
interface LogoProps {
  /** Size (height, with w-auto) and colour, e.g. "h-[34px] w-auto text-garden". */
  className?: string;
  accent?: 'paprika' | 'lemon';
}

const mask = (file: string): React.CSSProperties => ({
  maskImage: `url(/images/branding/${file})`,
  WebkitMaskImage: `url(/images/branding/${file})`,
  maskSize: 'contain',
  WebkitMaskSize: 'contain',
  maskRepeat: 'no-repeat',
  WebkitMaskRepeat: 'no-repeat',
  maskPosition: 'center',
  WebkitMaskPosition: 'center',
});

export default function Logo({ className = 'h-[40px] w-auto text-garden', accent = 'paprika' }: LogoProps) {
  return (
    <span role="img" aria-label="Syft" className={`relative inline-block align-middle aspect-[1301/957] ${className}`}>
      <span aria-hidden="true" className="absolute inset-0 bg-current" style={mask('logo-mask.png')} />
      <span
        aria-hidden="true"
        className={`absolute inset-0 ${accent === 'lemon' ? 'bg-lemon' : 'bg-paprika'}`}
        style={mask('logo-accent-mask.png')}
      />
    </span>
  );
}
