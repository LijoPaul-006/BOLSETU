# BOLSETU (बोलसेतु)

> **"Your business. Your language. Just speak."**  
> *A production-minded, voice-first kirana ledger designed for Indian retail shopkeepers.*

---

## 🌟 Executive Summary

**BOLSETU** is an AI-powered conversational voice ledger built for Indian *kirana* shopkeepers and micro-merchants. In India's fast-moving retail ecosystem, shopkeepers juggle inventory, customers, and credit (*udhaar*) all at once. Written paper ledgers (*bahi-khata*) lead to forgotten balances, delayed collections, and lost revenue.

BOLSETU allows shopkeepers to effortlessly record customer credit sales, log repayments, and query outstanding balances simply by speaking naturally in **Hindi**, **English**, or **Kannada**.

---

## 🚀 Key Highlights & Capabilities

1. **Voice-First Kirana Workflow (Web Speech & SpeechSynthesis API)**
   - Language-specific locale settings: **English (`en-IN`)**, **Hindi (`hi-IN`)**, and **Kannada (`kn-IN`)**.
   - Signature Soundbox-style acoustic chime before speaking, mimicking BharatPe/Paytm Soundboxes.
   - Interactive recording waveform with soft mint and deep forest green accents.
   - Editable transcript input with keyboard/text fallback.

2. **Provider-Independent Intent Extraction Architecture**
   - Cloud-native **Supabase Edge Function** (`supabase/functions/intent-extractor/index.ts`) with Gemini 1.5 Flash AI integration.
   - Guaranteed **Deterministic Demo Parser** supporting realistic Indic phrases, Indic numbers, and grocery items (e.g. *chawal*, *akki*, *cheeni*, *tel*, *dal*, *atta*, *soap*, *milk*).
   - Zero hallucination on finances: All balance answers are derived strictly from database records.

3. **Multi-Step Transaction Safeguards & Validation**
   - Verification of customer existence and automated new customer onboarding.
   - Ambiguous customer name detection (e.g., distinguishing between multiple customers).
   - Positive amount validation.
   - **Negative Balance Prevention**: Alerts if a customer's repayment exceeds their pending balance.
   - **Double-Submission Prevention**: Debounce and hash-based transaction deduplication.
   - **Mandatory Confirmation Card**: Prevents phantom database writes until the merchant verifies and confirms.

4. **Production Database & Dual-Mode Architecture**
   - **Cloud Supabase PostgreSQL** schema with Row Level Security (RLS) policies, indexes, and stored functions (`get_customer_balance`, `get_dashboard_summary`).
   - **Offline / Demo Repository Mode**: Automatically functions out of the box with zero external configuration using persistent storage and sample Kirana data.

---

## 🎨 Visual Design System

Designed specifically for Indian merchants following modern fintech standards:

| Element | Specification | Hex / Asset |
|---|---|---|
| **Primary Colour** | Deep Forest Green | `#145C45` |
| **Accent Colour** | Soft Mint | `#DDEEE4` |
| **Background** | Warm Off-White | `#F8F7F2` |
| **Card Background**| Pure White | `#FFFFFF` |
| **Text Colour** | Dark Charcoal | `#202722` |
| **Typography** | Inter / Clean Sans-Serif | Clean Indic & Latin glyphs |
| **Hero Element** | Elevated Primary Mic | Center Floating Navigation |

---

## 🗄️ Database Architecture

The PostgreSQL schema is structured across three core entities with strict Row Level Security (RLS):

```mermaid
erDiagram
    PROFILES ||--o{ CUSTOMERS : owns
    PROFILES ||--o{ TRANSACTIONS : owns
    CUSTOMERS ||--o{ TRANSACTIONS : associates

    PROFILES {
        uuid id PK
        string full_name
        string shop_name
        string preferred_language
        timestamp created_at
    }

    CUSTOMERS {
        uuid id PK
        uuid user_id FK
        string name
        string phone
        timestamp created_at
    }

    TRANSACTIONS {
        uuid id PK
        uuid user_id FK
        uuid customer_id FK
        string transaction_type "credit_sale | repayment"
        numeric amount "amount > 0"
        string description
        numeric quantity
        string unit
        timestamp created_at
    }
```

### Authoritative Calculation Rule
$$\text{Outstanding Balance} = \sum (\text{Credit Sales}) - \sum (\text{Repayments})$$

Financial values are never trusted from client-side calculations; they are calculated via backend database queries and PostgreSQL stored functions (`get_customer_balance`).

---

## 📦 Project Structure

