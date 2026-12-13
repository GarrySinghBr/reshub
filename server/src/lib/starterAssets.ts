import fs from 'node:fs';
import path from 'node:path';
import { UPLOADS_DIR } from '../db.js';

export const SAMPLE_FIGURE_FILENAME = 'starter_sparse_routing_ablation.svg';
export const SAMPLE_PDF_FILENAME = 'starter_reshub_guide.pdf';

const SAMPLE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 680 340" width="680" height="340">
  <rect width="680" height="340" rx="10" fill="#ffffff"/>
  <rect x="0.5" y="0.5" width="679" height="339" rx="10" fill="none" stroke="#e3e6ec"/>
  <text x="340" y="34" text-anchor="middle" font-family="Inter, Helvetica, Arial, sans-serif" font-size="14" font-weight="600" fill="#111318">Long-Context Scientific QA: Accuracy vs. Peak Memory (32k Tokens)</text>

  <!-- Grid lines -->
  <g stroke="#eceff4" stroke-width="1">
    <line x1="80" y1="70" x2="620" y2="70"/>
    <line x1="80" y1="120" x2="620" y2="120"/>
    <line x1="80" y1="170" x2="620" y2="170"/>
    <line x1="80" y1="220" x2="620" y2="220"/>
    <line x1="80" y1="270" x2="620" y2="270"/>
  </g>

  <!-- Axes -->
  <line x1="80" y1="64" x2="80" y2="270" stroke="#98a0ae" stroke-width="1.2"/>
  <line x1="80" y1="270" x2="620" y2="270" stroke="#98a0ae" stroke-width="1.2"/>

  <!-- Y axis ticks -->
  <g font-family="Inter, Helvetica, Arial, sans-serif" font-size="11" fill="#585f6d" text-anchor="end">
    <text x="70" y="74">95%</text>
    <text x="70" y="124">90%</text>
    <text x="70" y="174">85%</text>
    <text x="70" y="224">80%</text>
    <text x="70" y="274">75%</text>
  </g>
  <text x="24" y="170" text-anchor="middle" font-family="Inter, Helvetica, Arial, sans-serif" font-size="11" font-weight="500" fill="#585f6d" transform="rotate(-90 24 170)">Exact Match (%)</text>

  <!-- Bars: Dense, FlashAttention-2, Ring, Sparse Routing (Ours) -->
  <g font-family="Inter, Helvetica, Arial, sans-serif">
    <rect x="125" y="178" width="76" height="92" rx="4" fill="#cbd2df"/>
    <text x="163" y="170" text-anchor="middle" font-size="11" font-weight="600" fill="#3b4252">84.2%</text>
    <text x="163" y="290" text-anchor="middle" font-size="11" fill="#111318">Dense Attn</text>
    <text x="163" y="305" text-anchor="middle" font-size="10" fill="#8890a0">16.4 GB</text>

    <rect x="255" y="177" width="76" height="93" rx="4" fill="#9aa5b8"/>
    <text x="293" y="169" text-anchor="middle" font-size="11" font-weight="600" fill="#3b4252">84.3%</text>
    <text x="293" y="290" text-anchor="middle" font-size="11" fill="#111318">FlashAttn-2</text>
    <text x="293" y="305" text-anchor="middle" font-size="10" fill="#8890a0">9.2 GB</text>

    <rect x="385" y="144" width="76" height="126" rx="4" fill="#64748b"/>
    <text x="423" y="136" text-anchor="middle" font-size="11" font-weight="600" fill="#3b4252">87.6%</text>
    <text x="423" y="290" text-anchor="middle" font-size="11" fill="#111318">Block-Local</text>
    <text x="423" y="305" text-anchor="middle" font-size="10" fill="#8890a0">7.4 GB</text>

    <rect x="515" y="104" width="76" height="166" rx="4" fill="#3b5bdb"/>
    <text x="553" y="96" text-anchor="middle" font-size="11" font-weight="700" fill="#3b5bdb">91.6%</text>
    <text x="553" y="290" text-anchor="middle" font-size="11" font-weight="600" fill="#111318">Sparse Routing</text>
    <text x="553" y="305" text-anchor="middle" font-size="10" fill="#3b5bdb">6.1 GB (Ours)</text>
  </g>
