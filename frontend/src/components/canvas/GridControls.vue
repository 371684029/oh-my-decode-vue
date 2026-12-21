<template>
  <div class="grid-controls" @click.stop>
    <el-select :model-value="String(colNum)" size="small" style="width: 110px" @change="emit('cols-preset', $event)">
      <el-option label="4 列" value="4" />
      <el-option label="8 列" value="8" />
      <el-option label="12 列" value="12" />
      <el-option label="24 列" value="24" />
    </el-select>
    <el-input-number
      :model-value="rowHeight"
      :min="20"
      :max="80"
      size="small"
      controls-position="right"
      style="width: 90px"
      aria-label="行高"
      @change="emit('row-height', $event)"
    />
    <label class="size-control">
      <span>宽度</span>
      <el-input-number
        :model-value="maxWidth ?? null"
        :min="320"
        :max="10000"
        :step="50"
        :value-on-clear="null"
        placeholder="100%"
        size="small"
        controls-position="right"
        style="width: 105px"
        aria-label="页面宽度"
        @change="emit('max-width', $event)"
      />
    </label>
    <label class="size-control">
      <span>最大高度</span>
      <el-input-number
        :model-value="maxHeight ?? null"
        :min="200"
        :max="10000"
        :step="50"
        :value-on-clear="null"
        placeholder="不限"
        size="small"
        controls-position="right"
        style="width: 105px"
        aria-label="页面最大高度"
        @change="emit('max-height', $event)"
      />
    </label>
    <el-checkbox :model-value="showAlways" size="small" @change="emit('show-always', $event)">始终网格</el-checkbox>
    <el-button type="primary" :disabled="!hasSelection" @click="emit('open-inspector')"> 属性 </el-button>
  </div>
</template>

<script setup lang="ts">
defineProps<{
  colNum: number;
  rowHeight: number;
  maxWidth?: number;
  maxHeight?: number;
  showAlways: boolean;
  hasSelection: boolean;
}>();

const emit = defineEmits<{
  'cols-preset': [val: string];
  'row-height': [val: number | undefined];
  'max-width': [val: number | null | undefined];
  'max-height': [val: number | null | undefined];
  'show-always': [val: boolean | string | number];
  'open-inspector': [];
}>();
</script>

<style scoped>
.grid-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.size-control {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: #606266;
  white-space: nowrap;
}
</style>
