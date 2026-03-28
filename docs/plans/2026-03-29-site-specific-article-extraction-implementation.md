# Site-Specific Article Extraction Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a site-specific article extraction system that recognizes article detail pages across targeted tech sites, applies per-site extraction rules, and strips obvious non-article noise before Markdown generation.

**Architecture:** Keep `extract-page -> detect-site -> extract-article -> build-markdown` as the main runtime chain, but replace the current small hard-coded site switch with a profile-driven extraction registry plus a few custom extractors for structurally special sites. Add a minimal fixture-based test harness first, then ship the extractor changes in four batches so each batch remains reviewable and regression-safe.

**Tech Stack:** TypeScript, Vue 3, Vite, Vitest, jsdom, Chrome Extension MV3 content extraction

---

## File Map

### Create

- `docs/plans/2026-03-29-site-specific-article-extraction-implementation.md`
  - This implementation plan.
- `src/services/article-extraction/site-profiles.ts`
  - Shared site IDs, labels, URL matchers, content selectors, remove selectors, fallback flags.
- `src/services/article-extraction/profile-extractor.ts`
  - Config-driven extractor that reads a site profile and builds `ArticlePayload`.
- `src/services/article-extraction/csdn-extractor.ts`
  - Custom extractor for CSDN article pages.
- `src/services/article-extraction/segmentfault-extractor.ts`
  - Custom extractor for SegmentFault article pages.
- `src/services/article-extraction/v2ex-extractor.ts`
  - Custom extractor for V2EX topic pages.
- `src/services/article-extraction/medium-extractor.ts`
  - Custom extractor for Medium article pages.
- `src/services/article-extraction/hashnode-extractor.ts`
  - Custom extractor for Hashnode article pages.
- `src/services/article-extraction/hackernews-extractor.ts`
  - Custom extractor for Hacker News item pages.
- `src/services/article-extraction/__tests__/test-helpers.ts`
  - Fixture loader and document creation helpers.
- `src/services/article-extraction/__tests__/detect-site.spec.ts`
  - URL-level support and unsupported-page detection tests.
- `src/services/article-extraction/__tests__/generic-extractor.spec.ts`
  - Generic cleanup regression tests.
- `src/services/article-extraction/__tests__/fixtures/README.md`
  - Fixture naming and refresh rules for future contributors.
- `src/services/article-extraction/__tests__/fixtures/<site>/*.html`
  - Real-page HTML fixtures grouped by site.
- `src/services/article-extraction/__tests__/<site>-extractor.spec.ts`
  - Batch-specific extractor assertions.

### Modify

- `package.json`
  - Add `vitest` and `jsdom`, plus test scripts.
- `pnpm-lock.yaml`
  - Lock file for the new test dependencies.
- `vite.config.ts`
  - Add `test` config for Vitest.
- `src/services/article-extraction/detect-site.ts`
  - Replace the small hard-coded switch with profile-backed site detection and supported-page scoping.
- `src/services/article-extraction/extract-article.ts`
  - Route each site to either a custom extractor or the profile extractor, then decide generic fallback.
- `src/services/article-extraction/generic-extractor.ts`
  - Add a safer noise-removal pipeline and candidate-root preparation.
- `src/services/article-extraction/dom-utils.ts`
  - Add reusable DOM cloning and noise-pruning helpers while preserving article headers, code blocks, and structural content.
- `src/pages/popup-page.vue`
  - Replace the small site-name switch with shared labels from the extraction registry.
- `src/types/popup.ts`
  - Stop duplicating site unions; reuse the extraction layer’s `SupportedSite`.

### Leave Untouched

- `src/background/index.ts`
- `src/pages/options-page.vue`
- `src/components/options/external-markdown-lab.vue`
- AI provider implementations under `src/services/ai/`

## Task 1: Add a Minimal Extraction Test Harness

**Files:**
- Modify: `package.json`
- Modify: `vite.config.ts`
- Modify: `pnpm-lock.yaml`
- Create: `src/services/article-extraction/__tests__/test-helpers.ts`
- Create: `src/services/article-extraction/__tests__/detect-site.spec.ts`
- Create: `src/services/article-extraction/__tests__/fixtures/README.md`

- [ ] **Step 1: Add the test dependencies and script**

Update `package.json`:

```json
{
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "build:watch": "vite build --watch --mode development",
    "build:debug": "vite build --mode development",
    "typecheck": "vue-tsc --noEmit",
    "preview": "vite preview",
    "test:extract": "vitest run src/services/article-extraction/__tests__"
  },
  "devDependencies": {
    "@types/chrome": "^0.0.280",
    "@vitejs/plugin-vue": "^5.2.1",
    "autoprefixer": "^10.4.20",
    "jsdom": "^26.0.0",
    "postcss": "^8.4.49",
    "tailwindcss": "^3.4.17",
    "typescript": "^5.7.2",
    "vite": "^6.0.6",
    "vitest": "^2.1.9",
    "vue-tsc": "^2.1.10"
  }
}
```

- [ ] **Step 2: Install the dependencies and refresh the lock file**

Run:

```bash
pnpm add -D vitest jsdom
```

Expected: `Packages: + vitest + jsdom` and a modified `pnpm-lock.yaml`.

- [ ] **Step 3: Add Vitest configuration to Vite**

