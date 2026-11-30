# BOLSETU (बोलसेतु)

> **"Your business. Your language. Just speak."**  
> *A production-grade, voice-first kirana ledger application built for Indian retail merchants.*  
> **Build for Bharat — Round 2 Official Submission**

---

## 🌟 Executive Summary

In India's fast-moving retail ecosystem, over 12 million *kirana* shopkeepers manage inventory, customer relationships, and customer credit (*udhaar*) simultaneously. Traditional paper ledgers (*bahi-khata*) are prone to physical damage, mathematical errors, forgotten credit balances, and slow collections. Existing digital ledger apps often require tedious manual typing, Latin keyboard navigation, and complex category menus that alienate busy shopkeepers.

**BOLSETU** transforms credit ledger management into natural voice conversations. Shopkeepers simply tap the microphone and speak naturally in **Hindi (`hi-IN`)**, **English (`en-IN`)**, or **Kannada (`kn-IN`)**. BOLSETU transcribes the speech in real time, normalizes Indic numerals (Devanagari and Kannada digits), matches customers across scripts, extracts financial intents, renders an interactive confirmation card, and securely commits transactions to Supabase PostgreSQL with instant spoken feedback.

---

## 🎯 Core Features & Capabilities

1. **Multilingual Indic Voice Pipeline (Hindi, English, Kannada)**
   - Supports natural spoken kirana phrases across English, Hindi, and Kannada.
   - Dual-engine architecture: Dedicated server-side Supabase Edge Function (`indic-asr` Version 7) powered by Google AI Studio Gemini Flash models with Web Speech API fallback.
   - **Indic Numeral Normalization**: Seamlessly converts Devanagari numerals (`०-९`) and Kannada numerals (`೦-೯`, e.g. `೧೨೦`) to standard Arabic digits (`0-9`) before amount parsing.
   - **Cross-Script Transliteration**: Automatically maps Devanagari (`'राजू'`, `'राजु'`) and Kannada (`'ರಾಜು'`) customer names to their authoritative ledger records.

2. **Mandatory Financial Confirmation & Safeguards**
   - **Zero Silent Commits**: Financial transactions are never committed without the shopkeeper explicitly reviewing the Confirmation Card and tapping **`Confirm Transaction`**.
   - **Negative / Excess Balance Protection**: Database triggers and client validation reject repayments that exceed a customer's outstanding credit balance (Scenario E).
   - **Rapid Duplicate Submission Protection**: UI button state transitions and hash-based deduplication prevent accidental double-clicks or repeated submissions within 5 seconds.
   - **Natural Language Balance Queries**: Queries such as *"How much does Raju owe me?"* or *"ರಾಜು ಎಷ್ಟು ಹಣ ಕೊಡಬೇಕು?"* retrieve authoritative ledger balances without mutating database records.

3. **Production PostgreSQL Architecture & Row Level Security (RLS)**
   - Multi-tenant architecture isolating shopkeeper customer ledgers via `auth.uid() = user_id`.
   - Immutable transaction ledger: customer balances are derived dynamically via `customer_balances` view and stored procedure `get_customer_balance`.
   - Database trigger `trg_validate_transaction` enforces financial integrity directly at the database level.

4. **Fintech Design System & Soundbox Audio Confirmation**
   - Designed strictly according to Indian kirana store ergonomic constraints:
     - Primary Colour: Deep Forest Green (`#145C45`)
     - Background: Warm Off-White (`#F8F7F2`)
     - Accent: Soft Mint (`#DDEEE4`)
   - Spoken confirmations generated via browser `SpeechSynthesis` mimicking modern Soundbox audio receipts.
   - First-time shopkeeper onboarding guide and dedicated **Demo Shopkeeper Mode**.

---

## 🏗️ Technical Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                            BOLSETU CLIENT (React + Vite)                    │
│                                                                             │
│  ┌──────────────────────┐  ┌───────────────────────┐  ┌──────────────────┐  │
│  │ VoiceAssistantSection│  │  bhashiniProvider.ts  │  │ intentParserSvc  │  │
│  │ (Waveform & Mic UI)  │  │ (MediaRecorder Audio) │  │(Indic Norm & AI) │  │
│  └──────────┬───────────┘  └──────────┬────────────┘  └────────┬─────────┘  │
└─────────────┼─────────────────────────┼────────────────────────┼────────────┘
              │                         │ Audio Base64 (WAV)     │
              │                         ▼ (JWT Authenticated)    │
