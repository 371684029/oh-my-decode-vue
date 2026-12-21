// ============================================================
// 低代码平台共享类型定义 (Shared Type Definitions)
// 前后端统一从此处导入，消除类型漂移 (DRY)
// ============================================================

/** 接口数据源绑定（v1.3.0 L2） */
export interface ApiBinding {
  url: string; // 接口地址（支持 {{ }} 表达式）
  method?: 'GET' | 'POST'; // 默认 GET
  params?: Record<string, any>; // 请求参数（值支持 {{ }} 表达式求值）
  autoFetch?: boolean; // 挂载时自动请求，默认 true
  responsePath?: string; // 数据列表提取路径（如 "data.list"）
  totalProp?: string; // 分页总数提取路径（如 "data.total"）
  /** 设计器本地 Mock 的完整响应。出码不嵌入该字段。 */
  example?: unknown;
}

/** 动作类型（v1.3.0 L3 最小可行动作集） */
export type ActionType =
  | 'reload_data' // 刷新目标节点数据（如表格 reload）
  | 'open_dialog' // 打开指定图层弹窗（可携带行数据 payload）
  | 'close_dialog' // 关闭指定图层弹窗
  | 'toggle_loading' // 显示/隐藏 Loading 图层
  | 'show_message' // 消息提示
  | 'set_state'; // 更新页面 state（联动表达式绑定）

/** 动作节点 */
export interface ActionNode {
  id: string;
  type: ActionType;
  target?: string; // 目标节点 id 或图层 id
  payload?: Record<string, any>;
  /** 整段 {{ expr }}。为空则始终执行；无法安全求值时跳过。 */
  when?: string;
}

/** 事件规则：监听某事件并按序执行动作链 */
export interface EventRule {
  enabled: boolean;
  actions: ActionNode[];
}

/** 黑盒实例的物料引用（v2.1.0） */
export interface MaterialRef {
  id: string; // 物料 type，如 "custom-user-card"
  version: string; // 锁定版本号（精确锁定，无 range）
  follow?: 'pin' | 'minor' | 'patch'; // 跟随策略，默认 'pin'
}

/** 画布组件节点 */
export interface ComponentNode {
  id: string;
  type: string;
  label: string;
  layout: {
    x: number;
    y: number;
    w: number;
    h: number;
    i: string;
  };
  props: Record<string, any>;
  attrs: Record<string, any>;
  config?: Record<string, any>;
  style: Record<string, any>;
  /** 事件规则映射（key 为事件名，如 click/change） */
  events: Record<string, EventRule>;
  children?: ComponentNode[];
  /** 接口数据源绑定（缺省 = 不请求，沿用 mock） */
  apiBinding?: ApiBinding;
  /** 整段 {{ expr }}。为空则始终显示；无法安全求值时保持显示。 */
  visibleWhen?: string;
  /** 黑盒实例引用（存在 = 黑盒模式，渲染/出码按引用解析物料定义；v2.1.0） */
  materialRef?: MaterialRef;
}

/** 图层类型 */
export type LayerType = 'canvas' | 'dialog' | 'loading' | 'custom-html';

/** 图层属性（按图层类型细分） */
export interface LayerProps {
  title?: string;
  width?: string;
  loadingText?: string;
  htmlCode?: string;
  cssCode?: string;
  scriptMounted?: string;
  scriptUnmounted?: string;
  scriptUpdated?: string;
}

/** 图层配置 */
export interface LayerConfig {
  id: string;
  name: string;
  type: LayerType;
  visible: boolean;
  zIndex: number;
  props?: LayerProps;
  children: ComponentNode[];
}

/** 页面元信息（v1.3.0 P1-4 版本化） */
export interface PageMeta {
  author: string;
  description: string;
  version: string; // 保存时自动递增（如 1.0.0 → 1.0.1）
  prevVersion?: string; // 记录上一版本号，供回滚
  /** 网格设置（v2.3.0 可视可选网格：列数 / 行高 / 常显；v2.15.0 新增页面宽度与最大高度） */
  grid?: {
    cols: number;
    rowHeight: number;
    showAlways: boolean;
    maxWidth?: number;
    maxHeight?: number;
  };
}

/** 页面 Schema */
export interface PageSchema {
  id: string;
  title: string;
  type: 'page' | 'component';
  meta: PageMeta;
  state: Record<string, any>;
  children: ComponentNode[];
  layers?: LayerConfig[];
}

/** 物料类型分类 */
export type MaterialCategory = 'pro' | 'element' | 'layout';

/** 物料入参契约（缺必填项时只警告） */
export interface MaterialInputContract {
  name: string;
  label: string;
  type: 'string' | 'number' | 'boolean' | 'array' | 'object' | 'expression';
  required: boolean;
}

/** 物料注册项 */
export interface MaterialItem {
  type: string;
  label: string;
  icon: string;
  category: MaterialCategory;
  defaultLayout: {
    w: number;
    h: number;
  };
  defaultProps: Record<string, any>;
  defaultAttrs: Record<string, any>;
  defaultConfig?: Record<string, any>;
  inputs?: MaterialInputContract[];
  outputs?: Array<{ name: string; label: string }>;
}

