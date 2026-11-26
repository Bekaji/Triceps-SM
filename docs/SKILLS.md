# Triceps skills

A skill teaches Triceps how to do one job well, in the same way skills work in Claude. A skill is a folder with a `SKILL.md` file:

```markdown
---
name: agri-explainer              # 3-64 chars: lowercase, digits, hyphens
description: Explains agronomy in plain words for smallholder farmers
version: 1.0.0
author: Your Name
platforms: [facebook, x]          # optional; omit to apply everywhere
modalities: [text, video]         # text | image | voice | video | analysis
triggers: [farmer, crop, soil]    # words in a brief that make this skill relevant
---
# Instructions for the AI
Use short sentences. Give one practical action per post...
```

## How a skill is chosen

1. Skills that don't match the request's platform or modality are skipped.
2. The rest are scored: attached by the user (+100), trigger word in the brief (+5 each), platform match (+3), modality match (+2), universal skill (+1).
3. The top four are wrapped in `<skill>` tags and added to the system prompt. Only their names and descriptions are listed elsewhere, so unused skills cost nothing.

## Sources

- **builtin**: ships in `/skills` and cannot be overridden or removed.
- **user**: installed with `POST /skills { "markdown": "..." }`.
- **marketplace** (planned): shared and reviewed skills that users can install with one click.

## Built-in skills

`brand-voice`, `hashtag-strategist`, `linkedin-thought-leader`, `tiktok-hook-writer`, `analytics-insights`.
