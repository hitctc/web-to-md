# Web To MD Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild the current repository on top of the `bookmarks-tab-cards` scaffold and ship a Chrome extension that extracts the active article page into Markdown, supports copy/download, and optionally refines the Markdown through Kimi, MiniMax, or DeepSeek.

**Architecture:** Reuse the existing Vue 3 + Vite extension shell, but replace the old new-tab bookmark domain with a popup-first tool flow. Article extraction runs inside a dedicated content script that listens for popup messages, while AI requests stay in the background service worker and settings live in an options page.

**Tech Stack:** Vue 3, TypeScript, Vite, Pinia, Ant Design Vue, Tailwind CSS, Chrome Extension Manifest V3

---

## Constraints And Verification Rules

- Current repo has no automated test harness, and the copied project rules discourage adding new dependencies without explicit approval.
- Use the smallest available verification at each step: `pnpm typecheck`, `pnpm build`, and manual extension smoke checks against real pages.
- Keep the migration incremental: copy the source scaffold first, then swap the extension shell, then add article extraction, Markdown rendering, and AI refinement.
- Do not copy `.git`, `node_modules`, `dist`, `.codex`, or `.cursor` from the source project.

## Planned File Structure

### Keep Or Repurpose

- `package.json`
- `pnpm-lock.yaml`
- `vite.config.ts`
- `index.html`
- `public/manifest.json`
- `src/main.ts`
- `src/App.vue`
- `src/styles/main.css`
- `src/constants/storage-keys.ts`
- `src/services/storage-service.ts`
- `src/stores/settings-store.ts`
- `src/types/settings.ts`
- `src/utils/logger.ts`

### Create

- `options.html`
- `src/options-main.ts`
- `src/background/index.ts`
- `src/content/extract-page.ts`
- `src/services/article-extraction/dom-utils.ts`
- `src/services/article-extraction/detect-site.ts`
- `src/services/article-extraction/extract-article.ts`
- `src/services/article-extraction/generic-extractor.ts`
- `src/services/article-extraction/wechat-extractor.ts`
- `src/services/article-extraction/xiaohongshu-extractor.ts`
- `src/services/article-extraction/zhihu-extractor.ts`
- `src/services/markdown/build-markdown.ts`
- `src/services/markdown/download-markdown.ts`
- `src/services/markdown/file-name.ts`
- `src/services/ai/build-refine-prompt.ts`
- `src/services/ai/provider-registry.ts`
- `src/services/ai/providers/kimi.ts`
- `src/services/ai/providers/minimax.ts`
- `src/services/ai/providers/deepseek.ts`
- `src/pages/popup-page.vue`
- `src/pages/options-page.vue`
- `src/components/popup/result-toolbar.vue`
- `src/components/popup/markdown-preview-pane.vue`
- `src/components/popup/refine-mode-select.vue`
- `src/components/options/provider-settings-form.vue`
- `src/types/article.ts`
- `src/types/ai.ts`
- `src/types/popup.ts`

### Delete After Migration

- `src/router/index.ts`
- `src/pages/newtab-page.vue`
- `src/stores/bookmarks-store.ts`
- `src/services/bookmarks-service.ts`
- `src/services/bookmarks-search.ts`
- `src/services/mock-bookmarks.ts`
- `src/services/bookmark-preview-service.ts`
- `src/types/bookmarks.ts`
- `src/components/bookmarks/`
- `src/components/navigation/`
- `src/components/settings/`

## Task 1: Copy The Source Scaffold Into The Current Repo

**Files:**
- Create: `.gitignore`
- Create: `AGENTS.md`
- Create: `package.json`
- Create: `pnpm-lock.yaml`
- Create: `index.html`
- Create: `postcss.config.cjs`
- Create: `tailwind.config.cjs`
- Create: `tsconfig.json`
- Create: `tsconfig.node.json`
- Create: `vite.config.ts`
- Create: `public/manifest.json`
- Create: `src/**`
- Create: `prd.md`
- Create: `test.html`
- Modify: `README.md`

- [ ] **Step 1: Copy the source scaffold into the repo, excluding only tool and build artifacts**

```bash
rsync -a \
  --exclude '.git' \
  --exclude 'node_modules' \
  --exclude 'dist' \
  --exclude '.codex' \
  --exclude '.cursor' \
  /Users/tc-nihao/100-tc/700-code/100-center/bookmarks-tab-cards/ \
  /Users/tc-nihao/100-tc/700-code/100-center/web-to-md/
```

