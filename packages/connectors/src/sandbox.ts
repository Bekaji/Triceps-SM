import { randomUUID } from "node:crypto";
import type { ConnectedAccount, PostMetrics, SocialConnector } from "./connector.js";
import { PLATFORMS_ALL } from "./registry.js";
import type { Platform } from "./rules.js";

/**
 * In-memory connector for local development and tests. "Publishes" by
 * recording the post and returns deterministic demo metrics.
 */
export class SandboxConnector implements SocialConnector {
  readonly platforms: Platform[] = [...PLATFORMS_ALL];
  readonly published: { account: ConnectedAccount; text: string; id: string }[] = [];

  authorizeUrl({ state, redirectUri }: { state: string; redirectUri: string }): string {
    return `${redirectUri}?code=sandbox&state=${encodeURIComponent(state)}`;
  }

  async exchangeCode(): Promise<ConnectedAccount[]> {
    return this.platforms.map((platform) => ({
      platform,
      externalId: `sandbox-${platform}`,
      handle: `@triceps_${platform}`,
      tokens: { accessToken: "sandbox", scopes: [] },
    }));
  }

  async publish(account: ConnectedAccount, draft: { text: string }) {
    const id = randomUUID();
    this.published.push({ account, text: draft.text, id });
    return { externalPostId: id, url: `https://sandbox.triceps.local/${account.platform}/${id}` };
  }

  async fetchMetrics(account: ConnectedAccount, since: Date): Promise<PostMetrics[]> {
    const out: PostMetrics[] = [];
    for (let i = 0; i < 12; i++) {
      const d = new Date(since.getTime() + i * 86_400_000);
      d.setUTCHours([8, 12, 18][i % 3]!, 0, 0, 0);
      const base = 400 + ((i * 137) % 900);
      out.push({
        externalPostId: `${account.platform}-${i}`,
        platform: account.platform,
        publishedAt: d.toISOString(),
        impressions: base * (d.getUTCHours() === 18 ? 2 : 1),
        likes: Math.round(base * 0.05),
        comments: Math.round(base * 0.01),
        shares: Math.round(base * 0.008),
      });
    }
    return out;
  }
}
