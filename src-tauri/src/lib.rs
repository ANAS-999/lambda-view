use notify::{Config, Event, EventKind, RecommendedWatcher, RecursiveMode, Watcher};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs;
use std::path::PathBuf;
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter, Manager};

#[derive(Clone, Serialize, Deserialize)]
pub struct FileChangedPayload {
    pub path: String,
    pub content: String,
}

#[derive(Serialize)]
pub struct FileInfo {
    pub path: String,
    pub content: String,
}

struct AppState {
    watcher: Option<RecommendedWatcher>,
    theme_watcher: Option<RecommendedWatcher>,
    watched_files: HashMap<PathBuf, Instant>,
}

type SharedState = Arc<Mutex<AppState>>;

/// Candidate locations for the DankMaterialShell generated color palette.
/// DMS writes the active palette to `$XDG_STATE_HOME/dms/dms-colors.json` and
/// mirrors it in `$XDG_CACHE_HOME/dms/dms-colors.json`.
fn dms_colors_candidates() -> Vec<PathBuf> {
    let mut paths = Vec::new();

    let state_dir = std::env::var_os("XDG_STATE_HOME")
        .map(PathBuf::from)
        .or_else(|| {
            std::env::var_os("HOME").map(|home| PathBuf::from(home).join(".local/state"))
        });
    if let Some(dir) = state_dir {
        paths.push(dir.join("dms").join("dms-colors.json"));
    }

    let cache_dir = std::env::var_os("XDG_CACHE_HOME")
        .map(PathBuf::from)
        .or_else(|| {
            std::env::var_os("HOME").map(|home| PathBuf::from(home).join(".cache"))
        });
    if let Some(dir) = cache_dir {
        paths.push(dir.join("dms").join("dms-colors.json"));
    }

    paths
}

fn read_dms_theme() -> Option<serde_json::Value> {
    for path in dms_colors_candidates() {
        if let Ok(content) = fs::read_to_string(&path) {
            if let Ok(value) = serde_json::from_str::<serde_json::Value>(&content) {
                if value.get("colors").is_some() {
                    return Some(value);
                }
            }
        }
    }
    None
}

/// Returns the DankMaterialShell color palette JSON when present.
/// Returns `None` when the user has no DMS palette, so the app keeps its default style.
#[tauri::command]
fn get_dms_theme() -> Option<serde_json::Value> {
    read_dms_theme()
}

#[tauri::command]
fn get_initial_files() -> Vec<String> {
    let mut files = Vec::new();
    let current_dir = std::env::current_dir().unwrap_or_else(|_| PathBuf::from("."));
    for arg in std::env::args().skip(1) {
        if arg.starts_with('-') {
            continue;
        }
        let p = PathBuf::from(&arg);
        let abs_path = if p.is_absolute() {
            p
        } else {
            current_dir.join(p)
        };

        if let Ok(canonical) = abs_path.canonicalize() {
            if canonical.is_file() {
                files.push(canonical.to_string_lossy().to_string());
                continue;
            }
        }
        if abs_path.is_file() {
            files.push(abs_path.to_string_lossy().to_string());
        }
    }
    files
}

#[tauri::command]
fn read_file_content(path: String) -> Result<FileInfo, String> {
    let p = PathBuf::from(&path);
    let canonical = p.canonicalize().unwrap_or(p);
    let content = fs::read_to_string(&canonical)
        .map_err(|e| format!("Failed to read file '{}': {}", path, e))?;

    Ok(FileInfo {
        path: canonical.to_string_lossy().to_string(),
        content,
    })
}

#[tauri::command]
fn write_file_content(state: tauri::State<SharedState>, path: String, content: String) -> Result<(), String> {
    let p = PathBuf::from(&path);
    let canonical = p.canonicalize().unwrap_or(p);

    if let Ok(mut state_guard) = state.lock() {
        state_guard.watched_files.insert(canonical.clone(), Instant::now());
    }

    fs::write(&canonical, &content)
        .map_err(|e| format!("Failed to write file '{}': {}", path, e))?;

    if let Ok(mut state_guard) = state.lock() {
        state_guard.watched_files.insert(canonical, Instant::now());
    }

    Ok(())
}

