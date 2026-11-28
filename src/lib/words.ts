const ones = ['', 'یک', 'دو', 'سه', 'چهار', 'پنج', 'شش', 'هفت', 'هشت', 'نه', 'ده', 'یازده', 'دوازده', 'سیزده', 'چهارده', 'پانزده', 'شانزده', 'هفده', 'هجده', 'نوزده']
const tens = ['', '', 'بیست', 'سی', 'چهل', 'پنجاه', 'شصت', 'هفتاد', 'هشتاد', 'نود']
const hundreds = ['', 'یکصد', 'دویست', 'سیصد', 'چهارصد', 'پانصد', 'ششصد', 'هفتصد', 'هشتصد', 'نهصد']
const scales = ['', 'هزار', 'میلیون', 'میلیارد', 'تریلیون', 'کوادریلیون']

function below1000(n: number) {
  const parts: string[] = []
  if (n >= 100) parts.push(hundreds[Math.floor(n / 100)])
  const r = n % 100
  if (r > 0) {
    if (r < 20) parts.push(ones[r])
    else { parts.push(tens[Math.floor(r / 10)]); if (r % 10) parts.push(ones[r % 10]) }
  }
  return parts.join(' و ')
}

/** عدد صحیح را به حروف فارسی برمی‌گرداند؛ مثلاً ۱۵۸۰۰۰۰۰۰ => «یکصد و پنجاه و هشت میلیون» */
export function numberToWords(input: number): string {
  let n = Math.floor(Math.abs(input))
  if (n === 0) return 'صفر'
  const groups: number[] = []
  while (n > 0) { groups.push(n % 1000); n = Math.floor(n / 1000) }
  const out: string[] = []
  for (let i = groups.length - 1; i >= 0; i--) {
    if (!groups[i]) continue
    out.push(below1000(groups[i]) + (scales[i] ? ' ' + scales[i] : ''))
  }
  return (input < 0 ? 'منفی ' : '') + out.join(' و ')
}