This task intentionally imports the old bookmark-domain files as part of the scaffold baseline. They remain in the repo for the next migration tasks and will be replaced or removed in later tasks.

- [ ] **Step 2: Replace the placeholder README with a migration note before touching code**

```md
# Web To MD

Chrome extension project for converting article pages into Markdown. This repo starts from the `bookmarks-tab-cards` scaffold and will replace the old new-tab bookmark flow with a popup-based article extraction workflow.
```

- [ ] **Step 3: Install dependencies and confirm the copied scaffold still builds before refactoring**

Run: `pnpm install`

Run: `pnpm typecheck`

Expected: `vue-tsc --noEmit` exits with code `0`

Run: `pnpm build`

Expected: Vite completes a production build and emits `dist/`

- [ ] **Step 4: Commit the imported scaffold as its own checkpoint**

```bash
git add .
git commit -m "chore: import bookmarks extension scaffold"
```

## Task 2: Replace The Extension Shell With Popup, Options, Background, And Injected Extraction Entry

**Files:**
- Modify: `public/manifest.json`
- Modify: `vite.config.ts`
- Modify: `index.html`
- Modify: `src/main.ts`
- Modify: `src/App.vue`
- Create: `options.html`
- Create: `src/options-main.ts`
- Create: `src/background/index.ts`
- Create: `src/content/extract-page.ts`
- Delete: `src/router/index.ts`
- Delete: `src/pages/newtab-page.vue`

- [ ] **Step 1: Rewrite the manifest for a tool-style extension instead of a new-tab override**

```json
{
  "manifest_version": 3,
  "name": "Web To MD",
  "version": "0.1.0",
  "description": "将当前网页文章提取并转换为 Markdown，支持 AI 润色。",
  "permissions": ["storage", "downloads", "activeTab"],
  "host_permissions": [
    "https://api.moonshot.cn/*",
    "https://api.minimaxi.com/*",
    "https://api.deepseek.com/*"
  ],
  "content_scripts": [
    {
      "matches": ["http://*/*", "https://*/*"],
      "js": ["content.js"],
      "run_at": "document_idle"
    }
  ],
  "action": {
    "default_title": "Web To MD",
    "default_popup": "index.html"
  },
  "background": {
    "service_worker": "background.js",
    "type": "module"
  },
  "options_page": "options.html"
}
```

- [ ] **Step 2: Update the Vite build to emit stable entry file names for the extension runtime files**

```ts
import { fileURLToPath, URL } from 'node:url';
import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vite';

export default defineConfig(({ mode }) => {
  const isDevelopmentBuild = mode !== 'production';

  return {
    base: './',
    plugins: [vue()],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    build: {
      outDir: 'dist',
      emptyOutDir: true,
      target: 'es2020',
      sourcemap: isDevelopmentBuild,
      minify: isDevelopmentBuild ? false : 'esbuild',
      rollupOptions: {
        input: {
          popup: fileURLToPath(new URL('./index.html', import.meta.url)),
          options: fileURLToPath(new URL('./options.html', import.meta.url)),
          background: fileURLToPath(new URL('./src/background/index.ts', import.meta.url)),
          content: fileURLToPath(new URL('./src/content/extract-page.ts', import.meta.url)),
        },
        output: {
          entryFileNames(chunkInfo) {
            if (chunkInfo.name === 'background') return 'background.js';
            if (chunkInfo.name === 'content') return 'content.js';
            return 'assets/[name]-[hash].js';
          },
          chunkFileNames: 'assets/[name]-[hash].js',
          assetFileNames: 'assets/[name]-[hash][extname]',
        },
      },
    },
  };
});
```

- [ ] **Step 3: Replace the router-based app shell with a popup mount and an options mount**

```ts
// src/main.ts
import { createPinia } from 'pinia';
import { createApp } from 'vue';
import App from './App.vue';
import 'ant-design-vue/dist/reset.css';
import './styles/main.css';

createApp(App).use(createPinia()).mount('#app');
```

```ts
// src/options-main.ts
import { createPinia } from 'pinia';
import { createApp } from 'vue';
import OptionsPage from './pages/options-page.vue';
import 'ant-design-vue/dist/reset.css';
import './styles/main.css';

createApp(OptionsPage).use(createPinia()).mount('#app');
```

