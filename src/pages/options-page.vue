<script setup lang="ts">
import { computed, onMounted } from 'vue';

import ProviderSettingsForm from '@/components/options/provider-settings-form.vue';
import { useSettingsStore } from '@/stores/settings-store';
import type { MarkdownSettings, ProviderId, RefineMode } from '@/types/settings';

const settingsStore = useSettingsStore();

const providerOptions: Array<{ value: ProviderId; label: string }> = [
  { value: 'kimi', label: 'Kimi' },
  { value: 'minimax', label: 'MiniMax' },
  { value: 'deepseek', label: 'DeepSeek' },
];

const refineModeOptions: Array<{ value: RefineMode; label: string }> = [
  { value: 'clean', label: '清洗整理' },
  { value: 'summary', label: '精简总结' },
  { value: 'publish', label: '发布友好' },
  { value: 'faithful', label: '忠实原文' },
];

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

// 设置页自己兜底初始化，避免从 options 直接打开时读到空白状态。
onMounted(() => {
  if (!settingsStore.isReady) {
    void settingsStore.initSettings();
  }
});

// 默认 provider 只改共享设置，不在 options 页内做任何网络测试。
async function handleDefaultProviderChange(value: ProviderId): Promise<void> {
  await settingsStore.updateSettings({ defaultProvider: value });
}

// 默认润色模式会影响 popup 初始选择值，这里只负责持久化。
async function handleDefaultRefineModeChange(value: RefineMode): Promise<void> {
  await settingsStore.updateSettings({ defaultRefineMode: value });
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
  <main class="min-h-screen bg-stone-100 px-6 py-8 text-stone-900">
    <section class="mx-auto max-w-4xl space-y-6">
      <header class="rounded-3xl border border-stone-300 bg-white px-6 py-5 shadow-sm">
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p class="text-sm font-medium uppercase tracking-[0.2em] text-emerald-700">Web To MD</p>
            <h1 class="mt-2 text-2xl font-semibold">设置</h1>
            <p class="mt-2 max-w-2xl text-sm leading-6 text-stone-600">
              这里统一管理默认模型、AI 润色模式和 Markdown 输出格式。API Key 仅保存在浏览器本地存储。
            </p>
          </div>

          <span class="rounded-full bg-stone-100 px-3 py-1 text-xs text-stone-500">
            {{ saveStateLabel }}
          </span>
        </div>
      </header>

      <a-alert
        v-if="settingsStore.hasError && settingsStore.errorMessage"
        type="error"
        show-icon
        :message="settingsStore.errorMessage"
      />

      <a-card title="默认行为">
        <a-form layout="vertical">
          <a-form-item label="默认润色厂商">
            <a-select
              :value="settingsStore.settings.defaultProvider"
              :options="providerOptions"
              size="large"
              @change="handleDefaultProviderChange"
            />
          </a-form-item>

          <a-form-item label="默认润色模式">
            <a-select
              :value="settingsStore.settings.defaultRefineMode"
              :options="refineModeOptions"
              size="large"
              @change="handleDefaultRefineModeChange"
            />
          </a-form-item>
        </a-form>
      </a-card>

      <section class="grid gap-4 lg:grid-cols-3">
        <ProviderSettingsForm
          v-for="providerId in providerIds"
          :key="providerId"
          :provider-id="providerId"
        />
      </section>

      <a-card title="Markdown 设置">
        <a-form layout="vertical">
          <a-form-item label="有序列表标记">
            <a-select
              :value="settingsStore.settings.markdown.orderedListMarker"
              :options="orderedListOptions"
              size="large"
              @change="handleOrderedListMarkerChange"
            />
          </a-form-item>

          <a-form-item label="无序列表标记">
            <a-select
              :value="settingsStore.settings.markdown.bulletListMarker"
              :options="bulletListOptions"
              size="large"
              @change="handleBulletListMarkerChange"
            />
          </a-form-item>

          <a-form-item label="文件名模板">
            <a-select
              :value="settingsStore.settings.markdown.fileNameTemplate"
              :options="fileNameTemplateOptions"
              size="large"
              @change="handleFileNameTemplateChange"
            />
          </a-form-item>

          <a-form-item label="代码块保留语言标记">
            <a-switch
              :checked="settingsStore.settings.markdown.includeCodeFenceLanguage"
              checked-children="开"
              un-checked-children="关"
              @change="handleCodeFenceLanguageChange"
            />
          </a-form-item>
        </a-form>

        <div class="rounded-2xl bg-stone-50 px-4 py-3 text-sm leading-6 text-stone-600">
          <div>标题风格：当前固定为 ATX（`#`）。</div>
          <div>默认设置变更后，会在下一次提取或下载时生效。</div>
        </div>
      </a-card>
    </section>
  </main>
</template>
