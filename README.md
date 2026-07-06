# AgentGuard (ShieldMCP) 🛡️

AI Agent Security Proxy & Tool Execution Guardrail  
*AI Ajan Güvenlik Proxy'si ve Araç Çalıştırma Güvenlik Duvarı*

---

## 🇹🇷 TÜRKÇE DETAYLI KILAVUZ

### 1. Giriş ve Ne İşe Yarar?
Yapay zeka ajanları (Claude Desktop, Cursor, AutoGPT vb.) işletim sisteminizle etkileşime girmek, dosyaları okumak/yazmak ve terminal komutlarını çalıştırmak için **Model Context Protocol (MCP)** sunucularını kullanır. Ancak bu entegrasyonlar ciddi güvenlik risklerini beraberinde getirir:
*   **Prompt Injection Saldırıları**: Ajanların okuduğu harici bir dökümandaki gizli talimatlar, ajanları sistem dosyalarınızı silmeye (`rm -rf`) veya hassas şifrelerinizi dışarı sızdırmaya ikna edebilir.
*   **Kontrolsüz Komut Yürütme**: Ajanlar, kod geliştirirken farkında olmadan veya hata yaparak yanlış dizinlerde zararlı komutlar çalıştırabilir.
*   **Hassas Veri İhlali**: Ajanlar, projenizde bulunan `.env`, API anahtarları veya SSH anahtarları gibi kritik dosyaları kontrolsüzce okuyup dış sunuculara gönderebilir.

**AgentGuard (ShieldMCP)**, AI istemciniz ile yerel sisteminiz (MCP sunucuları) arasına konumlanan akıllı bir **güvenlik geçididir (gateway)**. Ajanın çalıştırmak istediği tüm kritik araç isteklerini havada yakalar, dondurur ve web paneli üzerinden sizin onayınıza sunar.

---

### 2. Sağladığı Faydalar ve Avantajlar
*   **Mutlak Güvenlik ve Kontrol**: Siteden onay vermediğiniz sürece, ajan bilgisayarınızda tek bir zararlı komut dahi çalıştıramaz.
*   **Dinamik Parametre Düzenleme (Sanitizasyon)**: Ajanın tehlikeli bir dizine yazmak istediğini fark ederseniz, işlemi tamamen engellemek yerine parametreleri düzenleyip (örneğin dosya yolunu güvenli bir klasöre yönlendirip) çalışmasına izin verebilirsiniz.
*   **AI Destekli Risk Değerlendirmesi**: Gemini API entegrasyonu sayesinde, ajanın komutlarının ardındaki niyet siber güvenlik kuralları çerçevesinde analiz edilir ve size Türkçe/İngilizce risk raporu sunulur.
*   **Fail-Open Tasarım**: Güvenlik paneli/sunucusu kapalı olsa dahi proxy otomatik olarak "Güvenli Açık" moduna geçer. Böylece çalışmanız veya editör seansınız asla kesintiye uğramaz.
*   **Görsel ve Fütüristik Denetim**: Web arayüzü sayesinde tüm araç çağrılarını canlı bir akış olarak izleyebilir, oturum istatistiklerini ve detaylı JSON verilerini takip edebilirsiniz.

---

### 3. Çalışma Mantığı (Teknik Mimari)
1.  **AI İstemcisi (Claude / Cursor)** bir araç çağırma isteği (`tools/call`) gönderir.
2.  **`proxy.js`**, bu isteği standart girdi (stdin) üzerinden yakalar ve asıl MCP sunucusuna göndermeden askıya alır.
3.  Proxy, isteği HTTP üzerinden yerel **`server.js`** (port 8765) sunucusuna raporlar.
4.  Sunucu, risk analizi yaparak isteği WebSockets üzerinden **Tarayıcı Dashboard'una** (port 3000) iletir.
5.  Kullanıcı kararına göre (Onayla / Engelle / Düzenle), HTTP yanıtı serbest bırakılır ve proxy işlemi ya hedefe iletir ya da ajana hata döner.

---

### 4. Kurulum ve Detaylı Çalıştırma Adımları

#### Adım 1: Bağımlılıkların Yüklenmesi
Projeyi bilgisayarınıza indirdikten sonra, terminal üzerinden proje klasörünün içine girin ve gerekli Node.js kütüphanelerini kurun:
```bash
cd /yol/to/agentguard
npm install
```
*Bu komut, Express (HTTP sunucusu için), WS (WebSocket iletişimi için), Lucide-React (arayüz ikonları için) ve diğer gerekli paketleri yükler.*

