<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue';
import { message } from 'ant-design-vue';

import MarkdownPreviewPane from '@/components/popup/markdown-preview-pane.vue';
import { saveAiWorkbenchBridgePayload } from '@/services/markdown/ai-workbench-bridge';
import { buildMarkdown } from '@/services/markdown/build-markdown';
import { downloadMarkdownFile } from '@/services/markdown/download-markdown';
import { buildMarkdownFileName } from '@/services/markdown/file-name';
import { useSettingsStore } from '@/stores/settings-store';
import type { PopupExtractionResult, PopupResultState, PopupSiteId } from '@/types/popup';

const BRIDGE_KEY = '__WEB_TO_MD_EXTRACT__';
const settingsStore = useSettingsStore();
const isPreviewExpanded = ref(false);
const state = reactive<PopupResultState>(createInitialState());

const visibleMarkdown = computed(() => state.baseMarkdown);
const hasVisibleMarkdown = computed(() => Boolean(visibleMarkdown.value));
const isBusy = computed(() => state.status === 'extracting');

// popup 每次打开都从同一份初始态起步，避免残留上一次错误或正文内容。
function createInitialState(): PopupResultState {
  return {
    status: 'idle',
    activeTabTitle: '',
    siteName: '',
    baseMarkdown: '',
    refinedMarkdown: '',
    errorMessage: '',
  };
}

// 站点枚举只在这里转成用户可读文案，避免 UI 模板里散落分支。
function getSiteLabel(site: PopupSiteId): string {
  switch (site) {
    case 'wechat':
      return '微信公众号';
    case 'xiaohongshu':
      return '小红书';
    case 'zhihu':
      return '知乎';
    default:
      return '通用文章页';
  }
}

// 受限页面不能执行注入脚本，这里先做最小拦截，避免 scripting API 直接抛错。
function canInjectIntoPage(url: string): boolean {
  return /^https?:\/\//.test(url);
}

// 执行注入时浏览器还可能因为受限站点或权限策略拒绝，这里统一转成用户可读提示。
function getScriptInjectionErrorMessage(error: unknown): string {
  const rawMessage = error instanceof Error ? error.message : String(error ?? '');
  const normalized = rawMessage.toLowerCase();

  if (
    normalized.includes('cannot access') ||
    normalized.includes('cannot be scripted') ||
    normalized.includes('chrome web store') ||
    normalized.includes('the extensions gallery cannot be scripted') ||
    normalized.includes('missing host permission')
  ) {
    return '当前页面受浏览器限制，无法注入提取脚本。请切换到普通网页文章页后重试。';
  }

  return '当前页面注入提取脚本失败，请刷新页面后重试。';
}

// 失败结果统一在这里转成中文提示，popup 主流程只关心状态切换。
function getExtractionErrorMessage(result: Exclude<PopupExtractionResult, null>): string {
  if (result.ok) return '';

  switch (result.reason) {
    case 'unsupported':
      return '当前页面不在支持范围内，请切换到文章正文页后重试。';
    case 'empty':
      return '没有识别到可转换的正文内容。';
    case 'error':
      return `页面提取失败：${result.message}`;
  }
}

// popup 先找当前 tab，再让后续流程决定是否能执行注入和提取。
async function getActiveTab(): Promise<chrome.tabs.Tab | null> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab ?? null;
}

// 这里只负责把内容桥接脚本打到页面里，不在这里读取正文结果。
async function injectExtractionBridge(tabId: number): Promise<void> {
  if (await hasExtractionBridge(tabId)) {
    return;
  }

  await chrome.scripting.executeScript({
    target: { tabId },
    files: ['extract-page.js'],
  });
}

// executeScript 注入到同一页面上下文时会复用脚本环境，这里先探测 bridge，避免重复注入触发顶层变量重声明。
async function hasExtractionBridge(tabId: number): Promise<boolean> {
  const [probeResult] = await chrome.scripting.executeScript({
    target: { tabId },
    func: (bridgeKey: string) => {
      const bridgeOwner = window as typeof window & {
        [key: string]: { extractPage?: () => unknown } | undefined;
      };

      return typeof bridgeOwner[bridgeKey]?.extractPage === 'function';
    },
    args: [BRIDGE_KEY],
  });

  return Boolean(probeResult?.result);
}

