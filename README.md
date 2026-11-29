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
  db/           Postgres pool, SQL migrations, token encryption
  video/        Video editor engine: edit projects, validation, FFmpeg rendering
skills/         Built-in skills that ship with Triceps
docs/           Architecture, roadmap, skills, consent and brand
```

## Quick start

```bash
pnpm install
docker compose up -d                # Postgres (creates triceps and triceps_test)
cp .env.example .env                # then set TOKEN_ENCRYPTION_KEY (pnpm keygen) and ANTHROPIC_API_KEY
set -a; . ./.env; set +a
pnpm test                           # unit + API tests against Postgres
pnpm dev:api                        # migrates, then serves http://localhost:4000
```

Try it without any social accounts, using the sandbox connector:

```bash
TOKEN=$(curl -s -X POST localhost:4000/auth/signup -H 'content-type: application/json' \
  -d '{"email":"you@example.com","password":"a-long-password","name":"You"}' | jq -r .token)
curl -X POST localhost:4000/accounts/sandbox -H "authorization: Bearer $TOKEN"
curl -X POST localhost:4000/analyze -H "authorization: Bearer $TOKEN" -H 'content-type: application/json' -d '{"days":14}'
```

The web and mobile apps install separately: `cd apps/web && npm install && npm run dev`, and `cd apps/mobile && npm install && npx expo start`.

## Status

**M1 (accounts and database)** is in progress. See [docs/ROADMAP.md](docs/ROADMAP.md) and how we work in [docs/WORKFLOW.md](docs/WORKFLOW.md).

© Triceps