```vue
<!-- src/App.vue -->
<template>
  <PopupPage />
</template>

<script setup lang="ts">
import PopupPage from '@/pages/popup-page.vue';
</script>
```

- [ ] **Step 4: Add minimal runtime stubs so the extension loads before the business logic exists**

```ts
// src/background/index.ts
chrome.runtime.onInstalled.addListener(() => {
  console.info('[web-to-md] background ready');
});
```

```ts
// src/content/extract-page.ts
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type !== 'extract-page') return;

  sendResponse({
    title: document.title,
    url: location.href,
    html: document.body?.innerHTML ?? '',
  });
});
```

- [ ] **Step 5: Run the shell validation**

Run: `pnpm typecheck`

Expected: exits with code `0`

Run: `pnpm build`

Expected: `dist/background.js`, `dist/content.js`, `dist/index.html`, and `dist/options.html` all exist

- [ ] **Step 6: Commit the shell replacement**

```bash
git add public/manifest.json vite.config.ts index.html options.html src/main.ts src/App.vue src/options-main.ts src/background/index.ts src/content/extract-page.ts
git commit -m "feat: switch extension shell to popup workflow"
```

## Task 3: Repurpose Shared Types, Storage, And Settings For The New Domain

**Files:**
- Modify: `src/constants/storage-keys.ts`
- Modify: `src/services/storage-service.ts`
- Modify: `src/stores/settings-store.ts`
- Modify: `src/types/settings.ts`
- Create: `src/types/article.ts`
- Create: `src/types/ai.ts`
- Create: `src/types/popup.ts`

- [ ] **Step 1: Replace the old bookmark-centric storage keys with extension settings keys**

```ts
export const STORAGE_KEYS = {
  settings: 'web-to-md:settings',
  lastResult: 'web-to-md:last-result',
} as const;
```

- [ ] **Step 2: Define the new settings and payload contracts before wiring UI**

```ts
// src/types/settings.ts
export type ProviderId = 'kimi' | 'minimax' | 'deepseek';
export type RefineMode = 'clean' | 'summary' | 'publish' | 'faithful';
export type OrderedListMarker = 'dot' | 'paren';
export type BulletListMarker = '-' | '*' | '+';

export interface ProviderSettings {
  enabled: boolean;
  apiKey: string;
  model: string;
  timeoutMs: number;
}

export interface MarkdownSettings {
  orderedListMarker: OrderedListMarker;
  bulletListMarker: BulletListMarker;
  headingStyle: 'atx';
  includeCodeFenceLanguage: boolean;
  fileNameTemplate: 'title' | 'date-title';
}

export interface UserSettings {
  schemaVersion: 1;
  defaultProvider: ProviderId;
  defaultRefineMode: RefineMode;
  providers: Record<ProviderId, ProviderSettings>;
  markdown: MarkdownSettings;
}
```

```ts
// src/types/article.ts
export type ArticleBlock =
  | { type: 'heading'; level: 1 | 2 | 3 | 4 | 5 | 6; text: string }
  | { type: 'paragraph'; text: string }
  | { type: 'ordered-list'; items: string[] }
  | { type: 'unordered-list'; items: string[] }
  | { type: 'quote'; text: string }
  | { type: 'code'; code: string; language?: string }
  | { type: 'image'; alt: string; src: string }
  | { type: 'divider' };

export interface ArticlePayload {
  title: string;
  author?: string;
  publishedAt?: string;
  siteName: string;
  sourceUrl: string;
  excerpt?: string;
  blocks: ArticleBlock[];
}
```

- [ ] **Step 3: Rebuild the settings store around these defaults and explicit validation**

```ts
const DEFAULT_SETTINGS: UserSettings = {
  schemaVersion: 1,
  defaultProvider: 'deepseek',
  defaultRefineMode: 'clean',
  providers: {
    kimi: { enabled: false, apiKey: '', model: '', timeoutMs: 60000 },
    minimax: { enabled: false, apiKey: '', model: '', timeoutMs: 60000 },
    deepseek: { enabled: false, apiKey: '', model: '', timeoutMs: 60000 },
  },
  markdown: {
    orderedListMarker: 'dot',
    bulletListMarker: '-',
    headingStyle: 'atx',
    includeCodeFenceLanguage: true,
    fileNameTemplate: 'date-title',
  },
};
```

- [ ] **Step 4: Keep storage service generic and explicit about fallback behavior**

