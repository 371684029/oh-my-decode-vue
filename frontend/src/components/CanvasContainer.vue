<template>
  <div
    class="canvas-container"
    @dragover.prevent="handleDragOver"
    @dragleave="handleDragLeave"
    @drop="handleDrop"
    @click="handleBackgroundClick"
  >
    <div class="canvas-header">
      <el-input
        v-if="!preview"
        v-model="designerStore.pageSchema.title"
        class="page-title-input"
        placeholder="页面标题"
      />
      <span v-else class="page-title">{{ designerStore.pageSchema.title }}</span>
      <el-tag v-if="editingLayer" type="warning" size="small" class="editing-layer-tag">
        正在编辑图层: {{ editingLayer.name }}
        <el-button link size="small" type="warning" @click="designerStore.exitLayerEdit()">退出</el-button>
      </el-tag>

      <GridControls
        v-if="!preview"
        :col-num="colNum"
        :row-height="rowHeight"
        :max-width="maxWidth"
        :max-height="maxHeight"
        :show-always="showAlways"
        :has-selection="Boolean(designerStore.selectedNodeId)"
        @cols-preset="onColsPreset"
        @row-height="onRowHeightChange"
        @max-width="onMaxWidthChange"
        @max-height="onMaxHeightChange"
        @show-always="onShowAlwaysChange"
        @open-inspector="designerStore.openInspector()"
      />

      <span class="page-info">组件数: {{ layoutItems.length }} · {{ colNum }}×{{ rowHeight }}</span>
    </div>

    <div v-if="layoutItems.length === 0" ref="gridWrapRef" class="empty-placeholder" :style="viewportStyle">
      <div v-if="dropGhost && !preview" class="drop-ghost-box" :style="dropGhostStyleComputed">
        {{ dropGhost.x }},{{ dropGhost.y }} · {{ dropGhost.w }}×{{ dropGhost.h }}
      </div>
      <el-icon class="empty-icon"><UploadFilled /></el-icon>
      <p>拖拽左侧高端表单/表格组件投射至此处画布</p>
    </div>

    <div
      v-else
      ref="gridWrapRef"
      class="canvas-viewport-wrapper"
      :class="{ 'has-max-height': Boolean(maxHeight) }"
      :style="viewportStyle"
    >
      <div
        v-if="showGridOverlay"
        class="grid-cells-overlay"
        :class="{ 'grid-cells-overlay--active': isGridActive }"
        :style="gridOverlayStyle"
        aria-hidden="true"
      >
        <div v-for="n in gridOverlayCellCount" :key="n" class="grid-cell-slot" />
      </div>

      <SnapGuidesOverlay
        v-if="activeSnapXLines.length > 0 || activeSnapYLines.length > 0"
        :x-lines="activeSnapXLines"
        :y-lines="activeSnapYLines"
        :col-num="colNum"
        :row-height="rowHeight"
      />

      <div v-if="dropGhost && !preview" class="drop-ghost-box" :style="dropGhostStyleComputed">
        x:{{ dropGhost.x }}, y:{{ dropGhost.y }} · {{ dropGhost.w }}×{{ dropGhost.h }}
      </div>

      <grid-layout
        v-model:layout="layoutItems"
        :col-num="colNum"
        :row-height="rowHeight"
        :margin="gridMargin"
        :is-draggable="!preview"
        :is-resizable="!preview"
        :vertical-compact="true"
        :use-css-transforms="true"
        class="grid-canvas"
        @layout-updated="handleLayoutUpdated"
      >
        <grid-item
          v-for="item in layoutItems"
          :key="item.i"
          :x="item.x"
          :y="item.y"
          :w="item.w"
          :h="item.h"
          :i="item.i"
          drag-ignore-from=".node-toolbar-wrap, .vue-resizable-handle"
          class="grid-node-wrapper"
          :class="{ selected: designerStore.selectedNodeIds.includes(item.i) }"
          @click.stop="onSelectNode(item.i, $event)"
          @dblclick.stop="onOpenInspector(item.i)"
          @contextmenu.prevent="onNodeContextMenu($event, item.i)"
          @move="handleItemMove"
          @moved="handleItemMoved"
          @resize="handleItemResize"
          @resized="handleItemResized"
        >
          <NodeToolbar
            v-if="!preview"
            :label="getNodeLabel(item.i)"
            :can-shrink-w="canShrinkW(item.i)"
            :can-grow-w="canGrowW(item.i)"
            :can-shrink-h="canShrinkH(item.i)"
            :can-grow-h="canGrowH(item.i)"
            @scale-axis="(axis, delta) => scaleNodeAxis(item.i, axis, delta)"
            @remove="designerStore.removeNode(item.i)"
          />

          <div v-if="activeGestureInfo && activeGestureInfo.id === item.i" class="gesture-hud">
            x:{{ activeGestureInfo.x }}, y:{{ activeGestureInfo.y }} · {{ activeGestureInfo.w }}×{{ activeGestureInfo.h }}
          </div>

          <div class="node-content">
            <slot :node="getNode(item.i)" />
          </div>
        </grid-item>
      </grid-layout>

      <NodeContextMenu v-if="ctxMenu" :x="ctxMenu.x" :y="ctxMenu.y" @command="onCtxCommand" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';
import { GridLayout, GridItem } from 'vue3-grid-layout-next';
import { useDesignerStore } from '../stores/designerStore';
import { UploadFilled } from '@element-plus/icons-vue';
import NodeToolbar from './canvas/NodeToolbar.vue';
import NodeContextMenu from './canvas/NodeContextMenu.vue';
import GridControls from './canvas/GridControls.vue';
import SnapGuidesOverlay from './canvas/SnapGuidesOverlay.vue';
import { useCanvasGrid } from '../composables/useCanvasGrid';
import { useCanvasInteractions } from '../composables/useCanvasInteractions';
import { GRID_MARGIN, dropGhostStyle } from '../utils/gridGeometry';

