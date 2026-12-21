import DOMPurify from 'dompurify';
import type { LayerConfig } from '../types/designer';
import { sanitizeCss } from './sanitizeCss';

const FORBID_TAGS = ['script', 'iframe', 'object', 'embed', 'base'];
const FORBID_ATTR = ['srcdoc'];

/** Node / SSR 无 DOM 环境的兜底清洗（仅在 DOMPurify.isSupported 为 false 时启用） */
function fallbackSanitizeHtml(html: string): string {
  return String(html ?? '')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, '')
    .replace(/<script\b[^>]*>[\s\S]*$/gi, '')
    .replace(/<(iframe|object|embed|base)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '')
    .replace(/<(iframe|object|embed|base)\b[^>]*\/?>/gi, '')
    .replace(/\s+on[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/\s+srcdoc\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(href|src|action)\s*=\s*(["']?)\s*(?:javascript|&#x0*6a;|&#0*106;)[^"'\s>]*\2/gi, '$1=""')
    .replace(/javascript\s*:/gi, '');
}

/**
 * 自定义 HTML 文档。设计器 iframe 与出码 srcdoc 都走这里，保证预览和导出一致。
 * 浏览器环境走 DOMPurify.sanitize；无 DOM 环境（如 Node 单测）降级到严格正则清洗。
 */
export function sanitizeHtmlFragment(html: string): string {
  const raw = String(html ?? '');
  if (typeof DOMPurify?.sanitize === 'function' && DOMPurify.isSupported) {
    return DOMPurify.sanitize(raw, {
      FORBID_TAGS,
      FORBID_ATTR
    });
  }
  return fallbackSanitizeHtml(raw);
}

/** 避免用户脚本里的闭合标签提前结束 srcdoc 中的 script。 */
export function embedUserScript(code: string): string {
  return String(code ?? '').replace(/<\/script/gi, '<\\/script');
}

export function buildCustomHtmlSrcdoc(layer: Pick<LayerConfig, 'props'>): string {
  const html = sanitizeHtmlFragment(layer.props?.htmlCode || '<div>无 HTML 内容</div>');
  const css = sanitizeCss(layer.props?.cssCode || '');
  const mounted = embedUserScript(layer.props?.scriptMounted || '');
  const updated = embedUserScript(layer.props?.scriptUpdated || '');
  const unmounted = embedUserScript(layer.props?.scriptUnmounted || '');
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${css}</style></head><body>${html}<script>(function(){var container=document.body;var state={};window.addEventListener('pagehide',function(){try{${unmounted}}catch(err){console.error(err)}});try{${mounted}}catch(err){console.error(err)}try{${updated}}catch(err){console.error(err)}})();</script></body></html>`;
}