```ts
export async function readFromStorage<T>(key: string, fallback: T): Promise<T> {
  try {
    if (chrome?.storage?.local) {
      const result = await chrome.storage.local.get(key);
      return (result[key] as T | undefined) ?? fallback;
    }
  } catch (error) {
    console.error('[web-to-md] storage read failed', error);
  }

  const raw = localStorage.getItem(key);
  return raw ? (JSON.parse(raw) as T) : fallback;
}
```

- [ ] **Step 5: Run a targeted validation for types and store initialization**

Run: `pnpm typecheck`

Expected: the new `UserSettings`, `ArticlePayload`, and storage helpers compile cleanly with no `any` leaks

- [ ] **Step 6: Commit the shared-domain contracts**

```bash
git add src/constants/storage-keys.ts src/services/storage-service.ts src/stores/settings-store.ts src/types/settings.ts src/types/article.ts src/types/ai.ts src/types/popup.ts
git commit -m "feat: add shared types and settings for web-to-md"
```

## Task 4: Build The Article Extraction Pipeline With Generic Fallback And Three Site Adapters

**Files:**
- Create: `src/services/article-extraction/dom-utils.ts`
- Create: `src/services/article-extraction/detect-site.ts`
- Create: `src/services/article-extraction/extract-article.ts`
- Create: `src/services/article-extraction/generic-extractor.ts`
- Create: `src/services/article-extraction/wechat-extractor.ts`
- Create: `src/services/article-extraction/xiaohongshu-extractor.ts`
- Create: `src/services/article-extraction/zhihu-extractor.ts`
- Modify: `src/content/extract-page.ts`
- Modify: `src/types/article.ts`

- [ ] **Step 1: Centralize site detection so popup logic never branches on hostnames**

```ts
export type SupportedSite = 'wechat' | 'xiaohongshu' | 'zhihu' | 'generic';

export function detectSite(url: string): SupportedSite {
  const host = new URL(url).hostname;
  if (host.endsWith('mp.weixin.qq.com')) return 'wechat';
  if (host.endsWith('xiaohongshu.com')) return 'xiaohongshu';
  if (host.endsWith('zhihu.com')) return 'zhihu';
  return 'generic';
}
```

- [ ] **Step 2: Add reusable DOM helpers for trimming noise and collecting readable text**

```ts
export function getTextContent(element: Element | null | undefined): string {
  return (element?.textContent ?? '').replace(/\s+/g, ' ').trim();
}

export function queryAll(root: ParentNode, selectors: string[]): Element[] {
  return selectors.flatMap((selector) => Array.from(root.querySelectorAll(selector)));
}
```

- [ ] **Step 3: Implement the generic extractor first as the fallback contract**

```ts
export function extractGenericArticle(documentRef: Document, url: string): ArticlePayload | null {
  const articleRoot =
    documentRef.querySelector('article') ??
    documentRef.querySelector('main') ??
    documentRef.body;

  const title = getTextContent(documentRef.querySelector('h1')) || documentRef.title;
  const paragraphs = queryAll(articleRoot, ['p'])
    .map((node) => getTextContent(node))
    .filter(Boolean);

  if (!title || paragraphs.length === 0) return null;

  return {
    title,
    siteName: new URL(url).hostname,
    sourceUrl: url,
    blocks: paragraphs.map((text) => ({ type: 'paragraph', text })),
  };
}
```

- [ ] **Step 4: Add site-specific adapters that only override what the generic extractor misses**

```ts
export function extractWechatArticle(documentRef: Document, url: string): ArticlePayload | null {
  const title = getTextContent(documentRef.querySelector('#activity-name')) || documentRef.title;
  const author = getTextContent(documentRef.querySelector('#js_name'));
  const root = documentRef.querySelector('#js_content');
  return buildArticleFromContainer(root, {
    title,
    author,
    siteName: '微信公众号',
    sourceUrl: url,
  });
}
```

```ts
export function extractZhihuArticle(documentRef: Document, url: string): ArticlePayload | null {
  const title = getTextContent(documentRef.querySelector('h1')) || documentRef.title;
  const author = getTextContent(documentRef.querySelector('[data-testid=\"author-name\"]'));
  const root = documentRef.querySelector('.RichContent-inner');
  return buildArticleFromContainer(root, {
    title,
    author,
    siteName: '知乎',
    sourceUrl: url,
  });
}
```

- [ ] **Step 5: Wire the content script entry so popup can request extracted payloads by message**

