import type { ReactNode } from 'react'

/** آیکون‌های ناوبری: حالت معمولی خطی و حالت انتخاب‌شده توپر (مثل نوار پایین دیجی‌کالا) */
type P = { filled?: boolean }
const Svg = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
)

export const DashboardIcon = ({ filled }: P) => (
  <Svg>
    {filled ? (
      <>
        <path d="M4 10.2 11.1 4.5a1.4 1.4 0 0 1 1.8 0L20 10.2V18a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 18Z" fill="currentColor" />
        <path d="M9.4 14.2c.7 1 1.5 1.5 2.6 1.5s1.9-.5 2.6-1.5" stroke="#fff" strokeWidth="1.5" />
      </>
    ) : (
      <>
        <path d="M4 10.2 11.1 4.5a1.4 1.4 0 0 1 1.8 0L20 10.2V18a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 18Z" />
        <path d="M9.4 14.2c.7 1 1.5 1.5 2.6 1.5s1.9-.5 2.6-1.5" />
      </>
    )}
  </Svg>
)

export const ProductsIcon = ({ filled }: P) => (
  <Svg>
    <path d="M12 3 4 7.2v9.6L12 21l8-4.2V7.2Z" fill={filled ? 'currentColor' : 'none'} />
    <path d="m4 7.2 8 4.3 8-4.3M12 11.5V21" stroke={filled ? '#fff' : 'currentColor'} />
  </Svg>
)

export const OrdersIcon = ({ filled }: P) => (
  <Svg>
    <path d="M6.5 3h8.2L19 7.3V19a2 2 0 0 1-2 2H6.5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" fill={filled ? 'currentColor' : 'none'} />
    <path d="M8.5 12h7M8.5 15.5h7M8.5 8.5h3" stroke={filled ? '#fff' : 'currentColor'} />
  </Svg>
)

export const CustomersIcon = ({ filled }: P) => (
  <Svg>
    <circle cx="9.5" cy="8.5" r="3.5" fill={filled ? 'currentColor' : 'none'} />
    <path d="M3 19.5c.6-3 3.1-4.8 6.5-4.8s5.9 1.8 6.5 4.8Z" fill={filled ? 'currentColor' : 'none'} />
    <path d="M15.6 5.3a3.4 3.4 0 0 1 0 6.4M17.5 15.2c1.9.6 3.1 2 3.5 4.3" />
  </Svg>
)

export const MoreIcon = ({ filled }: P) => (
  <Svg>
    {[[4.5, 4.5], [14, 4.5], [4.5, 14], [14, 14]].map(([x, y]) => (
      <rect key={`${x}${y}`} x={x} y={y} width="5.5" height="5.5" rx="1.8" fill={filled ? 'currentColor' : 'none'} />
    ))}
  </Svg>
)
