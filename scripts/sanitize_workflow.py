"""
sanitize_workflow.py

Strips real credential IDs and sensitive values from your n8n workflow
JSON before pushing to GitHub. Run this whenever you export a new version.

Usage:
    python scripts/sanitize_workflow.py workflows/my_workflow.json

Output:
    workflows/my_workflow_public.json  ← safe to commit
"""

import json
import sys
from pathlib import Path

# ── Add your real IDs here before running ─────────────────────────────────
# These get replaced with safe placeholder strings in the output file.
REPLACEMENTS = {
    # Credential IDs (find these in your n8n workflow JSON)
    "YOUR_REAL_OPENAI_CRED_ID":      "YOUR_OPENAI_BEARER_CRED_ID",
    "YOUR_REAL_OPENROUTER_CRED_ID":  "YOUR_OPENROUTER_CRED_ID",
    "YOUR_REAL_GSHEETS_CRED_ID":     "YOUR_GOOGLE_SHEETS_CRED_ID",

    # Google Sheet ID (from your Sheet URL)
    "YOUR_REAL_GOOGLE_SHEET_ID":     "YOUR_GOOGLE_SHEET_ID",

    # n8n instance ID
    "YOUR_REAL_N8N_INSTANCE_ID":     "YOUR_N8N_INSTANCE_ID",
}


def sanitize(workflow: dict) -> dict:
    text = json.dumps(workflow)
    for real, placeholder in REPLACEMENTS.items():
        text = text.replace(real, placeholder)
    return json.loads(text)


def main():
    input_path = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("workflows/brand_visibility.json")

    if not input_path.exists():
        print(f"❌  File not found: {input_path}")
        sys.exit(1)

    with open(input_path) as f:
        workflow = json.load(f)

    sanitized = sanitize(workflow)

    output_path = input_path.parent / (input_path.stem + "_public.json")
    with open(output_path, "w") as f:
        json.dump(sanitized, f, indent=2)

    print(f"✅  Sanitized → {output_path}")
    print("    Safe to commit to GitHub.")


if __name__ == "__main__":
    main()
