/** Stylised render of the two lantern mockups (stand-ins for real STL previews). */
export function Lantern({ variant }: { variant: "pleated" | "ribbed" }) {
  const id = `glow-${variant}`;
  return (
    <svg viewBox="0 0 200 140" width="100%" height="100%" aria-hidden>
      <defs>
        <radialGradient id={id} cx="50%" cy="52%" r="55%">
          <stop offset="0%" stopColor="#ffe9c4" />
          <stop offset="55%" stopColor="#f6c27f" />
          <stop offset="100%" stopColor="#d98a3c" />
        </radialGradient>
        <radialGradient id={`${id}-halo`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(255,190,110,0.35)" />
          <stop offset="100%" stopColor="rgba(255,190,110,0)" />
        </radialGradient>
      </defs>
      <ellipse cx="100" cy="66" rx="80" ry="60" fill={`url(#${id}-halo)`} />
      {variant === "pleated" ? (
        <g>
          <path d="M72 30 Q100 22 128 30 L134 104 Q100 112 66 104 Z" fill={`url(#${id})`} />
          {Array.from({ length: 9 }, (_, i) => {
            const t = (i + 1) / 10;
            const x1 = 72 + t * 56;
            const x2 = 66 + t * 68;
            return <path key={i} d={`M${x1} ${28 - Math.sin(t * Math.PI) * 4} L${x2} ${106 + Math.sin(t * Math.PI) * 4}`} stroke="rgba(160,90,30,0.35)" strokeWidth="1.2" />;
          })}
        </g>
      ) : (
        <g>
          <path d="M80 28 C64 44 62 88 78 106 L122 106 C138 88 136 44 120 28 Z" fill={`url(#${id})`} />
          {Array.from({ length: 8 }, (_, i) => {
            const y = 36 + i * 9.5;
            const bulge = Math.sin(((y - 28) / 78) * Math.PI) * 16;
            return <path key={i} d={`M${82 - bulge} ${y} Q100 ${y + 3} ${118 + bulge} ${y}`} fill="none" stroke="rgba(160,90,30,0.35)" strokeWidth="1.2" />;
          })}
        </g>
      )}
      <rect x="84" y="106" width="32" height="12" rx="3" fill="#1a1a1c" />
      <rect x="76" y="117" width="48" height="5" rx="2.5" fill="#111" />
    </svg>
  );
}
