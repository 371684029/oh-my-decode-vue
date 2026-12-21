import { describe, expect, test, vi } from 'vitest';
import DOMPurify from 'dompurify';
import { buildCustomHtmlSrcdoc, sanitizeHtmlFragment } from './customHtmlDocument';
import { generateVueSFC } from './codeGenerator';
import type { PageSchema } from '../types/designer';

describe('sanitizeHtmlFragment & buildCustomHtmlSrcdoc', () => {
  test('html 里的 script 被去掉，生命周期脚本不能提前闭合', () => {
    const doc = buildCustomHtmlSrcdoc({
      props: {
        htmlCode: '</div><script>alert(1)</script><b>ok</b>',
        scriptMounted: '</SCRIPT><script>alert(2)</script>'
      }
    });
    expect(doc).not.toContain('<script>alert(1)</script>');
    expect(doc).toContain('<b>ok</b>');
    expect(doc).toContain('<\\/script>');
    expect(doc).not.toContain('</SCRIPT>');
  });

  test('兜底清洗移除内联事件、危险标签与 javascript: 链接', () => {
    const dirty = [
      '<img src="x" onerror="alert(1)">',
      '<svg onload=alert(2)></svg>',
      '<iframe srcdoc="<script>alert(3)</script>"></iframe>',
      '<a href="javascript:alert(4)">bad</a>',
      '<a href="&#x6a;avascript:alert(5)">enc</a>',
      '<p>safe</p>'
    ].join('');
    const clean = sanitizeHtmlFragment(dirty);
    expect(clean).not.toMatch(/onerror\s*=/i);
    expect(clean).not.toMatch(/onload\s*=/i);
    expect(clean).not.toMatch(/<iframe/i);
    expect(clean).not.toMatch(/srcdoc\s*=/i);
    expect(clean).not.toMatch(/javascript\s*:/i);
    expect(clean).not.toMatch(/&#x6a;avascript/i);
    expect(clean).toContain('<p>safe</p>');
  });

  test('浏览器环境可用时调用 DOMPurify.sanitize', () => {
    const mockPurify = DOMPurify as unknown as {
      isSupported: boolean;
      sanitize?: (dirty: string, cfg?: Record<string, unknown>) => string;
    };
    const prevSupported = mockPurify.isSupported;
    const prevSanitize = mockPurify.sanitize;
    const spy = vi.fn(() => '<div>purified</div>');
    mockPurify.isSupported = true;
    mockPurify.sanitize = spy;
    try {
      const out = sanitizeHtmlFragment('<div onclick="x()">hi</div>');
      expect(spy).toHaveBeenCalledWith(
        '<div onclick="x()">hi</div>',
        expect.objectContaining({ FORBID_TAGS: expect.arrayContaining(['script', 'iframe']) })
      );
      expect(out).toBe('<div>purified</div>');
    } finally {
      mockPurify.isSupported = prevSupported;
      if (prevSanitize === undefined) delete mockPurify.sanitize;
      else mockPurify.sanitize = prevSanitize;
    }
  });

  test('出码 srcdoc 与设计器使用同一份文档', () => {
    const layer = {
      id: 'layer_html',
      name: '自定义HTML',
      type: 'custom-html' as const,
      visible: true,
      zIndex: 1,
      props: {
        htmlCode: '<div>卡片</div><script>alert(1)</script>',
        scriptMounted: 'console.log("mounted");'
      },
      children: []
    };
    const schema: PageSchema = {
      id: 'page_html',
      title: '页面',
      type: 'page',
      meta: { author: 'a', description: 'b', version: '1.6.0' },
      state: {},
      children: [],
      layers: [layer]
    };
    const code = generateVueSFC(schema);
    expect(code).toContain('sandbox="allow-scripts"');
    expect(code).not.toContain('<script>alert(1)</script>');
    expect(buildCustomHtmlSrcdoc(layer)).toContain('console.log("mounted")');
    expect(code).toContain('console.log(\\"mounted\\")');
  });
});
