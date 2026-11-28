import gsap from 'gsap'

const reduce = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** ورود صفحه: فقط یک حرکت ملایم، نه روی تک‌تک کارت‌ها */
export function enterPage(el: Element | null) {
  if (!el || reduce()) return
  gsap.fromTo(el, { autoAlpha: 0, y: 8 }, { autoAlpha: 1, y: 0, duration: 0.32, ease: 'power2.out', clearProps: 'transform,visibility,opacity' })
}
/** فنر کوچک هنگام لمس — پاسخ فوری به pointer-down */
export function press(el: Element, down: boolean) {
  if (reduce()) return
  gsap.to(el, { scale: down ? 0.97 : 1, duration: down ? 0.1 : 0.35, ease: down ? 'power2.out' : 'back.out(2.4)', overwrite: 'auto' })
}
/** شمارنده‌ی عددی داشبورد */
export function countTo(el: HTMLElement | null, to: number, fmt: (n: number) => string) {
  if (!el) return
  if (reduce()) { el.textContent = fmt(to); return }
  const o = { v: 0 }
  gsap.to(o, { v: to, duration: 0.9, ease: 'power3.out', onUpdate: () => { el.textContent = fmt(o.v) } })
}
export { gsap }
