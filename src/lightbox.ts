const MIN_ZOOM = 0.25;
const MAX_ZOOM = 5;
const FIT_PADDING = 36;

export class DiagramLightbox {
  private overlay: HTMLElement | null = null;
  private viewport: HTMLElement | null = null;
  private stage: HTMLElement | null = null;
  private zoomLabel: HTMLElement | null = null;
  private isOpen = false;
  private zoom = 1;
  private fitZoom = 1;
  private panX = 0;
  private panY = 0;
  private dragging = false;
  private dragStartX = 0;
  private dragStartY = 0;
  private dragOriginX = 0;
  private dragOriginY = 0;

  constructor() {
    window.addEventListener('keydown', (event) => this.handleKeyDown(event), true);
  }

  public open(svg: SVGSVGElement): void {
    this.ensureOverlay();
    if (!this.overlay || !this.viewport || !this.stage) return;

    this.stage.innerHTML = '';

    const rect = svg.getBoundingClientRect();
    const viewBox = svg.viewBox?.baseVal;
    const width = rect.width || viewBox?.width || 800;
    const height = rect.height || viewBox?.height || 600;

    const clone = svg.cloneNode(true) as SVGSVGElement;
    clone.removeAttribute('id');
    clone.style.maxWidth = 'none';
    clone.style.width = `${width}px`;
    clone.style.height = `${height}px`;
    clone.style.display = 'block';
    this.stage.style.width = `${width}px`;
    this.stage.style.height = `${height}px`;
    this.stage.appendChild(clone);

    this.overlay.classList.remove('hidden');
    this.isOpen = true;

    const availableWidth = Math.max(100, this.viewport.clientWidth - FIT_PADDING * 2);
    const availableHeight = Math.max(100, this.viewport.clientHeight - FIT_PADDING * 2);
    this.fitZoom = Math.min(1, availableWidth / width, availableHeight / height);
    this.zoom = this.fitZoom;
    this.panX = 0;
    this.panY = 0;
    this.applyTransform();
  }

  public close(): void {
    if (!this.isOpen || !this.overlay) return;
    this.isOpen = false;
    this.dragging = false;
    this.overlay.classList.add('hidden');
    if (this.stage) this.stage.innerHTML = '';
  }

  private setZoom(next: number): void {
    this.zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, next));
    this.applyTransform();
  }

  private resetView(): void {
    this.zoom = this.fitZoom;
    this.panX = 0;
    this.panY = 0;
    this.applyTransform();
  }

  private applyTransform(): void {
    if (this.stage) {
      this.stage.style.transform = `translate(${this.panX}px, ${this.panY}px) scale(${this.zoom})`;
    }
    if (this.zoomLabel) {
      this.zoomLabel.textContent = `${Math.round((this.zoom / this.fitZoom) * 100)}%`;
    }
  }

  private handleKeyDown(event: KeyboardEvent): void {
    if (!this.isOpen) return;

    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopImmediatePropagation();
      this.close();
      return;
    }

    const isCtrl = event.ctrlKey || event.metaKey;
    if (!isCtrl) return;

    if (event.key === '=' || event.key === '+') {
      event.preventDefault();
      event.stopImmediatePropagation();
      this.setZoom(this.zoom * 1.15);
    } else if (event.key === '-') {
      event.preventDefault();
      event.stopImmediatePropagation();
      this.setZoom(this.zoom / 1.15);
    } else if (event.key === '0') {
      event.preventDefault();
      event.stopImmediatePropagation();
      this.resetView();
    }
  }

  private ensureOverlay(): void {
    if (this.overlay) return;

    const overlay = document.createElement('div');
    overlay.className = 'diagram-lightbox hidden';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', 'Diagram preview');
    overlay.innerHTML = `
      <div class="diagram-lightbox-toolbar">
        <span class="diagram-lightbox-title">Diagram</span>
        <div class="diagram-lightbox-controls">
          <button class="diagram-lightbox-btn" data-action="zoom-out" title="Zoom out (Ctrl+-)" aria-label="Zoom out">−</button>
          <span class="diagram-lightbox-zoom">100%</span>
          <button class="diagram-lightbox-btn" data-action="zoom-in" title="Zoom in (Ctrl+=)" aria-label="Zoom in">+</button>
          <button class="diagram-lightbox-btn" data-action="zoom-reset" title="Reset view (Ctrl+0)">Reset</button>
          <button class="diagram-lightbox-btn" data-action="close" title="Close (Esc)" aria-label="Close preview">Close</button>
        </div>
      </div>
      <div class="diagram-lightbox-viewport">
        <div class="diagram-lightbox-stage"></div>
      </div>
    `;

    document.body.appendChild(overlay);

    const viewport = overlay.querySelector<HTMLElement>('.diagram-lightbox-viewport')!;
    const stage = overlay.querySelector<HTMLElement>('.diagram-lightbox-stage')!;
    const zoomLabel = overlay.querySelector<HTMLElement>('.diagram-lightbox-zoom')!;

    this.overlay = overlay;
    this.viewport = viewport;
    this.stage = stage;
    this.zoomLabel = zoomLabel;

    overlay.addEventListener('click', (event) => {
      const target = event.target as HTMLElement;
      const actionBtn = target.closest<HTMLButtonElement>('[data-action]');
      if (!actionBtn) return;
      const action = actionBtn.getAttribute('data-action');
      if (action === 'zoom-in') this.setZoom(this.zoom * 1.15);
      else if (action === 'zoom-out') this.setZoom(this.zoom / 1.15);
      else if (action === 'zoom-reset') this.resetView();
      else if (action === 'close') this.close();
    });

    viewport.addEventListener(
      'wheel',
      (event) => {
        if (!this.isOpen) return;
        event.preventDefault();
        this.setZoom(event.deltaY < 0 ? this.zoom * 1.12 : this.zoom / 1.12);
      },
      { passive: false }
    );

    viewport.addEventListener('pointerdown', (event) => {
      if (event.button !== 0) return;
      this.dragging = true;
      this.dragStartX = event.clientX;
      this.dragStartY = event.clientY;
      this.dragOriginX = this.panX;
      this.dragOriginY = this.panY;
      viewport.classList.add('dragging');
      viewport.setPointerCapture(event.pointerId);
    });

    viewport.addEventListener('pointermove', (event) => {
      if (!this.dragging) return;
      this.panX = this.dragOriginX + (event.clientX - this.dragStartX);
      this.panY = this.dragOriginY + (event.clientY - this.dragStartY);
      this.applyTransform();
    });

    const endDrag = (event: PointerEvent) => {
      if (!this.dragging) return;
      this.dragging = false;
      viewport.classList.remove('dragging');
      if (viewport.hasPointerCapture(event.pointerId)) {
        viewport.releasePointerCapture(event.pointerId);
      }
    };

    viewport.addEventListener('pointerup', endDrag);
    viewport.addEventListener('pointercancel', endDrag);

    viewport.addEventListener('dblclick', () => {
      if (Math.abs(this.zoom - this.fitZoom) < 0.001) {
        this.setZoom(Math.min(MAX_ZOOM, this.fitZoom * 2));
      } else {
        this.resetView();
      }
    });
  }
}
