import { describe, expect, it } from "vitest";
import { TokenCipher } from "./crypto.js";

describe("TokenCipher", () => {
  const cipher = new TokenCipher(TokenCipher.generateKey());

  it("round-trips and uses a fresh IV each time", () => {
    const a = cipher.encrypt("secret-token");
    const b = cipher.encrypt("secret-token");
    expect(a.equals(b)).toBe(false);
    expect(cipher.decrypt(a)).toBe("secret-token");
  });

  it("rejects tampered ciphertext and wrong keys", () => {
    const blob = cipher.encrypt("secret-token");
    blob[blob.length - 1]! ^= 1;
    expect(() => cipher.decrypt(blob)).toThrow();
    expect(() => new TokenCipher(TokenCipher.generateKey()).decrypt(cipher.encrypt("x"))).toThrow();
  });

  it("requires a 32-byte key", () => {
    expect(() => new TokenCipher(Buffer.alloc(16).toString("base64"))).toThrow(/32 bytes/);
  });
});
