<script setup lang="ts">
import { message } from 'ant-design-vue';
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';

import {
  clearAiWorkbenchBridgePayload,
  loadAiWorkbenchBridgePayload,
} from '@/services/markdown/ai-workbench-bridge';
import { buildLineDiff } from '@/services/markdown/build-line-diff';
import {
  loadExternalMarkdownLabSnapshot,
  saveExternalMarkdownLabSnapshot,
} from '@/services/markdown/external-markdown-lab-storage';
import { normalizeMarkdown } from '@/services/markdown/normalize-markdown';
import { useSettingsStore } from '@/stores/settings-store';
import type { RefineMarkdownMessage, RefineMarkdownResponse } from '@/types/ai';
import type {
  AiWorkbenchBridgePayload,
  ExternalMarkdownLabSnapshot,
} from '@/types/markdown-lab';
import type { ProviderId, RefineMode } from '@/types/settings';
import { STORAGE_KEYS } from '@/constants/storage-keys';

const settingsStore = useSettingsStore();

const refineModeOptions: Array<{ value: RefineMode; label: string }> = [
  { value: 'clean', label: '清洗整理' },
  { value: 'summary', label: '精简总结' },
  { value: 'publish', label: '发布友好' },
  { value: 'faithful', label: '忠实原文' },
];

const providerLabels: Record<ProviderId, string> = {
  kimi: 'Kimi',
  minimax: 'MiniMax',
  deepseek: 'DeepSeek',
};

const providerIds: ProviderId[] = ['kimi', 'minimax', 'deepseek'];

const labRootRef = ref<HTMLElement | null>(null);
const sourceMarkdown = ref('');
const cleanedMarkdown = ref('');
const refinedMarkdown = ref('');
const selectedMode = ref<RefineMode>('clean');
const refinedStale = ref(false);
const hasCleaned = ref(false);
const showDiff = ref(false);
const bridgeNotice = ref('');
const isHydrating = ref(true);
const isRefining = ref(false);
let persistTimerId: number | null = null;
let latestBridgeTimestamp = 0;
let sourceReadonlyHintAt = 0;

const activeProviderLabel = computed(
  () => providerLabels[settingsStore.settings.defaultProvider] ?? settingsStore.settings.defaultProvider,
);

// 厂商没配 API Key 时直接在下拉里呈现禁选态，但点击禁用项时仍给用户一个明确提醒。
const providerSelectOptions = computed(() =>
  providerIds.map((providerId) => {
    const hasApiKey = Boolean(settingsStore.settings.providers[providerId].apiKey.trim());

    return {
      value: providerId,
      label: providerLabels[providerId],
      disabled: !hasApiKey,
      title: hasApiKey ? undefined : '当前还没有配置 API Key',
      onClick: () => {
        if (!hasApiKey) {
          showMissingProviderApiKeyHint(providerId);
        }
      },
    };
  }),
);

const selectedModeLabel = computed(
  () => refineModeOptions.find((option) => option.value === selectedMode.value)?.label ?? '清洗整理',
);

const sourcePanelCopy = computed(() =>
  bridgeNotice.value
    ? '当前内容已从 popup 导入，可直接继续格式清理或 AI 润色。'
    : '可手动粘贴，也可由 popup 自动带入当前页面 Markdown，输入后会自动按当前设置清理。',
);

const canCopySource = computed(() => Boolean(sourceMarkdown.value));
const canCopyCleaned = computed(() => Boolean(cleanedMarkdown.value));
const canCopyRefined = computed(() => Boolean(refinedMarkdown.value));
const canRefine = computed(() => Boolean(cleanedMarkdown.value.trim()) && !isRefining.value);
const refineButtonLabel = computed(() => {
  if (isRefining.value) return 'AI 润色中';
  if (refinedStale.value) return '重新 AI 润色';
  if (refinedMarkdown.value) return '再次 AI 润色';
  return 'AI 润色';
});

const sourceToCleanedDiff = computed(() =>
  buildLineDiff(sourceMarkdown.value, cleanedMarkdown.value),
);
const cleanedToRefinedDiff = computed(() =>
  buildLineDiff(cleanedMarkdown.value, refinedMarkdown.value),
);

const cleanedDiffRows = computed(() => sourceToCleanedDiff.value.afterRows);
const refinedDiffRows = computed(() => cleanedToRefinedDiff.value.afterRows);

const canShowCleanedDiff = computed(
  () => showDiff.value && Boolean(sourceMarkdown.value) && Boolean(cleanedMarkdown.value),
);
const canShowRefinedDiff = computed(
  () => showDiff.value && Boolean(cleanedMarkdown.value) && Boolean(refinedMarkdown.value),
);

