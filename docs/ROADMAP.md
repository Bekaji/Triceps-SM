# Roadmap

## Phase 0: Foundation ✅ (this commit)
- Monorepo, Triceps brand system and three-head architecture
- Skills engine (SKILL.md parse, registry, selection) and 5 built-in skills
- Platform rules and validation; OAuth authorize URLs for Meta, X, LinkedIn and TikTok
- Claude content engine (structured drafts), deterministic analytics, consent-gated media studio
- API with the sandbox connector, scheduler with retries; 26 tests
- Web and mobile shells

## M1: Accounts and database 🚧
- [x] Postgres schema and migrations
- [x] Email + password sign-up and login, sessions, rate limiting
- [x] Encrypted platform token storage
- [x] Scheduler on Postgres, safe with several workers
- [x] Per-user skills and brand profiles

## M3: Web dashboard ✅
- [x] Sign-up, login and logout, with the session in an httpOnly cookie
- [x] Dashboard with the three heads, upcoming posts and connected accounts
- [x] Composer: AI drafts or write it yourself, live platform checks, scheduling
- [x] Weekly calendar with post details and cancel
- [x] Analytics on request: totals, engagement rate by platform, best hours in local time, AI explanation
- [x] Skills: built-in and your own, install and remove
- [x] Settings: brand profile, connected accounts (demo accounts until M2)
- [x] End-to-end browser test in CI

## M2: LinkedIn live
- [ ] Real LinkedIn OAuth token exchange, publishing and metrics

## Phase 1 (continued)
- [ ] Real token exchange and publishing: X → Meta → TikTok (M4)
- [ ] Metric sync jobs per platform
- [ ] Apply for platform app reviews (Meta App Review, TikTok Content Posting API audit, LinkedIn Community Management API)

## M5b: Video editor
- [x] Edit project model and validation (trim, speed, fade, text, captions, music, voice-over, looks, formats)
- [x] FFmpeg render engine, tested with real renders
- [ ] Upload and storage for clips; render jobs on the worker
- [ ] Editor UI: mobile first, then web (see the design canvas)
- [ ] Auto-captions, silence cutting, AI hook suggestions
- [ ] Royalty-free music library

## Phase 2: Create studio
- [ ] Web dashboard: calendar, composer, draft variants, approvals
- [ ] Image generation provider
- [ ] Voice and video sample upload (mobile-first), consent flow, voice cloning provider
- [ ] Short-video renderer (under 60 seconds, 9:16) with captions

## Phase 3: Skills marketplace and teams
- [ ] Skill editor in the app, versioning, sharing and review
- [ ] Team workspaces, roles, approval workflows
- [ ] Billing and plans
