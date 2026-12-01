import React from 'react';

export function TilakEmblem({ className = '', size = 34 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <circle cx="32" cy="32" r="30" stroke="currentColor" strokeWidth="1.5" strokeOpacity="0.35" />
      <path
        d="M22 14C22 24 23.5 34 26 40C28 45 30 49 32 52C34 49 36 45 38 40C40.5 34 42 24 42 14"
        stroke="currentColor"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M32 36C29.5 40.5 28 44.5 28 48.5C28 51.5 29.8 54 32 54C34.2 54 36 51.5 36 48.5C36 44.5 34.5 40.5 32 36Z"
        fill="currentColor"
        fillOpacity="0.22"
        stroke="currentColor"
        strokeWidth="1.8"
      />
      <circle cx="32" cy="22" r="2.5" fill="currentColor" />
    </svg>
  );
}

export function LotusDivider({ className = '' }) {
  return (
    <div className={`lotus-divider ${className}`} aria-hidden="true">
      <span className="lotus-line" />
      <svg width="46" height="22" viewBox="0 0 46 22" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path
          d="M23 2C20.5 7 19.5 11.5 23 16.5C26.5 11.5 25.5 7 23 2Z"
          fill="currentColor"
          fillOpacity="0.85"
        />
        <path
          d="M22.5 16.5C17.5 15 14 11 12.5 6C16.5 7.5 19.5 11 22.5 16.5Z"
          fill="currentColor"
          fillOpacity="0.55"
        />
        <path
          d="M23.5 16.5C28.5 15 32 11 33.5 6C29.5 7.5 26.5 11 23.5 16.5Z"
          fill="currentColor"
          fillOpacity="0.55"
        />
        <path
          d="M22 17C15.5 18 10.5 16 7 12.5C11.5 12 16.5 13.5 22 17Z"
          fill="currentColor"
          fillOpacity="0.3"
        />
        <path
          d="M24 17C30.5 18 35.5 16 39 12.5C34.5 12 29.5 13.5 24 17Z"
          fill="currentColor"
          fillOpacity="0.3"
        />
        <circle cx="23" cy="19.5" r="1.5" fill="currentColor" />
      </svg>
      <span className="lotus-line" />
    </div>
  );
}

export function TempleArchIllustration({ variant = 'arch' }) {
  return (
    <svg
      viewBox="0 0 400 320"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="temple-arch-svg"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={`glow-${variant}`} cx="50%" cy="42%" r="55%">
          <stop offset="0%" stopColor="#E9B85B" stopOpacity="0.38" />
          <stop offset="60%" stopColor="#6E1D21" stopOpacity="0.14" />
          <stop offset="100%" stopColor="#2A1210" stopOpacity="0.02" />
        </radialGradient>
      </defs>
      <rect width="400" height="320" fill={`url(#glow-${variant})`} />
      {/* Sacred Archway */}
      <path
        d="M65 305V145C65 92 125 56 200 38C275 56 335 92 335 145V305"
        stroke="#C88A2E"
        strokeOpacity="0.55"
        strokeWidth="2"
      />
      <path
        d="M84 305V152C84 106 135 74 200 58C265 74 316 106 316 152V305"
        stroke="#C88A2E"
        strokeOpacity="0.35"
        strokeWidth="1.2"
        strokeDasharray="4 4"
      />
      {/* Gopuram Kalasha */}
      <circle cx="200" cy="30" r="5" fill="#C88A2E" fillOpacity="0.7" />
      <path d="M200 18V26" stroke="#C88A2E" strokeWidth="2" strokeLinecap="round" />
      {/* Central Lotus Mandala */}
      <circle cx="200" cy="148" r="54" stroke="#C88A2E" strokeOpacity="0.28" strokeWidth="1.2" />
      <circle cx="200" cy="148" r="38" stroke="#C88A2E" strokeOpacity="0.4" strokeWidth="1.2" />
      {/* Stylized Deepam (Brass Lamp) */}
      <path
        d="M200 116C194 126 194 134 200 139C206 134 206 126 200 116Z"
        fill="#E9B85B"
        fillOpacity="0.88"
      />
      <path
        d="M174 146C182 158 218 158 226 146H174Z"
        fill="#C88A2E"
        fillOpacity="0.75"
      />
      <path d="M196 156L192 184H208L204 156H196Z" fill="#C88A2E" fillOpacity="0.65" />
      <rect x="180" y="184" width="40" height="6" rx="3" fill="#C88A2E" fillOpacity="0.7" />
    </svg>
  );
}
