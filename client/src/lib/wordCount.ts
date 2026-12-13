export function countWords(text: string): number {
  const clean = text
    .replace(/<[^>]+>/g, ' ')
    .replace(/\\[a-zA-Z]+\*?(\[[^\]]*\])?/g, ' ')
    .replace(/[{}[\]$%]/g, ' ');
  return clean.trim() ? clean.trim().split(/\s+/).length : 0;
}