┌─────────────┼──────────────────────────────────────────────────┼────────────┐
│             │              SUPABASE CLOUD INFRASTRUCTURE       │            │
│             │                                                  │            │
│             │    ┌────────────────────────────────────────┐    │            │
│             │    │ Edge Function: indic-asr (Version 7)   │    │            │
│             │    │ • Request validation (< 50B, language) │    │            │
│             │    │ • 15s AbortController timeout          │    │            │
│             │    │ • Dynamic Google AI Studio Discovery   │    │            │
│             │    └───────────────────┬────────────────────┘    │            │
│             │                        │ Transcribe Audio        │            │
│             │                        ▼                         │            │
│             │    ┌────────────────────────────────────────┐    │            │
│             │    │ Google AI Studio (Gemini Flash Models) │    │            │
│             │    └────────────────────────────────────────┘    │            │
│             │                                                  │            │
│             ▼ REST API (Signed JWT)                            ▼            │
│  ┌───────────────────────────────────────────────────────────────────────┐  │
│  │                       SUPABASE POSTGRESQL DATABASE                    │  │
│  │  • profiles (Shopkeeper auth)                                         │  │
│  │  • customers (RLS: auth.uid() = user_id)                              │  │
│  │  • transactions (RLS: auth.uid() = user_id)                           │  │
│  │  • customer_balances (security_invoker = true view)                   │  │
│  │  • trg_validate_transaction (repayment balance check)                 │  │
│  │  • trg_prevent_duplicate_transaction (5-second deduplication)        │  │
│  └───────────────────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## 📊 Authoritative Accounting Model

$$\text{Outstanding Balance} = \sum (\text{Credit Sales}) - \sum (\text{Repayments})$$

Financial values are never calculated by unverified client state. Balances are derived directly from the immutable transaction ledger in PostgreSQL using stored procedures.

---

## 🎬 3-Minute Demonstration Video Script

### Part 1: Problem & Vision (0:00 - 0:40)
- **Visual:** Camera on messy paper bahi-khata notebooks and noisy kirana shop counter.
- **Narrator:** *"Every day, India's 12 million kirana store owners lose countless hours and revenue tracking customer udhaar on paper. Manual typing apps don't work when hands are busy packing groceries. Introducing BOLSETU: Your business. Your language. Just speak."*

### Part 2: English Credit Sale (0:40 - 1:20)
- **Visual:** Shopkeeper taps the prominent green microphone button on BOLSETU.
- **Shopkeeper speaks:** *"Raju took two kilos of rice worth 120 rupees on credit."*
- **Visual:** Real-time waveform animates. Within 1.5 seconds, the Confirmation Card renders: Customer: Raju, Credit Sale, ₹120, Rice, 2 kg.
- **Action:** Shopkeeper taps "Confirm Transaction". Confetti bursts, and the app announces: *"Recorded credit sale of 120 rupees for Raju successfully."*
- **Visual:** Raju's balance instantly reflects ₹120 on the dashboard.

### Part 3: Hindi Repayment (1:20 - 2:00)
- **Visual:** Shopkeeper switches or speaks in Hindi.
- **Shopkeeper speaks:** *"राजू ने आज मुझे पचास रुपये वापस दिए।"*
- **Visual:** Transcript appears in Devanagari. Intent is recognized as Repayment (Jama) of ₹50.
- **Action:** Tap "Confirm Transaction".
- **Audio Voice:** *"Raju से 50 रुपये की जमा राशि दर्ज हो गई। बाकी उधार 70 रुपये है।"*
- **Visual:** Authoritative balance automatically drops from ₹120 to ₹70.

### Part 4: Kannada Natural Language Balance Query (2:00 - 2:40)
- **Visual:** Shopkeeper asks a balance question in Kannada.
- **Shopkeeper speaks:** *"ರಾಜು ಎಷ್ಟು ಹಣ ಕೊಡಬೇಕು?"*
- **Visual:** Assistant matches Raju and displays the Customer Statement card showing ₹70. Zero financial mutation occurs.
- **Audio Voice:** *"Raju ಅವರ ಒಟ್ಟು ಬಾಕಿ 70 ರೂಪಾಯಿ ಇದೆ."*

