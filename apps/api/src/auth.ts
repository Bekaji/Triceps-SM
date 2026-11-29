import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual, type ScryptOptions } from "node:crypto";
import { isUniqueViolation, type Pool } from "@triceps/db";
import { HttpError } from "./errors.js";

const scrypt = (pw: string, salt: Buffer, len: number, opts: ScryptOptions) =>
  new Promise<Buffer>((resolve, reject) => scryptCb(pw, salt, len, opts, (e, k) => (e ? reject(e) : resolve(k))));

// scrypt cost: N=2^15, r=8, p=1 ≈ 32 MiB and ~100 ms per hash.
const N = 32768, R = 8, P = 1, KEYLEN = 32;
const SCRYPT_OPTS = { N, r: R, p: P, maxmem: 64 * 1024 * 1024 };
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await scrypt(password, salt, KEYLEN, SCRYPT_OPTS);
  return `scrypt$${N}$${R}$${P}$${salt.toString("base64")}$${key.toString("base64")}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [alg, n, r, p, salt, hash] = stored.split("$");
  if (alg !== "scrypt" || !salt || !hash) return false;
  const expected = Buffer.from(hash, "base64");
  const key = await scrypt(password, Buffer.from(salt, "base64"), expected.length, {
    N: Number(n), r: Number(r), p: Number(p), maxmem: 64 * 1024 * 1024,
  });
  return timingSafeEqual(key, expected);
}

// Compared against when an email is unknown, so login takes the same time either way.
const DUMMY_HASH = hashPassword(randomBytes(16).toString("hex"));

const sha256 = (token: string) => createHash("sha256").update(token).digest();

export interface AuthUser {
  id: string;
  email: string;
  name: string;
}

export class AuthService {
  constructor(private readonly db: Pool) {}

  async signup(input: { email: string; password: string; name: string }): Promise<{ user: AuthUser; token: string }> {
    const passwordHash = await hashPassword(input.password);
    try {
      const { rows } = await this.db.query<AuthUser>(
        "INSERT INTO users (email, name, password_hash) VALUES ($1, $2, $3) RETURNING id, email, name",
        [input.email, input.name, passwordHash],
      );
      const user = rows[0]!;
      return { user, token: await this.createSession(user.id) };
    } catch (err) {
      if (isUniqueViolation(err)) throw new HttpError(409, "An account with this email already exists", "email_taken");
      throw err;
    }
  }

  async login(email: string, password: string): Promise<{ user: AuthUser; token: string }> {
    const { rows } = await this.db.query<AuthUser & { password_hash: string }>(
      "SELECT id, email, name, password_hash FROM users WHERE email = $1",
      [email],
    );
    const row = rows[0];
    const ok = await verifyPassword(password, row?.password_hash ?? (await DUMMY_HASH));
    if (!row || !ok) throw new HttpError(401, "Incorrect email or password", "invalid_credentials");
    return { user: { id: row.id, email: row.email, name: row.name }, token: await this.createSession(row.id) };
  }

  /** Returns the session's user, or null for a missing, expired or revoked token. */
  async authenticate(token: string): Promise<AuthUser | null> {
    const { rows } = await this.db.query<AuthUser>(
      `SELECT u.id, u.email, u.name
         FROM sessions s JOIN users u ON u.id = s.user_id
        WHERE s.token_hash = $1 AND s.revoked_at IS NULL AND s.expires_at > now()`,
      [sha256(token)],
    );
    return rows[0] ?? null;
  }

  async logout(token: string): Promise<void> {
    await this.db.query("UPDATE sessions SET revoked_at = now() WHERE token_hash = $1 AND revoked_at IS NULL", [sha256(token)]);
  }

  private async createSession(userId: string): Promise<string> {
    const token = randomBytes(32).toString("base64url");
    await this.db.query("INSERT INTO sessions (user_id, token_hash, expires_at) VALUES ($1, $2, $3)", [
      userId,
      sha256(token),
      new Date(Date.now() + SESSION_TTL_MS),
    ]);
    return token;
  }
}
