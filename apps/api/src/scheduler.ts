import { randomUUID } from "node:crypto";
import {
  validatePost,
  type ConnectedAccount,
  type ConnectorRegistry,
  type Platform,
  type PostDraft,
  type ValidationIssue,
} from "@triceps/connectors";

export type PostStatus = "scheduled" | "publishing" | "published" | "failed";

export interface ScheduledPost {
  id: string;
  userId: string;
  platform: Platform;
  draft: PostDraft;
  publishAt: string;
  status: PostStatus;
  attempts: number;
  externalPostId?: string;
  url?: string;
  error?: string;
}

export class ValidationFailed extends Error {
  constructor(readonly issues: ValidationIssue[]) {
    super("Post does not meet platform rules");
  }
}

const MAX_ATTEMPTS = 3;

/**
 * The Publish head. In-memory for now; Phase 1 moves this to Postgres + a
 * Redis-backed queue (see docs/ARCHITECTURE.md). The state machine stays the same.
 */
export class Scheduler {
  private posts = new Map<string, ScheduledPost>();

  constructor(
    private readonly connectors: ConnectorRegistry,
    private readonly accountFor: (userId: string, platform: Platform) => ConnectedAccount | undefined,
  ) {}

  schedule(userId: string, platform: Platform, draft: PostDraft, publishAt: Date): ScheduledPost {
    const issues = validatePost(draft, platform);
    if (issues.length) throw new ValidationFailed(issues);
    if (!this.accountFor(userId, platform)) throw new Error(`Connect a ${platform} account first`);
    const post: ScheduledPost = {
      id: randomUUID(),
      userId,
      platform,
      draft,
      publishAt: publishAt.toISOString(),
      status: "scheduled",
      attempts: 0,
    };
    this.posts.set(post.id, post);
    return post;
  }

  list(userId: string): ScheduledPost[] {
    return [...this.posts.values()].filter((p) => p.userId === userId).sort((a, b) => a.publishAt.localeCompare(b.publishAt));
  }

  cancel(userId: string, id: string): boolean {
    const post = this.posts.get(id);
    if (!post || post.userId !== userId || post.status !== "scheduled") return false;
    return this.posts.delete(id);
  }

  /** Publish every due post. Safe to call on an interval; a post is claimed before publishing. */
  async tick(now = new Date()): Promise<ScheduledPost[]> {
    const due = [...this.posts.values()].filter((p) => p.status === "scheduled" && new Date(p.publishAt) <= now);
    const done: ScheduledPost[] = [];
    for (const post of due) {
      post.status = "publishing";
      post.attempts++;
      try {
        const account = this.accountFor(post.userId, post.platform);
        if (!account) throw new Error(`${post.platform} account disconnected`);
        const result = await this.connectors.for(post.platform).publish(account, post.draft);
        Object.assign(post, { status: "published", externalPostId: result.externalPostId, url: result.url, error: undefined });
      } catch (err) {
        post.error = err instanceof Error ? err.message : String(err);
        post.status = post.attempts >= MAX_ATTEMPTS ? "failed" : "scheduled";
        if (post.status === "scheduled") post.publishAt = new Date(now.getTime() + 60_000 * 2 ** post.attempts).toISOString();
      }
      done.push(post);
    }
    return done;
  }
}
