import { describe, expect, test } from 'vitest';
import { buildHistoryEntryFromSnapshot, resolveMaxHistorySteps, trimHistoryStack } from './designerHistory';
import type { HistoryEntry } from './designerSchema';
import type { PageSchema } from '../types/designer';

const baseSchema: PageSchema = {
  id: 'p1',
  title: '旧标题',
  type: 'page',
  meta: { author: 'a', description: '', version: '1.0.0' },
  state: {},
  children: []
};

describe('designerHistory 纯函数', () => {
  test('resolveMaxHistorySteps 按体积分级', () => {
    expect(resolveMaxHistorySteps(100)).toBe(30);
    expect(resolveMaxHistorySteps(60_000)).toBe(15);
    expect(resolveMaxHistorySteps(250_000)).toBe(8);
  });

  test('buildHistoryEntryFromSnapshot 在无变更时返回 null，有变更时生成正反 patch', () => {
    const snap = JSON.stringify(baseSchema);
    expect(buildHistoryEntryFromSnapshot(snap, baseSchema)).toBeNull();
    const entry = buildHistoryEntryFromSnapshot(snap, { ...baseSchema, title: '新标题' });
    expect(entry).not.toBeNull();
    expect(entry?.ops.length).toBeGreaterThan(0);
    expect(entry?.inverse.length).toBeGreaterThan(0);
  });

  test('trimHistoryStack 限制最大步数并丢弃最旧条目', () => {
    const stack: HistoryEntry[] = Array.from({ length: 35 }, (_, i) => ({
      ops: [{ op: 'replace', path: '/title', value: `t${i}` }],
      inverse: [{ op: 'replace', path: '/title', value: `prev${i}` }]
    }));
    trimHistoryStack(stack);
    expect(stack).toHaveLength(30);
    expect((stack[0].ops[0] as { value: string }).value).toBe('t5');
  });
});
