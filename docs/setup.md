# Setup Guide

## Prerequisites

| Requirement | Notes |
|---|---|
| n8n instance | Self-hosted (Docker recommended) or n8n Cloud |
| OpenAI API key | Must have access to the Responses API |
| OpenRouter API key | Free tier works — sign up at openrouter.ai |
| Google account | For Sheets OAuth2 |

---

## Step 1 — Get Your API Keys

### OpenAI
1. Go to [platform.openai.com/api-keys](https://platform.openai.com/api-keys)
2. Create a new secret key
3. Copy it into `.env` as `OPENAI_API_KEY`

> Note: This workflow uses the **Responses API** (`/v1/responses`), not the standard Chat Completions API. Make sure your account has access.

### OpenRouter
1. Go to [openrouter.ai/keys](https://openrouter.ai/keys)
2. Create a new key
3. Copy it into `.env` as `OPENROUTER_API_KEY`

### Google Sheets
1. Go to [Google Cloud Console](https://console.cloud.google.com)
2. Create a new project (or use existing)
3. Enable the **Google Sheets API**
4. Go to **APIs & Services → Credentials → Create OAuth 2.0 Client ID**
5. You'll use these credentials when setting up the n8n Google Sheets node

---

## Step 2 — Set Up Google Sheet

Create a new Google Sheet with these exact tab names and columns:

**Tab: Results**
```
Date | Brand | Query | Raw Output | URLS | Mention 1 | Mention2 | Mention 3 | Mention 4 | Mention 5 | Mention 6 | Mention 7 | Mention 8 | Mention 9 | Mention 10 | Visbility score | Total Brands | Brand Postions | Competitors Analysis | sources
```

**Tab: Topical**
```
Brand | Query | URL | Title | Source Type | Category
```

Copy your Sheet ID from the URL:
```
https://docs.google.com/spreadsheets/d/[THIS IS YOUR SHEET ID]/edit
```
Paste it into `.env` as `GOOGLE_SHEET_ID`.

---

## Step 3 — Import Into n8n

1. Open your n8n instance
2. Click **+ New Workflow**
3. Click the **⋮** menu → **Import from File**
4. Select `workflows/brand_visibility_public.json`

---

## Step 4 — Configure Credentials in n8n

Go to **Settings → Credentials** in n8n and create:

**1. HTTP Bearer Auth (for OpenAI)**
- Name: `OpenAI Bearer`
- Token: your `OPENAI_API_KEY`

**2. OpenRouter API**
- Name: `OpenRouter account`
- API Key: your `OPENROUTER_API_KEY`

**3. Google Sheets OAuth2**
- Name: `Google Sheets account`
- Follow n8n's OAuth flow using your Google Cloud credentials

---

## Step 5 — Link Credentials to Nodes

In the imported workflow, click each node that shows a credential warning and select the credentials you just created:

- `HTTP Request` → OpenAI Bearer
- `OpenRouter Chat Model4/5/1` → OpenRouter account
- `Append row in sheet` → Google Sheets account
- `Append row in sheet2` → Google Sheets account

Also update the Google Sheet ID in both **Append row in sheet** nodes:
- Click the node → change `YOUR_GOOGLE_SHEET_ID` to your real Sheet ID

---

## Step 6 — Run Your First Analysis

1. Click the **Edit Fields** node at the start of the workflow
2. Set `body.Brand` to your brand name
3. Set `body.Query` to an array of 3–10 natural language queries
4. Click **Execute Workflow**
5. Check your Google Sheet for results

---

## Troubleshooting

**"Authentication failed" on HTTP Request node**
→ Your OpenAI key may not have Responses API access. Check [platform.openai.com](https://platform.openai.com).

**Google Sheets node fails**
→ Make sure the tab names match exactly (including spaces). The workflow expects `Results ` (with trailing space) and `Topical`.

**LLM returns invalid JSON**
→ The `mentions1` code node handles this gracefully and returns `{ error: "Failed to parse JSON" }`. Try a different OpenRouter model if this happens consistently.