```ts
import { detectSite } from '@/services/article-extraction/detect-site';
import { extractArticle } from '@/services/article-extraction/extract-article';

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type !== 'extract-page') return;

  sendResponse(extractArticle(document, location.href, detectSite(location.href)));
});
```

- [ ] **Step 6: Validate extraction against real pages in Chrome**

Run: `pnpm build`

Expected: build succeeds

Manual check:
- Load the unpacked extension from `dist/`
- Open one WeChat article, one Zhihu article, one Xiaohongshu article, and one generic blog post
- From DevTools console on the popup page, confirm the injected extraction returns a non-null payload with `title`, `siteName`, and non-empty `blocks`

- [ ] **Step 7: Commit the extraction pipeline**

```bash
git add src/services/article-extraction src/content/extract-page.ts src/types/article.ts
git commit -m "feat: add article extraction pipeline"
```

## Task 5: Implement Markdown Rendering, File Naming, And Download Helpers

**Files:**
- Create: `src/services/markdown/build-markdown.ts`
- Create: `src/services/markdown/download-markdown.ts`
- Create: `src/services/markdown/file-name.ts`
- Modify: `src/types/article.ts`
- Modify: `src/types/settings.ts`

- [ ] **Step 1: Convert article blocks into Markdown using the user-configured list markers**

