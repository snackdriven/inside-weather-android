interface MoodFaceProps {
  level: 1 | 2 | 3 | 4 | 5;
  size?: number;
  className?: string;
}

// Custom geometric mood faces — minimal, distinctive, not stock emoji
export default function MoodFace({ level, size = 40, className = "" }: MoodFaceProps) {
  const stroke = "currentColor";
  const sw = 2.2;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      className={className}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {/* Eyes */}
      {level === 1 ? (
        // Awful — closed/distressed
        <>
          <path d="M12 16 L17 19" stroke={stroke} strokeWidth={sw} />
          <path d="M28 16 L23 19" stroke={stroke} strokeWidth={sw} />
        </>
      ) : level === 2 ? (
        // Bad — droopy
        <>
          <path d="M13 17 Q15 15 17 17" stroke={stroke} strokeWidth={sw} fill="none" />
          <path d="M23 17 Q25 15 27 17" stroke={stroke} strokeWidth={sw} fill="none" />
        </>
      ) : level === 3 ? (
        // Meh — flat dots
        <>
          <circle cx="14.5" cy="17" r="1.4" fill={stroke} />
          <circle cx="25.5" cy="17" r="1.4" fill={stroke} />
        </>
      ) : level === 4 ? (
        // Good — happy curves
        <>
          <path d="M13 17 Q15 14 17 17" stroke={stroke} strokeWidth={sw} fill="none" />
          <path d="M23 17 Q25 14 27 17" stroke={stroke} strokeWidth={sw} fill="none" />
        </>
      ) : (
        // Rad — bright stars/wide
        <>
          <circle cx="14.5" cy="16.5" r="1.6" fill={stroke} />
          <circle cx="25.5" cy="16.5" r="1.6" fill={stroke} />
        </>
      )}

      {/* Mouth */}
      {level === 1 ? (
        <path d="M13 28 Q20 22 27 28" stroke={stroke} strokeWidth={sw} fill="none" />
      ) : level === 2 ? (
        <path d="M14 27 Q20 24 26 27" stroke={stroke} strokeWidth={sw} fill="none" />
      ) : level === 3 ? (
        <path d="M14 26 L26 26" stroke={stroke} strokeWidth={sw} />
      ) : level === 4 ? (
        <path d="M14 24 Q20 30 26 24" stroke={stroke} strokeWidth={sw} fill="none" />
      ) : (
        <path d="M13 23 Q20 32 27 23 Q23 27 20 27 Q17 27 13 23 Z" stroke={stroke} strokeWidth={sw} fill={stroke} fillOpacity="0.15" />
      )}
    </svg>
  );
}
