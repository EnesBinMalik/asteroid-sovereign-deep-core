import React from 'react';
import { EquipmentId } from '../game/types';

export const EquipmentIcon: React.FC<{
  id: EquipmentId;
  className?: string;
}> = ({ id, className = 'w-8 h-8' }) => {
  if (id === 'hammer') {
    return (
      <svg
        viewBox="0 0 36 36"
        fill="none"
        className={className}
        aria-hidden="true"
      >
        <path
          d="M8 28L19 17"
          stroke="#94A3B8"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        <rect
          x="15"
          y="7"
          width="14"
          height="9"
          rx="1.5"
          transform="rotate(45 22 11.5)"
          fill="#334155"
          stroke="#38BDF8"
          strokeWidth="1.6"
        />
        <path
          d="M20 7L29 16"
          stroke="#D97706"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (id === 'welder') {
    return (
      <svg
        viewBox="0 0 36 36"
        fill="none"
        className={className}
        aria-hidden="true"
      >
        <path
          d="M6 21H19L23 16H30"
          stroke="#94A3B8"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <rect
          x="7"
          y="16"
          width="11"
          height="7"
          rx="1.2"
          fill="#1E293B"
          stroke="#D97706"
          strokeWidth="1.5"
        />
        <circle cx="31" cy="16" r="2.6" fill="#38BDF8" />
        <path
          d="M31 11V13M31 19V21M28 13L29.5 14.5M34 17.5L32.5 16"
          stroke="#67E8F9"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M5 17H28L32 15.5V18.5L28 17"
        stroke="#CBD5E1"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect
        x="8"
        y="14"
        width="13"
        height="5.5"
        rx="1"
        fill="#1E293B"
        stroke="#64748B"
        strokeWidth="1.4"
      />
      <path
        d="M13 19.5L11.5 26H15L16.5 19.5"
        fill="#D97706"
      />
      <path
        d="M22 14.5H26"
        stroke="#F59E0B"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
};