```ts
export function renderBlock(block: ArticleBlock, settings: MarkdownSettings): string {
  switch (block.type) {
    case 'heading':
      return `${'#'.repeat(block.level)} ${block.text}`;
    case 'paragraph':
      return block.text;
    case 'ordered-list':
      return block.items
        .map((item, index) => `${index + 1}${settings.orderedListMarker === 'dot' ? '.' : ')'} ${item}`)
        .join('\n');
    case 'unordered-list':
      return block.items.map((item) => `${settings.bulletListMarker} ${item}`).join('\n');
    case 'quote':
      return `> ${block.text}`;
    case 'code':
      return settings.includeCodeFenceLanguage && block.language
        ? `\`\`\`${block.language}\n${block.code}\n\`\`\``
        : `\`\`\`\n${block.code}\n\`\`\``;
    case 'image':
      return `![${block.alt}](${block.src})`;
    case 'divider':
      return '---';
  }
}
```

- [ ] **Step 2: Build the final document wrapper with source metadata**

```ts
export function buildMarkdown(article: ArticlePayload, settings: MarkdownSettings): string {
  const metaLines = [
    `- 来源：${article.siteName}`,
    article.author ? `- 作者：${article.author}` : '',
    article.publishedAt ? `- 发布时间：${article.publishedAt}` : '',
    `- 原文链接：${article.sourceUrl}`,
  ].filter(Boolean);

  return [`# ${article.title}`, metaLines.join('\n'), article.blocks.map((block) => renderBlock(block, settings)).join('\n\n')]
    .filter(Boolean)
    .join('\n\n');
}
```

- [ ] **Step 3: Derive a stable file name from the chosen template**

```ts
export function buildMarkdownFileName(title: string, template: 'title' | 'date-title'): string {
  const safeTitle = title.replace(/[\\/:*?\"<>|]/g, '-').trim() || 'untitled';
  const datePrefix = new Date().toISOString().slice(0, 10);
  return template === 'date-title' ? `${datePrefix}-${safeTitle}.md` : `${safeTitle}.md`;
}
```

- [ ] **Step 4: Implement download through the extension downloads API instead of DOM hacks**

```ts
export async function downloadMarkdownFile(fileName: string, content: string): Promise<void> {
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  try {
    await chrome.downloads.download({
      url,
      filename: fileName,
      saveAs: true,
      conflictAction: 'uniquify',
    });
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
```

- [ ] **Step 5: Validate the renderer locally before wiring UI**

Run: `pnpm typecheck`

Expected: renderer helpers compile cleanly

Manual check:
- Create a temporary `ArticlePayload` in the popup page
- Confirm ordered lists render as `1.` or `1)` according to settings
- Confirm unordered lists render as `-`, `*`, or `+`

- [ ] **Step 6: Commit the Markdown pipeline**

```bash
git add src/services/markdown src/types/article.ts src/types/settings.ts
git commit -m "feat: add markdown rendering pipeline"
```

## Task 6: Build The Popup Experience For Extract, Preview, Copy, And Download

**Files:**
- Create: `src/pages/popup-page.vue`
- Create: `src/components/popup/result-toolbar.vue`
- Create: `src/components/popup/markdown-preview-pane.vue`
- Create: `src/components/popup/refine-mode-select.vue`
- Modify: `src/App.vue`
- Modify: `src/main.ts`
- Modify: `src/types/popup.ts`

- [ ] **Step 1: Define popup view state explicitly before building the template**

```ts
export interface PopupResultState {
  status: 'idle' | 'extracting' | 'ready' | 'refining' | 'error';
  activeTabTitle: string;
  siteName: string;
  baseMarkdown: string;
  refinedMarkdown: string;
  errorMessage: string;
}
```

- [ ] **Step 2: Implement the extraction flow with `chrome.tabs.query` + `chrome.tabs.sendMessage`**

```ts
async function extractCurrentPage() {
  state.status = 'extracting';
  state.errorMessage = '';

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab.id || !tab.url) {
    state.status = 'error';
    state.errorMessage = '未找到当前活动标签页';
    return;
  }

  const result = await chrome.tabs.sendMessage(tab.id, { type: 'extract-page' });

  if (!result) {
    state.status = 'error';
    state.errorMessage = '未识别到可转换的正文内容';
    return;
  }

  const markdown = buildMarkdown(result, settingsStore.settings.markdown);
  state.status = 'ready';
  state.activeTabTitle = result.title;
  state.siteName = result.siteName;
  state.baseMarkdown = markdown;
}
```

- [ ] **Step 3: Add copy and download actions that always operate on the currently visible result**

```ts
const visibleMarkdown = computed(() => state.refinedMarkdown || state.baseMarkdown);

async function copyMarkdown() {
  await navigator.clipboard.writeText(visibleMarkdown.value);
  message.success('Markdown 已复制');
}

async function downloadMarkdown() {
  const fileName = buildMarkdownFileName(state.activeTabTitle, settingsStore.settings.markdown.fileNameTemplate);
  await downloadMarkdownFile(fileName, visibleMarkdown.value);
}
```

- [ ] **Step 4: Keep the popup UI intentionally simple and text-first**

```vue
<template>
  <section class="flex h-[600px] w-[420px] flex-col gap-3 p-3">
    <header class="flex items-start justify-between gap-2">
      <div>
        <div class="text-sm font-semibold">{{ state.activeTabTitle || 'Web To MD' }}</div>
        <div class="text-xs text-slate-500">{{ state.siteName || '等待提取' }}</div>
      </div>
      <a-button size="small" @click="extractCurrentPage">重新提取</a-button>
    </header>

    <RefineModeSelect v-model="selectedMode" />
    <ResultToolbar @copy="copyMarkdown" @download="downloadMarkdown" @refine="refineMarkdown" />
    <MarkdownPreviewPane :content="visibleMarkdown" :status="state.status" :error-message="state.errorMessage" />
  </section>
</template>
```

- [ ] **Step 5: Run popup smoke verification in the unpacked extension**

Run: `pnpm build`

Expected: build succeeds

Manual check:
- Click the extension icon on a supported article page
- Popup auto-runs extraction
- `复制 Markdown` copies the visible text
- `下载 .md` opens the save dialog with a sensible file name

- [ ] **Step 6: Commit the popup workflow**

```bash
git add src/pages/popup-page.vue src/components/popup src/App.vue src/main.ts src/types/popup.ts
git commit -m "feat: add popup markdown workflow"
```

## Task 7: Build The Options Page And The AI Refinement Pipeline

**Files:**
- Create: `src/pages/options-page.vue`
- Create: `src/components/options/provider-settings-form.vue`
- Create: `src/services/ai/build-refine-prompt.ts`
- Create: `src/services/ai/provider-registry.ts`
- Create: `src/services/ai/providers/kimi.ts`
- Create: `src/services/ai/providers/minimax.ts`
- Create: `src/services/ai/providers/deepseek.ts`
- Modify: `src/background/index.ts`
- Modify: `src/stores/settings-store.ts`
- Modify: `src/types/ai.ts`

- [ ] **Step 1: Define a provider-agnostic request contract for background refinement**

```ts
export interface RefineMarkdownRequest {
  provider: ProviderId;
  mode: RefineMode;
  markdown: string;
}

export interface RefineMarkdownResponse {
  ok: boolean;
  content: string;
  errorMessage?: string;
}
```

- [ ] **Step 2: Build prompts from the four approved modes instead of exposing free-form prompt editing**

```ts
export function buildRefinePrompt(mode: RefineMode, markdown: string): string {
  const instructions = {
    clean: '清洗无关提示、整理标题层级、保留原文事实，不要凭空补充内容。',
    summary: '输出精简总结版本，保留关键信息，适合快速阅读。',
    publish: '整理为适合发布到 Obsidian、GitHub 或博客草稿的 Markdown。',
    faithful: '尽量忠实原文，只做 Markdown 规范化和轻度清洗。',
  }[mode];

  return `${instructions}\n\n以下是待处理的 Markdown：\n\n${markdown}`;
}
```

- [ ] **Step 3: Implement each provider adapter with its official base URL and a plain fetch wrapper**

```ts
// src/services/ai/providers/deepseek.ts
export async function refineWithDeepSeek(input: RefineMarkdownInput): Promise<string> {
  const response = await fetch('https://api.deepseek.com/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${input.apiKey}`,
    },
    body: JSON.stringify({
      model: input.model,
      messages: [
        { role: 'system', content: 'You rewrite Markdown documents.' },
        { role: 'user', content: input.prompt },
      ],
    }),
  });

  const payload = await response.json();
  return payload.choices?.[0]?.message?.content ?? '';
}
```

```ts
// src/services/ai/providers/kimi.ts
export async function refineWithKimi(input: RefineMarkdownInput): Promise<string> {
  const response = await fetch('https://api.moonshot.cn/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${input.apiKey}`,
    },
    body: JSON.stringify({
      model: input.model,
      messages: [
        { role: 'system', content: 'You rewrite Markdown documents.' },
        { role: 'user', content: input.prompt },
      ],
    }),
  });

  const payload = await response.json();
  return payload.choices?.[0]?.message?.content ?? '';
}
```

```ts
// src/services/ai/providers/minimax.ts
export async function refineWithMiniMax(input: RefineMarkdownInput): Promise<string> {
  const response = await fetch('https://api.minimaxi.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${input.apiKey}`,
    },
    body: JSON.stringify({
      model: input.model,
      messages: [
        { role: 'system', content: 'You rewrite Markdown documents.' },
        { role: 'user', content: input.prompt },
      ],
    }),
  });

  const payload = await response.json();
  return payload.choices?.[0]?.message?.content ?? '';
}
```

- [ ] **Step 4: Route popup refinement requests through the background worker**

```ts
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type !== 'refine-markdown') return;

  void (async () => {
    const settings = await loadSettings();
    const providerConfig = settings.providers[message.payload.provider];
    if (!providerConfig.enabled || !providerConfig.apiKey || !providerConfig.model) {
      sendResponse({ ok: false, content: '', errorMessage: '当前模型尚未完成配置' });
      return;
    }

    try {
      const content = await refineMarkdown({
        provider: message.payload.provider,
        apiKey: providerConfig.apiKey,
        model: providerConfig.model,
        prompt: buildRefinePrompt(message.payload.mode, message.payload.markdown),
      });
      sendResponse({ ok: true, content });
    } catch (error) {
      sendResponse({ ok: false, content: '', errorMessage: error instanceof Error ? error.message : 'AI 调用失败' });
    }
  })();

  return true;
});
```

- [ ] **Step 5: Build the options page around the existing settings store instead of custom storage code**

```vue
<template>
  <section class="mx-auto max-w-3xl space-y-6 p-6">
    <a-card title="模型设置">
      <ProviderSettingsForm provider-id="kimi" />
      <ProviderSettingsForm provider-id="minimax" class="mt-4" />
      <ProviderSettingsForm provider-id="deepseek" class="mt-4" />
    </a-card>

    <a-card title="Markdown 设置">
      <a-select v-model:value="settingsStore.settings.markdown.orderedListMarker" :options="orderedOptions" />
      <a-select v-model:value="settingsStore.settings.markdown.bulletListMarker" :options="bulletOptions" class="mt-3" />
      <a-switch v-model:checked="settingsStore.settings.markdown.includeCodeFenceLanguage" class="mt-3" />
    </a-card>
  </section>
