import { describe, expect, test } from 'vitest';
import { MAX_SCHEMA_DEPTH, maxNodeDepth, pageSchemaValidator, type ValidatedComponentNode } from './schemaValidation';

function buildNestedNode(depth: number): ValidatedComponentNode {
  const id = `n_${depth}`;
  const node: ValidatedComponentNode = {
    id,
    type: 'el-card',
    label: `层级 ${depth}`,
    layout: { x: 0, y: 0, w: 6, h: 4, i: id },
    props: {},
    attrs: {},
    style: {},
    events: {}
  };
  if (depth > 1) {
    node.children = [buildNestedNode(depth - 1)];
  }
  return node;
}

function basePage(children: ValidatedComponentNode[] = []) {
  return {
    id: 'page_depth_test',
    title: '深度校验测试',
    type: 'page' as const,
    meta: { author: 'tester', description: '', version: '1.0.0' },
    state: {},
    children
  };
}

describe('schemaValidation 递归深度与结构校验', () => {
  test('maxNodeDepth 正确计算叶子与多层嵌套深度', () => {
    expect(maxNodeDepth(undefined)).toBe(1);
    expect(maxNodeDepth([])).toBe(1);
    expect(maxNodeDepth([buildNestedNode(1)])).toBe(1);
    expect(maxNodeDepth([buildNestedNode(MAX_SCHEMA_DEPTH)])).toBe(MAX_SCHEMA_DEPTH);
    expect(maxNodeDepth([buildNestedNode(MAX_SCHEMA_DEPTH + 1)])).toBe(MAX_SCHEMA_DEPTH + 1);
  });

  test('根画布嵌套等于上限允许通过，超过上限拒绝', () => {
    expect(pageSchemaValidator.safeParse(basePage([buildNestedNode(MAX_SCHEMA_DEPTH)])).success).toBe(true);
    const over = pageSchemaValidator.safeParse(basePage([buildNestedNode(MAX_SCHEMA_DEPTH + 1)]));
    expect(over.success).toBe(false);
    if (!over.success) {
      expect(over.error.issues.some((i) => i.path[0] === 'children' && i.message.includes('depth'))).toBe(true);
    }
  });

  test('图层 children 超过深度上限同样被拒绝', () => {
    const schema = {
      ...basePage([]),
      layers: [
        {
          id: 'layer_dlg',
          name: '弹窗',
          type: 'dialog' as const,
          visible: false,
          zIndex: 10,
          children: [buildNestedNode(MAX_SCHEMA_DEPTH + 1)]
        }
      ]
    };
    const result = pageSchemaValidator.safeParse(schema);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.some((i) => i.path[0] === 'layers' && i.message.includes('depth'))).toBe(true);
    }
  });
});
