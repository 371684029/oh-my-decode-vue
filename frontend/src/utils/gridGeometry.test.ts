import { describe, expect, test } from 'vitest';
import {
  DEFAULT_ROW_HEIGHT,
  GRID_MARGIN,
  cellHeightPx,
  colLeftCalc,
  dropGhostStyle,
  getDraggingMaterialSize,
  pointerToGridCell,
  resolveOverlapAfterResize,
  rowPitchPx,
  rowTopPx,
  setDraggingMaterialSize
} from './gridGeometry';

describe('gridGeometry 栅格几何（v2.14.0）', () => {
  test('默认值与 rowPitch / rowTop / cellHeight 与 vue3-grid-layout-next 一致', () => {
    expect(DEFAULT_ROW_HEIGHT).toBe(40);
    expect(GRID_MARGIN).toEqual([8, 8]);
    expect(rowPitchPx(40, 8)).toBe(48);

    // y = 0, 1, 2, 5 无累积偏移
    expect(rowTopPx(0, 40, 8)).toBe(8);
    expect(rowTopPx(1, 40, 8)).toBe(56);
    expect(rowTopPx(2, 40, 8)).toBe(104);
    expect(rowTopPx(5, 40, 8)).toBe(248);

    // 高度 = rh * h + my * (h - 1)
    expect(cellHeightPx(0, 40, 8)).toBe(0);
    expect(cellHeightPx(1, 40, 8)).toBe(40);
    expect(cellHeightPx(2, 40, 8)).toBe(88);
    expect(cellHeightPx(3, 40, 8)).toBe(136);
  });

  test('colLeftCalc 边界准确', () => {
    expect(colLeftCalc(0, 12, 8)).toBe('8px');
    expect(colLeftCalc(6, 12, 8)).toBe('calc(8px + (100% - 8px) * 0.5)');
    expect(colLeftCalc(12, 12, 8)).toBe('calc(8px + (100% - 8px) * 1)');
  });

  test('pointerToGridCell 精确换算并钳位', () => {
    // 宽度 1200, cols=12, mx=8 → colWidth = (1200 - 104) / 12 = 91.333, pitch = 99.333
    const rect = { left: 100, top: 50, width: 1200 };
    expect(pointerToGridCell(100, 50, rect, 12, 40, [8, 8])).toEqual({ x: 0, y: 0 });
    expect(pointerToGridCell(108 + 100 * 3, 58 + 48 * 2, rect, 12, 40, [8, 8])).toEqual({ x: 3, y: 2 });
    // 超界钳位到 [0, cols-1] 与 >=0
    expect(pointerToGridCell(9999, 50, rect, 12, 40, [8, 8]).x).toBe(11);
    expect(pointerToGridCell(-50, -50, rect, 12, 40, [8, 8])).toEqual({ x: 0, y: 0 });
  });

  test('dropGhostStyle 宽度越界时自动收窄', () => {
    const s = dropGhostStyle({ x: 10, y: 1, w: 5, h: 2 }, 12, 40, [8, 8]);
    expect(s.top).toBe('56px');
    expect(s.height).toBe('88px');
    expect(s.width).toContain('* 0.166666');
  });

  test('draggingMaterialSize 读写与最小钳位', () => {
    setDraggingMaterialSize({ w: 0, h: 2 });
    expect(getDraggingMaterialSize()).toEqual({ w: 1, h: 2 });
    setDraggingMaterialSize(null);
    expect(getDraggingMaterialSize()).toBeNull();
  });

  test('resolveOverlapAfterResize 自动级联下推重叠节点且不移动被缩放节点', () => {
    const items = [
      { i: 'btn', x: 0, y: 0, w: 5, h: 2 },
      { i: 'inp', x: 0, y: 1, w: 4, h: 1 },
      { i: 'tag', x: 0, y: 2, w: 2, h: 1 },
      { i: 'right', x: 6, y: 1, w: 3, h: 1 }
    ];
    resolveOverlapAfterResize(items, 'btn');
    expect(items.find((x) => x.i === 'btn')?.y).toBe(0);
    expect(items.find((x) => x.i === 'inp')?.y).toBe(2);
    expect(items.find((x) => x.i === 'tag')?.y).toBe(3);
    // 不重叠的右侧节点不受影响
    expect(items.find((x) => x.i === 'right')?.y).toBe(1);
  });
});
