interface LogoProps {
  size?: number;
  className?: string;
}

// Inside Weather logo — a tiny weather scene inside a rounded frame.
// A sun in the upper-left, a soft cloud drifting across, and one falling
// dot of "rain" — feelings, weather, all of it. Uses currentColor for theming.
export default function Logo({ size = 24, className = "" }: LogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-label="Inside Weather"
    >
      {/* Frame — the "inside" */}
      <rect
        x="2.5"
        y="2.5"
        width="19"
        height="19"
        rx="5"
        stroke="currentColor"
        strokeWidth="1.8"
        fill="none"
      />
      {/* Sun */}
      <circle cx="8" cy="9" r="2.4" fill="currentColor" />
      {/* Cloud — soft scallop */}
      <path
        d="M10 16 Q11.5 13.5 14 14 Q16 12.5 17.5 14.5 Q19 14.5 19 16 Q19 17.2 17.8 17.2 L11.2 17.2 Q10 17.2 10 16 Z"
        fill="currentColor"
        opacity="0.5"
      />
      {/* One drop of rain */}
      <circle cx="13" cy="19.2" r="0.9" fill="currentColor" />
    </svg>
  );
}
