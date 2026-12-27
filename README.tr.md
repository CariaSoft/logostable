[English](./README.md) | Türkçe | [简体中文](./README.zh-CN.md) *(Çince arayüz `.po` yakında aktif edilecek)*

# LogosTable

> **Yerel öncelikli çok kaynaklı okuma, not alma ve çoklu monitör çalışma masası**

LogosTable; **Tauri + React + TypeScript + Tailwind CSS** ile geliştirilmiş bir masaüstü ve web çalışma masasıdır. PDF kitapları, Zotero makalelerini, serbest ve çerçeveli karalama alanlarını, koordinatlı Post-it'leri ve Zotero tarzı çapraz etiketlemeyi çoklu panel ve çoklu monitör desteğiyle bir araya getirir.

![LogosTable Çalışma Masası](./public/screenshots/screenshot.jpg)

![LogosTable Çoklu Panel Görünümü](./public/screenshots/screenshot2.jpg)

---

## Öne Çıkan Özellikler

### 1. Çift Sayfa PDF Okuyucu ve Sayfa İçi İşaretleme
- **Tek Sayfa ve Çift Sayfa Görünümü:** Kitap düzeninde çift sayfa (`PDF SOL / PDF SAĞ`) veya tek sayfa okuma, yakınlaştırma kontrolleri, alt sayfa gezgini ve çoklu PDF sekmesi desteği.
- **PDF Çizim ve İşaretleme Çubuğu:** Altını çizme, üstünü çizme, fosforlu vurgulama, serbest kalem, silgi, özel renk paleti, geri alma ve **Post-it** yerleştirme aracı.
- **Sürükle-Bırak Sayfa İkonları:** Alıntı, Not ve Post-it ikonları PDF sayfası üzerinde kayıtlı `(X%, Y%)` koordinatlarında görünür; sürükle-bırak ile taşınabilir ve tıklandığında ilgili paneldeki kartı açıp vurgular.
- **Çift Yönlü Not Kaydı:** Not ve alıntılar hem çalışma masasına hem de PDF içine (masaüstü uygulamasında yedek korumalı olarak) kaydedilir.

