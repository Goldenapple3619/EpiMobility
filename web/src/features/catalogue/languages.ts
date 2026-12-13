const languageNames = new Intl.DisplayNames(['fr'], { type: 'language' })

/** Code ISO 639-1 → nom en français (« en » → « anglais »). */
export function languageName(code: string): string {
  return languageNames.of(code) ?? code
}

/** Codes ISO 639-1 → noms en français (« en » → « anglais »). */
export function formatLanguages(codes: readonly string[]): string {
  return codes.map(languageName).join(', ')
}
