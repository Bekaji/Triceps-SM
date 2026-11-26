import { NotImplementedError, type SocialConnector } from "./connector.js";
import type { Platform } from "./rules.js";

interface OAuthApp {
  clientId: string;
}

function url(base: string, params: Record<string, string | undefined>): string {
  const u = new URL(base);
  for (const [k, v] of Object.entries(params)) if (v !== undefined) u.searchParams.set(k, v);
  return u.toString();
}

function stub(name: string, platforms: Platform[], authorize: SocialConnector["authorizeUrl"]): SocialConnector {
  return {
    platforms,
    authorizeUrl: authorize,
    exchangeCode: () => Promise.reject(new NotImplementedError(`${name} token exchange`)),
    publish: () => Promise.reject(new NotImplementedError(`${name} publishing`)),
    fetchMetrics: () => Promise.reject(new NotImplementedError(`${name} metrics`)),
  };
}

/** Meta covers Facebook Pages and Instagram professional accounts. */
export const metaConnector = (app: OAuthApp) =>
  stub("Meta", ["facebook", "instagram"], ({ state, redirectUri }) =>
    url("https://www.facebook.com/v21.0/dialog/oauth", {
      client_id: app.clientId,
      redirect_uri: redirectUri,
      state,
      response_type: "code",
      scope: [
        "pages_show_list",
        "pages_manage_posts",
        "pages_read_engagement",
        "instagram_basic",
        "instagram_content_publish",
        "instagram_manage_insights",
      ].join(","),
    }),
  );

export const xConnector = (app: OAuthApp) =>
  stub("X", ["x"], ({ state, redirectUri, codeChallenge }) =>
    url("https://x.com/i/oauth2/authorize", {
      client_id: app.clientId,
      redirect_uri: redirectUri,
      state,
      response_type: "code",
      scope: "tweet.read tweet.write users.read media.write offline.access",
      code_challenge: codeChallenge,
      code_challenge_method: codeChallenge ? "S256" : undefined,
    }),
  );

export const linkedinConnector = (app: OAuthApp) =>
  stub("LinkedIn", ["linkedin"], ({ state, redirectUri }) =>
    url("https://www.linkedin.com/oauth/v2/authorization", {
      client_id: app.clientId,
      redirect_uri: redirectUri,
      state,
      response_type: "code",
      scope: "openid profile w_member_social",
    }),
  );

export const tiktokConnector = (app: OAuthApp) =>
  stub("TikTok", ["tiktok"], ({ state, redirectUri, codeChallenge }) =>
    url("https://www.tiktok.com/v2/auth/authorize/", {
      client_key: app.clientId,
      redirect_uri: redirectUri,
      state,
      response_type: "code",
      scope: "user.info.basic,video.upload,video.publish,video.list",
      code_challenge: codeChallenge,
      code_challenge_method: codeChallenge ? "S256" : undefined,
    }),
  );