#[tauri::command]
fn read_image_data_url(path: String) -> Result<String, String> {
    let clean_path = path.strip_prefix("file://").unwrap_or(&path);
    let p = PathBuf::from(clean_path);
    let canonical = p.canonicalize().unwrap_or(p);

    let bytes = fs::read(&canonical)
        .map_err(|e| format!("Failed to read image file '{}': {}", canonical.display(), e))?;

    let ext = canonical
        .extension()
        .and_then(|s| s.to_str())
        .unwrap_or("")
        .to_lowercase();

    let mime = match ext.as_str() {
        "svg" => "image/svg+xml",
        "png" => "image/png",
        "jpg" | "jpeg" => "image/jpeg",
        "gif" => "image/gif",
        "webp" => "image/webp",
        "bmp" => "image/bmp",
        "ico" => "image/x-icon",
        "avif" => "image/avif",
        _ => "application/octet-stream",
    };

    use base64::Engine;
    let b64 = base64::engine::general_purpose::STANDARD.encode(&bytes);
    Ok(format!("data:{};base64,{}", mime, b64))
}

#[cfg(target_os = "linux")]
use std::cell::RefCell;

#[cfg(target_os = "linux")]
struct PrintJob {
    id: u64,
    _wv: webkit2gtk::WebView,
    _op: Option<webkit2gtk::PrintOperation>,
}

#[cfg(target_os = "linux")]
thread_local! {
    static ACTIVE_PRINT_JOBS: RefCell<Vec<PrintJob>> = RefCell::new(Vec::new());
}

#[cfg(target_os = "linux")]
static JOB_ID_COUNTER: std::sync::atomic::AtomicU64 = std::sync::atomic::AtomicU64::new(1);

#[tauri::command]
async fn export_pdf_document(
    window: tauri::WebviewWindow,
    html_content: String,
    default_name: String,
) -> Result<Option<String>, String> {
    let dialog = rfd::FileDialog::new()
        .set_title("Save PDF")
        .set_file_name(&default_name)
        .add_filter("PDF Document", &["pdf"]);

    let target_path = match dialog.save_file() {
        Some(p) => {
            let mut p_buf = p;
            if p_buf.extension().and_then(|s| s.to_str()) != Some("pdf") {
                p_buf.set_extension("pdf");
            }
            p_buf
        }
        None => return Ok(None),
    };

    let target_uri = format!("file://{}", target_path.to_string_lossy());

    #[cfg(target_os = "linux")]
    {
        use webkit2gtk::{PrintOperationExt, SettingsExt, WebViewExt};

        let (tx, rx) = tokio::sync::oneshot::channel::<Result<(), String>>();
        let job_id = JOB_ID_COUNTER.fetch_add(1, std::sync::atomic::Ordering::SeqCst);

        window.with_webview(move |_parent_wv| {
            let headless_wv = webkit2gtk::WebView::new();
            if let Some(settings) = WebViewExt::settings(&headless_wv) {
                settings.set_print_backgrounds(true);
            }

            // Retain the headless webview in thread-local storage on the main GTK thread
            ACTIVE_PRINT_JOBS.with(|jobs| {
                jobs.borrow_mut().push(PrintJob {
                    id: job_id,
                    _wv: headless_wv.clone(),
                    _op: None,
                });
            });

            let uri_clone = target_uri;
            let tx_cell = std::rc::Rc::new(std::cell::RefCell::new(Some(tx)));
            let tx_done = tx_cell.clone();
            let tx_err = tx_cell.clone();

            headless_wv.connect_load_changed(move |wv, event| {
                if event == webkit2gtk::LoadEvent::Finished {
                    let print_op = webkit2gtk::PrintOperation::new(wv);

                    let page_setup = gtk::PageSetup::new();
                    let paper_size = gtk::PaperSize::new(Some(gtk::PAPER_NAME_A4));
                    page_setup.set_paper_size(&paper_size);
                    page_setup.set_top_margin(0.0, gtk::Unit::Mm);
                    page_setup.set_bottom_margin(0.0, gtk::Unit::Mm);
                    page_setup.set_left_margin(0.0, gtk::Unit::Mm);
                    page_setup.set_right_margin(0.0, gtk::Unit::Mm);
                    print_op.set_page_setup(&page_setup);

                    let settings = gtk::PrintSettings::new();
                    settings.set_printer("Print to File");
                    settings.set(gtk::PRINT_SETTINGS_OUTPUT_URI, Some(&uri_clone));
                    settings.set(gtk::PRINT_SETTINGS_OUTPUT_FILE_FORMAT, Some("pdf"));
                    print_op.set_print_settings(&settings);

                    ACTIVE_PRINT_JOBS.with(|jobs| {
                        for job in jobs.borrow_mut().iter_mut() {
                            if job.id == job_id {
                                job._op = Some(print_op.clone());
                                break;
                            }
                        }
                    });

                    let tx_done_cb = tx_done.clone();
                    print_op.connect_finished(move |_| {
                        if let Some(sender) = tx_done_cb.borrow_mut().take() {
                            let _ = sender.send(Ok(()));
                        }
                        ACTIVE_PRINT_JOBS.with(|jobs| {
                            jobs.borrow_mut().retain(|j| j.id != job_id);
                        });
                    });

                    let tx_err_cb = tx_err.clone();
                    print_op.connect_failed(move |_, err| {
                        if let Some(sender) = tx_err_cb.borrow_mut().take() {
                            let _ = sender.send(Err(err.to_string()));
                        }
                        ACTIVE_PRINT_JOBS.with(|jobs| {
                            jobs.borrow_mut().retain(|j| j.id != job_id);
                        });
                    });

                    print_op.print();
                }
            });

            headless_wv.load_html(&html_content, Some("http://localhost"));
        }).map_err(|e| e.to_string())?;

        match rx.await {
            Ok(Ok(())) => {},
            Ok(Err(e)) => return Err(e),
            Err(_) => return Err("Print operation dropped or canceled".to_string()),
        }
    }

    Ok(Some(target_path.to_string_lossy().to_string()))
}

