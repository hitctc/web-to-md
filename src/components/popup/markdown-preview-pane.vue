<script setup lang="ts">
import type { PopupStatus } from '@/types/popup';

const props = defineProps<{
  content: string;
  status: PopupStatus;
  errorMessage: string;
}>();

// 预览区标题跟状态一起切换，避免父层塞太多展示文案进来。
function getPaneTitle(status: PopupStatus): string {
  switch (status) {
    case 'extracting':
      return '正在提取正文';
    case 'refining':
      return '正在准备 AI 润色';
    case 'ready':
      return 'Markdown 预览';
    case 'error':
      return '当前无法生成结果';
    default:
      return '等待提取';
  }
}
</script>

<template>
  <section class="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-stone-200 bg-white">
    <header class="border-b border-stone-200 px-4 py-3">
      <div class="text-sm font-semibold text-stone-800">{{ getPaneTitle(props.status) }}</div>
      <div class="mt-1 text-xs text-stone-500">文本优先展示，方便直接复制到编辑器或知识库。</div>
    </header>

    <div v-if="props.status === 'extracting'" class="flex flex-1 items-center justify-center px-6 text-center text-sm text-stone-500">
      正在把当前文章整理成 Markdown，请稍候。
    </div>

    <div v-else-if="props.status === 'refining'" class="flex flex-1 items-center justify-center px-6 text-center text-sm text-stone-500">
      AI 润色入口已经预留，真实调用会在下一步接入。
    </div>

    <div v-else-if="props.status === 'error'" class="flex flex-1 items-center justify-center px-6 text-center text-sm text-rose-600">
      {{ props.errorMessage || '当前页面暂时没有可展示的 Markdown。' }}
    </div>

    <div v-else-if="!props.content" class="flex flex-1 items-center justify-center px-6 text-center text-sm text-stone-500">
      打开 popup 后会自动尝试提取当前文章页。
    </div>

    <pre v-else class="min-h-0 flex-1 overflow-auto px-4 py-4 text-xs leading-6 text-stone-700">{{ props.content }}</pre>
  </section>
</template>
