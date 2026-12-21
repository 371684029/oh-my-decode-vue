import { describe, expect, test } from 'vitest';
import { MemoryLogStore } from './logStore';

describe('MemoryLogStore', () => {
  test('按倒序返回日志，并填充自增 id、默认 operator 与时间戳', () => {
    const store = new MemoryLogStore();
    store.addLog({ page_id: 'p1', action: 'SAVE_SCHEMA', operator: '' });
    store.addLog({ page_id: 'p1', action: 'PATCH_SCHEMA', operator: 'alice', details: '{}' });

    const all = store.getAllLogs();
    expect(all).toHaveLength(2);
    expect(all[0].id).toBe(2);
    expect(all[0].action).toBe('PATCH_SCHEMA');
    expect(all[0].operator).toBe('alice');
    expect(all[1].operator).toBe('system');
    expect(all[1].created_at).toBeTruthy();
  });

  test('按 pageId 过滤并限制最多 50 条', () => {
    const store = new MemoryLogStore();
    for (let i = 1; i <= 60; i++) {
      store.addLog({ page_id: 'p1', action: `ACT_${i}`, operator: 'bot' });
    }
    store.addLog({ page_id: 'p2', action: 'OTHER', operator: 'bot' });

    const p1Logs = store.getLogsByPageId('p1');
    expect(p1Logs).toHaveLength(50);
    expect(p1Logs[0].action).toBe('ACT_60');
    expect(p1Logs[49].action).toBe('ACT_11');
    expect(store.getAllLogs(5)).toHaveLength(5);
  });
});
