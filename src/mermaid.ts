export type MermaidTheme = 'dark' | 'light';

type MermaidApi = (typeof import('mermaid'))['default'];

const MERMAID_FONT_FAMILY =
  "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Noto Sans Arabic', 'Tajawal', sans-serif";

const THEME_VARIABLES: Record<MermaidTheme, Record<string, string>> = {
  dark: {
    background: '#1A1A1A',
    mainBkg: '#1F1F1F',
    primaryColor: '#1E293B',
    primaryTextColor: '#EDEDED',
    primaryBorderColor: '#38BDF8',
    lineColor: '#8E8E8E',
    secondaryColor: '#172554',
    secondaryTextColor: '#E2E8F0',
    secondaryBorderColor: '#38BDF8',
    tertiaryColor: '#141414',
    tertiaryTextColor: '#D4D4D4',
    textColor: '#D4D4D4',
    nodeBorder: '#38BDF8',
    clusterBkg: '#141414',
    clusterBorder: '#2A2A2A',
    edgeLabelBackground: '#1A1A1A',
    fontFamily: MERMAID_FONT_FAMILY,
  },
  light: {
    background: '#FFFFFF',
    mainBkg: '#F8FAFC',
    primaryColor: '#E0F2FE',
    primaryTextColor: '#0F172A',
    primaryBorderColor: '#0284C7',
    lineColor: '#475569',
    secondaryColor: '#F1F5F9',
    secondaryTextColor: '#1E293B',
    secondaryBorderColor: '#0284C7',
    tertiaryColor: '#F8FAFC',
    tertiaryTextColor: '#1F2937',
    textColor: '#1F2937',
    nodeBorder: '#0284C7',
    clusterBkg: '#F8FAFC',
    clusterBorder: '#CBD5E1',
    edgeLabelBackground: '#FFFFFF',
    fontFamily: MERMAID_FONT_FAMILY,
  },
};

let mermaidPromise: Promise<MermaidApi> | null = null;
let renderQueue: Promise<unknown> = Promise.resolve();
let renderCounter = 0;

function getMermaid(): Promise<MermaidApi> {
  if (!mermaidPromise) {
    mermaidPromise = import('mermaid')
      .then((mod) => {
        const mermaid = mod.default;
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: 'strict',
          suppressErrorRendering: true,
          fontFamily: MERMAID_FONT_FAMILY,
        });
        return mermaid;
      })
      .catch((err) => {
        // Allow a later retry if the dynamic import failed.
        mermaidPromise = null;
        throw err;
      });
  }
  return mermaidPromise;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Removes any temporary nodes Mermaid leaves behind after a failed render. */
function cleanupTemporaryNodes(id: string): void {
  document.getElementById(id)?.remove();
  document.getElementById(`d${id}`)?.remove();
}

async function renderSingleDiagram(
  source: string,
  theme: MermaidTheme
): Promise<{ ok: true; svg: string } | { ok: false; error: string }> {
  const mermaid = await getMermaid();
  const id = `mermaid-svg-${++renderCounter}`;

  try {
    const result = await mermaid.render(id, source, {
      config: {
        theme: theme === 'light' ? 'default' : 'dark',
        themeVariables: THEME_VARIABLES[theme],
      },
    });
    cleanupTemporaryNodes(id);
    return { ok: true, svg: result.svg };
  } catch (err) {
    cleanupTemporaryNodes(id);
    return {
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

function buildErrorMarkup(message: string): string {
  return `<div class="mermaid-error">
    <div class="mermaid-error-title">
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
        <line x1="12" y1="9" x2="12" y2="13"/>
        <line x1="12" y1="17" x2="12.01" y2="17"/>
      </svg>
      <span>Couldn't render Mermaid diagram</span>
    </div>
    <pre class="mermaid-error-message">${escapeHtml(message)}</pre>
  </div>`;
}

async function processHtml(html: string, theme: MermaidTheme): Promise<string> {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');
  const diagrams = Array.from(
    doc.querySelectorAll<HTMLElement>('.mermaid-block .mermaid-diagram')
  );
  if (diagrams.length === 0) return html;

  let changed = false;

  for (const diagram of diagrams) {
    if (
      diagram.getAttribute('data-rendered-theme') === theme &&
      diagram.querySelector('svg')
    ) {
      continue;
    }

    const encoded = diagram.getAttribute('data-mermaid-source');
    if (!encoded) continue;

    let source: string;
    try {
      source = decodeURIComponent(encoded);
    } catch (_) {
      continue;
    }

    const block = diagram.closest('.mermaid-block');
    const result = await renderSingleDiagram(source, theme);

    if (result.ok) {
      diagram.innerHTML = result.svg;
      diagram.setAttribute('data-rendered-theme', theme);
      diagram.classList.add('mermaid-rendered');
      diagram.classList.remove('mermaid-error-state');
      block?.classList.remove('mermaid-error-state');
    } else {
      diagram.innerHTML = buildErrorMarkup(result.error);
      diagram.setAttribute('data-rendered-theme', `${theme}:error`);
      diagram.classList.add('mermaid-error-state');
      block?.classList.add('mermaid-error-state');
    }

    changed = true;
  }

  return changed ? doc.body.innerHTML : html;
}

/**
 * Replaces every Mermaid diagram placeholder with rendered inline SVG.
 * Runs on the HTML string so the result can be stored per tab and reused
 * for tab switching and PDF export without re-rendering.
 */
export function renderMermaidDiagrams(
  html: string,
  theme: MermaidTheme = 'dark'
): Promise<string> {
  if (!html.includes('mermaid-diagram')) {
    return Promise.resolve(html);
  }

  // Serialize rendering because Mermaid keeps shared configuration state and
  // concurrent calls with different themes could interfere with each other.
  const task = () => processHtml(html, theme);
  const run = renderQueue.then(task, task);
  renderQueue = run.catch(() => {});
  return run;
}
