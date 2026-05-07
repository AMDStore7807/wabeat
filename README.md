# 📱 WA Business Monitor - Beatcom

[![Node.js Version](https://img.shields.io/badge/node-%3E%3D%2016.x-green.svg)](https://nodejs.org/)
[![Library](https://img.shields.io/badge/library-Baileys-blue.svg)](https://github.com/WhiskeySockets/Baileys)
[![License](https://img.shields.io/badge/license-MIT-important.svg)](https://opensource.org/licenses/MIT)

Gateway WhatsApp Business berbasis **WebSocket** yang dioptimalkan untuk efisiensi RAM dan stabilitas tinggi. Sistem ini menggunakan **Baileys** (tanpa Puppeteer/Chromium) sehingga sangat ringan untuk dijalankan pada laptop spesifikasi rendah.

---

## 🛠️ Fitur Utama

- **⚡ Ultra Lightweight:** Menggunakan protokol WebSocket murni. Tidak memakan banyak resource karena berjalan tanpa browser (Headless).
- **📊 Monitoring Real-time:** Dashboard interaktif dengan layout _Split-View_ menggunakan **Socket.io**.
- **🛡️ Anti-Ban Security:**
  - **Browser Spoofing:** Menyamarkan identitas bot sebagai browser standar.
  - **Dynamic Delay:** Jeda pengiriman yang dapat dikunci dan diatur melalui UI (Minimal 10000ms).
  - **Auto-Cleaning Session:** Pembersihan otomatis sesi korup (Error 405) untuk mencegah kegagalan koneksi berulang.
- **📦 One-Click Installer:** Script `.bat` cerdas yang mampu menginstal Node.js secara otomatis jika belum tersedia di sistem.

---

## 📁 Struktur Folder

```text
/wabeat
├── auth_wa_session/    # Data sesi & kredensial (Otomatis dibuat)
├── public/             # Folder Frontend
│   └── index.html      # UI Dashboard Monitor
├── server.js           # Core Backend (Express & Baileys)
├── auto_install.bat    # Installer otomatis untuk Windows
└── package.json        # Manifest dependencies
```
