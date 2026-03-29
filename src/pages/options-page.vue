<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';

import ExternalMarkdownLab from '@/components/options/external-markdown-lab.vue';
import ProviderSettingsForm from '@/components/options/provider-settings-form.vue';
import { applyThemeMode } from '@/services/theme/apply-theme';
import { useSettingsStore } from '@/stores/settings-store';
import type { MarkdownSettings, ProviderId, ThemeMode } from '@/types/settings';

const settingsStore = useSettingsStore();

const providerLabels: Record<ProviderId, string> = {
  kimi: 'Kimi',
  minimax: 'MiniMax',
  deepseek: 'DeepSeek',
};

const orderedListOptions = [
  { value: 'dot', label: '1. 2. 3.' },
  { value: 'paren', label: '1) 2) 3)' },
];

const bulletListOptions = [
  { value: '-', label: '-' },
  { value: '*', label: '*' },
  { value: '+', label: '+' },
];

const fileNameTemplateOptions = [
  { value: 'date-title', label: '日期 + 标题' },
  { value: 'title', label: '仅标题' },
];

const providerIds: ProviderId[] = ['kimi', 'minimax', 'deepseek'];
const saveStateLabel = computed(() => (settingsStore.isSaving ? '保存中' : '已同步本地'));
const activeProviderId = ref<ProviderId | null>(null);
const isProviderModalOpen = ref(false);

// 设置页只显示浅色和深色两种显式选项，历史 system 值按当前生效主题映射展示。
const displayedThemeMode = computed<'light' | 'dark'>(() => {
  if (settingsStore.settings.themeMode === 'light' || settingsStore.settings.themeMode === 'dark') {
    return settingsStore.settings.themeMode;
  }

  if (typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches) {
    return 'dark';
  }

  return 'light';
});

// 页面上只展示每个模型的摘要信息，详细配置延后放进弹窗里。
const providerSummaryItems = computed(() =>
  providerIds.map((providerId) => {
    const providerSettings = settingsStore.settings.providers[providerId];

    return {
      providerId,
      label: providerLabels[providerId],
      enabled: providerSettings.enabled,
      apiKeyLabel: providerSettings.apiKey ? '已填写 API Key' : '未填写 API Key',
      modelLabel: providerSettings.model || '未设置模型名',
      timeoutLabel: `${providerSettings.timeoutMs} ms`,
    };
  }),
);

// 弹窗标题跟着当前选中的 provider 变化，避免模板层拼接空值判断。
const activeProviderTitle = computed(() =>
  activeProviderId.value ? `${providerLabels[activeProviderId.value]} 配置` : '模型配置'
);

// 设置页自己兜底初始化，避免从 options 直接打开时读到空白状态。
onMounted(() => {
  if (!settingsStore.isReady) {
    void settingsStore.initSettings();
  }
});

// 主题模式切换后要立刻同步到当前文档，避免用户还要刷新页面。
async function handleThemeModeChange(value: Extract<ThemeMode, 'light' | 'dark'>): Promise<void> {
  await settingsStore.updateSettings({ themeMode: value });
  applyThemeMode(value);
}

// 模型配置入口统一收口到一个弹窗里，避免三张大卡长期占据页面空间。
function openProviderModal(providerId: ProviderId): void {
  activeProviderId.value = providerId;
  isProviderModalOpen.value = true;
}

// 关闭时顺手清掉选中项，避免下次打开前模板残留旧 provider 状态。
function closeProviderModal(): void {
  isProviderModalOpen.value = false;
  activeProviderId.value = null;
}

// Markdown 子配置统一通过一个入口更新，避免模板层散落深层 patch 细节。
async function updateMarkdownSettings(
  patch: Partial<MarkdownSettings>,
): Promise<void> {
  await settingsStore.updateSettings({ markdown: patch });
}

// 有序列表配置只影响 Markdown 输出，不在这里即时重算历史结果。
async function handleOrderedListMarkerChange(
  value: MarkdownSettings['orderedListMarker'],
): Promise<void> {
  await updateMarkdownSettings({ orderedListMarker: value });
}

// 无序列表配置同样只持久化偏好，真正渲染发生在 popup 的下一次构建。
async function handleBulletListMarkerChange(
  value: MarkdownSettings['bulletListMarker'],
): Promise<void> {
  await updateMarkdownSettings({ bulletListMarker: value });
}

// 文件名模板只用于下载命名，不在设置页里触发额外副作用。
async function handleFileNameTemplateChange(
  value: MarkdownSettings['fileNameTemplate'],
): Promise<void> {
  await updateMarkdownSettings({ fileNameTemplate: value });
}

// 代码块语言开关只更新持久化设置，实际输出在 Markdown pipeline 里生效。
async function handleCodeFenceLanguageChange(value: boolean): Promise<void> {
  await updateMarkdownSettings({ includeCodeFenceLanguage: value });
}
</script>

