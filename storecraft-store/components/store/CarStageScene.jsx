/**
 * Lightweight “3D” car stage — CSS perspective + SVG only (no Three.js).
 * Used on missing/404-style landings and branded empty states.
 * Skips under prefers-reduced-motion via CSS (.ccs--still / media query).
 */
export function CarStageScene({
  className = "",
  caption = "Looking for the right fitment…",
  size = "lg", // sm | md | lg | xl
}) {
  return (
    <div
      className={`ccs ccs--${size} ${className}`.trim()}
      aria-hidden="true"
    >
      <div className="ccs__stage">
        <div className="ccs__sky" />
        <div className="ccs__glow" />
        <div className="ccs__road">
          <span className="ccs__lane" />
          <span className="ccs__lane ccs__lane--2" />
          <span className="ccs__lane ccs__lane--3" />
        </div>
        <div className="ccs__speed">
          <span />
          <span />
          <span />
          <span />
        </div>
        <div className="ccs__car-wrap">
          <svg className="ccs__car" viewBox="0 0 220 100" role="presentation">
            <defs>
              <linearGradient id="ccs-body" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#1a1a1a" />
                <stop offset="45%" stopColor="#2b2b2b" />
                <stop offset="100%" stopColor="#111" />
              </linearGradient>
              <linearGradient id="ccs-accent" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#C41E1E" />
                <stop offset="100%" stopColor="#ff4d4d" />
              </linearGradient>
              <filter id="ccs-soft" x="-20%" y="-20%" width="140%" height="140%">
                <feDropShadow dx="0" dy="6" stdDeviation="4" floodColor="#000" floodOpacity="0.35" />
              </filter>
            </defs>
            {/* Ground shadow */}
            <ellipse className="ccs__shadow" cx="110" cy="88" rx="78" ry="7" fill="#0f172a" opacity="0.22" />
            <g className="ccs__body" filter="url(#ccs-soft)">
              {/* Lower body */}
              <path
                d="M28 62c4-10 14-16 28-18l18-12c6-4 12-6 20-6h36c10 0 18 3 24 10l16 18c4 4 10 6 16 7v8c0 3-2 5-5 5H33c-3 0-5-2-5-5z"
                fill="url(#ccs-body)"
              />
              {/* Red skirt / accent */}
              <path
                d="M34 74h152c2 0 3 1 3 2.5S188 79 186 79H34c-2 0-3-1-3-2.5S32 74 34 74z"
                fill="url(#ccs-accent)"
              />
              {/* Cabin glass */}
              <path
                d="M78 44c4-3 9-5 14-5h42c8 0 14 2 18 7l8 12H70z"
                fill="#93c5fd"
                opacity="0.55"
              />
              <path d="M78 44c4-3 9-5 14-5h20v19H70z" fill="#bfdbfe" opacity="0.35" />
              {/* Headlight */}
              <ellipse className="ccs__headlight" cx="198" cy="66" rx="7" ry="4" fill="#fef9c3" />
              {/* Taillight */}
              <rect x="30" y="62" width="6" height="8" rx="2" fill="#C41E1E" />
              {/* Wheels */}
              <g className="ccs__wheel ccs__wheel--r">
                <circle cx="62" cy="80" r="12" fill="#0a0a0a" />
                <circle cx="62" cy="80" r="6.5" fill="#e5e7eb" />
                <circle cx="62" cy="80" r="2.2" fill="#111" />
                <path d="M62 74v12M56 80h12" stroke="#9ca3af" strokeWidth="1.4" />
              </g>
              <g className="ccs__wheel ccs__wheel--f">
                <circle cx="168" cy="80" r="12" fill="#0a0a0a" />
                <circle cx="168" cy="80" r="6.5" fill="#e5e7eb" />
                <circle cx="168" cy="80" r="2.2" fill="#111" />
                <path d="M168 74v12M162 80h12" stroke="#9ca3af" strokeWidth="1.4" />
              </g>
            </g>
            {/* Floating accessory chips */}
            <g className="ccs__chip ccs__chip--1">
              <rect x="12" y="18" width="46" height="18" rx="9" fill="#fff" stroke="#e5e7eb" />
              <text x="35" y="30" textAnchor="middle" fontSize="8" fontFamily="system-ui,sans-serif" fill="#C41E1E" fontWeight="700">
                LED
              </text>
            </g>
            <g className="ccs__chip ccs__chip--2">
              <rect x="158" y="12" width="52" height="18" rx="9" fill="#fff" stroke="#e5e7eb" />
              <text x="184" y="24" textAnchor="middle" fontSize="8" fontFamily="system-ui,sans-serif" fill="#111" fontWeight="700">
                Body kit
              </text>
            </g>
          </svg>
        </div>
      </div>
      {caption ? <p className="ccs__caption">{caption}</p> : null}
    </div>
  );
}

export default CarStageScene;
