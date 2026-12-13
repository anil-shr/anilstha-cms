import React from 'react';

interface BrandMonogramProps {
  className?: string;
  label?: string;
}

/**
 * Custom geometric interlocking "AS" monogram matching Anil Shrestha's studio identity.
 */
export const BrandMonogram: React.FC<BrandMonogramProps> = ({
  className = 'w-8 h-6',
  label = 'AS Monogram',
}) => {
  return (
    <svg
      viewBox="0 0 120 76"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role="img"
      aria-label={label}
    >
      {/* Left slanted "A" structural strokes */}
      <path
        d="M11 66L38.5 10H54.5L36.5 47H53.5L47.5 60H30L27 66H11Z"
        fill="currentColor"
      />
      {/* Interlocking geometric "S" ribbon */}
      <path
        d="M58 23.5C61.5 15 69.5 10 81.5 10H109L103 23H81.5C75.5 23 72 25.5 72 29C72 32.5 75.5 34 83.5 35.5C96.5 38 104 43 102.5 53.5C100.8 64.5 90.5 70 76 70H48.5L54.5 57H76.5C83 57 87 54.5 87.5 51C88 47.5 84.5 46 76 44.2C63 41.5 54.8 35.5 58 23.5Z"
        fill="currentColor"
      />
    </svg>
  );
};
