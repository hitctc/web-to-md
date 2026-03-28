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
  <section class="rounded-2xl border border-stone-200 bg-white/90 p-3">
    <div class="mb-2 flex items-center justify-between gap-2">
      <div>
        <p class="text-xs font-semibold uppercase tracking-[0.2em] text-stone-500">AI 润色模式</p>
        <p class="text-xs text-stone-500">选择整理策略后，点击右侧按钮发给当前默认模型处理。</p>
      </div>
      <span class="rounded-full bg-emerald-50 px-2 py-1 text-[11px] text-emerald-700">已接入</span>
    </div>

    <a-select
      :value="props.modelValue"
      :disabled="props.disabled"
      class="w-full"
      size="large"
      @update:value="handleModeChange"
    >
      <a-select-option
        v-for="option in MODE_OPTIONS"
        :key="option.value"
        :value="option.value"
      >
        <div class="flex flex-col">
          <span class="text-sm font-medium text-stone-800">{{ option.label }}</span>
          <span class="text-xs text-stone-500">{{ option.description }}</span>
        </div>
      </a-select-option>
    </a-select>
  </section>
</template>
