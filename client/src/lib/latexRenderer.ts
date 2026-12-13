import katex from 'katex';
import type { Asset, CitationStyle, Reference } from '@shared/types';

export interface RenderedLatexDoc {
  title: string;
  author: string;
  date: string;
  abstract: string;
  bodyHtml: string;
  referencesHtml: string;
  labels: string[];
  citedKeys: string[];
  warnings: string[];
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderKatexSafe(tex: string, displayMode: boolean, warnings: string[]): string {
  try {
    return katex.renderToString(tex.trim(), {
      displayMode,
      throwOnError: false,
      strict: false,
      trust: false,
    });
  } catch (err) {
    warnings.push(`Math error: ${err instanceof Error ? err.message : String(err)}`);
    return `<span class="text-red-500 font-mono text-xs">${escapeHtml(tex)}</span>`;
  }
}

function extractCommandArg(src: string, cmd: string): { value: string; rest: string } {
  const re = new RegExp(`\\\\${cmd}\\{([\\s\\S]*?)\\}`);
  const match = src.match(re);
  if (!match) return { value: '', rest: src };
  return { value: match[1].trim(), rest: src.replace(match[0], '') };
}

function stripComments(src: string): string {
  return src
    .split('\n')
    .map((line) => line.replace(/(^|[^\\])%.*$/, '$1'))
    .join('\n');
}

function formatReferenceEntry(ref: Reference, index: number, style: CitationStyle): string {
  const authors =
    ref.authors.length > 0
      ? ref.authors.length > 3
        ? `${ref.authors[0]} et al.`
        : ref.authors.join(', ')
      : 'Unknown Author';
  const year = ref.year ? `(${ref.year})` : '';
  const venue = ref.venue ? ` <em>${escapeHtml(ref.venue)}</em>.` : '';
  const doiLink = ref.doi
    ? ` <a href="https://doi.org/${encodeURIComponent(ref.doi)}" target="_blank" rel="noreferrer" class="underline opacity-75">doi:${escapeHtml(ref.doi)}</a>`
    : '';

  if (style === 'apa') {
    return `<li class="mb-2 pl-4 -indent-4">${escapeHtml(authors)} ${escapeHtml(year)}. ${escapeHtml(ref.title)}.${venue}${doiLink}</li>`;
  }
  return `<li class="mb-2 flex gap-2"><span class="shrink-0 font-medium">[${index}]</span><span>${escapeHtml(authors)}, “${escapeHtml(ref.title)},”${venue} ${escapeHtml(ref.year || '')}.${doiLink}</span></li>`;
}

function formatInlineCitation(keys: string[], refMap: Map<string, { ref: Reference; num: number }>, style: CitationStyle): string {
  if (style === 'apa') {
    const parts = keys.map((k) => {
      const entry = refMap.get(k);
      if (!entry) return k;
      const firstAuthor = entry.ref.authors[0]?.split(/\s+/).slice(-1)[0] || entry.ref.citeKey;
      const etAl = entry.ref.authors.length > 2 ? ' et al.' : entry.ref.authors.length === 2 ? ` & ${entry.ref.authors[1]?.split(/\s+/).slice(-1)[0]}` : '';
      return `${firstAuthor}${etAl}, ${entry.ref.year || 'n.d.'}`;
    });
    return `<span class="paper-cite">(${escapeHtml(parts.join('; '))})</span>`;
  }
  const nums = keys.map((k) => {
    const entry = refMap.get(k);
    return entry ? String(entry.num) : `?${k}`;
  });
  return `<span class="paper-cite">[${escapeHtml(nums.join(', '))}]</span>`;
}

export function renderLatexDocument(
  rawLatex: string,
  references: Reference[],
  assets: Asset[],
  citationStyle: CitationStyle = 'ieee'
): RenderedLatexDoc {
  const warnings: string[] = [];
  let src = stripComments(rawLatex);

  // If user pasted a full document with \begin{document}...\end{document}, unwrap preamble metadata cleanly
  const docBodyMatch = src.match(/\\begin\{document\}([\s\S]*?)\\end\{document\}/);
  let preamble = '';
  if (docBodyMatch) {
    preamble = src.slice(0, docBodyMatch.index);
    src = docBodyMatch[1];
  }

  const combinedMeta = `${preamble}\n${src}`;
  const titleRes = extractCommandArg(combinedMeta, 'title');
  const authorRes = extractCommandArg(titleRes.rest, 'author');
  const dateRes = extractCommandArg(authorRes.rest, 'date');

  // Remove \title, \author, \date, \maketitle, \documentclass, \usepackage from body
  src = src
    .replace(/\\title\{[\s\S]*?\}/g, '')
    .replace(/\\author\{[\s\S]*?\}/g, '')
    .replace(/\\date\{[\s\S]*?\}/g, '')
    .replace(/\\maketitle/g, '')
    .replace(/\\documentclass(\[[^\]]*\])?\{[^}]*\}/g, '')
    .replace(/\\usepackage(\[[^\]]*\])?\{[^}]*\}/g, '')
    .replace(/\\bibliographystyle\{[^}]*\}/g, '')
    .replace(/\\bibliography\{[^}]*\}/g, '');

  const todayFormatted = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
  const date = dateRes.value.replace(/\\today/g, todayFormatted);

  // Extract abstract
  let abstract = '';
  src = src.replace(/\\begin\{abstract\}([\s\S]*?)\\end\{abstract\}/, (_m, inner) => {
    abstract = inner.trim();
    return '';
  });

  // Track references cited in order of appearance
  const refByKey = new Map<string, Reference>();
  references.forEach((r) => refByKey.set(r.citeKey, r));
  const citedOrder = new Map<string, { ref: Reference; num: number }>();
  let nextCiteNum = 1;

  function registerCiteKeys(rawKeys: string): string[] {
    const keys = rawKeys
      .split(',')
      .map((k) => k.trim())
      .filter(Boolean);
    for (const key of keys) {
      if (!citedOrder.has(key)) {
        const found = refByKey.get(key);
        if (found) {
          citedOrder.set(key, { ref: found, num: nextCiteNum++ });
        }
      }
    }
    return keys;
  }

  // First pass: collect labels and convert block environments to placeholders
  const labelMap = new Map<string, string>();
  const placeholders: string[] = [];
  let eqCounter = 0;
  let figCounter = 0;
  let tabCounter = 0;
  let thmCounter = 0;
  let sec1 = 0;
  let sec2 = 0;
  let sec3 = 0;
  let outlineIdx = 0;

  function stash(html: string): string {
    const idx = placeholders.length;
    placeholders.push(html);
    return `\n\n@@BLOCK_${idx}@@\n\n`;
  }

  // Inline renderer (used inside paragraphs, captions, theorems, abstracts, list items)
  function renderInline(input: string): string {
    const mathTokens: string[] = [];
    let s = input;

    // Inline math $...$ and \(...\)
    s = s.replace(/\\\(([\s\S]*?)\\\)/g, (_m, tex) => {
      const i = mathTokens.length;
      mathTokens.push(renderKatexSafe(tex, false, warnings));
      return `@@MATH_${i}@@`;
    });
    s = s.replace(/\$([^$\n]+?)\$/g, (_m, tex) => {
      const i = mathTokens.length;
      mathTokens.push(renderKatexSafe(tex, false, warnings));
      return `@@MATH_${i}@@`;
    });

    // Escape HTML
    s = escapeHtml(s);

    // Formatting commands (handle nested one level cleanly)
    for (let pass = 0; pass < 2; pass++) {
      s = s
        .replace(/\\textbf\{([^{}]+)\}/g, '<strong>$1</strong>')
        .replace(/\\textit\{([^{}]+)\}/g, '<em>$1</em>')
        .replace(/\\emph\{([^{}]+)\}/g, '<em>$1</em>')
        .replace(/\\underline\{([^{}]+)\}/g, '<u>$1</u>')
        .replace(/\\texttt\{([^{}]+)\}/g, '<code class="paper-code">$1</code>')
        .replace(/\\textsc\{([^{}]+)\}/g, '<span style="font-variant: small-caps">$1</span>')
        .replace(/\\url\{([^{}]+)\}/g, '<a href="$1" target="_blank" rel="noreferrer" class="underline">$1</a>')
        .replace(/\\href\{([^{}]+)\}\{([^{}]+)\}/g, '<a href="$1" target="_blank" rel="noreferrer" class="underline">$2</a>');
    }

    // Citations \cite{...} / \citep{...} / \citet{...}
    s = s.replace(/\\cite[pt]?\{([^}]+)\}/g, (_m, rawKeys) => {
      const keys = registerCiteKeys(rawKeys);
      return formatInlineCitation(keys, citedOrder, citationStyle);
    });

    // Cross references \eqref{...} & \ref{...}
    s = s.replace(/\\eqref\{([^}]+)\}/g, (_m, lbl) => `@@EQREF_${lbl.trim()}@@`);
    s = s.replace(/\\ref\{([^}]+)\}/g, (_m, lbl) => `@@REF_${lbl.trim()}@@`);

    // Typography & escaped chars
    s = s
      .replace(/~/g, '&nbsp;')
      .replace(/---/g, '&mdash;')
      .replace(/--/g, '&ndash;')
      .replace(/``/g, '&ldquo;')
      .replace(/''/g, '&rdquo;')
      .replace(/\\\\/g, '<br />')
      .replace(/\\%/g, '%')
      .replace(/\\&amp;/g, '&amp;')
      .replace(/\\_/g, '_')
      .replace(/\\#/g, '#');

    // Restore inline math
    s = s.replace(/@@MATH_(\d+)@@/g, (_m, i) => mathTokens[Number(i)] ?? '');
    return s;
  }

  // 1. Verbatim / lstlisting
  src = src.replace(/\\begin\{(verbatim|lstlisting)\}([\s\S]*?)\\end\{\1\}/g, (_m, _env, code) =>
    stash(`<pre class="paper-pre"><code>${escapeHtml(code.trim())}</code></pre>`)
  );

  // 2. Display math environments: equation, equation*, align, align*, gather, gather*
  src = src.replace(
    /\\begin\{(equation|align|gather)(\*?)\}([\s\S]*?)\\end\{\1\2\}/g,
    (_m, env: string, star: string, inner: string) => {
      let body = inner.trim();
      let numHtml = '';
      const labelMatch = body.match(/\\label\{([^}]+)\}/);
      body = body.replace(/\\label\{[^}]+\}/g, '').trim();

      if (star !== '*') {
        eqCounter += 1;
        if (labelMatch) labelMap.set(labelMatch[1].trim(), String(eqCounter));
        numHtml = `<span class="paper-eq-num">(${eqCounter})</span>`;
      }

      const tex = env === 'align' || env === 'gather' ? `\\begin{aligned}${body}\\end{aligned}` : body;
      const rendered = renderKatexSafe(tex, true, warnings);
      return stash(`<div class="paper-equation"><div class="paper-eq-body">${rendered}</div>${numHtml}</div>`);
    }
  );

  // Display math $$...$$ and \[...\]
  src = src.replace(/\$\$([\s\S]*?)\$\$/g, (_m, tex) =>
    stash(`<div class="paper-equation"><div class="paper-eq-body">${renderKatexSafe(tex, true, warnings)}</div></div>`)
  );
  src = src.replace(/\\\[([\s\S]*?)\\\]/g, (_m, tex) =>
    stash(`<div class="paper-equation"><div class="paper-eq-body">${renderKatexSafe(tex, true, warnings)}</div></div>`)
  );

  // 3. Figures
  src = src.replace(/\\begin\{figure\*?\}(?:\[[^\]]*\])?([\s\S]*?)\\end\{figure\*?\}/g, (_m, inner: string) => {
    figCounter += 1;
    const labelMatch = inner.match(/\\label\{([^}]+)\}/);
    if (labelMatch) labelMap.set(labelMatch[1].trim(), String(figCounter));
    const captionMatch = inner.match(/\\caption\{([\s\S]*?)\}/);
    const imgMatch = inner.match(/\\includegraphics(?:\[([^\]]*)\])?\{([^}]+)\}/);

    let imgHtml = `<div class="paper-fig-placeholder">Figure placeholder — attach an image from your Research Vault</div>`;
    if (imgMatch) {
      const opts = imgMatch[1] || '';
      const rawSrc = imgMatch[2].trim();
      const widthMatch = opts.match(/width\s*=\s*([0-9.]+)\\(?:text|line|column)width/);
      const pct = widthMatch ? Math.min(100, Math.max(20, Math.round(Number(widthMatch[1]) * 100))) : 85;
      const matchedAsset = assets.find(
        (a) => a.url === rawSrc || a.filename === rawSrc || a.name === rawSrc || a.originalName === rawSrc
      );
      const resolvedUrl = matchedAsset ? matchedAsset.url : rawSrc.startsWith('/') || rawSrc.startsWith('http') ? rawSrc : '';
      if (resolvedUrl) {
        imgHtml = `<img src="${escapeHtml(resolvedUrl)}" alt="${escapeHtml(captionMatch?.[1] ?? 'Figure')}" style="width:${pct}%" class="mx-auto rounded-md border border-black/10" />`;
      } else {
        imgHtml = `<div class="paper-fig-placeholder">Image not found in Vault: <code>${escapeHtml(rawSrc)}</code></div>`;
      }
    }

    const captionHtml = captionMatch
      ? `<figcaption class="paper-figcaption"><strong>Figure ${figCounter}:</strong> ${renderInline(captionMatch[1].trim())}</figcaption>`
      : '';
    return stash(`<figure class="paper-figure">${imgHtml}${captionHtml}</figure>`);
  });

  // 4. Tables
  src = src.replace(/\\begin\{table\*?\}(?:\[[^\]]*\])?([\s\S]*?)\\end\{table\*?\}/g, (_m, inner: string) => {
    tabCounter += 1;
    const labelMatch = inner.match(/\\label\{([^}]+)\}/);
    if (labelMatch) labelMap.set(labelMatch[1].trim(), String(tabCounter));
    const captionMatch = inner.match(/\\caption\{([\s\S]*?)\}/);
    const tabMatch = inner.match(/\\begin\{tabular\}\{([^}]*)\}([\s\S]*?)\\end\{tabular\}/);

    let tableHtml = '';
    if (tabMatch) {
      const colSpec = tabMatch[1].replace(/[^lcr]/g, '').split('');
      const rowsRaw = tabMatch[2]
        .replace(/\\(toprule|midrule|bottomrule|hline|centering)/g, '')
        .split('\\\\')
        .map((r) => r.trim())
        .filter(Boolean);

      const alignClass = (idx: number) => {
        const c = colSpec[idx];
        if (c === 'c') return 'text-center';
        if (c === 'r') return 'text-right';
        return 'text-left';
      };

      const rowsHtml = rowsRaw
        .map((row, rowIdx) => {
          const cells = row.split('&').map((c) => c.trim());
          const tag = rowIdx === 0 ? 'th' : 'td';
          const cls = rowIdx === 0 ? 'paper-th' : 'paper-td';
          return `<tr>${cells
            .map((cell, ci) => `<${tag} class="${cls} ${alignClass(ci)}">${renderInline(cell)}</${tag}>`)
            .join('')}</tr>`;
        })
        .join('');

      tableHtml = `<div class="overflow-x-auto"><table class="paper-table">${rowsHtml}</table></div>`;
    }

    const captionHtml = captionMatch
      ? `<div class="paper-table-caption"><strong>Table ${tabCounter}:</strong> ${renderInline(captionMatch[1].trim())}</div>`
      : '';

    return stash(`<div class="paper-table-wrap">${captionHtml}${tableHtml}</div>`);
  });

  // 5. Theorem-like & Proof environments
  const thmNames: Record<string, string> = {
    theorem: 'Theorem',
    lemma: 'Lemma',
    proposition: 'Proposition',
    definition: 'Definition',
    corollary: 'Corollary',
    remark: 'Remark',
  };
  src = src.replace(
    /\\begin\{(theorem|lemma|proposition|definition|corollary|remark)\}(?:\[([^\]]*)\])?([\s\S]*?)\\end\{\1\}/g,
    (_m, env: string, titleOpt: string | undefined, inner: string) => {
      thmCounter += 1;
      const labelMatch = inner.match(/\\label\{([^}]+)\}/);
      if (labelMatch) labelMap.set(labelMatch[1].trim(), String(thmCounter));
      const cleanInner = inner.replace(/\\label\{[^}]+\}/g, '').trim();
      const head = `${thmNames[env]} ${thmCounter}${titleOpt ? ` (${escapeHtml(titleOpt)})` : ''}.`;
      return stash(
        `<div class="paper-theorem"><strong>${head}</strong> <span class="${env === 'definition' || env === 'remark' ? '' : 'italic'}">${renderInline(cleanInner)}</span></div>`
      );
    }
  );
  src = src.replace(/\\begin\{proof\}([\s\S]*?)\\end\{proof\}/g, (_m, inner: string) =>
    stash(
      `<div class="paper-proof"><em>Proof.</em> ${renderInline(inner.trim())} <span class="float-right">□</span></div>`
    )
  );

  // 6. Lists & Quotes
  src = src.replace(/\\begin\{(itemize|enumerate)\}([\s\S]*?)\\end\{\1\}/g, (_m, env: string, inner: string) => {
    const items = inner
      .split(/\\item\b/)
      .map((s) => s.trim())
      .filter(Boolean)
      .map((item) => `<li>${renderInline(item)}</li>`)
      .join('');
    const tag = env === 'enumerate' ? 'ol' : 'ul';
    return stash(`<${tag} class="paper-list paper-${env}">${items}</${tag}>`);
  });
  src = src.replace(/\\begin\{quote\}([\s\S]*?)\\end\{quote\}/g, (_m, inner: string) =>
    stash(`<blockquote class="paper-quote">${renderInline(inner.trim())}</blockquote>`)
  );

  // 7. Sections
  src = src.replace(/\\(sub)*section(\*?)\{([^}]+)\}/g, (_m, subs: string | undefined, star: string, heading: string) => {
    const depth = subs ? subs.length / 3 + 1 : 1;
    let prefix = '';
    if (star !== '*') {
      if (depth === 1) {
        sec1 += 1;
        sec2 = 0;
        sec3 = 0;
        prefix = `${sec1}. `;
      } else if (depth === 2) {
        sec2 += 1;
        sec3 = 0;
        prefix = `${sec1}.${sec2} `;
      } else {
        sec3 += 1;
        prefix = `${sec1}.${sec2}.${sec3} `;
      }
    }
    const tag = depth === 1 ? 'h2' : depth === 2 ? 'h3' : 'h4';
    const currentOutlineIdx = outlineIdx++;
    return stash(
      `<${tag} class="paper-h${depth}" data-outline-idx="${currentOutlineIdx}">${prefix}${renderInline(heading.trim())}</${tag}>`
    );
  });

  // Remove stray \label{} on sections
  src = src.replace(/\\label\{([^}]+)\}/g, (_m, lbl) => {
    if (!labelMap.has(lbl.trim())) {
      labelMap.set(lbl.trim(), sec2 ? `${sec1}.${sec2}` : String(sec1 || 1));
    }
    return '';
  });

  // Render title, author, date, and abstract BEFORE body & bibliography so abstract citations are numbered first and included in References
  const titleHtml = renderInline(titleRes.value);
  const authorHtml = renderInline(authorRes.value);
  const dateHtml = renderInline(date);
  const abstractHtml = abstract ? renderInline(abstract) : '';

  // 8. Paragraphs & restore blocks
  const paragraphs = src
    .split(/\n\s*\n/)
    .map((chunk) => chunk.trim())
    .filter(Boolean)
    .map((chunk) => {
      if (/^@@BLOCK_\d+@@$/.test(chunk)) {
        return chunk;
      }
      return `<p class="paper-p">${renderInline(chunk.replace(/\n+/g, ' '))}</p>`;
    })
    .join('\n');

  let bodyHtml = paragraphs.replace(/@@BLOCK_(\d+)@@/g, (_m, idx) => placeholders[Number(idx)] ?? '');

  // Resolve cross references
  bodyHtml = bodyHtml
    .replace(/@@EQREF_([^@]+)@@/g, (_m, lbl) => `(${labelMap.get(lbl) ?? '?'})`)
    .replace(/@@REF_([^@]+)@@/g, (_m, lbl) => labelMap.get(lbl) ?? '?');

  // Build bibliography HTML
  const citedEntries = Array.from(citedOrder.values());
  const referencesHtml =
    citedEntries.length > 0
      ? `<section class="paper-references"><h2 class="paper-h2">References</h2><ul class="paper-ref-list">${citedEntries
          .map(({ ref, num }) => formatReferenceEntry(ref, num, citationStyle))
          .join('')}</ul></section>`
      : '';

  return {
    title: titleHtml,
    author: authorHtml,
    date: dateHtml,
    abstract: abstractHtml,
    bodyHtml,
    referencesHtml,
    labels: Array.from(labelMap.keys()),
    citedKeys: Array.from(citedOrder.keys()),
    warnings,
  };
}
