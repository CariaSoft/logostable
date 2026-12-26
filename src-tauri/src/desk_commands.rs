use base64::{engine::general_purpose::STANDARD as BASE64, Engine as _};
use rusqlite::{Connection, OpenFlags};
use serde::{Deserialize, Serialize};
use std::collections::HashSet;
use std::fs::{self, File, OpenOptions};
use std::io::{self, Read, Write};
use std::path::{Path, PathBuf};
use std::time::{Duration, SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Manager, WebviewUrl, WebviewWindowBuilder};
use zip::write::SimpleFileOptions;
use zip::{ZipArchive, ZipWriter};

#[derive(Deserialize)]
pub struct SavePdfBackupArgs {
    pub pdf_path: String,
    pub backup_dir: String,
    pub updated_pdf_base64: String,
}

#[derive(Serialize)]
pub struct SavePdfBackupResult {
    pub backup_created: bool,
    pub backup_path: Option<String>,
    pub saved_path: String,
}

#[derive(Serialize)]
pub struct ZoteroItemDto {
    pub item_id: i64,
    pub key: String,
    pub item_type: String,
    pub title: String,
    pub creators: String,
    pub year: Option<String>,
    pub tags: Vec<String>,
}

#[tauri::command]
pub fn read_pdf_file(pdf_path: String) -> Result<String, String> {
    let path = canonical_file(&pdf_path, "PDF")?;
    if !path
        .extension()
        .and_then(|extension| extension.to_str())
        .is_some_and(|extension| extension.eq_ignore_ascii_case("pdf"))
    {
        return Err("Dosya uzantısı .pdf olmalıdır.".to_string());
    }

    let bytes = fs::read(&path).map_err(|error| format!("PDF okunamadı: {error}"))?;
    if !bytes.starts_with(b"%PDF-") {
        return Err("Dosya geçerli bir PDF başlığı içermiyor.".to_string());
    }

    Ok(BASE64.encode(bytes))
}

#[tauri::command]
pub fn get_desk_storage_dir(app: AppHandle, desk_slug: String) -> Result<String, String> {
    if desk_slug.is_empty()
        || !desk_slug
            .chars()
            .all(|character| character.is_ascii_lowercase() || character.is_ascii_digit() || character == '-')
    {
        return Err("Masa kimliği yalnızca küçük ASCII harf, rakam ve '-' içerebilir.".to_string());
    }

    let app_data_dir = app
        .path()
        .app_data_dir()
        .map_err(|error| format!("Uygulama veri klasörü belirlenemedi: {error}"))?;
    let desk_dir = app_data_dir.join("desks").join(desk_slug);
    for directory in ["notes", "backups", "exports", "citations"] {
        fs::create_dir_all(desk_dir.join(directory))
            .map_err(|error| format!("Masa klasörü oluşturulamadı ({directory}): {error}"))?;
    }
    Ok(desk_dir.to_string_lossy().into_owned())
}

fn canonical_desk_directory(desk_dir: &str) -> Result<PathBuf, String> {
    let input = Path::new(desk_dir);
    if !input.is_absolute() {
        return Err("Masa klasörünün yolu mutlak olmalıdır.".to_string());
    }
    let directory =
        fs::canonicalize(input).map_err(|error| format!("Masa klasörü açılamadı: {error}"))?;
    if !fs::metadata(&directory)
        .map_err(|error| format!("Masa klasörü denetlenemedi: {error}"))?
        .is_dir()
    {
        return Err("Masa yolu bir klasör olmalıdır.".to_string());
    }
    Ok(directory)
}

#[tauri::command]
pub fn read_workspace_layout(desk_dir: String) -> Result<Option<String>, String> {
    let directory = canonical_desk_directory(&desk_dir)?;
    let layout_path = directory.join("workspace.layout.json");
    match fs::read_to_string(layout_path) {
        Ok(layout) => {
            serde_json::from_str::<serde_json::Value>(&layout)
                .map_err(|error| format!("workspace.layout.json geçerli JSON değil: {error}"))?;
            Ok(Some(layout))
        }
        Err(error) if error.kind() == io::ErrorKind::NotFound => Ok(None),
        Err(error) => Err(format!("workspace.layout.json okunamadı: {error}")),
    }
}

