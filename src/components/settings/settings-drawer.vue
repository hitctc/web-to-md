<template>
  <a-drawer
    class="editorial-settings-drawer"
    root-class-name="editorial-settings-drawer-root"
    :open="open"
    title="设置"
    placement="right"
    width="400"
    @update:open="(value: boolean) => emit('update:open', value)"
  >
    <section class="space-y-4">
      <a-alert
        type="info"
        show-icon
        message="当前面板已切换到 Web To MD 设置域。旧书签设置会在后续任务中移除。"
      />

      <a-card size="small" title="默认行为">
        <a-form layout="vertical">
          <a-form-item label="默认润色厂商">
            <a-select
              :value="settings.defaultProvider"
              :options="providerOptions"
              @change="handleDefaultProviderChange"
            />
          </a-form-item>

          <a-form-item label="默认润色模式">
            <a-select
              :value="settings.defaultRefineMode"
              :options="refineModeOptions"
              @change="handleDefaultRefineModeChange"
            />
          </a-form-item>
        </a-form>
      </a-card>

      <a-card size="small" title="Markdown 输出">
        <a-form layout="vertical">
          <a-form-item label="有序列表标记">
            <a-select
              :value="settings.markdown.orderedListMarker"
              :options="orderedListMarkerOptions"
              @change="handleOrderedListMarkerChange"
            />
          </a-form-item>

          <a-form-item label="无序列表标记">
            <a-select
              :value="settings.markdown.bulletListMarker"
              :options="bulletListMarkerOptions"
              @change="handleBulletListMarkerChange"
            />
          </a-form-item>

          <a-form-item label="文件名模板">
            <a-select
              :value="settings.markdown.fileNameTemplate"
              :options="fileNameTemplateOptions"
              @change="handleFileNameTemplateChange"
            />
          </a-form-item>

          <a-form-item label="代码块保留语言标记">
            <a-switch
              :checked="settings.markdown.includeCodeFenceLanguage"
              checked-children="开"
              un-checked-children="关"
              @change="handleCodeFenceLanguageChange"
            />
          </a-form-item>
        </a-form>
      </a-card>

      <a-card
        v-for="provider in providerIds"
        :key="provider"
        size="small"
        :title="providerLabels[provider]"
      >
        <a-form layout="vertical">
          <a-form-item label="启用">
            <a-switch
              :checked="settings.providers[provider].enabled"
              checked-children="开"
              un-checked-children="关"
              @change="(value: boolean) => handleProviderToggle(provider, value)"
            />
          </a-form-item>

          <a-form-item label="API Key">
            <a-input-password
              :value="settings.providers[provider].apiKey"
              placeholder="仅保存在浏览器本地存储"
              @update:value="(value: string) => handleProviderInput(provider, 'apiKey', value)"
            />
          </a-form-item>

          <a-form-item label="模型名">
            <a-input
              :value="settings.providers[provider].model"
              placeholder="例如 deepseek-chat"
              @update:value="(value: string) => handleProviderInput(provider, 'model', value)"
            />
          </a-form-item>

          <a-form-item label="超时（毫秒）">
            <a-input-number
              class="w-full"
              :min="1000"
              :step="1000"
              :value="settings.providers[provider].timeoutMs"
              @change="(value: number | string | null) => handleProviderTimeoutChange(provider, value)"
            />
          </a-form-item>
        </a-form>
      </a-card>

      <div class="text-xs leading-6 text-slate-500 dark:text-slate-400">
        <div>存储：当前仅保存设置和最近一次结果快照。</div>
        <div>网络：本任务不会接入 AI 调用，也不会做正文抽取。</div>
      </div>
    </section>
  </a-drawer>
</template>

<script setup lang="ts">
import { computed, onMounted } from 'vue';

import { useSettingsStore } from '@/stores/settings-store';
import type { ProviderId, RefineMode, UserSettings } from '@/types/settings';

defineProps<{ open: boolean }>();

const emit = defineEmits<{
  (event: 'update:open', value: boolean): void;
}>();

const settingsStore = useSettingsStore();

const settings = computed(() => settingsStore.settings);
const providerIds: ProviderId[] = ['kimi', 'minimax', 'deepseek'];

const providerLabels: Record<ProviderId, string> = {
  kimi: 'Kimi',
  minimax: 'MiniMax',
  deepseek: 'DeepSeek',
};