Update `vite.config.ts`:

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
    test: {
      environment: 'jsdom',
      include: ['src/services/article-extraction/__tests__/**/*.spec.ts'],
      restoreMocks: true,
      clearMocks: true,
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
          extractPage: fileURLToPath(new URL('./src/content/extract-page.ts', import.meta.url)),
        },
      },
    },
  };
});
```

- [ ] **Step 4: Add the fixture loader helper**

Create `src/services/article-extraction/__tests__/test-helpers.ts`:

```ts
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { JSDOM } from 'jsdom';

const FIXTURE_ROOT = resolve(
  process.cwd(),
  'src/services/article-extraction/__tests__/fixtures',
);

export function loadHtmlFixture(relativePath: string): string {
  return readFileSync(resolve(FIXTURE_ROOT, relativePath), 'utf8');
}

export function createDocumentFromFixture(relativePath: string, url: string): Document {
  const html = loadHtmlFixture(relativePath);
  const dom = new JSDOM(html, { url });
  return dom.window.document;
}
```

- [ ] **Step 5: Add a first smoke test and fixture rules**

Create `src/services/article-extraction/__tests__/detect-site.spec.ts`:

```ts
import { describe, expect, it } from 'vitest';

import { detectSite, detectSiteScope } from '@/services/article-extraction/detect-site';

describe('detectSite smoke coverage', () => {
  it('falls back to generic for unknown hosts', () => {
    expect(detectSite('https://example.com/post/1')).toBe('generic');
  });

  it('marks a non-article WeChat page as unsupported', () => {
    expect(detectSiteScope('https://mp.weixin.qq.com/')).toMatchObject({
      site: 'wechat',
      adapterSupported: false,
      pageType: 'unsupported',
    });
  });
});
```

Create `src/services/article-extraction/__tests__/fixtures/README.md`:

```md
# Extraction Fixtures

- Store one real saved HTML file per article detail page.
- Name each file as `<site>/<scenario>.html`.
- Keep at least one supported page and one unsupported page per site batch.
- Do not manually strip the fixture before storing it; the test should prove the extractor does the cleanup.
```

- [ ] **Step 6: Run the new smoke test**

Run:

```bash
pnpm test:extract
```

Expected: a passing smoke test run with `1 passed` or `2 passed`, proving the test harness is live.

- [ ] **Step 7: Commit**

```bash
git add package.json pnpm-lock.yaml vite.config.ts src/services/article-extraction/__tests__
git commit -m "test: add article extraction harness"
```

## Task 2: Create a Shared Site Registry and Replace Duplicated Site Typing

**Files:**
- Create: `src/services/article-extraction/site-profiles.ts`
- Modify: `src/services/article-extraction/detect-site.ts`
- Modify: `src/types/popup.ts`
- Modify: `src/pages/popup-page.vue`
- Test: `src/services/article-extraction/__tests__/detect-site.spec.ts`

- [ ] **Step 1: Add the shared site IDs, labels, and profile type**

Create `src/services/article-extraction/site-profiles.ts`:

```ts
export const SUPPORTED_SITES = [
  'wechat',
  'xiaohongshu',
  'zhihu',
  'juejin',
  'cnblogs',
  'csdn',
  'segmentfault',
  'infoq',
  'v2ex',
  'meituan',
  'alibaba-tech',
  'tencent-cloud-community',
  'bytedance-tech',
  'baidu-tech',
  'medium',
  'devto',
  'hashnode',
  'stackoverflow-blog',
  'google-developers-blog',
  'meta-engineering',
  'netflix-techblog',
  'airbnb-engineering',
  'uber-engineering',
  'freecodecamp',
  'github-blog',
  'ruanyifeng',
  'coolshell',
  'hacker-news',
  'github-pages',
  'generic',
] as const;

export type SupportedSite = (typeof SUPPORTED_SITES)[number];

export interface SiteProfile {
  id: Exclude<SupportedSite, 'generic'>;
  label: string;
  hosts: readonly string[];
  articlePathPatterns: readonly RegExp[];
  contentSelectors: readonly string[];
  titleSelectors: readonly string[];
  removeSelectors: readonly string[];
  allowGenericFallback: boolean;
  extractorKind?: 'profile' | 'custom';
}

export const SUPPORTED_SITE_LABELS: Record<SupportedSite, string> = {
  wechat: '微信公众号',
  xiaohongshu: '小红书',
  zhihu: '知乎',
  juejin: '掘金',
  cnblogs: '博客园',
  csdn: 'CSDN',
  segmentfault: '思否',
  infoq: 'InfoQ',
  v2ex: 'V2EX',
  meituan: '美团技术团队',
  'alibaba-tech': '阿里技术',
  'tencent-cloud-community': '腾讯云开发者社区',
  'bytedance-tech': '字节跳动技术团队',
  'baidu-tech': '百度技术官方',
  medium: 'Medium',
  devto: 'Dev.to',
  hashnode: 'Hashnode',
  'stackoverflow-blog': 'Stack Overflow Blog',
  'google-developers-blog': 'Google Developers Blog',
  'meta-engineering': 'Meta Engineering',
  'netflix-techblog': 'Netflix TechBlog',
  'airbnb-engineering': 'Airbnb Engineering',
  'uber-engineering': 'Uber Engineering',
  freecodecamp: 'FreeCodeCamp',
  'github-blog': 'GitHub Blog',
  ruanyifeng: '阮一峰的网络日志',
  coolshell: '酷壳',
  'hacker-news': 'Hacker News',
  'github-pages': 'GitHub Pages',
  generic: '通用文章页',
};
```

- [ ] **Step 2: Add batch-1 profile entries plus existing special sites**

Extend `site-profiles.ts` with concrete profile entries for:

- `juejin`: `juejin.cn/post/<id>`
- `cnblogs`: `www.cnblogs.com/<author>/p/<slug>.html`
- `csdn`: `blog.csdn.net/.../article/details/<id>` with `extractorKind: 'custom'`
- `segmentfault`: `segmentfault.com/a/<id>` with `extractorKind: 'custom'`
- `infoq`: `www.infoq.cn/article/<slug>`
- `v2ex`: `www.v2ex.com/t/<id>` with `extractorKind: 'custom'`

Use a concrete entry shape like:

```ts
export const SITE_PROFILES: SiteProfile[] = [
  {
    id: 'juejin',
    label: '掘金',
    hosts: ['juejin.cn'],
    articlePathPatterns: [/^\/post\/\d+/],
    contentSelectors: ['article', '.article', '.markdown-body', '.article-content'],
    titleSelectors: ['h1.article-title', 'h1'],
    removeSelectors: ['.article-banner', '.sidebar-block', '.recommended-area', '.article-suspended-panel'],
    allowGenericFallback: true,
    extractorKind: 'profile',
  },
];
```

- [ ] **Step 3: Replace hard-coded detection with registry-backed matching**

Update `src/services/article-extraction/detect-site.ts`:

```ts
import { SITE_PROFILES, type SupportedSite } from './site-profiles';

