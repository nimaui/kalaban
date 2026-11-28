import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Download, Image as ImageIcon, Printer, Share2 } from 'lucide-react'
import { toast } from 'sonner'
import { Page } from '@/components/ui-kit'
import { Button } from '@/components/ui/button'
import { saveSettings, useDb } from '@/lib/db'

export const PAPER = { A4: { w: 794, h: 1123 }, A5: { w: 559, h: 794 } } as const

async function capture(node: HTMLElement) {
  const { default: html2canvas } = await import('html2canvas-pro')
  await document.fonts.ready
  return html2canvas(node, {
    scale: 2.5, backgroundColor: '#ffffff', useCORS: true,
    onclone: (doc) => { const w = doc.getElementById('paper-scale'); if (w) { w.style.transform = 'none'; w.style.width = 'auto'; w.style.height = 'auto' } },
  })
}

async function toPdfBlob(node: HTMLElement, size: { w: number; h: number }) {
  const [{ jsPDF }, canvas] = await Promise.all([import('jspdf'), capture(node)])
  const pdf = new jsPDF({ unit: 'px', format: [size.w, size.h], orientation: 'portrait', hotfixes: ['px_scaling'] })
  const pageH = (canvas.width * size.h) / size.w // ارتفاع هر صفحه بر حسب پیکسل بوم
  const pages = Math.max(1, Math.ceil(canvas.height / pageH - 0.01))
  for (let i = 0; i < pages; i++) {
    const slice = document.createElement('canvas')
    slice.width = canvas.width
    slice.height = Math.min(pageH, canvas.height - i * pageH)
    slice.getContext('2d')!.drawImage(canvas, 0, i * pageH, canvas.width, slice.height, 0, 0, canvas.width, slice.height)
    if (i > 0) pdf.addPage([size.w, size.h])
    pdf.addImage(slice.toDataURL('image/jpeg', 0.95), 'JPEG', 0, 0, size.w, (slice.height * size.w) / canvas.width)
  }
  return pdf.output('blob')
}

function download(blob: Blob, name: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob); a.download = name; a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 5000)
}

/** صفحه‌ی کاغذی با نوار ابزار PDF / تصویر / چاپ / اشتراک */
export function PaperPage({ title, fileName, back, children }: { title: string; fileName: string; back?: boolean | string; children: ReactNode }) {
  const paper = useDb((s) => s.settings.paper)
  const size = PAPER[paper]
  const box = useRef<HTMLDivElement>(null)
  const sheet = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(1)
  const [h, setH] = useState<number>(size.h)
  const [busy, setBusy] = useState(false)

  useLayoutEffect(() => {
    const fit = () => { if (box.current) setScale(Math.min(1, box.current.clientWidth / size.w)) }
    fit(); window.addEventListener('resize', fit); return () => window.removeEventListener('resize', fit)
  }, [size.w])
  useEffect(() => {
    if (!sheet.current) return
    const ro = new ResizeObserver(() => setH(sheet.current!.offsetHeight))
    ro.observe(sheet.current); return () => ro.disconnect()
  }, [])

  async function run(kind: 'pdf' | 'png' | 'share') {
    if (!sheet.current) return
    setBusy(true)
    try {
      if (kind === 'pdf') download(await toPdfBlob(sheet.current, size), `${fileName}.pdf`)
      else {
        const canvas = await capture(sheet.current)
        const blob: Blob = await new Promise((r) => canvas.toBlob((b) => r(b!), 'image/png'))
        if (kind === 'png') download(blob, `${fileName}.png`)
        else {
          const file = new File([await toPdfBlob(sheet.current, size)], `${fileName}.pdf`, { type: 'application/pdf' })
          if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title })
          else { download(file, `${fileName}.pdf`); toast('فایل PDF ذخیره شد') }
        }
      }
    } catch (e) { if ((e as Error).name !== 'AbortError') toast.error('ساخت فایل ناموفق بود') }
    setBusy(false)
  }

  return (
    <Page title={title} back={back ?? true}>
      <div className="mb-3 flex items-center gap-2 print:hidden">
        <Button size="sm" className="rounded-full" disabled={busy} onClick={() => run('pdf')}><Download className="size-4" />PDF</Button>
        <Button size="sm" variant="secondary" className="rounded-full" disabled={busy} onClick={() => run('png')}><ImageIcon className="size-4" />تصویر</Button>
        <Button size="sm" variant="secondary" className="rounded-full" disabled={busy} onClick={() => window.print()}><Printer className="size-4" />چاپ</Button>
        <Button size="sm" variant="ghost" className="rounded-full" disabled={busy} onClick={() => run('share')} aria-label="اشتراک‌گذاری"><Share2 className="size-4" /></Button>
        <div className="mr-auto flex rounded-full bg-black/[0.045] p-0.5 text-[11px]">
          {(['A4', 'A5'] as const).map((p) => (
            <button key={p} onClick={() => saveSettings({ paper: p })} className={`rounded-full px-3 py-1 ${paper === p ? 'bg-white font-medium shadow-sm' : 'text-foreground/60'}`}>{p}</button>
          ))}
        </div>
      </div>
      <div ref={box} className="print-area overflow-hidden rounded-xl bg-neutral-200/60 p-0 ring-1 ring-black/5" style={{ height: h * scale }}>
        <div id="paper-scale" style={{ width: size.w, transform: `scale(${scale})`, transformOrigin: 'top right', marginInlineStart: 'auto' }}>
          <div ref={sheet} dir="rtl" className="paper bg-white text-[#222]" style={{ width: size.w, minHeight: size.h, padding: paper === 'A5' ? 12 : 16, fontSize: paper === 'A5' ? 10 : 12, lineHeight: 1.6 }}>
            {children}
          </div>
        </div>
      </div>
    </Page>
  )
}
