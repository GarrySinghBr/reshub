export type EditorMode = 'prose' | 'visual-latex' | 'latex';
export type DocumentLayout = 'single' | 'two-column';
export type CitationStyle = 'ieee' | 'apa' | 'plain';
export type ReadingStatus = 'to-read' | 'reading' | 'annotated' | 'cited';
export type ThemeMode = 'light' | 'dark';

export interface WorkspaceEntry {
  path: string;
  name: string;
  lastOpened: string;
}

export interface WorkspaceStatus {
  connected: boolean;
  activePath: string | null;
  name: string | null;
  recent: WorkspaceEntry[];
  suggestedPath?: string;
}

export interface Project {
  id: string;
  name: string;
  description: string;
  color: string;
  createdAt: string;
  updatedAt: string;
}

export interface DocumentRecord {
  id: string;
  projectId: string;
  title: string;
  filePath?: string;
  mode: EditorMode;
  proseContent: string; // HTML / TipTap content
  latexContent: string; // Raw LaTeX source
  layout: DocumentLayout;
  citationStyle: CitationStyle;
  wordCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface Reference {
  id: string;
  projectId: string;
  citeKey: string;
  title: string;
  authors: string[];
  year: string;
  venue: string;
  doi: string;
  arxivId: string;
  url: string;
  pdfUrl: string;
  abstract: string;
  bibtex: string;
  tags: string[];
  status: ReadingStatus;
  openAlexId: string;
  citationCount: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface Asset {
  id: string;
  projectId: string;
  documentId?: string | null;
  name: string;
  originalName: string;
  filename: string;
  mimeType: string;
  size: number;
  kind: 'pdf' | 'image' | 'data' | 'other';
  tags: string[];
  url: string;
  createdAt: string;
}

export interface ResearchNote {
  id: string;
  projectId: string;
  referenceId: string | null;
  title: string;
  content: string;
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DocumentSnapshot {
  id: string;
  documentId: string;
  label: string;
  mode: EditorMode;
  proseContent: string;
  latexContent: string;
  wordCount: number;
  createdAt: string;
}

export interface DiscoveredPaper {
  id: string;
  source: 'openalex' | 'arxiv';
  openAlexId?: string;
  arxivId?: string;
  doi?: string;
  title: string;
  authors: string[];
  year: string;
  venue: string;
  abstract: string;
  citationCount: number | null;
  citationSource?: 'crossref' | 'openalex';
  openAlexCitationCount?: number | null;
  url: string;
  pdfUrl: string;
  isOpenAccess: boolean;
  topics: string[];
}
