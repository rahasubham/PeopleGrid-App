import React from 'react';

interface AppLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_MAP = {
  sm: 'w-8 h-8',
  md: 'w-9 h-9',
  lg: 'w-11 h-11',
  xl: 'w-14 h-14',
};

/** Unique Hyrloom woven-H geometric brand mark */
export function AppLogo({ size = 'md', className = '' }: AppLogoProps) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`${SIZE_MAP[size]} shrink-0 ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="hyrloom-bg" x1="2" y1="2" x2="46" y2="46" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#14b8a6" />
          <stop offset="48%" stopColor="#0f766e" />
          <stop offset="100%" stopColor="#08212b" />
        </linearGradient>
        <linearGradient id="hyrloom-pillar" x1="12" y1="10" x2="36" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#f8fafc" />
          <stop offset="100%" stopColor="#ccfbf1" />
        </linearGradient>
        <linearGradient id="hyrloom-ribbon" x1="14" y1="30" x2="34" y2="18" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#2dd4bf" />
          <stop offset="100%" stopColor="#99f6e4" />
        </linearGradient>
        <linearGradient id="hyrloom-spark" x1="21" y1="20" x2="27" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fde68a" />
          <stop offset="100%" stopColor="#f59e0b" />
        </linearGradient>
      </defs>

      {/* Rounded squircle emblem */}
      <rect width="48" height="48" rx="13" fill="url(#hyrloom-bg)" />
      <rect x="0.75" y="0.75" width="46.5" height="46.5" rx="12.25" stroke="white" strokeOpacity="0.2" strokeWidth="1.5" />

      {/* Left & right sculpted loom pillars */}
      <rect x="11.5" y="10.5" width="6.5" height="27" rx="3.25" fill="url(#hyrloom-pillar)" />
      <rect x="30" y="10.5" width="6.5" height="27" rx="3.25" fill="url(#hyrloom-pillar)" />

      {/* Interwoven diagonal shuttle crossbar forming the H */}
      <path
        d="M14 26.2C17.8 22.8 20.6 21.8 24 21.8C27.4 21.8 30.2 20.8 34 17.6L34.5 23.2C30.8 26.4 27.9 27.4 24 27.4C20.2 27.4 17.4 28.4 13.5 31.6L14 26.2Z"
        fill="url(#hyrloom-ribbon)"
      />

      {/* Warm amber focal diamond node representing human connection */}
      <path
        d="M24 20.2L27.9 24L24 27.8L20.1 24L24 20.2Z"
        fill="url(#hyrloom-spark)"
        stroke="#08212b"
        strokeOpacity="0.35"
        strokeWidth="1"
      />
    </svg>
  );
}
