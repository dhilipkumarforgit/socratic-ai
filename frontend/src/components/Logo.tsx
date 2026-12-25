// "Socra" — the robot guide mark. Colours come from theme tokens.
export function Logo({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className="shrink-0">
      <rect width="64" height="64" rx="16" className="fill-navy" />
      <path d="M32 9 51 20v22L32 53 13 42V20Z" className="fill-navy stroke-primary" strokeWidth="2.5" strokeLinejoin="round" />
      <rect x="20" y="24" width="24" height="13" rx="6.5" className="fill-navy stroke-sky" strokeWidth="1.5" />
      <circle cx="27" cy="30.5" r="2.4" className="fill-sky" />
      <circle cx="37" cy="30.5" r="2.4" className="fill-sky" />
      <path d="M28 43h8" className="stroke-sky" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
