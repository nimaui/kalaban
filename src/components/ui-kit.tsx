import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronRight, Search } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { cn } from '@/lib/utils'
import { enterPage, press } from '@/lib/motion'
import { JMONTHS, fromJ, toJ, num, parseNum, money } from '@/lib/format'
import * as jalaali from 'jalaali-js'

export function Page({ title, back, actions, children, sub }: { title: string; back?: boolean | string; actions?: ReactNode; children: ReactNode; sub?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const nav = useNavigate()
  useEffect(() => { enterPage(ref.current) }, [])
  return (
    <div ref={ref}>
      <header className="sticky top-0 z-20 -mx-4 mb-3 flex items-center gap-2 border-b border-black/[0.04] bg-white/70 px-4 pb-2 pt-[calc(env(safe-area-inset-top)+0.75rem)] backdrop-blur-xl backdrop-saturate-150">
        {back && (
          <button aria-label="بازگشت" onClick={() => (typeof back === 'string' ? nav(back) : nav(-1))} className="-mr-1 grid size-9 place-items-center rounded-full text-muted-foreground active:bg-black/5">
            <ChevronRight className="size-5" />
          </button>
        )}
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-[17px] font-semibold tracking-[-0.01em]">{title}</h1>
          {sub && <p className="truncate text-xs text-muted-foreground">{sub}</p>}
        </div>
        <div className="flex items-center gap-1">{actions}</div>
      </header>
      {children}
    </div>
  )
}

/** ردیف قابل‌لمس با بازخورد فوری */
export function Row({ children, onClick, className }: { children: ReactNode; onClick?: () => void; className?: string }) {
  return (
    <div
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onClick={onClick}
      onKeyDown={(e) => { if (onClick && (e.key === 'Enter' || e.key === ' ')) onClick() }}
      onPointerDown={(e) => onClick && press(e.currentTarget, true)}
      onPointerUp={(e) => onClick && press(e.currentTarget, false)}
      onPointerLeave={(e) => onClick && press(e.currentTarget, false)}
      onPointerCancel={(e) => onClick && press(e.currentTarget, false)}
      className={cn('flex items-center gap-3 rounded-2xl bg-white px-4 py-3 ring-1 ring-black/[0.05]', onClick && 'cursor-pointer select-none', className)}
    >
      {children}
    </div>
  )
}

export function Group({ title, children, action }: { title?: string; children: ReactNode; action?: ReactNode }) {
  return (
    <section className="mb-5">
      {(title || action) && (
        <div className="mb-2 flex items-center justify-between px-1">
          <h2 className="text-xs font-medium text-muted-foreground">{title}</h2>
          {action}
        </div>
      )}
      <div className="space-y-2">{children}</div>
    </section>
  )
}

export function Empty({ title, hint, action }: { title: string; hint?: string; action?: ReactNode }) {
  return (
    <div className="grid place-items-center gap-1 rounded-2xl border border-dashed border-black/10 px-6 py-12 text-center">
      <p className="font-medium">{title}</p>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  )
}

export function SearchBar({ value, onChange, placeholder = 'جستجو' }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <div className="relative mb-3">
      <Search className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="h-10 rounded-xl border-0 bg-black/[0.045] pr-9 text-[13px] shadow-none" />
    </div>
  )
}

/** ورودی عدد با جداکننده‌ی هزارگان و ارقام فارسی */
export function NumInput({ value, onChange, className, placeholder, suffix }: { value: number; onChange: (n: number) => void; className?: string; placeholder?: string; suffix?: string }) {
  return (
    <div className={cn('relative', className)}>
      <Input
        inputMode="decimal"
        dir="ltr"
        className={cn('h-10 rounded-xl text-right text-[13px] tabular-nums', suffix && 'pl-14')}
        placeholder={placeholder ?? '۰'}
        value={value ? money(value) : ''}
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => onChange(parseNum(e.target.value))}
      />
      {suffix && <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[11px] text-muted-foreground">{suffix}</span>}
    </div>
  )
}

export function Field({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <label className={cn('block space-y-1.5', className)}>
      <span className="px-1 text-xs text-muted-foreground">{label}</span>
      {children}
    </label>
  )
}

/** انتخاب تاریخ شمسی */
export function JalaliDate({ value, onChange }: { value: number; onChange: (t: number) => void }) {
  const j = toJ(value)
  const len = jalaali.jalaaliMonthLength(j.jy, j.jm)
  const set = (jy: number, jm: number, jd: number) => onChange(fromJ(jy, jm, Math.min(jd, jalaali.jalaaliMonthLength(jy, jm))))
  const sel = 'h-10 rounded-xl border border-input bg-white px-2 text-[13px] outline-none focus-visible:ring-2 focus-visible:ring-ring/40'
  const yr = j.jy
  return (
    <div className="grid grid-cols-[1fr_1.6fr_1.2fr] gap-2" dir="rtl">
      <select className={sel} value={j.jd} onChange={(e) => set(j.jy, j.jm, +e.target.value)}>
        {Array.from({ length: len }, (_, i) => <option key={i} value={i + 1}>{num(i + 1)}</option>)}
      </select>
      <select className={sel} value={j.jm} onChange={(e) => set(j.jy, +e.target.value, j.jd)}>
        {JMONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
      </select>
      <select className={sel} value={j.jy} onChange={(e) => set(+e.target.value, j.jm, j.jd)}>
        {Array.from({ length: 12 }, (_, i) => yr - 8 + i).map((y) => <option key={y} value={y}>{String(y).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[+d])}</option>)}
      </select>
    </div>
  )
}

/** انتخاب از لیست با جستجو (کاربرگ پایین‌صفحه) */
export function Picker<T extends { id: string }>({
  open, onOpenChange, title, items, render, match, onPick, extra,
}: {
  open: boolean; onOpenChange: (o: boolean) => void; title: string; items: T[]
  render: (i: T) => ReactNode; match: (i: T, q: string) => boolean; onPick: (i: T) => void; extra?: ReactNode
}) {
  const [q, setQ] = useState('')
  useEffect(() => { if (!open) setQ('') }, [open])
  const list = items.filter((i) => !q.trim() || match(i, q.trim().toLowerCase()))
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="mx-auto max-w-2xl rounded-t-3xl p-0 data-[side=bottom]:h-[82dvh] data-[side=bottom]:max-h-[82dvh]">
        <SheetHeader className="px-4 pb-0 pt-5"><SheetTitle className="text-[15px]">{title}</SheetTitle></SheetHeader>
        <div className="px-4"><SearchBar value={q} onChange={setQ} /></div>
        <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto px-4 pb-8">
          {extra}
          {list.length === 0 && <p className="py-10 text-center text-xs text-muted-foreground">موردی پیدا نشد</p>}
          {list.map((i) => (
            <Row key={i.id} onClick={() => { onPick(i); onOpenChange(false) }}>{render(i)}</Row>
          ))}
        </div>
      </SheetContent>
    </Sheet>
  )
}
