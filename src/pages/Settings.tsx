import { useRef } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Field, Group, Page } from '@/components/ui-kit'
import { Chip } from './Products'
import { nextOrderNumber, put, saveSettings, uid, useDb, type Customer, type Product } from '@/lib/db'
import { BackupSection } from './BackupSection'

function ImagePick({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const ref = useRef<HTMLInputElement>(null)
  function pick(f: File) {
    const r = new FileReader()
    r.onload = () => {
      const img = new Image()
      img.onload = () => {
        const k = Math.min(1, 480 / Math.max(img.width, img.height))
        const c = document.createElement('canvas'); c.width = img.width * k; c.height = img.height * k
        c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
        onChange(c.toDataURL('image/png'))
      }
      img.src = String(r.result)
    }
    r.readAsDataURL(f)
  }
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-white p-3 ring-1 ring-black/[0.05]">
      <div className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-xl bg-black/[0.04]">{value ? <img src={value} alt="" className="max-h-full max-w-full object-contain" /> : <span className="text-[10px] text-muted-foreground">خالی</span>}</div>
      <span className="flex-1 text-[13px]">{label}</span>
      {value && <Button variant="ghost" size="sm" onClick={() => onChange('')}>حذف</Button>}
      <Button variant="secondary" size="sm" onClick={() => ref.current?.click()}>{value ? 'تغییر' : 'انتخاب'}</Button>
      <input ref={ref} type="file" accept="image/*" hidden onChange={(e) => e.target.files?.[0] && pick(e.target.files[0])} />
    </div>
  )
}

export function SettingsPage() {
  const s = useDb((x) => x.settings)
  async function demo() {
    const names = [['ماوس بی‌سیم', 450000, 620000], ['کیبورد مکانیکی', 1200000, 1650000], ['هدفون', 800000, 1100000], ['شارژر ۶۵ وات', 350000, 520000]]
    for (const [n, b, p] of names as [string, number, number][]) {
      const prod: Product = { id: uid(), name: n, sku: '', barcode: '', categoryId: '', unit: 'عدد', buyPrice: b, sellPrice: p, wholesalePrice: Math.round(p * 0.92), minStock: 3, location: '', note: '', archived: false, createdAt: Date.now() }
      await put('products', prod)
      await put('orders', { id: uid(), number: nextOrderNumber(), type: 'inc', status: 'done', customerId: '', date: Date.now(), items: [{ productId: prod.id, name: prod.name, qty: 20, price: 0, discount: 0, warehouseId: 'w1' }], extras: [], deductions: [], discount: 0, taxRate: 0, note: 'موجودی اولیه', createdAt: Date.now() })
    }
    for (const n of ['علی رضایی', 'فروشگاه نور', 'مریم احمدی']) {
      const c: Customer = { id: uid(), name: n, phone: '', city: 'تهران', address: '', note: '', tags: [], starred: false, blocked: false, createdAt: Date.now() }
      await put('customers', c)
    }
    toast.success('داده‌ی نمونه اضافه شد')
  }
  return (
    <Page title="تنظیمات" back>
      <div className="space-y-5 pb-10">
        <Field label="نام فروشگاه"><Input className="h-10 rounded-xl" value={s.shopName} onChange={(e) => saveSettings({ shopName: e.target.value })} /></Field>
        <Field label="واحد پول"><div className="flex gap-2">{(['تومان', 'ریال'] as const).map((c) => <Chip key={c} active={s.currency === c} onClick={() => saveSettings({ currency: c })}>{c}</Chip>)}</div></Field>
        <Group title="اطلاعات فاکتور (روی PDF چاپ می‌شود)">
          <Field label="تلفن فروشگاه"><Input className="h-10 rounded-xl" dir="ltr" inputMode="tel" value={s.phone} onChange={(e) => saveSettings({ phone: e.target.value })} /></Field>
          <Field label="ویزیتور"><Input className="h-10 rounded-xl" value={s.visitor} onChange={(e) => saveSettings({ visitor: e.target.value })} /></Field>
          <Field label="شماره کارت"><Input className="h-10 rounded-xl" dir="ltr" inputMode="numeric" value={s.cardNo} onChange={(e) => saveSettings({ cardNo: e.target.value })} /></Field>
          <Field label="شماره شبا"><Input className="h-10 rounded-xl" dir="ltr" value={s.sheba} onChange={(e) => saveSettings({ sheba: e.target.value })} /></Field>
          <Field label="متن پایان فاکتور"><Input className="h-10 rounded-xl" value={s.thanks} onChange={(e) => saveSettings({ thanks: e.target.value })} /></Field>
          <ImagePick label="لوگو" value={s.logo} onChange={(v) => saveSettings({ logo: v })} />
          <ImagePick label="امضا" value={s.signature} onChange={(v) => saveSettings({ signature: v })} />
        </Group>
        <BackupSection />
        <Group title="نمونه">
          <Button variant="secondary" className="w-full rounded-xl" onClick={demo}>افزودن داده‌ی نمونه</Button>
        </Group>
      </div>
    </Page>
  )
}
