import { ref, computed, type Ref } from 'vue';
import { useDesignerStore } from '../stores/designerStore';
import { DEFAULT_ROW_HEIGHT, GRID_MARGIN, rowPitchPx } from '../utils/gridGeometry';

/**
 * 画布网格几何（v2.4.0 拆分，v2.14.0 统一 GRID_MARGIN 与 CSS Grid 单元格层，v2.15.0 移除多端切换栏并支持可选页面宽度/最大高度）：
 * 列数/行高/常显/宽度/最大高度、列切换重排与像素级对齐网格层计算。
 */
export function useCanvasGrid(preview: Ref<boolean>) {
  const designerStore = useDesignerStore();

  const ensureGridMeta = () => {
    const meta = designerStore.pageSchema.meta;
    if (!meta.grid) {
      meta.grid = { cols: 12, rowHeight: DEFAULT_ROW_HEIGHT, showAlways: false };
    }
    return meta.grid;
  };

  const colNum = computed(() => designerStore.pageSchema.meta.grid?.cols ?? 12);
  const rowHeight = computed(() => designerStore.pageSchema.meta.grid?.rowHeight ?? DEFAULT_ROW_HEIGHT);
  const showAlways = computed(() => Boolean(designerStore.pageSchema.meta.grid?.showAlways));
  const maxWidth = computed(() => designerStore.pageSchema.meta.grid?.maxWidth);
  const maxHeight = computed(() => designerStore.pageSchema.meta.grid?.maxHeight);

  const remapLayouts = (fromCols: number, toCols: number) => {
    if (fromCols === toCols || fromCols <= 0) return;
    for (const node of designerStore.activeChildren) {
      const layout = node.layout;
      layout.x = Math.min(toCols - 1, Math.round((layout.x * toCols) / fromCols));
      layout.w = Math.max(1, Math.min(toCols - layout.x, Math.round((layout.w * toCols) / fromCols) || 1));
    }
  };

  const onColsPreset = (val: string) => {
    const next = Number(val);
    if (!Number.isFinite(next) || next < 4) return;
    const grid = ensureGridMeta();
    const prev = grid.cols;
    if (prev === next) return;
    // 变更前落历史步（v2.5.0 #7）：变更后调用会留下空 pending 步并无谓清空 redo
    designerStore.recordHistory();
    remapLayouts(prev, next);
    grid.cols = next;
  };

  const onRowHeightChange = (val: number | undefined) => {
    if (val == null) return;
    const grid = ensureGridMeta();
    if (grid.rowHeight === val) return;
    designerStore.recordHistory();
    grid.rowHeight = val;
  };

  const onShowAlwaysChange = (val: boolean | string | number) => {
    const grid = ensureGridMeta();
    grid.showAlways = Boolean(val);
  };

  const onMaxWidthChange = (val: number | null | undefined) => {
    const grid = ensureGridMeta();
    const next = typeof val === 'number' && Number.isFinite(val) && val > 0 ? Math.round(val) : undefined;
    if (grid.maxWidth === next) return;
    designerStore.recordHistory();
    if (next === undefined) {
      delete grid.maxWidth;
    } else {
      grid.maxWidth = next;
    }
  };

  const onMaxHeightChange = (val: number | null | undefined) => {
    const grid = ensureGridMeta();
    const next = typeof val === 'number' && Number.isFinite(val) && val > 0 ? Math.round(val) : undefined;
    if (grid.maxHeight === next) return;
    designerStore.recordHistory();
    if (next === undefined) {
      delete grid.maxHeight;
    } else {
      grid.maxHeight = next;
    }
  };

  /** 拖拽/缩放或外部物料拖入过程中处于“主动操作态” */
  const isExternalDragging = ref(false);
  const isGridActive = computed(() => Boolean(designerStore.layoutGesture) || isExternalDragging.value);
  const showGridOverlay = computed(() => !preview.value && (showAlways.value || isGridActive.value));

  /** 覆盖当前组件与画布高度所需的网格行数 */
  const gridOverlayRows = computed(() => {
    const maxBottom = designerStore.activeChildren.reduce(
      (max, node) => Math.max(max, node.layout.y + node.layout.h),
      0
    );
    const targetHeight = maxHeight.value ?? 600;
    const minVisibleRows = Math.max(1, Math.ceil(targetHeight / rowPitchPx(rowHeight.value)));
    return Math.max(minVisibleRows, maxBottom + (maxHeight.value ? 1 : 3));
  });

  const gridOverlayCellCount = computed(() => colNum.value * gridOverlayRows.value);

  /** CSS Grid 单元格层样式：与 vue3-grid-layout-next 共享 exact margin / rowHeight */
  const gridOverlayStyle = computed(() => {
    const [mx, my] = GRID_MARGIN;
    return {
      gridTemplateColumns: `repeat(${colNum.value}, minmax(0, 1fr))`,
      gridAutoRows: `${rowHeight.value}px`,
      columnGap: `${mx}px`,
      rowGap: `${my}px`,
      padding: `${my}px ${mx}px`
    };
  });

  const viewportStyle = computed<Record<string, string>>(() => {
    const base: Record<string, string> = { width: '100%' };
    if (typeof maxWidth.value === 'number' && maxWidth.value > 0) {
      base.maxWidth = `${Math.round(maxWidth.value)}px`;
      base.marginLeft = 'auto';
      base.marginRight = 'auto';
    }
    if (typeof maxHeight.value === 'number' && maxHeight.value > 0) {
      base.maxHeight = `${Math.round(maxHeight.value)}px`;
      base.minHeight = '0px';
      base.overflowY = 'auto';
    }
    return base;
  });

  return {
    colNum,
    rowHeight,
    showAlways,
    maxWidth,
    maxHeight,
    onColsPreset,
    onRowHeightChange,
    onShowAlwaysChange,
    onMaxWidthChange,
    onMaxHeightChange,
    isExternalDragging,
    isGridActive,
    showGridOverlay,
    gridOverlayCellCount,
    gridOverlayStyle,
    viewportStyle
  };
}