export function detectSite(url: string): SupportedSite {
  const { hostname } = new URL(url);
  const profile = SITE_PROFILES.find((candidate) =>
    candidate.hosts.some((host) => hostname === host || hostname.endsWith(`.${host}`)),
  );

  return profile?.id ?? 'generic';
}
```

And use `articlePathPatterns` inside `detectSiteScope()` so non-detail pages return:

```ts
{
  site,
  pageType: 'unsupported',
  adapterSupported: false,
  genericFallbackAllowed: false,
  unsupportedReason: `${site}-non-article-page`,
}
```

- [ ] **Step 4: Reuse the shared site type in popup state**

Update `src/types/popup.ts`:

```ts
import type { SupportedSite } from '@/services/article-extraction/site-profiles';

export type PopupSiteId = SupportedSite;
```

Update `src/pages/popup-page.vue`:

```ts
import { SUPPORTED_SITE_LABELS } from '@/services/article-extraction/site-profiles';

function getSiteLabel(site: PopupSiteId): string {
  return SUPPORTED_SITE_LABELS[site] || SUPPORTED_SITE_LABELS.generic;
}
```

- [ ] **Step 5: Add failing and passing URL recognition tests**

Expand `src/services/article-extraction/__tests__/detect-site.spec.ts`:

```ts
it.each([
  ['https://juejin.cn/post/7341111111111111111', 'juejin'],
  ['https://www.cnblogs.com/example/p/12345678.html', 'cnblogs'],
  ['https://blog.csdn.net/demo/article/details/123456789', 'csdn'],
  ['https://segmentfault.com/a/1190000040000000', 'segmentfault'],
  ['https://www.infoq.cn/article/demo-slug', 'infoq'],
  ['https://www.v2ex.com/t/1099999', 'v2ex'],
])('detects %s as %s', (url, expectedSite) => {
  expect(detectSite(url)).toBe(expectedSite);
});

it.each([
  'https://juejin.cn/',
  'https://www.cnblogs.com/',
  'https://www.v2ex.com/go/python',
])('marks %s as unsupported scope', (url) => {
  expect(detectSiteScope(url).adapterSupported).toBe(false);
});
```

- [ ] **Step 6: Run the detection tests**

Run:

```bash
pnpm exec vitest run src/services/article-extraction/__tests__/detect-site.spec.ts
```

Expected: all URL recognition cases pass and unsupported pages return `adapterSupported: false`.

- [ ] **Step 7: Commit**

```bash
git add src/services/article-extraction/site-profiles.ts src/services/article-extraction/detect-site.ts src/types/popup.ts src/pages/popup-page.vue src/services/article-extraction/__tests__/detect-site.spec.ts
git commit -m "feat: add shared article site registry"
```

## Task 3: Add Profile-Based Extraction and Safer DOM Cleanup

**Files:**
- Create: `src/services/article-extraction/profile-extractor.ts`
- Modify: `src/services/article-extraction/dom-utils.ts`
- Modify: `src/services/article-extraction/generic-extractor.ts`
- Modify: `src/services/article-extraction/extract-article.ts`
- Test: `src/services/article-extraction/__tests__/generic-extractor.spec.ts`

- [ ] **Step 1: Add DOM clone and noise-pruning helpers**

Extend `src/services/article-extraction/dom-utils.ts` with helpers like:

```ts
export function cloneElementForExtraction(element: Element): Element {
  return element.cloneNode(true) as Element;
}

export function removeNodesBySelectors(root: ParentNode, selectors: readonly string[]): void {
  for (const selector of selectors) {
    root.querySelectorAll(selector).forEach((node) => node.remove());
  }
}

export function removeNodesByKeyword(root: ParentNode, keywords: readonly string[]): void {
  const elements = Array.from(root.querySelectorAll<HTMLElement>('*'));

  for (const element of elements) {
    const marker = `${element.className} ${element.id}`.toLowerCase();
    if (keywords.some((keyword) => marker.includes(keyword))) {
      element.remove();
    }
  }
}
```

Do **not** keep the current unconditional `header` in the global noise selector. Article headers must stay available when they live inside the main content container.

- [ ] **Step 2: Build the profile extractor**

Create `src/services/article-extraction/profile-extractor.ts`:

```ts
import type { ArticlePayload } from '@/types/article';

