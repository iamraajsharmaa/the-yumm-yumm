import React from 'react';

/**
 * Pure Vegetarian monochrome emblem (square outline with centered solid dot)
 */
export function PureVegMark({ inverted = false }: { inverted?: boolean }) {
  return (
    <span
      title="100% Pure Vegetarian"
      aria-label="Pure Vegetarian"
      className={`inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center border ${
        inverted ? 'border-white/80' : 'border-[#111111]'
      }`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          inverted ? 'bg-white' : 'bg-[#111111]'
        }`}
      />
    </span>
  );
}

/**
 * Clean calligraphic script accent line SVG for section headers
 */
export function ScriptFlourish({
  label,
  light = false,
}: {
  label: string;
  light?: boolean;
}) {
  return (
    <span className="inline-flex items-center gap-3">
      <svg
        width="28"
        height="12"
        viewBox="0 0 28 12"
        fill="none"
        aria-hidden="true"
        className={light ? 'text-white/60' : 'text-[#111111]/50'}
      >
        <path
          d="M1 8.5C6.5 2 11.5 10.5 17 4.5C20.5 0.8 24 6.5 27 4"
          stroke="currentColor"
          strokeWidth="1.3"
          strokeLinecap="round"
        />
      </svg>
      <span
        className={`italic tracking-wide text-sm font-medium ${
          light ? 'text-white/80' : 'text-[#555555]'
        }`}
        style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}
      >
        {label}
      </span>
    </span>
  );
}
