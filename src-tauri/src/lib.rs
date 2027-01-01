use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::time::UNIX_EPOCH;

use base64::Engine;
use serde::Serialize;
use tauri::{Emitter, Manager, State};

const BOM: [u8; 3] = [0xef, 0xbb, 0xbf];
const MAX_IMAGE_BYTES: u64 = 30 * 1024 * 1024;
const MAX_THEME_BYTES: usize = 512 * 1024;

#[derive(Default)]
struct LaunchFiles(Mutex<Vec<String>>);
#[derive(Default)]
struct FontCache(Mutex<Option<Vec<String>>>);

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
struct FileStat {
    mtime_ms: u64,
    size: u64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct DocumentFile {
    content: String,
    has_bom: bool,
    line_ending: String,
    mtime_ms: u64,
    size: u64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct RecoveryEntry {
    id: String,
    payload: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct ThemeEntry {
    file_name: String,
    content: String,
}

fn app_dir(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|error| format!("Cannot resolve the application data folder: {error}"))?;
    fs::create_dir_all(&dir).map_err(|error| format!("Cannot create the application data folder: {error}"))?;
    Ok(dir)
}

fn mtime_ms(metadata: &fs::Metadata) -> u64 {
    metadata
        .modified()
        .ok()
        .and_then(|time| time.duration_since(UNIX_EPOCH).ok())
        .map(|duration| duration.as_millis() as u64)
        .unwrap_or(0)
}

fn write_atomic(path: &Path, bytes: &[u8]) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|error| format!("Cannot create folder {}: {error}", parent.display()))?;
    }
    let file_name = path
        .file_name()
        .and_then(|name| name.to_str())
        .ok_or_else(|| "Invalid file name".to_string())?;
    let temp = path.with_file_name(format!(".{file_name}.{}.tmp", std::process::id()));
    {
        let mut file = fs::File::create(&temp).map_err(|error| format!("Cannot write {}: {error}", path.display()))?;
        file.write_all(bytes)
            .map_err(|error| format!("Cannot write {}: {error}", path.display()))?;
        file.sync_all().ok();
    }
    fs::rename(&temp, path).map_err(|error| {
        let _ = fs::remove_file(&temp);
        format!("Cannot replace {}: {error}", path.display())
    })
}

fn valid_recovery_id(id: &str) -> bool {
    !id.is_empty()
        && id.len() <= 80
        && id.chars().all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_')
}

fn valid_theme_name(file_name: &str) -> bool {
    file_name.ends_with(".css")
        && file_name.len() <= 120
        && !file_name.starts_with('.')
        && file_name
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '_' | '-' | ' '))
}

fn is_markdown_path(path: &str) -> bool {
    let lower = path.to_lowercase();
    [".md", ".markdown", ".mdown", ".mkd"].iter().any(|ext| lower.ends_with(ext))
}

fn markdown_paths_from_args<I: IntoIterator<Item = String>>(args: I) -> Vec<String> {
    args.into_iter()
        .skip(1)
        .filter(|arg| !arg.starts_with('-') && is_markdown_path(arg) && Path::new(arg).is_file())
        .collect()
}

fn detect_line_ending(content: &str) -> &'static str {
    if content.contains("\r\n") {
        "crlf"
    } else if content.contains('\r') {
        "cr"
    } else {
        "lf"
    }
}

fn mime_from_extension(path: &Path) -> &'static str {
    match path
        .extension()
        .and_then(|ext| ext.to_str())
        .map(|ext| ext.to_lowercase())
        .as_deref()
    {
        Some("png") => "image/png",
        Some("jpg") | Some("jpeg") => "image/jpeg",
        Some("gif") => "image/gif",
        Some("webp") => "image/webp",
        Some("bmp") => "image/bmp",
        Some("avif") => "image/avif",
        Some("svg") => "image/svg+xml",
        Some("ico") => "image/x-icon",
        _ => "application/octet-stream",
    }
}

