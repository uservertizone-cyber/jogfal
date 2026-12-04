import React from 'react';

interface BrandEmblemProps {
  customLogoUrl: string | null;
  size?: 'sm' | 'md' | 'lg';
}

export const BrandEmblem: React.FC<BrandEmblemProps> = ({ customLogoUrl, size = 'md' }) => {
  const dim =
    size === 'sm' ? 'w-9 h-9 rounded-xl' : size === 'lg' ? 'w-12 h-12 rounded-2xl' : 'w-10 h-10 rounded-xl';

  if (customLogoUrl) {
    return (
      <div
        className={`${dim} bg-white border border-[#EFECE6] flex items-center justify-center overflow-hidden shrink-0 shadow-[0_2px_10px_-2px_rgba(184,134,11,0.12)]`}
      >
        <img
          src={customLogoUrl}
          alt="Logo Jogja Menghafal 2026"
          referrerPolicy="no-referrer"
          className="w-full h-full object-contain p-1"
        />
      </div>
    );
  }

  return (
    <div
      className={`${dim} gold-gradient flex items-center justify-center shrink-0 shadow-[0_6px_18px_-4px_rgba(184,134,11,0.35)] relative overflow-hidden`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 40 40" className="w-6 h-6 text-[#1E1605]" fill="none">
        <path
          d="M20 4L24.5 10.5L32 10L29.5 17.5L36 22L29.5 26.5L32 34L24.5 31.5L20 38L15.5 31.5L8 34L10.5 26.5L4 22L10.5 17.5L8 10L15.5 10.5L20 4Z"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinejoin="round"
          opacity="0.32"
        />
        <text
          x="20"
          y="24.5"
          textAnchor="middle"
          fill="currentColor"
          fontSize="13.5"
          fontWeight="800"
          letterSpacing="-0.5"
          style={{ fontFamily: 'Onest, sans-serif' }}
        >
          JM
        </text>
      </svg>
    </div>
  );
};
