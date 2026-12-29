const cache = new Map<string, boolean>()

/**
 * Checks a word against the free dictionary API. Results are cached for the
 * session. If the API can't be reached the word is accepted, so a network
 * problem never blocks play.
 */
export async function isRealWord(word: string): Promise<boolean> {
  const key = word.toLowerCase()
  const known = cache.get(key)
  if (known !== undefined) return known

  try {
    const res = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(key)}`)
    const valid = res.status === 200
    cache.set(key, valid)
    return valid
  } catch {
    return true
  }
}