#[tauri::command]
pub fn write_workspace_layout(desk_dir: String, layout_json: String) -> Result<(), String> {
    serde_json::from_str::<serde_json::Value>(&layout_json)
        .map_err(|error| format!("workspace.layout.json geçerli JSON değil: {error}"))?;
    let directory = canonical_desk_directory(&desk_dir)?;
    let layout_path = directory.join("workspace.layout.json");
    match fs::symlink_metadata(&layout_path) {
        Ok(metadata) if metadata.file_type().is_symlink() => {
            return Err("workspace.layout.json sembolik bağlantı olamaz.".to_string());
        }
        Ok(_) => {}
        Err(error) if error.kind() == io::ErrorKind::NotFound => {}
        Err(error) => {
            return Err(format!("workspace.layout.json denetlenemedi: {error}"));
        }
    }
    fs::write(layout_path, layout_json)
        .map_err(|error| format!("workspace.layout.json yazılamadı: {error}"))
}

#[tauri::command]
pub fn read_zotero_snapshot(desk_dir: String) -> Result<Option<String>, String> {
    let directory = canonical_desk_directory(&desk_dir)?;
    let snapshot_path = directory.join("citations").join("zotero-snapshot.json");
    match fs::read_to_string(snapshot_path) {
        Ok(snapshot) => {
            let value = serde_json::from_str::<serde_json::Value>(&snapshot)
                .map_err(|error| format!("Zotero anlık görüntüsü geçerli JSON değil: {error}"))?;
            if !value.is_array() {
                return Err("Zotero anlık görüntüsü bir JSON dizisi olmalıdır.".to_string());
            }
            Ok(Some(snapshot))
        }
        Err(error) if error.kind() == io::ErrorKind::NotFound => Ok(None),
        Err(error) => Err(format!("Zotero anlık görüntüsü okunamadı: {error}")),
    }
}

#[tauri::command]
pub fn write_zotero_snapshot(
    desk_dir: String,
    snapshot_json: String,
) -> Result<(), String> {
    let value = serde_json::from_str::<serde_json::Value>(&snapshot_json)
        .map_err(|error| format!("Zotero anlık görüntüsü geçerli JSON değil: {error}"))?;
    if !value.is_array() {
        return Err("Zotero anlık görüntüsü bir JSON dizisi olmalıdır.".to_string());
    }

    let directory = canonical_desk_directory(&desk_dir)?;
    let citations_dir = directory.join("citations");
    fs::create_dir_all(&citations_dir)
        .map_err(|error| format!("Künye klasörü oluşturulamadı: {error}"))?;
    fs::write(citations_dir.join("zotero-snapshot.json"), snapshot_json)
        .map_err(|error| format!("Zotero anlık görüntüsü yazılamadı: {error}"))
}

fn sanitize_stem(path: &Path) -> String {
    let raw = path
        .file_stem()
        .and_then(|stem| stem.to_str())
        .unwrap_or("document");
    raw.chars()
        .map(|character| {
            if character.is_ascii_alphanumeric() || character == '-' || character == '_' {
                character
            } else {
                '_'
            }
        })
        .collect()
}

fn stable_path_hash(path: &Path) -> u64 {
    let normalized = path.to_string_lossy().to_lowercase();
    normalized.bytes().fold(0xcbf29ce484222325, |hash, byte| {
        (hash ^ u64::from(byte)).wrapping_mul(0x100000001b3)
    })
}

fn canonical_file(path: &str, description: &str) -> Result<PathBuf, String> {
    let input = Path::new(path);
    if !input.is_absolute() {
        return Err(format!("{description} yolu mutlak olmalıdır."));
    }

    let canonical = fs::canonicalize(input)
        .map_err(|error| format!("{description} açılamadı: {error}"))?;
    let metadata = fs::metadata(&canonical)
        .map_err(|error| format!("{description} bilgisi okunamadı: {error}"))?;
    if !metadata.is_file() {
        return Err(format!("{description} bir dosya olmalıdır."));
    }

    Ok(canonical)
}

fn create_backup_once(
    target: &Path,
    backup_dir: &Path,
    stem: &str,
) -> Result<(PathBuf, bool), String> {
    let backup_name = format!(
        "{stem}-{:016x}.pdf.bak",
        stable_path_hash(target)
    );
    let backup_path = backup_dir.join(backup_name);

    match OpenOptions::new()
        .write(true)
        .create_new(true)
        .open(&backup_path)
    {
        Ok(mut backup_file) => {
            let copy_result = (|| -> io::Result<()> {
                let mut source = File::open(target)?;
                io::copy(&mut source, &mut backup_file)?;
                backup_file.sync_all()
            })();

            if let Err(error) = copy_result {
                drop(backup_file);
                let cleanup_error = fs::remove_file(&backup_path).err();
                return Err(match cleanup_error {
                    Some(cleanup_error) => format!(
                        "İlk PDF yedeği alınamadı: {error}; eksik yedek temizlenemedi: {cleanup_error}"
                    ),
                    None => format!("İlk PDF yedeği alınamadı: {error}"),
                });
            }

            Ok((backup_path, true))
        }
        Err(error) if error.kind() == io::ErrorKind::AlreadyExists => {
            let metadata = fs::symlink_metadata(&backup_path)
                .map_err(|error| format!("Mevcut yedek denetlenemedi: {error}"))?;
            if !metadata.file_type().is_file() {
                return Err("Mevcut yedek yolu normal bir dosya değil.".to_string());
            }
            Ok((backup_path, false))
        }
        Err(error) => Err(format!("İlk PDF yedeği oluşturulamadı: {error}")),
    }
}