// 第二次执行只读取页面上挂好的 bridge 结果，保持 popup 和 DOM 提取逻辑解耦。
async function readExtractionResult(tabId: number): Promise<PopupExtractionResult> {
  const [injectionResult] = await chrome.scripting.executeScript({
    target: { tabId },
    func: (bridgeKey: string) => {
      const bridgeOwner = window as typeof window & {
        [key: string]: { extractPage?: () => unknown } | undefined;
      };

      const bridge = bridgeOwner[bridgeKey];
      if (!bridge?.extractPage) {
        return null;
      }

      return bridge.extractPage() as PopupExtractionResult;
    },
    args: [BRIDGE_KEY],
  });

  return (injectionResult?.result as PopupExtractionResult | undefined) ?? null;
}

// 每次重新提取前先清掉上一次结果，避免旧正文还留在预览区误导用户。
function resetExtractionState(): void {
  isPreviewExpanded.value = false;
  state.activeTabTitle = '';
  state.siteName = '';
  state.baseMarkdown = '';
  state.refinedMarkdown = '';
  state.errorMessage = '';
}

// 全屏预览只在当前 popup 内放大展示，不打开新页面也不改正文结果。
function showFullscreenPreview(): void {
  if (!visibleMarkdown.value) return;
  isPreviewExpanded.value = true;
}

// 关闭入口统一收口，后续如果要补更多触发方式只改这里。
function hideFullscreenPreview(): void {
  isPreviewExpanded.value = false;
}

// 允许用户用 Escape 直接退出全屏，避免长文查看时还得找右上角按钮。
function handlePreviewKeydown(event: KeyboardEvent): void {
  if (event.key !== 'Escape' || !isPreviewExpanded.value) return;
  hideFullscreenPreview();
}

// 提取主流程统一处理 tab 校验、脚本注入、结果映射和最终 Markdown 组装。
async function extractCurrentPage(): Promise<void> {
  state.status = 'extracting';
  resetExtractionState();

  try {
    const tab = await getActiveTab();
    if (!tab?.id || !tab.url) {
      state.status = 'error';
      state.errorMessage = '未找到当前活动标签页。';
      return;
    }

    state.activeTabTitle = tab.title ?? 'Web To MD';

    if (!canInjectIntoPage(tab.url)) {
      state.status = 'error';
      state.errorMessage = '当前页面不支持正文提取，请切换到网页文章页后重试。';
      return;
    }

    try {
      await injectExtractionBridge(tab.id);
    } catch (error) {
      state.status = 'error';
      state.errorMessage = getScriptInjectionErrorMessage(error);
      return;
    }

    const result = await readExtractionResult(tab.id);

    if (!result) {
      state.status = 'error';
      state.errorMessage = '未识别到正文提取桥接，请刷新页面后重试。';
      return;
    }

    state.siteName = getSiteLabel(result.site);

    if (!result.ok) {
      state.status = 'error';
      state.errorMessage = getExtractionErrorMessage(result);
      return;
    }

    state.activeTabTitle = result.article.title;
    state.siteName = result.article.siteName || getSiteLabel(result.site);
    state.baseMarkdown = buildMarkdown(result.article, settingsStore.settings.markdown);
    state.status = 'ready';
  } catch (error) {
    state.status = 'error';
    state.errorMessage =
      error instanceof Error ? `当前页面提取失败：${error.message}` : '当前页面提取失败。';
  }
}

// 复制始终针对当前可见结果，后面接入 AI 后也不用改这个入口。
async function copyMarkdown(): Promise<void> {
  if (!visibleMarkdown.value) {
    message.warning('当前没有可复制的 Markdown。');
    return;
  }

  try {
    await navigator.clipboard.writeText(visibleMarkdown.value);
    message.success('Markdown 已复制。');
  } catch (error) {
    message.error(error instanceof Error ? error.message : '复制 Markdown 失败。');
  }
}

