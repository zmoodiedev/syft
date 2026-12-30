import Image from 'next/image';

/**
 * The Syft wordmark, straight from the brand package: green and copper on cream and white,
 * ivory ("reversed") on dark, and all green on sage, where copper is too faint to see. The colours are part of the artwork, so text-* classes don't apply.
 */
interface LogoProps {
  /** Size: a height, with w-auto. */
  className?: string;
  variant?: 'colour' | 'reversed' | 'green';
}

export default function Logo({ className = 'h-[40px] w-auto', variant = 'colour' }: LogoProps) {
  return (
    <Image
      src={`/images/branding/syft-wordmark-${variant}.svg`}
      alt="Syft"
      width={1021}
      height={472}
      loading="eager"
      className={`inline-block align-middle ${className}`}
    />
  );
}