fn write_temporary_pdf(target: &Path, stem: &str, bytes: &[u8]) -> Result<PathBuf, String> {
    let parent = target
        .parent()
        .ok_or_else(|| "PDF hedef klasörü bulunamadı.".to_string())?;

    for attempt in 0..8 {
        let nonce = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map_err(|error| format!("Geçici dosya adı üretilemedi: {error}"))?
            .as_nanos();
        let file_name = format!(
            ".{stem}.logostable-{}-{nonce}-{attempt}.tmp",
            std::process::id()
        );
        let temporary_path = parent.join(file_name);
        let mut temporary_file = match OpenOptions::new()
            .write(true)
            .create_new(true)
            .open(&temporary_path)
        {
            Ok(file) => file,
            Err(error) if error.kind() == io::ErrorKind::AlreadyExists => continue,
            Err(error) => return Err(format!("Geçici PDF oluşturulamadı: {error}")),
        };

        let write_result = temporary_file
            .write_all(bytes)
            .and_then(|()| temporary_file.sync_all());
        if let Err(error) = write_result {
            drop(temporary_file);
            let cleanup_error = fs::remove_file(&temporary_path).err();
            return Err(match cleanup_error {
                Some(cleanup_error) => format!(
                    "Geçici PDF yazılamadı: {error}; geçici dosya temizlenemedi: {cleanup_error}"
                ),
                None => format!("Geçici PDF yazılamadı: {error}"),
            });
        }

        return Ok(temporary_path);
    }

    Err("Benzersiz geçici PDF dosyası oluşturulamadı.".to_string())
}

#[tauri::command]
pub fn save_pdf_with_backup(args: SavePdfBackupArgs) -> Result<SavePdfBackupResult, String> {
    let target = canonical_file(&args.pdf_path, "PDF")?;
    if !target
        .extension()
        .and_then(|extension| extension.to_str())
        .is_some_and(|extension| extension.eq_ignore_ascii_case("pdf"))
    {
        return Err("Hedef dosyanın uzantısı .pdf olmalıdır.".to_string());
    }

    let updated_bytes = BASE64
        .decode(&args.updated_pdf_base64)
        .map_err(|error| format!("PDF verisi çözülemedi: {error}"))?;
    if !updated_bytes.starts_with(b"%PDF-") {
        return Err("Güncellenen veri geçerli bir PDF başlığı içermiyor.".to_string());
    }

    let backup_dir_input = Path::new(&args.backup_dir);
    if !backup_dir_input.is_absolute() {
        return Err("Yedek klasörünün yolu mutlak olmalıdır.".to_string());
    }
    fs::create_dir_all(backup_dir_input)
        .map_err(|error| format!("Yedek klasörü oluşturulamadı: {error}"))?;
    let backup_dir = fs::canonicalize(backup_dir_input)
        .map_err(|error| format!("Yedek klasörü açılamadı: {error}"))?;
    if !fs::metadata(&backup_dir)
        .map_err(|error| format!("Yedek klasörü denetlenemedi: {error}"))?
        .is_dir()
    {
        return Err("Yedek yolu bir klasör olmalıdır.".to_string());
    }

    let stem = sanitize_stem(&target);
    let (backup_path, backup_created) = create_backup_once(&target, &backup_dir, &stem)?;
    let temporary_path = write_temporary_pdf(&target, &stem, &updated_bytes)?;

    if let Err(rename_error) = fs::rename(&temporary_path, &target) {
        let cleanup_error = fs::remove_file(&temporary_path).err();
        return Err(match cleanup_error {
            Some(cleanup_error) => format!(
                "PDF atomik olarak değiştirilemedi: {rename_error}; geçici dosya temizlenemedi: {cleanup_error}"
            ),
            None => format!("PDF atomik olarak değiştirilemedi: {rename_error}"),
        });
    }

    Ok(SavePdfBackupResult {
        backup_created,
        backup_path: Some(backup_path.to_string_lossy().into_owned()),
        saved_path: target.to_string_lossy().into_owned(),
    })
}