/* --------------------------------- Documents --------------------------------- */

#[tauri::command]
fn read_document(path: String) -> Result<DocumentFile, String> {
    if !is_markdown_path(&path) {
        return Err("Only .md, .markdown, .mdown and .mkd documents can be opened.".into());
    }
    let path = Path::new(&path);
    let bytes = fs::read(path).map_err(|error| format!("Cannot read {}: {error}", path.display()))?;
    let metadata = fs::metadata(path).map_err(|error| format!("Cannot inspect {}: {error}", path.display()))?;
    let (has_bom, body) = if bytes.starts_with(&BOM) {
        (true, &bytes[3..])
    } else {
        (false, &bytes[..])
    };
    let content = String::from_utf8(body.to_vec()).map_err(|_| {
        format!(
            "{} is not valid UTF-8 text. Markdown Studio only opens UTF-8 documents.",
            path.display()
        )
    })?;
    let line_ending = detect_line_ending(&content).to_string();
    Ok(DocumentFile {
        content,
        has_bom,
        line_ending,
        mtime_ms: mtime_ms(&metadata),
        size: metadata.len(),
    })
}

#[tauri::command]
fn write_document(path: String, content: String, has_bom: bool) -> Result<FileStat, String> {
    let path = PathBuf::from(&path);
    if !is_markdown_path(&path.to_string_lossy()) {
        return Err("Only .md, .markdown, .mdown and .mkd documents can be saved.".into());
    }
    let mut bytes = Vec::with_capacity(content.len() + 3);
    if has_bom {
        bytes.extend_from_slice(&BOM);
    }
    bytes.extend_from_slice(content.as_bytes());
    write_atomic(&path, &bytes)?;
    let metadata = fs::metadata(&path).map_err(|error| format!("Cannot inspect {}: {error}", path.display()))?;
    Ok(FileStat {
        mtime_ms: mtime_ms(&metadata),
        size: metadata.len(),
    })
}

#[tauri::command]
fn stat_file(path: String) -> Result<Option<FileStat>, String> {
    if !is_markdown_path(&path) {
        return Err("Only Markdown documents can be inspected.".into());
    }
    let path = Path::new(&path);
    if !path.exists() {
        return Ok(None);
    }
    let metadata = fs::metadata(path).map_err(|error| format!("Cannot inspect {}: {error}", path.display()))?;
    Ok(Some(FileStat {
        mtime_ms: mtime_ms(&metadata),
        size: metadata.len(),
    }))
}

/* ---------------------------------- Images ---------------------------------- */

#[tauri::command]
fn read_image_data_url(path: String) -> Result<String, String> {
    let path = Path::new(&path);
    let mime = mime_from_extension(path);
    if mime == "application/octet-stream" {
        return Err("Unsupported image type.".into());
    }
    let metadata = fs::metadata(path).map_err(|error| format!("Cannot read image {}: {error}", path.display()))?;
    if metadata.len() > MAX_IMAGE_BYTES {
        return Err(format!("{} is larger than 30 MB.", path.display()));
    }
    let bytes = fs::read(path).map_err(|error| format!("Cannot read image {}: {error}", path.display()))?;
    Ok(format!(
        "data:{mime};base64,{}",
        base64::engine::general_purpose::STANDARD.encode(bytes)
    ))
}

fn unique_target(dir: &Path, file_name: &str) -> PathBuf {
    let candidate = dir.join(file_name);
    if !candidate.exists() {
        return candidate;
    }
    let stem = Path::new(file_name)
        .file_stem()
        .and_then(|value| value.to_str())
        .unwrap_or("image");
    let extension = Path::new(file_name)
        .extension()
        .and_then(|value| value.to_str())
        .unwrap_or("png");
    for index in 1..10_000 {
        let candidate = dir.join(format!("{stem}-{index}.{extension}"));
        if !candidate.exists() {
            return candidate;
        }
    }
    dir.join(format!("{stem}-{}.{extension}", std::process::id()))
}

