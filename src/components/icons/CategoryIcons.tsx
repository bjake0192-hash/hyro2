// src/components/icons/CategoryIcons.tsx
import React from "react";

type IconProps = React.SVGProps<SVGSVGElement> & { title?: string };

/**
 * Each icon accepts SVG props and Tailwind className for sizing/color.
 * Use like: <ExcavatorIcon className="w-10 h-10 text-sky-600" />
 */

/* 1) Excavator */
export const ExcavatorIcon: React.FC<IconProps> = ({ title = "Excavator", ...p }) => (
  <svg viewBox="0 0 64 64" fill="none" role="img" aria-label={title} {...p}>
    <title>{title}</title>
    <rect x="2" y="38" width="26" height="8" rx="2" fill="currentColor" opacity="0.12" />
    <rect x="34" y="42" width="18" height="6" rx="2" fill="currentColor" opacity="0.12" />
    <path d="M8 38v-6a6 6 0 016-6h18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M42 32h6l6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
    <circle cx="12" cy="48" r="4" stroke="currentColor" strokeWidth="2" />
    <circle cx="46" cy="48" r="4" stroke="currentColor" strokeWidth="2" />
  </svg>
);

/* 2) Van */
export const VanIcon: React.FC<IconProps> = ({ title = "Van", ...p }) => (
  <svg viewBox="0 0 64 64" fill="none" role="img" aria-label={title} {...p}>
    <title>{title}</title>
    <rect x="6" y="28" width="36" height="18" rx="3" fill="currentColor" opacity="0.12"/>
    <path d="M6 36h36" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
    <path d="M42 28h10l6 6v8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
    <circle cx="18" cy="50" r="4" stroke="currentColor" strokeWidth="2"/>
    <circle cx="46" cy="50" r="4" stroke="currentColor" strokeWidth="2"/>
    <rect x="10" y="32" width="6" height="6" rx="1" fill="currentColor"/>
  </svg>
);

/* 3) Scaffolding */
export const ScaffoldingIcon: React.FC<IconProps> = ({ title = "Scaffolding", ...p }) => (
  <svg viewBox="0 0 64 64" fill="none" role="img" aria-label={title} {...p}>
    <title>{title}</title>
    <path d="M10 54V10h6v44" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M48 54V18h-6v36" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M10 26h38M10 38h38" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
    <path d="M22 10v44M40 18v36" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
    <rect x="26" y="30" width="12" height="6" rx="1" fill="currentColor" opacity="0.12"/>
  </svg>
);

/* 4) Generator */
export const GeneratorIcon: React.FC<IconProps> = ({ title = "Generator", ...p }) => (
  <svg viewBox="0 0 64 64" fill="none" role="img" aria-label={title} {...p}>
    <title>{title}</title>
    <rect x="8" y="18" width="48" height="28" rx="4" stroke="currentColor" strokeWidth="2" />
    <rect x="14" y="24" width="10" height="10" fill="currentColor" opacity="0.08" />
    <path d="M40 28h8v12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M30 22v20" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
    <path d="M22 50h6" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
  </svg>
);

/* 5) Trailer */
export const TrailerIcon: React.FC<IconProps> = ({ title = "Trailer", ...p }) => (
  <svg viewBox="0 0 64 64" fill="none" role="img" aria-label={title} {...p}>
    <title>{title}</title>
    <rect x="6" y="30" width="40" height="14" rx="2" fill="currentColor" opacity="0.12"/>
    <path d="M46 34h8v8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
    <circle cx="20" cy="48" r="4" stroke="currentColor" strokeWidth="2"/>
    <circle cx="46" cy="48" r="4" stroke="currentColor" strokeWidth="2"/>
    <rect x="10" y="34" width="8" height="6" rx="1" fill="currentColor"/>
  </svg>
);

/* 6) Power Tools (drill/wrench mix) */
export const PowerToolsIcon: React.FC<IconProps> = ({ title = "Power Tools", ...p }) => (
  <svg viewBox="0 0 64 64" fill="none" role="img" aria-label={title} {...p}>
    <title>{title}</title>
    <path d="M10 36h26" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
    <rect x="32" y="28" width="16" height="8" rx="2" fill="currentColor" opacity="0.12"/>
    <path d="M50 30l6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
    <circle cx="18" cy="48" r="4" stroke="currentColor" strokeWidth="2"/>
  </svg>
);

export default {
  ExcavatorIcon,
  VanIcon,
  ScaffoldingIcon,
  GeneratorIcon,
  TrailerIcon,
  PowerToolsIcon,
};