import { buildArticleFromContainer, cloneElementForExtraction, getMetaContent, getTextContent, queryFirst, removeNodesBySelectors } from './dom-utils';
import type { SiteProfile } from './site-profiles';

export function extractProfileArticle(
  documentRef: Document,
  url: string,
  profile: SiteProfile,
): ArticlePayload | null {
  const root = queryFirst(documentRef, profile.contentSelectors);
  if (!root) return null;

  const clonedRoot = cloneElementForExtraction(root);
  removeNodesBySelectors(clonedRoot, profile.removeSelectors);

  const title =
    getTextContent(queryFirst(documentRef, profile.titleSelectors)) ||
    getMetaContent(documentRef, 'meta[property="og:title"]') ||
    documentRef.title;

  return buildArticleFromContainer(clonedRoot, {
    title,
    siteName: profile.label,
    sourceUrl: url,
  });
}
```

- [ ] **Step 3: Upgrade the generic extractor to use safer cleanup**

Update `src/services/article-extraction/generic-extractor.ts` to:

- clone each candidate root before pruning
- remove generic noise selectors and keyword-based wrappers
- keep code blocks, blockquotes, figures, headings, tables, and list containers intact

Use a concrete helper list like:

```ts
const GENERIC_REMOVE_SELECTORS = [
  'nav',
  'aside',
  'footer',
  '.advertisement',
  '.ads',
  '.related-posts',
  '.recommend',
  '.recommendations',
  '.comment-list',
  '#comments',
];

const GENERIC_NOISE_KEYWORDS = [
  'sidebar',
  'navbar',
  'footer',
  'advert',
  'banner',
  'recommend',
  'related',
  'sponsor',
  'floating',
  'comment',
];
```

- [ ] **Step 4: Route extraction through the profile/custom split**

Update `src/services/article-extraction/extract-article.ts`:

```ts
import { extractProfileArticle } from './profile-extractor';
import { getSiteProfile } from './site-profiles';

const CUSTOM_EXTRACTOR_MAP: Partial<Record<SupportedSite, ArticleExtractor>> = {
  wechat: extractWechatArticle,
  xiaohongshu: extractXiaohongshuArticle,
  zhihu: extractZhihuArticle,
  csdn: extractCsdnArticle,
  segmentfault: extractSegmentFaultArticle,
  v2ex: extractV2exArticle,
  medium: extractMediumArticle,
  hashnode: extractHashnodeArticle,
  'hacker-news': extractHackerNewsArticle,
};

const profile = getSiteProfile(scope.site);
const article =
  CUSTOM_EXTRACTOR_MAP[scope.site]?.(documentRef, url) ??
  (profile ? extractProfileArticle(documentRef, url, profile) : extractGenericArticle(documentRef, url));
```

- [ ] **Step 5: Add generic cleanup regression tests**

Create `src/services/article-extraction/__tests__/generic-extractor.spec.ts`:

```ts
import { describe, expect, it } from 'vitest';

import { extractGenericArticle } from '@/services/article-extraction/generic-extractor';

describe('extractGenericArticle noise cleanup', () => {
  it('removes nav, aside, ads, and comments', () => {
    document.body.innerHTML = `
      <main>
        <nav>顶部导航</nav>
        <article>
          <header><h1>Article Title</h1><p>作者信息</p></header>
          <p>正文第一段</p>
          <pre><code>const demo = true;</code></pre>
          <div class="recommend-card">猜你喜欢</div>
          <section id="comments">评论区</section>
        </article>
        <aside>侧边栏</aside>
      </main>
    `;

    const article = extractGenericArticle(document, 'https://example.com/post/1');
    const combined = article?.blocks.map((block) => JSON.stringify(block)).join('\n') ?? '';

    expect(combined).toContain('正文第一段');
    expect(combined).toContain('const demo = true;');
    expect(combined).not.toContain('顶部导航');
    expect(combined).not.toContain('侧边栏');
    expect(combined).not.toContain('猜你喜欢');
    expect(combined).not.toContain('评论区');
  });
});
```

- [ ] **Step 6: Run the harness and extraction regressions**

Run:

```bash
pnpm exec vitest run src/services/article-extraction/__tests__/detect-site.spec.ts src/services/article-extraction/__tests__/generic-extractor.spec.ts
```

Expected: both suites pass, and the generic suite proves the cleanup no longer drops the in-article header while still deleting noise.

- [ ] **Step 7: Commit**

```bash
git add src/services/article-extraction/profile-extractor.ts src/services/article-extraction/dom-utils.ts src/services/article-extraction/generic-extractor.ts src/services/article-extraction/extract-article.ts src/services/article-extraction/__tests__/generic-extractor.spec.ts
git commit -m "feat: add profile-based article extraction"
```

## Task 4: Ship Batch 1 Community Sites

**Files:**
- Modify: `src/services/article-extraction/site-profiles.ts`
- Create: `src/services/article-extraction/csdn-extractor.ts`
- Create: `src/services/article-extraction/segmentfault-extractor.ts`
- Create: `src/services/article-extraction/v2ex-extractor.ts`
- Create: `src/services/article-extraction/__tests__/community-extractors.spec.ts`
- Create: `src/services/article-extraction/__tests__/fixtures/juejin/article.html`
- Create: `src/services/article-extraction/__tests__/fixtures/cnblogs/article.html`
- Create: `src/services/article-extraction/__tests__/fixtures/csdn/article.html`
- Create: `src/services/article-extraction/__tests__/fixtures/segmentfault/article.html`
- Create: `src/services/article-extraction/__tests__/fixtures/infoq/article.html`
- Create: `src/services/article-extraction/__tests__/fixtures/v2ex/article.html`

- [ ] **Step 1: Add profile selectors for the simple batch-1 blog sites**

Extend `site-profiles.ts` with concrete selector sets for:

- `juejin`
- `cnblogs`
- `infoq`

For example:

```ts
{
  id: 'cnblogs',
  label: '博客园',
  hosts: ['cnblogs.com'],
  articlePathPatterns: [/^\/[^/]+\/p\/[^/]+\.html$/],
  contentSelectors: ['#cnblogs_post_body', '.postBody', 'article'],
  titleSelectors: ['#cb_post_title_url', 'h1'],
  removeSelectors: ['#sidebar_news', '#sidebar_postcategory', '#blog_post_info_block', '.postDesc'],
  allowGenericFallback: true,
  extractorKind: 'profile',
}
```

- [ ] **Step 2: Add custom extractors for CSDN, SegmentFault, and V2EX**

Create `src/services/article-extraction/csdn-extractor.ts`:

```ts
import type { ArticlePayload } from '@/types/article';

