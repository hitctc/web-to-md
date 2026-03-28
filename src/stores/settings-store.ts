import { defineStore } from 'pinia';
import { ref } from 'vue';

import { STORAGE_KEYS } from '@/constants/storage-keys';
import { readFromStorage, writeToStorage } from '@/services/storage-service';
import type {
  BulletListMarker,
  OrderedListMarker,
  ProviderId,
  ProviderSettings,
  RefineMode,
  UserSettings,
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
const ORDERED_LIST_MARKERS: OrderedListMarker[] = ['dot', 'paren'];
const BULLET_LIST_MARKERS: BulletListMarker[] = ['-', '*', '+'];

// 共享层的存储读取都先过一层 record 判断，避免直接信任历史数据形状。
function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

// 每次都返回全新默认对象，避免 provider/markdown 嵌套引用被意外共享。
function cloneDefaultSettings(): UserSettings {
  return {
    schemaVersion: DEFAULT_SETTINGS.schemaVersion,
    defaultProvider: DEFAULT_SETTINGS.defaultProvider,
    defaultRefineMode: DEFAULT_SETTINGS.defaultRefineMode,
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
function normalizeSettings(value: unknown): UserSettings {
  const defaults = cloneDefaultSettings();
  const raw = isRecord(value) ? value : {};
  const rawProviders = isRecord(raw.providers) ? raw.providers : {};
  const rawMarkdown = isRecord(raw.markdown) ? raw.markdown : {};

  return {
    schemaVersion: 1,
    defaultProvider: normalizeProviderId(raw.defaultProvider, defaults.defaultProvider),
    defaultRefineMode: normalizeRefineMode(raw.defaultRefineMode, defaults.defaultRefineMode),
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

export const useSettingsStore = defineStore('settings', () => {
  const isReady = ref(false);
  const isSaving = ref(false);
  const hasError = ref(false);
  const errorMessage = ref<string | null>(null);
  const settings = ref<UserSettings>(cloneDefaultSettings());

  // 统一在这里读取设置，保证 popup/options 用到的都是已校验结构。
  async function initSettings(): Promise<void> {
    try {
      hasError.value = false;
      errorMessage.value = null;
      const stored = await readFromStorage<unknown>(STORAGE_KEYS.settings, cloneDefaultSettings());
      settings.value = normalizeSettings(stored);
    } catch (error) {
      hasError.value = true;
      errorMessage.value = '设置加载失败';
      settings.value = cloneDefaultSettings();
      console.error('[web-to-md] settings init failed', error);
    } finally {
      isReady.value = true;
    }
  }

  // 只接受完整 settings 快照，避免在共享层继续扩散旧域的局部 patch 语义。
  async function replaceSettings(nextSettings: UserSettings): Promise<boolean> {
    isSaving.value = true;

    try {
      hasError.value = false;
      errorMessage.value = null;

      const normalized = normalizeSettings(nextSettings);
      const ok = await writeToStorage(STORAGE_KEYS.settings, normalized);
      if (!ok) {
        hasError.value = true;
        errorMessage.value = '设置保存失败';
        return false;
      }

      settings.value = normalized;
      return true;
    } catch (error) {
      hasError.value = true;
      errorMessage.value = '设置保存失败';
      console.error('[web-to-md] settings save failed', error);
      return false;
    } finally {
      isSaving.value = false;
    }
  }

  // 对 UI 保留一个 update 入口，但内部仍会回到完整快照校验。
  async function updateSettings(partial: Partial<UserSettings>): Promise<boolean> {
    const merged = normalizeSettings({
      ...settings.value,
      ...partial,
      providers: {
        ...settings.value.providers,
        ...(isRecord(partial.providers) ? partial.providers : {}),
      },
      markdown: {
        ...settings.value.markdown,
        ...(isRecord(partial.markdown) ? partial.markdown : {}),
      },
    });

    return replaceSettings(merged);
  }

  return {
    isReady,
    isSaving,
    hasError,
    errorMessage,
    settings,
    initSettings,
    replaceSettings,
    updateSettings,
  };
});
