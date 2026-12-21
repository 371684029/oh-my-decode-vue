import { ref, onMounted, onUnmounted } from 'vue';
import { errorMessage } from '@lowcode/shared';
import { ElMessage } from 'element-plus';
import { http } from '../utils/http';
import { loadMaterialsFromBackend } from '../registry/materialRegistry';
import { useDesignerStore } from '../stores/designerStore';
import { saveSchemaWithFallback } from '../utils/schemaSave';
import type { PageSchema } from '../types/designer';
import type { AuditLogRow } from '../components/app/LogsDialog.vue';

const AUTO_SAVE_INTERVAL_MS = 3 * 60 * 1000;

/**
 * 设计器持久化与弹窗数据加载 composable（v2.13.0 从 App.vue 抽离，保持文件余量）。
 * 负责增量保存、定时自动备份、载入列表与审计日志拉取。
 */
export function useDesignerPersistence() {
  const designerStore = useDesignerStore();
  const loadDialogVisible = ref(false);
  const logsDialogVisible = ref(false);
  const logDiffDialogVisible = ref(false);
  const selectedLog = ref<AuditLogRow | null>(null);
  const savedSchemas = ref<Array<{ id: string; title?: string; type?: string }>>([]);
  const logsList = ref<AuditLogRow[]>([]);
  const isAutoSaving = ref(false);
  const lastSavedSchema = ref<PageSchema | null>(null);
  let autoSaveTimer: ReturnType<typeof setInterval> | null = null;
  let autoSaveFailedNotified = false;

  const snapshotSchema = (): PageSchema => JSON.parse(JSON.stringify(designerStore.pageSchema)) as PageSchema;

  const saveCurrentSchema = async (): Promise<'saved' | 'skip'> => {
    const submitted = snapshotSchema();
    const { mode, baseline } = await saveSchemaWithFallback(submitted, lastSavedSchema.value, {
      post: async (schema) => {
        const res = await http.post('/schemas', schema);
        if (!res.data?.success) throw new Error(res.data?.message || '保存失败');
        return (res.data.data ?? {}) as { version?: string };
      },
      patch: async (id, ops, baseVersion) => {
        const res = await http.patch(`/schemas/${id}`, { ops, baseVersion });
        if (!res.data?.success) throw new Error(res.data?.message || '保存失败');
        return (res.data.data ?? {}) as { version?: string };
      }
    });
    lastSavedSchema.value = baseline;
    return mode === 'skip' ? 'skip' : 'saved';
  };

  const performAutoSave = async () => {
    if (isAutoSaving.value) return;
    isAutoSaving.value = true;
    try {
      await saveCurrentSchema();
      autoSaveFailedNotified = false;
    } catch (err: unknown) {
      console.error('Auto save failed:', err);
      if (!autoSaveFailedNotified) {
        autoSaveFailedNotified = true;
        ElMessage.warning('自动保存失败，请手动保存以避免丢失更改');
      }
    } finally {
      setTimeout(() => {
        isAutoSaving.value = false;
      }, 600);
    }
  };

  const handleSaveSchema = async () => {
    try {
      const result = await saveCurrentSchema();
      if (result === 'skip') {
        ElMessage.info('无变更，已跳过保存');
      } else {
        ElMessage.success('Schema 已成功写入后端 .json 文件并记录审计日志！');
      }
    } catch (err: unknown) {
      ElMessage.error('保存失败: ' + (errorMessage(err) ?? '未知错误'));
    }
  };

  const handleSchemaLoaded = (schema: PageSchema) => {
    lastSavedSchema.value = JSON.parse(JSON.stringify(schema)) as PageSchema;
  };

  const handleSchemaDeleted = (id: string) => {
    savedSchemas.value = savedSchemas.value.filter((item) => item.id !== id);
  };

  const handleOpenLoadDialog = async () => {
    try {
      const res = await http.get('/schemas', { params: { type: 'page' } });
      if (res.data.success) {
        savedSchemas.value = res.data.data;
        loadDialogVisible.value = true;
      }
    } catch (err: unknown) {
      ElMessage.error('获取列表失败: ' + (errorMessage(err) ?? '未知错误'));
    }
  };

  const handleOpenLogsDialog = async () => {
    try {
      const res = await http.get('/logs');
      if (res.data.success) {
        logsList.value = res.data.data;
        logsDialogVisible.value = true;
      }
    } catch (err: unknown) {
      ElMessage.error('获取日志失败: ' + (errorMessage(err) ?? '未知错误'));
    }
  };

  const handleViewLogDiff = (log: AuditLogRow) => {
    selectedLog.value = log;
    logDiffDialogVisible.value = true;
  };

  onMounted(() => {
    autoSaveTimer = setInterval(() => {
      void performAutoSave();
    }, AUTO_SAVE_INTERVAL_MS);
    void loadMaterialsFromBackend();
  });

  onUnmounted(() => {
    if (autoSaveTimer) clearInterval(autoSaveTimer);
  });

  return {
    loadDialogVisible,
    logsDialogVisible,
    logDiffDialogVisible,
    selectedLog,
    savedSchemas,
    logsList,
    isAutoSaving,
    handleSaveSchema,
    handleSchemaLoaded,
    handleSchemaDeleted,
    handleOpenLoadDialog,
    handleOpenLogsDialog,
    handleViewLogDiff
  };
}
