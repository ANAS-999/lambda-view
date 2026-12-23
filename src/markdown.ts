import MarkdownIt from 'markdown-it';
// @ts-ignore
import taskLists from 'markdown-it-task-lists';
// @ts-ignore
import anchor from 'markdown-it-anchor';
// @ts-ignore
import mk from '@iktakahiro/markdown-it-katex';
import hljs from 'highlight.js';
import DOMPurify from 'dompurify';

export interface HeadingItem {
  id: string;
  text: string;
  level: 1 | 2 | 3;
}

export interface MarkdownRenderResult {
  html: string;
  headings: HeadingItem[];
}

function slugify(s: string): string {
  return encodeURIComponent(
    String(s)
      .trim()
      .toLowerCase()
      .replace(/[\s\t\n]+/g, '-')
      .replace(/[^\w\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF\u4e00-\u9fa5\-_]/g, '')
  );
}

// Regex matching Arabic, Hebrew, and other RTL Unicode ranges
const RTL_CHAR_REGEX = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF\u0590-\u05FF\uFB1D-\uFB4F]/;

/**
 * Detects whether a block of text is predominantly RTL.
 * Returns true if the first "strong" directional character is RTL.
 */
export function isRtlText(text: string): boolean {
  // Strip HTML tags to analyze raw text content
  const stripped = text.replace(/<[^>]*>/g, '').trim();
  if (!stripped) return false;
  // Check the first strong directional character
  for (const char of stripped) {
    if (RTL_CHAR_REGEX.test(char)) return true;
    // Latin, digits, and common LTR chars
    if (/[A-Za-z\d]/.test(char)) return false;
  }
  return false;
}

export class MarkdownEngine {
  private md: InstanceType<typeof MarkdownIt>;
  private currentHeadings: HeadingItem[] = [];
  private slugCounts = new Map<string, number>();

  constructor() {
    this.md = new MarkdownIt({
      html: true,
      xhtmlOut: false,
      breaks: false,
      linkify: true,
      typographer: true,
    });

    this.md.use(taskLists, { enabled: false, label: true });
    this.md.use(mk, { throwOnError: false });

    this.md.use(anchor, {
      level: [1, 2, 3],
      slugify: (s: string) => {
        const rawSlug = slugify(s) || 'section';
        const count = this.slugCounts.get(rawSlug) || 0;
        this.slugCounts.set(rawSlug, count + 1);
        return count === 0 ? rawSlug : `${rawSlug}-${count}`;
      },
      tabIndex: false,
    });

    // Custom fenced code blocks with header, language indicator, and copy button
    this.md.renderer.rules.fence = (tokens: any[], idx: number) => {
      const token = tokens[idx];
      const info = token.info ? token.info.trim() : '';
      const lang = info ? info.split(/\s+/)[0] : '';
      const code = token.content;
      const encodedCode = encodeURIComponent(code);

      if (lang.toLowerCase() === 'mermaid') {
        return `<div class="mermaid-block" data-mermaid-source="${encodedCode}">
          <div class="mermaid-header">
            <span class="mermaid-lang-tag">Mermaid</span>
            <div class="mermaid-actions">
              <button class="copy-code-btn mermaid-copy-btn" data-code="${encodedCode}" title="Copy diagram source" aria-label="Copy diagram source">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <rect width="14" height="14" x="8" y="8" rx="2" ry="2"/>
                  <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>
                </svg>
                <span class="copy-label">Copy</span>
              </button>
              <button class="mermaid-action-btn mermaid-source-btn" title="Show Mermaid code" aria-label="Show Mermaid code" aria-pressed="false">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <polyline points="16 18 22 12 16 6"/>
                  <polyline points="8 6 2 12 8 18"/>
                </svg>
                <span class="source-label">Code</span>
              </button>
              <button class="mermaid-action-btn mermaid-fullscreen-btn" title="Fullscreen diagram" aria-label="Fullscreen diagram">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <polyline points="15 3 21 3 21 9"/>
                  <polyline points="9 21 3 21 3 15"/>
                  <line x1="21" y1="3" x2="14" y2="10"/>
                  <line x1="3" y1="21" x2="10" y2="14"/>
                </svg>
              </button>
            </div>
          </div>
          <div class="mermaid-diagram" data-mermaid-source="${encodedCode}">
            <div class="mermaid-loading">Rendering diagram…</div>
          </div>
          <pre class="mermaid-source"><code class="language-mermaid">${this.md.utils.escapeHtml(code)}</code></pre>
        </div>`;
      }

      let highlighted = '';

      if (lang && hljs.getLanguage(lang)) {
        try {
          highlighted = hljs.highlight(code, { language: lang, ignoreIllegals: true }).value;
        } catch (_) {
          highlighted = this.md.utils.escapeHtml(code);
        }
      } else {
        highlighted = this.md.utils.escapeHtml(code);
      }

      const langTag = lang ? `<span class="code-lang-tag">${lang}</span>` : '<span></span>';

      return `<div class="code-block-wrapper">
        <div class="code-block-header">
          ${langTag}
          <button class="copy-code-btn" data-code="${encodedCode}" title="Copy code" aria-label="Copy code">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <rect width="14" height="14" x="8" y="8" rx="2" ry="2"/>
              <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>
            </svg>
            <span class="copy-label">Copy</span>
          </button>
        </div>
        <pre><code class="hljs ${lang}">${highlighted}</code></pre>
      </div>`;
    };
  }

