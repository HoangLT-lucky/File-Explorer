import {
  validateShell,
  validateStatus,
  validateError,
  validateTaskManager,
} from './generated/validators.js';
import type { FoundationStatus } from './generated/FoundationStatus';
import type { ApiError } from './generated/ApiError';
export type { FoundationStatus, ApiError };
export type { FoundationRequest } from './generated/FoundationRequest';
export function parseStatus(value: unknown): FoundationStatus {
  if (!validateStatus(value)) throw new Error('The desktop returned an invalid response.');
  return value as FoundationStatus;
}
export function errorMessage(error: unknown): string {
  return validateError(error)
    ? (error as ApiError).message
    : 'The desktop connection is unavailable. Please try again.';
}

export type { TaskManagerRequest } from './generated/TaskManagerRequest';
export type { TaskControlRequest } from './generated/TaskControlRequest';
import type { TaskManagerStatus } from './generated/TaskManagerStatus';
export type { TaskManagerStatus };
export function parseTaskManager(value: unknown): TaskManagerStatus {
  if (!validateTaskManager(value)) throw new Error('Invalid task manager response.');
  return value as TaskManagerStatus;
}

import type { ShellState } from './generated/ShellState';
export type { ShellState };
export type { SaveShellRequest } from './generated/SaveShellRequest';
export function parseShell(value: unknown): ShellState {
  if (!validateShell(value)) throw new Error('Invalid workspace response.');
  return value as ShellState;
}

export type { ShellProbeRequest } from './generated/ShellProbeRequest';

import type { ShellVolumes } from './generated/ShellVolumes';
import { validateVolumes } from './generated/validators.js';
export type { ShellVolumes };
export function parseVolumes(value: unknown): ShellVolumes {
  if (!validateVolumes(value)) throw new Error('Invalid volumes response.');
  return value as ShellVolumes;
}

import type { BrowsePage } from './generated/BrowsePage';
import { validateBrowse } from './generated/validators.js';
export type { BrowsePage };
export type { DownloadRequest } from './generated/DownloadRequest';
export type { BrowseRequest } from './generated/BrowseRequest';
export function parseBrowse(value: unknown): BrowsePage {
  if (!validateBrowse(value)) throw new Error('Invalid directory response.');
  return value as BrowsePage;
}

import type { UsageView } from './generated/UsageView';
import { validateUsage } from './generated/validators.js';
export type { UsageView };
export function parseUsage(value: unknown): UsageView {
  if (!validateUsage(value)) throw new Error('Invalid storage response.');
  return value as UsageView;
}

import type { UsageFilesPage } from './generated/UsageFilesPage';
import type { UsageHistory } from './generated/UsageHistory';
import { validateUsageFiles, validateUsageHistory } from './generated/validators.js';
export type { UsageFilesPage, UsageHistory };
export function parseUsageFiles(value: unknown): UsageFilesPage {
  if (!validateUsageFiles(value)) throw new Error('Invalid storage file page.');
  return value as UsageFilesPage;
}
export function parseUsageHistory(value: unknown): UsageHistory {
  if (!validateUsageHistory(value)) throw new Error('Invalid storage history.');
  return value as UsageHistory;
}

import type { PreviewView } from './generated/PreviewView';
import { validatePreview } from './generated/validators.js';
export type { PreviewView };
export type { PreviewRequest } from './generated/PreviewRequest';
export function parsePreview(value: unknown): PreviewView {
  if (!validatePreview(value)) throw new Error('Invalid preview response.');
  return value as PreviewView;
}

export type { UsageRequest } from './generated/UsageRequest';
export type { UsageRevealRequest } from './generated/UsageRevealRequest';
import type { SearchPage } from './generated/SearchPage';
import { validateSearch } from './generated/validators.js';
export type { SearchPage };
export type { SearchRequest } from './generated/SearchRequest';
export function parseSearch(value: unknown): SearchPage {
  if (!validateSearch(value)) throw new Error('Invalid search response.');
  return value as SearchPage;
}

import type { DuplicatePage } from './generated/DuplicatePage';
import { validateDuplicates } from './generated/validators.js';
export type { DuplicatePage };
export type { DuplicateRequest } from './generated/DuplicateRequest';
export function parseDuplicates(value: unknown): DuplicatePage {
  if (!validateDuplicates(value)) throw new Error('Invalid duplicate scan response.');
  return value as DuplicatePage;
}

import type { CleanupPage } from './generated/CleanupPage';
import { validateCleanup } from './generated/validators.js';
export type { CleanupPage };
export type { CleanupRequest } from './generated/CleanupRequest';
export function parseCleanup(value: unknown): CleanupPage {
  if (!validateCleanup(value)) throw new Error('Invalid cleanup response.');
  return value as CleanupPage;
}

import type { ArchivePage } from './generated/ArchivePage';
import { validateArchive } from './generated/validators.js';
export type { ArchivePage };
export type { ArchiveRequest, ArchiveLimits, ArchiveFormat } from './generated/ArchiveRequest';
export function parseArchive(value: unknown): ArchivePage {
  if (!validateArchive(value)) throw new Error('Invalid archive response.');
  return value as ArchivePage;
}

import type { SystemInventoryView } from './generated/SystemInventoryView';
import { validateSystemInventory } from './generated/validators.js';
export type { SystemInventoryView };
export type { SystemInventoryRequest } from './generated/SystemInventoryRequest';
export function parseSystemInventory(value: unknown): SystemInventoryView {
  if (!validateSystemInventory(value)) throw new Error('Invalid system inventory response.');
  return value as SystemInventoryView;
}
