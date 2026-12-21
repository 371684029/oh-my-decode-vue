/**
 * 撤销/重做历史纯函数（v2.13.0 从 designerStore.ts 抽离，保持 M03 安全余量）。
 * 所有函数均无 store `this` 依赖，可直接单测。
 */
import type { PageSchema } from '../types/designer';
import { createPatch } from '../utils/jsonPatch';
import { entrySize, stripSharedCanvasLayer, toHistoryDoc, type HistoryEntry } from './designerSchema';

const MAX_HISTORY_BYTES = 1_500_000;

/** 根据最新条目体积计算允许保留的历史步数上限 */
export function resolveMaxHistorySteps(latestSize: number): number {
  if (latestSize > 200_000) return 8;
  if (latestSize > 50_000) return 15;
  return 30;
}

/** 按步数与总字节预算裁剪历史栈（原地移除最旧条目） */
export function trimHistoryStack(stack: HistoryEntry[]): void {
  const newest = stack[stack.length - 1];
  const maxSteps = resolveMaxHistorySteps(newest ? entrySize(newest) : 0);
  while (stack.length > maxSteps) stack.shift();
  let total = stack.reduce((sum, item) => sum + entrySize(item), 0);
  while (stack.length > 1 && total > MAX_HISTORY_BYTES) {
    stack.shift();
    total = stack.reduce((sum, item) => sum + entrySize(item), 0);
  }
}

/** 由「变更前 JSON 快照」与「当前 schema」构造双向 patch 条目；无变更返回 null */
export function buildHistoryEntryFromSnapshot(beforeSnap: string, currentSchema: PageSchema): HistoryEntry | null {
  const before = JSON.parse(beforeSnap) as PageSchema;
  stripSharedCanvasLayer(before);
  const current = toHistoryDoc(currentSchema);
  const ops = createPatch(before, current);
  if (ops.length === 0) return null;
  return { ops, inverse: createPatch(current, before) };
}
