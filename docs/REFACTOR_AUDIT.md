# WebDoc 2.0 — 初始审计与重构路线图

> 分支：`refactor/full-stack-cleanup`  
> 基线：本分支创建时的 `main` HEAD（尚未修改应用代码）  
> 审计方式：GitHub 仓库静态审查；本阶段未安装依赖、未运行构建或浏览器测试。  
> 状态：第一阶段审计记录。以下是代码证据支持的发现，不代表尚未执行的测试结果。

## 1. 重构目标与不可破坏的行为

### 目标
- 全站作者内容统一为 MDX：文章与 About 页面都使用 `.mdx`。
- 删除重复实现、无调用代码和历史兼容层，但以功能证据决定删除，不以文件数量为目标。
- 建立 Graceful Build：轻微格式问题自动规范化或警告；真正影响内容完整性、路由唯一性或页面可生成性的错误必须阻止发布。
- 建立自动化测试与可复现的 CI。
- 保持 Pages CMS 的中文编辑体验，并保护未显式配置的 Frontmatter 字段。

### 明确保留
- 根路径文章与多级 slug（例如 `/hello`、`/update/123`）。
- 无尾斜杠 URL 与 Astro `build.format: 'file'`。
- `redirectFrom` 旧链接跳转及中文标签旧链接兼容。
- 中文标签到英文/拼音短链接的规则。
- Pages CMS 一键触发 Cloudflare Deploy Hook 的发布方式，除非替代方案经过等价验证。
- Pagefind 搜索、日期筛选、RSS、Sitemap、robots.txt。
- 当前 UI、主题切换、轻微惯性滚动、自定义鼠标指针、代码块复制/折叠/字体缩放等刻意保留的交互。
- 现有 MDX 组件和文章内容，不静默丢弃任何文章或资源。

## 2. 仓库基线

- 仓库文件数：递归 Git tree 返回 407 个文件。
- 文章集合：5 个 `.mdx` 文件、1 个 `.md` 文件（`src/content/blog/hello.md`）。
- 单页内容：`src/content/pages/about.md`，当前仍为 Markdown。
- `src/content.config.ts` 的 blog 与 pages loader 都接受 `*.{md,mdx}`。
- `.pages.yml` 目前有两个重复文章集合（MD 与 MDX），About 单页仍使用 `.md`。
- `package.json` 未定义 `test` 脚本；本次递归文件清单中未发现 Vitest/Jest/Playwright 配置或测试目录。需要在本地完整检出后再做最终确认。
- 本阶段只做了静态审查，未运行 Node/Astro 构建，因此不报告“构建通过”。

## 3. 已确认的问题与风险

### P0 — 构建成功不应掩盖文章渲染失败
**位置：** `src/pages/[...id].astro`

文章调用 `render(post)` 时捕获异常，并仅渲染 `ArticleRenderError`。这种设计可能让 Astro 仍生成一个错误占位页，而不是让构建明确失败。对发布系统而言，静默发布缺正文的文章比构建失败更危险。

**建议：** 在生产构建中把 MDX 编译/渲染失败作为致命错误；开发环境可以保留友好错误页。增加回归测试，确保坏 MDX 不会进入可发布产物。

### P1 — 图片变体缓存可能复用过期文件
**位置：** `scripts/image-variants.mjs`

脚本计算了源文件 hash 并把缓存放入 `.image-cache/<path>-<hash>/`，但如果目标 `<name>-<width>.webp` 已存在，就先行跳过，没有验证该目标对应的源 hash。因此源图替换但文件名不变时，旧变体可能继续留在 `public/images` 并被复用。

另外，所有图片通过一个 `Promise.all(files.map(...))` 同时处理，没有并发上限；Sharp 缺失时退出码为 0，单张失败也只 warning。

**建议：** 使用内容 hash（文件内容，而非仅 mtime/size）标记变体；缓存命中后原子写入目标；限制并发；区分可选跳过与失败；将汇总结果传给构建报告。

### P1 — 构建脚本没有检查图片处理子进程结果
**位置：** `scripts/build.mjs`