fn sanitize_asset_name(file_name: &str) -> String {
    let base = Path::new(file_name)
        .file_name()
        .and_then(|value| value.to_str())
        .unwrap_or("image.png");
    let mut cleaned: String = base
        .chars()
        .map(|c| {
            if c.is_alphanumeric() || matches!(c, '.' | '-' | '_') {
                c
            } else {
                '-'
            }
        })
        .collect();
    while cleaned.contains("--") {
        cleaned = cleaned.replace("--", "-");
    }
    let cleaned = cleaned.trim_matches(['-', '.']).to_string();
    if cleaned.is_empty() {
        "image.png".to_string()
    } else if Path::new(&cleaned).extension().is_none() {
        format!("{cleaned}.png")
    } else {
        cleaned
    }
}

fn write_image_bytes(target_dir: &Path, file_name: &str, bytes: &[u8]) -> Result<String, String> {
    fs::create_dir_all(target_dir).map_err(|error| format!("Cannot create {}: {error}", target_dir.display()))?;
    let target = unique_target(target_dir, &sanitize_asset_name(file_name));
    fs::write(&target, bytes).map_err(|error| format!("Cannot write {}: {error}", target.display()))?;
    Ok(target.to_string_lossy().to_string())
}

#[tauri::command]
fn save_image_asset(file_name: String, data_base64: String, target_dir: String) -> Result<String, String> {
    let bytes = base64::engine::general_purpose::STANDARD
        .decode(data_base64.as_bytes())
        .map_err(|error| format!("Invalid image data: {error}"))?;
    if bytes.len() as u64 > MAX_IMAGE_BYTES {
        return Err("Image is larger than 30 MB.".into());
    }
    write_image_bytes(Path::new(&target_dir), &file_name, &bytes)
}

#[tauri::command]
fn copy_image_asset(source_path: String, target_dir: String) -> Result<String, String> {
    let source = Path::new(&source_path);
    if mime_from_extension(source) == "application/octet-stream" {
        return Err("Unsupported image type.".into());
    }
    let metadata = fs::metadata(source).map_err(|error| format!("Cannot read image {}: {error}", source.display()))?;
    if metadata.len() > MAX_IMAGE_BYTES {
        return Err(format!("{} is larger than 30 MB.", source.display()));
    }
    let bytes = fs::read(source).map_err(|error| format!("Cannot read image {}: {error}", source.display()))?;
    let name = source
        .file_name()
        .and_then(|value| value.to_str())
        .unwrap_or("image.png");
    write_image_bytes(Path::new(&target_dir), name, &bytes)
}

/* ----------------------------- Settings and state ----------------------------- */

#[tauri::command]
fn settings_load(app: tauri::AppHandle) -> Result<Option<String>, String> {
    let path = app_dir(&app)?.join("settings.json");
    match fs::read_to_string(&path) {
        Ok(text) => Ok(Some(text)),
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => Ok(None),
        Err(error) => Err(format!("Cannot read settings: {error}")),
    }
}

#[tauri::command]
fn settings_save(app: tauri::AppHandle, json: String) -> Result<(), String> {
    write_atomic(&app_dir(&app)?.join("settings.json"), json.as_bytes())
}

#[tauri::command]
fn session_load(app: tauri::AppHandle) -> Result<Option<String>, String> {
    let path = app_dir(&app)?.join("session.json");
    match fs::read_to_string(&path) {
        Ok(text) => Ok(Some(text)),
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => Ok(None),
        Err(error) => Err(format!("Cannot read the previous session: {error}")),
    }
}

#[tauri::command]
fn session_save(app: tauri::AppHandle, json: String) -> Result<(), String> {
    write_atomic(&app_dir(&app)?.join("session.json"), json.as_bytes())
}

/* --------------------------------- Recovery --------------------------------- */

