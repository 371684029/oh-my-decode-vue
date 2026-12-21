import { MemoryLogStore, type LogStore } from './logStore';

export type { LogStore };
export { MemoryLogStore };

/**
 * 默认日志存储实例。
 * 当前使用 MemoryLogStore（避免强绑原生 better-sqlite3，data 随进程重启重置）；
 * 接入持久化数据库时只需替换实现该 LogStore 接口的实例即可。
 */
export const logDatabase: LogStore = new MemoryLogStore();
