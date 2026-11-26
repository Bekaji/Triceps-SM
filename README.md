<p align="center"><img src="docs/assets/triceps-mark.svg" width="96" alt="Triceps mark"></p>

# Triceps Social

**Three heads. One voice.**

Triceps Social is an AI social media manager for web and mobile. You connect your Meta (Facebook and Instagram), X, LinkedIn and TikTok accounts, and Triceps works through three "heads":

| Head | What it does |
|---|---|
| 🟣 **Analyse** | Pulls your post metrics, ranks platforms by engagement *rate*, finds your best posting hours and explains them in plain language. It runs only when you ask. |
| 🟢 **Create** | Writes platform-ready text, image prompts, voice-overs and **short videos under 60 seconds**, in your own voice. Voice and likeness use only samples you upload, with signed consent. |
| 🟠 **Publish** | Checks each post against the platform's rules, then schedules and publishes it with retries. |

Like Claude, Triceps can learn new **skills**. A skill is a `SKILL.md` file that teaches the AI how to do one job well. See [docs/SKILLS.md](docs/SKILLS.md).

## Monorepo layout

```
apps/
  api/          Fastify API: Analyse · Create · Publish endpoints and the scheduler
  web/          Next.js web app (shell)
  mobile/       Expo (React Native) app for iOS and Android (shell)
packages/
  brand/        Triceps design tokens and the three-arc mark
  skills/       SKILL.md parser, registry and skill selection
  connectors/   Platform rules, validation, OAuth adapters (Meta, X, LinkedIn, TikTok)
  ai/           Claude content engine, analytics, media studio, consent
skills/         Built-in skills that ship with Triceps
docs/           Architecture, roadmap, skills, consent and brand
```

## Quick start

```bash
pnpm install
cp .env.example .env      # add ANTHROPIC_API_KEY for /drafts and narrated /analyze
pnpm test                 # 26 tests
pnpm dev:api              # http://localhost:4000
```

To try it without any social accounts, use the sandbox connector:

```bash
curl -X POST localhost:4000/accounts/sandbox -H 'x-triceps-user: demo'
curl -X POST localhost:4000/analyze -H 'x-triceps-user: demo' -H 'content-type: application/json' -d '{"days":14}'
```

The web and mobile apps install separately: `cd apps/web && npm install && npm run dev`, and `cd apps/mobile && npm install && npx expo start`.

## Status

This is the **Phase 0 foundation**. See [docs/ROADMAP.md](docs/ROADMAP.md). Real OAuth token exchange, publishing to the live platforms, persistence and authentication are next.

© Triceps