#[tauri::command]
pub fn read_zotero_items(
    zotero_sqlite_path: String,
    limit: Option<usize>,
) -> Result<Vec<ZoteroItemDto>, String> {
    let source = canonical_file(&zotero_sqlite_path, "zotero.sqlite")?;
    if !source
        .extension()
        .and_then(|extension| extension.to_str())
        .is_some_and(|extension| {
            extension.eq_ignore_ascii_case("sqlite")
                || extension.eq_ignore_ascii_case("sqlite3")
        })
    {
        return Err("Zotero veritabanı .sqlite veya .sqlite3 olmalıdır.".to_string());
    }

    let connection = Connection::open_with_flags(
        &source,
        OpenFlags::SQLITE_OPEN_READ_ONLY | OpenFlags::SQLITE_OPEN_NO_MUTEX,
    )
    .map_err(|error| format!("Zotero veritabanı salt okunur açılamadı: {error}"))?;
    connection
        .busy_timeout(Duration::from_secs(5))
        .map_err(|error| format!("Zotero bekleme süresi ayarlanamadı: {error}"))?;

    let max_rows = limit.unwrap_or(200).clamp(1, 1000) as i64;
    let mut statement = connection
        .prepare(
            "SELECT
                i.itemID,
                i.key,
                it.typeName,
                COALESCE((
                    SELECT idv.value
                    FROM itemData id
                    JOIN fields f ON f.fieldID = id.fieldID
                    JOIN itemDataValues idv ON idv.valueID = id.valueID
                    WHERE id.itemID = i.itemID AND f.fieldName = 'title'
                    LIMIT 1
                ), '(Başlıksız)') AS title,
                COALESCE((
                    SELECT GROUP_CONCAT(person_name, '; ')
                    FROM (
                        SELECT TRIM(
                            COALESCE(c.lastName, '') || ' ' || COALESCE(c.firstName, '')
                        ) AS person_name
                        FROM itemCreators ic
                        JOIN creators c ON c.creatorID = ic.creatorID
                        WHERE ic.itemID = i.itemID
                        ORDER BY ic.orderIndex
                    )
                ), '') AS creators,
                (
                    SELECT SUBSTR(idv.value, 1, 4)
                    FROM itemData id
                    JOIN fields f ON f.fieldID = id.fieldID
                    JOIN itemDataValues idv ON idv.valueID = id.valueID
                    WHERE id.itemID = i.itemID AND f.fieldName = 'date'
                    LIMIT 1
                ) AS year_str
             FROM items i
             JOIN itemTypes it ON it.itemTypeID = i.itemTypeID
             WHERE i.itemID NOT IN (SELECT itemID FROM deletedItems)
               AND it.typeName NOT IN ('attachment', 'note', 'annotation')
             ORDER BY i.dateModified DESC
             LIMIT ?1",
        )
        .map_err(|error| format!("Zotero sorgusu hazırlanamadı: {error}"))?;

    let rows = statement
        .query_map([max_rows], |row| {
            Ok(ZoteroItemDto {
                item_id: row.get(0)?,
                key: row.get(1)?,
                item_type: row.get(2)?,
                title: row.get(3)?,
                creators: row.get(4)?,
                year: row.get(5)?,
                tags: Vec::new(),
            })
        })
        .map_err(|error| format!("Zotero kayıtları okunamadı: {error}"))?;

    let mut items = Vec::new();
    for row in rows {
        items.push(row.map_err(|error| format!("Zotero kaydı ayrıştırılamadı: {error}"))?);
    }

    let mut tag_statement = connection
        .prepare(
            "SELECT t.name
             FROM itemTags itg
             JOIN tags t ON t.tagID = itg.tagID
             WHERE itg.itemID = ?1
             ORDER BY t.name",
        )
        .map_err(|error| format!("Zotero etiket sorgusu hazırlanamadı: {error}"))?;

    for item in &mut items {
        let tag_rows = tag_statement
            .query_map([item.item_id], |row| row.get::<_, String>(0))
            .map_err(|error| format!("Zotero etiketleri okunamadı: {error}"))?;
        for tag in tag_rows {
            item.tags
                .push(tag.map_err(|error| format!("Zotero etiketi ayrıştırılamadı: {error}"))?);
        }
    }

    Ok(items)
}

#[derive(Deserialize)]
pub struct WriteNoteArgs {
    pub desk_dir: String,
    pub note_id: String,
    pub doc_stem: String,
    pub page: u32,
    pub text: String,
    pub tags: Vec<String>,
}

#[derive(Deserialize)]
pub struct ExportDeskArgs {
    pub desk_name: String,
    pub mode: String,
    pub output_path: String,
    pub manifest_json: String,
    pub layout_json: String,
    pub zotero_snapshot_json: String,
    pub notes_dir: String,
    pub source_paths: Vec<String>,
}

