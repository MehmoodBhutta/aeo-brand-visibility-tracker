# Visibility Score — How It Works

## The Formula

```
Score = (N - P + 1) × (100 / N)
```

Where:
- **N** = total number of distinct brands found in the AI response
- **P** = position of your target brand (1 = first mentioned)
- Score is **0** if your brand is not found at all

## Why This Formula?

AI responses list brands in order of perceived authority or relevance. Being mentioned first means the AI considers you the strongest recommendation. The formula rewards both **presence** and **early positioning**.

## Score Table

| Your Position (P) | Total Brands (N) | Score |
|---|---|---|
| 1 | 10 | 100% |
| 2 | 10 | 90% |
| 3 | 10 | 80% |
| 5 | 10 | 60% |
| 8 | 10 | 30% |
| 10 | 10 | 10% |
| Not found | any | 0% |
| 1 | 5 | 100% |
| 3 | 5 | 60% |
| 5 | 5 | 20% |

## Interpreting Your Score

| Score Range | What It Means |
|---|---|
| **80–100%** | Strong AEO presence. AI sees you as a top recommendation. |
| **50–79%** | Present but not dominant. Competitors are outranking you. |
| **10–49%** | Weak visibility. You appear but are far down the list. |
| **0%** | Not mentioned at all. Highest priority to fix. |

## Smart Brand Matching

The extraction LLM uses fuzzy/smart matching. This means:

- Target: `Pinder Plotkin LLC` + Text mentions: `Pinder Plotkin` → **MATCH** ✅
- Target: `Apple Inc` + Text mentions: `Apple` → **MATCH** ✅
- Target: `Quick Stow` + Text mentions: `Quick Stow Storage` → **MATCH** ✅

This prevents false negatives from minor name variations in AI responses.
