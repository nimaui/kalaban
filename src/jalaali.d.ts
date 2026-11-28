declare module 'jalaali-js' {
  export function toJalaali(y: number, m: number, d: number): { jy: number; jm: number; jd: number }
  export function toGregorian(y: number, m: number, d: number): { gy: number; gm: number; gd: number }
  export function jalaaliMonthLength(y: number, m: number): number
}
