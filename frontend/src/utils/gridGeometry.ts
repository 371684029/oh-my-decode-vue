/**
 * 画布栅格几何纯函数（v2.14.0）：
 * 与 vue3-grid-layout-next 共享同一套 margin 与行高公式，
 * 避免网格线、吸附红线与真实组件之间出现累积错位。
 */
export const GRID_MARGIN: readonly [number, number] = [8, 8];
export const DEFAULT_ROW_HEIGHT = 40;

/** 外部拖拽中临时记录的物料默认尺寸（browser dragover 禁止读 dataTransfer.getData） */
let draggingSize: { w: number; h: number } | null = null;

export function setDraggingMaterialSize(size: { w: number; h: number } | null): void {
  draggingSize = size ? { w: Math.max(1, size.w), h: Math.max(1, size.h) } : null;
}

export function getDraggingMaterialSize(): { w: number; h: number } | null {
  return draggingSize;
}

/** 单行步距（行高 + 行间距） */
export function rowPitchPx(rowHeight: number, marginY: number = GRID_MARGIN[1]): number {
  return rowHeight + marginY;
}

/** 第 yRow 行（0-based）上边缘距容器顶部的像素偏移 */
export function rowTopPx(yRow: number, rowHeight: number, marginY: number = GRID_MARGIN[1]): number {
  return yRow * (rowHeight + marginY) + marginY;
}

/** 占据 h 行的组件像素高度 */
export function cellHeightPx(h: number, rowHeight: number, marginY: number = GRID_MARGIN[1]): number {
  const safeH = Math.max(0, h);
  if (safeH === 0) return 0;
  return rowHeight * safeH + marginY * (safeH - 1);
}

/** 第 xCol 列（0-based）左边缘的 CSS left 表达式 */
export function colLeftCalc(xCol: number, cols: number, marginX: number = GRID_MARGIN[0]): string {
  if (cols <= 0) return `${marginX}px`;
  if (xCol <= 0) return `${marginX}px`;
  return `calc(${marginX}px + (100% - ${marginX}px) * ${xCol / cols})`;
}

/** 指针坐标 → 栅格格位 (x, y) */
export function pointerToGridCell(
  clientX: number,
  clientY: number,
  rect: { left: number; top: number; width: number },
  cols: number,
  rowHeight: number,
  margin: readonly [number, number] = GRID_MARGIN
): { x: number; y: number } {
  const safeCols = Math.max(1, cols);
  const [mx, my] = margin;
  const colWidth = (rect.width - mx * (safeCols + 1)) / safeCols;
  const colPitch = colWidth + mx;
  const rawX = colPitch > 0 ? Math.floor((clientX - rect.left - mx) / colPitch) : 0;
  const pitchY = rowPitchPx(rowHeight, my);
  const rawY = pitchY > 0 ? Math.floor((clientY - rect.top - my) / pitchY) : 0;
  return {
    x: Math.max(0, Math.min(safeCols - 1, rawX)),
    y: Math.max(0, rawY)
  };
}

/** 计算给定落点预览框在容器内的 CSS 定位（百分比左/宽 + 像素上/高） */
export function dropGhostStyle(
  cell: { x: number; y: number; w: number; h: number },
  cols: number,
  rowHeight: number,
  margin: readonly [number, number] = GRID_MARGIN
): Record<string, string> {
  const safeCols = Math.max(1, cols);
  const [mx, my] = margin;
  const x = Math.max(0, Math.min(safeCols - 1, cell.x));
  const w = Math.max(1, Math.min(safeCols - x, cell.w));
  const left = colLeftCalc(x, safeCols, mx);
  const width = `calc((100% - ${mx * (safeCols + 1)}px) * ${w / safeCols} + ${mx * (w - 1)}px)`;
  return {
    left,
    width,
    top: `${rowTopPx(cell.y, rowHeight, my)}px`,
    height: `${cellHeightPx(cell.h, rowHeight, my)}px`
  };
}

/** 节点通过工具条放大宽高后，将与其重叠的其他节点下推，避免相互遮盖 */
export function resolveOverlapAfterResize(
  layouts: Array<{ i: string; x: number; y: number; w: number; h: number }>,
  resizedId: string
): void {
  const target = layouts.find((l) => l.i === resizedId);
  if (!target) return;
  const overlaps = (
    a: { x: number; y: number; w: number; h: number },
    b: { x: number; y: number; w: number; h: number }
  ) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

  const sorted = [...layouts].filter((l) => l.i !== resizedId).sort((a, b) => a.y - b.y || a.x - b.x);
  const placed: Array<{ x: number; y: number; w: number; h: number }> = [target];
  for (const item of sorted) {
    let pushed = true;
    while (pushed) {
      pushed = false;
      for (const p of placed) {
        if (overlaps(item, p)) {
          item.y = p.y + p.h;
          pushed = true;
        }
      }
    }
    placed.push(item);
  }
}
