<div align="center">

<img src="src/assets/logo.svg" alt="λView logo" width="128" height="128" />

# λView

**A fast, lightweight desktop Markdown viewer, editor, and PDF exporter built with Tauri, Rust, and TypeScript.**

[![CI](https://github.com/ANAS-999/lambda-view/actions/workflows/ci.yml/badge.svg)](https://github.com/ANAS-999/lambda-view/actions/workflows/ci.yml)
[![Tauri v2](https://img.shields.io/badge/Tauri-v2-24C8DB?logo=tauri&logoColor=white)](https://tauri.app/)
[![Rust](https://img.shields.io/badge/Rust-Backend-dea584?logo=rust&logoColor=white)](https://www.rust-lang.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-Frontend-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

</div>

---

## Overview

**λView** is a native desktop Markdown application for developers, writers, and technical readers who want a fast, distraction-free reading and editing experience without Electron bloat.

It uses **Tauri v2**, **Rust**, and the operating system's native webview — **WebKitGTK** on Linux (Wayland and X11) and **WebView2** on Windows. The result is fast startup, a small binary, and low memory usage.

On Linux with [DankMaterialShell](https://github.com/AvengeMedia/DankMaterialShell) (DMS), λView automatically follows your DMS palette, light/dark mode, and live theme changes. Without a DMS palette, it uses its built-in dark cyan theme.

---

## Screenshots

<div align="center">
  <img src="screenshots/screenshot0.png" alt="λView welcome screen with Open Markdown File button and keyboard shortcuts" width="48%" />
  <img src="screenshots/screenshot1.png" alt="λView reading view with task lists and rendered math" width="48%" />
  <br />
  <img src="screenshots/screenshot2.png" alt="λView showing KaTeX equations and a syntax-highlighted Rust code block" width="48%" />
  <img src="screenshots/screenshot3.png" alt="λView rendering a Mermaid entity relationship diagram" width="48%" />
</div>

---

## Features

- **Multi-tab workspace:** Open several Markdown files at once and switch between them with `Ctrl+Tab`.
- **Outline navigation:** Automatic table of contents for headings with scroll-spy highlighting.
- **Live disk reload:** Open files are watched with Rust's `notify` crate; external edits reload instantly while preserving your reading position.
- **Built-in editor (`Ctrl+E`):**
  - Markdown syntax highlighting with active-line highlighting.
  - Line numbers and live line/word counts.
  - Auto-save to disk, custom undo/redo history, and explicit save with `Ctrl+S`.
  - Smart list, task-list, and blockquote continuation on `Enter`.
  - Indent/outdent selected lines with `Tab` / `Shift+Tab`.
- **Mermaid diagrams:** Inline SVG rendering with theme-aware colors, source-code toggle, fullscreen lightbox, and an error fallback.
- **Math and code:** KaTeX math typesetting, GitHub-flavored Markdown, syntax-highlighted code blocks, and one-click copy buttons.
- **In-page search (`Ctrl+F`):** Match highlighting with previous/next navigation.
- **PDF export (Linux):** Export dark or light PDFs that follow your current palette, including rendered Mermaid diagrams and print styling.
- **System-aware theming:** Follows the DankMaterialShell palette on Linux, including live palette updates across the UI and diagrams.
- **Single-instance CLI:** Opening another file while λView is running adds it as a new tab in the existing window.
- **Rich Markdown support:** Tables, task lists, blockquotes, images, relative links, and smooth `#anchor` scrolling.

---

## Installation

### Option A: Install a release build

Download the latest installers or bundles from the [Releases page](https://github.com/ANAS-999/lambda-view/releases).

#### Ubuntu / Debian

Install the `.deb` package (replace the filename with the downloaded asset):

```bash
sudo apt update
sudo apt install ./lview_*.deb
```

Then launch **λView** from your application menu, or run the internal executable:

```bash
lview ~/Documents/notes.md
```

You can also use the `.AppImage` from the release:

```bash
chmod +x lview_*.AppImage
./lview_*.AppImage ~/Documents/notes.md
```

#### Fedora

Install the `.rpm` package (replace the filename with the downloaded asset):

```bash
sudo dnf install ./lview-*.rpm
```

Or use the portable `.AppImage`:

```bash
chmod +x lview-*.AppImage
./lview-*.AppImage ~/Documents/notes.md
```

#### Windows

1. Download either the `.msi` or the `-setup.exe` (NSIS) installer from the Releases page.
2. Run the installer and follow the prompts.
3. Launch **λView** from the Start menu.

The Windows builds are not code-signed yet, so Windows SmartScreen may warn on first launch. Choose **More info → Run anyway** to continue.

> **Note:** Viewing, editing, Mermaid diagrams, theming, and search work on Windows. PDF export currently uses the Linux WebKitGTK print pipeline and is available on Linux builds.

### Option B: Build from source

#### Prerequisites by platform

##### Fedora

Install the system libraries and build tools:

```bash
sudo dnf install -y \
  webkit2gtk4.1-devel \
  gtk3-devel \
  libappindicator-gtk3-devel \
  librsvg2-devel \
  openssl-devel
```

You also need:

- [Node.js](https://nodejs.org/) 18 or newer (LTS recommended) with `npm`
- [Rust](https://www.rust-lang.org/tools/install) stable via `rustup`

##### Ubuntu / Debian

Install the system libraries and build tools:

```bash
sudo apt update
sudo apt install -y \
  libwebkit2gtk-4.1-dev \
  build-essential \
  curl \
  wget \
  file \
  libxdo-dev \
  libssl-dev \
  libayatana-appindicator3-dev \
  librsvg2-dev
```

You also need:

- [Node.js](https://nodejs.org/) 18 or newer (LTS recommended) with `npm`
- [Rust](https://www.rust-lang.org/tools/install) stable via `rustup`

##### Windows

You need Windows 10 or 11 (64-bit) and:

- [Node.js LTS](https://nodejs.org/) with `npm`
- [Rust](https://www.rust-lang.org/tools/install) with the MSVC toolchain (`rustup default stable-msvc`)
- **Microsoft C++ Build Tools** with the **Desktop development with C++** workload
- **Microsoft Edge WebView2 Runtime** (preinstalled on Windows 11 and most Windows 10 systems; install the Evergreen Runtime if missing)

With `winget`, the core toolchain can be installed from PowerShell:

```powershell
winget install --id OpenJS.NodeJS.LTS -e
winget install --id Rustlang.Rustup -e
winget install --id Microsoft.VisualStudio.2022.BuildTools -e --override "--wait --passive --add Microsoft.VisualStudio.Workload.VCTools --includeRecommended"
winget install --id Microsoft.EdgeWebView2Runtime -e
```

Open a new terminal after installation so the updated `PATH` is available.

#### Clone and build

```bash
git clone https://github.com/ANAS-999/lambda-view.git
cd lambda-view
npm install
```

Run in development mode:

```bash
npm run tauri dev
```

Build a release application with installers/bundles:

```bash
npm run tauri build
```

Build outputs:

| Platform | Executable | Bundles |
| :--- | :--- | :--- |
| Linux | `src-tauri/target/release/lview` | `src-tauri/target/release/bundle/deb/`, `rpm/`, `appimage/` |
| Windows | `src-tauri\target\release\lview.exe` | `src-tauri\target\release\bundle\nsis\`, `msi\` |

> The visible product name is **λView**. The ASCII package and executable name is `lview`, so the built binary and release assets are named `lview` / `lview.exe`.

---

## Running λView

From a release build or bundled install:

```bash
# Linux
lview document.md notes.md README.md
```

```powershell
# Windows
lview.exe document.md notes.md README.md
```

From the repository after building:

```bash
# Linux
./src-tauri/target/release/lview document.md
```

```powershell
# Windows
.\src-tauri\target\release\lview.exe document.md
```

If λView is already running, opening another file adds it as a new tab in the existing window and focuses it.

---

## Linux desktop integration

The `.deb` and `.rpm` packages install the desktop entry and icons automatically.

For a standalone binary or AppImage, you can create a launcher entry manually:

```bash
mkdir -p ~/.local/share/applications ~/.local/share/icons/hicolor/scalable/apps
cp src/assets/logo.svg ~/.local/share/icons/hicolor/scalable/apps/lview.svg

cat > ~/.local/share/applications/lview.desktop <<'EOF'
[Desktop Entry]
Name=λView
Comment=Fast, lightweight Markdown viewer and editor
Exec=/absolute/path/to/lview %F
Icon=lview
Terminal=false
Type=Application
Categories=Utility;TextEditor;Viewer;
MimeType=text/markdown;text/x-markdown;text/plain;
StartupNotify=true
EOF
```

Update `Exec=` to the absolute path of your binary, then register λView for Markdown files:

```bash
gio mime text/markdown lview.desktop
gio mime text/x-markdown lview.desktop
```

---

## DankMaterialShell theming

On Linux, λView reads the active DankMaterialShell palette from:

1. `$XDG_STATE_HOME/dms/dms-colors.json` (defaults to `~/.local/state/dms/dms-colors.json`)
2. `$XDG_CACHE_HOME/dms/dms-colors.json` (defaults to `~/.cache/dms/dms-colors.json`)

When found, λView maps the DMS dark/light colors to the interface, syntax highlighting, Mermaid diagrams, and PDF export palettes, and updates live when DMS writes a new palette. When no DMS palette exists, the default dark cyan theme is used.

---

## Keyboard Shortcuts

| Shortcut | Description |
| :--- | :--- |
| `Ctrl + O` | Open file picker (`.md`, `.markdown`, `.txt`) |
| `Ctrl + W` | Close current tab (or middle-click on a tab) |
| `Ctrl + E` | Toggle between rendered preview and the code editor |
| `Ctrl + S` | Save the current file immediately |
| `Ctrl + B` / `Ctrl + \` | Toggle the outline sidebar |
| `Ctrl + F` | Open in-page search |
| `Ctrl + Tab` | Next tab |
| `Ctrl + Shift + Tab` | Previous tab |
| `Ctrl + =` / `Ctrl + +` | Zoom in |
| `Ctrl + -` | Zoom out |
| `Ctrl + 0` | Reset zoom to 100% |
| `Ctrl + Z` | Undo (editor mode) |
| `Ctrl + Shift + Z` / `Ctrl + Y` | Redo (editor mode) |
| `Tab` / `Shift + Tab` | Indent / outdent selected lines (editor mode) |
| `Enter` | Continue lists, task lists, and blockquotes (editor mode) |

---

## Project structure

```text
.
├── .github/workflows/       # CI and release workflows
├── src/                     # Frontend (TypeScript + Vite)
│   ├── assets/
│   │   └── logo.svg         # λView app logo
│   ├── lightbox.ts          # Fullscreen Mermaid diagram lightbox
│   ├── main.ts              # App state, tabs, editor, search, PDF export
│   ├── markdown.ts          # Markdown-it pipeline, KaTeX, anchors, code highlighting
│   ├── mermaid.ts           # Mermaid rendering, theming, and caching
│   ├── style.css            # Theme variables, layout, editor, and print styles
│   ├── theme.ts             # DMS palette parsing and theme mapping
│   └── vite-env.d.ts
├── src-tauri/               # Rust backend
│   ├── icons/               # Generated application icons
│   ├── src/
│   │   ├── lib.rs           # File watching, DMS watcher, PDF export, Tauri commands
│   │   └── main.rs          # Application entrypoint
│   ├── capabilities/        # Tauri permissions
│   ├── Cargo.toml
│   └── tauri.conf.json
├── index.html               # App shell, splash screen, and empty state
├── package.json
├── tsconfig.json
├── vite.config.ts
├── LICENSE
└── README.md
```

---

## Contributing

Issues and pull requests are welcome. Before opening a PR, run:

```bash
npm run build
cargo check --manifest-path src-tauri/Cargo.toml
```

---

## License

This project is open source and available under the [MIT License](LICENSE).

<div align="center">
Crafted by <b>Anas</b>
</div>
