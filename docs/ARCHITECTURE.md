# Triceps Social: architecture

## The three-head engine

```
             ┌──────────────── Triceps API (Fastify) ────────────────┐
 Web (Next) ─┤  /analyze  ──► Analyse head ─► computeInsights ─► Claude (narrative)
 Mobile     ─┤  /drafts   ──► Create head  ─► SkillRegistry.resolve ─► Claude (structured drafts)
 (Expo)      │                              └► MediaStudio ─► image / voice / video providers (consent-gated)
             │  /posts    ──► Publish head ─► validatePost ─► Scheduler ─► ConnectorRegistry ─► Meta · X · LinkedIn · TikTok
             └────────────────────────────────────────────────────────┘
```

## Key decisions

| Area | Choice | Why |
|---|---|---|
| Language | TypeScript end to end | One language across API, web and mobile; types are shared through `packages/*`. |
| API | Fastify + Zod | Fast, simple, and validation at the edge. |
| Web | Next.js | Server rendering for the dashboard; easy OAuth callback routes. |
| Mobile | Expo (React Native) | One codebase for iOS and Android; camera and microphone access for samples. |
| Text AI | Claude (`claude-opus-5-5`) through `@anthropic-ai/sdk` | Structured JSON drafts, adaptive thinking, and server-side refusal fallbacks. Effort is `medium` for drafts and `low` for narration. |
| Media AI | Provider interfaces (`ImageProvider`, `VoiceProvider`, `VideoProvider`) | Image, voice-cloning and video vendors change quickly, so Triceps stays vendor-neutral. |
| Data (Phase 1) | Postgres | Users, accounts, encrypted tokens, posts, metrics, skills, consent records. |
| Queue (Phase 1) | Redis + BullMQ | Durable delayed jobs for scheduled posts and metric syncs. The `Scheduler` state machine stays the same. |
| Media storage (Phase 1) | S3-compatible object storage | Voice and video samples are encrypted, private, and deleted when consent is revoked. |

## Analysis is computed, not guessed

`computeInsights` calculates every number deterministically. Claude only *explains* those numbers and is told never to invent metrics. Analysis runs only when the user asks.

## Skills

See [SKILLS.md](SKILLS.md). For each request, the registry picks up to four relevant skills by platform, modality, trigger words and explicit attachment, and injects only those into the system prompt.

## Security notes

- OAuth uses PKCE where the platform supports it (X, TikTok). Tokens will be encrypted at rest (Phase 1).
- The `x-triceps-user` header is a **development-only** stand-in for authentication. It must be replaced before any deployment.
- User-installed skills cannot override built-in skills, and their size is capped.
