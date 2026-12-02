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

## How the web app talks to the API

```
Browser ──► Next.js web app (same origin) ──► Triceps API ──► Postgres
            · session in an httpOnly, SameSite=Lax cookie
            · /api/* proxy adds the Bearer token, allows only known paths,
              refuses cross-site writes (Origin check)
```

The browser never sees the session token, so a script injected into a page can't steal it.

**Rate limiting and visitor addresses.** The API trusts only the proxy hop in front of it (`TRUST_PROXY_HOPS`), so a caller can't dodge the sign-in limit with a fake `X-Forwarded-For`. When the web app forwards a sign-in, it adds the visitor's address and a shared secret (`INTERNAL_PROXY_SECRET`); only then does the API rate-limit by that visitor. Ideally the API runs as a private service; on Render's free plan it is public, which this design allows.

## Deployment (Render)
`render.yaml` defines the web app, the API and the Postgres database in Frankfurt (closest Render region to Nigeria). See the comments in that file for free-plan limits.

## Key decisions

| Area | Choice | Why |
|---|---|---|
| Language | TypeScript end to end | One language across API, web and mobile; types are shared through `packages/*`. |
| API | Fastify + Zod | Fast, simple, and validation at the edge. |
| Web | Next.js | Server rendering for the dashboard; easy OAuth callback routes. |
| Mobile | Expo (React Native) | One codebase for iOS and Android; camera and microphone access for samples. |
| Text AI | Claude (`claude-opus-5-5`) through `@anthropic-ai/sdk` | Structured JSON drafts, adaptive thinking, and server-side refusal fallbacks. Effort is `medium` for drafts and `low` for narration. |
| Media AI | Provider interfaces (`ImageProvider`, `VoiceProvider`, `VideoProvider`) | Image, voice-cloning and video vendors change quickly, so Triceps stays vendor-neutral. |
| Data | Postgres 16, plain SQL migrations (`packages/db/migrations`) | Users, sessions, brand profiles, connected accounts, posts, user skills. Constraints live in the schema. |
| Scheduling | Postgres itself (`FOR UPDATE SKIP LOCKED`) | Due posts are claimed atomically, so several workers can run without double-posting. We add Redis only if load needs it. |
| Auth | Email + password (scrypt), opaque session tokens | Only a SHA-256 of each token is stored. Sessions last 30 days and are revoked on logout. Sign-up and login are rate-limited per IP. |
| Token storage | AES-256-GCM (`TOKEN_ENCRYPTION_KEY`) | Platform OAuth tokens are encrypted before they reach the database and are never returned by the API. |
| Media storage (Phase 1) | S3-compatible object storage | Voice and video samples are encrypted, private, and deleted when consent is revoked. |

## Analysis is computed, not guessed

`computeInsights` calculates every number deterministically. Claude only *explains* those numbers and is told never to invent metrics. Analysis runs only when the user asks.

## Skills

See [SKILLS.md](SKILLS.md). For each request, the registry picks up to four relevant skills by platform, modality, trigger words and explicit attachment, and injects only those into the system prompt.

## Security notes

- OAuth uses PKCE where the platform supports it (X, TikTok). Platform tokens are encrypted at rest.
- Every user route requires `Authorization: Bearer <token>`, and every query is scoped to the signed-in user.
- A post stuck in `publishing` (the worker died mid-publish) is marked `failed` rather than retried, because a retry could post it twice.
- User-installed skills cannot override built-in skills, and their size is capped.
