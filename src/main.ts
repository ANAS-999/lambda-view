import './style.css';
import katexCss from 'katex/dist/katex.min.css?raw';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { openUrl } from '@tauri-apps/plugin-opener';
import { MarkdownEngine, HeadingItem, isRtlText } from './markdown';
import { renderMermaidDiagrams } from './mermaid';
import { DiagramLightbox } from './lightbox';
import {
  applyThemeToDocument,
  buildAppTheme,
  buildPdfPalette,
  getHighlightCss,
  parseDmsTheme,
} from './theme';
import type { AppTheme, ParsedDmsTheme } from './theme';
import packageJson from '../package.json';

interface HistoryEntry {
  text: string;
  selectionStart: number;
  selectionEnd: number;
}

interface Tab {
  id: string;
  filePath: string;
  fileName: string;
  rawMarkdown: string;
  renderedHtml: string;
  headings: HeadingItem[];
  scrollTop: number;
  undoStack: HistoryEntry[];
  redoStack: HistoryEntry[];
}

interface FileChangedPayload {
  path: string;
  content: string;
}

interface FileInfo {
  path: string;
  content: string;
}

class MDViewerApp {
  private markdownEngine = new MarkdownEngine();
  private diagramLightbox = new DiagramLightbox();
  private imageCache = new Map<string, string>();
  private tabs: Tab[] = [];
  private activeTabId: string | null = null;
  private sidebarVisible = false;
  private zoomLevel = 1.0;
  private dmsTheme: ParsedDmsTheme | null = null;
  private activeTheme: AppTheme = buildAppTheme(null);
  private themeRenderVersion = 0;

  // Search state
  private isSearchOpen = false;
  private searchMatches: HTMLElement[] = [];
  private currentMatchIndex = -1;

  // Editor & Auto-save state
  private isEditMode = false;
  private autoSaveTimer: any = null;
  private isUndoRedoing = false;
  private lastSnapshotText = '';
  private copyFeedbackTimers = new WeakMap<HTMLButtonElement, number>();

  // DOM elements
  private tabsScrollArea!: HTMLElement;
  private addTabBtn!: HTMLButtonElement;
  private aboutBtn!: HTMLButtonElement;
  private aboutOverlay!: HTMLElement;
  private aboutCloseBtn!: HTMLButtonElement;
  private editToggleBtn!: HTMLButtonElement;
  private exportDropdownContainer!: HTMLElement;
  private exportBtn!: HTMLButtonElement;
  private exportMenu!: HTMLElement;
  private sidebarToggleBtn!: HTMLButtonElement;
  private outlineSidebar!: HTMLElement;
  private outlineList!: HTMLElement;
  private readingCanvas!: HTMLElement;
  private readingContainer!: HTMLElement;
  private markdownBody!: HTMLElement;
  private editorContainer!: HTMLElement;
  private editorLineNumbers!: HTMLElement;
  private editorHighlight!: HTMLElement;
  private editorStats!: HTMLElement;
  private currentEditorLine = 0;
  private markdownEditor!: HTMLTextAreaElement;
  private saveStatusIndicator!: HTMLElement;
  private emptyStateContainer!: HTMLElement;
  private emptyOpenBtn!: HTMLButtonElement;

  // Search DOM
  private searchOverlay!: HTMLElement;
  private searchInput!: HTMLInputElement;
  private searchCounter!: HTMLElement;
  private searchPrevBtn!: HTMLButtonElement;
  private searchNextBtn!: HTMLButtonElement;
  private searchCloseBtn!: HTMLButtonElement;

  constructor() {
    applyThemeToDocument(this.activeTheme);
    this.initDOM();
    this.bindEvents();
    this.initTauri();
  }

  private initDOM() {
    this.tabsScrollArea = document.getElementById('tabsScrollArea')!;
    this.addTabBtn = document.getElementById('addTabBtn') as HTMLButtonElement;
    this.aboutBtn = document.getElementById('aboutBtn') as HTMLButtonElement;
    this.aboutOverlay = document.getElementById('aboutOverlay')!;
    this.aboutCloseBtn = document.getElementById('aboutCloseBtn') as HTMLButtonElement;
    const aboutVersion = document.getElementById('aboutVersion');
    if (aboutVersion) aboutVersion.textContent = `v${packageJson.version}`;
    this.editToggleBtn = document.getElementById('editToggleBtn') as HTMLButtonElement;
    this.exportDropdownContainer = document.getElementById('exportDropdownContainer')!;
    this.exportBtn = document.getElementById('exportBtn') as HTMLButtonElement;
    this.exportMenu = document.getElementById('exportMenu')!;
    this.sidebarToggleBtn = document.getElementById('sidebarToggleBtn') as HTMLButtonElement;
    this.outlineSidebar = document.getElementById('outlineSidebar')!;
    this.outlineList = document.getElementById('outlineList')!;
    this.readingCanvas = document.getElementById('readingCanvas')!;
    this.readingContainer = document.getElementById('readingContainer')!;
    this.markdownBody = document.getElementById('markdownBody')!;
    this.editorContainer = document.getElementById('editorContainer')!;
    this.editorLineNumbers = document.getElementById('editorLineNumbers')!;
    this.editorHighlight = document.getElementById('editorHighlight')!;
    this.editorStats = document.getElementById('editorStats')!;
    this.markdownEditor = document.getElementById('markdownEditor') as HTMLTextAreaElement;
    this.saveStatusIndicator = document.getElementById('saveStatusIndicator')!;
    this.emptyStateContainer = document.getElementById('emptyStateContainer')!;
    this.emptyOpenBtn = document.getElementById('emptyOpenBtn') as HTMLButtonElement;

    this.searchOverlay = document.getElementById('searchOverlay')!;
    this.searchInput = document.getElementById('searchInput') as HTMLInputElement;
    this.searchCounter = document.getElementById('searchCounter')!;
    this.searchPrevBtn = document.getElementById('searchPrevBtn') as HTMLButtonElement;
    this.searchNextBtn = document.getElementById('searchNextBtn') as HTMLButtonElement;
    this.searchCloseBtn = document.getElementById('searchCloseBtn') as HTMLButtonElement;
  }

  private async initTauri() {
    // 1. Listen for background file modification notifications
    await listen<FileChangedPayload>('file-changed', (event) => {
      this.handleFileChanged(event.payload.path, event.payload.content);
    });

    // 2. Listen for files opened by a secondary CLI instance
    await listen<string[]>('open-files', (event) => {
      for (const filePath of event.payload) {
        this.openFile(filePath);
      }
    });

    // 3. Follow live DankMaterialShell palette changes
    try {
      await listen<unknown>('dms-theme-changed', (event) => {
        this.applyDmsTheme(event.payload);
      });
    } catch (err) {
      console.warn('DMS theme watcher unavailable:', err);
    }

    // 4. Load the current DMS palette (when present) before rendering content
    try {
      const rawTheme = await invoke<unknown>('get_dms_theme');
      this.applyDmsTheme(rawTheme, false);
    } catch (err) {
      console.warn('DMS theme unavailable, keeping default theme:', err);
    }

    // 5. Process initial command-line arguments
    try {
      const initialFiles = await invoke<string[]>('get_initial_files');
      if (initialFiles && initialFiles.length > 0) {
        for (const filePath of initialFiles) {
          await this.openFile(filePath);
        }
      } else {
        this.renderState();
      }
    } catch (err) {
      console.error('Error fetching initial CLI files:', err);
      this.renderState();
    } finally {
      // Smoothly hide splash screen once initial view is rendered
      requestAnimationFrame(() => {
        setTimeout(() => this.hideSplash(), 120);
      });
    }
  }

  private applyDmsTheme(rawTheme: unknown, rerender = true) {
    this.dmsTheme = parseDmsTheme(rawTheme);
    this.activeTheme = buildAppTheme(this.dmsTheme);
    applyThemeToDocument(this.activeTheme);
    if (rerender) {
      void this.refreshMermaidForTheme();
    }
  }

