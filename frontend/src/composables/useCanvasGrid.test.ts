import { beforeEach, describe, expect, test, vi } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { ref } from 'vue';
import { useDesignerStore } from '../stores/designerStore';
import { useCanvasGrid } from './useCanvasGrid';

beforeEach(() => {
  setActivePinia(createPinia());
});

describe('useCanvasGrid 历史步时机（v2.5.0 #7）', () => {
  test('onColsPreset 在变更前落历史步，相同列数不落步', () => {
    const store = useDesignerStore();
    const grid = useCanvasGrid(ref(false));
    const colsAtRecord: Array<number | undefined> = [];
    vi.spyOn(store, 'recordHistory').mockImplementation(() => {
      colsAtRecord.push(store.pageSchema.meta.grid?.cols);
    });

    grid.onColsPreset('16');
    // 记录时刻仍是旧列数（桌面默认 12）→ 证明是变更前落步
    expect(colsAtRecord).toEqual([12]);
    expect(store.pageSchema.meta.grid?.cols).toBe(16);

    grid.onColsPreset('16');
    expect(colsAtRecord).toEqual([12]);
  });

  test('onRowHeightChange 在变更前落历史步，无变化不落步', () => {
    const store = useDesignerStore();
    const grid = useCanvasGrid(ref(false));
    const rowAtRecord: Array<number | undefined> = [];
    vi.spyOn(store, 'recordHistory').mockImplementation(() => {
      rowAtRecord.push(store.pageSchema.meta.grid?.rowHeight);
    });

    grid.onRowHeightChange(80);
    expect(rowAtRecord).toEqual([40]);
    expect(store.pageSchema.meta.grid?.rowHeight).toBe(80);

    grid.onRowHeightChange(80);
    grid.onRowHeightChange(undefined);
    expect(rowAtRecord).toEqual([40]);
  });

  test('gridOverlayStyle 与默认 GRID_MARGIN/rowHeight 对齐', () => {
    const grid = useCanvasGrid(ref(false));
    expect(grid.rowHeight.value).toBe(40);
    expect(grid.gridOverlayStyle.value).toEqual({
      gridTemplateColumns: 'repeat(12, minmax(0, 1fr))',
      gridAutoRows: '40px',
      columnGap: '8px',
      rowGap: '8px',
      padding: '8px 8px'
    });
  });

  test('onMaxWidthChange / onMaxHeightChange 支持 100% 默认、居中宽度、最大高度与变更前落步', () => {
    const store = useDesignerStore();
    const grid = useCanvasGrid(ref(false));
    const widthHistory: Array<number | undefined> = [];
    const heightHistory: Array<number | undefined> = [];
    vi.spyOn(store, 'recordHistory').mockImplementation(() => {
      widthHistory.push(store.pageSchema.meta.grid?.maxWidth);
      heightHistory.push(store.pageSchema.meta.grid?.maxHeight);
    });

    expect(grid.maxWidth.value).toBeUndefined();
    expect(grid.maxHeight.value).toBeUndefined();
    expect(grid.viewportStyle.value).toEqual({ width: '100%' });

    grid.onMaxWidthChange(1080.6);
    expect(widthHistory).toEqual([undefined]);
    expect(grid.maxWidth.value).toBe(1081);
    expect(grid.viewportStyle.value).toEqual({
      width: '100%',
      maxWidth: '1081px',
      marginLeft: 'auto',
      marginRight: 'auto'
    });

    grid.onMaxWidthChange(1081);
    expect(widthHistory).toEqual([undefined]);

    grid.onMaxHeightChange(480.4);
    expect(heightHistory).toEqual([undefined, undefined]);
    expect(grid.maxHeight.value).toBe(480);
    expect(grid.viewportStyle.value).toEqual({
      width: '100%',
      maxWidth: '1081px',
      marginLeft: 'auto',
      marginRight: 'auto',
      maxHeight: '480px',
      minHeight: '0px',
      overflowY: 'auto'
    });

    grid.onMaxWidthChange(null);
    grid.onMaxHeightChange(null);
    expect(grid.maxWidth.value).toBeUndefined();
    expect(grid.maxHeight.value).toBeUndefined();
    expect(grid.viewportStyle.value).toEqual({ width: '100%' });
  });
});
