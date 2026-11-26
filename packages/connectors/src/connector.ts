import type { Platform, PostDraft } from "./rules.js";

export interface OAuthTokens {
  accessToken: string;
  refreshToken?: string;
  expiresAt?: number;
  scopes: string[];
}

export interface ConnectedAccount {
  platform: Platform;
  externalId: string;
  handle: string;
  tokens: OAuthTokens;
}

export interface PublishResult {
  externalPostId: string;
  url?: string;
}

export interface PostMetrics {
  externalPostId: string;
  platform: Platform;
  publishedAt: string; // ISO-8601
  impressions: number;
  reach?: number;
  likes: number;
  comments: number;
  shares: number;
  saves?: number;
  videoViews?: number;
  followersAtPost?: number;
}

/** One adapter per social network. Implementations live in ./platforms. */
export interface SocialConnector {
  readonly platforms: Platform[];
  authorizeUrl(params: { state: string; redirectUri: string; codeChallenge?: string }): string;
  exchangeCode(params: { code: string; redirectUri: string; codeVerifier?: string }): Promise<ConnectedAccount[]>;
  publish(account: ConnectedAccount, draft: PostDraft): Promise<PublishResult>;
  fetchMetrics(account: ConnectedAccount, since: Date): Promise<PostMetrics[]>;
}

export class NotImplementedError extends Error {
  constructor(what: string) {
    super(`${what} is not implemented yet`);
  }
}
