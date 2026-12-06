const translationCache = new Map<string, string>();

/**
 * Translates a single string using the public Google Translate endpoint,
 * caching results in memory and falling back to the original text on error.
 */
export async function translateText(
  text: string,
  targetLang: string,
  sourceLang = "auto"
): Promise<string> {
  const trimmed = text.trim();
  if (!trimmed || !targetLang || targetLang === sourceLang) {
    return text;
  }

  const cacheKey = `${sourceLang}:${targetLang}:${trimmed}`;
  const cached = translationCache.get(cacheKey);
  if (cached) return cached;

  try {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${encodeURIComponent(
      sourceLang
    )}&tl=${encodeURIComponent(targetLang)}&dt=t&q=${encodeURIComponent(
      trimmed
    )}`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);

    if (!res.ok) return text;
    const data = (await res.json()) as unknown;
    if (!Array.isArray(data) || !Array.isArray(data[0])) return text;

    const translated = (data[0] as unknown[])
      .map((chunk) => (Array.isArray(chunk) && typeof chunk[0] === "string" ? chunk[0] : ""))
      .join("")
      .trim();

    if (translated) {
      translationCache.set(cacheKey, translated);
      return translated;
    }
    return text;
  } catch {
    return text;
  }
}

/**
 * Translates an array of texts with bounded concurrency.
 */
export async function translateBatch(
  texts: string[],
  targetLang: string,
  sourceLang = "auto",
  concurrency = 6
): Promise<string[]> {
  const results = new Array<string>(texts.length);
  let index = 0;

  async function worker() {
    while (index < texts.length) {
      const i = index++;
      results[i] = await translateText(texts[i], targetLang, sourceLang);
    }
  }

  const workers = Array.from(
    { length: Math.min(concurrency, Math.max(1, texts.length)) },
    () => worker()
  );
  await Promise.all(workers);
  return results;
}
