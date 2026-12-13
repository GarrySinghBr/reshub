export type VisualBlock =
  | { id: string; type: 'meta'; title: string; author: string; date: string }
  | { id: string; type: 'abstract'; text: string }
  | { id: string; type: 'section'; level: 1 | 2 | 3; title: string }
  | { id: string; type: 'paragraph'; text: string }
  | { id: string; type: 'equation'; tex: string; label: string; numbered: boolean }
  | { id: string; type: 'table'; caption: string; label: string; headers: string[]; rows: string[][] }
  | { id: string; type: 'figure'; src: string; caption: string; label: string; width: number }
  | {
      id: string;
      type: 'theorem';
      kind: 'theorem' | 'lemma' | 'definition' | 'proposition' | 'proof';
      title: string;
      body: string;
    }
  | { id: string; type: 'list'; ordered: boolean; items: string[] }
  | { id: string; type: 'raw'; latex: string };

let blockCounter = 0;
export function makeBlockId(): string {
  blockCounter += 1;
  return `blk_${Date.now().toString(36)}_${blockCounter}`;
}

export function serializeBlockToLatex(block: VisualBlock): string {
  switch (block.type) {
    case 'meta': {
      const lines: string[] = [];
      if (block.title.trim()) lines.push(`\\title{${block.title}}`);
      if (block.author.trim()) lines.push(`\\author{${block.author}}`);
      if (block.date.trim()) lines.push(`\\date{${block.date}}`);
      return lines.join('\n');
    }
    case 'abstract':
      return `\\begin{abstract}\n${block.text}\n\\end{abstract}`;
    case 'section': {
      const cmd = block.level === 1 ? 'section' : block.level === 2 ? 'subsection' : 'subsubsection';
      return `\\${cmd}{${block.title}}`;
    }
    case 'paragraph':
      return block.text;
    case 'equation': {
      const env = block.numbered ? 'equation' : 'equation*';
      const lbl = block.numbered && block.label.trim() ? `\n\\label{${block.label.trim()}}` : '';
      return `\\begin{${env}}\n${block.tex}${lbl}\n\\end{${env}}`;
    }
    case 'table': {
      const cols = Math.max(1, block.headers.length);
      const spec = 'l' + 'c'.repeat(Math.max(0, cols - 1));
      const headerRow = block.headers.join(' & ') + ' \\\\';
      const bodyRows = block.rows.map((r) => r.slice(0, cols).join(' & ') + ' \\\\').join('\n');
      const cap = block.caption.trim() ? `\\caption{${block.caption}}\n` : '';
      const lbl = block.label.trim() ? `\\label{${block.label.trim()}}\n` : '';
      return `\\begin{table}\n${cap}${lbl}\\begin{tabular}{${spec}}\n\\toprule\n${headerRow}\n\\midrule\n${bodyRows}\n\\bottomrule\n\\end{tabular}\n\\end{table}`;
    }
    case 'figure': {
      const w = (Math.max(20, Math.min(100, block.width)) / 100).toFixed(2);
      const cap = block.caption.trim() ? `\n  \\caption{${block.caption}}` : '';
      const lbl = block.label.trim() ? `\n  \\label{${block.label.trim()}}` : '';
      return `\\begin{figure}\n  \\includegraphics[width=${w}\\textwidth]{${block.src || 'figure.png'}}${cap}${lbl}\n\\end{figure}`;
    }
    case 'theorem': {
      const opt = block.kind !== 'proof' && block.title.trim() ? `[${block.title.trim()}]` : '';
      return `\\begin{${block.kind}}${opt}\n${block.body}\n\\end{${block.kind}}`;
    }
    case 'list': {
      const env = block.ordered ? 'enumerate' : 'itemize';
      const items = block.items.map((it) => `  \\item ${it}`).join('\n');
      return `\\begin{${env}}\n${items}\n\\end{${env}}`;
    }
    case 'raw':
      return block.latex;
  }
}

export function serializeBlocksToLatex(blocks: VisualBlock[]): string {
  return blocks
    .map(serializeBlockToLatex)
    .filter((s) => s.trim().length > 0)
    .join('\n\n') + '\n';
}

