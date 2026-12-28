import React from 'react';

export default function BrandLogo({ size = 32 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {/* Outer Water Droplet */}
      <path
        d="M24 4C24 4 10 19.2 10 29.5C10 37.508 16.268 44 24 44C31.732 44 38 37.508 38 29.5C38 19.2 24 4 24 4Z"
        fill="#0EA5E9"
        fillOpacity="0.16"
        stroke="#0284C7"
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
      {/* Left Water Wave / Twin Curve */}
      <path
        d="M24 10.5C19.5 16.2 15.2 22.8 15.2 29.2C15.2 34.3 18.8 38.4 23.4 39.1C20.6 35.8 20.1 30.8 22 25.8C23.1 22.8 24 18.5 24 10.5Z"
        fill="#06B6D4"
      />
      {/* Right Leaf Element */}
      <path
        d="M25.5 16.5C30.8 20.2 33.4 25.1 33.4 29.8C33.4 34.7 29.6 38.8 24.8 39.2C24.2 39.25 23.8 38.7 23.9 38.1C24.6 33.8 26.8 29.8 29.2 26.8C27.2 28.4 25.5 30.8 24.5 33.4C23.9 28.4 24.4 22.2 25.5 16.5Z"
        fill="#10B981"
      />
      {/* Twin Center Node */}
      <circle cx="24" cy="24.5" r="2.1" fill="#FFFFFF" stroke="#0284C7" strokeWidth="1.2" />
    </svg>
  );
}
