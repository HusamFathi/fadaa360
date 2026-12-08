// Libyan mobile numbers are saved as +2189XXXXXXXX (PRD F1). People type 09XXXXXXXX or +2189XXXXXXXX.
export function normalizePhone(input: string): string | null {
  const digits = input.replace(/[\s()-]/g, '')
  const local = /^09(\d{8})$/.exec(digits) ?? /^\+2189(\d{8})$/.exec(digits) ?? /^002189(\d{8})$/.exec(digits)
  return local ? `+2189${local[1]}` : null
}