// 下载文件名统一复用设置页配置，这里只负责调下载 helper 并反馈结果。
async function downloadMarkdown(): Promise<void> {
  if (!visibleMarkdown.value) {
    message.warning('当前没有可下载的 Markdown。');
    return;
  }

  try {
    const fileName = buildMarkdownFileName(
      state.activeTabTitle || 'web-to-md',
      settingsStore.settings.markdown.fileNameTemplate,
    );
    await downloadMarkdownFile(fileName, visibleMarkdown.value);
    message.success('Markdown 下载已触发。');
  } catch (error) {
    message.error(error instanceof Error ? error.message : '下载 Markdown 失败。');
  }
}

// 设置入口统一走扩展原生 options 页，避免手拼 URL 在构建后失效。
async function openOptionsPage(): Promise<void> {
  try {
    await chrome.runtime.openOptionsPage();
  } catch (error) {
    message.error(error instanceof Error ? error.message : '打开设置页失败。');
  }
}

// popup 不再直接跑 AI，这里只桥接当前页 Markdown 到设置页工作台并跳过去。
async function openAiWorkbench(): Promise<void> {
  if (!state.baseMarkdown) {
    message.warning('请先完成正文提取。');
    return;
  }

  try {
    const saved = await saveAiWorkbenchBridgePayload({
      title: state.activeTabTitle || 'Web To MD',
      siteName: state.siteName,
      markdown: state.baseMarkdown,
      capturedAt: Date.now(),
    });

    if (!saved) {
      message.error('当前页面 Markdown 暂存失败，请稍后重试。');
      return;
    }

    await openOptionsPage();
  } catch (error) {
    message.error(error instanceof Error ? error.message : '跳转到 AI 润色工作台失败。');
  }
}

// popup 打开即初始化设置并尝试提取当前页，保证主路径是一键直达。
async function bootstrapPopup(): Promise<void> {
  await settingsStore.initSettings();
  await extractCurrentPage();
}

onMounted(() => {
  window.addEventListener('keydown', handlePreviewKeydown);
  void bootstrapPopup();
});

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handlePreviewKeydown);
});
</script>

<template>
  <main class="webmd-shell">
    <section class="webmd-popup">
      <header class="webmd-panel webmd-hero">
        <div class="webmd-hero-top">
          <div class="min-w-0 flex-1">
            <div class="webmd-hero-kicker-row">
              <p class="webmd-kicker">Web To MD</p>
              <div class="webmd-hero-top-actions">
                <a-button
                  :loading="isBusy"
                  class="webmd-hero-link-button"
                  size="small"
                  type="text"
                  @click="extractCurrentPage"
                >
                  重新提取
                </a-button>
                <a-button class="webmd-hero-link-button" size="small" type="text" @click="openOptionsPage">
                  设置
                </a-button>
              </div>
            </div>
            <h1 class="webmd-hero-title line-clamp-2">
              {{ state.activeTabTitle || '等待提取当前文章页' }}
            </h1>
            <p class="webmd-hero-meta">{{ state.siteName || '打开 popup 后会自动提取正文' }}</p>
          </div>
        </div>
      </header>

      <MarkdownPreviewPane
        :busy="isBusy"
        :can-copy="hasVisibleMarkdown"
        :can-download="hasVisibleMarkdown"
        :can-fullscreen="hasVisibleMarkdown"
        :can-refine="Boolean(state.baseMarkdown)"
        :content="visibleMarkdown"
        :error-message="state.errorMessage"
        :fullscreen="isPreviewExpanded"
        :status="state.status"
        @copy="copyMarkdown"
        @download="downloadMarkdown"
        @refine="openAiWorkbench"
        @toggle-fullscreen="isPreviewExpanded ? hideFullscreenPreview() : showFullscreenPreview()"
      />
    </section>
  </main>
</template>
