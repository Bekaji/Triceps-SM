# Roadmap

## Phase 0: Foundation ✅ (this commit)
- Monorepo, Triceps brand system and three-head architecture
- Skills engine (SKILL.md parse, registry, selection) and 5 built-in skills
- Platform rules and validation; OAuth authorize URLs for Meta, X, LinkedIn and TikTok
- Claude content engine (structured drafts), deterministic analytics, consent-gated media studio
- API with the sandbox connector, scheduler with retries; 26 tests
- Web and mobile shells

## Phase 1: Real accounts and persistence
- [ ] User auth (email + OAuth sign-in), replacing the `x-triceps-user` dev header
- [ ] Postgres schema and migrations; encrypted token storage
- [ ] Redis/BullMQ scheduler worker
- [ ] Real token exchange and publishing: LinkedIn → X → Meta → TikTok
- [ ] Metric sync jobs per platform
- [ ] Apply for platform app reviews (Meta App Review, TikTok Content Posting API audit, LinkedIn Community Management API)

## Phase 2: Create studio
- [ ] Web dashboard: calendar, composer, draft variants, approvals
- [ ] Image generation provider
- [ ] Voice and video sample upload (mobile-first), consent flow, voice cloning provider
- [ ] Short-video renderer (under 60 seconds, 9:16) with captions

## Phase 3: Skills marketplace and teams
- [ ] Skill editor in the app, versioning, sharing and review
- [ ] Team workspaces, roles, approval workflows
- [ ] Billing and plans