#[derive(Serialize)]
pub struct ExportDeskResult {
    pub output_path: String,
    pub packaged_sources: usize,
}

#[derive(Deserialize)]
pub struct ImportDeskArgs {
    pub archive_path: String,
    pub target_desk_dir: String,
    pub overwrite_existing: Option<bool>,
}

#[derive(Serialize)]
pub struct ImportDeskResult {
    pub desk_dir: String,
    pub manifest_json: String,
    pub layout_json: Option<String>,
    pub zotero_snapshot_json: Option<String>,
    pub extracted_notes: usize,
    pub extracted_sources: usize,
    pub first_pdf_path: Option<String>,
}

fn safe_file_component(value: &str, fallback: &str) -> String {
    let sanitized = value
        .chars()
        .map(|character| {
            if character.is_ascii_alphanumeric() || character == '-' || character == '_' {
                character
            } else {
                '_'
            }
        })
        .collect::<String>();
    if sanitized.is_empty() {
        fallback.to_string()
    } else {
        sanitized
    }
}

fn collect_note_files(
    root: &Path,
    base: &Path,
    out: &mut Vec<(PathBuf, String)>,
) -> Result<(), String> {
    let entries =
        fs::read_dir(root).map_err(|error| format!("Not klasörü okunamadı: {error}"))?;

    for entry in entries {
        let entry = entry.map_err(|error| format!("Not klasörü girdisi okunamadı: {error}"))?;
        let path = entry.path();
        let metadata = fs::symlink_metadata(&path)
            .map_err(|error| format!("Not dosyası bilgisi okunamadı: {error}"))?;

        if metadata.file_type().is_symlink() {
            continue;
        }
        if metadata.is_dir() {
            collect_note_files(&path, base, out)?;
        } else if metadata.is_file() {
            let relative = path
                .strip_prefix(base)
                .map_err(|error| format!("Not yolu çözümlenemedi: {error}"))?;
            out.push((
                path,
                relative.to_string_lossy().replace('\\', "/"),
            ));
        }
    }
    Ok(())
}

fn safe_join_under(base: &Path, entry_name: &str) -> Result<PathBuf, String> {
    let normalized = entry_name.replace('\\', "/");
    if normalized.starts_with('/') || normalized.contains('\0') {
        return Err(format!("Mutlak veya geçersiz arşiv yolu reddedildi: {entry_name}"));
    }

    let mut output = PathBuf::from(base);
    let mut component_count = 0;
    for component in Path::new(&normalized).components() {
        match component {
            std::path::Component::Normal(part) => {
                output.push(part);
                component_count += 1;
            }
            std::path::Component::CurDir => {}
            std::path::Component::ParentDir
            | std::path::Component::RootDir
            | std::path::Component::Prefix(_) => {
                return Err(format!("Güvensiz arşiv yolu reddedildi: {entry_name}"));
            }
        }
    }
    if component_count == 0 {
        return Err(format!("Boş arşiv yolu reddedildi: {entry_name}"));
    }
    Ok(output)
}

fn create_safe_parent_dirs(base: &Path, destination: &Path) -> Result<(), String> {
    let parent = destination
        .parent()
        .ok_or_else(|| "Arşiv hedef klasörü bulunamadı.".to_string())?;
    let relative_parent = parent
        .strip_prefix(base)
        .map_err(|error| format!("Arşiv hedefi masa klasörünün dışında: {error}"))?;

    let mut current = base.to_path_buf();
    for component in relative_parent.components() {
        if let std::path::Component::Normal(part) = component {
            current.push(part);
            match fs::symlink_metadata(&current) {
                Ok(metadata) if metadata.file_type().is_symlink() || !metadata.is_dir() => {
                    return Err("Arşiv hedef yolu normal bir klasör değil.".to_string());
                }
                Ok(_) => {}
                Err(error) if error.kind() == io::ErrorKind::NotFound => {
                    fs::create_dir(&current)
                        .map_err(|error| format!("Alt klasör oluşturulamadı: {error}"))?;
                }
                Err(error) => return Err(format!("Alt klasör denetlenemedi: {error}")),
            }
        }
    }
    Ok(())
}

