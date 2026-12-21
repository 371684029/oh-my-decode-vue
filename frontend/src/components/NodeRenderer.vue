<template>
  <!-- eslint-disable vue/no-mutating-props -- 设计器场景 node 为响应式 store 节点，el-switch 需双向绑定 props -->
  <div v-show="shown" class="node-renderer-root" @click.stop="designerStore.toggleNodeSelected(node.id, $event.ctrlKey || $event.metaKey || $event.shiftKey)">
  <ErrorBoundary>
    <!-- 黑盒物料实例（v2.1.0） -->
    <MaterialBlackBox v-if="node.materialRef" :node="node" />

    <!-- 自有高端组件 -->
    <ProTable v-else-if="node.type === 'pro-table'" :node="node" />
    <ProForm v-else-if="node.type === 'pro-form'" :node="node" />
    <div
      v-else-if="node.type === 'pro-spacer'"
      class="pro-spacer"
      :class="{ 'pro-spacer--design': np(node).designOnlyOutline !== false }"
      :style="{ minHeight: np(node).height || '24px', width: '100%' }"
      aria-hidden="true"
    />

    <el-card v-else-if="node.type === 'pro-container'" class="pro-container-box fill-control">
      <template #header>
        <div class="card-header">
          <span style="font-weight: 600">{{ np(node).title || '嵌套弹性容器' }}</span>
          <el-tag size="small" type="info">Flex {{ np(node).direction || 'row' }}</el-tag>
        </div>
      </template>
      <div
        class="container-inner"
        :style="{
          display: 'flex',
          flexDirection: np(node).direction || 'row',
          gap: '12px',
          padding: np(node).padding || '12px'
        }"
        @dragover.prevent
        @drop.stop="onDropIntoContainer"
      >
        <template v-if="node.children && node.children.length > 0">
          <div v-for="child in node.children" :key="child.id" class="container-child">
            <div class="container-child-tools" @click.stop>
              <el-button link size="small" @click="designerStore.moveChild(node.id, child.id, -1)">前移</el-button>
              <el-button link size="small" @click="designerStore.moveChild(node.id, child.id, 1)">后移</el-button>
            </div>
            <NodeRenderer :node="child" />
          </div>
        </template>
        <p v-else style="color: #909399; font-size: 13px; margin: 0">弹性嵌套容器：可拖入子组件</p>
      </div>
    </el-card>

    <!-- Element Plus 原生组件 -->
    <el-button
      v-else-if="node.type === 'el-button'"
      class="fill-control"
      :type="np(node).type || 'primary'"
      :size="np(node).size || 'default'"
      @click="triggerNodeEvent(node, 'click', $event)"
    >
      {{ np(node).text || '按钮' }}
    </el-button>

    <el-input
      v-else-if="node.type === 'el-input'"
      class="fill-control fill-input"
      :placeholder="np(node).placeholder"
      :clearable="np(node).clearable"
      @change="triggerNodeEvent(node, 'change', $event)"
    />

    <el-card
      v-else-if="node.type === 'el-card'"
      class="fill-control"
      :header="np(node).header"
      :shadow="np(node).shadow || 'always'"
    >
      <p style="color: #606266; font-size: 14px">{{ np(node).content || '卡片内容区域' }}</p>
    </el-card>

    <el-tag
      v-else-if="node.type === 'el-tag'"
      class="fill-control"
      :type="np(node).type || 'success'"
      :effect="np(node).effect || 'light'"
    >
      {{ np(node).text || '标签' }}
    </el-tag>

    <el-alert
      v-else-if="node.type === 'el-alert'"
      class="fill-control"
      :title="np(node).title"
      :type="np(node).type || 'info'"
      :show-icon="np(node).showIcon"
      :closable="np(node).closable"
    />

    <el-switch
      v-else-if="node.type === 'el-switch'"
      v-model="node.props.value"
      class="fill-control fill-switch"
      :active-text="np(node).activeText"
      :inactive-text="np(node).inactiveText"
      @change="triggerNodeEvent(node, 'change', $event)"
    />

    <div v-else-if="node.type === 'el-divider'" class="fill-divider">
      <el-divider :content-position="np(node).contentPosition || 'center'">
        {{ np(node).text }}
      </el-divider>
    </div>

    <GenericElNode v-else-if="node.type.startsWith('el-')" :node="node" />

    <!-- 未知类型兜底 -->
    <div v-else :id="node.id" style="padding: 8px; border: 1px dashed #dcdfe6; border-radius: 4px">
      {{ node.label }}（未登记渲染器）
    </div>
  </ErrorBoundary>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { parseExpression } from '../utils/expression';
