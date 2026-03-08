# 🔍 AEO Brand Visibility Tracker

> **Automatically measure how visible your brand is in AI-generated search responses — and exactly why competitors rank above you.**

Built for marketing agencies, AEO consultants, and growth teams who need to track brand share-of-voice in AI answers at scale.

---

## 🧠 What Problem This Solves

When someone asks ChatGPT, Perplexity, or Google AI Overviews *"best storage unit near me"* or *"top personal injury lawyers in [city]"* — your brand either shows up or it doesn't.

Traditional SEO tools don't track this. This workflow does.

You provide a brand name + a list of natural-language queries. The pipeline runs each query through OpenAI's live web search, extracts every brand mentioned, calculates your visibility score, and delivers a competitor gap analysis — all automatically logged to Google Sheets.

---

## ⚙️ How It Works

```mermaid
flowchart TD
    A["🟢 Trigger\nBrand + Query Array"] --> B["Split Out\nOne item per query"]
    B --> C["OpenAI Web Search API\nLive results per query"]
    C --> D["Extract Text + Sources\nParse API response"]
    D --> E["🤖 Brand Mention Extractor\nLLM finds all brands + position"]
    D --> F["🤖 Competitor Analysis\nLLM writes strategic narrative"]
    D --> G["Raw Text\nPassed to Merge"]
    B --> H["Brand & Query Metadata\nPassed to Merge"]
    E --> I["Merge Node\n4 inputs combined"]
    F --> I
    G --> I
    H --> I
    I --> J["Combine + Add Date\nClean unified row"]
    J --> K["📊 Google Sheets — Results Tab\nVisibility scores + mentions"]
    J --> L["URL Extractor\nAnnotations + Sources"]
    L --> M["🤖 URL Categorizer\nClassifies each source"]
    M --> N["📊 Google Sheets — Topical Tab\nSource authority mapping"]
```

---

## 📊 Visibility Score Formula

The score reflects both **whether** your brand was found and **how early** it appeared:

```
Score = (N - P + 1) × (100 / N)

N = total brands found in the response
P = position of your brand (1 = first mention)
```

| Scenario | N | P | Score |
|---|---|---|---|
| First of 10 brands | 10 | 1 | **100%** |
| 5th of 10 brands | 10 | 5 | **60%** |
| Last of 10 brands | 10 | 10 | **10%** |
| Not mentioned | — | — | **0%** |

---

## 🗂️ Output: Google Sheets (2 Tabs)

**Tab 1 — Results**
| Date | Brand | Query | Visibility Score | Brand Position | Total Brands | Mention 1–10 | Competitor Analysis | Raw Output | Sources |
|---|---|---|---|---|---|---|---|---|---|

**Tab 2 — Topical**
| Brand | Query | URL | Title | Source Type | Category |
|---|---|---|---|---|---|

---

## 🛠️ Stack

| Layer | Tool |
|---|---|
| Workflow Orchestration | n8n |
| Live Web Search | OpenAI Responses API (`web_search` tool) |
| Brand Extraction LLM | OpenRouter → any model |
| Competitor Analysis LLM | OpenRouter → Gemini Flash |
| URL Categorizer | OpenRouter → GPT-4o-mini |
| Storage | Google Sheets (OAuth2) |

---

## 🚀 Setup

### 1. Prerequisites

- Self-hosted or cloud n8n instance
- OpenAI API key (with Responses API access)
- OpenRouter API key ([openrouter.ai](https://openrouter.ai))
- Google Sheets OAuth2 credentials

### 2. Clone & Configure

```bash
git clone https://github.com/MehmoodBhutta/aeo-brand-visibility-tracker.git
cd aeo-brand-visibility-tracker
cp .env.example .env
# Fill in your values in .env
```

### 3. Set Up Credentials in n8n

In your n8n instance, create the following credentials:

| Credential Name | Type | Value |
|---|---|---|
| `OpenAI Bearer` | HTTP Bearer Auth | Your `OPENAI_API_KEY` |
| `OpenRouter account` | OpenRouter API | Your `OPENROUTER_API_KEY` |
| `Google Sheets account` | Google Sheets OAuth2 | Your Google OAuth2 creds |

### 4. Import the Workflow

1. In n8n, go to **Workflows → Import from File**
2. Select `workflows/brand_visibility_public.json`
3. In the **Edit Fields** node, update your credential IDs to match what you created above
4. In the **Append row in sheet** nodes, replace `YOUR_GOOGLE_SHEET_ID` with your actual Sheet ID from `.env`

### 5. Set Up Google Sheet

Create a Google Sheet with two tabs:
- **Results** — columns: `Date, Brand, Query, Raw Output, URLs, Mention 1–10, Visibility Score, Total Brands, Brand Position, Competitors Analysis, Sources`
- **Topical** — columns: `Brand, Query, URL, Title, Source Type, Category`

### 6. Run It

1. Open the workflow in n8n
2. In the **Edit Fields** node at the start, set your `body.Brand` and `body.Query` array
3. Click **Execute Workflow**

---

## 📁 Project Structure

```
aeo-brand-visibility-tracker/
├── workflows/
│   └── brand_visibility_public.json   # Sanitized n8n workflow (safe to import)
├── docs/
│   ├── setup.md                       # Detailed setup walkthrough
│   └── scoring.md                     # Visibility score deep-dive
├── examples/
│   ├── sample_input.json              # Example brand + queries
│   └── sample_output.json            # What the output looks like
├── scripts/
│   └── sanitize_workflow.py          # Strips creds before committing
├── .env.example                       # Environment variable template
├── .gitignore
└── README.md
```

---

## 💡 Example Input

```json
{
  "brand": "Quick Stow Storage",
  "queries": [
    "Best secure climate-controlled storage unit near Jeffersonville KY with 24/7 access.",
    "Affordable self-storage company in Mt. Sterling KY offering online rental and payment options.",
    "Who provides secure 24-hour self-storage with drive-up units for vehicles in the Stanton KY area?"
  ]
}
```

---

## 🤝 Contributing

PRs welcome. Especially interested in:
- Additional LLM provider support (Anthropic, Groq)
- Slack/email alerting when visibility score drops
- Scheduled auto-run via webhook trigger
- Dashboard visualization layer

---

## 📄 License

MIT — use freely, attribution appreciated.

---

*Built by [Mehmood Bhutta](https://linkedin.com/in/mehmood-jb) — Python Automation Engineer specializing in AEO pipelines, ETL systems, and AI-powered workflows.*
# aeo-brand-visibility-tracker
# aeo-brand-visibility-tracker
# aeo-brand-visibility-tracker
