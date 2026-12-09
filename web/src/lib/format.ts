// Dates and numbers in the page language, always with Western digits so phone numbers and counts line up
export function locale(language: string) {
  return language === 'ar' ? 'ar-LY-u-nu-latn' : 'en-GB'
}

export function formatDate(iso: string, language: string) {
  return new Date(iso).toLocaleDateString(locale(language), { year: 'numeric', month: 'short', day: 'numeric' })
}

export function formatDateTime(iso: string, language: string) {
  return new Date(iso).toLocaleString(locale(language), {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function formatNumber(n: number, language: string) {
  return n.toLocaleString(locale(language))
}

// An amount in LYD: up to 3 decimals (a dinar has 1,000 dirhams), no trailing zeros
export function formatMoney(n: number, language: string) {
  return n.toLocaleString(locale(language), { minimumFractionDigits: 0, maximumFractionDigits: 3 })
}

export function initials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
}