  private async refreshMermaidForTheme() {
    if (this.tabs.length === 0) return;
    const version = ++this.themeRenderVersion;
    const theme = this.activeTheme;
    const results = await Promise.all(
      this.tabs.map(async (tab) => ({
        tab,
        html: await renderMermaidDiagrams(
          tab.renderedHtml,
          theme.mode,
          theme.mermaidVariables,
          theme.mermaidCacheKey
        ),
      }))
    );
    if (version !== this.themeRenderVersion) return;

    let activeChanged = false;
    for (const { tab, html } of results) {
      if (tab.renderedHtml !== html) {
        tab.renderedHtml = html;
        if (tab.id === this.activeTabId) activeChanged = true;
      }
    }

    const activeTab = this.getActiveTab();
    if (activeChanged && activeTab && !this.isEditMode) {
      const scrollTop = this.readingCanvas.scrollTop;
      this.markdownBody.innerHTML = activeTab.renderedHtml;
      this.readingCanvas.scrollTop = scrollTop;
      this.updateScrollSpy();
    }
  }

  private copyToClipboard(text: string): Promise<boolean> {
    // WebKitGTK handles the synchronous copy command reliably inside a click
    // gesture; the async Clipboard API is used as a fallback.
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('aria-hidden', 'true');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.left = '-9999px';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    textarea.setSelectionRange(0, text.length);

    let copied = false;
    try {
      copied = document.execCommand('copy');
    } catch {
      copied = false;
    }
    textarea.remove();

    if (copied) return Promise.resolve(true);
    if (navigator.clipboard?.writeText) {
      return navigator.clipboard
        .writeText(text)
        .then(() => true)
        .catch(() => false);
    }
    return Promise.resolve(false);
  }

  private showCopyFeedback(button: HTMLButtonElement, copied: boolean) {
    const label = button.querySelector('.copy-label');
    const existingTimer = this.copyFeedbackTimers.get(button);
    if (existingTimer !== undefined) {
      window.clearTimeout(existingTimer);
    }

    button.classList.toggle('copied', copied);
    button.classList.toggle('copy-failed', !copied);
    if (label) label.textContent = copied ? 'Copied!' : 'Copy failed';

    const timer = window.setTimeout(() => {
      button.classList.remove('copied', 'copy-failed');
      if (label) label.textContent = 'Copy';
      this.copyFeedbackTimers.delete(button);
    }, 1500);
    this.copyFeedbackTimers.set(button, timer);
  }

  private hideSplash() {
    const splash = document.getElementById('splashScreen');
    if (splash) {
      splash.classList.add('fade-out');
      setTimeout(() => {
        splash.remove();
      }, 300);
    }
  }