### Part 5: Financial Security & Architecture (2:40 - 3:00)
- **Visual:** Show Row Level Security isolation, offline fallback resilience, and the zero-secret frontend bundle.
- **Narrator:** *"Backed by Supabase PostgreSQL, edge-computed AI, and multi-tenant security, BOLSETU bridges tradition and technology for Bharat."*

---

## 🐳 One-Command Docker Deployment (Build for Bharat Specification)

BOLSETU adheres strictly to the **Build for Bharat Round 2** evaluation requirements. Evaluators can launch the complete, self-contained application using Docker Compose with **one command and zero API keys**:

```bash
# 1. Clone the repository
git clone https://github.com/LijoPaul-006/BOLSETU.git
cd BOLSETU

# 2. Build and launch with Docker Compose
docker compose up --build
```

- **Application URL:** Open [http://localhost:3000](http://localhost:3000) in your browser.
- **Port:** Serves on port **3000** (`3000:3000`).
- **Zero API Keys Required:** BOLSETU automatically initializes in **Offline / Evaluator Demo Mode** using local persistent storage. Sample customers (Raju, Priya Sharma, Suresh Kumar, Anita Devi, Vikram Singh), deterministic transaction parsing (English, Hindi, Kannada), confirmation workflows, and ledger accounting are 100% operational without needing any `.env` file or external API credentials.
- **Restart Persistence:** Stopping and restarting the container (`docker compose stop` && `docker compose start`) safely preserves customer ledger records.

---

## 🚀 Local Development (Non-Docker)

### Prerequisites
- Node.js (v18+)
- npm or yarn

### Quick Start (Standalone / Demo Mode)
BOLSETU is designed to work immediately out of the box with zero configuration:
```bash
# Clone repository
git clone https://github.com/LijoPaul-006/BOLSETU.git
cd BOLSETU

# Install dependencies
npm install

# Start local Vite dev server
npm run dev
```
Open `http://localhost:5173` or `http://127.0.0.1:5175`.

### Live Supabase Backend Configuration
To connect to your own Supabase project:
1. Create a Supabase project at [supabase.com](https://supabase.com).
2. Execute the migration script located at `supabase/migrations/20261128000000_init_bolsetu_schema.sql` in the Supabase SQL Editor.
3. Configure your `.env` file:
   ```env
   VITE_SUPABASE_URL=https://your-project.supabase.co
   VITE_SUPABASE_ANON_KEY=your-anon-key
   ```
4. Deploy the speech Edge Function:
   ```bash
   supabase functions deploy indic-asr
   supabase secrets set GEMINI_API_KEY=your-gemini-api-key
   ```
5. Restart Vite dev server (`npm run dev`). The status badge in the header will display **"Supabase"** in green.

---

## 🧪 Automated Testing & Verification

Run the comprehensive unit, integration, and security test suites:
```bash
# Run all automated test suites via Vitest
npm test

# Type-check and production build
npm run build
```
**Test Coverage:**
- Indic numeral normalization (`०-९`, `೦-೯` $\rightarrow$ `0-9`).
- Cross-script customer name transliteration (`राजू`, `ರಾಜು` $\rightarrow$ `Raju`).
- English, Hindi, and Kannada audio waveform transcriptions via `indic-asr` v7.
- Repayment validation preventing excess payments (Scenario E).
- Row Level Security (RLS) cross-tenant data isolation.
- Zero client-side credential exposure check.

---

## 🗺️ Technical Limitations & Future Roadmap

### Current Limitations
1. **Microphone Hardware in Headless Browsers**: Headless testing environments require audio routing through `AudioContext` or `--use-file-for-fake-audio-capture`.
2. **Ambient Kirana Noise**: Severe background street noise can degrade transcription accuracy; the editable transcript fallback ensures zero merchant disruption.

### Future Roadmap
1. **Dedicated Soundbox IoT Hardware**: Firmware SDK integration to push transaction confirmations to physical counter Soundbox hardware via MQTT/WebSockets.
2. **Automated WhatsApp Payment Links**: One-tap payment reminder links via UPI / WhatsApp Business API.
3. **Voice Biometrics**: Voice-print authentication for shopkeepers to eliminate password entry entirely.
4. **Offline Edge Model Deployment**: On-device quantized Indic Whisper models for 100% offline edge execution.

---

## ⚖️ License
Released under the [MIT License](LICENSE). Built for Bharat.