</svg>
`;

/**
 * Generates a compact, standards-compliant PDF 1.4 document with no external dependencies
 * so users can immediately try the side-by-side PDF Split Reader on first launch.
 */
function buildMinimalPdf(lines: { text: string; size: number; y: number; bold?: boolean }[]): Buffer {
  const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
  const streamLines = ['BT'];
  for (const l of lines) {
    streamLines.push(`${l.bold ? '/F2' : '/F1'} ${l.size} Tf`);
    streamLines.push(`1 0 0 1 60 ${l.y} Tm`);
    streamLines.push(`(${esc(l.text)}) Tj`);
  }
  streamLines.push('ET');
  const streamContent = streamLines.join('\n');

  const objects: string[] = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>\nendobj',
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj',
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj',
    `6 0 obj\n<< /Length ${Buffer.byteLength(streamContent, 'utf8')} >>\nstream\n${streamContent}\nendstream\nendobj`,
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += obj + '\n';
  }
  const xrefOffset = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i < offsets.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return Buffer.from(pdf, 'utf8');
}

export function ensureStarterVaultFiles(): {
  figurePath: string;
  figureSize: number;
  pdfPath: string;
  pdfSize: number;
} {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });

  const figurePath = path.join(UPLOADS_DIR, SAMPLE_FIGURE_FILENAME);
  if (!fs.existsSync(figurePath)) {
    fs.writeFileSync(figurePath, SAMPLE_SVG, 'utf8');
  }

  const pdfPath = path.join(UPLOADS_DIR, SAMPLE_PDF_FILENAME);
  if (!fs.existsSync(pdfPath)) {
    const pdfBuf = buildMinimalPdf([
      { text: 'ResHub Research Workstation - Quick-Start Reference', size: 16, y: 720, bold: true },
      { text: 'Sample Companion PDF for Side-by-Side Split Reading', size: 11, y: 698 },
      { text: '1. Three Writing Modes', size: 13, y: 658, bold: true },
      { text: '- Prose Mode: Draft literature reviews, outlines, and checklists cleanly.', size: 10, y: 638 },
      { text: '- Visual LaTeX: Add sections, equations, tables, and figures with zero syntax memorization.', size: 10, y: 622 },
      { text: '- LaTeX Source: Full CodeMirror editor with \\cite{} and \\ref{} autocomplete + live KaTeX.', size: 10, y: 606 },
      { text: '2. Finding Related Papers (OpenAlex + arXiv)', size: 13, y: 568, bold: true },
      { text: '- Open Discover Papers in the left rail to search 250M+ scholarly works.', size: 10, y: 548 },
      { text: '- Click Match Active Draft to extract keywords directly from your manuscript.', size: 10, y: 532 },
      { text: '- Click Related on any paper to browse Related Works, Cited By, and References.', size: 10, y: 516 },
      { text: '3. Local Vault & Split PDF Reading', size: 13, y: 478, bold: true },
      { text: '- Upload PDFs, figures, and CSV/JSON datasets in Research Vault (stored in ./data/uploads/).', size: 10, y: 458 },
      { text: '- Click PDF Split in the top bar anytime to read papers next to your editor.', size: 10, y: 442 },
      { text: '- Save open-access PDFs straight from Discover Papers into your project Vault.', size: 10, y: 426 },
      { text: '4. Keyboard Shortcuts & Export', size: 13, y: 388, bold: true },
      { text: '- Cmd+K (Ctrl+K): Command Palette to jump to any doc, citation, PDF, or mode.', size: 10, y: 368 },
      { text: '- Cmd+\\ (Ctrl+\\): Toggle Zen Focus Mode for distraction-free writing.', size: 10, y: 352 },
      { text: '- Export: Download standalone .tex, references.bib, Markdown .md, or Print to PDF.', size: 10, y: 336 },
    ]);
    fs.writeFileSync(pdfPath, pdfBuf);
  }

  return {
    figurePath,
    figureSize: fs.statSync(figurePath).size,
    pdfPath,
    pdfSize: fs.statSync(pdfPath).size,
  };
}