  private bindEvents() {
    // Add tab / Open file buttons
    this.addTabBtn.addEventListener('click', () => this.promptOpenFile());
    this.emptyOpenBtn.addEventListener('click', () => this.promptOpenFile());

    // About modal
    this.aboutBtn.addEventListener('click', () => this.openAbout());
    this.aboutCloseBtn.addEventListener('click', () => this.closeAbout());
    this.aboutOverlay.addEventListener('click', (e) => {
      if (e.target === this.aboutOverlay) this.closeAbout();
    });

    // Edit mode toggle button
    this.editToggleBtn.addEventListener('click', () => this.toggleEditMode());

    // Export PDF dropdown
    const exportItems = this.exportMenu.querySelectorAll('.export-menu-item');
    exportItems.forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const theme = (btn as HTMLElement).getAttribute('data-theme') as 'dark' | 'light';
        this.exportPdf(theme || 'dark');
        this.exportDropdownContainer.classList.remove('open');
      });
    });

    this.exportBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.exportDropdownContainer.classList.toggle('open');
    });

    document.addEventListener('click', (e) => {
      if (!this.exportDropdownContainer.contains(e.target as Node)) {
        this.exportDropdownContainer.classList.remove('open');
      }
    });

    // Open links in the default external browser instead of navigating inside the app
    document.addEventListener('click', (e) => {
      if (e.defaultPrevented) return;
      const target = e.target as HTMLElement | null;
      const link = target?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!link) return;

      const rawHref = link.getAttribute('href');
      if (!rawHref) return;
      const href = rawHref.trim();
      if (!href) return;

      // In-document heading links scroll within the document.
      if (href.startsWith('#')) {
        e.preventDefault();
        const encodedId = href.slice(1);
        let decodedId = encodedId;
        try {
          decodedId = decodeURIComponent(encodedId);
        } catch (_) {}
        const destination =
          document.getElementById(encodedId) || document.getElementById(decodedId);
        if (destination) destination.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }

      // External links and mail/phone links go to the system default handler.
      if (/^(https?:|mailto:|tel:)/i.test(href)) {
        e.preventDefault();
        openUrl(href).catch((err) => {
          console.error('Failed to open external link:', href, err);
        });
        return;
      }

      // Prevent relative/file links from navigating the webview away from the app UI.
      e.preventDefault();
    });

    // Markdown editor input, keydown, and scroll sync
    this.markdownEditor.addEventListener('input', () => this.handleEditorInput());
    this.markdownEditor.addEventListener('keydown', (e) => this.handleEditorKeyDown(e));
    this.markdownEditor.addEventListener('scroll', () => {
      if (this.editorLineNumbers) {
        this.editorLineNumbers.scrollTop = this.markdownEditor.scrollTop;
      }
      if (this.editorHighlight) {
        this.editorHighlight.scrollTop = this.markdownEditor.scrollTop;
      }
    });
    ['keyup', 'click', 'select', 'focus'].forEach((eventName) => {
      this.markdownEditor.addEventListener(eventName, () => this.updateActiveEditorLine());
    });
    this.editorLineNumbers.addEventListener('click', (e) => {
      const target = (e.target as HTMLElement).closest('div');
      if (target && target.parentElement === this.editorLineNumbers) {
        const index = Array.prototype.indexOf.call(this.editorLineNumbers.children, target);
        const lines = this.markdownEditor.value.split('\n');
        let pos = 0;
        for (let i = 0; i < index && i < lines.length; i++) {
          pos += lines[i].length + 1;
        }
        pos = Math.min(pos + (lines[index]?.length ?? 0), this.markdownEditor.value.length);
        this.markdownEditor.focus();
        this.markdownEditor.setSelectionRange(pos, pos);
        this.updateActiveEditorLine();
      } else {
        this.markdownEditor.focus();
      }
    });

    window.addEventListener('resize', () => {
      if (this.isEditMode) {
        this.updateLineNumbers();
      }
    });

    // Sidebar toggle button
    this.sidebarToggleBtn.addEventListener('click', () => this.toggleSidebar());

    // Canvas scroll for outline scroll-spy & scroll position tracking
    this.readingCanvas.addEventListener('scroll', () => {
      this.handleScroll();
    });

    // Code copy buttons delegate
    this.markdownBody.addEventListener('click', (e) => {
      const target = e.target as HTMLElement;
      const copyBtn = target.closest('.copy-code-btn') as HTMLButtonElement | null;
      if (copyBtn) {
        const encoded = copyBtn.getAttribute('data-code');
        if (encoded) {
          const code = decodeURIComponent(encoded);
          void this.copyToClipboard(code).then((copied) => {
            this.showCopyFeedback(copyBtn, copied);
          });
        }
        return;
      }

      const sourceBtn = target.closest('.mermaid-source-btn') as HTMLButtonElement | null;
      if (sourceBtn) {
        const block = sourceBtn.closest('.mermaid-block');
        if (!block) return;
        const showingSource = block.classList.toggle('show-source');
        sourceBtn.setAttribute('aria-pressed', String(showingSource));
        const title = showingSource ? 'Show diagram' : 'Show Mermaid code';
        sourceBtn.title = title;
        sourceBtn.setAttribute('aria-label', title);
        const label = sourceBtn.querySelector('.source-label');
        if (label) label.textContent = showingSource ? 'Diagram' : 'Code';
        return;
      }

      const fullscreenBtn = target.closest('.mermaid-fullscreen-btn') as HTMLButtonElement | null;
      if (fullscreenBtn) {
        const block = fullscreenBtn.closest('.mermaid-block');
        const svg = block?.querySelector('.mermaid-diagram svg') as SVGSVGElement | null;
        if (svg) this.diagramLightbox.open(svg);
      }
    });

    // Keyboard shortcuts
    window.addEventListener('keydown', (e) => {
      if (e.defaultPrevented) return;
      const isCtrl = e.ctrlKey || e.metaKey;

      if (isCtrl && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (this.getActiveTab()) {
          clearTimeout(this.autoSaveTimer);
          this.saveCurrentFile();
        }
      } else if (isCtrl && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        this.promptOpenFile();
      } else if (isCtrl && e.key.toLowerCase() === 'w') {
        e.preventDefault();
        if (this.activeTabId) {
          this.closeTab(this.activeTabId);
        }
      } else if (isCtrl && (e.key.toLowerCase() === 'b' || e.key === '\\')) {
        e.preventDefault();
        this.toggleSidebar();
      } else if (isCtrl && (e.key === '=' || e.key === '+')) {
        e.preventDefault();
        this.setZoom(this.zoomLevel + 0.1);
      } else if (isCtrl && e.key === '-') {
        e.preventDefault();
        this.setZoom(this.zoomLevel - 0.1);
      } else if (isCtrl && e.key === '0') {
        e.preventDefault();
        this.setZoom(1.0);
      } else if (isCtrl && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        this.openSearch();
      } else if (isCtrl && e.key.toLowerCase() === 'e') {
        e.preventDefault();
        this.toggleEditMode();
      } else if (isCtrl && e.key === 'Tab') {
        e.preventDefault();
        this.cycleTabs(e.shiftKey ? -1 : 1);
      } else if (e.key === 'Escape' && !this.aboutOverlay.classList.contains('hidden')) {
        e.preventDefault();
        this.closeAbout();
      } else if (e.key === 'Escape' && this.isSearchOpen) {
        e.preventDefault();
        this.closeSearch();
      }
    });

    // In-page search events
    this.searchInput.addEventListener('input', () => this.performSearch());
    this.searchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        if (e.shiftKey) {
          this.navigateSearch(-1);
        } else {
          this.navigateSearch(1);
        }
      } else if (e.key === 'Escape') {
        e.preventDefault();
        this.closeSearch();
      }
    });

    this.searchPrevBtn.addEventListener('click', () => this.navigateSearch(-1));
    this.searchNextBtn.addEventListener('click', () => this.navigateSearch(1));
    this.searchCloseBtn.addEventListener('click', () => this.closeSearch());

    // Native file drag-and-drop support
    window.addEventListener('dragover', (e) => {
      e.preventDefault();
    });

    window.addEventListener('drop', async (e) => {
      e.preventDefault();
      // If web-standard files are dropped
      if (e.dataTransfer && e.dataTransfer.files) {
        for (let i = 0; i < e.dataTransfer.files.length; i++) {
          const file = e.dataTransfer.files[i];
          // In Tauri, web file objects often have path
          const path = (file as any).path || file.name;
          if (path && (path.endsWith('.md') || path.endsWith('.markdown') || path.endsWith('.txt'))) {
            await this.openFile(path);
          }
        }
      }
    });
  }

  public async promptOpenFile() {
    try {
      const selected = await invoke<string[] | null>('open_file_dialog');
      if (selected && selected.length > 0) {
        for (const filePath of selected) {
          await this.openFile(filePath);
        }
      }
    } catch (err) {
      console.error('Failed to open file dialog:', err);
    }
  }

  private resolveRelativePath(baseDir: string, relativePath: string): string {
    if (relativePath.startsWith('/')) {
      return relativePath;
    }
    const cleanRel = relativePath.replace(/^\.\//, '');
    const parts = baseDir.split(/[/\\]/).filter(Boolean);
    const relParts = cleanRel.split(/[/\\]/).filter(Boolean);

    for (const part of relParts) {
      if (part === '.') continue;
      if (part === '..') {
        parts.pop();
      } else {
        parts.push(part);
      }
    }
    return '/' + parts.join('/');
  }

  public async resolveImages(html: string, filePath: string): Promise<string> {
    if (!html || !filePath) return html;

    const lastSlash = Math.max(filePath.lastIndexOf('/'), filePath.lastIndexOf('\\'));
    const dir = lastSlash >= 0 ? filePath.substring(0, lastSlash) : '';
    if (!dir) return html;

    const parser = new DOMParser();
    const doc = parser.parseFromString(html, 'text/html');
    const imgs = doc.querySelectorAll('img');
    if (imgs.length === 0) return html;

    let changed = false;
    for (const img of Array.from(imgs)) {
      const rawSrc = img.getAttribute('src');
      if (!rawSrc) continue;

      if (/^(https?:|data:|blob:|mailto:|ftp:)/i.test(rawSrc)) {
        continue;
      }

      let cleanSrc = rawSrc.split('?')[0].split('#')[0];
      try {
        cleanSrc = decodeURIComponent(cleanSrc);
      } catch (_) {}

      let absolutePath = '';
      if (cleanSrc.startsWith('file://')) {
        absolutePath = cleanSrc.replace(/^file:\/\//, '');
      } else if (cleanSrc.startsWith('/')) {
        absolutePath = cleanSrc;
      } else {
        absolutePath = this.resolveRelativePath(dir, cleanSrc);
      }

      try {
        let dataUrl = this.imageCache.get(absolutePath);
        if (!dataUrl) {
          dataUrl = await invoke<string>('read_image_data_url', { path: absolutePath });
          this.imageCache.set(absolutePath, dataUrl);
        }
        img.setAttribute('src', dataUrl);
        changed = true;
      } catch (err) {
        console.warn('Could not load local image:', absolutePath, err);
      }
    }

    return changed ? doc.body.innerHTML : html;
  }

  private async renderMarkdownWithImages(markdown: string, filePath: string): Promise<{ html: string; headings: HeadingItem[] }> {
    const renderRes = this.markdownEngine.render(markdown);
    const resolvedHtml = await this.resolveImages(renderRes.html, filePath);
    const theme = this.activeTheme;
    const html = await renderMermaidDiagrams(
      resolvedHtml,
      theme.mode,
      theme.mermaidVariables,
      theme.mermaidCacheKey
    );
    return {
      html,
      headings: renderRes.headings,
    };
  }

  public async openFile(filePath: string) {
    try {
      const fileInfo = await invoke<FileInfo>('read_file_content', { path: filePath });
      const canonicalPath = fileInfo.path;

      // Check if already open
      const existing = this.tabs.find((t) => t.filePath === canonicalPath);
      if (existing) {
        this.setActiveTab(existing.id);
        return;
      }

      const content = fileInfo.content;
      const { html, headings } = await this.renderMarkdownWithImages(content, canonicalPath);
      const fileName = canonicalPath.split(/[/\\]/).pop() || canonicalPath;
      const id = 'tab-' + Math.random().toString(36).substring(2, 9);

      const newTab: Tab = {
        id,
        filePath: canonicalPath,
        fileName,
        rawMarkdown: content,
        renderedHtml: html,
        headings,
        scrollTop: 0,
        undoStack: [{ text: content, selectionStart: 0, selectionEnd: 0 }],
        redoStack: [],
      };

      // Watch file in Rust
      await invoke('watch_file', { path: canonicalPath });

      this.tabs.push(newTab);
      this.setActiveTab(id);
    } catch (err) {
      console.error(`Failed to read file '${filePath}':`, err);
    }
  }

  public async closeTab(tabId: string) {
    const tabIndex = this.tabs.findIndex((t) => t.id === tabId);
    if (tabIndex === -1) return;

    const tab = this.tabs[tabIndex];

    // Unwatch in Rust
    try {
      await invoke('unwatch_file', { path: tab.filePath });
    } catch (err) {
      console.error('Error unwatching file:', err);
    }

    this.tabs.splice(tabIndex, 1);

    if (this.activeTabId === tabId) {
      if (this.tabs.length > 0) {
        const nextIndex = Math.min(tabIndex, this.tabs.length - 1);
        this.setActiveTab(this.tabs[nextIndex].id);
      } else {
        this.activeTabId = null;
        this.renderState();
      }
    } else {
      this.renderTabs();
    }
  }

  public setActiveTab(tabId: string) {
    if (this.activeTabId && this.activeTabId !== tabId) {
      if (this.isEditMode) {
        this.saveCurrentFile();
      }
      const currentTab = this.tabs.find((t) => t.id === this.activeTabId);
      if (currentTab) {
        currentTab.scrollTop = this.readingCanvas.scrollTop;
      }
    }

    this.activeTabId = tabId;
    this.closeSearch();
    this.renderState();

    const activeTab = this.getActiveTab();
    if (activeTab) {
      requestAnimationFrame(() => {
        if (!this.isEditMode) {
          this.readingCanvas.scrollTop = activeTab.scrollTop;
          this.updateScrollSpy();
        } else {
          this.markdownEditor.focus();
        }
      });
    }
  }

  public async toggleEditMode() {
    const activeTab = this.getActiveTab();
    if (!activeTab) return;

    this.isEditMode = !this.isEditMode;

    if (this.isEditMode) {
      // 1. Save the exact preview scroll position before switching to edit mode
      activeTab.scrollTop = this.readingCanvas.scrollTop;

      this.closeSearch();
      this.readingContainer.style.display = 'none';
      this.editorContainer.style.display = 'flex';
      this.readingCanvas.classList.add('edit-mode');
      this.readingCanvas.scrollTop = 0;
      this.editToggleBtn.classList.add('active');
      this.editToggleBtn.querySelector('.edit-icon')?.classList.add('hidden');
      this.editToggleBtn.querySelector('.preview-icon')?.classList.remove('hidden');

      this.markdownEditor.value = activeTab.rawMarkdown;
      this.lastSnapshotText = activeTab.rawMarkdown;
      if (activeTab.undoStack.length === 0) {
        activeTab.undoStack.push({
          text: activeTab.rawMarkdown,
          selectionStart: 0,
          selectionEnd: 0,
        });
      }
      this.updateLineNumbers();
      this.saveStatusIndicator.textContent = 'Saved';
      this.saveStatusIndicator.className = 'save-status';

      requestAnimationFrame(() => {
        this.markdownEditor.focus();
      });
    } else {
      // 2. Switching back to preview mode: save any pending edits
      await this.saveCurrentFile();

      const savedScrollPosition = activeTab.scrollTop;

      this.editorContainer.style.display = 'none';
      this.readingContainer.style.display = 'block';
      this.readingCanvas.classList.remove('edit-mode');
      this.editToggleBtn.classList.remove('active');
      this.editToggleBtn.querySelector('.preview-icon')?.classList.add('hidden');
      this.editToggleBtn.querySelector('.edit-icon')?.classList.remove('hidden');

      this.markdownBody.innerHTML = activeTab.renderedHtml;
      this.renderOutline();

      // Strictly restore the exact preview scroll position
      requestAnimationFrame(() => {
        this.readingCanvas.scrollTop = savedScrollPosition;
        requestAnimationFrame(() => {
          this.readingCanvas.scrollTop = savedScrollPosition;
          this.updateScrollSpy();
        });
      });
    }
  }

  private handleEditorKeyDown(e: KeyboardEvent) {
    const isCtrl = e.ctrlKey || e.metaKey;

    if (isCtrl && e.key.toLowerCase() === 's') {
      e.preventDefault();
      clearTimeout(this.autoSaveTimer);
      this.saveCurrentFile();
      return;
    }

    if (isCtrl && e.shiftKey && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      this.redo();
    } else if (isCtrl && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      this.undo();
    } else if (isCtrl && e.key.toLowerCase() === 'y') {
      e.preventDefault();
      this.redo();
    } else if (e.key === 'Tab' && !isCtrl && !e.altKey) {
      e.preventDefault();
      if (e.shiftKey) {
        this.outdentSelection();
      } else {
        this.indentSelection();
      }
    } else if (e.key === 'Enter' && !isCtrl && !e.shiftKey && !e.altKey) {
      if (this.handleEditorEnter()) {
        e.preventDefault();
      }
    }
  }

  private getEditorLineRange(): { start: number; end: number } {
    const value = this.markdownEditor.value;
    const selectionStart = this.markdownEditor.selectionStart;
    const selectionEnd = this.markdownEditor.selectionEnd;
    const start = value.lastIndexOf('\n', selectionStart - 1) + 1;
    let end: number;
    if (selectionEnd > selectionStart && value[selectionEnd - 1] === '\n') {
      end = selectionEnd - 1;
    } else {
      end = value.indexOf('\n', selectionEnd);
      if (end === -1) end = value.length;
    }
    return { start, end };
  }

  private indentSelection() {
    const editor = this.markdownEditor;
    const value = editor.value;
    const start = editor.selectionStart;
    const end = editor.selectionEnd;

    if (start === end) {
      this.pushUndoSnapshot();
      editor.value = value.slice(0, start) + '  ' + value.slice(end);
      editor.selectionStart = editor.selectionEnd = start + 2;
      this.updateLineNumbers();
      this.triggerAutoSave();
      return;
    }

    const range = this.getEditorLineRange();
    const block = value.slice(range.start, range.end);
    const updated = block
      .split('\n')
      .map((line) => (line.length > 0 ? '  ' + line : line))
      .join('\n');
    if (updated === block) return;

    this.pushUndoSnapshot();
    editor.value = value.slice(0, range.start) + updated + value.slice(range.end);
    editor.setSelectionRange(range.start, range.start + updated.length);
    this.updateLineNumbers();
    this.triggerAutoSave();
  }

  private outdentSelection() {
    const editor = this.markdownEditor;
    const value = editor.value;
    const range = this.getEditorLineRange();
    const block = value.slice(range.start, range.end);
    let changed = false;
    const updated = block
      .split('\n')
      .map((line) => {
        if (line.startsWith('\t')) {
          changed = true;
          return line.slice(1);
        }
        if (line.startsWith('  ')) {
          changed = true;
          return line.slice(2);
        }
        if (line.startsWith(' ')) {
          changed = true;
          return line.slice(1);
        }
        return line;
      })
      .join('\n');
    if (!changed) return;

    this.pushUndoSnapshot();
    editor.value = value.slice(0, range.start) + updated + value.slice(range.end);
    editor.setSelectionRange(range.start, range.start + updated.length);
    this.updateLineNumbers();
    this.triggerAutoSave();
  }

  private handleEditorEnter(): boolean {
    const editor = this.markdownEditor;
    const start = editor.selectionStart;
    const end = editor.selectionEnd;
    if (start !== end) return false;

    const value = editor.value;
    const lineStart = value.lastIndexOf('\n', start - 1) + 1;
    const lineBeforeCaret = value.slice(lineStart, start);

    // Lists: -, *, +, 1., 1)
    const listMatch = lineBeforeCaret.match(/^(\s*)([-*+]|\d+[.)])(\s+)(\[[ xX]\]\s+)?(.*)$/);
    if (listMatch) {
      const indent = listMatch[1];
      const marker = listMatch[2];
      const space = listMatch[3];
      const task = listMatch[4] ?? '';
      const content = listMatch[5] ?? '';

      if (content.trim() === '') {
        this.pushUndoSnapshot();
        editor.value = value.slice(0, lineStart) + value.slice(start);
        editor.selectionStart = editor.selectionEnd = lineStart;
        this.updateLineNumbers();
        this.triggerAutoSave();
        return true;
      }

      let nextMarker = marker;
      if (/^\d/.test(marker)) {
        const delimiter = marker.slice(-1);
        const number = parseInt(marker.slice(0, -1), 10);
        nextMarker = `${number + 1}${delimiter}`;
      }
      const nextTask = task ? '[ ] ' : '';
      const insertion = `\n${indent}${nextMarker}${space}${nextTask}`;
      this.pushUndoSnapshot();
      editor.value = value.slice(0, start) + insertion + value.slice(end);
      editor.selectionStart = editor.selectionEnd = start + insertion.length;
      this.updateLineNumbers();
      this.triggerAutoSave();
      return true;
    }

    // Blockquotes
    const quoteMatch = lineBeforeCaret.match(/^(\s*(?:>\s?)+)(.*)$/);
    if (quoteMatch) {
      const prefix = quoteMatch[1];
      const content = quoteMatch[2];
      if (content.trim() === '') {
        this.pushUndoSnapshot();
        editor.value = value.slice(0, lineStart) + value.slice(start);
        editor.selectionStart = editor.selectionEnd = lineStart;
        this.updateLineNumbers();
        this.triggerAutoSave();
        return true;
      }
      const insertion = `\n${prefix}`;
      this.pushUndoSnapshot();
      editor.value = value.slice(0, start) + insertion + value.slice(end);
      editor.selectionStart = editor.selectionEnd = start + insertion.length;
      this.updateLineNumbers();
      this.triggerAutoSave();
      return true;
    }

    // Preserve leading indentation for nested code or continuation lines
    const indentMatch = lineBeforeCaret.match(/^(\s+)(?=\S)/);
    if (indentMatch) {
      const insertion = `\n${indentMatch[1]}`;
      this.pushUndoSnapshot();
      editor.value = value.slice(0, start) + insertion + value.slice(end);
      editor.selectionStart = editor.selectionEnd = start + insertion.length;
      this.updateLineNumbers();
      this.triggerAutoSave();
      return true;
    }

    return false;
  }

  private pushUndoSnapshot() {
    const activeTab = this.getActiveTab();
    if (!activeTab || this.isUndoRedoing) return;

    const currentText = this.markdownEditor.value;
    if (this.lastSnapshotText !== currentText) {
      activeTab.undoStack.push({
        text: this.lastSnapshotText,
        selectionStart: this.markdownEditor.selectionStart,
        selectionEnd: this.markdownEditor.selectionEnd,
      });
      if (activeTab.undoStack.length > 100) {
        activeTab.undoStack.shift();
      }
      activeTab.redoStack = [];
      this.lastSnapshotText = currentText;
    }
  }

  private handleEditorInput() {
    if (this.isUndoRedoing) return;

    const currentText = this.markdownEditor.value;
    if (
      Math.abs(currentText.length - this.lastSnapshotText.length) > 5 ||
      currentText.endsWith(' ') ||
      currentText.endsWith('\n')
    ) {
      this.pushUndoSnapshot();
    }

    this.updateLineNumbers();
    this.triggerAutoSave();
  }

  private triggerAutoSave() {
    this.saveStatusIndicator.textContent = 'Saving...';
    this.saveStatusIndicator.className = 'save-status saving';

    clearTimeout(this.autoSaveTimer);
    this.autoSaveTimer = setTimeout(() => {
      this.saveCurrentFile();
    }, 400);
  }

  private async saveCurrentFile() {
    const activeTab = this.getActiveTab();
    if (!activeTab) return;

    const currentContent = this.markdownEditor.value;
    activeTab.rawMarkdown = currentContent;

    // Update rendered html & outline
    const { html, headings } = await this.renderMarkdownWithImages(currentContent, activeTab.filePath);
    activeTab.renderedHtml = html;
    activeTab.headings = headings;

    if (this.sidebarVisible) {
      this.renderOutline();
    }
    if (!this.isEditMode && this.activeTabId === activeTab.id) {
      this.markdownBody.innerHTML = activeTab.renderedHtml;
    }

    try {
      await invoke('write_file_content', {
        path: activeTab.filePath,
        content: currentContent,
      });

      this.saveStatusIndicator.textContent = 'Saved';
      this.saveStatusIndicator.className = 'save-status saved';
      setTimeout(() => {
        if (this.saveStatusIndicator.textContent === 'Saved') {
          this.saveStatusIndicator.className = 'save-status';
        }
      }, 1500);
    } catch (err) {
      console.error('Error auto-saving file:', err);
      this.saveStatusIndicator.textContent = 'Save error';
      this.saveStatusIndicator.className = 'save-status error';
    }
  }

  private undo() {
    const activeTab = this.getActiveTab();
    if (!activeTab || activeTab.undoStack.length === 0) return;

    this.isUndoRedoing = true;
    const currentEntry: HistoryEntry = {
      text: this.markdownEditor.value,
      selectionStart: this.markdownEditor.selectionStart,
      selectionEnd: this.markdownEditor.selectionEnd,
    };
    activeTab.redoStack.push(currentEntry);

    const prev = activeTab.undoStack.pop()!;
    this.markdownEditor.value = prev.text;
    this.lastSnapshotText = prev.text;
    this.markdownEditor.setSelectionRange(prev.selectionStart, prev.selectionEnd);
    this.isUndoRedoing = false;

    this.updateLineNumbers();
    this.triggerAutoSave();
  }

  private redo() {
    const activeTab = this.getActiveTab();
    if (!activeTab || activeTab.redoStack.length === 0) return;

    this.isUndoRedoing = true;
    const currentEntry: HistoryEntry = {
      text: this.markdownEditor.value,
      selectionStart: this.markdownEditor.selectionStart,
      selectionEnd: this.markdownEditor.selectionEnd,
    };
    activeTab.undoStack.push(currentEntry);

    const next = activeTab.redoStack.pop()!;
    this.markdownEditor.value = next.text;
    this.lastSnapshotText = next.text;
    this.markdownEditor.setSelectionRange(next.selectionStart, next.selectionEnd);
    this.isUndoRedoing = false;

    this.updateLineNumbers();
    this.triggerAutoSave();
  }

  private escapeHtml(text: string): string {
    return text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  private getEditorCursorLine(): number {
    const value = this.markdownEditor.value;
    const pos = this.markdownEditor.selectionStart ?? 0;
    let line = 0;
    for (let i = 0; i < pos && i < value.length; i++) {
      if (value.charCodeAt(i) === 10) line++;
    }
    return line;
  }

  private highlightMarkdownLine(line: string): string {
    if (line.length === 0) return '';

    if (/^\s{0,3}([-*_])(?:\s*\1){2,}\s*$/.test(line)) {
      return `<span class="md-hr">${this.escapeHtml(line)}</span>`;
    }

    const heading = line.match(/^(\s{0,3}#{1,6})(\s+)(.*)$/);
    if (heading) {
      return `<span class="md-heading-marker">${this.escapeHtml(heading[1])}</span>${heading[2]}<span class="md-heading">${this.highlightInline(heading[3])}</span>`;
    }

    const quote = line.match(/^(\s*(?:>\s?)+)(.*)$/);
    if (quote) {
      return `<span class="md-quote">${this.escapeHtml(quote[1])}${this.highlightInline(quote[2])}</span>`;
    }

    const list = line.match(/^(\s*)([-*+]|\d+[.)])(\s+)(.*)$/);
    if (list) {
      const [, indent, marker, space, rest] = list;
      const task = rest.match(/^(\[[ xX]\])(\s+)(.*)$/);
      if (task) {
        return `${indent}<span class="md-list-marker">${this.escapeHtml(marker)}</span>${space}<span class="md-task-marker">${this.escapeHtml(task[1])}</span>${task[2]}${this.highlightInline(task[3])}`;
      }
      return `${indent}<span class="md-list-marker">${this.escapeHtml(marker)}</span>${space}${this.highlightInline(rest)}`;
    }

    return this.highlightInline(line);
  }

  private highlightInline(text: string): string {
    const tokens: string[] = [];
    const stash = (html: string): string => {
      tokens.push(html);
      return `\u0000${tokens.length - 1}\u0000`;
    };

    let out = this.escapeHtml(text);

    out = out.replace(/(`+)([^`]+?)\1/g, (match) =>
      stash(`<span class="md-code">${match}</span>`)
    );

    out = out.replace(/(!?\[[^\]]*\]\([^)]*\))/g, (match) =>
      stash(`<span class="md-link">${match}</span>`)
    );

    out = out.replace(/~~(?=\S)(.+?)(?<=\S)~~/g, (match) =>
      stash(`<span class="md-strike">${match}</span>`)
    );

    out = out.replace(/(\*\*|__)(?=\S)(.+?)(?<=\S)\1/g, (match) =>
      stash(`<span class="md-strong">${match}</span>`)
    );

    out = out.replace(
      /(?:\*(?=\S)([^*\n]+?)(?<=\S)\*|(?<![\w])_(?=\S)([^_\n]+?)(?<=\S)_(?![\w]))/g,
      (match) => stash(`<span class="md-em">${match}</span>`)
    );

    let result = out;
    let previous = '';
    while (result !== previous) {
      previous = result;
      result = result.replace(/\u0000(\d+)\u0000/g, (_m, index: string) => tokens[Number(index)] ?? '');
    }
    return result;
  }

  private updateEditorHighlight() {
    if (!this.editorHighlight) return;
    const editor = this.markdownEditor;
    const width = editor.clientWidth;
    if (width > 0) {
      this.editorHighlight.style.width = `${width}px`;
    }

    const lines = editor.value.split('\n');
    const activeLine = this.getEditorCursorLine();
    this.currentEditorLine = activeLine;

    let inFence = false;
    let fenceChar = '';
    let fenceLength = 0;
    let html = '';

    for (let i = 0; i < lines.length; i++) {
      const rawLine = lines[i] ?? '';
      const fenceMatch = rawLine.match(/^\s{0,3}(`{3,}|~{3,})/);
      let content: string;
      let codeClass = '';

      if (fenceMatch) {
        const marker = fenceMatch[1];
        if (!inFence) {
          inFence = true;
          fenceChar = marker[0];
          fenceLength = marker.length;
          codeClass = 'code-line code-line-start';
        } else if (marker[0] === fenceChar && marker.length >= fenceLength) {
          inFence = false;
          fenceChar = '';
          fenceLength = 0;
          codeClass = 'code-line code-line-end';
        } else {
          codeClass = 'code-line';
        }
        content = `<span class="md-code-fence">${this.escapeHtml(rawLine)}</span>`;
      } else if (inFence) {
        codeClass = 'code-line';
        content = `<span class="md-code-block">${this.escapeHtml(rawLine)}</span>`;
      } else {
        content = this.highlightMarkdownLine(rawLine);
      }

      const classes = [codeClass, i === activeLine ? 'active-line' : ''].filter(Boolean).join(' ');
      const cls = classes ? ` class="${classes}"` : '';
      html += `<div${cls}>${content}</div>`;
    }

    // Give an unclosed fence's final line a rounded bottom edge.
    if (inFence) {
      const lastStart = html.lastIndexOf('<div');
      if (lastStart !== -1) {
        const segment = html.slice(lastStart);
        if (segment.includes('code-line') && !segment.includes('code-line-end')) {
          html = html.slice(0, lastStart) + segment.replace('code-line', 'code-line code-line-end');
        }
      }
    }

    this.editorHighlight.innerHTML = html;
    this.editorHighlight.scrollTop = editor.scrollTop;
  }

  private updateEditorStats() {
    if (!this.editorStats) return;
    const value = this.markdownEditor.value;
    const lineCount = value.split('\n').length;
    const trimmed = value.trim();
    const wordCount = trimmed ? trimmed.split(/\s+/).length : 0;
    this.editorStats.textContent =
      `${lineCount} ${lineCount === 1 ? 'line' : 'lines'} · ` +
      `${wordCount} ${wordCount === 1 ? 'word' : 'words'}`;
  }

  private updateActiveEditorLine() {
    if (!this.isEditMode || !this.editorHighlight) return;
    const line = this.getEditorCursorLine();
    if (line === this.currentEditorLine) return;

    const prevLine = this.editorHighlight.children[this.currentEditorLine] as HTMLElement | undefined;
    prevLine?.classList.remove('active-line');
    const nextLine = this.editorHighlight.children[line] as HTMLElement | undefined;
    nextLine?.classList.add('active-line');

    const prevNumber = this.editorLineNumbers?.children[this.currentEditorLine] as HTMLElement | undefined;
    prevNumber?.classList.remove('active');
    const nextNumber = this.editorLineNumbers?.children[line] as HTMLElement | undefined;
    nextNumber?.classList.add('active');

    this.currentEditorLine = line;
  }

  private updateLineNumbers() {
    if (!this.editorLineNumbers) return;
    this.updateEditorHighlight();

    const lineEls = this.editorHighlight?.children;
    const count = lineEls ? lineEls.length : 1;
    const activeLine = this.currentEditorLine;
    let numbersHtml = '';
    for (let i = 0; i < count; i++) {
      const h = lineEls && lineEls[i] ? (lineEls[i] as HTMLElement).getBoundingClientRect().height : 21.6;
      numbersHtml += `<div${i === activeLine ? ' class="active"' : ''} style="height: ${h}px">${i + 1}</div>`;
    }
    this.editorLineNumbers.innerHTML = numbersHtml;
    this.editorLineNumbers.scrollTop = this.markdownEditor.scrollTop;
    this.updateEditorStats();
  }

  private cycleTabs(direction: 1 | -1) {
    if (this.tabs.length <= 1) return;
    const currentIndex = this.tabs.findIndex((t) => t.id === this.activeTabId);
    if (currentIndex === -1) return;

    let nextIndex = (currentIndex + direction) % this.tabs.length;
    if (nextIndex < 0) nextIndex = this.tabs.length - 1;
    this.setActiveTab(this.tabs[nextIndex].id);
  }

  private async handleFileChanged(filePath: string, newContent: string) {
    const tab = this.tabs.find((t) => t.filePath === filePath);
    if (!tab) return;

    const { html, headings } = await this.renderMarkdownWithImages(newContent, tab.filePath);
    tab.rawMarkdown = newContent;
    tab.renderedHtml = html;
    tab.headings = headings;

    if (this.activeTabId === tab.id) {
      if (this.isEditMode) {
        if (document.activeElement !== this.markdownEditor) {
          this.markdownEditor.value = tab.rawMarkdown;
          this.lastSnapshotText = tab.rawMarkdown;
          this.updateLineNumbers();
        }
        if (this.sidebarVisible) {
          this.renderOutline();
        }
      } else {
        // PRESERVE SCROLL POSITION STRICTLY
        const previousScroll = this.readingCanvas.scrollTop;
        this.markdownBody.innerHTML = tab.renderedHtml;
        this.renderOutline();

        requestAnimationFrame(() => {
          this.readingCanvas.scrollTop = previousScroll;
          this.updateScrollSpy();
        });
      }
    }
  }

  private handleScroll() {
    if (this.isEditMode) return;
    const activeTab = this.getActiveTab();
    if (activeTab) {
      activeTab.scrollTop = this.readingCanvas.scrollTop;
    }
    this.updateScrollSpy();
  }

  private updateScrollSpy() {
    const activeTab = this.getActiveTab();
    if (!activeTab || activeTab.headings.length === 0) return;

    const headings = activeTab.headings;
    let activeHeadingId = headings[0].id;
    const scrollOffset = this.readingCanvas.scrollTop + 60;

    for (let i = 0; i < headings.length; i++) {
      const el = document.getElementById(headings[i].id);
      if (el) {
        if (el.offsetTop <= scrollOffset) {
          activeHeadingId = headings[i].id;
        } else {
          break;
        }
      }
    }

    const outlineLinks = this.outlineList.querySelectorAll('.outline-item');
    outlineLinks.forEach((link) => {
      if (link.getAttribute('data-id') === activeHeadingId) {
        link.classList.add('active');
      } else {
        link.classList.remove('active');
      }
    });
  }

  private openAbout() {
    this.closeSearch();
    this.aboutOverlay.classList.remove('hidden');
    this.aboutCloseBtn.focus();
  }

  private closeAbout() {
    if (this.aboutOverlay.classList.contains('hidden')) return;
    this.aboutOverlay.classList.add('hidden');
    this.aboutBtn.focus();
  }

  private toggleSidebar() {
    this.sidebarVisible = !this.sidebarVisible;
    if (this.sidebarVisible) {
      this.outlineSidebar.classList.remove('collapsed');
    } else {
      this.outlineSidebar.classList.add('collapsed');
    }
  }

  private setZoom(newZoom: number) {
    this.zoomLevel = Math.min(2.0, Math.max(0.7, Math.round(newZoom * 10) / 10));
    this.readingContainer.style.setProperty('--zoom-level', this.zoomLevel.toString());
  }

  private getActiveTab(): Tab | undefined {
    return this.tabs.find((t) => t.id === this.activeTabId);
  }

  public async exportPdf(theme: 'dark' | 'light') {
    const activeTab = this.getActiveTab();
    if (!activeTab) return;

    if (this.isEditMode) {
      await this.saveCurrentFile();
      this.markdownBody.innerHTML = activeTab.renderedHtml;
    }

    // Re-render diagrams for the requested export theme/palette.
    const palette = buildPdfPalette(this.dmsTheme, theme);
    const renderedMermaidHtml = await renderMermaidDiagrams(
      activeTab.renderedHtml,
      palette.mermaidTheme,
      palette.mermaidOverrides,
      palette.mermaidCacheKey
    );
    // Mermaid caps each SVG's intrinsic width via inline `max-width: Npx`.
    // Preserve that cap in print while still shrinking wide diagrams to the page width.
    const exportHtml = renderedMermaidHtml.replace(
      /(<svg\b[^>]*\bstyle="[^"]*?max-width:\s*)(\d+(?:\.\d+)?)px/gi,
      '$1min(100%, $2px)'
    );

    const defaultName = activeTab.fileName.replace(/\.(md|markdown|txt)$/i, '') + `-${theme}.pdf`;
    const bg = palette.bg;
    const text = palette.text;
    const heading = palette.heading;
    const hBorder = palette.hBorder;
    const codeBg = palette.codeBg;
    const codeBorder = palette.codeBorder;
    const codeColor = palette.codeColor;
    const linkColor = palette.linkColor;
    const blockquoteBg = palette.blockquoteBg;
    const blockquoteBorder = palette.blockquoteBorder;
    const blockquoteColor = palette.blockquoteColor;
    const tableHeaderBg = palette.tableHeaderBg;
    const tableBorder = palette.tableBorder;
    const katexColor = palette.katexColor;

    const highlightCss = getHighlightCss(palette.highlightMode);

    const htmlContent = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>${activeTab.fileName}</title>
  <style>
    ${katexCss}
  </style>
  <style>
    ${highlightCss}
  </style>
  <style>
    @page {
      size: A4;
      margin: 0 !important;
    }
    *, *::before, *::after {
      box-sizing: border-box !important;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    html, body {
      margin: 0 !important;
      padding: 0 !important;
      background-color: ${bg} !important;
      color: ${text} !important;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, 'Noto Sans Arabic', 'Tajawal', sans-serif !important;
      font-size: 14.5px !important;
      line-height: 1.65 !important;
      width: 100% !important;
      height: auto !important;
      overflow: visible !important;
    }
    .pdf-render-root {
      width: 100% !important;
      padding: 22mm 24mm !important;
      background-color: ${bg} !important;
      box-sizing: border-box !important;
    }
    .pdf-render-root > *:first-child {
      margin-top: 0 !important;
    }
    .pdf-render-root h1,
    .pdf-render-root h2,
    .pdf-render-root h3,
    .pdf-render-root h4,
    .pdf-render-root h5,
    .pdf-render-root h6 {
      color: ${heading} !important;
      font-weight: 700 !important;
      page-break-after: avoid !important;
      break-after: avoid !important;
    }
    .pdf-render-root h1 {
      font-size: 26px !important;
      margin-top: 10px !important;
      margin-bottom: 18px !important;
      padding-bottom: 8px !important;
      border-bottom: 1px solid ${hBorder} !important;
    }
    .pdf-render-root h2 {
      font-size: 20px !important;
      margin-top: 28px !important;
      margin-bottom: 12px !important;
      padding-bottom: 6px !important;
      border-bottom: 1px solid ${hBorder} !important;
    }
    .pdf-render-root h3 {
      font-size: 16px !important;
      margin-top: 22px !important;
      margin-bottom: 10px !important;
    }
    .pdf-render-root p {
      margin-bottom: 14px !important;
      color: ${text} !important;
    }
    .pdf-render-root a {
      color: ${linkColor} !important;
      text-decoration: none !important;
    }
    .pdf-render-root strong {
      font-weight: 600 !important;
      color: ${heading} !important;
    }
    .pdf-render-root code {
      font-family: 'JetBrains Mono', monospace !important;
      font-size: 13px !important;
      background-color: ${codeBg} !important;
      border: 1px solid ${codeBorder} !important;
      color: ${codeColor} !important;
      padding: 2px 5px !important;
      border-radius: 4px !important;
    }
    .pdf-render-root pre {
      background-color: ${codeBg} !important;
      border: 1px solid ${codeBorder} !important;
      padding: 14px 16px !important;
      border-radius: 6px !important;
      margin: 16px 0 !important;
      page-break-inside: avoid !important;
      break-inside: avoid !important;
    }
    .pdf-render-root pre code {
      background: transparent !important;
      border: none !important;
      padding: 0 !important;
      color: ${codeColor} !important;
    }
    .pdf-render-root blockquote {
      margin: 16px 0 !important;
      padding: 10px 16px !important;
      background-color: ${blockquoteBg} !important;
      border-left: 3px solid ${blockquoteBorder} !important;
      color: ${blockquoteColor} !important;
      border-radius: 0 4px 4px 0 !important;
      page-break-inside: avoid !important;
      break-inside: avoid !important;
    }
    .pdf-render-root table {
      width: 100% !important;
      border-collapse: collapse !important;
      margin: 16px 0 !important;
      page-break-inside: avoid !important;
      break-inside: avoid !important;
      border: 1px solid ${tableBorder} !important;
    }
    .pdf-render-root th,
    .pdf-render-root td {
      border: 1px solid ${tableBorder} !important;
      padding: 8px 12px !important;
      text-align: left !important;
    }
    .pdf-render-root th {
      background-color: ${tableHeaderBg} !important;
      color: ${heading} !important;
      font-weight: 600 !important;
    }
    .pdf-render-root td {
      color: ${text} !important;
    }
    .pdf-render-root ul,
    .pdf-render-root ol {
      margin-bottom: 14px !important;
      padding-left: 24px !important;
    }
    .pdf-render-root li {
      margin-bottom: 6px !important;
      color: ${text} !important;
    }
    .pdf-render-root .task-list-item {
      list-style-type: none !important;
      margin-left: -20px !important;
    }
    .pdf-render-root .task-list-item input[type="checkbox"] {
      appearance: none !important;
      -webkit-appearance: none !important;
      width: 15px !important;
      height: 15px !important;
      border: 1.5px solid ${palette.checkboxBorder} !important;
      border-radius: 4px !important;
      background-color: ${palette.checkboxBg} !important;
      margin-right: 8px !important;
      vertical-align: middle !important;
      position: relative !important;
    }
    .pdf-render-root .task-list-item input[type="checkbox"]:checked {
      background-color: ${palette.checkboxCheckedBg} !important;
      border-color: ${palette.checkboxCheckedBg} !important;
    }
    .pdf-render-root .task-list-item input[type="checkbox"]:checked::after {
      content: '' !important;
      position: absolute !important;
      left: 4px !important;
      top: 1px !important;
      width: 4px !important;
      height: 8px !important;
      border: solid ${palette.checkboxCheckColor} !important;
      border-width: 0 2px 2px 0 !important;
      transform: rotate(45deg) !important;
    }
    .pdf-render-root .katex {
      color: ${katexColor} !important;
    }
    .pdf-render-root .katex-display {
      page-break-inside: avoid !important;
      break-inside: avoid !important;
      margin: 14px 0 !important;
    }
    .pdf-render-root hr {
      border: none !important;
      height: 1px !important;
      background-color: ${hBorder} !important;
      margin: 24px 0 !important;
    }
    .pdf-render-root img {
      max-width: 100% !important;
      vertical-align: middle !important;
      page-break-inside: avoid !important;
      break-inside: avoid !important;
    }
    .pdf-render-root [align="center"],
    .pdf-render-root div[align="center"],
    .pdf-render-root p[align="center"] {
      text-align: center !important;
    }
    .pdf-render-root [align="center"] img,
    .pdf-render-root div[align="center"] img {
      margin-left: auto !important;
      margin-right: auto !important;
    }
    .pdf-render-root div[align="center"] h1,
    .pdf-render-root div[align="center"] h2,
    .pdf-render-root [align="center"] h1,
    .pdf-render-root [align="center"] h2 {
      border-bottom: none !important;
      padding-bottom: 0 !important;
    }
    .pdf-render-root [align="right"],
    .pdf-render-root div[align="right"],
    .pdf-render-root p[align="right"] {
      text-align: right !important;
    }
    .pdf-render-root [align="left"],
    .pdf-render-root div[align="left"],
    .pdf-render-root p[align="left"] {
      text-align: left !important;
    }
    .copy-code-btn {
      display: none !important;
    }
    .pdf-render-root .mermaid-block {
      margin: 16px 0 !important;
      padding: 14px !important;
      background-color: ${bg} !important;
      border: 1px solid ${codeBorder} !important;
      border-radius: 8px !important;
      page-break-inside: avoid !important;
      break-inside: avoid !important;
    }
    .pdf-render-root .mermaid-header {
      display: none !important;
    }
    .pdf-render-root .mermaid-diagram {
      display: block !important;
      padding: 0 !important;
      overflow: visible !important;
      background: transparent !important;
      background-image: none !important;
      text-align: center !important;
    }
    .pdf-render-root .mermaid-diagram svg {
      max-width: 100%;
      height: auto !important;
      filter: none !important;
      animation: none !important;
    }
    .pdf-render-root .mermaid-source {
      display: none !important;
    }
    /* RTL / Arabic support in PDF */
    .pdf-render-root [dir="rtl"] {
      text-align: right !important;
      direction: rtl !important;
    }
    .pdf-render-root .katex,
    .pdf-render-root .katex-display {
      direction: ltr !important;
      unicode-bidi: isolate !important;
    }
    .pdf-render-root blockquote[dir="rtl"],
    .pdf-render-root [dir="rtl"] blockquote {
      border-left: none !important;
      border-right: 3px solid ${blockquoteBorder} !important;
      border-radius: 4px 0 0 4px !important;
    }
    .pdf-render-root [dir="rtl"] ul,
    .pdf-render-root [dir="rtl"] ol {
      padding-left: 0 !important;
      padding-right: 24px !important;
    }
  </style>
</head>
<body>
  <div class="pdf-render-root markdown-body">
    ${exportHtml}
  </div>
</body>
</html>`;

    try {
      const savedPath = await invoke<string | null>('export_pdf_document', {
        htmlContent,
        defaultName,
      });
      if (savedPath) {
        this.saveStatusIndicator.textContent = 'PDF Exported';
        this.saveStatusIndicator.className = 'save-status saved';
        setTimeout(() => {
          if (this.saveStatusIndicator.textContent === 'PDF Exported') {
            this.saveStatusIndicator.className = 'save-status';
          }
        }, 2000);
      }
    } catch (err) {
      console.error('Failed to export PDF:', err);
    }
  }

  private renderState() {
    this.renderTabs();
    const activeTab = this.getActiveTab();

    if (!activeTab) {
      this.readingCanvas.classList.remove('edit-mode');
      this.readingContainer.style.display = 'none';
      this.editorContainer.style.display = 'none';
      this.editToggleBtn.style.display = 'none';
      this.exportDropdownContainer.style.display = 'none';
      this.emptyStateContainer.style.display = 'flex';
      this.outlineList.innerHTML = '<div class="outline-empty">No active document</div>';
      document.title = 'λView';
      return;
    }

    this.emptyStateContainer.style.display = 'none';
    this.editToggleBtn.style.display = 'flex';
    this.exportDropdownContainer.style.display = 'flex';

    if (this.isEditMode) {
      this.readingContainer.style.display = 'none';
      this.editorContainer.style.display = 'flex';
      this.readingCanvas.classList.add('edit-mode');
      this.readingCanvas.scrollTop = 0;
      this.editToggleBtn.classList.add('active');
      this.editToggleBtn.querySelector('.edit-icon')?.classList.add('hidden');
      this.editToggleBtn.querySelector('.preview-icon')?.classList.remove('hidden');

      this.markdownEditor.value = activeTab.rawMarkdown;
      this.lastSnapshotText = activeTab.rawMarkdown;
      this.updateLineNumbers();
    } else {
      this.editorContainer.style.display = 'none';
      this.readingContainer.style.display = 'block';
      this.readingCanvas.classList.remove('edit-mode');
      this.editToggleBtn.classList.remove('active');
      this.editToggleBtn.querySelector('.preview-icon')?.classList.add('hidden');
      this.editToggleBtn.querySelector('.edit-icon')?.classList.remove('hidden');

      this.markdownBody.innerHTML = activeTab.renderedHtml;
    }

    document.title = `${activeTab.fileName} - λView`;
    this.renderOutline();
  }

  private renderTabs() {
    this.tabsScrollArea.innerHTML = '';

    for (const tab of this.tabs) {
      const tabEl = document.createElement('div');
      tabEl.className = `tab-item ${tab.id === this.activeTabId ? 'active' : ''}`;
      tabEl.title = tab.filePath;

      // Status dot (6px #6B7280)
      const dot = document.createElement('span');
      dot.className = 'tab-status-dot';

      // Title
      const title = document.createElement('span');
      title.className = 'tab-title';
      title.textContent = tab.fileName;

      // Close button
      const closeBtn = document.createElement('button');
      closeBtn.className = 'tab-close-btn';
      closeBtn.title = 'Close tab (Ctrl+W)';
      closeBtn.innerHTML = `
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          <line x1="18" y1="6" x2="6" y2="18"/>
          <line x1="6" y1="6" x2="18" y2="18"/>
        </svg>
      `;

      closeBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.closeTab(tab.id);
      });

      // Tab click to activate
      tabEl.addEventListener('click', () => {
        this.setActiveTab(tab.id);
      });

      // Middle click to close
      tabEl.addEventListener('mousedown', (e) => {
        if (e.button === 1) {
          e.preventDefault();
          this.closeTab(tab.id);
        }
      });

      tabEl.appendChild(dot);
      tabEl.appendChild(title);
      tabEl.appendChild(closeBtn);

      this.tabsScrollArea.appendChild(tabEl);
    }
  }

  private renderOutline() {
    const activeTab = this.getActiveTab();
    if (!activeTab || activeTab.headings.length === 0) {
      this.outlineList.innerHTML = '<div class="outline-empty">No headings found</div>';
      return;
    }

    this.outlineList.innerHTML = '';

    for (const heading of activeTab.headings) {
      const a = document.createElement('a');
      a.className = `outline-item level-${heading.level}`;
      a.textContent = heading.text;
      a.setAttribute('data-id', heading.id);
      a.href = `#${heading.id}`;

      // Apply RTL direction for Arabic/Hebrew headings
      if (isRtlText(heading.text)) {
        a.setAttribute('dir', 'rtl');
      }

      a.addEventListener('click', (e) => {
        e.preventDefault();
        const targetEl = document.getElementById(heading.id);
        if (targetEl) {
          targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });

      this.outlineList.appendChild(a);
    }

    this.updateScrollSpy();
  }

  // ----------------------------------------------------
  // IN-PAGE SEARCH (Ctrl+F)
  // ----------------------------------------------------
  private openSearch() {
    if (this.tabs.length === 0) return;
    this.isSearchOpen = true;
    this.searchOverlay.classList.remove('hidden');
    this.searchInput.focus();
    this.searchInput.select();
    if (this.searchInput.value) {
      this.performSearch();
    }
  }

  private closeSearch() {
    this.isSearchOpen = false;
    this.searchOverlay.classList.add('hidden');
    this.clearSearchHighlights();
    this.searchCounter.textContent = '0 / 0';
  }

  private clearSearchHighlights() {
    const marks = this.markdownBody.querySelectorAll('mark.search-match');
    marks.forEach((mark) => {
      const parent = mark.parentNode;
      if (parent) {
        parent.replaceChild(document.createTextNode(mark.textContent || ''), mark);
        parent.normalize();
      }
    });
    this.searchMatches = [];
    this.currentMatchIndex = -1;
  }

  private performSearch() {
    this.clearSearchHighlights();
    const query = this.searchInput.value.trim();
    if (!query) {
      this.searchCounter.textContent = '0 / 0';
      return;
    }

    const walker = document.createTreeWalker(this.markdownBody, NodeFilter.SHOW_TEXT, null);
    const textNodes: Text[] = [];
    let node: Node | null;
    while ((node = walker.nextNode())) {
      // Don't search inside code copy buttons, hidden elements, or diagram blocks
      if (
        node.parentElement &&
        !node.parentElement.closest('.code-block-header') &&
        !node.parentElement.closest('.mermaid-block')
      ) {
        textNodes.push(node as Text);
      }
    }

    const lowerQuery = query.toLowerCase();
    const matches: HTMLElement[] = [];

    for (const textNode of textNodes) {
      const text = textNode.nodeValue || '';
      let lowerText = text.toLowerCase();
      let index = lowerText.indexOf(lowerQuery);

      if (index !== -1) {
        const frag = document.createDocumentFragment();
        let lastIndex = 0;

        while (index !== -1) {
          // Add pre-match text
          frag.appendChild(document.createTextNode(text.substring(lastIndex, index)));

          // Add marked match
          const mark = document.createElement('mark');
          mark.className = 'search-match';
          mark.textContent = text.substring(index, index + query.length);
          frag.appendChild(mark);
          matches.push(mark);

          lastIndex = index + query.length;
          index = lowerText.indexOf(lowerQuery, lastIndex);
        }

        // Add remaining text
        frag.appendChild(document.createTextNode(text.substring(lastIndex)));

        if (textNode.parentNode) {
          textNode.parentNode.replaceChild(frag, textNode);
        }
      }
    }

    this.searchMatches = matches;
    if (matches.length > 0) {
      this.currentMatchIndex = 0;
      this.updateActiveMatch();
    } else {
      this.searchCounter.textContent = '0 / 0';
    }
  }

  private navigateSearch(step: 1 | -1) {
    if (this.searchMatches.length === 0) return;
    this.currentMatchIndex = (this.currentMatchIndex + step + this.searchMatches.length) % this.searchMatches.length;
    this.updateActiveMatch();
  }

  private updateActiveMatch() {
    for (let i = 0; i < this.searchMatches.length; i++) {
      if (i === this.currentMatchIndex) {
        this.searchMatches[i].classList.add('active-match');
        this.searchMatches[i].scrollIntoView({ behavior: 'smooth', block: 'center' });
      } else {
        this.searchMatches[i].classList.remove('active-match');
      }
    }
    this.searchCounter.textContent = `${this.currentMatchIndex + 1} / ${this.searchMatches.length}`;
  }
}

// Instantiate App
window.addEventListener('DOMContentLoaded', () => {
  new MDViewerApp();
});
