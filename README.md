<p align="center">
  <img src="docs/banner.svg" alt="EvRadar — self-hosted network radar" width="100%">
</p>

<h1 align="center">EvRadar</h1>

<p align="center">
  <b>See who is on your Wi-Fi — on a Jarvis-style radar, entirely on your own computer.</b><br>
  A self-hosted local-network scanner with a live radar, device memory, and an unknown-device alarm.
</p>

<p align="center">
  <img alt="license" src="https://img.shields.io/badge/license-MIT-35e4ff">
  <img alt="node" src="https://img.shields.io/badge/Node-%E2%89%A518-17b6d6">
  <img alt="platform" src="https://img.shields.io/badge/Windows%20%C2%B7%20macOS%20%C2%B7%20Linux-2a78d6">
  <img alt="privacy" src="https://img.shields.io/badge/data-100%25%20local-0ca30c">
  <img alt="PRs" src="https://img.shields.io/badge/PRs-welcome-e87ba4">
</p>

<p align="center"><a href="#-türkçe">🇹🇷 Türkçe için aşağı kaydırın</a></p>

---

## What is EvRadar?

"**Who is connected to my Wi-Fi?**" is a question everyone has and almost nobody can answer without either trusting a shady phone app or logging into a router admin panel they don't understand.

EvRadar answers it in one click. Press **Start Scan** and every device on your network drops onto a radar as a glowing blip — your phone, the smart TV, the robot vacuum, and the neighbour who guessed your password. A device that has **never been seen before** sets off a red **UNKNOWN DEVICE** alarm.

Everything runs on your own machine. **No account, no cloud, no telemetry.** Your network data never leaves your computer — which is exactly why a network tool should be trustworthy.

## ✨ Features

- **🛰️ Live radar** — a sweeping, animated radar; devices appear as blips as they're discovered.
- **🪩 Holographic device identity** — EvRadar guesses what each device *is* (phone, TV, printer, speaker, console, NAS…) and renders it as a floating cyan hologram, enriched by the services the device advertises about itself over SSDP — all passive, nothing intercepted.
- **🚨 Unknown-device alarm** — EvRadar remembers every device it has ever seen; a brand-new one triggers a pulsing red alert.
- **🟢 Continuous monitoring (opt-in)** — an optional background heartbeat re-scans on an interval so sleeping phones get caught as they briefly wake, tracks each device's active hours, and can send a browser notification the moment a new device joins.
- **📊 Command-center dashboard** — vendor breakdown donut, device-presence timeline, live scan log, and stat tiles.
- **🏷️ Name & trust devices** — rename "192.168.1.57" to "Mom's iPad" and mark it as trusted so it never alarms again.
- **🔍 Smart discovery** — parallel ping-sweep + ARP table + a bundled **39,000-vendor** IEEE OUI database identifies who made each device.
- **🕵️ Private-MAC aware** — modern phones randomise their MAC for privacy; EvRadar labels these honestly instead of guessing wrong.
- **🌓 Dark / light themes** and **🌍 Turkish / English** — switch instantly, remembered across restarts.
- **✨ Optional AI (bring your own key)** — add an OpenAI or Anthropic key and EvRadar can guess what a mystery device is. Off by default; the app is fully functional without it.
- **🔒 100% local** — SQLite-free JSON storage on your disk. Nothing is uploaded, ever.

## 🚀 Quick start

