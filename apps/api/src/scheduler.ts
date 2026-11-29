import { validatePost, type ConnectorRegistry, type MediaAsset, type Platform, type ValidationIssue } from "@triceps/connectors";
import type { Pool } from "@triceps/db";
import type { AccountService } from "./accounts.js";
import { HttpError } from "./errors.js";

export type PostStatus = "scheduled" | "publishing" | "published" | "failed" | "cancelled";

export interface ScheduledPost {
  id: string;
  platform: Platform;
  accountId: string;
  text: string;
  media: MediaAsset[];
  publishAt: Date;
  status: PostStatus;
  attempts: number;
  externalPostId: string | null;
  url: string | null;
  error: string | null;
}

export class ValidationFailed extends Error {
  constructor(readonly issues: ValidationIssue[]) {
    super("Post does not meet platform rules");
  }
}

const COLUMNS = `id, platform, account_id AS "accountId", text, media, publish_at AS "publishAt", status, attempts,
  external_post_id AS "externalPostId", url, error`;
const MAX_ATTEMPTS = 3;
const BATCH = 25;
// A post left in 'publishing' this long means the worker died mid-publish.
const STUCK_AFTER = "10 minutes";

/**
 * The Publish head, backed by Postgres. Many workers can run tick() at once:
 * due posts are claimed with FOR UPDATE SKIP LOCKED, so each is published once.
 */
export class Scheduler {
  constructor(
    private readonly db: Pool,
    private readonly accounts: AccountService,
    private readonly connectors: ConnectorRegistry,
  ) {}

  async schedule(userId: string, input: { platform: Platform; text: string; media: MediaAsset[]; publishAt: Date }): Promise<ScheduledPost> {
    const issues = validatePost({ text: input.text, media: input.media }, input.platform);
    if (issues.length) throw new ValidationFailed(issues);
    const account = await this.accounts.forPlatform(userId, input.platform);
    if (!account) throw new HttpError(409, `Connect a ${input.platform} account first`, "account_required");
    const { rows } = await this.db.query<ScheduledPost>(
      `INSERT INTO posts (user_id, account_id, platform, text, media, publish_at)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING ${COLUMNS}`,
      [userId, account.id, input.platform, input.text, JSON.stringify(input.media), input.publishAt],
    );
    return rows[0]!;
  }

  async list(userId: string, opts: { from?: Date; limit?: number } = {}): Promise<ScheduledPost[]> {
    const { rows } = await this.db.query<ScheduledPost>(
      `SELECT ${COLUMNS} FROM posts WHERE user_id = $1 AND publish_at >= $2 ORDER BY publish_at, id LIMIT $3`,
      [userId, opts.from ?? new Date(0), Math.min(opts.limit ?? 100, 500)],
    );
    return rows;
  }

  async cancel(userId: string, id: string): Promise<boolean> {
    const res = await this.db.query(
      "UPDATE posts SET status = 'cancelled', updated_at = now() WHERE id = $1 AND user_id = $2 AND status = 'scheduled'",
      [id, userId],
    );
    return res.rowCount === 1;
  }

  /** Publish due posts. Returns the posts it processed. */
  async tick(): Promise<ScheduledPost[]> {
    await this.failStuck();
    const { rows: claimed } = await this.db.query<ScheduledPost>(
      `UPDATE posts SET status = 'publishing', attempts = attempts + 1, updated_at = now()
        WHERE id IN (
          SELECT id FROM posts WHERE status = 'scheduled' AND publish_at <= now()
          ORDER BY publish_at LIMIT ${BATCH} FOR UPDATE SKIP LOCKED)
        RETURNING ${COLUMNS}`,
    );

    const processed: ScheduledPost[] = [];
    for (const post of claimed) processed.push(await this.publishOne(post));
    return processed;
  }

  private async publishOne(post: ScheduledPost): Promise<ScheduledPost> {
    try {
      const account = await this.accounts.byId(post.accountId);
      if (!account) throw new Error("Account was disconnected");
      const result = await this.connectors.for(post.platform).publish(account, { text: post.text, media: post.media });
      const { rows } = await this.db.query<ScheduledPost>(
        `UPDATE posts SET status = 'published', external_post_id = $2, url = $3, error = NULL, updated_at = now()
          WHERE id = $1 RETURNING ${COLUMNS}`,
        [post.id, result.externalPostId, result.url ?? null],
      );
      return rows[0]!;
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      const final = post.attempts >= MAX_ATTEMPTS;
      // Back off 2, 4, 8… minutes between attempts.
      const { rows } = await this.db.query<ScheduledPost>(
        `UPDATE posts SET status = $2, error = $3, updated_at = now(),
                publish_at = CASE WHEN $2 = 'scheduled' THEN now() + make_interval(mins => $4) ELSE publish_at END
          WHERE id = $1 RETURNING ${COLUMNS}`,
        [post.id, final ? "failed" : "scheduled", message, 2 ** post.attempts],
      );
      return rows[0]!;
    }
  }

  /**
   * A post stuck in 'publishing' may or may not have reached the platform.
   * Retrying could post it twice, so it is marked failed for the user to check.
   */
  private async failStuck(): Promise<void> {
    await this.db.query(
      `UPDATE posts SET status = 'failed', updated_at = now(),
              error = 'Publishing was interrupted. Check the platform before retrying.'
        WHERE status = 'publishing' AND updated_at < now() - interval '${STUCK_AFTER}'`,
    );
  }
}