<template>
  <main class="webmd-settings-shell">
    <section class="webmd-settings-layout">
      <header class="webmd-panel webmd-settings-hero">
        <div class="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p class="webmd-kicker">Web To MD</p>
            <h1 class="webmd-settings-title">设置</h1>
            <p class="webmd-settings-copy">
              这里统一管理主题、模型配置、Markdown 输出格式，并承接 popup 跳转过来的 AI 工作台。API Key 仅保存在浏览器本地存储。
            </p>
          </div>

          <div class="webmd-settings-hero-side">
            <div class="webmd-settings-hero-theme">
              <span class="webmd-settings-hero-theme-label">主题</span>
              <div class="webmd-theme-toggle-group webmd-theme-toggle-group--compact" role="radiogroup" aria-label="主题模式">
                <button
                  type="button"
                  class="webmd-theme-toggle-button webmd-theme-toggle-button--compact"
                  :class="{ 'webmd-theme-toggle-button--active': displayedThemeMode === 'light' }"
                  :aria-checked="displayedThemeMode === 'light'"
                  @click="handleThemeModeChange('light')"
                >
                  浅色
                </button>
                <button
                  type="button"
                  class="webmd-theme-toggle-button webmd-theme-toggle-button--compact"
                  :class="{ 'webmd-theme-toggle-button--active': displayedThemeMode === 'dark' }"
                  :aria-checked="displayedThemeMode === 'dark'"
                  @click="handleThemeModeChange('dark')"
                >
                  深色
                </button>
              </div>
            </div>

            <span class="webmd-settings-sync-pill">
              {{ saveStateLabel }}
            </span>
          </div>
        </div>
      </header>

      <a-alert
        v-if="settingsStore.hasError && settingsStore.errorMessage"
        class="webmd-settings-alert"
        type="error"
        show-icon
        :message="settingsStore.errorMessage"
      />

      <a-card class="webmd-settings-card" :bordered="false">
        <template #title>
          <div class="webmd-settings-card-title">模型配置</div>
        </template>
        <div class="webmd-provider-summary-list">
          <article
            v-for="provider in providerSummaryItems"
            :key="provider.providerId"
            class="webmd-provider-summary-item"
          >
            <div class="webmd-provider-summary-main">
              <div class="webmd-provider-summary-head">
                <div class="webmd-provider-summary-title">{{ provider.label }}</div>
                <span
                  class="webmd-provider-state-pill"
                  :class="{ 'webmd-provider-state-pill--enabled': provider.enabled }"
                >
                  {{ provider.enabled ? '已启用' : '未启用' }}
                </span>
              </div>
              <div class="webmd-provider-summary-meta">
                <span>{{ provider.apiKeyLabel }}</span>
                <span>模型：{{ provider.modelLabel }}</span>
                <span>超时：{{ provider.timeoutLabel }}</span>
              </div>
            </div>

            <a-button class="webmd-provider-summary-trigger" size="large" @click="openProviderModal(provider.providerId)">
              配置
            </a-button>
          </article>
        </div>

        <div class="webmd-settings-note">
          <div>页面里只保留模型摘要，详细字段放到弹窗里按需修改。</div>
          <div>启用状态、API Key、模型名和超时配置都会即时保存到浏览器本地。</div>
        </div>
      </a-card>

      <a-card class="webmd-settings-card" :bordered="false">
        <template #title>
          <div class="webmd-settings-card-title">Markdown 设置</div>
        </template>
        <a-form layout="vertical">
          <a-form-item label="有序列表标记">
            <a-select
              class="webmd-settings-select"
              :value="settingsStore.settings.markdown.orderedListMarker"
              :options="orderedListOptions"
              size="large"
              @change="handleOrderedListMarkerChange"
            />
          </a-form-item>

          <a-form-item label="无序列表标记">
            <a-select
              class="webmd-settings-select"
              :value="settingsStore.settings.markdown.bulletListMarker"
              :options="bulletListOptions"
              size="large"
              @change="handleBulletListMarkerChange"
            />
          </a-form-item>

          <a-form-item label="文件名模板">
            <a-select
              class="webmd-settings-select"
              :value="settingsStore.settings.markdown.fileNameTemplate"
              :options="fileNameTemplateOptions"
              size="large"
              @change="handleFileNameTemplateChange"
            />
          </a-form-item>

          <a-form-item label="代码块保留语言标记">
            <a-switch
              class="webmd-settings-switch"
              :checked="settingsStore.settings.markdown.includeCodeFenceLanguage"
              checked-children="开"
              un-checked-children="关"
              @change="handleCodeFenceLanguageChange"
            />
          </a-form-item>
        </a-form>

        <div class="webmd-settings-note">
          <div>标题风格：当前固定为 ATX（`#`）。</div>
          <div>默认设置变更后，会在下一次提取或下载时生效。</div>
        </div>
      </a-card>

      <ExternalMarkdownLab />

      <a-modal
        v-model:open="isProviderModalOpen"
        class="webmd-provider-config-modal"
        :title="activeProviderTitle"
        :footer="null"
        destroy-on-close
        @cancel="closeProviderModal"
      >
        <ProviderSettingsForm
          v-if="activeProviderId"
          :provider-id="activeProviderId"
        />
      </a-modal>
    </section>
  </main>
</template>
