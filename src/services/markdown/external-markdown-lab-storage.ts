import { STORAGE_KEYS } from '@/constants/storage-keys';
import { readFromStorage, writeToStorage } from '@/services/storage-service';
import type { ExternalMarkdownLabSnapshot } from '@/types/markdown-lab';
import type { RefineMode } from '@/types/settings';

const REFINE_MODES: RefineMode[] = ['clean', 'summary', 'publish', 'faithful'];

// 外部工具区初始态保持为空白，模式默认跟当前设置页给的默认模式走。
export function createDefaultExternalMarkdownLabSnapshot(
  defaultMode: RefineMode,
): ExternalMarkdownLabSnapshot {
  return {
    sourceMarkdown: '',
    cleanedMarkdown: '',
    refinedMarkdown: '',
    refinedStale: false,
    hasCleaned: false,
    selectedMode: defaultMode,
    showDiff: false,
  };
}

// 历史快照只接受明确对象，避免把数组或脏值直接当成工具区状态。
function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

// 模式字段统一收口成共享枚举，避免旧快照把不存在的模式带回页面。
function normalizeRefineMode(value: unknown, fallback: RefineMode): RefineMode {
  return REFINE_MODES.includes(value as RefineMode) ? (value as RefineMode) : fallback;
}

// 工具区快照只保留当前页面真正会读的字段，缺失值直接回退默认。
export function normalizeExternalMarkdownLabSnapshot(
  value: unknown,
  defaultMode: RefineMode,
): ExternalMarkdownLabSnapshot {
  const defaults = createDefaultExternalMarkdownLabSnapshot(defaultMode);
  const raw = isRecord(value) ? value : {};

  return {
    sourceMarkdown:
      typeof raw.sourceMarkdown === 'string' ? raw.sourceMarkdown : defaults.sourceMarkdown,
    cleanedMarkdown:
      typeof raw.cleanedMarkdown === 'string' ? raw.cleanedMarkdown : defaults.cleanedMarkdown,
    refinedMarkdown:
      typeof raw.refinedMarkdown === 'string' ? raw.refinedMarkdown : defaults.refinedMarkdown,
    refinedStale: typeof raw.refinedStale === 'boolean' ? raw.refinedStale : defaults.refinedStale,
    hasCleaned: typeof raw.hasCleaned === 'boolean' ? raw.hasCleaned : defaults.hasCleaned,
    selectedMode: normalizeRefineMode(raw.selectedMode, defaults.selectedMode),
    showDiff: typeof raw.showDiff === 'boolean' ? raw.showDiff : defaults.showDiff,
  };
}

// 设置页刷新后优先恢复上一次工具区状态，不额外依赖 popup 的 lastResult。
export async function loadExternalMarkdownLabSnapshot(
  defaultMode: RefineMode,
): Promise<ExternalMarkdownLabSnapshot> {
  const stored = await readFromStorage<unknown>(
    STORAGE_KEYS.externalMarkdownLab,
    createDefaultExternalMarkdownLabSnapshot(defaultMode),
  );

  return normalizeExternalMarkdownLabSnapshot(stored, defaultMode);
}

// 工具区快照统一走单独的 storage key，避免大段 Markdown 混进 settings 主对象。
export async function saveExternalMarkdownLabSnapshot(
  snapshot: ExternalMarkdownLabSnapshot,
): Promise<boolean> {
  return writeToStorage(STORAGE_KEYS.externalMarkdownLab, snapshot);
}
