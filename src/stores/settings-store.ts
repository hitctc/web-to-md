import { defineStore } from 'pinia';
import { ref } from 'vue';

import { STORAGE_KEYS } from '@/constants/storage-keys';
import { readFromStorage, writeToStorage } from '@/services/storage-service';
import type {
  BulletListMarker,
  MarkdownSettings,
  OrderedListMarker,
  ProviderId,
  ProviderSettings,
  ProviderSettingsPatch,
  RefineMode,
  ThemeMode,
  UserSettings,
  UserSettingsPatch,
} from '@/types/settings';

const DEFAULT_PROVIDER_SETTINGS: ProviderSettings = {
  enabled: false,
  apiKey: '',
  model: '',
  timeoutMs: 60000,
};

const DEFAULT_SETTINGS: UserSettings = {
  schemaVersion: 1,
  defaultProvider: 'deepseek',
  defaultRefineMode: 'clean',
  themeMode: 'system',
  providers: {
    kimi: { ...DEFAULT_PROVIDER_SETTINGS },
    minimax: { ...DEFAULT_PROVIDER_SETTINGS },
    deepseek: { ...DEFAULT_PROVIDER_SETTINGS },
  },
  markdown: {
    orderedListMarker: 'dot',
    bulletListMarker: '-',
    headingStyle: 'atx',
    includeCodeFenceLanguage: true,
    fileNameTemplate: 'date-title',
  },
};

const PROVIDER_IDS: ProviderId[] = ['kimi', 'minimax', 'deepseek'];
const REFINE_MODES: RefineMode[] = ['clean', 'summary', 'publish', 'faithful'];
const THEME_MODES: ThemeMode[] = ['system', 'light', 'dark'];
const ORDERED_LIST_MARKERS: OrderedListMarker[] = ['dot', 'paren'];
const BULLET_LIST_MARKERS: BulletListMarker[] = ['-', '*', '+'];

// 共享层的存储读取都先过一层 record 判断，避免直接信任历史数据形状。
function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

// 每次都返回全新默认对象，避免 provider/markdown 嵌套引用被意外共享。
export function createDefaultSettings(): UserSettings {
  return {
    schemaVersion: DEFAULT_SETTINGS.schemaVersion,
    defaultProvider: DEFAULT_SETTINGS.defaultProvider,
    defaultRefineMode: DEFAULT_SETTINGS.defaultRefineMode,
    themeMode: DEFAULT_SETTINGS.themeMode,
    providers: {
      kimi: { ...DEFAULT_SETTINGS.providers.kimi },
      minimax: { ...DEFAULT_SETTINGS.providers.minimax },
      deepseek: { ...DEFAULT_SETTINGS.providers.deepseek },
    },
    markdown: { ...DEFAULT_SETTINGS.markdown },
  };
}

// 超时配置统一做最小值保护，避免后续请求链路拿到 0 或负数。
function normalizeTimeoutMs(value: unknown, fallback: number): number {
  const next = Number(value);
  if (!Number.isFinite(next)) return fallback;
  return Math.max(1000, Math.floor(next));
}

// 单个 provider 的设置在这里做最小清洗，避免 UI 把旧结构直接透传到底层。
function normalizeProviderSettings(value: unknown, fallback: ProviderSettings): ProviderSettings {
  const raw = isRecord(value) ? value : {};

  return {
    enabled: typeof raw.enabled === 'boolean' ? raw.enabled : fallback.enabled,
    apiKey: typeof raw.apiKey === 'string' ? raw.apiKey : fallback.apiKey,
    model: typeof raw.model === 'string' ? raw.model : fallback.model,
    timeoutMs: normalizeTimeoutMs(raw.timeoutMs, fallback.timeoutMs),
  };
}

// 默认 provider 只接受已声明的厂商枚举。
function normalizeProviderId(value: unknown, fallback: ProviderId): ProviderId {
  return PROVIDER_IDS.includes(value as ProviderId) ? (value as ProviderId) : fallback;
}

// 默认润色模式只接受已声明的模式枚举。
function normalizeRefineMode(value: unknown, fallback: RefineMode): RefineMode {
  return REFINE_MODES.includes(value as RefineMode) ? (value as RefineMode) : fallback;
}

// 主题模式只接受有限枚举，避免脏值把运行时主题切换搞乱。
function normalizeThemeMode(value: unknown, fallback: ThemeMode): ThemeMode {
  return THEME_MODES.includes(value as ThemeMode) ? (value as ThemeMode) : fallback;
}

// 有序列表标记只接受共享契约里允许的输出格式。
function normalizeOrderedListMarker(value: unknown, fallback: OrderedListMarker): OrderedListMarker {
  return ORDERED_LIST_MARKERS.includes(value as OrderedListMarker)
    ? (value as OrderedListMarker)
    : fallback;
}

// 无序列表标记只接受共享契约里允许的输出格式。
function normalizeBulletListMarker(value: unknown, fallback: BulletListMarker): BulletListMarker {
  return BULLET_LIST_MARKERS.includes(value as BulletListMarker)
    ? (value as BulletListMarker)
    : fallback;
}

