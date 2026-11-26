/**
 * Voice and likeness consent.
 *
 * Triceps only clones a voice or a face from samples the account owner
 * uploaded about themselves, with an explicit, recorded, revocable consent.
 * Every media generation call that uses a clone goes through assertConsent.
 */

export type LikenessKind = "voice" | "video";

export const CONSENT_STATEMENT_VERSION = "2026-11-v1";

export const CONSENT_STATEMENT =
  "I confirm that the voice and/or video samples I upload are of me, that I have the right to share them, " +
  "and that I allow Triceps to create a synthetic version of my voice and/or likeness only for content " +
  "published to my own connected accounts. I can revoke this at any time, which deletes my samples and model.";

export interface LikenessProfile {
  id: string;
  userId: string;
  kind: LikenessKind;
  sampleIds: string[];
  /** Provider-side model id once training finishes. */
  providerModelId?: string;
  consent: {
    statementVersion: string;
    grantedAt: string;
    /** Typed full name, used as the signature. */
    signedName: string;
    revokedAt?: string;
  } | null;
}

export class ConsentError extends Error {}

export function grantConsent(profile: LikenessProfile, signedName: string, now = new Date()): LikenessProfile {
  if (!signedName.trim()) throw new ConsentError("Type your full name to sign the consent");
  return {
    ...profile,
    consent: { statementVersion: CONSENT_STATEMENT_VERSION, grantedAt: now.toISOString(), signedName: signedName.trim() },
  };
}

export function revokeConsent(profile: LikenessProfile, now = new Date()): LikenessProfile {
  if (!profile.consent) return profile;
  return { ...profile, providerModelId: undefined, sampleIds: [], consent: { ...profile.consent, revokedAt: now.toISOString() } };
}

/** Throws unless the profile belongs to the user and carries live, current consent. */
export function assertConsent(profile: LikenessProfile, userId: string, kind: LikenessKind): void {
  if (profile.userId !== userId) throw new ConsentError("Likeness profile belongs to another user");
  if (profile.kind !== kind) throw new ConsentError(`Profile is for ${profile.kind}, not ${kind}`);
  const c = profile.consent;
  if (!c) throw new ConsentError("No consent on file");
  if (c.revokedAt) throw new ConsentError("Consent was revoked");
  if (c.statementVersion !== CONSENT_STATEMENT_VERSION) throw new ConsentError("Consent must be renewed");
  if (!profile.sampleIds.length) throw new ConsentError("No samples uploaded");
}
