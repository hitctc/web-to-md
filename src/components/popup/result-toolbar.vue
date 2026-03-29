<script setup lang="ts">
const props = defineProps<{
  canCopy: boolean;
  canDownload: boolean;
  canRefine: boolean;
  busy?: boolean;
}>();

const emit = defineEmits<{
  copy: [];
  download: [];
  refine: [];
}>();

// 工具栏只负责转发用户动作，具体能力是否可用由父层统一判断。
function handleCopy(): void {
  emit('copy');
}

// 下载动作和复制一样，只透传事件，不在这里耦合业务状态。
function handleDownload(): void {
  emit('download');
}

// AI 按钮和另外两个动作一样，只负责把点击事件交回父层处理。
function handleRefine(): void {
  emit('refine');
}
</script>

<template>
  <section class="webmd-panel webmd-action-wrap">
    <div class="webmd-action-grid">
      <a-button
        :disabled="!props.canCopy || props.busy"
        :class="{ 'webmd-action-button--busy': props.busy }"
        class="webmd-action-button"
        size="large"
        @click="handleCopy"
      >
        <span class="webmd-action-button__label">复制 Markdown</span>
      </a-button>
      <a-button
        :disabled="!props.canDownload || props.busy"
        :class="{ 'webmd-action-button--busy': props.busy }"
        class="webmd-action-button"
        size="large"
        @click="handleDownload"
      >
        <span class="webmd-action-button__label">下载 .md</span>
      </a-button>
      <a-button
        :disabled="!props.canRefine || props.busy"
        :class="{ 'webmd-action-button--busy': props.busy }"
        class="webmd-action-button webmd-action-button--primary"
        size="large"
        type="primary"
        @click="handleRefine"
      >
        <span class="webmd-action-button__label">AI 润色</span>
      </a-button>
    </div>
  </section>
</template>