第一步调用图片变体脚本后直接打印输出，没有检查 `result.error` 或 `result.status`。后续 Astro 检查和构建有检查退出码，但图片处理阶段的失败可能被忽略。

**建议：** 所有子步骤统一使用有类型的结果对象和明确策略；非关键图片优化失败可以警告继续，但引用资源缺失、输出不完整等情况必须按策略失败。不能把“图片优化失败”与“网站关键图片不存在”混为一谈。

### P1 — 内容资源检查过于脆弱且把所有缺失都视为致命
**位置：** `scripts/check-content.mjs`

当前检查通过正则扫描 Markdown/MDX 行，只覆盖少量图片/HTML 属性写法；对 JSX 表达式、相对资源、复杂属性、组件封装等写法覆盖有限。它把所有匹配到但不存在的 `/images`、`/files` 资源都作为失败退出，没有区分关键下载链接、装饰性图片或可降级资源。

**建议：** 使用 MDX AST/统一解析器提取引用；输出文件、行列和资源类型；引入可配置严重级别。装饰性图片可 warning 并使用占位图，明确标记为必需的下载资源或关键内容资源仍应阻止发布。禁止静默忽略。

### P1 — RSS 内容渲染路径没有跟随 MDX 统一
**位置：** `src/pages/rss.xml.ts`

文章正文被单独交给 `remarkParse` → `remarkRehype` 处理，而不是复用 Astro 的 MDX 编译结果。MDX JSX 组件、表达式和自定义组件在 RSS 中可能无法按预期渲染。RSS 图片地址也有一套独立的 glob 路径转换逻辑。

**建议：** 设计一个统一的纯文本/安全 HTML 摘要策略：支持标准 Markdown；对 MDX 组件提供明确降级规则（提取文本、忽略交互外壳或输出链接），并测试组件、图片、公式和代码块。不要直接把任意 JSX 原样注入 RSS。

### P1 — slug 保留路由规则只写在说明中，校验不完整
**位置：** `.pages.yml`、`src/content.config.ts`、`src/pages/[...id].astro`

CMS 描述提示不要使用 `blog/about/archives/tags/search` 等保留首段，但正则和 Zod schema 没有统一执行这条规则。重复 slug 在动态路由生成时才被检测。

**建议：** 抽出单一 slug 规则模块，校验语法、保留路径、规范化后的重复项，并给出文章文件定位。注意把合法历史 slug 列入回归用例。

### P2 — Pages CMS 的内容模型重复
**位置：** `.pages.yml`

`posts` 与 `posts-mdx` 集合字段大量重复，正文格式也都配置为 `markdown`。About 文件仍为 `about.md`，正文也是 Markdown 编辑器。

**建议：** 迁移所有内容文件到 MDX 后只保留一个文章集合，filename 使用 `{fields.slug}.mdx`，编辑器格式使用 MDX；About 改为 `about.mdx`。迁移前核对字段默认值和未配置字段，配置 merge/字段白名单策略，确保 CMS 保存不会丢失 `updatedDate`、`heroImage`、`language`、`comment` 等已有字段。

### P2 — CI 目前主要是手动触发
**位置：** `.github/workflows/pages-cms-check.yml`、`.github/workflows/pages-cms-deploy.yml`

两个 workflow 只声明 `workflow_dispatch`。检查流程运行资源检查与 build，但没有独立测试套件；部署 workflow 只调用 Cloudflare Deploy Hook。

**建议：** 增加 PR 自动检查和分层 CI；PR 阶段执行格式、类型、单元、集成与构建测试；正式部署仍保持现有 Cloudflare Hook 流程，并确保只有验证成功后才能触发。权限遵循最小化原则。

### P2 — 项目脚本缺少一致的质量入口
**位置：** `package.json`

存在 `format`、`lint`、`check`、`build` 等脚本，但没有 `test`、`test:unit`、`test:e2e`。另有 `yijiansilian` 这种个人化命令，执行顺序包含自动格式化与 lint --fix，不适合作为稳定 CI 接口。

**建议：** 建立清晰、非破坏性的标准命令：`format:check`、`lint`、`typecheck`、`test`、`test:integration`、`build`。自动修复命令与验证命令分离。

