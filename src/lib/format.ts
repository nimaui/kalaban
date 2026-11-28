import * as jalaali from 'jalaali-js'

const nf = new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 2 })
export const num = (n: number) => nf.format(n)
export const money = (n: number) => nf.format(Math.round(n))
const dfDate = new Intl.DateTimeFormat('fa-IR-u-ca-persian', { year: 'numeric', month: '2-digit', day: '2-digit' })
const dfLong = new Intl.DateTimeFormat('fa-IR-u-ca-persian', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })
export const fdate = (t: number) => dfDate.format(t)
export const fdateLong = (t: number) => dfLong.format(t)

export const JMONTHS = ['فروردین','اردیبهشت','خرداد','تیر','مرداد','شهریور','مهر','آبان','آذر','دی','بهمن','اسفند']
export function toJ(t: number) { const d = new Date(t); return jalaali.toJalaali(d.getFullYear(), d.getMonth() + 1, d.getDate()) }
export function fromJ(jy: number, jm: number, jd: number) {
  const g = jalaali.toGregorian(jy, jm, jd)
  return new Date(g.gy, g.gm - 1, g.gd, 12).getTime()
}
export const jMonthKey = (t: number) => { const j = toJ(t); return j.jy * 100 + j.jm }
export const jMonthLabel = (key: number) => `${JMONTHS[(key % 100) - 1]} ${num(Math.floor(key / 100)).replace(/٬/g, '')}`

export const normalizeDigits = (s: string) =>
  s.replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d))).replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/[٬,]/g, '')
export const parseNum = (s: string) => { const n = Number(normalizeDigits(s)); return Number.isFinite(n) ? n : 0 }
