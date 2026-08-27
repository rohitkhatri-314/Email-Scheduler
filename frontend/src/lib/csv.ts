const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;

/** Parses any csv/txt blob and returns de-duplicated emails. */
export async function parseLeadFile(file: File): Promise<string[]> {
  const text = await file.text();
  const found = text.match(EMAIL_RE) ?? [];
  return Array.from(new Set(found.map((e) => e.toLowerCase())));
}