### P3 — 内容数据读取存在重复实现
**位置：** `src/utils/blog.ts`、`src/integrations/redirects.ts`、`src/pages/rss.xml.ts`

博客查询、Frontmatter 解析、slug 规范化、资源解析分别由不同模块处理。重定向集成自行读取 YAML Frontmatter，内容集合又由 Astro loader 解析，存在规则漂移风险。

**建议：** 让 Astro content collection 成为内容事实来源；建立可复用的纯函数层（slug、路由冲突、redirect、RSS 适配），减少对 Frontmatter 的二次解析。Astro 集成生命周期限制需要先验证，不应盲目在 build hook 中调用运行时 collection API。

## 4. 建议实施顺序

### 阶段 A — 测试与基线
1. 本地检出分支并执行 `npm ci`、现有 `npm run check`、`npm run build`。
2. 记录当前页面路由、内容条目、标签、重定向、RSS、Pagefind 索引与关键 UI 行为。
3. 引入测试框架和基线测试，不先重写功能。

### 阶段 B — 统一内容系统
1. 将 `hello.md` → `hello.mdx`，保持 Frontmatter 和正文不变。
2. 将 `about.md` → `about.mdx`，并同步所有读取路径。
3. 更新 Pages CMS：单一文章集合、MDX 编辑器、About MDX。
4. 验证 CMS 字段合并策略，防止未知字段丢失。
5. 删除双格式兼容逻辑前，确认仓库中已无业务 Markdown 文件（下载目录中的 `.md` 文件不属于内容集合，不删除）。

### 阶段 C — Graceful Build
1. 建立统一诊断模型：`fatal`、`error`、`warning`、`fixed`。
2. 对安全且无歧义的格式问题做非破坏性规范化；原始 CMS 文件不自动改写。
3. 解析 MDX AST 检查资源、组件和链接。
4. 让关键内容编译失败阻止发布；允许明确标记为可降级的装饰资源 warning。
5. 输出机器可读 JSON 与人类可读中文报告。

### 阶段 D — 图片、RSS、路由与重定向
1. 修复图片 hash 缓存、并发和失败传播。
2. 统一 slug/保留路由/重复检查。
3. RSS 使用专门的 MDX 降级渲染策略。
4. 测试旧文章 URL、标签旧 URL、Cloudflare `_redirects` 和静态跳转页。

### 阶段 E — 前端性能与清理
1. 建立 Lighthouse/Playwright 基线。
2. 按 bundle 分析删除未使用依赖与客户端脚本。
3. 保留用户明确要求的 UI 与交互，逐项回归。
4. 只有在依赖图和测试证明无用后才删除文件/依赖。

### 阶段 F — 发布验收
- 单元测试、集成测试、浏览器测试、构建测试全部通过。
- 文章数、slug、重定向、标签、RSS 条目与基线对比无意外损失。
- Pages CMS 编辑/保存测试确认 Frontmatter 不丢字段。
- Cloudflare Pages 预览部署验证通过。
- 创建 Draft PR，等待项目 Owner 审查；不自动合并 main。

## 5. 本阶段限制与待验证项

- 当前 GitHub 工具可创建分支并读取仓库；尚未在云端执行 Node 构建或浏览器测试。
- 静态审查不能证明某组件未被运行时动态引用；删除前必须做全仓引用搜索和测试。
- Pages CMS 的 `settings.content.merge` 具体配置语义需要依据当前 Pages CMS schema/官方文档验证后再改，不能凭猜测写入。
- Codex Cloud 与当前 GitHub connector 是不同执行环境；本审计提交只通过当前 GitHub API 完成。
- @dsh / DeepSeek Harness 作为 AI 辅助开发工具写入协作说明，不冒充 GitHub 用户或提交身份。

## 6. 本阶段结论

优先处理的不是大规模删除 UI，而是内容格式统一、构建错误语义、图片缓存可靠性、RSS 对 MDX 的支持和自动化测试基础。完成这些基础设施后，再进行有测试保护的前端依赖与组件精简，风险最低，也最符合“激进删代码、全面测试、保留刻意设计”的要求。
