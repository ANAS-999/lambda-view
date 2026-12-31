import type { MermaidVariableOverrides } from './theme';

export type MermaidTheme = 'dark' | 'light';

type MermaidApi = (typeof import('mermaid'))['default'];

const MERMAID_FONT_FAMILY =
  "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Noto Sans Arabic', 'Tajawal', sans-serif";

const THEME_VARIABLES: Record<MermaidTheme, Record<string, string | number | boolean>> = {
  dark: {
    darkMode: true,
    background: '#1A1A1A',
    primaryColor: '#153247',
    primaryTextColor: '#F1F5F9',
    primaryBorderColor: '#38BDF8',
    secondaryColor: '#1E293B',
    secondaryTextColor: '#E2E8F0',
    secondaryBorderColor: '#64748B',
    tertiaryColor: '#1A1A1A',
    tertiaryTextColor: '#CBD5E1',
    tertiaryBorderColor: '#334155',
    mainBkg: '#153247',
    nodeBorder: '#38BDF8',
    nodeTextColor: '#F1F5F9',
    lineColor: '#7DD3FC',
    defaultLinkColor: '#7DD3FC',
    arrowheadColor: '#7DD3FC',
    textColor: '#E2E8F0',
    titleColor: '#F8FAFC',
    edgeLabelBackground: '#1A1A1A',
    clusterBkg: '#111827',
    clusterBorder: '#334155',
    noteBkgColor: '#2A2413',
    noteTextColor: '#FDE68A',
    noteBorderColor: '#A16207',
    errorBkgColor: '#2C1616',
    errorTextColor: '#FCA5A5',
    actorBkg: '#153247',
    actorBorder: '#38BDF8',
    actorTextColor: '#F1F5F9',
    actorLineColor: '#64748B',
    signalColor: '#7DD3FC',
    signalTextColor: '#E2E8F0',
    labelBoxBkgColor: '#1E293B',
    labelBoxBorderColor: '#38BDF8',
    labelTextColor: '#E2E8F0',
    loopTextColor: '#CBD5E1',
    activationBkgColor: '#1E3A5F',
    activationBorderColor: '#38BDF8',
    sequenceNumberColor: '#0F172A',
    rowBkg: '#153247',
    rowAltBkg: '#0F2536',
    rowOdd: '#153247',
    rowEven: '#0F2536',
    nestedBkg: '#111827',
    mutedBkg: '#1E293B',
    mutedBorder: '#334155',
    calloutBkg: '#1E293B',
    calloutTextColor: '#E2E8F0',
    calloutBorder: '#38BDF8',
    badgeBkg: '#1E293B',
    badgeTextColor: '#E2E8F0',
    linkLabelBkg: '#1A1A1A',
    embedBkg: '#1A1A1A',
    canvasBkg: '#1A1A1A',
    canvasLineColor: '#7DD3FC',
    canvasTextColor: '#F1F5F9',
    canvasItemBkg: '#153247',
    canvasItemBkg3: '#1A1A1A',
    canvasNodeBkg: '#153247',
    guideLineColor: '#7DD3FC',
    headingTextColor: '#F8FAFC',
    seriesTextColor: '#E2E8F0',
    fontFamily: MERMAID_FONT_FAMILY,
    fontSize: '15px',
    strokeWidth: 1.5,
    clusterStrokeWidth: 1.2,
    radius: 8,
    nodePaddingX: 18,
    nodePaddingY: 12,
    spacing1: 5,
    spacing2: 10,
    spacing3: 16,
  },
  light: {
    darkMode: false,
    background: '#FFFFFF',
    primaryColor: '#E0F2FE',
    primaryTextColor: '#0F172A',
    primaryBorderColor: '#0284C7',
    secondaryColor: '#F1F5F9',
    secondaryTextColor: '#1E293B',
    secondaryBorderColor: '#64748B',
    tertiaryColor: '#F8FAFC',
    tertiaryTextColor: '#334155',
    tertiaryBorderColor: '#CBD5E1',
    mainBkg: '#E0F2FE',
    nodeBorder: '#0284C7',
    nodeTextColor: '#0F172A',
    lineColor: '#0369A1',
    defaultLinkColor: '#0369A1',
    arrowheadColor: '#0369A1',
    textColor: '#334155',
    titleColor: '#0F172A',
    edgeLabelBackground: '#FFFFFF',
    clusterBkg: '#F8FAFC',
    clusterBorder: '#CBD5E1',
    noteBkgColor: '#FEFCE8',
    noteTextColor: '#713F12',
    noteBorderColor: '#EAB308',
    errorBkgColor: '#FEF2F2',
    errorTextColor: '#991B1B',
    actorBkg: '#E0F2FE',
    actorBorder: '#0284C7',
    actorTextColor: '#0F172A',
    actorLineColor: '#64748B',
    signalColor: '#0369A1',
    signalTextColor: '#1E293B',
    labelBoxBkgColor: '#F1F5F9',
    labelBoxBorderColor: '#0284C7',
    labelTextColor: '#1E293B',
    loopTextColor: '#334155',
    activationBkgColor: '#BAE6FD',
    activationBorderColor: '#0284C7',
    sequenceNumberColor: '#FFFFFF',
    rowBkg: '#F8FAFC',
    rowAltBkg: '#E0F2FE',
    rowOdd: '#F8FAFC',
    rowEven: '#E0F2FE',
    nestedBkg: '#F8FAFC',
    mutedBkg: '#F1F5F9',
    mutedBorder: '#CBD5E1',
    calloutBkg: '#E0F2FE',
    calloutTextColor: '#0F172A',
    calloutBorder: '#0284C7',
    badgeBkg: '#F1F5F9',
    badgeTextColor: '#1E293B',
    linkLabelBkg: '#FFFFFF',
    embedBkg: '#FFFFFF',
    canvasBkg: '#FFFFFF',
    canvasLineColor: '#0369A1',
    canvasTextColor: '#0F172A',
    canvasItemBkg: '#E0F2FE',
    canvasItemBkg3: '#F8FAFC',
    canvasNodeBkg: '#E0F2FE',
    guideLineColor: '#0369A1',
    headingTextColor: '#0F172A',
    seriesTextColor: '#334155',
    fontFamily: MERMAID_FONT_FAMILY,
    fontSize: '15px',
    strokeWidth: 1.5,
    clusterStrokeWidth: 1.2,
    radius: 8,
    nodePaddingX: 18,
    nodePaddingY: 12,
    spacing1: 5,
    spacing2: 10,
    spacing3: 16,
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
  theme: MermaidTheme,
  overrides?: MermaidVariableOverrides
): Promise<{ ok: true; svg: string } | { ok: false; error: string }> {
  const mermaid = await getMermaid();
  const id = `mermaid-svg-${++renderCounter}`;
  const themeVariables: Record<string, string | number | boolean> = overrides
    ? { ...THEME_VARIABLES[theme], ...overrides }
    : THEME_VARIABLES[theme];

  try {
    const result = await mermaid.render(id, source, {
      config: {
        theme: 'base',
        themeVariables,
        look: 'classic',
        fontSize: 15,
        flowchart: {
          curve: 'basis',
          padding: 14,
          nodeSpacing: 48,
          rankSpacing: 54,
          diagramPadding: 12,
        },
        sequence: {
          actorMargin: 56,
          messageMargin: 38,
          boxMargin: 12,
          boxTextMargin: 6,
          noteMargin: 12,
          mirrorActors: false,
          useMaxWidth: true,
        },
        class: {
          padding: 14,
          useMaxWidth: true,
        },
        state: {
          padding: 12,
          useMaxWidth: true,
        },
        er: {
          diagramPadding: 16,
          entityPadding: 14,
          minEntityWidth: 100,
          minEntityHeight: 60,
          useMaxWidth: true,
        },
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

async function processHtml(
  html: string,
  theme: MermaidTheme,
  overrides?: MermaidVariableOverrides,
  cacheKey?: string
): Promise<string> {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');
  const diagrams = Array.from(
    doc.querySelectorAll<HTMLElement>('.mermaid-block .mermaid-diagram')
  );
  if (diagrams.length === 0) return html;

  const renderKey = cacheKey ?? theme;
  let changed = false;

  for (const diagram of diagrams) {
    if (
      diagram.getAttribute('data-rendered-theme') === theme &&
      diagram.getAttribute('data-rendered-key') === renderKey &&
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
    const result = await renderSingleDiagram(source, theme, overrides);

    if (result.ok) {
      diagram.innerHTML = result.svg;
      diagram.setAttribute('data-rendered-theme', theme);
      diagram.setAttribute('data-rendered-key', renderKey);
      diagram.classList.add('mermaid-rendered');
      diagram.classList.remove('mermaid-error-state');
      block?.classList.remove('mermaid-error-state');
    } else {
      diagram.innerHTML = buildErrorMarkup(result.error);
      diagram.setAttribute('data-rendered-theme', `${theme}:error`);
      diagram.setAttribute('data-rendered-key', renderKey);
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
  theme: MermaidTheme = 'dark',
  overrides?: MermaidVariableOverrides,
  cacheKey?: string
): Promise<string> {
  if (!html.includes('mermaid-diagram')) {
    return Promise.resolve(html);
  }

  // Serialize rendering because Mermaid keeps shared configuration state and
  // concurrent calls with different themes could interfere with each other.
  const task = () => processHtml(html, theme, overrides, cacheKey);
  const run = renderQueue.then(task, task);
  renderQueue = run.catch(() => {});
  return run;
}