// 所有持久化快照最终都在这里归一化，确保 store 对外暴露的始终是完整结构。
export function normalizeUserSettings(value: unknown): UserSettings {
  const defaults = createDefaultSettings();
  const raw = isRecord(value) ? value : {};
  const rawProviders = isRecord(raw.providers) ? raw.providers : {};
  const rawMarkdown = isRecord(raw.markdown) ? raw.markdown : {};

  return {
    schemaVersion: 1,
    defaultProvider: normalizeProviderId(raw.defaultProvider, defaults.defaultProvider),
    defaultRefineMode: normalizeRefineMode(raw.defaultRefineMode, defaults.defaultRefineMode),
    themeMode: normalizeThemeMode(raw.themeMode, defaults.themeMode),
    providers: {
      kimi: normalizeProviderSettings(rawProviders.kimi, defaults.providers.kimi),
      minimax: normalizeProviderSettings(rawProviders.minimax, defaults.providers.minimax),
      deepseek: normalizeProviderSettings(rawProviders.deepseek, defaults.providers.deepseek),
    },
    markdown: {
      orderedListMarker: normalizeOrderedListMarker(
        rawMarkdown.orderedListMarker,
        defaults.markdown.orderedListMarker
      ),
      bulletListMarker: normalizeBulletListMarker(
        rawMarkdown.bulletListMarker,
        defaults.markdown.bulletListMarker
      ),
      headingStyle: 'atx',
      includeCodeFenceLanguage:
        typeof rawMarkdown.includeCodeFenceLanguage === 'boolean'
          ? rawMarkdown.includeCodeFenceLanguage
          : defaults.markdown.includeCodeFenceLanguage,
      fileNameTemplate:
        rawMarkdown.fileNameTemplate === 'title' || rawMarkdown.fileNameTemplate === 'date-title'
          ? rawMarkdown.fileNameTemplate
          : defaults.markdown.fileNameTemplate,
    },
  };
}

// background/options/popup 都可以复用这层读取，避免各自重复实现 settings 归一化。
export async function loadUserSettings(): Promise<UserSettings> {
  const stored = await readFromStorage<unknown>(STORAGE_KEYS.settings, createDefaultSettings());
  return normalizeUserSettings(stored);
}

// Markdown patch 只覆盖显式提供的字段，未指定 sibling 保持当前状态。
function mergeMarkdownPatch(
  current: MarkdownSettings,
  patch: UserSettingsPatch['markdown']
): MarkdownSettings {
  return {
    ...current,
    ...(isRecord(patch) ? patch : {}),
  };
}

// Provider patch 按厂商逐个合并，确保像 apiKey 这样的单字段更新不会抹掉 model/timeout。
function mergeProvidersPatch(
  current: UserSettings['providers'],
  patch: UserSettingsPatch['providers']
): UserSettings['providers'] {
  const nextProviders = {
    kimi: { ...current.kimi },
    minimax: { ...current.minimax },
    deepseek: { ...current.deepseek },
  };

  if (!isRecord(patch)) return nextProviders;

  for (const providerId of PROVIDER_IDS) {
    const providerPatch = patch[providerId];
    if (!isRecord(providerPatch)) continue;

    nextProviders[providerId] = {
      ...nextProviders[providerId],
      ...(providerPatch as ProviderSettingsPatch),
    };
  }

  return nextProviders;
}

// settings patch 的职责是稳定地做浅层 + 已知嵌套层合并，不把调用方变成整对象构造器。
function mergeSettingsPatch(current: UserSettings, patch: UserSettingsPatch): UserSettings {
  return {
    ...current,
    ...patch,
    providers: mergeProvidersPatch(current.providers, patch.providers),
    markdown: mergeMarkdownPatch(current.markdown, patch.markdown),
  };
}

export const useSettingsStore = defineStore('settings', () => {
  const isReady = ref(false);
  const isSaving = ref(false);
  const hasError = ref(false);
  const errorMessage = ref<string | null>(null);
  const settings = ref<UserSettings>(createDefaultSettings());
  let queuedPersistCount = 0;
  let latestQueuedPersistId = 0;
  let persistQueue: Promise<void> = Promise.resolve();

  // 统一在这里读取设置，保证 popup/options 用到的都是已校验结构。
  async function initSettings(): Promise<void> {
    try {
      hasError.value = false;
      errorMessage.value = null;
      settings.value = await loadUserSettings();
    } catch (error) {
      hasError.value = true;
      errorMessage.value = '设置加载失败';
      settings.value = createDefaultSettings();
      console.error('[web-to-md] settings init failed', error);
    } finally {
      isReady.value = true;
    }
  }

  // 写队列统一串行落盘，避免重叠更新把较新的 sibling 字段覆盖回旧值。
  async function enqueuePersist(snapshot: UserSettings): Promise<boolean> {
    const persistId = ++latestQueuedPersistId;
    queuedPersistCount += 1;
    isSaving.value = true;

    const task = persistQueue.then(async () => {
      const ok = await writeToStorage(STORAGE_KEYS.settings, snapshot);
      if (!ok && persistId === latestQueuedPersistId) {
        hasError.value = true;
        errorMessage.value = '设置保存失败';
      }

      if (ok && persistId === latestQueuedPersistId) {
        hasError.value = false;
        errorMessage.value = null;
      }

      return ok;
    });

    persistQueue = task
      .then(() => undefined)
      .catch(() => undefined);

    try {
      return await task;
    } catch (error) {
      if (persistId === latestQueuedPersistId) {
        hasError.value = true;
        errorMessage.value = '设置保存失败';
      }
      console.error('[web-to-md] settings save failed', error);
      return false;
    } finally {
      queuedPersistCount = Math.max(0, queuedPersistCount - 1);
      isSaving.value = queuedPersistCount > 0;
    }
  }

  // 公共更新入口先更新内存态，再把对应快照排进持久化队列，避免并发 patch 丢字段。
  async function updateSettings(patch: UserSettingsPatch): Promise<boolean> {
    hasError.value = false;
    errorMessage.value = null;

    const merged = mergeSettingsPatch(settings.value, patch);
    const snapshot = normalizeUserSettings(merged);
    settings.value = snapshot;

    return enqueuePersist(snapshot);
  }

  return {
    isReady,
    isSaving,
    hasError,
    errorMessage,
    settings,
    initSettings,
    updateSettings,
  };
});
