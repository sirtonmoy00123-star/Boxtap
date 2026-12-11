import colour from '../../brand/baksho-logo-colour.svg';
import white from '../../brand/baksho-logo-white.svg';

/** The Baksho logo (mark and word). The white version shows in dark mode. Set the height with className. */
export function Logo({ className = 'h-12' }: { className?: string }) {
  return (
    <picture className="contents">
      <source srcSet={white} media="(prefers-color-scheme: dark)" />
      <img src={colour} alt="Baksho" width={311} height={100} className={`w-auto ${className}`} />
    </picture>
  );
}