  public render(markdown: string): MarkdownRenderResult {
    this.currentHeadings = [];
    this.slugCounts.clear();

    const env = {};
    const tokens = this.md.parse(markdown, env);

    const localSlugCounts = new Map<string, number>();

    for (let i = 0; i < tokens.length; i++) {
      const token = tokens[i];
      if (token.type === 'heading_open') {
        const levelNum = parseInt(token.tag.slice(1), 10);
        if (levelNum >= 1 && levelNum <= 3) {
          const nextToken = tokens[i + 1];
          const text = nextToken && nextToken.type === 'inline' ? nextToken.content : '';
          
          const rawSlug = slugify(text) || 'section';
          const count = localSlugCounts.get(rawSlug) || 0;
          localSlugCounts.set(rawSlug, count + 1);
          const id = count === 0 ? rawSlug : `${rawSlug}-${count}`;

          this.currentHeadings.push({
            id,
            text,
            level: levelNum as 1 | 2 | 3,
          });
        }
      }
    }

    const rawHtml = this.md.renderer.render(tokens, this.md.options, env);
    const html = DOMPurify.sanitize(rawHtml, {
      ADD_TAGS: ['details', 'summary', 'kbd', 'sub', 'sup', 'mark', 'del'],
      ADD_ATTR: ['align', 'target', 'data-code', 'dir'],
      ALLOW_DATA_ATTR: true,
      USE_PROFILES: { html: true, svg: true, mathMl: true },
    });

    // Auto-detect and apply RTL direction to block-level elements
    const directedHtml = this.applyAutoDirection(html);

    return {
      html: directedHtml,
      headings: this.currentHeadings,
    };
  }

  /**
   * Post-processes rendered HTML to auto-detect RTL text and apply dir="rtl"
   * on block-level elements (p, h1-h6, li, blockquote, td, th).
   */
  private applyAutoDirection(html: string): string {
    const parser = new DOMParser();
    const doc = parser.parseFromString(`<div>${html}</div>`, 'text/html');
    const root = doc.body.firstElementChild;
    if (!root) return html;

    const blockSelectors = 'p, h1, h2, h3, h4, h5, h6, li, blockquote, td, th, summary, dt, dd';
    const blocks = root.querySelectorAll(blockSelectors);

    for (const block of Array.from(blocks)) {
      const textContent = block.textContent || '';
      if (isRtlText(textContent)) {
        block.setAttribute('dir', 'rtl');
      }
    }

    return root.innerHTML;
  }
}
