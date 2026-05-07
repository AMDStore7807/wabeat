const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const {
  makeWASocket,
  useMultiFileAuthState,
  DisconnectReason,
  fetchLatestBaileysVersion,
} = require("@whiskeysockets/baileys");
const qrcode = require("qrcode");
const cors = require("cors");
const bodyParser = require("body-parser");
const path = require("path");
const fs = require("fs");
const P = require("pino");
const os = require("os"); // Wajib tambahkan ini

// Pindahkan lokasi folder sesi ke %APPDATA% milik user Windows
const baseDataDir = process.env.APPDATA || os.homedir();
const SESSION_DIR = path.join(baseDataDir, "WABlastBeatcom_Session");

const app = express();

const corsOptions = {
  origin: [
    "https://admin.beatcom.web.id",
    "http://admin.beatcom.web.id",
    "http://localhost:8080",
  ],
  optionsSuccessStatus: 200,
};
// Letakkan ini tepat setelah "const app = express();"
app.use(cors(corsOptions)); // Gunakan konfigurasi CORS yang sudah ada

// MIDDLEWARE KHUSUS UNTUK MENEMBUS EDGE/CHROME
app.use((req, res, next) => {
  // 1. Izinkan akses jaringan privat
  res.setHeader("Access-Control-Allow-Private-Network", "true");

  // 2. Izinkan origin kamu
  res.setHeader("Access-Control-Allow-Origin", "http://admin.beatcom.web.id");

  // 3. Tangani permintaan Preflight (OPTIONS) secara manual
  if (req.method === "OPTIONS") {
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader(
      "Access-Control-Allow-Headers",
      "Content-Type, Authorization",
    );
    return res.sendStatus(200);
  }
  next();
});

const server = http.createServer(app);

// ================= CONFIG & LOG HELPER =================

const PORT = process.env.PORT || 8000;

const systemLog = (type, msg) => {
  const time = new Date().toLocaleTimeString();
  const colors = {
    SYSTEM: "\x1b[36m",
    API: "\x1b[32m",
    ERROR: "\x1b[31m",
    WARN: "\x1b[33m",
    RESET: "\x1b[0m",
  };

  // 1. Cetak di Terminal Server
  console.log(
    `${colors[type] || ""}[${time}] [${type}] >> ${msg}${colors.RESET}`,
  );

  // 2. KIRIM KE UI DASHBOARD (PASTIKAN io SUDAH ADA)
  if (typeof io !== "undefined" && io !== null) {
    io.emit("log", `[${type}] ${msg}`);
  }
};

// Ganti bagian middleware CORS kamu dengan ini

app.use(bodyParser.urlencoded({ extended: false }));
app.use(bodyParser.json());
app.use(express.static(path.join(__dirname, "public")));

// Rute untuk menampilkan Dashboard UI saat aplikasi dibuka
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

const io = new Server(server, { cors: corsOptions });

let sock = null;
let botStatus = "OFFLINE";
let jedaKirim = 10000;

// ================= MESIN BAILEYS =================

async function connectToWhatsApp() {
  if (botStatus === "STARTING" || botStatus === "ONLINE") return;

  botStatus = "STARTING";
  systemLog("SYSTEM", "Menghidupkan mesin WhatsApp...");
  io.emit("status", "Menyiapkan mesin WA...");

  const { state, saveCreds } = await useMultiFileAuthState(
    SESSION_DIR,
    P({ level: "silent" }),
  );
  const { version } = await fetchLatestBaileysVersion();

  sock = makeWASocket({
    version,
    auth: state,
    browser: ["Bot WA", "BEATCOM", "20.0.04"],
    printQRInTerminal: false,
    syncFullHistory: false,
    logger: P({ level: "silent" }),
  });

  sock.ev.on("connection.update", async (update) => {
    const { connection, lastDisconnect, qr } = update;

    if (qr) {
      botStatus = "QR_READY";
      try {
        const qrImage = await qrcode.toDataURL(qr);
        io.emit("qr", qrImage);
        systemLog("WARN", "QR Code siap scan.");
      } catch (err) {
        systemLog("ERROR", "QR Error: " + err.message);
      }
    }

    if (connection === "close") {
      botStatus = "OFFLINE";
      const reason = lastDisconnect?.error?.output?.statusCode;
      if (reason === DisconnectReason.loggedOut || reason === 405) {
        if (fs.existsSync(SESSION_DIR))
          fs.rmSync(SESSION_DIR, { recursive: true, force: true });
        sock = null;
      } else {
        setTimeout(() => connectToWhatsApp(), 3000);
      }
    } else if (connection === "open") {
      botStatus = "ONLINE";
      systemLog("SYSTEM", "WhatsApp Terhubung.");
      io.emit("status", "Online");
      io.emit("ready", true);
    }
  });

  sock.ev.on("creds.update", saveCreds);
}

// ================= ENDPOINT API =================

// 1. Cek Status (Trigger Jalankan Bot & Respons True)
app.post("/", (req, res) => {
  systemLog("API", "Status Check -> Memicu jalankan bot...");

  // Selalu kirim status: true sesuai permintaan kamu
  if (botStatus === "ONLINE") {
    res.send({ status: true, pesan: "Bot Online", info: "siap" });
  } else if (botStatus === "QR_READY") {
    res.send({
      status: true,
      pesan: "Halaman Terbuka, Scan sekarang",
      info: "belum_scan",
    });
  } else {
    res.send({ status: true, pesan: `Status: ${botStatus}`, info: null });
  }
});

