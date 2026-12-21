import { ref, onMounted, onUnmounted, type ComputedRef, type Ref } from 'vue';
import { useDesignerStore } from '../stores/designerStore';
import type { GridLayoutItem } from '../stores/designerSchema';
import { notifyUser } from '../utils/notifyUser';
import type { MaterialItem } from '../types/designer';
import {
  getDraggingMaterialSize,
  pointerToGridCell,
  resolveOverlapAfterResize,
  setDraggingMaterialSize
} from '../utils/gridGeometry';

export interface ActiveGestureInfo {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * 画布交互 composable（v2.13.0 从 CanvasContainer.vue 抽离，v2.14.0 增强）。
 * 负责选中、右键菜单、独立宽高缩放、对齐参考线、实时操作角标与光标落点拖入。
 */
export function useCanvasInteractions(
  preview: ComputedRef<boolean>,
  colNum: ComputedRef<number>,
  rowHeight: ComputedRef<number>,
  layoutItems: ComputedRef<GridLayoutItem[]>,
  gridWrapRef: Ref<HTMLElement | null>,
  isExternalDragging: Ref<boolean>
) {
  const designerStore = useDesignerStore();
  const ctxMenu = ref<{ x: number; y: number; id: string } | null>(null);
  const activeSnapXLines = ref<number[]>([]);
  const activeSnapYLines = ref<number[]>([]);
  const activeGestureInfo = ref<ActiveGestureInfo | null>(null);
  const dropGhost = ref<{ x: number; y: number; w: number; h: number } | null>(null);

  const getNode = (id: string) => designerStore.activeChildren.find((n) => n.id === id);

  const onSelectNode = (id: string, e?: MouseEvent) => {
    if (preview.value) return;
    designerStore.toggleNodeSelected(id, Boolean(e?.ctrlKey || e?.metaKey || e?.shiftKey));
  };

  const onOpenInspector = (id: string) => {
    if (preview.value) return;
    designerStore.selectNode(id);
    designerStore.openInspector();
  };

  const closeCtxMenu = () => {
    ctxMenu.value = null;
  };

  const onNodeContextMenu = (e: MouseEvent, id: string) => {
    if (preview.value) return;
    designerStore.selectNode(id);
    ctxMenu.value = { x: e.clientX, y: e.clientY, id };
  };

  const onCtxCommand = (cmd: 'props' | 'copy' | 'delete') => {
    const id = ctxMenu.value?.id;
    closeCtxMenu();
    if (!id) return;
    if (cmd === 'props') {
      onOpenInspector(id);
      return;
    }
    if (cmd === 'copy') {
      designerStore.selectNode(id);
      if (designerStore.copySelectedNode()) notifyUser('success', '已复制');
      return;
    }
    designerStore.removeNode(id);
    notifyUser('info', '已删除');
  };

  onMounted(() => {
    window.addEventListener('click', closeCtxMenu);
    window.addEventListener('scroll', closeCtxMenu, true);
  });
  onUnmounted(() => {
    window.removeEventListener('click', closeCtxMenu);
    window.removeEventListener('scroll', closeCtxMenu, true);
  });

  const canGrowW = (id: string) => {
    const node = getNode(id);
    return Boolean(node && node.layout.w + node.layout.x < colNum.value);
  };
  const canShrinkW = (id: string) => {
    const node = getNode(id);
    return Boolean(node && node.layout.w > 1);
  };
  const canGrowH = (id: string) => {
    const node = getNode(id);
    return Boolean(node && node.layout.h < 40);
  };
  const canShrinkH = (id: string) => {
    const node = getNode(id);
    return Boolean(node && node.layout.h > 1);
  };

  const scaleNodeAxis = (id: string, axis: 'w' | 'h', delta: number) => {
    const node = getNode(id);
    if (!node) return;
    designerStore.recordHistory();
    if (axis === 'w') {
      const maxW = Math.max(1, colNum.value - node.layout.x);
      node.layout.w = Math.max(1, Math.min(maxW, node.layout.w + delta));
    } else {
      node.layout.h = Math.max(1, Math.min(40, node.layout.h + delta));
    }
    resolveOverlapAfterResize(
      designerStore.activeChildren.map((n) => n.layout),
      id
    );
  };

  const calculateSnapLines = (movingId: string | number, newX: number, newY: number, newW?: number, newH?: number) => {
    const item = layoutItems.value.find((l) => l.i === movingId);
    const w = newW ?? item?.w ?? 1;
    const h = newH ?? item?.h ?? 1;
    const xLinesSet = new Set<number>();
    const yLinesSet = new Set<number>();
    for (const other of layoutItems.value) {
      if (other.i === movingId) continue;
      if (newX === other.x || newX === other.x + other.w) xLinesSet.add(newX);
      if (newX + w === other.x || newX + w === other.x + other.w) xLinesSet.add(newX + w);
      if (newY === other.y || newY === other.y + other.h) yLinesSet.add(newY);
      if (newY + h === other.y || newY + h === other.y + other.h) yLinesSet.add(newY + h);
    }
    activeSnapXLines.value = Array.from(xLinesSet);
    activeSnapYLines.value = Array.from(yLinesSet);
  };

  const clearGestureOverlays = () => {
    activeSnapXLines.value = [];
    activeSnapYLines.value = [];
    activeGestureInfo.value = null;
  };

  const handleItemMove = (i: string | number, newX: number, newY: number) => {
    designerStore.beginLayoutGesture();
    const item = layoutItems.value.find((l) => l.i === i);
    activeGestureInfo.value = {
      id: String(i),
      x: newX,
      y: newY,
      w: item?.w ?? 1,
      h: item?.h ?? 1
    };
    calculateSnapLines(i, newX, newY);
  };

  const handleItemMoved = () => {
    designerStore.endLayoutGesture();
    clearGestureOverlays();
  };

  const handleItemResize = (i: string | number, newH: number, newW: number) => {
    designerStore.beginLayoutGesture();
    const item = layoutItems.value.find((l) => l.i === i);
    if (item) {
      activeGestureInfo.value = { id: String(i), x: item.x, y: item.y, w: newW, h: newH };
      calculateSnapLines(i, item.x, item.y, newW, newH);
    }
  };

  const handleItemResized = () => {
    designerStore.endLayoutGesture();
    clearGestureOverlays();
  };

  const handleLayoutUpdated = (newLayout: GridLayoutItem[]) => {
    if (!designerStore.layoutGesture) designerStore.beginLayoutGesture();
    designerStore.updateNodeLayout(newLayout, { history: false });
  };

  const resolveDropCell = (event: DragEvent) => {
    const el = gridWrapRef.value;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    return pointerToGridCell(event.clientX, event.clientY, rect, colNum.value, rowHeight.value);
  };

  const handleDragOver = (event: DragEvent) => {
    if (preview.value) return;
    isExternalDragging.value = true;
    const cell = resolveDropCell(event);
    const size = getDraggingMaterialSize() ?? { w: 3, h: 1 };
    if (cell) {
      dropGhost.value = {
        x: Math.min(cell.x, Math.max(0, colNum.value - 1)),
        y: cell.y,
        w: Math.min(size.w, Math.max(1, colNum.value - cell.x)),
        h: size.h
      };
    }
  };

  const handleDragLeave = (event: DragEvent) => {
    const target = event.currentTarget as HTMLElement | null;
    const related = event.relatedTarget as Node | null;
    if (target && related && target.contains(related)) return;
    isExternalDragging.value = false;
    dropGhost.value = null;
  };

  const handleDrop = (event: DragEvent) => {
    isExternalDragging.value = false;
    const ghost = dropGhost.value;
    dropGhost.value = null;
    setDraggingMaterialSize(null);
    const data = event.dataTransfer?.getData('application/json');
    if (!data) return;
    try {
      const material: MaterialItem = JSON.parse(data);
      const cell = resolveDropCell(event) ?? ghost;
      const x = cell ? Math.min(cell.x, Math.max(0, colNum.value - 1)) : 0;
      const y = cell ? cell.y : 1000;
      designerStore.addMaterialSmart(material, x, y);
    } catch (e: unknown) {
      console.error('Failed to parse dropped material', e);
    }
  };

  const handleBackgroundClick = () => {
    closeCtxMenu();
    designerStore.selectNode(null);
  };

  return {
    ctxMenu,
    activeSnapXLines,
    activeSnapYLines,
    activeGestureInfo,
    dropGhost,
    getNode,
    onSelectNode,
    onOpenInspector,
    onNodeContextMenu,
    onCtxCommand,
    canGrowW,
    canShrinkW,
    canGrowH,
    canShrinkH,
    scaleNodeAxis,
    handleItemMove,
    handleItemMoved,
    handleItemResize,
    handleItemResized,
    handleLayoutUpdated,
    handleDragOver,
    handleDragLeave,
    handleDrop,
    handleBackgroundClick
  };
}
