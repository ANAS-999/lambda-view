# MDPeek: Fast Desktop Markdown

Welcome to **MDPeek**, a fast, lightweight desktop Markdown viewer and editor built with Tauri v2 for Linux (Wayland / Fedora).

## Features Overview

Here is a quick breakdown of what makes this viewer great:

- **Zero Electron bloat:** Native WebKitGTK and Rust.
- **Instant Outline:** Auto-generated `ON THIS PAGE` table of contents with scroll-spy.
- **Live Disk Reload:** Modifying this file on disk immediately updates the view while keeping scroll position.

### Task Checklist

- [x] Tauri v2 Rust backend with `notify` file watching
- [x] Multi-tab interface (`Ctrl+O`, `Ctrl+W`, `Ctrl+Tab`)
- [x] Keyboard shortcuts (`Ctrl+B` sidebar toggle, `Ctrl+F` search)
- [ ] Future mobile and cross-platform extensions

## Mathematical Equations

Inline math rendering works seamlessly: Euler's identity is $e^{i\pi} + 1 = 0$, and Einstein's mass-energy formula is $E = mc^2$.

Block equations render beautifully with KaTeX:

$$
\int_{-\infty}^{\infty} e^{-x^2} dx = \sqrt{\pi}
$$

And the quadratic formula:

$$
x = \frac{-b \pm \sqrt{b^2 - 4ac}}{2a}
$$

## Code Blocks & Syntax Highlighting

Here is an example in Rust:

```rust
use notify::{Watcher, RecommendedWatcher, RecursiveMode};
use std::path::Path;

fn watch_document<P: AsRef<Path>>(path: P) -> notify::Result<()> {
    let mut watcher = notify::recommended_watcher(|res| {
        println!("File change event: {:?}", res);
    })?;
    watcher.watch(path.as_ref(), RecursiveMode::NonRecursive)?;
    Ok(())
}
```

And TypeScript:

```typescript
export interface Tab {
  id: string;
  filePath: string;
  fileName: string;
  scrollTop: number;
}
```

## Data Tables

| Feature | MDViewer (Tauri v2) | Traditional Electron App |
| :--- | :--- | :--- |
| **Startup Time** | ~120ms | ~1500ms - 3000ms |
| **Idle Memory** | ~40 MB | ~300 MB+ |
| **Backend** | Native Rust binary | Bundled Chromium + Node |
| **Wayland Support** | Native GTK3 / Wayland | Heavy flags needed |

### Notes and Blockquotes

> MDHero visual design language: `#141414` app background, `#1A1A1A` reading canvas, `#2A2A2A` subtle borders, and `#38BDF8` active pills.

Enjoy reading your Markdown files!