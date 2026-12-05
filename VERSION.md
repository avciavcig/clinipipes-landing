# clinipipes.com — Sürüm Notları

| Sürüm | Portal eşlemesi | Özet |
|-------|-----------------|------|
| **v3.4** | Clinic-Portal V5.0 | İki kırpılmış ürün görseli; admin panelinden yönetilen müşteri yorumları |
| **v3.3** | Clinic-Portal V5.0 | Tüm metinler kurumsal B2B diliyle yeniden yazıldı; slogan ve gündelik ifadeler kaldırıldı |
| **v3.2** | Clinic-Portal V5.0 | Tutarsız kurgu: kapora/ciro/ROAS ifadeleri ve tutar gösteren ekranlar kaldırıldı |
| **v3.1** | Clinic-Portal V5.0 | Paketler Flow / Stream / River; sayfada fiyat yok (aylık $69'dan başlayan), sepet kaldırıldı |
| **v3.0** | Clinic-Portal V5.0 | Yeni arayüz tanıtımı, içerik baştan yazıldı, portal görsel diliyle hizalı tasarım |
| **v2.3** | Clinic-Portal V4.1.1 | V4.1.1 senkron: dayanıklılık pazarlama, admin portal sürüm probe |
| **v2.2** | V4.1.0 | Fiyat/kurulum platform-sync, demo capture |

## v3.4 — Görseller ve referanslar (Aralık 2026)

- Ürün görselleri ikiye indirildi ve kırpıldı: girişte diş şeması kartı, ürün bölümünde doktor ekranındaki hasta kartı (`demo/v8/`)
- Müşteri yorumları: `content.json → testimonials`; admin paneli "Yorumlar" sekmesinden eklenir, sıralanır, gizlenir, silinir
- Herkese açık yorum formu yok; yayın için "gerçek müşteri + yayın izni" onayı zorunlu (sunucuda da denetlenir); yayında yorum yoksa bölüm gizli

## v3.3 — Kurumsal dil (Aralık 2026)

- Hero: "Uluslararası hasta sürecinizi uçtan uca yönetin."
- Bölümler: Klinik yönetimi (süreç görünürlüğü, sorumluluk, pazarlama kanalı verimliliği), Ürün (rol bazlı çalışma alanları), Süreç, Özellikler, Veri güvenliği ve KVKK, Paketler, SSS, Ücretsiz deneme
- Kaldırılanlar: "boru", "kuyruk", "üç soru üç ekran", "daha az menü", "yarın sabah", "en çok tercih edilen"; "satışçı" → "koordinatör", "lead" → "talep"
- Bölüm bağlantısı #yeni-arayuz → #urun

## v3.2 — Tutarsız kurgu (Aralık 2026)

- Konumlandırma süreç ve hasta sayısı üzerine: "İlk mesajdan kliniğe gelişe, her hasta tek ekranda"
- Kapora, tahsilat, para akışı, ROAS, ön teklif fiyatı ve "masadaki para" ifadeleri kaldırıldı; reklam metriği lead ve hasta başına maliyet
- Demo görselleri `demo/v6/`: Pano, Doktor kuyruğu, Diş şeması (fiyat paneli kırpılmış), Gelen kutusu, Ekip görevleri (üst özet) — hiçbirinde tutar yok
- Hero'daki telefon görseli kaldırıldı (tutar içeriyordu); `demo/v5/` artık kullanılmıyor

## v3.1 — Paketler: Flow / Stream / River (Aralık 2026)

- Fiyat bölümü yeniden yazıldı: Flow, Stream (en çok tercih edilen), River; özellikler portal `lib/plans.js` ile eşlendi
- Sayfada rakamsal fiyat yok; yalnızca "aylık $69'dan başlayan fiyatlar" + KDV notu
- Tanıtım şeridi, üstü çizili liste fiyatları, sepet butonu ve kurulum fiyatı kaldırıldı; tüm plan butonları 14 günlük denemeye (River) gider
- `cart.js`: `loadPrices()` boş; deneme formu özetinde fiyat yerine "River · 14 gün ücretsiz"
- Özellik kartlarına STREAM+ / RIVER etiketleri

## v3.0 — CliniPipes 5.0 tanıtımı (Aralık 2026)

- Ana sayfa içeriği baştan yazıldı: hero, yönetici soruları, yeni arayüz vitrini (9 ekran, TR/EN), hasta akışı, özellikler, veri güvenliği, fiyat, SSS, CTA
- Görsel dil portal 5.0 ile hizalandı: lacivert/teal/turuncu, Space Grotesk + Inter, yeni C logosu
- Demo görselleri: `demo/v5/*-tr.webp` ve `*-en.webp` (portal demo kliniğinden, dil değişiminde otomatik değişir)
- Plan metinleri portal paketleriyle eşlendi (Starter 1 satışçı, Pro sınırsız satışçı + ekip/reklam getirisi/AI)
- `content.json` içindeki eski `landing` / `demo` metinleri kaldırıldı; `cart.js` artık bu alanlarla sayfayı ezmiyor (fiyat senkronu aynen çalışıyor)

## v2.3 — Portal V4.1.1 senkron (Haziran 2026)

- Landing admin: canlı portal sürümü (`/internal/platform-info`)
- FAQ & Pro plan: kurulum/teklif yedekleme
- `lib/portal-release.js` + `platform-sync.js` güncellemesi

## Senkron noktaları

| Nerede | Ne |
|--------|-----|
| Portal Süper Admin → Entegrasyon | `Clinic-Portal V4.1.1` + dayanıklılık paneli |
| Landing admin → Dashboard | Portal ↔ Landing senkron kartı |
| API | Portal `GET /internal/platform-info` (webhook imzalı) |
