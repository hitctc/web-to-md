<script setup lang="ts">
import type { RefineMode } from '@/types/settings';
import type { PopupRefineModeOption } from '@/types/popup';

const props = defineProps<{
  modelValue: RefineMode;
  disabled?: boolean;
}>();

const emit = defineEmits<{
  'update:modelValue': [value: RefineMode];
}>();

const MODE_OPTIONS: PopupRefineModeOption[] = [
  { value: 'clean', label: '清洗整理', description: '去掉无关提示，整理标题层级和正文结构。' },
  { value: 'summary', label: '精简总结', description: '压缩成更适合快速阅读的 Markdown。' },
  { value: 'publish', label: '发布友好', description: '更适合发到 Obsidian、GitHub 或博客草稿。' },
  { value: 'faithful', label: '忠实原文', description: '尽量少改写，只做轻量规范化。' },
];

// 模式选择只负责把值抛给父层，真正的请求链路仍由 popup/background 协同完成。
function handleModeChange(value: RefineMode): void {
  emit('update:modelValue', value);
}
</script>

<template>
  <section class="webmd-panel webmd-select-card">
    <div class="mb-3 flex items-center justify-between gap-3">
      <div>
        <p class="webmd-section-title">AI 润色模式</p>
        <p class="webmd-section-copy">选择整理策略后，点击右侧按钮发给当前默认模型处理。</p>
      </div>
      <span class="webmd-status-pill">已接入</span>
    </div>

    <a-select
      :value="props.modelValue"
      :disabled="props.disabled"
      class="webmd-refine-select w-full"
      size="large"
      @update:value="handleModeChange"
    >
      <a-select-option
        v-for="option in MODE_OPTIONS"
        :key="option.value"
        :value="option.value"
      >
        <div class="webmd-refine-option">
          <span class="webmd-refine-label">{{ option.label }}</span>
          <span class="webmd-refine-desc">{{ option.description }}</span>
        </div>
      </a-select-option>
    </a-select>
  </section>
</template>
