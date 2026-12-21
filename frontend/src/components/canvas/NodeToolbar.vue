<template>
  <div class="node-toolbar-wrap">
    <div class="node-toolbar">
      <span class="node-type-tag" :title="label">{{ label }}</span>
      <div class="toolbar-actions">
        <button
          type="button"
          class="mini-btn"
          :disabled="!canShrinkW"
          title="宽度减 1 列"
          aria-label="宽度减 1 列"
          @click.stop="emit('scale-axis', 'w', -1)"
        >
          W−
        </button>
        <button
          type="button"
          class="mini-btn"
          :disabled="!canGrowW"
          title="宽度加 1 列"
          aria-label="宽度加 1 列"
          @click.stop="emit('scale-axis', 'w', 1)"
        >
          W+
        </button>
        <button
          type="button"
          class="mini-btn"
          :disabled="!canShrinkH"
          title="高度减 1 行"
          aria-label="高度减 1 行"
          @click.stop="emit('scale-axis', 'h', -1)"
        >
          H−
        </button>
        <button
          type="button"
          class="mini-btn"
          :disabled="!canGrowH"
          title="高度加 1 行"
          aria-label="高度加 1 行"
          @click.stop="emit('scale-axis', 'h', 1)"
        >
          H+
        </button>
        <button
          type="button"
          class="mini-btn delete-btn"
          title="删除组件"
          aria-label="删除组件"
          @click.stop="emit('remove')"
        >
          <el-icon><Delete /></el-icon>
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { Delete } from '@element-plus/icons-vue';

defineProps<{
  label: string;
  canShrinkW: boolean;
  canGrowW: boolean;
  canShrinkH: boolean;
  canGrowH: boolean;
}>();

const emit = defineEmits<{
  'scale-axis': [axis: 'w' | 'h', delta: number];
  remove: [];
}>();
</script>

<style scoped>
/* 挂在节点正上方外侧，padding-bottom 作为无闪烁悬停桥接 */
.node-toolbar-wrap {
  display: none;
  position: absolute;
  bottom: 100%;
  left: -1px;
  padding-bottom: 3px;
  z-index: 15;
}
.grid-node-wrapper:hover .node-toolbar-wrap,
.grid-node-wrapper.selected .node-toolbar-wrap {
  display: block;
}
.node-toolbar {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 2px 6px;
  background: #ffffff;
  border: 1px solid #b3d8ff;
  border-radius: 4px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
  white-space: nowrap;
  min-width: max-content;
}
.node-type-tag {
  font-size: 11px;
  font-weight: 600;
  color: #409eff;
  max-width: 120px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.toolbar-actions {
  display: flex;
  align-items: center;
  gap: 3px;
}
.mini-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 20px;
  padding: 0 5px;
  font-size: 11px;
  line-height: 1;
  color: #303133;
  background: #f4f4f5;
  border: 1px solid #dcdfe6;
  border-radius: 3px;
  cursor: pointer;
}
.mini-btn:hover:not(:disabled) {
  color: #409eff;
  border-color: #a0cfff;
  background: #ecf5ff;
}
.mini-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
.delete-btn {
  padding: 0 4px;
  color: #f56c6c;
  background: #fef0f0;
  border-color: #fbc4c4;
}
.delete-btn:hover:not(:disabled) {
  color: #ffffff;
  background: #f56c6c;
  border-color: #f56c6c;
}
</style>