#[tauri::command]
pub fn import_desk_package(args: ImportDeskArgs) -> Result<ImportDeskResult, String> {
    let archive_path = fs::canonicalize(&args.archive_path)
        .map_err(|error| format!("Arşiv açılamadı: {error}"))?;
    if !fs::metadata(&archive_path)
        .map_err(|error| format!("Arşiv bilgisi okunamadı: {error}"))?
        .is_file()
    {
        return Err("Arşiv yolu bir dosya olmalıdır.".to_string());
    }

    let file = File::open(&archive_path).map_err(|error| format!("Arşiv açılamadı: {error}"))?;
    let mut archive =
        ZipArchive::new(file).map_err(|error| format!("Geçersiz ZIP/ltdesk arşivi: {error}"))?;

    let manifest_json = {
        let mut entry = archive
            .by_name("manifest.json")
            .map_err(|_| "Arşivde manifest.json bulunamadı.".to_string())?;
        if entry.is_dir() {
            return Err("Arşivdeki manifest.json bir dosya değil.".to_string());
        }
        let mut manifest = String::new();
        entry
            .read_to_string(&mut manifest)
            .map_err(|error| format!("manifest.json okunamadı: {error}"))?;
        let value = serde_json::from_str::<serde_json::Value>(&manifest)
            .map_err(|error| format!("manifest.json geçerli JSON değil: {error}"))?;
        if value.get("schemaVersion").and_then(serde_json::Value::as_u64) != Some(1) {
            return Err("Desteklenmeyen masa paketi manifest sürümü.".to_string());
        }
        manifest
    };

    let mut layout_json = None;
    let mut zotero_snapshot_json = None;
    let mut validated_paths = HashSet::new();
    for index in 0..archive.len() {
        let mut entry = archive
            .by_index(index)
            .map_err(|error| format!("Arşiv girdisi okunamadı: {error}"))?;
        let entry_name = entry.name().to_string();
        let destination = safe_join_under(Path::new("."), &entry_name)?;
        if !validated_paths.insert(destination) {
            return Err(format!("Arşivde yinelenen yol bulundu: {entry_name}"));
        }
        if entry
            .unix_mode()
            .is_some_and(|mode| mode & 0o170000 == 0o120000)
        {
            return Err(format!("Sembolik bağlantı arşiv girdisi reddedildi: {entry_name}"));
        }
        if entry.is_dir() {
            continue;
        }

        if entry_name == "workspace.layout.json" {
            let mut value = String::new();
            entry
                .read_to_string(&mut value)
                .map_err(|error| format!("workspace.layout.json okunamadı: {error}"))?;
            serde_json::from_str::<serde_json::Value>(&value)
                .map_err(|error| format!("workspace.layout.json geçerli JSON değil: {error}"))?;
            layout_json = Some(value);
        } else if entry_name == "citations/zotero-snapshot.json" {
            let mut value = String::new();
            entry
                .read_to_string(&mut value)
                .map_err(|error| format!("Zotero anlık görüntüsü okunamadı: {error}"))?;
            serde_json::from_str::<serde_json::Value>(&value)
                .map_err(|error| format!("Zotero anlık görüntüsü geçerli JSON değil: {error}"))?;
            zotero_snapshot_json = Some(value);
        }
    }

    let requested_target = PathBuf::from(&args.target_desk_dir);
    fs::create_dir_all(&requested_target)
        .map_err(|error| format!("Hedef klasör oluşturulamadı: {error}"))?;
    let target_dir = fs::canonicalize(&requested_target)
        .map_err(|error| format!("Hedef klasör çözümlenemedi: {error}"))?;
    if !fs::metadata(&target_dir)
        .map_err(|error| format!("Hedef klasör denetlenemedi: {error}"))?
        .is_dir()
    {
        return Err("Hedef yol bir klasör olmalıdır.".to_string());
    }
    for directory in ["notes", "backups", "exports", "citations"] {
        create_safe_parent_dirs(
            &target_dir,
            &target_dir.join(directory).join(".directory-placeholder"),
        )?;
    }

    let overwrite = args.overwrite_existing.unwrap_or(false);
    let mut extracted_notes = 0usize;
    let mut extracted_sources = 0usize;
    let mut first_pdf_path = None;

    for index in 0..archive.len() {
        let mut entry = archive
            .by_index(index)
            .map_err(|error| format!("Arşiv girdisi okunamadı: {error}"))?;
        let entry_name = entry.name().to_string();
        let destination = safe_join_under(&target_dir, &entry_name)?;
        if entry.is_dir() {
            continue;
        }

        let is_manifest = entry_name == "manifest.json";
        let is_layout = entry_name == "workspace.layout.json";
        let is_zotero_snapshot = entry_name == "citations/zotero-snapshot.json";
        let is_note = entry_name.starts_with("notes/");
        let is_source = entry_name.starts_with("sources/");
        if !(is_manifest || is_layout || is_zotero_snapshot || is_note || is_source) {
            continue;
        }

        create_safe_parent_dirs(&target_dir, &destination)?;
        match fs::symlink_metadata(&destination) {
            Ok(metadata) if metadata.file_type().is_symlink() || !metadata.is_file() => {
                return Err(format!("Arşiv hedefi normal bir dosya değil: {entry_name}"));
            }
            Ok(_) if !overwrite => {
                if is_source
                    && destination
                        .extension()
                        .and_then(|extension| extension.to_str())
                        .is_some_and(|extension| extension.eq_ignore_ascii_case("pdf"))
                    && first_pdf_path.is_none()
                {
                    first_pdf_path = Some(destination.to_string_lossy().into_owned());
                }
                continue;
            }
            Ok(_) => {}
            Err(error) if error.kind() == io::ErrorKind::NotFound => {}
            Err(error) => return Err(format!("Hedef dosya denetlenemedi: {error}")),
        }

        if is_manifest || is_layout || is_zotero_snapshot {
            let value = match entry_name.as_str() {
                "manifest.json" => manifest_json.as_str(),
                "workspace.layout.json" => layout_json
                    .as_deref()
                    .ok_or_else(|| "workspace.layout.json önceden doğrulanmadı.".to_string())?,
                "citations/zotero-snapshot.json" => zotero_snapshot_json
                    .as_deref()
                    .ok_or_else(|| "Zotero anlık görüntüsü önceden doğrulanmadı.".to_string())?,
                _ => return Err(format!("Beklenmeyen JSON girişi: {entry_name}")),
            };
            fs::write(&destination, value.as_bytes())
                .map_err(|error| format!("Dosya yazılamadı ({entry_name}): {error}"))?;
        } else {
            let output_file = OpenOptions::new()
                .write(true)
                .create(true)
                .truncate(true)
                .open(&destination)
                .map_err(|error| format!("Dosya oluşturulamadı ({entry_name}): {error}"))?;
            let mut output_file = output_file;
            io::copy(&mut entry, &mut output_file)
                .map_err(|error| format!("Dosya çıkarılamadı ({entry_name}): {error}"))?;
            if is_note {
                extracted_notes += 1;
            } else if is_source {
                extracted_sources += 1;
                if destination
                    .extension()
                    .and_then(|extension| extension.to_str())
                    .is_some_and(|extension| extension.eq_ignore_ascii_case("pdf"))
                    && first_pdf_path.is_none()
                {
                    first_pdf_path = Some(destination.to_string_lossy().into_owned());
                }
            }
        }
    }

    Ok(ImportDeskResult {
        desk_dir: target_dir.to_string_lossy().into_owned(),
        manifest_json,
        layout_json,
        zotero_snapshot_json,
        extracted_notes,
        extracted_sources,
        first_pdf_path,
    })
}

