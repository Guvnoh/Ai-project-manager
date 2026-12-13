export function chunkText(
  text: string,
  maxChars = 800,
  overlap = 100,
): string[] {
  const normalized = text
    .replace(/\r\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  if (!normalized) {
    return [];
  }

  const paragraphs = normalized.split(/\n\n+/);
  const chunks: string[] = [];
  let current = '';

  const flush = () => {
    const trimmed = current.trim();
    if (trimmed) {
      chunks.push(trimmed);
    }
    current = '';
  };

  for (const paragraph of paragraphs) {
    if (paragraph.length <= maxChars) {
      const merged = current ? `${current}\n\n${paragraph}` : paragraph;
      if (merged.length > maxChars) {
        flush();
        current = paragraph;
      } else {
        current = merged;
      }
      continue;
    }

    flush();
    const step = Math.max(1, maxChars - overlap);
    for (let start = 0; start < paragraph.length; start += step) {
      chunks.push(paragraph.slice(start, start + maxChars));
    }
  }

  flush();
  return chunks;
}
