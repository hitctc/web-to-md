<script setup lang="ts">
import { computed } from 'vue';

import { useSettingsStore } from '@/stores/settings-store';
import type { ProviderId } from '@/types/settings';

const props = defineProps<{
  providerId: ProviderId;
}>();

const settingsStore = useSettingsStore();

const providerLabels: Record<ProviderId, string> = {
  kimi: 'Kimi',
  minimax: 'MiniMax',
  deepseek: 'DeepSeek',
};

const providerModelPlaceholders: Record<ProviderId, string> = {
  kimi: 'moonshot-v1-8k',
  minimax: 'MiniMax-M2.7',
  deepseek: 'deepseek-chat',
};

const providerSettings = computed(() => settingsStore.settings.providers[props.providerId]);

// 供应商标题文案统一在这里收口，避免模板里散落字典索引。
const providerTitle = computed(() => providerLabels[props.providerId]);

// 模型 placeholder 只给示例，不替用户暗填默认模型。
const modelPlaceholder = computed(() => providerModelPlaceholders[props.providerId]);

// 每个 provider 只写自己的 patch，避免 options 页到处手拼深层对象。
async function updateProviderSettings(patch: Record<string, unknown>): Promise<void> {
  await settingsStore.updateSettings({
    providers: {
      [props.providerId]: patch,
    },
  });
}

// 启用状态只负责切换 provider 是否可被 background 选中。
async function handleEnabledChange(value: boolean): Promise<void> {
  await updateProviderSettings({ enabled: value });
}

// API Key 输入直接写回本地设置，不在组件里额外保留第二份状态。
async function handleApiKeyChange(value: string): Promise<void> {
  await updateProviderSettings({ apiKey: value });
}

// 模型名改动只影响 background 最终请求体，不在这里做格式推断。
async function handleModelChange(value: string): Promise<void> {
  await updateProviderSettings({ model: value });
}

// 超时输入只接受数字，异常值继续交给 settings store 的归一化逻辑处理。
async function handleTimeoutChange(value: number | string | null): Promise<void> {
  if (typeof value !== 'number' || Number.isNaN(value)) return;
  await updateProviderSettings({ timeoutMs: value });
}
</script>

<template>
  <a-card class="webmd-settings-card webmd-provider-card" size="small" :bordered="false">
    <template #title>
      <div class="webmd-provider-card-head">
        <div class="webmd-provider-card-main">
          <div class="webmd-provider-card-title">{{ providerTitle }}</div>
          <div class="webmd-provider-card-copy">OpenAI-compatible 配置会保存在浏览器本地。</div>
        </div>
        <span
          class="webmd-provider-state-pill"
          :class="{ 'webmd-provider-state-pill--enabled': providerSettings.enabled }"
        >
          {{ providerSettings.enabled ? '已启用' : '未启用' }}
        </span>
      </div>
    </template>
    <a-form layout="vertical">
      <a-form-item label="启用">
        <a-switch
          class="webmd-settings-switch"
          :checked="providerSettings.enabled"
          checked-children="开"
          un-checked-children="关"
          @change="handleEnabledChange"
        />
      </a-form-item>

      <a-form-item label="API Key">
        <a-input-password
          class="webmd-settings-input"
          :value="providerSettings.apiKey"
          placeholder="仅保存在浏览器本地存储"
          @update:value="handleApiKeyChange"
        />
      </a-form-item>

      <a-form-item label="模型名">
        <a-input
          class="webmd-settings-input"
          :value="providerSettings.model"
          :placeholder="modelPlaceholder"
          @update:value="handleModelChange"
        />
      </a-form-item>

      <a-form-item label="超时（毫秒）">
        <a-input-number
          class="webmd-settings-input webmd-settings-number w-full"
          :min="1000"
          :step="1000"
          :value="providerSettings.timeoutMs"
          @change="handleTimeoutChange"
        />
      </a-form-item>
    </a-form>
  </a-card>
</template>
