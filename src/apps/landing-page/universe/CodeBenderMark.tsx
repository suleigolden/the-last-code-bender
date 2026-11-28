import { useId } from 'react';

const LAYERS = 7;
const LAYER_GAP_PX = 3;

/**
 * Metallic, extruded `</>`-in-a-ring mark. Thickness is faked by stacking darker
 * copies of the artwork along the Z axis inside a preserve-3d parent.
 */
export function CodeBenderMark({ size = 220 }: { size?: number }) {
  const uid = useId().replace(/:/g, '');
  const metal = `metal-${uid}`;
  const rim = `rim-${uid}`;
  const sheen = `sheen-${uid}`;

  const art = (fill: string) => (
    <svg viewBox="0 0 200 200" width={size} height={size} aria-hidden="true" className="absolute inset-0">
      <circle cx="100" cy="100" r="82" fill="none" stroke={fill} strokeWidth="18" />
      <path d="M78 70 L48 100 L78 130" fill="none" stroke={fill} strokeWidth="13" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M122 70 L152 100 L122 130" fill="none" stroke={fill} strokeWidth="13" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M108 62 L90 104 H104 L92 140 L116 94 H102 Z" fill={fill} stroke={fill} strokeWidth="2" strokeLinejoin="round" />
    </svg>
  );

  return (
    <div className="relative" style={{ width: size, height: size, transformStyle: 'preserve-3d' }}>
      {Array.from({ length: LAYERS }, (_, i) => (
        <div
          key={i}
          className="absolute inset-0"
          style={{ transform: `translateZ(${-(LAYERS - i) * LAYER_GAP_PX}px)`, transformStyle: 'preserve-3d' }}
        >
          {art(`hsl(200 14% ${10 + i * 3}%)`)}
        </div>
      ))}
      <div className="absolute inset-0" style={{ transform: 'translateZ(2px)' }}>
        <svg viewBox="0 0 200 200" width={size} height={size} aria-hidden="true" className="absolute inset-0 overflow-visible">
          <defs>
            <linearGradient id={metal} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#f4f6f8" />
              <stop offset="0.28" stopColor="#8b98a9" />
              <stop offset="0.5" stopColor="#e9eef2" />
              <stop offset="0.72" stopColor="#4d5a69" />
              <stop offset="1" stopColor="#c6d0da" />
            </linearGradient>
            <linearGradient id={rim} x1="0" y1="1" x2="1" y2="0">
              <stop offset="0" stopColor="#00D9F5" stopOpacity="0.9" />
              <stop offset="0.45" stopColor="#00D9F5" stopOpacity="0" />
            </linearGradient>
            <linearGradient id={sheen} x1="-1" y1="0" x2="0" y2="0" gradientUnits="objectBoundingBox">
              <stop offset="0" stopColor="#fff" stopOpacity="0" />
              <stop offset="0.5" stopColor="#fff" stopOpacity="0.75" />
              <stop offset="1" stopColor="#fff" stopOpacity="0" />
              <animate attributeName="x1" values="-1;1.2" dur="7s" repeatCount="indefinite" />
              <animate attributeName="x2" values="0;2.2" dur="7s" repeatCount="indefinite" />
            </linearGradient>
          </defs>
          {[metal, rim, sheen].map((id) => (
            <g key={id} fill="none" stroke={`url(#${id})`} strokeLinecap="round" strokeLinejoin="round">
              <circle cx="100" cy="100" r="82" strokeWidth={id === metal ? 18 : 14} />
              <path d="M78 70 L48 100 L78 130" strokeWidth={id === metal ? 13 : 9} />
              <path d="M122 70 L152 100 L122 130" strokeWidth={id === metal ? 13 : 9} />
              <path d="M108 62 L90 104 H104 L92 140 L116 94 H102 Z" fill={`url(#${id})`} strokeWidth="2" />
            </g>
          ))}
          <circle cx="100" cy="100" r="73" fill="none" stroke="#000" strokeOpacity="0.35" strokeWidth="1.5" />
        </svg>
      </div>
    </div>
  );
}
