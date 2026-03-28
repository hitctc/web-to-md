# 站点专用文章提取规则设计

## 背景

`web-to-md` 当前只对 `微信公众号 / 小红书 / 知乎` 做了专用站点识别与提取，其它页面统一走 generic 提取。随着支持站点扩展到技术社区、企业技术博客和海外博客，单纯依赖 generic 已无法稳定满足正文提取质量要求，尤其容易混入导航、广告、侧边栏、评论和相关推荐等噪音内容。

本设计用于把“站点专用规则 + 增强 generic 清理”收口成可持续扩展的提取体系。

## 目标

- 覆盖以下站点类别：
  - 中文技术社区与平台
  - 国内企业技术博客
  - 海外技术博客
  - 聚合类与专题类站点
- 每个站点都有明确的详情页识别规则。
- 每个站点都有专用提取规则，不再只依赖 generic。
- generic 兜底至少剔除明确、明显与文章主题无关的导航、广告、侧边栏和其它噪音区域。
- 提取结果能稳定服务于 popup 预览、Markdown 导出和 AI 润色链路。

## 非目标

- 不支持首页、列表页、标签页、作者主页、搜索页、纯评论页和纯导航页。
- 不做跨站抓取。对于聚合类站点，只提取站内正文或站内详情页内容，不自动跳转外链抓原文。
- 不重做 popup、options、background 的交互链路。
- 不改 AI provider、Markdown 润色和设置页逻辑。

## 支持范围

### 第一批：中文技术社区

- 掘金
- 博客园
- CSDN
- 思否
- InfoQ
- V2EX

### 第二批：国内企业技术博客

- 美团技术团队
- 阿里技术
- 腾讯云开发者社区
- 字节跳动技术团队
- 百度技术官方

### 第三批：海外技术博客

- Medium
- Dev.to
- Hashnode
- Stack Overflow Blog
- Google Developers Blog
- Meta Engineering
- Netflix TechBlog
- Airbnb Engineering
- Uber Engineering
- FreeCodeCamp
- GitHub Blog

### 第四批：聚合与专题站点

- 阮一峰的网络日志
- 酷壳
- Hacker News
- GitHub Pages

## 页面类型边界

统一只支持：

- 文章详情页
- 博客正文页
- 专栏正文页

统一不支持：

- 首页
- 列表页
- 标签页
- 话题页
- 搜索页
- 作者主页
- 评论汇总页
- 纯导航页

特殊边界：

- `V2EX` 只支持主题详情页，不支持节点列表、首页、成员页。
- `Hacker News` 只支持 `item?id=...` 详情讨论页中的站内内容，不跨站抓原帖。
- `GitHub Pages` 定义为“GitHub Pages 家族规则 + 增强 generic”，优先覆盖常见博客主题页面，不承诺所有自定义主题都稳定。
- `Medium / Dev.to / Hashnode` 只支持正文详情页，不支持用户主页和 topic 列表。

## 当前代码现状

当前相关入口：

- [src/services/article-extraction/detect-site.ts](/Users/tc-nihao/100-tc/700-code/100-center/web-to-md/src/services/article-extraction/detect-site.ts)
- [src/services/article-extraction/extract-article.ts](/Users/tc-nihao/100-tc/700-code/100-center/web-to-md/src/services/article-extraction/extract-article.ts)
- [src/services/article-extraction/generic-extractor.ts](/Users/tc-nihao/100-tc/700-code/100-center/web-to-md/src/services/article-extraction/generic-extractor.ts)
- [src/services/article-extraction/dom-utils.ts](/Users/tc-nihao/100-tc/700-code/100-center/web-to-md/src/services/article-extraction/dom-utils.ts)

当前限制：

- `detect-site` 只区分 `wechat / xiaohongshu / zhihu / generic`
- 专用 extractor 只有 `wechat / xiaohongshu / zhihu`
- generic 缺乏针对站点的结构化清理配置

## 设计方案

采用“站点识别层 + 站点规则层 + 执行层”的方案。

### 1. 站点识别层

保留 `detect-site.ts` 作为唯一站点识别入口，但把站点枚举从少量站点扩展为完整的已支持站点集合。

职责：

- 根据 `hostname + pathname` 识别站点
- 判断当前页面是否为支持的正文详情页
- 返回统一的 `site / pageType / adapterSupported / genericFallbackAllowed`

要求：

- 每个站点必须有明确的详情页 path 规则
- 非正文页必须尽量早地返回 `unsupported`
- popup / background 不承担站点识别逻辑

### 2. 站点规则层

新增 `site-profiles.ts`，集中声明站点专用规则。大多数站点通过 profile 描述，而不是每站单独复制一份完整 extractor。

每个 profile 至少包含：

- `id`
- `label`
- `hostMatchers`
- `pageMatchers`
- `contentSelectors`
- `titleSelectors`
- `removeSelectors`
- `preserveSelectors`
- `allowGenericFallback`

用途：

- 描述每站点的正文根选择器
- 描述该站点已知的导航、广告、侧边栏、评论、相关推荐等噪音块
- 描述需要保留的技术文章核心结构

### 3. 执行层

执行层分为两种：