### 2. Modüler Paneller ve Çoklu Monitör Desteği
- **Esnek Sol ve Sağ Paneller:** Panel ikonlarını sürükle-bırak ile sol ve sağ kenar arasında taşıyabilir, panel genişliğini ayarlayabilir veya daraltabilirsiniz.
- **Ayrı Pencerede Açma (`↗`):** Herhangi bir paneli (ör. sol ekranda Karalama, orta ekranda PDF'ler, sağ ekranda Etiketler veya Post-it) bağımsız bir pencereye ayırıp farklı monitörlerde eşzamanlı kullanabilirsiniz (`BroadcastChannel` + `localStorage` canlı senkronizasyonu).
- **Ekran Çözünürlüğüne Uyumlu Boyutlandırma:** Paneller pencere ve ekran çözünürlüğüne göre (dizüstü, `1920×1080`, `2560×1440` vb.) otomatik ölçeklenir.

### 3. Çalışma ve Araştırma Panelleri
- **Karalama (`Scratchpad`):**
  - **Serbest Çizim:** Eser ve sayfa bazlı kalem, silgi, renk, kalınlık, geri alma ve onaylı temizleme.
  - **Çerçeveler:** Dikdörtgen/kare ve daire/oval alanlar çizme, taşıma, yeniden boyutlandırma; arka plan rengi, yazı rengi, font boyutu, kalın, italik ve büyük/küçük harf dönüştürme araç çubuğu ile çerçeve içi metin düzenleme ve onaylı silme.
  - Her sayfa için `#etiket` desteği ve **Tüm eserlerde göster** galeri görünümü.
- **Notlar ve Alıntılar:** Tümü / Alıntılar / Notlar filtreleri, satır içi düzenleme, etiketleme ve doğrudan ilgili eserin sayfasına atlama.
- **Post-it:** Renkli yapışkan notlar (`sarı`, `pembe`, `mavi`, `yeşil`, `mor`), `#etiket` desteği, PDF sayfa ve `(X%, Y%)` koordinatı, PDF ile çift yönlü senkronizasyon ve onaylı silme.
- **Etiketler (`Tags`):**
  - Zotero tarzı sade etiket görünümü, özel önemli etiketler için renkli daireler ve otomatik yazım standardı (baştaki `#` işaretini kaldırır, çok kelimeli etiketleri cümle düzenine çevirir).
  - Kenar şeridinde kategori ikonları (**Alıntılar**, **Notlar**, **Post-it'ler**, **Karalama**).
  - Bir etikete tıklandığında sonuçlar **Notlar**, **Alıntılar**, **Post-it'ler** ve **Karalama** ara başlıklarıyla numaralı (`1., 2., 3...`) olarak listelenir; bir sonuca tıklandığında ilgili eser, sayfa ve panel otomatik açılır.
- **Çoklu Eser Kapsamı (`Eserde göster` / `Tüm eserlerde göster`):** Karalama, Notlar, Post-it ve Etiketler panellerinin başlığından tek tıkla yalnızca aktif eseri veya tüm eserleri görüntüleme.
- **Kitaplar, Makaleler ve Zotero:** Kapak görselli kitap rafı, makale kartları, yerel PDF klasörü indeksleme/eşleştirme ve Zotero CSL-JSON / SQLite içe aktarma.

### 4. Klasik Üst Menü, Temalar ve Paketleme
- **Aydınlık ve Karanlık Mod:** Üst araç çubuğundan tek tıkla **Aydınlık / Karanlık Mod** geçişi (oturumlar arasında hatırlanır).
- **Klasik Menü Çubuğu (`Dosya | Ekle | Görünüm | Hakkında`):** İkonlu açılır menülerle çalışma masası kaydetme/oluşturma, paket açma/dışa aktarma, kitap/makale ekleme, panel açma/kapama, `TR / EN` dil değiştirme, sürüm bilgisi ve ayarlar.
- **Dışa Aktarma ve Paketleme:** `.ltdesk` masa paketlerini açma; **Bağlantılı** (hafif) veya **Tümü Paketli** (taşınabilir arşiv) olarak dışa aktarma.
- **Çoklu Dil Desteği:** `.po` tabanlı Türkçe ve İngilizce yerelleştirme (`locales/tr.po`, `locales/en.po`).

---

## Çok Dilli Yapı (`.po` Çeviri Katkısı)
LogosTable, yerelleştirme için standart `.po` dosyalarını (`locales/tr.po`, `locales/en.po`) kullanır ve `npm run locales:build` komutuyla derler.
- **Uygulamayı kendi dilinizde yayınlamak ister misiniz?**
  1. `locales/en.po` (veya `tr.po`) dosyasını `locales/<dil-kodu>.po` olarak kopyalayın (ör. `de.po`, `fr.po`, `es.po`, `ar.po`).
  2. `msgstr` satırlarını kendi dilinize çevirin.
  3. Güncellemeyi Pull Request olarak bize gönderin; kontrol edip tüm sürümlerde varsayılan dil desteği olarak ekleyelim!

---

## Eklentiler ve Yeni Entegrasyonlar (Mendeley, EndNote, BookOrbit vb.)
LogosTable şu anda **Zotero** entegrasyonu ile gelir; ancak **Mendeley**, **EndNote**, **BookOrbit**, **Calibre**, **Obsidian** gibi diğer referans ve kitap platformları da eklenti/entegrasyon olarak eklenebilir.
- **Özellik / entegrasyon talep edin:** İhtiyaç duyduğunuz özellikleri Issue açarak paylaşın, uygun olanları çekirdeğe ekleyelim.
- **Eklenti olarak geliştirin:** Entegrasyonu eklenti/modül olarak geliştirip Pull Request ile gönderin; güvenlik açığı ve kod kalitesi açısından kontrol edip onayladıktan sonra resmi sürümde yayınlayalım.

---

## Teknoloji Yığını
- **Arayüz:** React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons
- **PDF Motoru:** `pdfjs-dist` + `pdf-lib`
- **Masaüstü Altyapısı:** Tauri v2 (Rust)

---

## Kurulum (Geliştiriciler İçin)

```bash
git clone https://github.com/CariaSoft/logostable.git
cd logostable
npm install
npm run dev
```

### Derleme ve Masaüstü Komutları
```bash
# .po dil dosyalarını derle, tip kontrolü yap ve web paketini oluştur
npm run build

# Tauri masaüstü uygulamasını geliştirme modunda başlat
npm run tauri:dev

# Tauri masaüstü kurulum paketini derle
npm run tauri:build
```

> **Windows PowerShell notu:** `npm.ps1` yürütme ilkesi tarafından engelleniyorsa `npm.cmd` kullanabilirsiniz (ör. `npm.cmd run build`).

---

## Lisans
Detaylar için [LICENSE](./LICENSE) dosyasına bakın.

---

## Anahtar Kelimeler
**Türkçe:** Araştırma, Araştırmacı, Yazar, Tez, Doktora, Doktora Öğrencisi, Master, Yüksek Lisans, Master Öğrencisi, Editör, Editoryal, Akademik Okuma, PDF Not Alma, Zotero  
**English:** Research, Researcher, Author, Writer, Thesis, Dissertation, PhD, PhD Student, Master, Master Student, Editor, Editorial  
**中文:** 研究, 研究人员, 作者, 作家, 论文, 学位论文, 博士, 博士生, 硕士, 硕士生, 编辑, 学术编辑