#### Adım 2: Yapay Zeka (AI) Risk Analizini Etkinleştirme (İsteğe Bağlı)
Projenin ana dizininde `.env` isimli bir dosya oluşturun ve Gemini API anahtarınızı girin:
1. Ana dizindeki şablon dosyayı kopyalayın:
   ```bash
   cp .env.example .env
   ```
2. `.env` dosyasını bir metin editörüyle açın ve anahtarınızı tanımlayın:
   ```env
   GEMINI_API_KEY=AIzaSySizinGerçekAPIKeyiniz
   ```
*Eğer API anahtarı tanımlamazsanız, sistem otomatik olarak arka planda kodlanmış yerel kurallar motorunu (Heuristics Engine) çalıştırır ve temel düzeyde güvenlik taraması yapmaya devam eder.*

#### Adım 3: Güvenlik Sunucusunu Başlatma
AI isteklerini yakalayacak ve web paneliyle iletişimi sağlayacak arka plan sunucusunu başlatın:
```bash
npm run server
```
*Başarılı çalıştırıldığında terminalde şu çıktıyı görmelisiniz:*
`AgentGuard HTTP & WebSocket Server running on http://localhost:8765`

#### Adım 4: Yönetim Panelini (Dashboard) Başlatma
Kullanıcı arayüzünü (React frontend) ayağa kaldırmak için yeni bir terminal penceresi açın ve şu komutu çalıştırın:
```bash
npm run dev
```
*Geliştirici sunucusu başladıktan sonra tarayıcınızda otomatik olarak veya manuel olarak **`http://localhost:3000`** adresine gidin. Arayüzün sağ üst köşesindeki buton ile dil tercihini **TR / EN** olarak değiştirebilirsiniz.*

---

### 5. Entegrasyon Kurmadan Test Simülasyonu
Claude veya başka bir editör entegrasyonu yapmadan önce, projenin araya girme yeteneklerini test etmek için ana dizinde bulunan simülatör scriptlerini çalıştırabilirsiniz. 

*(Sunucu `npm run server` ve web paneli `npm run dev` açıkken yeni bir terminalde çalıştırın):*

*   **Senaryo 1: Düşük Risk & Otomatik Onay Testi**
    ```bash
    node test-client-safe.js
    ```
    *Ajan zararsız bir okuma işlemi yapar. Sistem %5 risk skoru verir ve arayüzde onay istemeden arka planda otomatik onaylayıp komutu çalıştırır.*

*   **Senaryo 2: Orta Risk & Manuel Onay Modalı Testi**
    ```bash
    node test-client-medium.js
    ```
    *Ajan sıradan bir yazma işlemi başlatır. Sistem %45 risk skoru verir ve arayüzde sarı renkli onay ekranı açar.*

*   **Senaryo 3: Yüksek Risk & Kritik Müdahale Testi**
    ```bash
    node test-client.js
    ```
    *Ajan SSH anahtarlarına erişmeye çalışır. Sistem %90 risk skoru verir, arayüzde kırmızı renkli kritik uyarı modalı açar. İsteği engelleyip (Block) terminaldeki tepkisini görebilirsiniz.*

---

### 6. Claude Desktop Entegrasyonu
Claude Desktop uygulamasındaki araçları güvenli hale getirmek için `claude_desktop_config.json` dosyasını açın (Genelde `~/.config/Claude/claude_desktop_config.json` yolundadır) ve hedef sunucularınızı `proxy.js` ile sarmalayın:

> ⚠️ **Önemli**: Aşağıdaki konfigürasyonda yer alan `/yol/to/` kısımlarını, ilgili dosyaların bilgisayarınızdaki **gerçek mutlak (absolute) yolları** ile değiştirmelisiniz.

```json
{
  "mcpServers": {
    "secure-filesystem": {
      "command": "node",
      "args": [
        "/yol/to/agentguard/proxy.js",
        "--target",
        "node",
        "/yol/to/mcp-server-filesystem/dist/index.js",
        "/izin/verilen/klasor/yolu"
      ]
    }
  }
}
```
*Yukarıdaki örnekte `proxy.js` dosyası süzgeç görevi görür. Claude Desktop dosya sistemine erişmeye çalıştığında istek önce bizim kontrol panelimize düşer, siz onay verirseniz gerçek sunucuya iletilir.*

---
---

## 🇬🇧 ENGLISH DETAILED GUIDE