#[tauri::command]
fn recovery_write(app: tauri::AppHandle, id: String, payload: String) -> Result<(), String> {
    if !valid_recovery_id(&id) {
        return Err("Invalid recovery entry id.".into());
    }
    let dir = app_dir(&app)?.join("recovery");
    write_atomic(&dir.join(format!("{id}.json")), payload.as_bytes())
}

#[tauri::command]
fn recovery_delete(app: tauri::AppHandle, id: String) -> Result<(), String> {
    if !valid_recovery_id(&id) {
        return Err("Invalid recovery entry id.".into());
    }
    let path = app_dir(&app)?.join("recovery").join(format!("{id}.json"));
    match fs::remove_file(path) {
        Ok(()) => Ok(()),
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => Ok(()),
        Err(error) => Err(format!("Cannot remove recovery entry: {error}")),
    }
}

#[tauri::command]
fn recovery_list(app: tauri::AppHandle) -> Result<Vec<RecoveryEntry>, String> {
    let dir = app_dir(&app)?.join("recovery");
    let mut entries = Vec::new();
    let reader = match fs::read_dir(&dir) {
        Ok(reader) => reader,
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => return Ok(entries),
        Err(error) => return Err(format!("Cannot read recovery folder: {error}")),
    };
    for item in reader.flatten() {
        let path = item.path();
        if path.extension().and_then(|ext| ext.to_str()) != Some("json") {
            continue;
        }
        let Some(id) = path.file_stem().and_then(|stem| stem.to_str()) else {
            continue;
        };
        if !valid_recovery_id(id) {
            continue;
        }
        if let Ok(payload) = fs::read_to_string(&path) {
            entries.push(RecoveryEntry {
                id: id.to_string(),
                payload,
            });
        }
    }
    entries.sort_by(|a, b| a.id.cmp(&b.id));
    Ok(entries)
}

#[tauri::command]
fn recovery_clear(app: tauri::AppHandle) -> Result<(), String> {
    let dir = app_dir(&app)?.join("recovery");
    match fs::read_dir(&dir) {
        Ok(reader) => {
            for item in reader.flatten() {
                if item.path().extension().and_then(|ext| ext.to_str()) == Some("json") {
                    let _ = fs::remove_file(item.path());
                }
            }
            Ok(())
        }
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => Ok(()),
        Err(error) => Err(format!("Cannot clear recovery folder: {error}")),
    }
}

/* ------------------------------ Custom CSS themes ------------------------------ */

#[tauri::command]
fn custom_themes_list(app: tauri::AppHandle) -> Result<Vec<ThemeEntry>, String> {
    let dir = app_dir(&app)?.join("themes");
    let mut entries = Vec::new();
    let reader = match fs::read_dir(&dir) {
        Ok(reader) => reader,
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => return Ok(entries),
        Err(error) => return Err(format!("Cannot read themes folder: {error}")),
    };
    for item in reader.flatten() {
        let path = item.path();
        let Some(file_name) = path.file_name().and_then(|name| name.to_str()) else {
            continue;
        };
        if !valid_theme_name(file_name) {
            continue;
        }
        if let Ok(metadata) = fs::metadata(&path) {
            if metadata.len() as usize > MAX_THEME_BYTES {
                continue;
            }
        }
        if let Ok(content) = fs::read_to_string(&path) {
            entries.push(ThemeEntry {
                file_name: file_name.to_string(),
                content,
            });
        }
    }
    entries.sort_by(|a, b| a.file_name.to_lowercase().cmp(&b.file_name.to_lowercase()));
    Ok(entries)
}

#[tauri::command]
fn custom_theme_save(app: tauri::AppHandle, file_name: String, content: String) -> Result<(), String> {
    if !valid_theme_name(&file_name) {
        return Err("Theme file name must end with .css and use only letters, digits, '.', '-', '_' and spaces.".into());
    }
    if content.len() > MAX_THEME_BYTES {
        return Err("Theme file is larger than 512 KB.".into());
    }
    let dir = app_dir(&app)?.join("themes");
    write_atomic(&dir.join(file_name), content.as_bytes())
}