/** 物料种类：atomic = 内置原子；composite = 用户生成复合（v2.0.0） */
export type MaterialKind = 'atomic' | 'composite';

/** 物料 Manifest（v2.0.0）：复合物料 = MaterialItem 描述 + schema 快照 */
export interface MaterialManifest extends MaterialItem {
  kind: MaterialKind;
  /** 复合物料核心：画布节点子树快照（拖入时展开实例化） */
  schema?: ComponentNode[];
  /** 包含组件类型清单（展示用，非契约）：如 ["pro-table", "el-button"] */
  summary?: string[];
  /** 当前版本号（v2.1.0 版本管理；manifest.json 索引不含 schema） */
  currentVersion?: string;
  /** 版本索引：version → 元信息（含契约签名 / 发布时间 / 引用数） */
  versions?: Record<string, MaterialVersionMeta>;
  /** 被引用实例数（扫描得出，提示用；删除前实时复核） */
  refCount?: number;
  /** 当前版本的契约（黑盒模式下才有运行时意义） */
  contract?: MaterialContract;
}

// ============================================================
// v2.1.0 物料版本管理与黑盒引用类型
// ============================================================

/** 契约输入：实例配置值注入快照的定位声明 */
export interface MaterialInput {
  name: string; // 实例 props 上的 key，如 "title"
  label: string; // 面板显示名，如 "标题"
  type: 'string' | 'number' | 'boolean' | 'expression' | 'data';
  nodeId: string; // 快照内目标节点 id（黑盒不展开，id 稳定）
  fieldPath: string; // 点路径，如 "props.title" / "config.columns"
  required: boolean;
  default?: unknown;
}

/** 契约输出：内部事件出口声明 */
export interface MaterialOutput {
  name: string; // 事件出口名，如 "submit"
  label: string;
  nodeId: string; // 快照内事件源节点 id
  event: string; // 内部事件名，如 "click" / "submit"
}

export interface MaterialContract {
  inputs: MaterialInput[];
  outputs: MaterialOutput[];
}

/** 不可变版本快照（发布后永不改写） */
export interface MaterialVersion {
  version: string; // 严格 \d+\.\d+\.\d+
  schema: ComponentNode[]; // 归一化快照（id 为种子）
  contract: MaterialContract;
  contractSignature: string; // 契约规范化哈希（major 判定硬标准）
  summary: string[];
  changelog: string; // 发布时变更摘要
  publishedAt: string; // ISO 时间戳
  releasedBy: string;
}

/** 版本索引元信息（manifest.versions 的值） */
export interface MaterialVersionMeta {
  version: string;
  contractSignature: string;
  publishedAt: string;
  refCount: number;
}

/** 操作审计日志 */
export interface OperationLog {
  id?: number;
  page_id: string;
  action: string;
  operator: string;
  details?: string;
  created_at?: string;
}

/**
 * FNV-1a 短哈希（前后端统一实现，输出 6 位 hex）。
 * 用于出码标识符冲突消解、物料 type 稳定后缀、契约/结构签名等场景。
 */
export function shortHash(value: string): string {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, '0').slice(0, 6);
}

/** 结构判断（非数组对象），用于在 unknown 上安全取字段 */
export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** 取 axios 风格错误的 HTTP 状态码（不是该形状时返回 undefined） */
export function errorStatus(err: unknown): number | undefined {
  if (isRecord(err) && isRecord(err.response) && typeof err.response.status === 'number') {
    return err.response.status;
  }
  return undefined;
}

/**
 * 从 unknown 错误提取可读信息（v2.8.0 收窄 `catch (err: any)`）。
 *
 * 取值优先级：
 * 1. axios 风格的服务端业务错误 `err.response.data.message` —— 前端提示优先给用户看服务端原因
 * 2. 字符串抛出物本身
 * 3. `Error` 实例的 `.message`
 * 4. 任意对象上的 `.message` 字符串
 *
 * 全部取不到时返回 `undefined`，由调用方决定兜底文案（见 {@link errorText}）。
 */
export function errorMessage(err: unknown): string | undefined {
  if (isRecord(err) && isRecord(err.response) && isRecord(err.response.data)) {
    const serverMessage = err.response.data.message;
    if (typeof serverMessage === 'string' && serverMessage) return serverMessage;
  }
  if (typeof err === 'string') return err;
  if (err instanceof Error) return err.message;
  if (isRecord(err)) {
    const message = err.message;
    if (typeof message === 'string' && message) return message;
  }
  return undefined;
}

/** 同 {@link errorMessage}，取不到时返回调用方给定的兜底文案 */
export function errorText(err: unknown, fallback: string): string {
  return errorMessage(err) ?? fallback;
}

// JSON Patch 统一实现（前端撤销/增量保存与后端落盘/审计共用）
export * from './jsonPatch';
