import { OperationLog } from '../types/schema';

/** 审计日志存储适配器接口（支持内存态 / SQLite / 外部数据库切换） */
export interface LogStore {
  addLog(log: OperationLog): void;
  getLogsByPageId(pageId: string): OperationLog[];
  getAllLogs(limit?: number): OperationLog[];
}

/** 轻量内存实现：无需原生依赖，进程重启后清空 */
export class MemoryLogStore implements LogStore {
  private logs: OperationLog[] = [];
  private nextId = 1;

  addLog(log: OperationLog): void {
    this.logs.push({
      id: this.nextId++,
      page_id: log.page_id,
      action: log.action,
      operator: log.operator || 'system',
      details: log.details ?? undefined,
      created_at: new Date().toISOString()
    });
  }

  getLogsByPageId(pageId: string): OperationLog[] {
    return this.logs
      .filter((entry) => entry.page_id === pageId)
      .slice(-50)
      .reverse();
  }

  getAllLogs(limit: number = 100): OperationLog[] {
    return this.logs.slice(-limit).reverse();
  }
}