#[tauri::command]
fn open_file_dialog() -> Result<Option<Vec<String>>, String> {
    let files = rfd::FileDialog::new()
        .add_filter("Markdown", &["md", "markdown", "mdown", "mkd", "txt"])
        .pick_files();

    match files {
        Some(paths) => {
            let res = paths
                .into_iter()
                .map(|p| p.canonicalize().unwrap_or(p).to_string_lossy().to_string())
                .collect();
            Ok(Some(res))
        }
        None => Ok(None),
    }
}

#[tauri::command]
fn watch_file(_app: AppHandle, state: tauri::State<SharedState>, path: String) -> Result<String, String> {
    let file_path = PathBuf::from(&path);
    let canonical = file_path
        .canonicalize()
        .map_err(|e| format!("Cannot canonicalize path '{}': {}", path, e))?;

    let mut state_guard = state.lock().map_err(|e| e.to_string())?;
    if let Some(watcher) = &mut state_guard.watcher {
        let parent = canonical.parent().unwrap_or(&canonical);
        // Watch the parent directory non-recursively so modifications and atomic writes (create/rename) are captured
        let _ = watcher.watch(parent, RecursiveMode::NonRecursive);
        state_guard.watched_files.insert(
            canonical.clone(),
            Instant::now().checked_sub(Duration::from_secs(5)).unwrap_or_else(Instant::now),
        );
    }
    Ok(canonical.to_string_lossy().to_string())
}