import { buildArticleFromContainer, getMetaContent, getTextContent, queryFirst } from './dom-utils';

export function extractCsdnArticle(documentRef: Document, url: string): ArticlePayload | null {
  const root = queryFirst(documentRef, [
    '#content_views',
    '.article_content',
    'main article',
  ]);

  const title =
    getTextContent(queryFirst(documentRef, ['h1.title-article', 'h1'])) ||
    getMetaContent(documentRef, 'meta[property="og:title"]') ||
    documentRef.title;

  return buildArticleFromContainer(root, {
    title,
    siteName: 'CSDN',
    sourceUrl: url,
  });
}
```

Mirror the same pattern in:

- `segmentfault-extractor.ts` using `.article-content, .article fmt, article`
- `v2ex-extractor.ts` using `.topic_content, .markdown_body, .topic_buttons ~ .cell`

- [ ] **Step 3: Add fixture-backed extraction tests for batch 1**

Create `src/services/article-extraction/__tests__/community-extractors.spec.ts`:

```ts
import { describe, expect, it } from 'vitest';

import { extractArticle } from '@/services/article-extraction/extract-article';

import { createDocumentFromFixture } from './test-helpers';

describe('community site extraction', () => {
  it.each([
    ['juejin/article.html', 'https://juejin.cn/post/7341111111111111111', '掘金'],
    ['cnblogs/article.html', 'https://www.cnblogs.com/demo/p/12345678.html', '博客园'],
    ['csdn/article.html', 'https://blog.csdn.net/demo/article/details/123456789', 'CSDN'],
    ['segmentfault/article.html', 'https://segmentfault.com/a/1190000040000000', '思否'],
    ['infoq/article.html', 'https://www.infoq.cn/article/demo-slug', 'InfoQ'],
    ['v2ex/article.html', 'https://www.v2ex.com/t/1099999', 'V2EX'],
  ])('extracts %s', (fixturePath, url, expectedSiteName) => {
    const documentRef = createDocumentFromFixture(fixturePath, url);
    const result = extractArticle(documentRef, url);

    expect(result.status).toBe('success');
    if (result.status !== 'success') return;

    expect(result.article.siteName).toBe(expectedSiteName);
    expect(result.article.title.length).toBeGreaterThan(5);
    expect(result.article.blocks.length).toBeGreaterThan(3);
  });
});
```

- [ ] **Step 4: Add noise-specific assertions for the worst offenders**

Add targeted assertions:

```ts
expect(markdownLikeText).not.toContain('相关推荐');
expect(markdownLikeText).not.toContain('热门推荐');
expect(markdownLikeText).not.toContain('评论');
```

Apply those only to fixtures where the source HTML actually contains those sections, especially `CSDN`, `SegmentFault`, and `V2EX`.

- [ ] **Step 5: Run the batch-1 suite**

Run:

```bash
pnpm exec vitest run src/services/article-extraction/__tests__/detect-site.spec.ts src/services/article-extraction/__tests__/generic-extractor.spec.ts src/services/article-extraction/__tests__/community-extractors.spec.ts
```

Expected: all batch-1 detail pages extract successfully, and list/non-detail URLs still remain unsupported.

- [ ] **Step 6: Run the repository checks**

Run:

```bash
pnpm typecheck
pnpm build
```

Expected: both commands pass; Vite chunk-size warnings are acceptable if they were already present.

- [ ] **Step 7: Commit**

```bash
git add src/services/article-extraction/site-profiles.ts src/services/article-extraction/csdn-extractor.ts src/services/article-extraction/segmentfault-extractor.ts src/services/article-extraction/v2ex-extractor.ts src/services/article-extraction/__tests__/community-extractors.spec.ts src/services/article-extraction/__tests__/fixtures
git commit -m "feat: add community site article extractors"
```

## Task 5: Ship Batch 2 Domestic Enterprise Blogs

**Files:**
- Modify: `src/services/article-extraction/site-profiles.ts`
- Create: `src/services/article-extraction/__tests__/domestic-enterprise-extractors.spec.ts`
- Create: `src/services/article-extraction/__tests__/fixtures/meituan/article.html`
- Create: `src/services/article-extraction/__tests__/fixtures/alibaba-tech/article.html`
- Create: `src/services/article-extraction/__tests__/fixtures/tencent-cloud-community/article.html`
- Create: `src/services/article-extraction/__tests__/fixtures/bytedance-tech/article.html`
- Create: `src/services/article-extraction/__tests__/fixtures/baidu-tech/article.html`

- [ ] **Step 1: Add profile entries for domestic enterprise blogs**

Extend `site-profiles.ts` with concrete host/path rules:

```ts
{
  id: 'meituan',
  label: '美团技术团队',
  hosts: ['tech.meituan.com'],
  articlePathPatterns: [/^\/\d{4}\/\d{2}\/\d{2}\/.+\.html$/],
  contentSelectors: ['article', '.post-content', '.content'],
  titleSelectors: ['h1', '.post-title'],
  removeSelectors: ['.sidebar', '.recommend', '.post-nav', '.footer-nav'],
  allowGenericFallback: true,
  extractorKind: 'profile',
}
```

Repeat for:

- `alibaba-tech`
- `tencent-cloud-community`
- `bytedance-tech`
- `baidu-tech`

- [ ] **Step 2: Add fixture-backed batch-2 tests**

Create `src/services/article-extraction/__tests__/domestic-enterprise-extractors.spec.ts`:

```ts
import { describe, expect, it } from 'vitest';