import { visibleByExpression } from '../utils/condition';
import { executeActions, nodeEventBus } from '../utils/dataSource';
import { findNode } from '../utils/schemaTree';
import { useDesignerStore } from '../stores/designerStore';
import type { ComponentNode, MaterialItem } from '../types/designer';
import ProTable from './ProTable.vue';
import ProForm from './ProForm.vue';
import ErrorBoundary from './ErrorBoundary.vue';
import MaterialBlackBox from './MaterialBlackBox.vue';
import GenericElNode from './GenericElNode.vue';
import { notifyUser } from '../utils/notifyUser';

const props = defineProps<{
  node: ComponentNode;
}>();

const designerStore = useDesignerStore();

const shown = computed(() => visibleByExpression(props.node.visibleWhen, designerStore.pageSchema.state));

/** 节点 props 表达式真实求值（{{ state.xxx }} → 运行时值） */
const np = (n: ComponentNode): Record<string, any> => {
  const scope = designerStore.pageSchema.state;
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(n.props || {})) {
    out[k] = typeof v === 'string' ? parseExpression(v, scope) : v;
  }
  return out;
};

/** 触发节点事件动作链（目标节点查找基于当前编辑上下文） */
const triggerNodeEvent = async (node: ComponentNode, eventName: string, event: any) => {
  const rule = node.events?.[eventName];
  if (!rule?.enabled || rule.actions.length === 0) return;
  await executeActions(rule.actions, {
    scope: designerStore.pageSchema.state,
    event,
    getNode: (id: string) => findNode(designerStore.activeChildren, id) ?? undefined,
    getLayer: (id: string) => designerStore.pageSchema.layers?.find((l) => l.id === id),
    reloadNode: (id: string) => nodeEventBus.emitReload(id),
    setLayerVisible: (layerId: string, visible: boolean) => {
      const layer = designerStore.pageSchema.layers?.find((l) => l.id === layerId);
      if (layer) layer.visible = visible;
    },
    notify: (type, message) => notifyUser(type, message)
  });
};

const onDropIntoContainer = (event: DragEvent) => {
  const data = event.dataTransfer?.getData('application/json');
  if (!data) return;
  try {
    const material = JSON.parse(data) as MaterialItem;
    designerStore.addChildToNode(props.node.id, material);
  } catch (err: unknown) {
    console.error('Failed to drop material into container', err);
  }
};
</script>

<style scoped>
.node-renderer-root {
  width: 100%;
  height: 100%;
  box-sizing: border-box;
}
.fill-control {
  width: 100%;
  height: 100%;
  margin: 0;
  box-sizing: border-box;
}
.fill-input :deep(.el-input__wrapper) {
  height: 100%;
  box-sizing: border-box;
}
.fill-switch {
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.fill-divider {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
}
.fill-divider :deep(.el-divider) {
  margin: 0;
  width: 100%;
}
.pro-container-box {
  width: 100%;
  overflow: auto;
}
.container-inner {
  min-height: 40px;
  flex-wrap: wrap;
}
.container-child {
  flex: 1 1 160px;
  min-width: 120px;
  border: 1px dashed #dcdfe6;
  border-radius: 4px;
  padding: 4px;
}
.container-child-tools {
  display: flex;
  justify-content: flex-end;
}
.pro-spacer {
  width: 100%;
  box-sizing: border-box;
}
.pro-spacer--design {
  outline: 1px dashed #c0c4cc;
  background: repeating-linear-gradient(
    -45deg,
    transparent,
    transparent 6px,
    rgba(192, 196, 204, 0.2) 6px,
    rgba(192, 196, 204, 0.2) 12px
  );
}
</style>
