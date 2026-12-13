/**
 * Converts TipTap Prose HTML into clean, structured LaTeX source.
 */
function escapeLatexText(text: string): string {
  // Preserve inline math $...$ while escaping plain text around it
  const parts = text.split(/(\$[^$]+\$)/g);
  return parts
    .map((part) => {
      if (part.startsWith('$') && part.endsWith('$')) return part;
      return part
        .replace(/\\/g, '\\textbackslash{}')
        .replace(/&/g, '\\&')
        .replace(/%/g, '\\%')
        .replace(/#/g, '\\#')
        .replace(/_/g, '\\_');
    })
    .join('');
}

function serializeInline(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) {
    return escapeLatexText(node.textContent ?? '');
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return '';
  const el = node as HTMLElement;
  const tag = el.tagName.toLowerCase();
  const inner = Array.from(el.childNodes).map(serializeInline).join('');

  switch (tag) {
    case 'strong':
    case 'b':
      return `\\textbf{${inner}}`;
    case 'em':
    case 'i':
      return `\\textit{${inner}}`;
    case 'u':
      return `\\underline{${inner}}`;
    case 'code':
      return `\\texttt{${inner}}`;
    case 'br':
      return ' \\\\\n';
    default:
      return inner;
  }
}

export function convertProseHtmlToLatex(html: string, docTitle: string): string {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');
  const blocks: string[] = [];
  let title = docTitle || 'Untitled Paper';
  let usedFirstH1 = false;

  for (const child of Array.from(doc.body.children)) {
    const tag = child.tagName.toLowerCase();
    if (tag === 'h1') {
      const text = child.textContent?.trim() ?? '';
      if (!usedFirstH1 && text) {
        title = text;
        usedFirstH1 = true;
      } else if (text) {
        blocks.push(`\\section{${escapeLatexText(text)}}`);
      }
    } else if (tag === 'h2') {
      const text = child.textContent?.trim() ?? '';
      if (text) blocks.push(`\\section{${escapeLatexText(text)}}`);
    } else if (tag === 'h3') {
      const text = child.textContent?.trim() ?? '';
      if (text) blocks.push(`\\subsection{${escapeLatexText(text)}}`);
    } else if (tag === 'p') {
      const text = Array.from(child.childNodes).map(serializeInline).join('').trim();
      if (text) blocks.push(text);
    } else if (tag === 'ul') {
      const items = Array.from(child.querySelectorAll(':scope > li'))
        .map((li) => `  \\item ${Array.from(li.childNodes).map(serializeInline).join('').trim()}`)
        .filter((s) => s.trim() !== '\\item');
      if (items.length) {
        blocks.push(`\\begin{itemize}\n${items.join('\n')}\n\\end{itemize}`);
      }
    } else if (tag === 'ol') {
      const items = Array.from(child.querySelectorAll(':scope > li'))
        .map((li) => `  \\item ${Array.from(li.childNodes).map(serializeInline).join('').trim()}`)
        .filter((s) => s.trim() !== '\\item');
      if (items.length) {
        blocks.push(`\\begin{enumerate}\n${items.join('\n')}\n\\end{enumerate}`);
      }
    } else if (tag === 'blockquote') {
      const text = Array.from(child.childNodes).map(serializeInline).join('').trim();
      if (text) {
        blocks.push(`\\begin{quote}\n${text}\n\\end{quote}`);
      }
    } else if (tag === 'pre') {
      const code = child.textContent ?? '';
      blocks.push(`\\begin{verbatim}\n${code.trim()}\n\\end{verbatim}`);
    } else if (tag === 'img') {
      const src = child.getAttribute('src') ?? '';
      const alt = child.getAttribute('alt') ?? 'Figure';
      blocks.push(
        `\\begin{figure}\n  \\includegraphics[width=0.8\\textwidth]{${src}}\n  \\caption{${escapeLatexText(alt)}}\n\\end{figure}`
      );
    }
  }

  return [
    `\\title{${escapeLatexText(title)}}`,
    `\\author{Author Name}`,
    `\\date{\\today}`,
    '',
    '\\begin{abstract}',
    'Generated from your Prose draft. Edit freely in Visual LaTeX or LaTeX Source mode.',
    '\\end{abstract}',
    '',
    blocks.join('\n\n'),
    '',
  ].join('\n');
}