</template>
```

- [ ] **Step 6: Verify the AI path with one configured provider and one unconfigured provider**

Run: `pnpm build`

Expected: build succeeds

Manual check:
- In `options.html`, save a DeepSeek or Kimi or MiniMax key + model name
- In the popup, click `AI 润色` on a page with valid base Markdown
- Confirm success path returns refined Markdown
- Disable the provider and confirm the popup shows the configuration error while preserving base Markdown

- [ ] **Step 7: Commit the settings and AI pipeline**

```bash
git add src/pages/options-page.vue src/components/options src/services/ai src/background/index.ts src/stores/settings-store.ts src/types/ai.ts
git commit -m "feat: add options page and ai refinement pipeline"
```

## Task 8: Remove Bookmark-Specific Leftovers, Update Project Docs, And Run Final Verification

**Files:**
- Delete: `src/stores/bookmarks-store.ts`
- Delete: `src/services/bookmarks-service.ts`
- Delete: `src/services/bookmarks-search.ts`
- Delete: `src/services/mock-bookmarks.ts`
- Delete: `src/services/bookmark-preview-service.ts`
- Delete: `src/types/bookmarks.ts`
- Delete: `src/components/bookmarks/`
- Delete: `src/components/navigation/`
- Delete: `src/components/settings/`
- Modify: `AGENTS.md`
- Modify: `README.md`

- [ ] **Step 1: Remove dead bookmark-domain files only after popup/options/background are working**

```bash
rm -rf \
  src/stores/bookmarks-store.ts \
  src/services/bookmarks-service.ts \
  src/services/bookmarks-search.ts \
  src/services/mock-bookmarks.ts \
  src/services/bookmark-preview-service.ts \
  src/types/bookmarks.ts \
  src/components/bookmarks \
  src/components/navigation \
  src/components/settings