- `profile-extractor.ts`
  - 用于处理大多数博客型和专栏型站点
  - 通过 profile 提取标题、正文根并执行站点专用清理
- 少量独立 extractor
  - 用于结构差异明显的站点
  - 第一轮优先考虑保留或新增独立实现的站点：
    - 微信公众号
    - 小红书
    - 知乎
    - CSDN
    - SegmentFault
    - V2EX
    - Medium
    - Hashnode
    - Hacker News

### 4. generic 兜底

generic 不再只是“尽量从 main/article 里抓内容”，而是升级为“高置信噪音剔除 + 结构化 block 构建”。

generic 适用场景：

- 已知站点允许 fallback，但专用规则没有抽到正文
- 未知站点的兜底提取

generic 清理至少包括：

- 语义标签：`nav / aside / footer`
- 高置信关键词：`sidebar / aside / nav / navbar / footer / advert / ads / banner / recommend / related / sponsor / floating / toolbox`
- 明显无关区域：
  - 目录导航
  - 相关推荐
  - 上一篇 / 下一篇
  - 登录引导
  - 分享工具条
  - 悬浮操作栏
  - 评论区
  - 打赏 / 赞助 / 关注卡片

generic 必须避免误删：

- 标题区
- 作者与时间信息
- 代码块
- 引用块
- 图片与图注
- 表格
- 列表
- 文章中的内嵌提示框

## 推荐目录调整

- [src/services/article-extraction/detect-site.ts](/Users/tc-nihao/100-tc/700-code/100-center/web-to-md/src/services/article-extraction/detect-site.ts)
- `src/services/article-extraction/site-profiles.ts`
- `src/services/article-extraction/profile-extractor.ts`
- [src/services/article-extraction/extract-article.ts](/Users/tc-nihao/100-tc/700-code/100-center/web-to-md/src/services/article-extraction/extract-article.ts)
- 继续保留和新增少量 `xxx-extractor.ts`

## 站点实现优先级

### 第一批：中文技术社区

目标：

- 建立规则体系的主干
- 先覆盖最常见、最需要专用清理的中文技术站点

建议优先级：

1. 掘金
2. 博客园
3. CSDN
4. 思否
5. InfoQ
6. V2EX

其中更可能需要独立 extractor 的站点：

- CSDN
- SegmentFault
- V2EX

### 第二批：国内企业技术博客

目标：

- 批量验证 profile 驱动是否足够支撑博客型正文提取

### 第三批：海外技术博客

目标：

- 补齐海外博客正文结构
- 为 `Medium / Hashnode` 这类结构更复杂的站点补特例

### 第四批：聚合与专题站点

目标：

- 处理 `Hacker News / GitHub Pages` 这类边界更模糊的页面
- 限制支持范围，确保不会把列表页误识别为正文页

## 测试与验收

当前仓库没有现成测试目录或测试工具，因此本轮需要补一个最小单测能力，优先覆盖内容提取链路。

### 需要补的测试能力

- 引入最小单测框架，优先建议 `Vitest`
- 新增 fixture 驱动测试
- 不引入 UI 层测试，不扩散到 popup / options

### 验收分三层

1. 页面识别正确
   - 详情页识别为支持
   - 首页、列表页、个人页、标签页识别为 `unsupported`

2. 正文提取正确
   - 能提取标题和正文主体
   - 不残留大段导航、广告、评论、热榜和侧边栏

3. Markdown 结构可用
   - 标题、段落、列表、代码块、引用、图片、表格尽量保留
   - 至少达到“可直接阅读和继续 AI 润色”的质量线

### 测试类型

- `detect-site` URL 识别测试
- extractor fixture 快照测试
- generic 清理回归测试

### 每站点最少样本

- 普通博客型站点：1 个正文页 + 1 个非正文页
- 复杂社区站点：2 个正文页 + 1 个非正文页

### 明确失败标准

- 首页或列表页被误识别为正文页
- 导航、广告、侧边栏、评论大段进入结果
- 正文只抽出标题或少量碎片
- 技术文章的代码块、列表、引用结构大面积丢失

## 改动边界

本轮允许修改：

- 文章提取服务
- 站点识别
- generic 清理
- 最小测试能力和 fixture

本轮不改：

- popup 交互结构
- options 页面结构
- background 链路
- AI provider 逻辑
- Markdown 润色工作台

## 风险与取舍

- 站点数量较多，不能一口气把所有站点都做到同等精度，需要分批交付。
- `GitHub Pages` 主题差异很大，只能覆盖常见博客主题，不能承诺全量适配。
- `Hacker News` 的价值主要在讨论页文本，不适合作为完整外链正文抓取器。
- generic 清理如果过于激进，容易误伤正文，因此只能做高置信删除，质量仍以站点 profile 为主。

## 交付建议

- 按批次提交，每批都完成：
  - 站点识别
  - profile / extractor
  - generic 清理回归
  - 对应测试
- 不建议把所有站点一次性改完再回头验证。

## 结论

本设计采用“配置驱动的站点专用规则体系 + 少量独立 extractor + 增强 generic 兜底”的方案，兼顾扩展效率、提取质量和后续维护成本。第一轮以中文技术社区为突破口，建立规则框架和测试能力，再按批次扩展到企业博客、海外博客和聚合站点。
