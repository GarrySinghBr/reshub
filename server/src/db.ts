import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';

export interface WorkspaceEntry {
  path: string;
  name: string;
  lastOpened: string;
}

interface GlobalConfig {
  activePath: string | null;
  recent: WorkspaceEntry[];
}

export const CONFIG_DIR = process.env.RESHUB_DATA_DIR
  ? path.resolve(process.env.RESHUB_DATA_DIR)
  : path.resolve(process.cwd(), 'data');

const CONFIG_PATH = path.join(CONFIG_DIR, 'workspace-config.json');

fs.mkdirSync(CONFIG_DIR, { recursive: true });

let currentDb: Database.Database | null = null;
let currentFolder: string | null = null;

function readConfig(): GlobalConfig {
  try {
    if (fs.existsSync(CONFIG_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8')) as Partial<GlobalConfig>;
      return {
        activePath: typeof parsed.activePath === 'string' ? parsed.activePath : null,
        recent: Array.isArray(parsed.recent) ? parsed.recent : [],
      };
    }
  } catch {
    // ignore malformed config
  }
  return { activePath: null, recent: [] };
}

function writeConfig(cfg: GlobalConfig): void {
  fs.mkdirSync(CONFIG_DIR, { recursive: true });
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(cfg, null, 2), 'utf8');
}

export function getWorkspaceConfig(): {
  connected: boolean;
  activePath: string | null;
  name: string | null;
  recent: WorkspaceEntry[];
} {
  const cfg = readConfig();
  const validRecent = cfg.recent.filter((r) => fs.existsSync(r.path));
  const connected = Boolean(currentFolder && fs.existsSync(currentFolder) && currentDb);
  return {
    connected,
    activePath: connected ? currentFolder : null,
    name: connected && currentFolder ? path.basename(currentFolder) : null,
    recent: validRecent,
  };
}

export function getActiveFolder(): string | null {
  return currentFolder;
}

export function getWorkspaceDirs(rootFolder: string): {
  root: string;
  papers: string;
  notes: string;
  figures: string;
  pdfs: string;
  meta: string;
  bibFile: string;
  dbPath: string;
} {
  return {
    root: rootFolder,
    papers: path.join(rootFolder, 'papers'),
    notes: path.join(rootFolder, 'notes'),
    figures: path.join(rootFolder, 'figures'),
    pdfs: path.join(rootFolder, 'pdfs'),
    meta: path.join(rootFolder, '.reshub'),
    bibFile: path.join(rootFolder, 'references.bib'),
    dbPath: path.join(rootFolder, '.reshub', 'reshub.db'),
  };
}

