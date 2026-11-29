<p align="center"><img src="docs/assets/triceps-logo.svg" width="280" alt="Triceps"></p>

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
  web/          Next.js web app: sign-in, dashboard, composer, calendar, analytics, skills, settings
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
pnpm dev:web                        # web app on http://localhost:3000 (API_URL defaults to :4000)
```

Open http://localhost:3000, create an account, add your brand profile and connect the demo accounts. Without `ANTHROPIC_API_KEY`, use **Write it myself** in the composer; with it, **Draft with Triceps** writes for you.

Or use the API directly, with the sandbox connector:

```bash
TOKEN=$(curl -s -X POST localhost:4000/auth/signup -H 'content-type: application/json' \
  -d '{"email":"you@example.com","password":"a-long-password","name":"You"}' | jq -r .token)
curl -X POST localhost:4000/accounts/sandbox -H "authorization: Bearer $TOKEN"
curl -X POST localhost:4000/analyze -H "authorization: Bearer $TOKEN" -H 'content-type: application/json' -d '{"days":14}'
```

The mobile app installs separately: `cd apps/mobile && npm install && npx expo start`.

## Status

**M1** (accounts and database) and **M3** (web dashboard) are built; real platform logins (M2) are next. See [docs/ROADMAP.md](docs/ROADMAP.md) and how we work in [docs/WORKFLOW.md](docs/WORKFLOW.md).

© Triceps