```

- [ ] **Step 2: Rewrite `AGENTS.md` so future work follows the new project structure**

```md
## 项目速览
- 技术栈：Vue 3 + TypeScript + Vite + Pinia + Ant Design Vue + Tailwind CSS
- 入口：popup (`src/main.ts`)、options (`src/options-main.ts`)、background (`src/background/index.ts`)
- 核心链路：页面提取 -> 统一文章结构 -> Markdown 渲染 -> 可选 AI 润色

## 开发规范与协作要点
- 页面提取逻辑统一放在 `src/services/article-extraction`
- Markdown 生成逻辑统一放在 `src/services/markdown`
- 厂商差异统一放在 `src/services/ai/providers`
- popup 和 options 只负责交互，不直接写 DOM 抽取和网络请求细节
```

- [ ] **Step 3: Rewrite the README around installation, unpacked loading, and supported sites**

```text
## 功能
- 提取当前文章页为 Markdown
- 支持微信公众号 / 小红书 / 知乎 / 通用文章页
- 支持复制、下载 `.md`
- 支持 Kimi / MiniMax / DeepSeek 的可选 AI 润色

## 开发
pnpm install
pnpm typecheck
pnpm build
```

- [ ] **Step 4: Run the final verification matrix**

Run: `pnpm typecheck`

Expected: exits with code `0`

Run: `pnpm build`

Expected: exits with code `0`

Manual matrix:
- WeChat article: base Markdown works
- Zhihu article: base Markdown works
- Xiaohongshu article: base Markdown works
- Generic technical blog: fallback extractor works
- Copy works
- Download works
- Provider not configured: clear error
- Provider configured: AI refinement succeeds
- Markdown settings change affects new output

- [ ] **Step 5: Commit the cleanup and docs update**

```bash
git add AGENTS.md README.md public/manifest.json vite.config.ts src
git commit -m "feat: finalize web-to-md extension migration"
```

## Self-Review Checklist

### Spec Coverage

- Popup-first extension flow: covered by Tasks 2 and 6
- Local extraction before AI: covered by Tasks 4, 5, and 6
- Supported sites `微信公众号 / 小红书 / 知乎 + 通用兜底`: covered by Task 4
- Copy + download: covered by Task 6 and Task 5
- Markdown configuration: covered by Tasks 3, 5, and 7
- AI providers `Kimi / MiniMax / DeepSeek`: covered by Task 7
- Options page for settings: covered by Task 7
- Cleanup of old bookmark domain and docs: covered by Task 8

### Placeholder Scan

- No unresolved placeholder markers remain
- Each task includes exact file paths, concrete commands, and concrete code signatures

### Type Consistency

- `ProviderId` is consistently `kimi | minimax | deepseek`
- `RefineMode` is consistently `clean | summary | publish | faithful`
- `ArticlePayload` remains the extraction-to-markdown contract throughout the plan