### 1. Introduction & Purpose
AI Agents (such as Claude Desktop, Cursor, and AutoGPT) leverage **Model Context Protocol (MCP)** servers to read/write files and execute command-line utilities. However, this level of access poses massive security concerns:
*   **Prompt Injection Vulnerabilities**: Malicious instructions embedded in files read by the agent can hijack its behavior, forcing it to delete files (`rm -rf`) or leak env variables.
*   **Unintended Script Execution**: The agent might inadvertently execute buggy or harmful scripts in active workspace folders.
*   **Credential Harvesting**: Untrusted agents could scan for secrets like `.env`, SSH keys, or AWS tokens and transfer them externally.

**AgentGuard (ShieldMCP)** acts as a smart **security gateway** between your AI client and local MCP servers. It intercepts, pauses, and prompts for manual approval on a web dashboard before any hazardous operation executes.

---

### 2. Benefits & Features
*   **Zero-Trust Execution**: No command executes on your host environment until you explicitly hit "Approve".
*   **On-the-Fly Sanitization**: Edit command arguments directly from the popup modal (e.g. redirecting a file path to a safe sandbox) rather than blocking the agent completely.
*   **AI Risk Assessment**: Integrated Gemini API scoring analyzes agent intent and provides risk explanations.
*   **Fail-Open Resiliency**: If the web dashboard or server is offline, the proxy falls back to passing commands, keeping active IDE sessions stable.
*   **Futuristic HUD & Logs**: Web dashboard displaying real-time metrics, active session graphs, and raw JSON inspectors.

---

### 3. Under the Hood (Architecture)
1.  **AI Client (Claude / Cursor)** fires a `tools/call` request.
2.  **`proxy.js`** captures it via stdin, preventing it from reaching the target server.
3.  The proxy sends a POST query to the local **`server.js`** (port 8765).
4.  The server scores the threat and relays the alert to the **Vite Dashboard** (port 3000) via WebSockets.
5.  Once the user selects Allow / Block / Edit, the proxy forwards the decision to the target server or returns a JSON-RPC error.

---

### 4. Setup & Running Instructions

#### Step 1: Install Node Dependencies
Go to your project directory in your terminal and install packages:
```bash
cd /path/to/agentguard
npm install
```
*This downloads Express, WS (WebSockets), Lucide-React, and other required packages.*

#### Step 2: Configure Environment Variables (Optional)
Create a `.env` file in the root directory to activate Gemini AI scoring:
1. Copy the example template:
   ```bash
   cp .env.example .env
   ```
2. Open `.env` in a text editor and add your key:
   ```env
   GEMINI_API_KEY=AIzaSyYourActualGeminiKeyHere
   ```
*If no API key is provided, the application runs on built-in security heuristics fallback rules.*

#### Step 3: Run the Backend Security Server
Start the communication server to capture AI actions:
```bash
npm run server
```
*Expected terminal output:*
`AgentGuard HTTP & WebSocket Server running on http://localhost:8765`

#### Step 4: Run the Web Dashboard
Open a new terminal window, navigate to the project folder, and start the React app:
```bash
npm run dev
```
*Access the panel via **`http://localhost:3000`**. Switch languages easily (**TR / EN**) in the top header.*

---

### 5. Running Testing Simulations (No Integration Required)
Before configuring Claude or Cursor, you can simulate AI agent requests using the built-in emulator scripts to test the intercept gateway.

*(Run in a new terminal while both backend server and dashboard are active):*

*   **Scenario 1: Low Risk & Auto-Approval Test**
    ```bash
    node test-client-safe.js
    ```
    *The agent requests a safe read operation. Evaluated at 5% risk, it is auto-approved silently and executes immediately.*

*   **Scenario 2: Medium Risk & Manual Popup Test**
    ```bash
    node test-client-medium.js
    ```
    *The agent initiates a standard file write. Evaluated at 45% risk, it opens a yellow warning modal on the dashboard.*

*   **Scenario 3: High Risk & Action Required Interception**
    ```bash
    node test-client.js
    ```
    *The agent attempts to access SSH directories. Evaluated at 90% risk, it opens a red alert modal. You can block or modify parameters to observe client-side behavior.*

---

### 6. Claude Desktop Integration Example
Open your local `claude_desktop_config.json` and prefix your servers with the `proxy.js` target wrapper:

> ⚠️ **Important**: Replace all `/path/to/` placeholders below with the **actual absolute paths** to the files on your operating system.

```json
{
  "mcpServers": {
    "secure-filesystem": {
      "command": "node",
      "args": [
        "/path/to/agentguard/proxy.js",
        "--target",
        "node",
        "/path/to/mcp-server-filesystem/dist/index.js",
        "/path/to/allowed/directory"
      ]
    }
  }
}
```
*In this configuration, `proxy.js` acts as a security filter. When Claude attempts to access files, the request is paused and sent to your dashboard for approval first.*
