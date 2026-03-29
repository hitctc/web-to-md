<script setup lang="ts">
import {
  CopyOutlined,
  DownloadOutlined,
  FullscreenExitOutlined,
  FullscreenOutlined,
  ThunderboltOutlined,
} from '@ant-design/icons-vue';

import type { PopupStatus } from '@/types/popup';

const props = defineProps<{
  content: string;
  status: PopupStatus;
  errorMessage: string;
  canCopy?: boolean;
  canDownload?: boolean;
  canRefine?: boolean;
  canFullscreen?: boolean;
  busy?: boolean;
  fullscreen?: boolean;
}>();

const emit = defineEmits<{
  copy: [];
  download: [];
  refine: [];
  toggleFullscreen: [];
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

// 不同状态需要不同的辅助说明，这里统一收口避免模板里堆条件判断。
function getPaneDescription(
  status: PopupStatus,
  hasContent: boolean,
): string {
  switch (status) {
    case 'extracting':
      return '正在读取当前页面的正文结构，并整理为 Markdown。';
    case 'refining':
      return '正在把基础 Markdown 发送给模型处理，请稍候。';
    case 'ready':
      return hasContent
        ? '可以直接复制、下载，或跳到设置页继续做 AI 润色。'
        : '打开 popup 后会自动尝试提取当前文章页。';
    case 'error':
      return '请检查当前页面是否为可访问的文章正文页，或稍后重试。';
    default:
      return '打开 popup 后会自动尝试提取当前文章页。';
  }
}

// 中央状态块只显示最关键一句，减少用户在等待和失败时的阅读负担。
function getStateHint(status: PopupStatus): string {
  switch (status) {
    case 'extracting':
      return '正在把当前文章整理成 Markdown，请稍候。';
    case 'refining':
      return '正在调用模型生成润色结果，请稍候。';
    case 'error':
      return '当前页面暂时没有可展示的 Markdown。';
    default:
      return '打开 popup 后会自动尝试提取当前文章页。';
  }
}

// 全屏按钮只转发交互，不在预览组件里持有展开状态。
function handleToggleFullscreen(): void {
  emit('toggleFullscreen');
}

// 全屏复制继续走父层已有逻辑，这里只提供额外入口。
function handleCopy(): void {
  emit('copy');
}

// 下载动作和复制一样，保持由父层统一处理真正的文件导出。
function handleDownload(): void {
  emit('download');
}

// popup 里的 AI 入口现在只负责跳转到设置页工作台，真正的模型调用不在这里发生。
function handleRefine(): void {
  emit('refine');
}
</script>

<template>
  <section
    class="webmd-panel webmd-preview-card"
    :class="{ 'webmd-preview-card--fullscreen': props.fullscreen }"
  >
    <header class="webmd-preview-header">
      <div class="webmd-preview-head-row">
        <div class="webmd-preview-title-group">
          <div class="webmd-preview-title">{{ getPaneTitle(props.status) }}</div>
          <div class="webmd-preview-caption">
            {{ getPaneDescription(props.status, Boolean(props.content)) }}
          </div>
        </div>
      </div>

      <div class="webmd-preview-actions">
        <a-button
          :disabled="!props.canCopy || props.busy"
          :class="{ 'webmd-preview-action-button--busy': props.busy }"
          class="webmd-preview-action-button"
          size="small"
          @click="handleCopy"
        >
          <CopyOutlined class="webmd-preview-action-button__icon" />
          <span class="webmd-preview-action-button__label">复制</span>
        </a-button>

        <a-button
          :disabled="!props.canDownload || props.busy"
          :class="{ 'webmd-preview-action-button--busy': props.busy }"
          class="webmd-preview-action-button"
          size="small"
          @click="handleDownload"
        >
          <DownloadOutlined class="webmd-preview-action-button__icon" />
          <span class="webmd-preview-action-button__label">下载</span>
        </a-button>

        <a-button
          :disabled="!props.canRefine || props.busy"
          :class="{ 'webmd-preview-action-button--busy': props.busy }"
          class="webmd-preview-action-button webmd-preview-action-button--primary"
          size="small"
          type="primary"
          @click="handleRefine"
        >
          <ThunderboltOutlined class="webmd-preview-action-button__icon" />
          <span class="webmd-preview-action-button__label">去 AI 润色</span>
        </a-button>

        <a-button
          :disabled="!props.canFullscreen"
          :class="{ 'webmd-preview-action-button--exit': props.fullscreen }"
          class="webmd-preview-action-button"
          size="small"
          @click="handleToggleFullscreen"
        >
          <component
            :is="props.fullscreen ? FullscreenExitOutlined : FullscreenOutlined"
            class="webmd-preview-action-button__icon"
          />
          <span class="webmd-preview-action-button__label">
            {{ props.fullscreen ? '退出全屏' : '全屏' }}
          </span>
        </a-button>
      </div>
    </header>

    <div v-if="props.status === 'extracting'" class="webmd-preview-state">
      <div class="webmd-preview-state-stack">
        <div class="webmd-preview-loader" aria-hidden="true"></div>
        <div class="webmd-preview-state-title">{{ getStateHint(props.status) }}</div>
      </div>
    </div>

    <div v-else-if="props.status === 'refining'" class="webmd-preview-state">
      <div class="webmd-preview-state-stack">
        <div class="webmd-preview-loader webmd-preview-loader--accent" aria-hidden="true"></div>
        <div class="webmd-preview-state-title">{{ getStateHint(props.status) }}</div>
      </div>
    </div>

    <div v-else-if="props.status === 'error'" class="webmd-preview-state webmd-preview-error">
      <div class="webmd-preview-state-stack">
        <div class="webmd-preview-state-title">
          {{ props.errorMessage || getStateHint(props.status) }}
        </div>
        <div class="webmd-preview-state-note">支持的页面里，普通网页文章页、微信公众号、小红书和知乎文章页优先成功。</div>
      </div>
    </div>

    <div v-else-if="!props.content" class="webmd-preview-state">
      <div class="webmd-preview-state-stack">
        <div class="webmd-preview-state-title">{{ getStateHint(props.status) }}</div>
        <div class="webmd-preview-state-note">如果当前页不可访问，可以切到普通网页正文页后重新提取。</div>
      </div>
    </div>

    <pre v-else class="webmd-preview-text">{{ props.content }}</pre>
  </section>
</template>