const props = defineProps<{ preview?: boolean }>();
const designerStore = useDesignerStore();
const preview = computed(() => props.preview === true);
const gridWrapRef = ref<HTMLElement | null>(null);
const gridMargin = [...GRID_MARGIN];

const {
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
} = useCanvasGrid(preview);

const layoutItems = computed({
  get: () => designerStore.activeChildren.map((node) => node.layout),
  set: (val) => {
    if (!designerStore.layoutGesture) designerStore.beginLayoutGesture();
    designerStore.updateNodeLayout(val, { history: false });
  }
});

const {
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
} = useCanvasInteractions(preview, colNum, rowHeight, layoutItems, gridWrapRef, isExternalDragging);

const dropGhostStyleComputed = computed(() =>
  dropGhost.value ? dropGhostStyle(dropGhost.value, colNum.value, rowHeight.value) : {}
);
const editingLayer = computed(
  () => designerStore.pageSchema.layers?.find((l) => l.id === designerStore.editingLayerId) ?? null
);
const getNodeLabel = (id: string) => getNode(id)?.label ?? id;
</script>

<style scoped>
.canvas-container { flex: 1; display: flex; flex-direction: column; overflow: auto; background: #f5f7fa; padding: 12px 24px; min-width: 0; }
.canvas-header { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; width: 100%; margin: 0 0 12px; }
.page-title-input { width: 200px; }
.page-title { font-size: 16px; font-weight: 600; }
.page-info { font-size: 12px; color: #909399; margin-left: auto; }
.editing-layer-tag { margin-left: 4px; }
.empty-placeholder {
  position: relative;
  flex: 1;
  width: 100%;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: #909399;
  min-height: 360px;
  border: 1px dashed #dcdfe6;
  border-radius: 8px;
  background: #fff;
}
.empty-icon { font-size: 48px; color: #c0c4cc; margin-bottom: 12px; }
.canvas-viewport-wrapper {
  position: relative;
  flex: 1;
  width: 100%;
  min-height: 600px;
  margin-top: 26px;
  box-sizing: border-box;
  background-color: #ffffff;
  border-radius: 6px;
  box-shadow: 0 2px 12px 0 rgba(0, 0, 0, 0.05);
}
.grid-cells-overlay {
  position: absolute;
  inset: 0;
  display: grid;
  pointer-events: none;
  z-index: 1;
  overflow: hidden;
  border-radius: 6px;
}
.grid-cell-slot { border: 1px dashed rgba(64, 158, 255, 0.28); border-radius: 3px; box-sizing: border-box; }
.grid-cells-overlay--active .grid-cell-slot { border: 1px solid rgba(64, 158, 255, 0.48); background: rgba(64, 158, 255, 0.045); }
.drop-ghost-box {
  position: absolute;
  z-index: 5;
  pointer-events: none;
  background: rgba(64, 158, 255, 0.14);
  border: 1.5px dashed #409eff;
  border-radius: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 11px;
  font-weight: 600;
  color: #409eff;
}
.canvas-viewport-wrapper.has-max-height { flex: none; }
.canvas-viewport-wrapper.has-max-height .grid-canvas { min-height: 0; }
.grid-canvas { background: transparent; min-height: 600px; position: relative; z-index: 2; }
.grid-node-wrapper { border: 1px solid transparent; background-color: transparent; border-radius: 3px; padding: 0; position: relative; touch-action: none; box-sizing: border-box; transition: border-color 0.15s ease, box-shadow 0.15s ease; }
.grid-node-wrapper:hover { z-index: 9; }
.grid-node-wrapper:hover:not(.selected) { border-color: rgba(64, 158, 255, 0.55); }
.grid-node-wrapper.selected { border: 1px solid #409eff; box-shadow: 0 0 0 1px rgba(64, 158, 255, 0.25); z-index: 10; }
.grid-node-wrapper.vue-draggable-dragging,
.grid-node-wrapper.resizing { z-index: 20; }
.gesture-hud {
  position: absolute;
  left: 4px;
  bottom: 4px;
  z-index: 12;
  padding: 1px 6px;
  font-size: 10px;
  font-weight: 600;
  line-height: 16px;
  color: #fff;
  background: rgba(64, 158, 255, 0.92);
  border-radius: 3px;
  pointer-events: none;
  white-space: nowrap;
}
.node-content { width: 100%; height: 100%; overflow: visible; box-sizing: border-box; }
:deep(.vue-grid-item.vue-grid-placeholder) { background: rgba(64, 158, 255, 0.14); border: 1.5px dashed #409eff; border-radius: 4px; opacity: 1; z-index: 2; }
:deep(.vue-grid-item > .vue-resizable-handle) { width: 18px; height: 18px; opacity: 0.4; z-index: 11; }
:deep(.vue-grid-item:hover > .vue-resizable-handle),
:deep(.vue-grid-item.selected > .vue-resizable-handle) { opacity: 1; background-image: none; }
:deep(.vue-grid-item:hover > .vue-resizable-handle::after),
:deep(.vue-grid-item.selected > .vue-resizable-handle::after) {
  content: '';
  position: absolute;
  right: 2px;
  bottom: 2px;
  width: 9px;
  height: 9px;
  border-right: 2.5px solid #ffffff;
  border-bottom: 2.5px solid #ffffff;
  border-bottom-right-radius: 2px;
  filter: drop-shadow(0 0 1.5px rgba(31, 45, 61, 0.85));
}
</style>
