import { useEffect, useMemo, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowDownToLine, ArrowUpFromLine, ClipboardCheck, Plus } from 'lucide-react'
import { Group, Page, Row } from '@/components/ui-kit'
import { orderRef, StatusBadge } from './Orders'
import { Summary } from './Reports'
import { INVOICE_TYPES, isEffective, isStockType, orderTotal, stockOf, TYPE_LABEL, useDb, type OrderStatus } from '@/lib/db'
import { countTo } from '@/lib/motion'
import { fdate, JMONTHS, money, num, toJ } from '@/lib/format'

const DAY = 864e5

export function HomePage() {
  const s = useDb((x) => x)
  const nav = useNavigate()
  const heroRef = useRef<HTMLParagraphElement>(null)
  const sells = useMemo(() => s.orders.filter((o) => o.type === 'sale' && isEffective(o.status)), [s.orders])
  const rev30 = sells.filter((o) => o.date >= Date.now() - 30 * DAY).reduce((a, o) => a + orderTotal(o), 0)
  useEffect(() => { countTo(heroRef.current, rev30, money) }, [rev30])

  const count = (st: OrderStatus) => s.orders.filter((o) => INVOICE_TYPES.includes(o.type) && o.status === st).length
  const low = s.products.filter((p) => !p.archived && stockOf(s, p.id) <= p.minStock).length

  // فروش ۷ روز گذشته
  const week = useMemo(() => {
    const days = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (6 - i))
      return { start: d.getTime(), v: 0, label: String(toJ(d.getTime()).jd) }
    })
    for (const o of sells) {
      const d = days.find((x) => o.date >= x.start && o.date < x.start + DAY)
      if (d) d.v += orderTotal(o)
    }
    return days
  }, [sells])
  const max = Math.max(1, ...week.map((d) => d.v))
  const recent = [...s.orders].filter((o) => !isStockType(o.type)).sort((a, b) => b.createdAt - a.createdAt).slice(0, 5)

  const stats: [string, OrderStatus][] = [['پیش‌نویس', 'draft'], ['پیش‌فاکتور', 'proforma'], ['لغو‌شده', 'canceled']]
  const ops = [
    [ArrowDownToLine, 'ورود کالا', 'inc'], [ArrowUpFromLine, 'خروج کالا', 'dec'], [ClipboardCheck, 'انبارگردانی', 'audit'],
  ] as const

  return (
    <Page title={s.settings.shopName}>
      {s.products.length + s.customers.length + s.orders.length === 0 && (
        <div className="mb-4 rounded-3xl bg-white p-5 ring-1 ring-black/[0.06]">
          <h2 className="text-[15px] font-semibold">خوش آمدید</h2>
          <p className="mt-1 text-xs leading-6 text-muted-foreground">اگر قبلاً پشتیبان گرفته‌اید (Google Drive یا فایل)، از تنظیمات بازیابی کنید. در غیر این صورت با ثبت اولین کالا شروع کنید.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button onClick={() => nav('/settings')} className="rounded-full bg-foreground px-4 py-2 text-xs font-medium text-background transition-transform active:scale-95">بازیابی از پشتیبان</button>
            <button onClick={() => nav('/products/new')} className="rounded-full bg-black/[0.06] px-4 py-2 text-xs transition-transform active:scale-95">ثبت اولین کالا</button>
          </div>
        </div>
      )}
      <div className="mb-4 rounded-3xl bg-foreground p-5 text-background">
        <p className="text-xs opacity-60">فروش ۳۰ روز گذشته</p>
        <p className="mt-1 text-[28px] font-semibold tabular-nums tracking-tight"><span ref={heroRef}>{money(rev30)}</span> <span className="text-xs font-normal opacity-60">{s.settings.currency}</span></p>
        <button onClick={() => nav('/orders/new?type=sale')} className="mt-4 flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-medium text-foreground transition-transform active:scale-95">
          <Plus className="size-4" />فاکتور فروش سریع
        </button>
      </div>

      <Group title="عملیات کالا">
        <div className="grid grid-cols-3 gap-3">
          {ops.map(([Icon, label, type]) => (
            <button key={type} onClick={() => nav(`/orders/new?type=${type}`)} className="grid place-items-center gap-2 rounded-2xl bg-white px-2 py-4 text-xs ring-1 ring-black/[0.05] transition-transform active:scale-[0.97]">
              <Icon className="size-5 text-foreground/70" strokeWidth={1.6} />{label}
            </button>
          ))}
        </div>
      </Group>

      <Group title="وضعیت فاکتورها">
        <div className="grid grid-cols-4 gap-2">
          {stats.map(([label, st]) => (
            <button key={st} onClick={() => nav(`/orders?status=${st}`)} className="rounded-2xl bg-white px-2 py-3 text-center ring-1 ring-black/[0.05] transition-transform active:scale-[0.97]">
              <b className="block text-lg tabular-nums">{num(count(st))}</b><span className="text-[11px] text-muted-foreground">{label}</span>
            </button>
          ))}
          <button onClick={() => nav('/orders?status=done')} className="rounded-2xl bg-foreground px-2 py-3 text-center text-background transition-transform active:scale-[0.97]">
            <b className="block text-lg tabular-nums">{num(count('done'))}</b><span className="text-[11px] opacity-70">فاکتور</span>
          </button>
        </div>
      </Group>

      <Group title="فروش هفت روز گذشته">
        <div className="rounded-2xl bg-white p-4 ring-1 ring-black/[0.05]">
          <div className="flex h-24 items-end gap-2">
            {week.map((d) => (
              <div key={d.start} className="flex flex-1 flex-col items-center gap-1.5">
                <div className="w-full rounded-md bg-foreground/90" style={{ height: `${Math.max(3, (d.v / max) * 80)}px`, transition: 'height .6s cubic-bezier(.2,.8,.2,1)' }} title={money(d.v)} />
                <span className="text-[10px] text-muted-foreground tabular-nums">{num(Number(d.label))}</span>
              </div>
            ))}
          </div>
          <p className="mt-2 text-center text-[11px] text-muted-foreground">{JMONTHS[toJ(Date.now()).jm - 1]}</p>
        </div>
      </Group>

      <Summary cur="" items={[['موجودی کل انبار (واحد)', num(s.products.reduce((a, p) => a + (p.archived ? 0 : Math.max(0, stockOf(s, p.id))), 0))], ['کالای کم‌موجود', num(low)]]} />

      <Group title="آخرین فاکتورها">
        {recent.length === 0 && <p className="px-1 text-xs text-muted-foreground">هنوز فاکتوری ثبت نشده. با «فاکتور فروش سریع» شروع کنید.</p>}
        {recent.map((o) => (
          <Row key={o.id} onClick={() => nav(`/orders/${o.id}`)}>
            <div className="min-w-0 flex-1"><p className="truncate font-medium">{s.customers.find((c) => c.id === o.customerId)?.name ?? 'متفرقه'}</p><p className="text-xs text-muted-foreground">{TYPE_LABEL[o.type]} · {orderRef(o)} · {fdate(o.date)}</p></div>
            <StatusBadge s={o.status} t={o.type} /><b className="w-20 text-left text-[13px] tabular-nums">{money(orderTotal(o))}</b>
          </Row>
        ))}
      </Group>
    </Page>
  )
}