fn theme_file_name_from_source(source_path: &Path) -> String {
    let raw = source_path
        .file_name()
        .and_then(|name| name.to_str())
        .unwrap_or("theme.css");
    let lower = raw.to_lowercase();
    let base = if lower.ends_with(".css") {
        &raw[..raw.len() - 4]
    } else {
        raw
    };
    let mut cleaned: String = base
        .chars()
        .map(|c| {
            if c.is_ascii_alphanumeric() || matches!(c, '_' | '-' | ' ') {
                c
            } else {
                '-'
            }
        })
        .collect();
    while cleaned.contains("--") {
        cleaned = cleaned.replace("--", "-");
    }
    let cleaned = cleaned.trim_matches(['-', '.', ' ']).to_string();
    let stem = if cleaned.is_empty() { "theme".to_string() } else { cleaned };
    format!("{stem}.css")
}

fn import_theme_file(source_path: &Path, themes_dir: &Path) -> Result<ThemeEntry, String> {
    let is_css = source_path
        .extension()
        .and_then(|ext| ext.to_str())
        .map(|ext| ext.eq_ignore_ascii_case("css"))
        .unwrap_or(false);
    if !is_css {
        return Err("Only .css theme files can be imported.".into());
    }
    let metadata = fs::metadata(source_path).map_err(|error| format!("Cannot read theme file: {error}"))?;
    if metadata.len() as usize > MAX_THEME_BYTES {
        return Err("Theme file is larger than 512 KB.".into());
    }
    let content = fs::read_to_string(source_path).map_err(|_| "Theme file is not valid UTF-8 text.".to_string())?;
    let file_name = theme_file_name_from_source(source_path);
    if !valid_theme_name(&file_name) {
        return Err("The theme file name cannot be converted to a safe name.".into());
    }
    write_atomic(&themes_dir.join(&file_name), content.as_bytes())?;
    Ok(ThemeEntry { file_name, content })
}

#[tauri::command]
fn custom_theme_import(app: tauri::AppHandle, source_path: String) -> Result<ThemeEntry, String> {
    let dir = app_dir(&app)?.join("themes");
    import_theme_file(Path::new(&source_path), &dir)
}

#[tauri::command]
fn custom_theme_delete(app: tauri::AppHandle, file_name: String) -> Result<(), String> {
    if !valid_theme_name(&file_name) {
        return Err("Invalid theme file name.".into());
    }
    let path = app_dir(&app)?.join("themes").join(file_name);
    match fs::remove_file(path) {
        Ok(()) => Ok(()),
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => Ok(()),
        Err(error) => Err(format!("Cannot remove theme: {error}")),
    }
}

/* ---------------------------------- System ---------------------------------- */

#[tauri::command]
fn list_system_fonts(cache: State<'_, FontCache>) -> Result<Vec<String>, String> {
    let mut cached = cache.0.lock().map_err(|_| "Font cache is unavailable.".to_string())?;
    if let Some(fonts) = cached.as_ref() {
        return Ok(fonts.clone());
    }
    let mut database = fontdb::Database::new();
    database.load_system_fonts();
    let mut families: Vec<String> = database
        .faces()
        .filter_map(|face| face.families.first().map(|(name, _)| name.clone()))
        .filter(|name| !name.starts_with('@') && !name.is_empty())
        .collect();
    families.sort_by_key(|name| name.to_lowercase());
    families.dedup();
    *cached = Some(families.clone());
    Ok(families)
}

#[tauri::command]
fn take_launch_files(state: State<'_, LaunchFiles>) -> Vec<String> {
    match state.0.lock() {
        Ok(mut files) => std::mem::take(&mut *files),
        Err(_) => Vec::new(),
    }
}

