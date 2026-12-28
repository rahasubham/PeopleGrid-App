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
        <linearGradient id="hr-suite-bg" x1="4" y1="2" x2="44" y2="46" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#14b8a6" />
          <stop offset="55%" stopColor="#0f766e" />
          <stop offset="100%" stopColor="#0f172a" />
        </linearGradient>
        <linearGradient id="hr-suite-mark" x1="12" y1="12" x2="36" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#f0fdfa" />
          <stop offset="100%" stopColor="#99f6e4" />
        </linearGradient>
      </defs>
      <rect width="48" height="48" rx="13" fill="url(#hr-suite-bg)" />
      <rect x="0.75" y="0.75" width="46.5" height="46.5" rx="12.25" stroke="white" strokeOpacity="0.18" strokeWidth="1.5" />
      <circle cx="17.5" cy="17.5" r="4.25" fill="url(#hr-suite-mark)" />
      <circle cx="30.5" cy="17.5" r="4.25" fill="#5eead4" fillOpacity="0.9" />
      <path
        d="M11 33.2C11 28.4 14.3 25 18.6 25C20.9 25 22.9 26 24 27.6C25.1 26 27.1 25 29.4 25C33.7 25 37 28.4 37 33.2C37 34.4 36.1 35.3 34.9 35.3H13.1C11.9 35.3 11 34.4 11 33.2Z"
        fill="url(#hr-suite-mark)"
      />
      <circle cx="24" cy="30.3" r="2.2" fill="#0f766e" />
    </svg>
  );
}