const providerOptions = providerIds.map((providerId) => ({
  value: providerId,
  label: providerLabels[providerId],
}));

const refineModeOptions: Array<{ value: RefineMode; label: string }> = [
  { value: 'clean', label: '清洗整理' },
  { value: 'summary', label: '精简总结' },
  { value: 'publish', label: '发布草稿' },
  { value: 'faithful', label: '忠实原文' },
];

const orderedListMarkerOptions = [
  { value: 'dot', label: '1. 2. 3.' },
  { value: 'paren', label: '1) 2) 3)' },
];

const bulletListMarkerOptions = [
  { value: '-', label: '-' },
  { value: '*', label: '*' },
  { value: '+', label: '+' },
];

const fileNameTemplateOptions = [
  { value: 'date-title', label: '日期 + 标题' },
  { value: 'title', label: '仅标题' },
];

// 这个壳组件自己兜底初始化，避免主链路还没接入时出现空白状态。
onMounted(() => {
  if (!settingsStore.isReady) {
    void settingsStore.initSettings();
  }
});

// 所有表单更新都统一走完整快照，避免在 UI 层重新发明存储协议。
async function saveSettings(nextSettings: UserSettings): Promise<void> {
  await settingsStore.replaceSettings(nextSettings);
}

// 默认厂商改动只更新共享 settings，不再触碰旧书签域字段。
async function handleDefaultProviderChange(value: ProviderId): Promise<void> {
  await saveSettings({
    ...settings.value,
    defaultProvider: value,
  });
}

// 默认润色模式改动只更新共享 settings，不再触碰旧书签域字段。
async function handleDefaultRefineModeChange(value: RefineMode): Promise<void> {
  await saveSettings({
    ...settings.value,
    defaultRefineMode: value,
  });
}

// Markdown 子配置统一在这里更新，避免模板里散落深层对象拼装。
async function updateMarkdownSettings(patch: Partial<UserSettings['markdown']>): Promise<void> {
  await saveSettings({
    ...settings.value,
    markdown: {
      ...settings.value.markdown,
      ...patch,
    },
  });
}

// Provider 子配置统一在这里更新，确保每次写回都是完整 provider 快照。
async function updateProviderSettings(
  providerId: ProviderId,
  patch: Partial<UserSettings['providers'][ProviderId]>
): Promise<void> {
  await saveSettings({
    ...settings.value,
    providers: {
      ...settings.value.providers,
      [providerId]: {
        ...settings.value.providers[providerId],
        ...patch,
      },
    },
  });
}

// 有序列表标记变更只影响 Markdown 输出设置。
async function handleOrderedListMarkerChange(value: UserSettings['markdown']['orderedListMarker']): Promise<void> {
  await updateMarkdownSettings({ orderedListMarker: value });
}

// 无序列表标记变更只影响 Markdown 输出设置。
async function handleBulletListMarkerChange(value: UserSettings['markdown']['bulletListMarker']): Promise<void> {
  await updateMarkdownSettings({ bulletListMarker: value });
}

// 文件名模板变更只影响导出命名，不在这里引入下载逻辑。
async function handleFileNameTemplateChange(value: UserSettings['markdown']['fileNameTemplate']): Promise<void> {
  await updateMarkdownSettings({ fileNameTemplate: value });
}

// 代码块语言标记开关只负责持久化，不在这里做格式转换。
async function handleCodeFenceLanguageChange(value: boolean): Promise<void> {
  await updateMarkdownSettings({ includeCodeFenceLanguage: value });
}

// Provider 启停只写共享 settings，让后续 background 统一解释配置是否可用。
async function handleProviderToggle(providerId: ProviderId, value: boolean): Promise<void> {
  await updateProviderSettings(providerId, { enabled: value });
}

// Provider 文本字段统一复用一个入口，减少模板层的重复处理。
async function handleProviderInput(
  providerId: ProviderId,
  field: 'apiKey' | 'model',
  value: string
): Promise<void> {
  if (field === 'apiKey') {
    await updateProviderSettings(providerId, { apiKey: value });
    return;
  }

  await updateProviderSettings(providerId, { model: value });
}

// 超时字段只接受数字，空值或异常值交给 store 的归一化逻辑兜底。
async function handleProviderTimeoutChange(providerId: ProviderId, value: number | string | null): Promise<void> {
  if (typeof value !== 'number' || Number.isNaN(value)) return;
  await updateProviderSettings(providerId, { timeoutMs: value });
}
</script>