fn is_allowed_external_url(url: &str) -> bool {
    let trimmed = url.trim();
    if trimmed.is_empty() || trimmed.chars().any(|c| c.is_control()) {
        return false;
    }
    let lower = trimmed.to_lowercase();
    lower.starts_with("https://") || lower.starts_with("http://") || lower.starts_with("mailto:")
}

#[tauri::command]
fn open_external(url: String) -> Result<(), String> {
    let trimmed = url.trim();
    if trimmed.chars().any(|c| c.is_control()) {
        return Err("The link contains control characters.".into());
    }
    if !is_allowed_external_url(trimmed) {
        return Err("Only http, https and mailto links can be opened.".into());
    }
    open::that(trimmed).map_err(|error| format!("Cannot open the link: {error}"))
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let launch_files = markdown_paths_from_args(std::env::args());

    tauri::Builder::default()
        .manage(LaunchFiles(Mutex::new(launch_files)))
        .manage(FontCache::default())
        .plugin(tauri_plugin_single_instance::init(|app, argv, _cwd| {
            let files = markdown_paths_from_args(argv);
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.unminimize();
                let _ = window.set_focus();
                if !files.is_empty() {
                    let _ = window.emit("open-files", files);
                }
            }
        }))
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            read_document,
            write_document,
            stat_file,
            read_image_data_url,
            save_image_asset,
            copy_image_asset,
            settings_load,
            settings_save,
            session_load,
            session_save,
            recovery_write,
            recovery_delete,
            recovery_list,
            recovery_clear,
            custom_themes_list,
            custom_theme_save,
            custom_theme_import,
            custom_theme_delete,
            list_system_fonts,
            take_launch_files,
            open_external,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Markdown Studio");
}


#[cfg(test)]
mod tests {
    use super::*;