#[tauri::command]
fn unwatch_file(state: tauri::State<SharedState>, path: String) -> Result<(), String> {
    let file_path = PathBuf::from(&path);
    let canonical = file_path.canonicalize().unwrap_or(file_path);
    let mut state_guard = state.lock().map_err(|e| e.to_string())?;
    state_guard.watched_files.remove(&canonical);
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let app_state: SharedState = Arc::new(Mutex::new(AppState {
        watcher: None,
        theme_watcher: None,
        watched_files: HashMap::new(),
    }));

    let app_state_clone = app_state.clone();

    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_single_instance::init(|app, args, cwd| {
            let mut files = Vec::new();
            let base_dir = PathBuf::from(cwd);
            for arg in args.into_iter().skip(1) {
                if arg.starts_with('-') {
                    continue;
                }
                let p = PathBuf::from(&arg);
                let abs_path = if p.is_absolute() { p } else { base_dir.join(p) };
                if let Ok(canonical) = abs_path.canonicalize() {
                    if canonical.is_file() {
                        files.push(canonical.to_string_lossy().to_string());
                        continue;
                    }
                }
                if abs_path.is_file() {
                    files.push(abs_path.to_string_lossy().to_string());
                }
            }
            if !files.is_empty() {
                let _ = app.emit("open-files", files);
            }
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.show();
                let _ = window.set_focus();
            }
        }))
        .setup(move |app| {
            let handle = app.handle().clone();
            let theme_handle = handle.clone();
            let state_for_event = app_state_clone.clone();

            let watcher = RecommendedWatcher::new(
                move |res: notify::Result<Event>| {
                    if let Ok(event) = res {
                        match event.kind {
                            EventKind::Access(_) => {} // ignore file access events
                            _ => {
                                let mut to_emit = Vec::new();
                                if let Ok(mut guard) = state_for_event.lock() {
                                    let now = Instant::now();
                                    for path in &event.paths {
                                        let canonical = path.canonicalize().unwrap_or_else(|_| path.clone());
                                        if let Some(last_time) = guard.watched_files.get_mut(&canonical) {
                                            // Debounce within 100ms
                                            if now.duration_since(*last_time).as_millis() > 100 {
                                                *last_time = now;
                                                if let Ok(content) = fs::read_to_string(&canonical) {
                                                    to_emit.push((canonical.to_string_lossy().to_string(), content));
                                                }
                                            }
                                        }
                                    }
                                }

                                for (file_path_str, content) in to_emit {
                                    let _ = handle.emit("file-changed", FileChangedPayload {
                                        path: file_path_str,
                                        content,
                                    });
                                }
                            }
                        }
                    }
                },
                Config::default(),
            );

            match watcher {
                Ok(w) => {
                    if let Ok(mut guard) = app_state_clone.lock() {
                        guard.watcher = Some(w);
                    }
                }
                Err(err) => {
                    eprintln!("Failed to initialize file watcher: {}", err);
                }
            }

            // Watch the DMS palette file for live theme updates.
            let mut theme_watcher: Option<RecommendedWatcher> = None;
            let mut theme_dirs: Vec<PathBuf> = Vec::new();
            for path in dms_colors_candidates() {
                if let Some(parent) = path.parent() {
                    let dir = parent.to_path_buf();
                    if !theme_dirs.contains(&dir) {
                        theme_dirs.push(dir);
                    }
                }
            }
            match RecommendedWatcher::new(
                move |res: notify::Result<Event>| {
                    if let Ok(event) = res {
                        let touched = event.paths.iter().any(|path| {
                            path.file_name().and_then(|name| name.to_str())
                                == Some("dms-colors.json")
                        });
                        if touched {
                            let emit_handle = theme_handle.clone();
                            std::thread::spawn(move || {
                                // Coalesce rapid writes before re-reading the palette.
                                std::thread::sleep(Duration::from_millis(120));
                                let theme = read_dms_theme();
                                let _ = emit_handle.emit("dms-theme-changed", theme);
                            });
                        }
                    }
                },
                Config::default(),
            ) {
                Ok(mut w) => {
                    for dir in theme_dirs {
                        if dir.is_dir() {
                            let _ = w.watch(&dir, RecursiveMode::NonRecursive);
                        }
                    }
                    theme_watcher = Some(w);
                }
                Err(err) => {
                    eprintln!("Failed to initialize DMS theme watcher: {}", err);
                }
            }
            if let Some(w) = theme_watcher {
                if let Ok(mut guard) = app_state_clone.lock() {
                    guard.theme_watcher = Some(w);
                }
            }

            Ok(())
        })
        .manage(app_state)
        .invoke_handler(tauri::generate_handler![
            get_dms_theme,
            get_initial_files,
            read_file_content,
            read_image_data_url,
            write_file_content,
            open_file_dialog,
            export_pdf_document,
            watch_file,
            unwatch_file
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