// 当前工具区只需要这一份快照，统一在这里收口，避免 watch 里散落对象拼装。
function buildSnapshot(): ExternalMarkdownLabSnapshot {
  return {
    sourceMarkdown: sourceMarkdown.value,
    cleanedMarkdown: cleanedMarkdown.value,
    refinedMarkdown: refinedMarkdown.value,
    refinedStale: refinedStale.value,
    hasCleaned: hasCleaned.value,
    selectedMode: selectedMode.value,
    showDiff: showDiff.value,
  };
}

// 恢复历史快照时一次性写回各个局部状态，避免模板层自己猜字段含义。
function applySnapshot(snapshot: ExternalMarkdownLabSnapshot): void {
  sourceMarkdown.value = snapshot.sourceMarkdown;
  cleanedMarkdown.value = snapshot.cleanedMarkdown;
  refinedMarkdown.value = snapshot.refinedMarkdown;
  refinedStale.value = snapshot.refinedStale;
  hasCleaned.value = snapshot.hasCleaned;
  selectedMode.value = snapshot.selectedMode;
  showDiff.value = snapshot.showDiff;
}

// 原始 Markdown 一变就同步生成清理结果，避免用户再手动触发一轮本地格式清理。
function syncSourceAndCleanedMarkdown(nextSourceMarkdown: string): void {
  sourceMarkdown.value = nextSourceMarkdown;

  if (!nextSourceMarkdown.trim()) {
    cleanedMarkdown.value = '';
    refinedMarkdown.value = '';
    refinedStale.value = false;
    hasCleaned.value = false;
    return;
  }

  cleanedMarkdown.value = normalizeMarkdown(nextSourceMarkdown, settingsStore.settings.markdown);
  refinedMarkdown.value = '';
  refinedStale.value = false;
  hasCleaned.value = true;
}