#[tauri::command]
pub fn write_desk_note_md(args: WriteNoteArgs) -> Result<String, String> {
    let notes_dir = PathBuf::from(&args.desk_dir).join("notes");
    fs::create_dir_all(&notes_dir).map_err(|error| format!("Not klasörü oluşturulamadı: {error}"))?;

    let doc_stem = Path::new(&args.doc_stem)
        .file_stem()
        .and_then(|stem| stem.to_str())
        .unwrap_or("document");
    let file_name = format!(
        "{}-p{}-{}.md",
        safe_file_component(doc_stem, "document"),
        args.page,
        safe_file_component(&args.note_id, "note")
    );
    let file_path = notes_dir.join(file_name);

    let note_id = serde_json::to_string(&args.note_id)
        .map_err(|error| format!("Not kimliği kodlanamadı: {error}"))?;
    let document = serde_json::to_string(&args.doc_stem)
        .map_err(|error| format!("Belge adı kodlanamadı: {error}"))?;
    let tags = args
        .tags
        .iter()
        .map(|tag| serde_json::to_string(tag))
        .collect::<Result<Vec<_>, _>>()
        .map_err(|error| format!("Not etiketleri kodlanamadı: {error}"))?
        .join(", ");

    let content = format!(
        "---\nid: {note_id}\ndocument: {document}\npage: {}\ntags: [{}]\n---\n\n{}\n",
        args.page, tags, args.text
    );
    fs::write(&file_path, content).map_err(|error| format!("Not dosyası yazılamadı: {error}"))?;
    Ok(file_path.to_string_lossy().into_owned())
}

