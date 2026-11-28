import { useEffect, useState } from 'react'
import { HashRouter, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { CustomersIcon, DashboardIcon, MoreIcon, OrdersIcon, ProductsIcon } from '@/components/NavIcons'
import { Toaster } from '@/components/ui/sonner'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Row } from '@/components/ui-kit'
import { initDb, isReady } from '@/lib/db'
import { HomePage } from '@/pages/Home'
import { ProductForm, ProductsPage } from '@/pages/Products'
import { CustomerDetail, CustomerForm, CustomersPage } from '@/pages/Customers'
import { OrderDetail, OrderForm, OrdersPage } from '@/pages/Orders'
import { PaymentForm, PaymentsPage } from '@/pages/Payments'
import { Kardex, StockPage } from '@/pages/Stock'
import { ReportsPage } from '@/pages/Reports'
import { SettingsPage } from '@/pages/Settings'
import { InvoicePrint, StatementPrint, StockPrint } from '@/pages/Print'

const tabs = [
  { to: '/', label: 'داشبورد', Icon: DashboardIcon, end: true },
  { to: '/products', label: 'کالا', Icon: ProductsIcon },
  { to: '/orders', label: 'سفارش‌ها', Icon: OrdersIcon },
  { to: '/customers', label: 'مشتری‌ها', Icon: CustomersIcon },
]
const more = [['/payments', 'دریافت و پرداخت'], ['/stock', 'انبار و ورود/خروج'], ['/reports', 'گزارشات'], ['/settings', 'تنظیمات و پشتیبان']]

/** نوار پایین شناور، مثل دیجی‌کالا: قرص سفید، آیکون‌های بدون متن، آیتم فعال با تایل خاکستری و آیکون توپر */
const itemCls = (active: boolean) =>
  `grid size-[48px] place-items-center rounded-[20px] transition-[background-color,color,transform] duration-200 active:scale-90 ${active ? 'bg-[#f0f0f0] text-[#1f1f1f]' : 'text-[#7d7d7d]'}`

function TabBar() {
  const [open, setOpen] = useState(false)
  const nav = useNavigate()
  const { pathname } = useLocation()
  const isMore = more.some(([p]) => pathname.startsWith(p))
  return (
    <>
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-4 pb-[calc(env(safe-area-inset-bottom)+24px)] print:hidden">
        <nav aria-label="ناوبری اصلی" className="pointer-events-auto flex gap-[4px] rounded-full bg-white p-[4px] shadow-[0_4px_12px_rgba(0,0,0,0.08),0_4px_12px_rgba(0,0,0,0.12),0_0_4px_1px_rgba(0,0,0,0.04)]">
          {tabs.map(({ to, label, Icon, end }) => (
            <NavLink key={to} to={to} end={end} aria-label={label} title={label} className="outline-none focus-visible:ring-2 focus-visible:ring-black/30 rounded-[20px]">
              {({ isActive }) => <span className={itemCls(isActive)}><Icon filled={isActive} /></span>}
            </NavLink>
          ))}
          <button aria-label="بیشتر" title="بیشتر" onClick={() => setOpen(true)} className="rounded-[20px] outline-none focus-visible:ring-2 focus-visible:ring-black/30">
            <span className={itemCls(isMore)}><MoreIcon filled={isMore} /></span>
          </button>
        </nav>
      </div>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="bottom" className="mx-auto max-w-2xl rounded-t-3xl px-4 pb-8">
          <SheetHeader><SheetTitle className="text-[15px]">بیشتر</SheetTitle></SheetHeader>
          <div className="space-y-2">{more.map(([to, l]) => <Row key={to} onClick={() => { setOpen(false); nav(to) }}>{l}</Row>)}</div>
        </SheetContent>
      </Sheet>
    </>
  )
}

export default function App() {
  const [ok, setOk] = useState(isReady())
  useEffect(() => { if (!ok) initDb().then(() => setOk(true)) }, [ok])
  if (!ok) return null
  return (
    <HashRouter>
      <main className="mx-auto min-h-dvh max-w-2xl px-4 pb-28">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/products" element={<ProductsPage />} />
          <Route path="/products/new" element={<ProductForm />} />
          <Route path="/products/:id" element={<ProductForm />} />
          <Route path="/products/:id/card" element={<Kardex />} />
          <Route path="/customers" element={<CustomersPage />} />
          <Route path="/customers/new" element={<CustomerForm />} />
          <Route path="/customers/:id" element={<CustomerDetail />} />
          <Route path="/customers/:id/edit" element={<CustomerForm />} />
          <Route path="/orders" element={<OrdersPage />} />
          <Route path="/orders/new" element={<OrderForm />} />
          <Route path="/orders/:id" element={<OrderDetail />} />
          <Route path="/orders/:id/edit" element={<OrderForm />} />
          <Route path="/payments" element={<PaymentsPage />} />
          <Route path="/payments/new" element={<PaymentForm />} />
          <Route path="/payments/:id" element={<PaymentForm />} />
          <Route path="/stock" element={<StockPage />} />
          <Route path="/orders/:id/print" element={<InvoicePrint />} />
          <Route path="/customers/:id/statement" element={<StatementPrint />} />
          <Route path="/reports/stock-print" element={<StockPrint />} />
          <Route path="/reports" element={<ReportsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Routes>
      </main>
      <TabBar />
      <Toaster position="bottom-center" offset={104} mobileOffset={104} duration={2600} dir="rtl" />
    </HashRouter>
  )
}