import { extractArticle } from '@/services/article-extraction/extract-article';

import { createDocumentFromFixture } from './test-helpers';

describe('domestic enterprise blog extraction', () => {
  it.each([
    ['meituan/article.html', 'https://tech.meituan.com/2024/01/18/example.html', '美团技术团队'],
    ['alibaba-tech/article.html', 'https://developer.aliyun.com/article/1234567', '阿里技术'],
    ['tencent-cloud-community/article.html', 'https://cloud.tencent.com/developer/article/1234567', '腾讯云开发者社区'],
    ['bytedance-tech/article.html', 'https://tech.bytedance.net/articles/123456', '字节跳动技术团队'],
    ['baidu-tech/article.html', 'https://developer.baidu.com/article/detail.html?id=123456', '百度技术官方'],
  ])('extracts %s', (fixturePath, url, expectedSiteName) => {
    const documentRef = createDocumentFromFixture(fixturePath, url);
    const result = extractArticle(documentRef, url);

    expect(result.status).toBe('success');
    if (result.status !== 'success') return;

    expect(result.article.siteName).toBe(expectedSiteName);
    expect(result.article.blocks.some((block) => block.type === 'paragraph')).toBe(true);
  });
});
```

- [ ] **Step 3: Add unsupported-page URL cases for enterprise hosts**

Add to `detect-site.spec.ts`:

```ts
it.each([
  'https://tech.meituan.com/',
  'https://developer.aliyun.com/',
  'https://cloud.tencent.com/developer',
])('rejects enterprise non-article page %s', (url) => {
  expect(detectSiteScope(url).adapterSupported).toBe(false);
});
```

- [ ] **Step 4: Run the batch-2 tests**

Run:

```bash
pnpm exec vitest run src/services/article-extraction/__tests__/detect-site.spec.ts src/services/article-extraction/__tests__/domestic-enterprise-extractors.spec.ts
```

Expected: all enterprise article fixtures pass and host homepages remain unsupported.

- [ ] **Step 5: Commit**

```bash
git add src/services/article-extraction/site-profiles.ts src/services/article-extraction/__tests__/domestic-enterprise-extractors.spec.ts src/services/article-extraction/__tests__/fixtures
git commit -m "feat: add domestic enterprise blog extractors"
```

## Task 6: Ship Batch 3 Overseas Blogs

**Files:**
- Modify: `src/services/article-extraction/site-profiles.ts`
- Create: `src/services/article-extraction/medium-extractor.ts`
- Create: `src/services/article-extraction/hashnode-extractor.ts`
- Create: `src/services/article-extraction/__tests__/overseas-extractors.spec.ts`
- Create: `src/services/article-extraction/__tests__/fixtures/medium/article.html`
- Create: `src/services/article-extraction/__tests__/fixtures/devto/article.html`
- Create: `src/services/article-extraction/__tests__/fixtures/hashnode/article.html`
- Create: `src/services/article-extraction/__tests__/fixtures/stackoverflow-blog/article.html`
- Create: `src/services/article-extraction/__tests__/fixtures/google-developers-blog/article.html`
- Create: `src/services/article-extraction/__tests__/fixtures/meta-engineering/article.html`
- Create: `src/services/article-extraction/__tests__/fixtures/netflix-techblog/article.html`
- Create: `src/services/article-extraction/__tests__/fixtures/airbnb-engineering/article.html`
- Create: `src/services/article-extraction/__tests__/fixtures/uber-engineering/article.html`
- Create: `src/services/article-extraction/__tests__/fixtures/freecodecamp/article.html`
- Create: `src/services/article-extraction/__tests__/fixtures/github-blog/article.html`

- [ ] **Step 1: Add profile entries for the straightforward overseas blogs**

Use `extractorKind: 'profile'` for:

- `devto`
- `stackoverflow-blog`
- `google-developers-blog`
- `meta-engineering`
- `netflix-techblog`
- `airbnb-engineering`
- `uber-engineering`
- `freecodecamp`
- `github-blog`

Example:

```ts
{
  id: 'devto',
  label: 'Dev.to',
  hosts: ['dev.to'],
  articlePathPatterns: [/^\/[^/]+\/.+/],
  contentSelectors: ['article', '.crayons-article__main', '#article-body'],
  titleSelectors: ['h1', '.crayons-article__header h1'],
  removeSelectors: ['aside', '.article-actions', '.crayons-story__bottom', '#comments'],
  allowGenericFallback: true,
  extractorKind: 'profile',
}
```

- [ ] **Step 2: Add Medium and Hashnode custom extractors**

Create `src/services/article-extraction/medium-extractor.ts` and `hashnode-extractor.ts` following the same pattern as the CSDN task, but with selectors tuned for:

- Medium: `article`, `[data-testid="storyContent"]`
- Hashnode: `.blog-content-wrapper`, `article .prose`, `.article-content`

- [ ] **Step 3: Add fixture-backed batch-3 tests**

Create `src/services/article-extraction/__tests__/overseas-extractors.spec.ts`:

```ts
import { describe, expect, it } from 'vitest';