    fn temp_dir(name: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!("markdown-studio-test-{}-{name}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        dir
    }

    #[test]
    fn markdown_extension_checks() {
        assert!(is_markdown_path("C:\\notes\\a.MD"));
        assert!(is_markdown_path("/tmp/a.markdown"));
        assert!(is_markdown_path("a.mdown"));
        assert!(is_markdown_path("a.mkd"));
        assert!(!is_markdown_path("a.txt"));
        assert!(!is_markdown_path("a.mdx"));
        assert!(!is_markdown_path("a.md.exe"));
    }

    #[test]
    fn recovery_ids_are_strict() {
        assert!(valid_recovery_id("doc-abc_123"));
        assert!(!valid_recovery_id(""));
        assert!(!valid_recovery_id("../escape"));
        assert!(!valid_recovery_id("a/b"));
        assert!(!valid_recovery_id("name.json"));
        assert!(!valid_recovery_id(&"a".repeat(81)));
    }

    #[test]
    fn theme_names_are_strict() {
        assert!(valid_theme_name("My Theme.css"));
        assert!(valid_theme_name("academic-2.css"));
        assert!(!valid_theme_name("../evil.css"));
        assert!(!valid_theme_name("theme.txt"));
        assert!(!valid_theme_name(".hidden.css"));
        assert!(!valid_theme_name("a/b.css"));
        assert!(!valid_theme_name(""));
    }

    #[test]
    fn atomic_write_replaces_content() {
        let dir = temp_dir("atomic");
        let path = dir.join("note.md");
        write_atomic(&path, b"first").unwrap();
        assert_eq!(fs::read_to_string(&path).unwrap(), "first");
        write_atomic(&path, b"second").unwrap();
        assert_eq!(fs::read_to_string(&path).unwrap(), "second");
        let leftovers: Vec<_> = fs::read_dir(&dir)
            .unwrap()
            .flatten()
            .filter(|entry| entry.file_name().to_string_lossy().ends_with(".tmp"))
            .collect();
        assert!(leftovers.is_empty());
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn documents_round_trip_with_bom_and_line_endings() {
        let dir = temp_dir("docs");
        let path = dir.join("sample.md");
        let path_string = path.to_string_lossy().to_string();
        let stat = write_document(path_string.clone(), "سلام world\r\nline".to_string(), true).unwrap();
        assert!(stat.size > 0);
        let file = read_document(path_string.clone()).unwrap();
        assert!(file.has_bom);
        assert_eq!(file.content, "سلام world\r\nline");
        assert_eq!(file.line_ending, "crlf");
        let stat = stat_file(path_string).unwrap().unwrap();
        assert_eq!(stat.size, file.size);
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn documents_reject_non_markdown_paths() {
        let dir = temp_dir("reject");
        let path = dir.join("notes.txt");
        let path_string = path.to_string_lossy().to_string();
        assert!(write_document(path_string, "hello".into(), false).is_err());
        assert!(read_document(dir.join("x.txt").to_string_lossy().to_string()).is_err());
        assert!(stat_file(dir.join("x.txt").to_string_lossy().to_string()).is_err());
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn invalid_utf8_is_rejected() {
        let dir = temp_dir("utf8");
        let path = dir.join("bad.md");
        fs::write(&path, [0xff, 0xfe, 0x41]).unwrap();
        assert!(read_document(path.to_string_lossy().to_string()).is_err());
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn asset_names_are_sanitized() {
        assert_eq!(sanitize_asset_name("../../etc/passwd"), "passwd.png");
        assert_eq!(sanitize_asset_name("my screenshot.png"), "my-screenshot.png");
        assert_eq!(sanitize_asset_name("گزارش.png"), "گزارش.png");
        assert_eq!(sanitize_asset_name("..."), "image.png");
    }

    #[test]
    fn image_assets_get_unique_names() {
        let dir = temp_dir("images");
        let first = write_image_bytes(&dir, "pic.png", b"one").unwrap();
        let second = write_image_bytes(&dir, "pic.png", b"two").unwrap();
        assert!(first.ends_with("pic.png"));
        assert!(second.ends_with("pic-1.png"));
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn theme_import_sanitizes_and_rejects() {
        let dir = temp_dir("themes");
        let source = dir.join("My Cool Theme!.css");
        fs::write(&source, "body { color: red; }").unwrap();
        let entry = import_theme_file(&source, &dir).unwrap();
        assert_eq!(entry.file_name, "My Cool Theme.css");
        assert!(dir.join("My Cool Theme.css").exists());
        let bad = dir.join("theme.js");
        fs::write(&bad, "alert(1)").unwrap();
        assert!(import_theme_file(&bad, &dir).is_err());
        let big = dir.join("big.css");
        fs::write(&big, "a".repeat(MAX_THEME_BYTES + 1)).unwrap();
        assert!(import_theme_file(&big, &dir).is_err());
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn external_urls_are_validated() {
        assert!(is_allowed_external_url("https://example.com"));
        assert!(is_allowed_external_url("http://example.com/path?q=1"));
        assert!(is_allowed_external_url("mailto:user@example.com"));
        assert!(!is_allowed_external_url("javascript:alert(1)"));
        assert!(!is_allowed_external_url("file:///etc/passwd"));
        assert!(!is_allowed_external_url("cmd:calc"));
        assert!(!is_allowed_external_url("https://example.com\n--flag"));
    }

    #[test]
    fn launch_args_filter_markdown_files() {
        let dir = temp_dir("args");
        let md = dir.join("a.md");
        let txt = dir.join("b.txt");
        fs::write(&md, "# A").unwrap();
        fs::write(&txt, "B").unwrap();
        let args = vec![
            "markdown-studio.exe".to_string(),
            "--flag".to_string(),
            md.to_string_lossy().to_string(),
            txt.to_string_lossy().to_string(),
            dir.join("missing.md").to_string_lossy().to_string(),
        ];
        let files = markdown_paths_from_args(args);
        assert_eq!(files.len(), 1);
        assert!(files[0].ends_with("a.md"));
        let _ = fs::remove_dir_all(&dir);
    }
}
