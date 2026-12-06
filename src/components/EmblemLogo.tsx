import React from 'react';

/**
 * Lambang resmi bergaya Kab. Tangerang / Satpol PP Bidang Linmas (vektor crisp offline-ready)
 */
export const TangerangShieldLogo: React.FC<{ size?: number }> = ({ size = 44 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 64 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-label="Lambang Kabupaten Tangerang"
  >
    {/* Benteng atas merah */}
    <path d="M12 10H52V20H12V10Z" fill="#dc2626" stroke="#1e293b" strokeWidth="1.5" />
    <rect x="14" y="6" width="8" height="5" fill="#dc2626" stroke="#1e293b" strokeWidth="1.2" />
    <rect x="28" y="6" width="8" height="5" fill="#dc2626" stroke="#1e293b" strokeWidth="1.2" />
    <rect x="42" y="6" width="8" height="5" fill="#dc2626" stroke="#1e293b" strokeWidth="1.2" />
    {/* Badan perisai hijau */}
    <path d="M12 20H52V38C52 46 42 53 32 57C22 53 12 46 12 38V20Z" fill="#15803d" stroke="#1e293b" strokeWidth="1.6" />
    {/* Bingkai emas dalam */}
    <rect x="16" y="23" width="32" height="14" rx="2" fill="#16a34a" stroke="#facc15" strokeWidth="1.6" />
    {/* Topi/Tudung bambu kuning khas Tangerang */}
    <path d="M23 33C23 28.5 27 26 32 26C37 26 41 28.5 41 33H23Z" fill="#facc15" stroke="#854d0e" strokeWidth="1" />
    {/* Gelombang laut biru */}
    <path d="M14 39H50C49 46 41 51.5 32 55C23 51.5 15 46 14 39Z" fill="#0284c7" />
    <path d="M16 43C20 41 24 45 28 43C32 41 36 45 40 43C44 41 46 44 48 43" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" />
    <path d="M18 48C22 46 25 50 29 48C33 46 37 50 41 48C43 47 45 48 46 48" stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round" />
    {/* Pita semboyan bawah */}
    <path d="M8 51C16 58 48 58 56 51L53 57C44 63 20 63 11 57L8 51Z" fill="#92400e" stroke="#facc15" strokeWidth="1" />
  </svg>
);
