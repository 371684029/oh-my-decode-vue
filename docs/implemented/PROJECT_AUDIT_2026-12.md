# 项目通读审计与架构评价（2026-12）

| 属性 | 内容 |
|------|------|
| 类别 | implemented（知识档案 / 审计复盘） |
| 状态 | **已归档**（基线 `v2.11.0`） |
| 版本 | v2.11.0 |
| 范围 | 绿线 C01–C07、M01–M10、S01–S05 |
| 关联 | [spec-red-green-lines.md](../spec-red-green-lines.md)、[CORE_DEBT_ROUNDS.md](./CORE_DEBT_ROUNDS.md)、[2.12.0_PLAN.md](../roadmap/2.12.0_PLAN.md)、[2.13.0_PLAN.md](../roadmap/2.13.0_PLAN.md) |

> **一句话**：基于 `v2.11.0` 实际源码与配置通读形成的量化快照、项目评价、规范-代码漂移清单与改进路线，供后续维护排期与 PR 评审引用。

---

## 目录

1. [项目量化快照](#1-项目量化快照)
2. [项目评价（核心亮点）](#2-项目评价核心亮点)
3. [问题与规范-代码漂移清单](#3-问题与规范-代码漂移清单)
4. [文件体量红线观察（M03）](#4-文件体量红线观察m03)
5. [优化建议与版本承接](#5-优化建议与版本承接)
6. [修订记录](#6-修订记录)

---

## 1. 项目量化快照

统计口径：仅扫描 `frontend/src`、`backend/src`、`shared/src`，排除 `*.test.ts` 与 `*.d.ts`。

| 指标 | 实测值 | 对应基线 / 结论 |
|------|--------|-----------------|
| 当前版本 | `v2.11.0` | `2.x` 维护收口期 |
| 生产源码行数 | **13,205** 行 | 结构精炼，职责边界清晰 |
| 测试源码行数 | **6,336** 行（**40** 个 `.test.ts`） | 测试/代码比约 **1:2** |
| 超 400 行文件数 | **0** | 满足 M03（但 3 个核心文件已贴边） |
| `eval(` / `new Function(` 命中（生产） | **0** 处 | 满足 R04 / S01 |
| `as any` / `catch (err: any)` 命中（生产） | **0** 处 | 满足 M01 / v2.8 收口标准 |
| `TODO` / `FIXME` / `HACK` 残留 | **0** 条 | 工程卫生良好 |
| `dompurify` 源码引用 | **0** 处 | ⚠️ 与 S03 / README 口径不一致 |

---

## 2. 项目评价（核心亮点）

| 维度 | 评价 |
|------|------|
| **产品定位与范围纪律** | 北极星极度清晰（JSON 桥梁 + 可运行 + 可往返）；通过红绿线、冻结线与 PR 五问把范围约束变成可执行治理规则，有效避免了低代码项目常见的失控膨胀。 |
| **技术差异化闭环** | 同时打通多目标出码（Vue SFC / Web Component / 独立 HTML / JSONL 语料）、自我循环物料（`@lowcode-material` 自描述导出与再导入）、黑盒契约与不可变版本管理（草稿 / 发布 / 锁定 / 升级 / 回滚 / 差异 / fork）。 |
| **安全与容错基线** | 写操作串行队列 + 临时文件原子重命名 + 多代备份轮转 + `PATCH` 乐观并发（`baseVersion` → `409`）；自研递归下降表达式解析器禁用原型链敏感属性；`API_KEY` 使用 SHA-256 + `timingSafeEqual` 并清洗 `x-operator`。 |
| **代码可维护性** | `@lowcode/shared` 统一 `jsonPatch` 与 `shortHash` 单一实现源；三轮 16 项债务收口完成（见 [CORE_DEBT_ROUNDS.md](./CORE_DEBT_ROUNDS.md)）；ESLint 保持 0 error / 0 warning。 |

---

## 3. 问题与规范-代码漂移清单

| ID | 优先级 | 问题摘要 | 事实落点 | 风险说明 | 承接版本 |
|----|--------|----------|----------|----------|----------|
| **A01** | **P0** | `DOMPurify` 已安装但未接入 | `frontend/package.json`、`frontend/src/utils/customHtmlDocument.ts` | 文档/S03 宣称已接入，实际仅走正则 `replace` 剥离 `<script>` 与 `on*=`；虽有 `sandbox="allow-scripts"`（无 `allow-same-origin`）强隔离，但仍存在绕过与误判风险。 | [2.12.0](../roadmap/2.12.0_PLAN.md) |
| **A02** | **P0** | 远期建议文档示例触碰 R04 红线 | `docs/roadmap/ARCH_RECOMMENDATIONS.md` | §5.1B 在“避免危险 `eval()`”标题下给出 `new Function(...)` 示例代码，易误导后续贡献者。 | 本次文档修订已同步修正（记入 2.12.0） |
| **A03** | **P0** | CI / 锁文件 / `engines.node` 口径不一致 | `.github/workflows/ci.yml`、根目录 `package.json`、`README.md` | CI 使用 `npm ci` + `cache: npm`，但仓库无 `package-lock.json`（原依赖 `bun.lock`）；README 宣称配置 `engines.node >=20`，实际根 `package.json` 缺失该字段。 | [2.12.0](../roadmap/2.12.0_PLAN.md) |
| **A04** | **P0** | E2E 硬编码旧后端端口 | `frontend/e2e/designer.spec.ts` L187 | 固定探测 `http://localhost:3001/health`，在单端口 `3000` 模式下会导致“保存后删除”用例被误跳过。 | [2.12.0](../roadmap/2.12.0_PLAN.md) |
| **A05** | **P1** | 页面 Schema 校验缺嵌套深度上限与递归类型收窄 | `backend/src/validation/schemaValidation.ts` | `materialValidation.ts` 已限制 `maxDepth <= 5`，但 `pageSchemaValidator` 无深度限制，且 `componentNodeSchema` 仍标为 `z.ZodType<any>`。 | [2.13.0](../roadmap/2.13.0_PLAN.md) |
| **A06** | **P1** | SSRF 防护存在 TS / 字符串模板双份实现 | `frontend/src/utils/dataSource.ts` | `isBlockedFetchHost` 与导出代码嵌入的 `FETCH_CHECKED_SOURCE` 双份维护，缺乏同源一致性矩阵测试，后续易漂移。 | [2.13.0](../roadmap/2.13.0_PLAN.md) |
| **A07** | **P1** | `@lowcode/shared` 在 Node 22 原生 CJS 下运行路径脆弱 | `shared/package.json`、`shared/src/index.ts` | 出口直指 `.ts` 且 `export * from './jsonPatch'` 无扩展名，`tsc` 产物 `backend/dist/server.js` 无法直接被 `node` 加载（报 `ERR_MODULE_NOT_FOUND`），当前依赖 `tsx` 运行。 | [2.13.0](../roadmap/2.13.0_PLAN.md) |
| **A08** | **P1** | 审计日志存储耦合原生 `better-sqlite3` | `backend/src/db/sqlite.ts`、`backend/package.json` | 无原生编译工具的 Node 22 容器会安装失败；当前运行时环境已改用内存态 `LogDatabase`（重启即丢），缺少可插拔持久化抽象。 | [2.13.0](../roadmap/2.13.0_PLAN.md) |
| **A09** | **P1** | 3 个核心文件逼近 400 行红线（M03） | 见 §4 | 任何正常修补都很容易突破上限，应预留安全余量。 | [2.13.0](../roadmap/2.13.0_PLAN.md) |

> **附加观察（低优先级）**：`frontend/src/utils/sanitizeCss.ts` 当前为黑名单正则；`backend/src/middleware/apiKeyAuth.ts` 在未配置 `API_KEY` 时开放访问且信任清洗后的 `x-operator`，公网部署前须按 S05 启用认证或置于内网网关后。

---

## 4. 文件体量红线观察（M03）

| 排名 | 文件路径 | 行数 | 距 400 行余量 | 建议 |
|------|----------|------|---------------|------|
| 1 | `frontend/src/components/CanvasContainer.vue` | **399** | 1 行 | 优先拆分画布交互/节点事件到 composable |
| 2 | `frontend/src/App.vue` | **395** | 5 行 | 抽离弹窗/持久化协调逻辑，目标 ≤320 行 |
| 3 | `frontend/src/stores/designerStore.ts` | **381** | 19 行 | 下沉 history 结算/裁剪纯函数至 `designerHistory.ts` |
| 4 | `frontend/src/utils/dataSource.ts` | **368** | 32 行 | 拆分 SSRF/fetchChecked 与动作链执行器 |
| 5 | `frontend/src/utils/codegen/renderNode.ts` | **357** | 43 行 | 维持观察，新增节点渲染优先按类别拆函数 |

---

## 5. 优化建议与版本承接

1. **v2.12.0（P0 · 安全与规范对齐）**：集中清零规范与代码/CI/文档的“假一致”问题（A01–A04），不新增任何用户可见功能。见 [2.12.0_PLAN.md](../roadmap/2.12.0_PLAN.md)。
2. **v2.13.0（P1 · 校验、运行路径与结构余量）**：补齐 Schema 深度限制、SSRF 同源测试、`@lowcode/shared` 运行出口规范、日志适配器抽象，以及贴边大文件减负（A05–A09）。见 [2.13.0_PLAN.md](../roadmap/2.13.0_PLAN.md)。
3. **战略建议**：在出现真实“多项目跨仓复用物料”或“复杂多步骤交互超出动作链表达能力”之前，**不要**为了追平企业级低代码平台去解冻 RBAC、CRDT 协同、LogicFlow 或远程物料市场；继续守住“零运行时绑架 + 自我循环物料 + 极高代码卫生”的差异化优势。

---

## 6. 修订记录

| 日期 | 说明 |
|------|------|
| 2026-12-20 | 初版：基于 `v2.11.0` 全仓通读建立审计基线、量化快照、漂移清单（A01–A09）与 v2.12 / v2.13 承接建议 |
