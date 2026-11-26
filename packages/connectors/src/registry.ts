import type { SocialConnector } from "./connector.js";
import type { Platform } from "./rules.js";

export const PLATFORMS_ALL: readonly Platform[] = ["facebook", "instagram", "x", "linkedin", "tiktok"];

export class ConnectorRegistry {
  private byPlatform = new Map<Platform, SocialConnector>();

  register(connector: SocialConnector): this {
    for (const p of connector.platforms) this.byPlatform.set(p, connector);
    return this;
  }

  for(platform: Platform): SocialConnector {
    const c = this.byPlatform.get(platform);
    if (!c) throw new Error(`No connector registered for ${platform}`);
    return c;
  }
}