import { extractArticle } from '@/services/article-extraction/extract-article';

import { createDocumentFromFixture } from './test-helpers';

describe('overseas blog extraction', () => {
  it.each([
    ['medium/article.html', 'https://medium.com/example/story-slug-abcdef', 'Medium'],
    ['devto/article.html', 'https://dev.to/demo/story-slug', 'Dev.to'],
    ['hashnode/article.html', 'https://blog.demo.dev/story-slug', 'Hashnode'],
    ['stackoverflow-blog/article.html', 'https://stackoverflow.blog/2024/01/01/story-slug/', 'Stack Overflow Blog'],
  ])('extracts %s', (fixturePath, url, expectedSiteName) => {
    const documentRef = createDocumentFromFixture(fixturePath, url);
    const result = extractArticle(documentRef, url);

    expect(result.status).toBe('success');
    if (result.status !== 'success') return;

    expect(result.article.siteName).toBe(expectedSiteName);
    expect(result.article.blocks.length).toBeGreaterThan(3);
  });
});
```

- [ ] **Step 4: Add unsupported profile-page cases**

Append to `detect-site.spec.ts`:

```ts
it.each([
  'https://medium.com/',
  'https://dev.to/t/javascript',
  'https://hashnode.com/',
])('rejects overseas non-article page %s', (url) => {
  expect(detectSiteScope(url).adapterSupported).toBe(false);
});
```

- [ ] **Step 5: Run the batch-3 tests and repository checks**

Run:

```bash
pnpm exec vitest run src/services/article-extraction/__tests__/detect-site.spec.ts src/services/article-extraction/__tests__/overseas-extractors.spec.ts
pnpm typecheck
pnpm build
```

Expected: the new overseas fixtures pass, and repository checks stay green.

- [ ] **Step 6: Commit**

```bash
git add src/services/article-extraction/site-profiles.ts src/services/article-extraction/medium-extractor.ts src/services/article-extraction/hashnode-extractor.ts src/services/article-extraction/__tests__/overseas-extractors.spec.ts src/services/article-extraction/__tests__/fixtures
git commit -m "feat: add overseas blog extractors"
```

## Task 7: Ship Batch 4 Special and Aggregation Sites

**Files:**
- Modify: `src/services/article-extraction/site-profiles.ts`
- Create: `src/services/article-extraction/hackernews-extractor.ts`
- Create: `src/services/article-extraction/__tests__/special-sites.spec.ts`
- Create: `src/services/article-extraction/__tests__/fixtures/ruanyifeng/article.html`
- Create: `src/services/article-extraction/__tests__/fixtures/coolshell/article.html`
- Create: `src/services/article-extraction/__tests__/fixtures/hacker-news/item.html`
- Create: `src/services/article-extraction/__tests__/fixtures/github-pages/article.html`

- [ ] **Step 1: Add the profile rules for Ruanyifeng, CoolShell, and GitHub Pages**

Use `extractorKind: 'profile'` for:

- `ruanyifeng`
- `coolshell`
- `github-pages`

Example:

```ts
{
  id: 'github-pages',
  label: 'GitHub Pages',
  hosts: ['github.io'],
  articlePathPatterns: [/^\/\d{4}\/\d{2}\/\d{2}\//, /^\/posts\//, /^\/blog\//],
  contentSelectors: ['article', '.post-content', '.entry-content', '.markdown-body'],
  titleSelectors: ['h1.post-title', 'h1'],
  removeSelectors: ['aside', '.sidebar', '.related-posts', '.post-nav', '#comments'],
  allowGenericFallback: true,
  extractorKind: 'profile',
}
```

- [ ] **Step 2: Add the Hacker News item extractor**

Create `src/services/article-extraction/hackernews-extractor.ts`:

```ts
import type { ArticlePayload } from '@/types/article';

import { buildArticleFromContainer, getTextContent, queryFirst } from './dom-utils';

export function extractHackerNewsArticle(documentRef: Document, url: string): ArticlePayload | null {
  const root = queryFirst(documentRef, ['.comment-tree', '.fatitem', 'table.itemlist']);
  const title = getTextContent(queryFirst(documentRef, ['.fatitem .titleline a', '.titleline a']));

  if (!root || !title) return null;

  return buildArticleFromContainer(root, {
    title,
    siteName: 'Hacker News',
    sourceUrl: url,
  });
}
```

Keep the scope matcher strict: only `news.ycombinator.com/item?id=<number>`.

- [ ] **Step 3: Add special-site tests**

Create `src/services/article-extraction/__tests__/special-sites.spec.ts`:

```ts
import { describe, expect, it } from 'vitest';

import { extractArticle } from '@/services/article-extraction/extract-article';

import { createDocumentFromFixture } from './test-helpers';

describe('special site extraction', () => {
  it.each([
    ['ruanyifeng/article.html', 'https://www.ruanyifeng.com/blog/2024/01/example.html', '阮一峰的网络日志'],
    ['coolshell/article.html', 'https://coolshell.cn/articles/12345.html', '酷壳'],
    ['hacker-news/item.html', 'https://news.ycombinator.com/item?id=12345678', 'Hacker News'],
    ['github-pages/article.html', 'https://demo.github.io/posts/example', 'GitHub Pages'],
  ])('extracts %s', (fixturePath, url, expectedSiteName) => {
    const documentRef = createDocumentFromFixture(fixturePath, url);
    const result = extractArticle(documentRef, url);

    expect(result.status).toBe('success');
    if (result.status !== 'success') return;

    expect(result.article.siteName).toBe(expectedSiteName);
  });
});
```

- [ ] **Step 4: Lock down unsupported-page cases for the special sites**

Add to `detect-site.spec.ts`:

```ts
it.each([
  'https://news.ycombinator.com/',
  'https://demo.github.io/',
  'https://www.ruanyifeng.com/',
])('rejects special-site non-article page %s', (url) => {
  expect(detectSiteScope(url).adapterSupported).toBe(false);
});
```

- [ ] **Step 5: Run the batch-4 suite and the full repository checks**

Run:

```bash
pnpm exec vitest run src/services/article-extraction/__tests__
pnpm typecheck
pnpm build
```

Expected: all fixture suites pass across all four batches, followed by passing typecheck and build.

- [ ] **Step 6: Commit**

```bash
git add src/services/article-extraction/site-profiles.ts src/services/article-extraction/hackernews-extractor.ts src/services/article-extraction/__tests__/special-sites.spec.ts src/services/article-extraction/__tests__/fixtures
git commit -m "feat: add special site article extractors"
```

## Task 8: Final Coverage Review and Support-Matrix Sanity Check

**Files:**
- Modify: `src/services/article-extraction/__tests__/detect-site.spec.ts`
- Modify: `src/services/article-extraction/__tests__/*-extractors.spec.ts`
- Modify: `src/services/article-extraction/__tests__/fixtures/README.md`

- [ ] **Step 1: Make sure every site from the approved spec appears in detection coverage**

Add one `detectSite()` case per supported host group, including:

```ts
const supportedUrls: Array<[string, string]> = [
  ['https://juejin.cn/post/7341111111111111111', 'juejin'],
  ['https://tech.meituan.com/2024/01/18/example.html', 'meituan'],
  ['https://medium.com/example/story-slug-abcdef', 'medium'],
  ['https://news.ycombinator.com/item?id=12345678', 'hacker-news'],
];
```

Then assert:

```ts
it.each(supportedUrls)('covers supported site %s', (url, site) => {
  expect(detectSite(url)).toBe(site);
});
```

- [ ] **Step 2: Add one unsupported-page case per site family**

Keep the unsupported cases lean but explicit:

```ts
const unsupportedUrls = [
  'https://juejin.cn/',
  'https://tech.meituan.com/',
  'https://medium.com/',
  'https://news.ycombinator.com/',
];
```

Then assert:

```ts
it.each(unsupportedUrls)('keeps %s unsupported', (url) => {
  expect(detectSiteScope(url).adapterSupported).toBe(false);
});
```

- [ ] **Step 3: Document the fixture maintenance rules**

Extend `src/services/article-extraction/__tests__/fixtures/README.md` with:

```md
## Required per batch

- One supported article fixture per site
- One unsupported-page URL assertion per site family
- Noise assertions for sites known to contain recommendations, comments, or sidebar-heavy layouts
```

- [ ] **Step 4: Run the full verification set**

Run:

```bash
pnpm exec vitest run src/services/article-extraction/__tests__
pnpm typecheck
pnpm build
```

Expected: all tests pass, followed by clean typecheck and build.

- [ ] **Step 5: Commit**

```bash
git add src/services/article-extraction/__tests__
git commit -m "test: lock down article extraction support matrix"
```

## Self-Review

### Spec coverage

- Site-specific recognition rules: covered by Tasks 2, 4, 5, 6, and 7.
- Per-site extraction rules: covered by Tasks 3 through 7.
- Generic cleanup for nav, ads, sidebars, and unrelated blocks: covered by Task 3.
- Strict detail-page-only support boundary: covered by Tasks 2 and 8.
- Regression-safe rollout in the recommended batch order: covered by Tasks 4 through 8.

### Placeholder scan

- No `TODO`, `TBD`, or “implement later” placeholders remain.
- Every task lists concrete file paths, commands, and expected outcomes.

### Type consistency

- `SupportedSite` is owned by `site-profiles.ts` and reused by popup typing.
- Extraction routing uses a shared custom/profile split.
- Test suites all execute through `extractArticle()` rather than duplicating extraction logic per suite.

## Execution Handoff

Plan saved to `docs/plans/2026-03-29-site-specific-article-extraction-implementation.md`.

Two execution options:

1. Subagent-Driven (recommended) - I dispatch a fresh subagent per task, review between tasks, fast iteration
2. Inline Execution - Execute tasks in this session using executing-plans, batch execution with checkpoints

Choose one approach before implementation starts.
