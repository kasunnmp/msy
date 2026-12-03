import type { SVGProps } from 'react';

/** Line icons for the Patients app, drawn to match the Reporting design (20px, 1.5 stroke). */
type IconProps = SVGProps<SVGSVGElement> & { size?: number };

function Icon({ size = 20, children, ...rest }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" {...rest}>
      {children}
    </svg>
  );
}

export const IconPlus = (p: IconProps) => (
  <Icon {...p}>
    <path d="M10 4v12M4 10h12" strokeWidth={2} />
  </Icon>
);

export const IconPerson = (p: IconProps) => (
  <Icon {...p}>
    <circle cx="10" cy="7" r="3" />
    <path d="M4.5 16.5c.6-3 2.8-4.5 5.5-4.5s4.9 1.5 5.5 4.5" />
  </Icon>
);

export const IconPulse = (p: IconProps) => (
  <Icon {...p}>
    <path d="M2.5 10.5h3.5l2-4.5 3.5 8 2-3.5h4" />
  </Icon>
);

export const IconPin = (p: IconProps) => (
  <Icon {...p}>
    <path d="M7.5 3h5M8 3v5L5.5 10.5v1h9v-1L12 8V3M10 11.5V17" />
  </Icon>
);

export const IconUnpin = (p: IconProps) => (
  <Icon {...p}>
    <path d="M7.5 3h5M12 3v5l2.5 2.5v1H10M8 5.5V8l-2.5 2.5v1H10M10 11.5V17M3.5 3.5l13 13" />
  </Icon>
);

export const IconCaret = (p: IconProps) => (
  <Icon {...p}>
    <path d="M6 8.5h8L10 12.5z" fill="currentColor" stroke="none" />
  </Icon>
);

export const IconChevron = (p: IconProps) => (
  <Icon {...p}>
    <path d="M7 8.5l3 3 3-3" />
  </Icon>
);

export const IconRefresh = (p: IconProps) => (
  <Icon {...p}>
    <path d="M15.5 8.5A5.6 5.6 0 0 0 5.2 7M4.5 11.5A5.6 5.6 0 0 0 14.8 13" />
    <path d="M15.8 4.8v3.8H12M4.2 15.2v-3.8H8" />
  </Icon>
);

export const IconPencil = (p: IconProps) => (
  <Icon {...p}>
    <path d="M4 16l.7-3.2L13 4.5a1.6 1.6 0 0 1 2.3 0l.2.2a1.6 1.6 0 0 1 0 2.3L7.2 15.3z" />
    <path d="M11.8 5.7l2.5 2.5" />
  </Icon>
);

export const IconExport = (p: IconProps) => (
  <Icon {...p}>
    <path d="M10 12.5V3.5M6.8 6.5L10 3.3l3.2 3.2" />
    <path d="M6 9H5a1.5 1.5 0 0 0-1.5 1.5v4.5A1.5 1.5 0 0 0 5 16.5h10a1.5 1.5 0 0 0 1.5-1.5v-4.5A1.5 1.5 0 0 0 15 9h-1" />
  </Icon>
);

export const IconHistory = (p: IconProps) => (
  <Icon {...p}>
    <path d="M3.6 10a6.4 6.4 0 1 0 1.9-4.5L3.5 7.5" />
    <path d="M3.5 4v3.5H7M10 6.5V10l2.5 1.5" />
  </Icon>
);

export const IconMore = (p: IconProps) => (
  <Icon {...p}>
    <circle cx="10" cy="5" r="1.1" fill="currentColor" stroke="none" />
    <circle cx="10" cy="10" r="1.1" fill="currentColor" stroke="none" />
    <circle cx="10" cy="15" r="1.1" fill="currentColor" stroke="none" />
  </Icon>
);

export const IconArrow = ({ dir, ...p }: IconProps & { dir: 'up' | 'down' }) => (
  <Icon {...p} style={{ transform: dir === 'down' ? 'rotate(180deg)' : undefined }}>
    <path d="M10 16V4.5M5 9.5l5-5 5 5" strokeWidth={2} />
  </Icon>
);

export const IconWarning = (p: IconProps) => (
  <Icon {...p}>
    <path d="M10 3.5L17 16H3z" />
    <path d="M10 8.5v3.5M10 14.2v.1" strokeWidth={1.8} />
  </Icon>
);

export const IconCheck = (p: IconProps) => (
  <Icon {...p}>
    <path d="M4.5 10.5l3.5 3.5 7.5-8" />
  </Icon>
);

export const IconClose = (p: IconProps) => (
  <Icon {...p}>
    <path d="M5.5 5.5l9 9M14.5 5.5l-9 9" />
  </Icon>
);

export const IconLink = (p: IconProps) => (
  <Icon {...p}>
    <path d="M8.5 11.5a3 3 0 0 0 4.2 0l2.6-2.6a3 3 0 0 0-4.2-4.2L10 5.8M11.5 8.5a3 3 0 0 0-4.2 0l-2.6 2.6a3 3 0 0 0 4.2 4.2l1.1-1.1" />
  </Icon>
);

export const IconSend = (p: IconProps) => (
  <Icon {...p}>
    <path d="M10 15.5v-11M5.5 9L10 4.5 14.5 9" strokeWidth={1.8} />
  </Icon>
);

export const IconGrid = (p: IconProps) => (
  <Icon {...p}>
    <rect x="3.5" y="3.5" width="5.5" height="5.5" rx="1.5" />
    <rect x="11" y="3.5" width="5.5" height="5.5" rx="1.5" />
    <rect x="3.5" y="11" width="5.5" height="5.5" rx="1.5" />
    <rect x="11" y="11" width="5.5" height="5.5" rx="1.5" />
  </Icon>
);