You need [Node.js](https://nodejs.org) (LTS) installed once. Then:

### The easy way (no terminal)

1. [Download this project as a ZIP](https://github.com/Kaan60ozturk/localwebscanner/archive/refs/heads/main.zip) and unzip it.
2. **Windows:** double-click **`Start-EvRadar.bat`**.
   **macOS / Linux:** run `./start-evradar.sh` in a terminal.
3. Your browser opens to EvRadar. Press **Start Scan**. That's it.

The first launch installs everything automatically (needs internet once) and then works offline.

### The developer way

```bash
git clone https://github.com/Kaan60ozturk/localwebscanner.git
cd localwebscanner
npm install
npm start          # builds the UI and opens http://localhost:4777
```

For live development with hot-reload:

```bash
npm run dev        # Vite on :5173, API on :4777
```

## 🧠 How it works

```
 ┌── ping sweep ──┐     ┌── ARP table ──┐     ┌── OUI lookup ──┐
 │ probe every IP │ ──▶ │ IP → MAC map  │ ──▶ │ MAC → vendor   │
 │ in the subnet  │     │ (arp / ip)    │     │ (39k IEEE DB)  │
 └────────────────┘     └───────────────┘     └────────────────┘
          │                                            │
          ▼                                            ▼
   live SSE events ───────────────────────────▶  device memory (JSON)
   (radar + progress)                            first/last seen · trust
```

1. **Detect the subnet** from your active network interface (`os.networkInterfaces()`).
2. **Ping-sweep** every host in parallel using the system `ping` (no admin rights needed). This warms the OS **ARP cache**.
3. **Read the ARP table** (`arp -a` on Windows/macOS, `ip neigh` on Linux) — the real IP↔MAC list.
4. **Resolve the vendor** for each MAC from the bundled IEEE OUI registry.
5. **Fold into device memory** so EvRadar knows what's new, and **stream** it all to the radar over Server-Sent Events.

## ✨ Optional AI — and exactly what it can do

EvRadar works fully without AI. If you add your **own** API key in **Settings**, one extra button appears on a device: *Identify with AI*. That's the entire surface. The AI can only:

- Guess what a device likely is, from its **MAC / vendor / hostname / IP**.
- Add a short security note for something unexpected.

It **cannot** scan your network, read your files, or do anything else. When used, only those four fields for a single device are sent to the provider you chose. Nothing else leaves your machine, and the key is stored locally and never exposed to the browser.

## 🔒 Privacy

Your network is sensitive: it reveals what devices you own and when you're home. EvRadar is built so that data stays yours.

- All scan results and device memory live in `data/` **on your computer**.
- The server binds to your machine and speaks only to your LAN.
- No accounts, no analytics, no third-party requests — except the optional AI call you explicitly trigger.
- `data/store.json` and `data/settings.json` are git-ignored so you never accidentally commit your network.

## ⚙️ Configuration

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `4777` | Web/API port |
| `EVRADAR_NO_OPEN` | – | Set to `1` to stop the browser auto-opening |

Refresh the bundled vendor database from IEEE anytime:

```bash
npm run update-oui
```

## 🛠️ Tech stack

**Backend** Node.js · TypeScript · Express · Server-Sent Events · zero native dependencies (portable JSON store).
**Frontend** React · Vite · hand-rolled SVG/CSS radar & charts (a data-viz palette validated for color-blind safety in both themes).
**No database, no build toolchain to fight** — clone and run.

## 🗺️ Roadmap

- [x] Passive SSDP service discovery + holographic device shapes
- [x] Opt-in continuous monitoring + new-device notifications + activity history
- [ ] mDNS/Bonjour for even richer friendly names
- [ ] Per-device history graph (online/offline over time)
- [ ] Export the vendor DB updater to a GitHub Action

Contributions welcome — the OUI database, translations, and device-naming heuristics are especially easy first PRs.

## ❓ FAQ

**It only found 2 devices!** Some devices sleep and don't answer pings; scan again, or wake them. EvRadar still remembers everything it has seen.

**A device shows "Unknown vendor / Private MAC".** Modern phones randomise their MAC address for privacy, so there's no real vendor to look up. Rename it once and EvRadar remembers it.

**Do I need admin/root?** No. EvRadar uses the ordinary `ping` and `arp` commands that any user can run.

**Is my data sent anywhere?** No — unless you turn on the optional AI, which only ever sends one device's basic details to the provider you chose.

## 📄 License

MIT — see [LICENSE](LICENSE). Use it, learn from it, ship your own.

Built by **[Kaan Öztürk](https://github.com/Kaan60ozturk)**.

---

<h2 id="-türkçe">🇹🇷 Türkçe</h2>

### EvRadar nedir?

"**Wi-Fi'ıma kim bağlı?**" sorusu herkesin aklındadır ama kimse şüpheli bir telefon uygulamasına güvenmeden ya da anlamadığı modem paneline girmeden cevaplayamaz.

EvRadar bunu tek tıkla çözer. **Taramayı Başlat**'a bas; ağındaki her cihaz radara parlayan bir nokta olarak düşsün — telefonun, akıllı TV, robot süpürge ve şifreni tahmin eden komşu. **Daha önce hiç görülmemiş** bir cihaz kırmızı **YABANCI CİHAZ** alarmını çalıştırır.

Her şey kendi bilgisayarında çalışır. **Hesap yok, bulut yok, telemetri yok.** Ağ verin bilgisayarından asla çıkmaz — bir ağ aracının güvenilir olması için de tam olarak bu gerekir.

### ✨ Özellikler

- **🛰️ Canlı radar** — dönen animasyonlu radar; cihazlar keşfedildikçe blip olarak belirir.
- **🪩 Holografik cihaz kimliği** — EvRadar her cihazın *ne olduğunu* tahmin eder (telefon, TV, yazıcı, hoparlör, konsol, NAS…) ve onu yüzen cyan bir hologram olarak çizer; cihazların SSDP ile kendi yayınladığı servislerle zenginleştirir — hepsi pasif, hiçbir şey dinlenmez.
- **🚨 Yabancı cihaz alarmı** — EvRadar gördüğü her cihazı hatırlar; yepyeni bir tanesi kırmızı alarm çalar.
- **🟢 Sürekli izleme (opt-in)** — isteğe bağlı arka plan nabzı belirli aralıklarla tekrar tarar; uykudaki telefonları uyandıkça yakalar, her cihazın aktif saatlerini takip eder ve yeni bir cihaz katıldığı an tarayıcı bildirimi gönderebilir.
- **📊 Komuta merkezi paneli** — üretici dağılımı donut'ı, cihaz varlık zaman şeridi, canlı tarama kaydı ve sayaçlar.
- **🏷️ Cihazları adlandır ve güven ata** — "192.168.1.57"yi "Annemin iPad'i" yap ve güvenilir işaretle, bir daha alarm çalmasın.
- **🔍 Akıllı keşif** — paralel ping taraması + ARP tablosu + gömülü **39.000 üreticilik** IEEE OUI veritabanı.
- **🕵️ Özel MAC farkındalığı** — modern telefonlar MAC'ini gizlilik için rastgeleleştirir; EvRadar bunları yanlış tahmin etmek yerine dürüstçe etiketler.
- **🌓 Karanlık / aydınlık tema** ve **🌍 Türkçe / İngilizce** — anında geçiş, yeniden başlatınca hatırlanır.
- **✨ İsteğe bağlı AI (kendi anahtarın)** — OpenAI veya Anthropic anahtarı ekle, gizemli cihazların ne olduğunu tahmin etsin. Varsayılan kapalı; anahtar olmadan da tam çalışır.
- **🔒 %100 yerel** — diskte JSON depolama. Hiçbir şey yüklenmez.

### 🚀 Hızlı başlangıç

Bir kez [Node.js](https://nodejs.org) (LTS) kurman yeterli. Sonra:

**Kolay yol (terminal yok):**
1. Projeyi ZIP olarak indir ve klasöre çıkar.
2. **Windows:** **`Start-EvRadar.bat`** dosyasına çift tıkla. **macOS / Linux:** `./start-evradar.sh` çalıştır.
3. Tarayıcın EvRadar'ı açar. **Taramayı Başlat**'a bas. Hepsi bu.

İlk açılış her şeyi otomatik kurar (bir kez internet gerekir), sonra çevrimdışı çalışır.

**Geliştirici yolu:**
```bash
git clone https://github.com/Kaan60ozturk/localwebscanner.git
cd localwebscanner && npm install && npm start
```

### ✨ AI tam olarak ne yapabilir?

EvRadar AI olmadan tam çalışır. **Ayarlar**'a kendi anahtarını girersen bir cihazda tek bir buton belirir: *AI ile tanı*. AI yalnızca cihazın **MAC / üretici / isim / IP** bilgisinden ne olduğunu tahmin eder ve kısa bir güvenlik notu ekler. Başka hiçbir şey yapamaz — ağını taramaz, dosyalarına erişmez. Kullanıldığında sadece o dört bilgi seçtiğin sağlayıcıya gider; anahtar yerelde saklanır, tarayıcıya asla verilmez.

### 🔒 Gizlilik

Tüm tarama sonuçları ve cihaz hafızası bilgisayarındaki `data/` klasöründe durur. Hesap, analitik, üçüncü taraf isteği yoktur — senin bizzat tetiklediğin isteğe bağlı AI çağrısı hariç.

### 📄 Lisans

MIT — [LICENSE](LICENSE) dosyasına bak.
