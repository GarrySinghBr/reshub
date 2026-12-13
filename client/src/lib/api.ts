import type {
  Project,
  DocumentRecord,
  Reference,
  Asset,
  ResearchNote,
  DocumentSnapshot,
  DiscoveredPaper,
  WorkspaceStatus,
} from '@shared/types';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers ?? {}),
    },
    ...options,
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error || `Request failed (${res.status})`);
  }

  if (res.status === 204) {
    return undefined as T;
  }
  return res.json() as Promise<T>;
}

export const api = {
  health: () => request<{ status: string }>('/api/health'),

  workspace: {
    status: () => request<WorkspaceStatus>('/api/workspace/status'),
    connect: (folderPath: string, includeStarter = true) =>
      request<WorkspaceStatus>('/api/workspace/connect', {
        method: 'POST',
        body: JSON.stringify({ folderPath, includeStarter }),
      }),
    disconnect: () => request<WorkspaceStatus>('/api/workspace/disconnect', { method: 'POST' }),
  },

  projects: {
    list: () => request<Project[]>('/api/projects'),
    create: (data: { name: string; description?: string; color?: string; template?: string }) =>
      request<Project>('/api/projects', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: string, data: Partial<Pick<Project, 'name' | 'description' | 'color'>>) =>
      request<Project>(`/api/projects/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
    delete: (id: string) => request<void>(`/api/projects/${id}`, { method: 'DELETE' }),
  },

  documents: {
    list: (projectId?: string) =>
      request<DocumentRecord[]>(projectId ? `/api/documents?projectId=${encodeURIComponent(projectId)}` : '/api/documents'),
    get: (id: string) => request<DocumentRecord>(`/api/documents/${id}`),
    create: (data: Partial<DocumentRecord> & { projectId: string }) =>
      request<DocumentRecord>('/api/documents', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: string, data: Partial<DocumentRecord>) =>
      request<DocumentRecord>(`/api/documents/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
    delete: (id: string) => request<void>(`/api/documents/${id}`, { method: 'DELETE' }),
  },

  references: {
    list: (projectId: string) =>
      request<Reference[]>(`/api/references?projectId=${encodeURIComponent(projectId)}`),
    create: (data: Partial<Reference> & { projectId: string; title: string }) =>
      request<Reference>('/api/references', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: string, data: Partial<Reference>) =>
      request<Reference>(`/api/references/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
    delete: (id: string) => request<void>(`/api/references/${id}`, { method: 'DELETE' }),
    importBibtex: (projectId: string, bibtex: string) =>
      request<Reference[]>('/api/references/import-bibtex', {
        method: 'POST',
        body: JSON.stringify({ projectId, bibtex }),
      }),
    lookupIdentifier: (identifier: string) =>
      request<Partial<Reference>>(`/api/references/lookup?q=${encodeURIComponent(identifier)}`),
  },

  discover: {
    search: (params: {
      q: string;
      source?: 'all' | 'openalex' | 'arxiv';
      yearFrom?: string;
      yearTo?: string;
      openAccessOnly?: boolean;
      sort?: 'relevance' | 'citations' | 'recent';
    }) => {
      const qs = new URLSearchParams();
      qs.set('q', params.q);
      if (params.source) qs.set('source', params.source);
      if (params.yearFrom) qs.set('yearFrom', params.yearFrom);
      if (params.yearTo) qs.set('yearTo', params.yearTo);
      if (params.openAccessOnly) qs.set('openAccessOnly', 'true');
      if (params.sort) qs.set('sort', params.sort);
      return request<{ papers: DiscoveredPaper[]; extractedTerms?: string[] }>(`/api/discover/search?${qs.toString()}`);
    },
    related: (params: {
      openAlexId?: string;
      doi?: string;
      title?: string;
      mode: 'related' | 'cited-by' | 'references';
    }) => {
      const qs = new URLSearchParams();
      qs.set('mode', params.mode);
      if (params.openAlexId) qs.set('openAlexId', params.openAlexId);
      if (params.doi) qs.set('doi', params.doi);
      if (params.title) qs.set('title', params.title);
      return request<{ papers: DiscoveredPaper[]; resolvedOpenAlexId?: string }>(`/api/discover/related?${qs.toString()}`);
    },
    fromText: (text: string) =>
      request<{ papers: DiscoveredPaper[]; extractedTerms: string[]; query: string }>('/api/discover/from-text', {
        method: 'POST',
        body: JSON.stringify({ text }),
      }),
  },

  assets: {
    list: (projectId: string) =>
      request<Asset[]>(`/api/assets?projectId=${encodeURIComponent(projectId)}`),
    upload: async (
      projectId: string,
      file: File,
      tags: string[] = [],
      documentId?: string | null
    ): Promise<Asset> => {
      const form = new FormData();
      form.append('projectId', projectId);
      form.append('tags', JSON.stringify(tags));
      if (documentId) form.append('documentId', documentId);
      form.append('file', file);
      const res = await fetch('/api/assets/upload', { method: 'POST', body: form });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: res.statusText }));
        throw new Error(err.error || 'Upload failed');
      }
      return res.json() as Promise<Asset>;
    },
    importFromUrl: (
      projectId: string,
      pdfUrl: string,
      name: string,
      tags: string[] = [],
      documentId?: string | null
    ) =>
      request<Asset>('/api/assets/import-url', {
        method: 'POST',
        body: JSON.stringify({ projectId, documentId: documentId ?? null, pdfUrl, name, tags }),
      }),
    update: (id: string, data: Partial<Pick<Asset, 'name' | 'tags' | 'documentId'>>) =>
      request<Asset>(`/api/assets/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
    delete: (id: string) => request<void>(`/api/assets/${id}`, { method: 'DELETE' }),
  },

  notes: {
    list: (projectId: string) =>
      request<ResearchNote[]>(`/api/notes?projectId=${encodeURIComponent(projectId)}`),
    create: (data: { projectId: string; referenceId?: string | null; title: string; content?: string }) =>
      request<ResearchNote>('/api/notes', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: string, data: Partial<Pick<ResearchNote, 'title' | 'content' | 'pinned' | 'referenceId'>>) =>
      request<ResearchNote>(`/api/notes/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
    delete: (id: string) => request<void>(`/api/notes/${id}`, { method: 'DELETE' }),
  },

  snapshots: {
    list: (documentId: string) =>
      request<DocumentSnapshot[]>(`/api/snapshots?documentId=${encodeURIComponent(documentId)}`),
    create: (documentId: string, label: string) =>
      request<DocumentSnapshot>('/api/snapshots', {
        method: 'POST',
        body: JSON.stringify({ documentId, label }),
      }),
    restore: (snapshotId: string) =>
      request<DocumentRecord>(`/api/snapshots/${snapshotId}/restore`, { method: 'POST' }),
    delete: (snapshotId: string) => request<void>(`/api/snapshots/${snapshotId}`, { method: 'DELETE' }),
  },
};
