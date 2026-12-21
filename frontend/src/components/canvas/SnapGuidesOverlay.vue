<template>
  <div class="snap-guides-overlay">
    <div
      v-for="(xCol, index) in xLines"
      :key="'x-' + index"
      class="snap-guide-line snap-guide-line-v"
      :style="{ left: colLeftCalc(xCol, colNum) }"
    >
      <span class="snap-badge">列 {{ xCol }}</span>
    </div>
    <div
      v-for="(yRow, index) in yLines"
      :key="'y-' + index"
      class="snap-guide-line snap-guide-line-h"
      :style="{ top: `${rowTopPx(yRow, rowHeight)}px` }"
    >
      <span class="snap-badge">行 {{ yRow }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { colLeftCalc, rowTopPx } from '../../utils/gridGeometry';

defineProps<{
  xLines: number[];
  yLines: number[];
  colNum: number;
  rowHeight: number;
}>();
</script>

<style scoped>
.snap-guides-overlay {
  pointer-events: none;
  position: absolute;
  inset: 0;
  z-index: 4;
}
.snap-guide-line {
  position: absolute;
  background: #f56c6c;
}
.snap-guide-line-v {
  top: 0;
  bottom: 0;
  width: 1px;
}
.snap-guide-line-h {
  left: 0;
  right: 0;
  height: 1px;
}
.snap-badge {
  position: absolute;
  top: 2px;
  left: 4px;
  font-size: 10px;
  line-height: 14px;
  background: #f56c6c;
  color: #fff;
  padding: 0 4px;
  border-radius: 2px;
  white-space: nowrap;
}
</style>
