import { Router } from 'express';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  disconnectWorkspaceFolder,
  getWorkspaceConfig,
  openWorkspaceFolder,
} from '../db.js';
import { seedWorkspaceFolder } from '../seed.js';

export const workspaceRouter = Router();

function suggestedDefaultPath(): string {
  return path.join(os.homedir(), 'Documents', 'ResHub');
}

workspaceRouter.get('/status', (_req, res) => {
  res.json({
    ...getWorkspaceConfig(),
    suggestedPath: suggestedDefaultPath(),
  });
});

workspaceRouter.post('/connect', (req, res) => {
  const { folderPath, includeStarter = true } = req.body ?? {};
  if (!folderPath || typeof folderPath !== 'string' || !folderPath.trim()) {
    res.status(400).json({ error: 'folderPath is required' });
    return;
  }

  try {
    const expanded = folderPath.trim().startsWith('~/')
      ? path.join(os.homedir(), folderPath.trim().slice(2))
      : folderPath.trim();
    const resolved = path.resolve(expanded);
    fs.mkdirSync(resolved, { recursive: true });
    openWorkspaceFolder(resolved);
    seedWorkspaceFolder(resolved, Boolean(includeStarter));
    res.json({
      ...getWorkspaceConfig(),
      suggestedPath: suggestedDefaultPath(),
    });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to connect folder' });
  }
});

workspaceRouter.post('/disconnect', (_req, res) => {
  disconnectWorkspaceFolder();
  res.json({
    ...getWorkspaceConfig(),
    suggestedPath: suggestedDefaultPath(),
  });
});