export function parseLatexToBlocks(rawLatex: string): VisualBlock[] {
  const blocks: VisualBlock[] = [];
  let src = rawLatex.replace(/\r\n/g, '\n');

  // Extract metadata
  const titleMatch = src.match(/\\title\{([\s\S]*?)\}/);
  const authorMatch = src.match(/\\author\{([\s\S]*?)\}/);
  const dateMatch = src.match(/\\date\{([\s\S]*?)\}/);

  if (titleMatch || authorMatch || dateMatch) {
    blocks.push({
      id: makeBlockId(),
      type: 'meta',
      title: titleMatch?.[1].trim() ?? '',
      author: authorMatch?.[1].trim() ?? '',
      date: dateMatch?.[1].trim() ?? '\\today',
    });
    src = src
      .replace(/\\title\{[\s\S]*?\}/g, '')
      .replace(/\\author\{[\s\S]*?\}/g, '')
      .replace(/\\date\{[\s\S]*?\}/g, '')
      .replace(/\\maketitle/g, '');
  }

  // Tokenize top-level environments and section headers cleanly
  const envRegex =
    /\\begin\{(abstract|equation\*?|align\*?|table\*?|figure\*?|theorem|lemma|definition|proposition|proof|itemize|enumerate)\}(?:\[([^\]]*)\])?([\s\S]*?)\\end\{\1\}|\\(sub)*section\*?\{([^}]+)\}/g;

  let cursor = 0;
  let match: RegExpExecArray | null;

  function pushParagraphs(text: string) {
    const parts = text
      .split(/\n\s*\n/)
      .map((p) => p.trim())
      .filter(Boolean);
    for (const p of parts) {
      blocks.push({ id: makeBlockId(), type: 'paragraph', text: p });
    }
  }

  while ((match = envRegex.exec(src)) !== null) {
    const before = src.slice(cursor, match.index);
    pushParagraphs(before);
    cursor = match.index + match[0].length;

    const envName = match[1];
    const optArg = match[2] ?? '';
    const inner = (match[3] ?? '').trim();
    const subs = match[4];
    const secTitle = match[5];

    if (secTitle !== undefined) {
      const level = (subs ? Math.min(3, subs.length / 3 + 1) : 1) as 1 | 2 | 3;
      blocks.push({ id: makeBlockId(), type: 'section', level, title: secTitle.trim() });
      continue;
    }

    if (envName === 'abstract') {
      blocks.push({ id: makeBlockId(), type: 'abstract', text: inner });
    } else if (envName === 'equation' || envName === 'equation*' || envName === 'align' || envName === 'align*') {
      const labelMatch = inner.match(/\\label\{([^}]+)\}/);
      const tex = inner.replace(/\\label\{[^}]+\}/g, '').trim();
      blocks.push({
        id: makeBlockId(),
        type: 'equation',
        tex,
        label: labelMatch?.[1].trim() ?? '',
        numbered: !envName.endsWith('*'),
      });
    } else if (envName === 'table' || envName === 'table*') {
      const captionMatch = inner.match(/\\caption\{([\s\S]*?)\}/);
      const labelMatch = inner.match(/\\label\{([^}]+)\}/);
      const tabMatch = inner.match(/\\begin\{tabular\}\{[^}]*\}([\s\S]*?)\\end\{tabular\}/);
      if (tabMatch) {
        const rawRows = tabMatch[1]
          .replace(/\\(toprule|midrule|bottomrule|hline|centering)/g, '')
          .split('\\\\')
          .map((r) => r.trim())
          .filter(Boolean)
          .map((r) => r.split('&').map((c) => c.trim()));
        const headers = rawRows[0] ?? ['Column 1', 'Column 2'];
        const rows = rawRows.slice(1);
        blocks.push({
          id: makeBlockId(),
          type: 'table',
          caption: captionMatch?.[1].trim() ?? '',
          label: labelMatch?.[1].trim() ?? '',
          headers,
          rows: rows.length ? rows : [headers.map(() => '')],
        });
      } else {
        blocks.push({ id: makeBlockId(), type: 'raw', latex: match[0] });
      }
    } else if (envName === 'figure' || envName === 'figure*') {
      const captionMatch = inner.match(/\\caption\{([\s\S]*?)\}/);
      const labelMatch = inner.match(/\\label\{([^}]+)\}/);
      const imgMatch = inner.match(/\\includegraphics(?:\[([^\]]*)\])?\{([^}]+)\}/);
      const wMatch = (imgMatch?.[1] ?? '').match(/width\s*=\s*([0-9.]+)/);
      blocks.push({
        id: makeBlockId(),
        type: 'figure',
        src: imgMatch?.[2].trim() ?? '',
        caption: captionMatch?.[1].trim() ?? '',
        label: labelMatch?.[1].trim() ?? '',
        width: wMatch ? Math.round(Number(wMatch[1]) * 100) : 80,
      });
    } else if (
      envName === 'theorem' ||
      envName === 'lemma' ||
      envName === 'definition' ||
      envName === 'proposition' ||
      envName === 'proof'
    ) {
      blocks.push({
        id: makeBlockId(),
        type: 'theorem',
        kind: envName,
        title: optArg.trim(),
        body: inner,
      });
    } else if (envName === 'itemize' || envName === 'enumerate') {
      const items = inner
        .split(/\\item\b/)
        .map((s) => s.trim())
        .filter(Boolean);
      blocks.push({
        id: makeBlockId(),
        type: 'list',
        ordered: envName === 'enumerate',
        items: items.length ? items : [''],
      });
    } else {
      blocks.push({ id: makeBlockId(), type: 'raw', latex: match[0] });
    }
  }

  pushParagraphs(src.slice(cursor));

  if (blocks.length === 0) {
    blocks.push(
      { id: makeBlockId(), type: 'meta', title: 'Untitled Paper', author: 'Your Name', date: '\\today' },
      { id: makeBlockId(), type: 'section', level: 1, title: 'Introduction' },
      { id: makeBlockId(), type: 'paragraph', text: 'Start writing your paper using the visual blocks above.' }
    );
  }

  return blocks;
}