export function getUploadsRoot(): string {
  if (currentFolder) return currentFolder;
  return path.join(CONFIG_DIR, 'uploads');
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function initSchemaOn(database: Database.Database): void {
  database.pragma('journal_mode = WAL');
  database.pragma('foreign_keys = ON');
  database.exec(`
    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      color TEXT NOT NULL DEFAULT '#748FFC',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS documents (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      title TEXT NOT NULL,
      file_path TEXT NOT NULL DEFAULT '',
      mode TEXT NOT NULL DEFAULT 'prose',
      prose_content TEXT NOT NULL DEFAULT '',
      latex_content TEXT NOT NULL DEFAULT '',
      layout TEXT NOT NULL DEFAULT 'single',
      citation_style TEXT NOT NULL DEFAULT 'ieee',
      word_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS refs (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      cite_key TEXT NOT NULL,
      title TEXT NOT NULL,
      authors_json TEXT NOT NULL DEFAULT '[]',
      year TEXT NOT NULL DEFAULT '',
      venue TEXT NOT NULL DEFAULT '',
      doi TEXT NOT NULL DEFAULT '',
      arxiv_id TEXT NOT NULL DEFAULT '',
      url TEXT NOT NULL DEFAULT '',
      pdf_url TEXT NOT NULL DEFAULT '',
      abstract TEXT NOT NULL DEFAULT '',
      bibtex TEXT NOT NULL DEFAULT '',
      tags_json TEXT NOT NULL DEFAULT '[]',
      status TEXT NOT NULL DEFAULT 'to-read',
      openalex_id TEXT NOT NULL DEFAULT '',
      citation_count INTEGER,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS assets (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      document_id TEXT,
      name TEXT NOT NULL,
      original_name TEXT NOT NULL,
      filename TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      size INTEGER NOT NULL,
      kind TEXT NOT NULL DEFAULT 'other',
      tags_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL,
      FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS notes (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      reference_id TEXT,
      title TEXT NOT NULL,
      content TEXT NOT NULL DEFAULT '',
      pinned INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
      FOREIGN KEY (reference_id) REFERENCES refs(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS snapshots (
      id TEXT PRIMARY KEY,
      document_id TEXT NOT NULL,
      label TEXT NOT NULL,
      mode TEXT NOT NULL,
      prose_content TEXT NOT NULL DEFAULT '',
      latex_content TEXT NOT NULL DEFAULT '',
      word_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_documents_project ON documents(project_id);
    CREATE INDEX IF NOT EXISTS idx_refs_project ON refs(project_id);
    CREATE INDEX IF NOT EXISTS idx_assets_project ON assets(project_id);
    CREATE INDEX IF NOT EXISTS idx_notes_project ON notes(project_id);
    CREATE INDEX IF NOT EXISTS idx_snapshots_doc ON snapshots(document_id);
  `);

  // Safe migration if opening an older DB missing file_path or assets.document_id column
  const cols = database.prepare('PRAGMA table_info(documents)').all() as { name: string }[];
  if (!cols.some((c) => c.name === 'file_path')) {
    database.exec("ALTER TABLE documents ADD COLUMN file_path TEXT NOT NULL DEFAULT ''");
  }
  const assetCols = database.prepare('PRAGMA table_info(assets)').all() as { name: string }[];
  if (!assetCols.some((c) => c.name === 'document_id')) {
    database.exec('ALTER TABLE assets ADD COLUMN document_id TEXT');
  }
}

export function openWorkspaceFolder(folderPath: string): Database.Database {
  const resolved = path.resolve(folderPath);
  const dirs = getWorkspaceDirs(resolved);

  fs.mkdirSync(dirs.papers, { recursive: true });
  fs.mkdirSync(dirs.notes, { recursive: true });
  fs.mkdirSync(dirs.figures, { recursive: true });
  fs.mkdirSync(dirs.pdfs, { recursive: true });
  fs.mkdirSync(dirs.meta, { recursive: true });

  if (currentDb && currentFolder !== resolved) {
    try {
      currentDb.close();
    } catch {
      // ignore
    }
    currentDb = null;
  }

  if (!currentDb) {
    currentDb = new Database(dirs.dbPath);
    initSchemaOn(currentDb);
  }
  currentFolder = resolved;

  const cfg = readConfig();
  const name = path.basename(resolved) || 'Research';
  const nextRecent: WorkspaceEntry[] = [
    { path: resolved, name, lastOpened: nowIso() },
    ...cfg.recent.filter((r) => path.resolve(r.path) !== resolved),
  ].slice(0, 8);
  writeConfig({ activePath: resolved, recent: nextRecent });

  return currentDb;
}

export function disconnectWorkspaceFolder(): void {
  if (currentDb) {
    try {
      currentDb.close();
    } catch {
      // ignore
    }
    currentDb = null;
  }
  currentFolder = null;
  const cfg = readConfig();
  writeConfig({ activePath: null, recent: cfg.recent });
}

export function restoreSavedWorkspaceOnBoot(): boolean {
  const cfg = readConfig();
  if (cfg.activePath && fs.existsSync(cfg.activePath)) {
    openWorkspaceFolder(cfg.activePath);
    return true;
  }
  return false;
}

export function getDb(): Database.Database {
  if (!currentDb) {
    throw new Error('No research folder connected yet. Connect a folder first.');
  }
  return currentDb;
}

/**
 * Dynamic proxy over the currently connected folder's SQLite database so existing route modules
 * stay clean and automatically switch whenever the user switches research folders.
 */
export const db: Database.Database = new Proxy({} as Database.Database, {
  get(_target, prop) {
    const active = getDb();
    const value = Reflect.get(active, prop, active);
    return typeof value === 'function' ? value.bind(active) : value;
  },
});

// Keep references.bib synced cleanly on disk inside the connected folder
export function syncBibtexFileOnDisk(): void {
  if (!currentFolder || !currentDb) return;
  try {
    const dirs = getWorkspaceDirs(currentFolder);
    const rows = currentDb
      .prepare('SELECT bibtex FROM refs ORDER BY cite_key ASC')
      .all() as { bibtex: string }[];
    const content = rows
      .map((r) => r.bibtex.trim())
      .filter(Boolean)
      .join('\n\n');
    fs.writeFileSync(dirs.bibFile, content ? `${content}\n` : '', 'utf8');
  } catch {
    // non-fatal sync error
  }
}

export function slugifyFilename(title: string, fallback = 'untitled'): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return slug || fallback;
}

export function syncDocumentFileOnDisk(doc: {
  title: string;
  mode: string;
  proseContent: string;
  latexContent: string;
  filePath?: string;
}): string {
  if (!currentFolder) return doc.filePath || '';
  const dirs = getWorkspaceDirs(currentFolder);
  const isProse = doc.mode === 'prose';
  const relPath =
    doc.filePath && doc.filePath.trim()
      ? doc.filePath
      : isProse
        ? `notes/${slugifyFilename(doc.title)}.md`
        : `papers/${slugifyFilename(doc.title)}.tex`;

  const absPath = path.join(dirs.root, relPath);
  fs.mkdirSync(path.dirname(absPath), { recursive: true });

  if (relPath.endsWith('.tex')) {
    fs.writeFileSync(absPath, doc.latexContent || '', 'utf8');
  } else {
    // Convert simple HTML to readable Markdown for disk file
    const md = (doc.proseContent || '')
      .replace(/<h1[^>]*>(.*?)<\/h1>/gi, '# $1\n\n')
      .replace(/<h2[^>]*>(.*?)<\/h2>/gi, '## $1\n\n')
      .replace(/<h3[^>]*>(.*?)<\/h3>/gi, '### $1\n\n')
      .replace(/<blockquote[^>]*>(.*?)<\/blockquote>/gi, '> $1\n\n')
      .replace(/<li[^>]*>(.*?)<\/li>/gi, '- $1\n')
      .replace(/<p[^>]*>(.*?)<\/p>/gi, '$1\n\n')
      .replace(/<[^>]+>/g, '')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
    fs.writeFileSync(absPath, md ? `${md}\n` : '', 'utf8');
  }
  return relPath;
}
