# clinipipes.com — Sürüm Notları

| Sürüm | Portal eşlemesi | Özet |
|-------|-----------------|------|
| **v3.0** | Clinic-Portal V5.0 | Yeni arayüz tanıtımı, içerik baştan yazıldı, portal görsel diliyle hizalı tasarım |
| **v2.3** | Clinic-Portal V4.1.1 | V4.1.1 senkron: dayanıklılık pazarlama, admin portal sürüm probe |
| **v2.2** | V4.1.0 | Fiyat/kurulum platform-sync, demo capture |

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