// 2. Buka Bot (Trigger Buka URL Port 8000)
app.post("/buka", async (req, res) => {
  systemLog("API", "Request Buka -> Membuka browser dashboard...");

  const targetUrl = `http://localhost:${PORT}`;
  try {
    // Inilah cara menggunakan ESM 'open' versi terbaru di dalam CommonJS
    const { default: openBrowser } = await import("open");

    // Jalankan perintah buka URL
    await openBrowser(targetUrl);

    setTimeout(() => {
      if (botStatus === "OFFLINE") {
        connectToWhatsApp();
      }
    }, 3000);

    systemLog("SYSTEM", `Membuka tab baru: ${targetUrl}`);
  } catch (e) {
    systemLog("ERROR", `Gagal membuka tab: ${e.message}`);
  }

  // Respons TIDAK BERUBAH sesuai permintaanmu
  res.send({ status: true, pesan: "Memproses buka WA" });
});

app.post("/nyalakan", async (req, res) => {
  systemLog("API", "Permintaan Menyalakan WA diterima...");

  // 1. Cek State: Jika sudah online atau sedang proses, jangan double start
  if (botStatus === "ONLINE") {
    return res.send({
      status: true,
      pesan: "Bot sudah Online, Bos!",
      info: "siap",
    });
  }

  if (botStatus === "STARTING") {
    return res.send({
      status: true,
      pesan: "Sabar, mesin sedang dipanaskan...",
      info: null,
    });
  }

  // 2. Eksekusi: Jalankan fungsi koneksi
  try {
    connectToWhatsApp();

    res.send({
      status: true,
      pesan: "Mesin WA sedang diaktifkan...",
      info: null,
    });
  } catch (err) {
    systemLog("ERROR", `Gagal menyalakan bot: ${err.message}`);
    res.status(500).send({
      status: false,
      pesan: "Gagal menyalakan mesin",
      info: null,
    });
  }
});

// 3. Kirim Pesan
app.post("/kirim", async (req, res) => {
  const { hp, text } = req.body;
  systemLog("API", `Antrean kirim ke: ${hp}`);

  if (botStatus !== "ONLINE" || !sock) {
    systemLog("WARN", `Gagal kirim ke ${hp}: Bot belum online.`);
    return res.send({
      status: false,
      pesan: "belum Scan WA",
      info: "belum_scan",
    });
  }

  let nohp = hp.startsWith("0") ? "62" + hp.substring(1) : hp;
  nohp = nohp.includes("@") ? nohp : nohp + "@s.whatsapp.net";

  setTimeout(async () => {
    try {
      await sock.sendMessage(nohp, { text: text });
      systemLog("API", `Terkirim ke ${hp}`);

      // PENYESUAIAN RESPONSE: Memakai 'status: true' persis seperti app.js lama
      res.send({ status: true, message: "Berhasil dikirim ke " + hp });
    } catch (err) {
      systemLog("ERROR", `Gagal kirim ke ${hp}: ${err.message}`);
      // PENYESUAIAN RESPONSE: Info ditambahkan untuk menangkap gagal kirim di UI
      res.send({
        status: false,
        message: "Gagal mengirim pesan",
        info: "gagal-kirim",
      });
    }
  }, jedaKirim);
});

// 4. Coba
app.post("/coba", (req, res) => {
  // PENYESUAIAN RESPONSE: 'success' diganti jadi 'status'
  res.send({ status: true, message: req.body.hp + " ke " + req.body.text });
});

app.post("/clear", async (req, res) => {
  systemLog("API", "Permintaan Hapus Sesi / Logout diterima...");

  try {
    // 1. Matikan koneksi socket jika masih menyala
    if (sock) {
      await sock.logout();
      sock = null;
    }

    // 2. Hapus paksa folder auth_wa_session beserta isinya
    if (fs.existsSync(SESSION_DIR)) {
      fs.rmSync(SESSION_DIR, { recursive: true, force: true });
    }

    // 3. Reset status sistem
    botStatus = "OFFLINE";
    io.emit("status", "OFFLINE"); // Update UI di dashboard
    systemLog("SYSTEM", "File sesi berhasil dihancurkan.");

    res.send({
      status: true,
      pesan: "Sesi berhasil dihapus. Silakan nyalakan ulang mesin.",
    });
  } catch (err) {
    systemLog("ERROR", `Gagal hapus sesi: ${err.message}`);
    res.send({
      status: false,
      pesan: "Terjadi kesalahan saat menghapus sesi.",
    });
  }
});

// ================= WEBSOCKET =================

io.on("connection", (socket) => {
  socket.emit("status", botStatus);
  socket.emit("updateJedaUI", jedaKirim);

  socket.on("setJeda", (nilai) => {
    jedaKirim = parseInt(nilai);
    systemLog("SYSTEM", `Jeda diset ke ${jedaKirim}ms`);
  });
});

// ================= RUN SERVER =================

server.listen(PORT, () => {
  systemLog("SYSTEM", `-------------------------------------------`);
  systemLog("SYSTEM", `BEATCOM WA ENGINE AKTIF PADA PORT : ${PORT}`);
  systemLog("SYSTEM", `-------------------------------------------`);
});