#[tauri::command]
pub fn export_desk_package(args: ExportDeskArgs) -> Result<ExportDeskResult, String> {
    if args.mode != "linked" && args.mode != "packaged" {
        return Err("Dışa aktarma modu 'linked' veya 'packaged' olmalıdır.".to_string());
    }
    for (name, value) in [
        ("manifest.json", &args.manifest_json),
        ("workspace.layout.json", &args.layout_json),
        ("Zotero anlık görüntüsü", &args.zotero_snapshot_json),
    ] {
        serde_json::from_str::<serde_json::Value>(value)
            .map_err(|error| format!("{name} geçerli JSON değil: {error}"))?;
    }

    let output_path = PathBuf::from(&args.output_path);
    if let Some(parent) = output_path.parent().filter(|parent| !parent.as_os_str().is_empty()) {
        fs::create_dir_all(parent).map_err(|error| format!("Çıktı klasörü oluşturulamadı: {error}"))?;
    }

    let source_files = if args.mode == "packaged" {
        args.source_paths
            .iter()
            .map(|path| canonical_file(path, "Paketlenecek kaynak"))
            .collect::<Result<Vec<_>, _>>()?
    } else {
        Vec::new()
    };

    if output_path.exists() {
        let canonical_output = fs::canonicalize(&output_path)
            .map_err(|error| format!("Çıktı yolu çözümlenemedi: {error}"))?;
        if source_files.iter().any(|source| source == &canonical_output) {
            return Err("Çıktı yolu paketlenecek kaynak dosyayla aynı olamaz.".to_string());
        }
    }

    let output_file =
        File::create(&output_path).map_err(|error| format!("Arşiv oluşturulamadı: {error}"))?;
    let mut archive = ZipWriter::new(output_file);
    let options =
        SimpleFileOptions::default().compression_method(zip::CompressionMethod::Deflated);
    let mut write_entry = |name: &str, data: &[u8]| -> Result<(), String> {
        archive
            .start_file(name, options)
            .map_err(|error| format!("Arşiv girdisi açılamadı ({name}): {error}"))?;
        archive
            .write_all(data)
            .map_err(|error| format!("Arşiv yazılamadı ({name}): {error}"))
    };

    write_entry("manifest.json", args.manifest_json.as_bytes())?;
    write_entry("workspace.layout.json", args.layout_json.as_bytes())?;
    write_entry(
        "citations/zotero-snapshot.json",
        args.zotero_snapshot_json.as_bytes(),
    )?;

    let notes_root = PathBuf::from(&args.notes_dir);
    if notes_root.exists() {
        let mut note_files = Vec::new();
        collect_note_files(&notes_root, &notes_root, &mut note_files)?;
        note_files.sort_by(|left, right| left.1.cmp(&right.1));
        for (source, relative_path) in note_files {
            let bytes = fs::read(&source).map_err(|error| format!("Not okunamadı: {error}"))?;
            write_entry(&format!("notes/{relative_path}"), &bytes)?;
        }
    }
    drop(write_entry);

    let mut packaged_sources = 0;
    for source in source_files {
        let file_name = source
            .file_name()
            .and_then(|name| name.to_str())
            .unwrap_or("source.bin");
        let entry_name = format!("sources/{packaged_sources:03}_{file_name}");
        archive
            .start_file(&entry_name, options)
            .map_err(|error| format!("Kaynak arşiv girdisi açılamadı: {error}"))?;

        let mut file =
            File::open(&source).map_err(|error| format!("Kaynak açılamadı: {error}"))?;
        let mut buffer = [0u8; 65536];
        loop {
            let count = file
                .read(&mut buffer)
                .map_err(|error| format!("Kaynak okunamadı: {error}"))?;
            if count == 0 {
                break;
            }
            archive
                .write_all(&buffer[..count])
                .map_err(|error| format!("Kaynak paketlenemedi: {error}"))?;
        }
        packaged_sources += 1;
    }

    archive
        .finish()
        .map_err(|error| format!("Arşiv kapatılamadı: {error}"))?;

    let _ = args.desk_name;
    Ok(ExportDeskResult {
        output_path: output_path.to_string_lossy().into_owned(),
        packaged_sources,
    })
}

#[tauri::command]
pub fn open_mode_window(
    app: AppHandle,
    mode: String,
    desk_name: String,
) -> Result<String, String> {
    if mode.is_empty()
        || !mode
            .chars()
            .all(|character| character.is_ascii_alphanumeric() || character == '-' || character == '_')
    {
        return Err("Çalışma modu yalnızca ASCII harf, rakam, '-' veya '_' içerebilir.".to_string());
    }

    let label = format!("mode-{mode}");
    if let Some(existing) = app.get_webview_window(&label) {
        existing
            .set_focus()
            .map_err(|error| format!("Çalışma modu penceresi odaklanamadı: {error}"))?;
        return Ok(label);
    }

    let url = WebviewUrl::App(format!("index.html?detached={mode}").into());
    WebviewWindowBuilder::new(&app, &label, url)
        .title(format!("{desk_name} — {mode}"))
        .inner_size(520.0, 760.0)
        .build()
        .map_err(|error| format!("Pencere açılamadı: {error}"))?;

    Ok(label)
}
