<div align="center">

<img src="src/assets/logo.svg" alt="MDPeek Logo" width="128" height="128" />

# MDPeek

**A blazing-fast, ultra-lightweight desktop Markdown viewer, editor, and PDF exporter with zero Electron bloat.**

[![Tauri v2](https://img.shields.io/badge/Tauri-v2-24C8DB?logo=tauri&logoColor=white)](https://tauri.app/)
[![Rust](https://img.shields.io/badge/Rust-Backend-dea584?logo=rust&logoColor=white)](https://www.rust-lang.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-Frontend-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![WebKitGTK](https://img.shields.io/badge/WebKitGTK-Native%20Linux-4A90E2)](https://webkitgtk.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

</div>

---

## ⚡ Overview

**MDPeek** is a native Linux desktop application built for developers, writers, and technical readers who want a distraction-free, high-performance Markdown experience.

Unlike Electron-based Markdown viewers that consume hundreds of megabytes of RAM and take seconds to open, MDPeek leverages **Tauri v2**, **Rust**, and native **WebKitGTK** on Linux (Wayland / X11). The result is instantaneous startup, a tiny ~8MB release binary, and less than 50MB of memory usage.

---

## ✨ Features

- 🚀 **Zero Electron Bloat:** Native WebKitGTK and Rust backend. Instant startup with zero white-flash splash screen.
- 📑 **Multi-Tab Interface:** Open multiple `.md` files at once. Seamlessly navigate tabs via `Ctrl+Tab` or click.
- 🧭 **Dynamic Outline Navigation:** Automatically parses document headers (`H1`, `H2`, `H3`) and builds an interactive table of contents with dynamic scroll-spy tracking.
- 🔄 **Live Disk Synchronization:** Automatically watches open files on disk using Rust's `notify` crate. External edits reload instantly while preserving your exact reading position.
- ✏️ **Built-in Code Editor (`Ctrl+E`):** Toggle between rendered preview and a clean code editor with auto-save to disk, undo/redo history, dynamic line numbers, and indentation support.
- 🖨️ **Direct PDF Export:**
  - **Dark Mode:** Exact full-bleed `#1A1A1A` preview theme with edge-to-edge styling, inlined syntax highlighting, and clean margins.
  - **Light Mode:** High-contrast, clean paper styling with `#FFFFFF` background.
  - **Native Save Picker:** Select your destination folder directly via native file explorer with zero printer dialog friction.
- 📐 **Rich Math & Syntax Highlighting:**
  - Full **KaTeX** math typesetting for inline (`$E=mc^2$`) and block equations (`$$\int_{-\infty}^\infty e^{-x^2} dx = \sqrt{\pi}$$`).
  - GitHub-flavored Markdown: tables, task lists, code block syntax highlighting, and one-click copy buttons.
- 🔍 **In-Page Search (`Ctrl+F`):** Rapid in-page text search with match highlights and previous/next navigation.
- 🐧 **Linux Desktop Integration:** Single-instance CLI listener (forwards arguments to running instance) and FreeDesktop `.desktop` file integration.

---

## ⌨️ Keyboard Shortcuts

| Shortcut | Description |
| :--- | :--- |
| `Ctrl + O` | Open file picker (`.md`, `.markdown`, `.txt`) |
| `Ctrl + W` | Close current tab (or middle-click on tab) |
| `Ctrl + E` | Toggle between Rendered Preview and Code Editor |
| `Ctrl + B` / `Ctrl + \` | Toggle table of contents outline sidebar |
| `Ctrl + F` | Open in-page search |
| `Ctrl + Tab` | Next tab |
| `Ctrl + Shift + Tab` | Previous tab |
| `Ctrl + =` / `Ctrl + +` | Zoom in reading pane |
| `Ctrl + -` | Zoom out reading pane |
| `Ctrl + 0` | Reset zoom to 100% |
| `Ctrl + Z` | Undo edit (in editor mode) |
| `Ctrl + Shift + Z` / `Ctrl + Y` | Redo edit (in editor mode) |

---

## 🛠️ Prerequisites & Dependencies

### Linux (Fedora / RHEL / CentOS)
```bash
sudo dnf install -y webkit2gtk4.1-devel gtk3-devel openssl-devel libappindicator-gtk3-devel librsvg2-devel
```

### Linux (Debian / Ubuntu / Linux Mint)
```bash
sudo apt-get update && sudo apt-get install -y libwebkit2gtk-4.1-dev libgtk-3-dev libssl-dev libayatana-appindicator3-dev librsvg2-dev
```

### Toolchains
- **Node.js** (v18+ recommended) & `npm`
- **Rust** (stable toolchain via `rustup`)

---

## 📦 Building from Source

1. **Clone the repository:**
   ```bash
   git clone https://github.com/your-username/mdpeek.git
   cd mdpeek
   ```

2. **Install frontend dependencies:**
   ```bash
   npm install
   ```

3. **Run in Development Mode:**
   ```bash
   npm run tauri dev
   ```

4. **Build Optimized Release Binary:**
   ```bash
   npm run build
   cd src-tauri && cargo build --release
   ```
   The compiled release binary is located at `src-tauri/target/release/mdpeek`.

---

## 🚀 Running MDPeek

You can launch MDPeek directly from the terminal with one or more files:

```bash
# Launch with one or multiple documents
./mdpeek document.md notes.md README.md
```

If MDPeek is already running, invoking `./mdpeek newfile.md` will open `newfile.md` in a new tab inside the existing window and bring it to focus.

---

## 🖥️ Desktop Entry & File Associations

To register MDPeek as your default Markdown viewer on Linux:

1. Copy the desktop entry to your applications directory:
   ```bash
   cp mdpeek.desktop ~/.local/share/applications/
   ```

2. Set default application for Markdown files:
   ```bash
   gio mime text/markdown mdpeek.desktop
   gio mime text/x-markdown mdpeek.desktop
   ```

---

## 🏗️ Architecture

```
mdpeek/
├── src-tauri/              # Rust backend
│   ├── src/
│   │   ├── lib.rs          # File watching, single instance listener, headless PDF export
│   │   └── main.rs         # Tauri application entrypoint
│   ├── Cargo.toml          # Rust dependencies (Tauri v2, webkit2gtk, notify, rfd)
│   └── tauri.conf.json     # Window dimensions, bundle configs & permissions
├── src/                    # Frontend application
│   ├── markdown.ts         # Markdown-It pipeline with KaTeX, anchors & code highlighter
│   ├── style.css           # Styling, typography & theme definitions
│   ├── main.ts             # State machine (tabs, outline, editor, live reload)
│   └── assets/             # Brand logos and vector graphics
├── index.html              # HTML structure with critical splash screen
└── package.json            # Vite, TypeScript, and frontend dependencies
```

---

## 📄 License

This project is open-source and available under the [MIT License](LICENSE).

---

<div align="center">
Crafted by <b>Anas</b>
</div>