// popup 带来的 Markdown 会直接覆盖到工作台，并立刻跑一次格式清理，方便用户到页就继续操作。
async function applyAiWorkbenchBridgePayload(payload: AiWorkbenchBridgePayload): Promise<void> {
  if (!payload.markdown || payload.capturedAt === latestBridgeTimestamp) return;

  latestBridgeTimestamp = payload.capturedAt;
  syncSourceAndCleanedMarkdown(payload.markdown);
  selectedMode.value = settingsStore.settings.defaultRefineMode;
  bridgeNotice.value = `已从 ${payload.siteName || '当前页面'} 导入：${payload.title}`;
  await clearAiWorkbenchBridgePayload();
  await nextTick();
  labRootRef.value?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// 设置页首次打开或 popup 再次桥接时，都复用同一套消费逻辑，避免两边行为分叉。
async function consumeAiWorkbenchBridgePayload(): Promise<void> {
  const payload = await loadAiWorkbenchBridgePayload();
  if (!payload) return;

  await applyAiWorkbenchBridgePayload(payload);
}

// 外部 Markdown 输入一变，之前的清理和 AI 结果就失去参照意义，这里直接回到待处理态。
function handleSourceMarkdownChange(value: string): void {
  if (showDiff.value) return;
  syncSourceAndCleanedMarkdown(value);
  bridgeNotice.value = '';
}

// 润色模式改动既要更新当前工作台，也要同步默认值，避免 popup 和设置页出现两套口径。
async function handleSelectedModeChange(value: RefineMode): Promise<void> {
  selectedMode.value = value;
  await settingsStore.updateSettings({ defaultRefineMode: value });
}

// 厂商未配置时由下拉禁用项自己提醒；真正进入这里的都应该是允许切换的厂商。
async function handleSelectedProviderChange(value: ProviderId): Promise<void> {
  await settingsStore.updateSettings({ defaultProvider: value });
}

// 这条提示统一收口，避免禁用项点击和后续其他入口各写一份文案。
function showMissingProviderApiKeyHint(providerId: ProviderId): void {
  message.warning(`${providerLabels[providerId]} 当前还没有配置 API Key，请先到模型配置里补充。`);
}

// 差异展示默认关闭，需要时再打开，避免把三栏默认界面变成 diff 工具而不是工作台。
function handleDiffSwitchChange(value: boolean): void {
  showDiff.value = value;
}

// 高亮变更开启时，原始 Markdown 仍允许用户查看和选中，但编辑要先回到普通模式。
function handleSourceReadonlyIntent(): void {
  if (!showDiff.value) return;

  const now = Date.now();
  if (now - sourceReadonlyHintAt < 1200) return;

  sourceReadonlyHintAt = now;
  message.info('当前正在查看高亮变更。关闭“高亮变更”后，即可继续编辑原始 Markdown。');
}

// 复制入口统一走这里，避免每个按钮各自拼消息文案。
async function copyMarkdown(label: string, content: string): Promise<void> {
  if (!content) {
    message.warning(`当前没有可复制的${label}。`);
    return;
  }

  try {
    await navigator.clipboard.writeText(content);
    message.success(`${label}已复制。`);
  } catch (error) {
    message.error(error instanceof Error ? error.message : `${label}复制失败。`);
  }
}

// 设置变化后只自动重算本地清理结果，AI 结果保留但标记过期，避免无感知消耗模型额度。
function syncCleanedMarkdownWithSettings(): void {
  if (!hasCleaned.value || !sourceMarkdown.value.trim()) return;

  const nextCleanedMarkdown = normalizeMarkdown(
    sourceMarkdown.value,
    settingsStore.settings.markdown,
  );
  const cleanedChanged = nextCleanedMarkdown !== cleanedMarkdown.value;

  cleanedMarkdown.value = nextCleanedMarkdown;

  if (cleanedChanged && refinedMarkdown.value) {
    refinedStale.value = true;
  }
}

// 外部工具区直接复用 popup 的 runtime message 契约，不再单独维护第二套 provider 请求逻辑。
async function requestMarkdownRefinement(): Promise<RefineMarkdownResponse> {
  const messagePayload: RefineMarkdownMessage = {
    type: 'refine-markdown',
    payload: {
      provider: settingsStore.settings.defaultProvider,
      mode: selectedMode.value,
      markdown: cleanedMarkdown.value,
    },
  };

  return (await chrome.runtime.sendMessage(messagePayload)) as RefineMarkdownResponse;
}

// AI 润色始终基于当前清理结果发起，成功后覆盖右栏并清除过期标记。
async function refineMarkdown(): Promise<void> {
  if (!canRefine.value) {
    message.warning('请先输入 Markdown 内容。');
    return;
  }

  isRefining.value = true;

  try {
    const response = await requestMarkdownRefinement();

    if (!response.ok) {
      message.error(response.errorMessage || 'AI 润色失败。');
      return;
    }

    refinedMarkdown.value = response.content;
    refinedStale.value = false;
    message.success(`已按“${selectedModeLabel.value}”完成 AI 润色。`);
  } catch (error) {
    message.error(error instanceof Error ? error.message : 'AI 润色失败。');
  } finally {
    isRefining.value = false;
  }
}

// 状态文案统一收口，避免模板里散落多组三元表达式。
function getPanelStateLabel(kind: 'source' | 'cleaned' | 'refined'): string {
  if (kind === 'source') {
    return sourceMarkdown.value ? '已保留本地' : '等待粘贴';
  }

  if (kind === 'cleaned') {
    return cleanedMarkdown.value ? '已同步当前规范' : '等待清理';
  }

  if (isRefining.value) {
    return '生成中';
  }

  if (refinedStale.value) {
    return '结果已过期';
  }

  return refinedMarkdown.value ? '已生成' : '待润色';
}

// 空态说明只在各栏自己的上下文里展示，避免整个卡片再多一层全局提示。
function getPanelEmptyCopy(kind: 'source' | 'cleaned' | 'refined'): string {
  if (kind === 'source') {
    return '可手动粘贴外部 Markdown，也可从 popup 点击“去 AI 润色”自动带入。';
  }

  if (kind === 'cleaned') {
    return '这里会自动显示按当前设置整理后的 Markdown。';
  }

  return refinedStale.value
    ? '右侧结果基于旧规范生成。点击“重新 AI 润色”后会按当前清理结果刷新。'
    : '点击“AI 润色”后，这里会展示复用当前默认厂商和模式生成的结果。';
}

// 空行也要保留占位，否则 diff 打开后视觉上会把段落压缩得和原文不一样。
function getRenderedLineText(text: string): string {
  return text || ' ';
}

// 工具区输入会比较频繁，这里用轻量 debounce 落盘，避免每个按键都直写 storage。
function schedulePersist(): void {
  if (isHydrating.value) return;

  if (persistTimerId !== null) {
    window.clearTimeout(persistTimerId);
  }

  persistTimerId = window.setTimeout(() => {
    void saveExternalMarkdownLabSnapshot(buildSnapshot());
  }, 180);
}

// 已打开的设置页也要能接住 popup 新桥接过来的内容，这里监听 chrome.storage 变化做二次导入。
function handleBridgeStorageChanged(
  changes: Record<string, chrome.storage.StorageChange>,
  areaName: string,
): void {
  if (areaName !== 'local' || !changes[STORAGE_KEYS.aiWorkbenchBridge]?.newValue) {
    return;
  }

  void consumeAiWorkbenchBridgePayload();
}

// 初次挂载时先确保 settings 就绪，再恢复上一次工具区快照，并消费一次 popup 桥接内容。
onMounted(async () => {
  if (!settingsStore.isReady) {
    await settingsStore.initSettings();
  }

  const snapshot = await loadExternalMarkdownLabSnapshot(settingsStore.settings.defaultRefineMode);
  applySnapshot(snapshot);
  syncCleanedMarkdownWithSettings();
  isHydrating.value = false;
  await consumeAiWorkbenchBridgePayload();

  if (chrome.storage?.onChanged) {
    chrome.storage.onChanged.addListener(handleBridgeStorageChanged);
  }
});

// 卸载前补一次同步落盘，并清理 storage 监听，避免设置页重复挂多个 bridge 订阅。
onBeforeUnmount(() => {
  if (persistTimerId !== null) {
    window.clearTimeout(persistTimerId);
  }

  if (!isHydrating.value) {
    void saveExternalMarkdownLabSnapshot(buildSnapshot());
  }

  if (chrome.storage?.onChanged) {
    chrome.storage.onChanged.removeListener(handleBridgeStorageChanged);
  }
});

watch(
  [sourceMarkdown, cleanedMarkdown, refinedMarkdown, refinedStale, hasCleaned, selectedMode, showDiff],
  () => {
    schedulePersist();
  },
);

watch(
  () => settingsStore.settings.markdown,
  () => {
    syncCleanedMarkdownWithSettings();
  },
  { deep: true },
);

watch(
  () => settingsStore.settings.defaultRefineMode,
  (value) => {
    if (selectedMode.value !== value) {
      selectedMode.value = value;
    }
  },
);
</script>

<template>
  <section ref="labRootRef" class="webmd-markdown-lab-section">
    <a-card class="webmd-settings-card webmd-markdown-lab-card" :bordered="false">
      <template #title>
        <div class="webmd-settings-card-title">润色</div>
      </template>

      <div class="webmd-markdown-lab-toolbar">
        <div class="webmd-markdown-lab-intro">
          <div class="webmd-markdown-lab-copy">
            可处理 popup 带入的当前页面 Markdown，也可手动粘贴外部 Markdown。
          </div>
          <div class="webmd-markdown-lab-meta">
            润色厂商：{{ activeProviderLabel }} · 润色模式：{{ selectedModeLabel }}
          </div>
        </div>

        <div class="webmd-markdown-lab-controls">
          <div class="webmd-markdown-lab-control-panel">
            <div class="webmd-markdown-lab-select-field webmd-markdown-lab-select-field--provider">
              <span class="webmd-markdown-lab-mode-label">润色厂商</span>
              <a-select
                class="webmd-settings-select webmd-markdown-lab-mode-select"
                :value="settingsStore.settings.defaultProvider"
                :options="providerSelectOptions"
                size="large"
                @change="handleSelectedProviderChange"
              />
            </div>

            <div class="webmd-markdown-lab-select-field webmd-markdown-lab-select-field--mode">
              <span class="webmd-markdown-lab-mode-label">润色模式</span>
              <a-select
                class="webmd-settings-select webmd-markdown-lab-mode-select"
                :value="selectedMode"
                :options="refineModeOptions"
                size="large"
                @change="handleSelectedModeChange"
              />
            </div>

            <a-button
              class="webmd-markdown-lab-action webmd-markdown-lab-action--primary"
              :loading="isRefining"
              :disabled="!canRefine"
              @click="refineMarkdown"
            >
              {{ refineButtonLabel }}
            </a-button>

            <div class="webmd-markdown-lab-toggle-card">
              <span class="webmd-markdown-lab-mode-label">高亮变更</span>
              <a-switch
                class="webmd-settings-switch"
                :checked="showDiff"
                @change="handleDiffSwitchChange"
              />
            </div>
          </div>
        </div>
      </div>

      <div v-if="bridgeNotice" class="webmd-markdown-lab-import-banner">
        {{ bridgeNotice }}
      </div>

      <div v-if="refinedStale && refinedMarkdown" class="webmd-markdown-lab-stale-banner">
        当前 AI 结果基于旧的 Markdown 规范生成，点击“重新 AI 润色”后会按最新清理结果刷新。
      </div>

      <div class="webmd-markdown-lab-grid">
        <section class="webmd-markdown-lab-panel">
          <header class="webmd-markdown-lab-panel-head">
            <div class="webmd-markdown-lab-panel-title-group">
              <div class="webmd-markdown-lab-panel-title">原始 Markdown</div>
              <div class="webmd-markdown-lab-panel-copy">{{ sourcePanelCopy }}</div>
            </div>
            <div class="webmd-markdown-lab-panel-meta">
              <span class="webmd-markdown-lab-panel-pill">{{ getPanelStateLabel('source') }}</span>
              <a-button
                class="webmd-markdown-lab-panel-copy-button"
                size="small"
                :disabled="!canCopySource"
                @click="copyMarkdown('Markdown', sourceMarkdown)"
              >
                复制
              </a-button>
            </div>
          </header>

          <div class="webmd-markdown-lab-panel-body">
            <a-textarea
              class="webmd-markdown-lab-input"
              :auto-size="false"
              :readonly="showDiff"
              :value="sourceMarkdown"
              placeholder="可手动粘贴外部 Markdown，也可从 popup 点击“去 AI 润色”自动带入。"
              spellcheck="false"
              wrap="off"
              @click="handleSourceReadonlyIntent"
              @focus="handleSourceReadonlyIntent"
              @update:value="handleSourceMarkdownChange"
            />
          </div>
        </section>

        <section class="webmd-markdown-lab-panel">
          <header class="webmd-markdown-lab-panel-head">
            <div class="webmd-markdown-lab-panel-title-group">
              <div class="webmd-markdown-lab-panel-title">基础格式化后</div>
              <div class="webmd-markdown-lab-panel-copy">自动跟随当前设置重算</div>
            </div>
            <div class="webmd-markdown-lab-panel-meta">
              <span class="webmd-markdown-lab-panel-pill">{{ getPanelStateLabel('cleaned') }}</span>
              <a-button
                class="webmd-markdown-lab-panel-copy-button"
                size="small"
                :disabled="!canCopyCleaned"
                @click="copyMarkdown('Markdown', cleanedMarkdown)"
              >
                复制
              </a-button>
            </div>
          </header>

          <div class="webmd-markdown-lab-panel-body">
            <div
              v-if="canShowCleanedDiff"
              class="webmd-markdown-lab-diff"
            >
              <div
                v-for="(row, index) in cleanedDiffRows"
                :key="`cleaned-${index}`"
                class="webmd-markdown-lab-diff-line"
                :class="{ 'webmd-markdown-lab-diff-line--changed': row.changed }"
              >
                {{ getRenderedLineText(row.text) }}
              </div>
            </div>

            <pre v-else-if="cleanedMarkdown" class="webmd-markdown-lab-preview">{{ cleanedMarkdown }}</pre>
            <div v-else class="webmd-markdown-lab-empty">{{ getPanelEmptyCopy('cleaned') }}</div>
          </div>
        </section>

        <section class="webmd-markdown-lab-panel">
          <header class="webmd-markdown-lab-panel-head">
            <div class="webmd-markdown-lab-panel-title-group">
              <div class="webmd-markdown-lab-panel-title">AI 润色后</div>
              <div class="webmd-markdown-lab-panel-copy">复用当前润色厂商和模式</div>
            </div>
            <div class="webmd-markdown-lab-panel-meta">
              <span
                class="webmd-markdown-lab-panel-pill"
                :class="{ 'webmd-markdown-lab-panel-pill--stale': refinedStale && refinedMarkdown }"
              >
                {{ getPanelStateLabel('refined') }}
              </span>
              <a-button
                class="webmd-markdown-lab-panel-copy-button"
                size="small"
                :disabled="!canCopyRefined"
                @click="copyMarkdown('Markdown', refinedMarkdown)"
              >
                复制
              </a-button>
            </div>
          </header>

          <div class="webmd-markdown-lab-panel-body">
            <div
              v-if="canShowRefinedDiff"
              class="webmd-markdown-lab-diff"
            >
              <div
                v-for="(row, index) in refinedDiffRows"
                :key="`refined-${index}`"
                class="webmd-markdown-lab-diff-line"
                :class="{ 'webmd-markdown-lab-diff-line--changed': row.changed }"
              >
                {{ getRenderedLineText(row.text) }}
              </div>
            </div>

            <pre v-else-if="refinedMarkdown" class="webmd-markdown-lab-preview">{{ refinedMarkdown }}</pre>
            <div v-else class="webmd-markdown-lab-empty">{{ getPanelEmptyCopy('refined') }}</div>
          </div>
        </section>
      </div>
    </a-card>

    <div v-if="isRefining" class="webmd-floating-refine-status" aria-live="polite">
      <span class="webmd-floating-refine-status__spinner" aria-hidden="true"></span>
      <span class="webmd-floating-refine-status__text">正在润色中</span>
    </div>
  </section>
</template>
