mod desk_commands;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            desk_commands::save_pdf_with_backup,
            desk_commands::read_pdf_file,
            desk_commands::read_zotero_items,
            desk_commands::open_mode_window,
            desk_commands::write_desk_note_md,
            desk_commands::get_desk_storage_dir,
            desk_commands::read_workspace_layout,
            desk_commands::write_workspace_layout,
            desk_commands::read_zotero_snapshot,
            desk_commands::write_zotero_snapshot,
            desk_commands::export_desk_package,
            desk_commands::import_desk_package
        ])
        .run(tauri::generate_context!())
        .expect("error while running Logos Table");
}
