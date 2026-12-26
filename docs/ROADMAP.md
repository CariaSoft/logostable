# Logos Table — Yol Haritası (`v1.0.0-alpha` → `v1.0.0` → `v2.0`)

## v1.0.0-alpha (Temel Çekirdek ve İlk Etiket)

* 10 ekranlı kilitli masa preset'leri, çoklu monitör için `open_mode_window` / `detached` kip ve Zotero tarzı dikey sağ dock
* `pdfjs-dist` çift sayfa okuyucu, `1..11` kayan pencereli alt şerit ve hover/gizleme davranışı
* `pdf-lib` standart PDF notu, `notes/*.md` yazımı ve `backups/` tek seferlik yedekli atomik kayıt (`save_pdf_with_backup`)
* Zotero anlık görüntü üzerinden salt okunur künye/etiket okuma (`read_zotero_items`)
* **Bağlantılı** ve **Tümü Paketli** (`.ltdesk`/ZIP) dışa aktarma (`export_desk_package`) ve Tauri dosya diyalogları + `app-data` depolama akışı

## v1.0.0 (Kararlı Sürüm Hedefleri)

* **`.ltdesk` Geri Yükleme (Import):** Arşiv içindeki `manifest.json`, `workspace.layout.json`, `citations/zotero-snapshot.json`, `notes/` ve `sources/` doğrulaması ile masayı bozulmadan geri yükleme
* **Derleme ve İzin Doğrulaması:** Rust araç zinciri kurulumu sonrası `cargo check` komutunun sıfır hatayla geçmesi, `npm run locales:build && npm run build` ve `capabilities/default.json` denetimi
* **Çoklu Format ve Hata Dayanıklılığı:** EPUB, `md`/`txt`/`docx` ve ses/video kaynakları; Windows dosya kilitleri, bozuk `.sqlite` ve eksik yollar için anlaşılır uyarılar
* **Kabul Testleri:** Tek/çift monitörde yeniden başlatma sonrası kilitli yerleşim, taşınan pakette yol bütünlüğü ve Release paketleri

## v2.0 (Sonraki Faz)

* `@react-three/fiber` tabanlı yatay masa + 3 duvar görünümü (`src/desk3d/Desk3DView.tsx`) ve mekânsal not/kaynak yerleşimi