```
BOLSETU/
├── index.html                   # HTML entry point with Indic fonts
├── package.json                 # Project dependencies & scripts
├── tailwind.config.js           # Custom fintech palette & animations
├── vite.config.ts               # Vite configuration
├── scripts/
│   └── verify-workflows.ts      # Automated acceptance test suite
├── supabase/
│   ├── migrations/
│   │   └── 20261128000000_init_bolsetu_schema.sql # PostgreSQL schema & RLS
│   └── functions/
│       └── intent-extractor/    # Supabase Edge Function for AI extraction
└── src/
    ├── types/                   # TypeScript interfaces & types
    ├── data/
    │   └── demoData.ts          # Sample shop, 10 customers, 15+ transactions
    ├── services/
    │   ├── supabaseClient.ts    # Supabase client initializer
    │   ├── dataService.ts       # Unified data repository (Supabase + Demo)
    │   ├── intentParserService.ts # Intent extraction & validation engine
    │   └── speechSynthesisService.ts # Web SpeechSynthesis & Soundbox chimes
    ├── hooks/
    │   └── useSpeechRecognition.ts # Browser Web Speech hook
    ├── components/
    │   ├── common/              # Header, BottomNav, Modals
    │   ├── voice/               # Microphone, Waveform, Assistant Section
    │   ├── dashboard/           # Metrics, Recent transactions, Voice card
    │   ├── customers/           # Search, Statement drawer, WhatsApp reminder
    │   └── transactions/        # Full ledger, Filter & Search
    ├── App.tsx                  # Root application view
    └── main.tsx                 # React entry point
```

---

## 🧪 Acceptance Test Verification

The exact Build for Bharat acceptance test has been implemented and verified:

1. **Language Selection**: Select **English (`en-IN`)**.
2. **Spoken Voice**: Tap the microphone and say:
   > *"Raju took two kilos of rice worth 120 rupees on credit."*
3. **Speech Recognition**: The transcript is captured in real time and displayed with an edit option.
4. **Intent Extraction**:
   ```json
   {
     "intent": "credit_sale",
     "customer_name": "Raju",
     "description": "Rice",
     "quantity": 2,
     "unit": "kg",
     "amount": 120,
     "currency": "INR",
     "language": "en-IN",
     "confidence": 0.95
   }
   ```
5. **Confirmation Preview**: Displays customer (*Raju*), product (*Rice*), quantity (*2 kg*), amount (*₹120*), and prompts:
   > *"Raju purchased Rice worth ₹120 on credit. Should I save this transaction?"*
6. **Transaction Execution**: Click **"Confirm Transaction"**.
7. **Database Update**: Raju's starting balance was ₹100 (₹200 initial credit minus ₹100 repayment). Adding ₹120 updates his outstanding balance to **₹220**.
8. **Spoken Query**: Ask:
   > *"How much does Raju owe me?"*
9. **Authoritative Response**: Database calculates ₹220 and announces:
   > *"Raju owes you 220 rupees."*
10. **Persistence**: Refreshing the browser preserves the transaction and balance.

### Multi-lingual Support
- **Hindi (`hi-IN`)**:
  - Credit: *"राजू ने 120 रुपये का दो किलो चावल उधार लिया"*
  - Query: *"राजू का कितना उधार बाकी है?"*
  - Spoken Output: *"राजू का कुल बाकी उधार 220 रुपये है।"*
- **Kannada (`kn-IN`)**:
  - Credit: *"ರಾಜು 120 ರೂಪಾಯಿ ಅಕ್ಕಿ ಸಾಲ ತಗೊಂಡಿದ್ದಾರೆ"*
  - Query: *"ರಾಜು ಬಾಕಿ ಎಷ್ಟು?"*
  - Spoken Output: *"ರಾಜು ಅವರ ಒಟ್ಟು ಬಾಕಿ 220 ರೂಪಾಯಿ ಇದೆ."*

---

## 🛠️ Getting Started

### Prerequisites
- Node.js (v18+)
- npm or yarn

### Installation
```bash
# Clone the repository
git clone https://github.com/LijoPaul-006/BOLSETU.git
cd BOLSETU

# Install dependencies
npm install

# Start development server
npm run dev
```

The app will be accessible at `http://localhost:5173`.

### Running Verification Tests
```bash
# Execute automated acceptance suite
npm run build
npx vite build --ssr scripts/verify-workflows.ts --outDir dist-test && node dist-test/verify-workflows.js
```

---

## ⚡ Supabase Setup (Optional for Live Production)

1. Create a project at [Supabase](https://supabase.com).
2. Navigate to the **SQL Editor** in the Supabase Dashboard.
3. Paste the contents of `supabase/migrations/20261128000000_init_bolsetu_schema.sql` and run it.
4. Copy your **Project URL** and **Anon Key** from Project Settings > API.
5. Create a `.env` file in the project root:
   ```env
   VITE_SUPABASE_URL=https://your-project.supabase.co
   VITE_SUPABASE_ANON_KEY=your-anon-key
   ```
6. Deploy the Edge Function:
   ```bash
   supabase functions deploy intent-extractor --no-verify-jwt
   supabase secrets set GEMINI_API_KEY=your-gemini-key
   ```
7. Restart the dev server (`npm run dev`). The status badge in the header will display **"Supabase"** in green.

---

## ⚖️ License
Released under the [MIT License](LICENSE). Built for Bharat.
