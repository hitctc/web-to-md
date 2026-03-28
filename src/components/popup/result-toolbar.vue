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

// AI 按钮先保留入口，父层决定当前是提示“即将接入”还是以后接真实调用。
function handleRefine(): void {
  emit('refine');
}
</script>

<template>
  <section class="grid grid-cols-3 gap-2">
    <a-button :disabled="!props.canCopy || props.busy" size="large" @click="handleCopy">
      复制 Markdown
    </a-button>
    <a-button :disabled="!props.canDownload || props.busy" size="large" @click="handleDownload">
      下载 .md
    </a-button>
    <a-button :disabled="!props.canRefine || props.busy" size="large" type="primary" ghost @click="handleRefine">
      AI 润色
    </a-button>
  </section>
</template>
