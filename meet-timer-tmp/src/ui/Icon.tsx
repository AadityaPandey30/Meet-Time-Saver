import type { ReactNode, SVGProps } from 'react'

export type IconName = 'overview' | 'agenda' | 'parking' | 'outcomes' | 'report' | 'history' | 'mic' | 'float' | 'switch' | 'signout'

export function Icon({ name, ...props }: { name: IconName } & SVGProps<SVGSVGElement>) {
  const common = { width: 16, height: 16, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true }
  const paths: Record<IconName, ReactNode> = {
    overview: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></>,
    agenda: <><path d="M5 5h14M5 12h14M5 19h9" /><circle cx="3.5" cy="5" r=".5" fill="currentColor" /><circle cx="3.5" cy="12" r=".5" fill="currentColor" /><circle cx="3.5" cy="19" r=".5" fill="currentColor" /></>,
    parking: <><path d="M6 4v16M6 5h6a4 4 0 0 1 0 8H6" /><path d="M16 17h5M18.5 14.5v5" /></>,
    outcomes: <><path d="m5 12 4 4L19 6" /><path d="M4 20h16" /></>,
    report: <><path d="M5 20V10M12 20V4M19 20v-7" /><path d="M3 20h18" /></>,
    history: <><path d="M3 12a9 9 0 1 0 3-6.7" /><path d="M3 4v5h5M12 7v5l3 2" /></>,
    mic: <><rect x="8" y="3" width="8" height="12" rx="4" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3M9 21h6" /></>,
    float: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M7 9h10M7 13h5" /></>,
    switch: <><path d="M7 7h12l-3-3M17 17H5l3 3" /><path d="M19 7v4M5 17v-4" /></>,
    signout: <><path d="M10 5H5v14h5M14 8l4 4-4 4M18 12H9" /></>,
  }
  return <svg {...common} {...props}>{paths[name]}</svg>
}
