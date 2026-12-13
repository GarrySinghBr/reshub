import type { DocumentRecord } from '@shared/types';

export interface OutlineItem {
  index: number;
  level: 1 | 2 | 3;
  number: string;
  text: string;
  /** 1-based line number for LaTeX source jump */
  line?: number;
}

function decodeEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ');
}

export function isPaperDocument(doc: DocumentRecord | null): boolean {
  if (!doc) return false;
  if (doc.filePath?.endsWith('.tex') || doc.filePath?.startsWith('papers/')) return true;
  if (doc.filePath?.endsWith('.md') || doc.filePath?.startsWith('notes/')) return false;
  return doc.mode !== 'prose';
}

export function extractDocumentOutline(doc: DocumentRecord | null): OutlineItem[] {
  if (!doc) return [];

  if (!isPaperDocument(doc) || doc.mode === 'prose') {
    const matches = [...(doc.proseContent || '').matchAll(/<h([1-3])[^>]*>([\s\S]*?)<\/h\1>/gi)];
    return matches.map((m, index) => ({
      index,
      level: Math.min(3, Math.max(1, Number(m[1]))) as 1 | 2 | 3,
      number: '',
      text: decodeEntities(m[2].replace(/<[^>]+>/g, '').trim()) || 'Untitled heading',
    }));
  }

  const lines = (doc.latexContent || '').split('\n');
  const items: OutlineItem[] = [];
  let s1 = 0;
  let s2 = 0;
  let s3 = 0;

  lines.forEach((rawLine, idx) => {
    const withoutComment = rawLine.replace(/(^|[^\\])%.*$/, '$1');
    const regex = /\\(sub)*section(\*?)\{([^}]+)\}/g;
    let m: RegExpExecArray | null;
    while ((m = regex.exec(withoutComment)) !== null) {
      const subs = m[1] || '';
      const starred = m[2] === '*';
      const title = m[3].trim();
      const level = Math.min(3, subs.length / 3 + 1) as 1 | 2 | 3;

      let number = '';
      if (!starred) {
        if (level === 1) {
          s1 += 1;
          s2 = 0;
          s3 = 0;
          number = `${s1}.`;
        } else if (level === 2) {
          s2 += 1;
          s3 = 0;
          number = `${s1}.${s2}`;
        } else {
          s3 += 1;
          number = `${s1}.${s2}.${s3}`;
        }
      }

      items.push({
        index: items.length,
        level,
        number,
        text: title,
        line: idx + 1,
      });
    }
  });

  return items;
}
