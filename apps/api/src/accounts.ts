import type { ConnectedAccount, Platform } from "@triceps/connectors";
import type { Pool, TokenCipher } from "@triceps/db";

interface AccountRow {
  id: string;
  platform: Platform;
  external_id: string;
  handle: string;
  access_token_enc: Buffer;
  refresh_token_enc: Buffer | null;
  token_expires_at: Date | null;
  scopes: string[];
}

export interface StoredAccount extends ConnectedAccount {
  id: string;
}

/** Connected social accounts. Tokens are encrypted before they reach the database. */
export class AccountService {
  constructor(
    private readonly db: Pool,
    private readonly cipher: TokenCipher,
  ) {}

  async upsert(userId: string, account: ConnectedAccount): Promise<string> {
    const { tokens } = account;
    const { rows } = await this.db.query<{ id: string }>(
      `INSERT INTO connected_accounts
         (user_id, platform, external_id, handle, access_token_enc, refresh_token_enc, token_expires_at, scopes)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       ON CONFLICT (user_id, platform, external_id) DO UPDATE SET
         handle = EXCLUDED.handle,
         access_token_enc = EXCLUDED.access_token_enc,
         refresh_token_enc = COALESCE(EXCLUDED.refresh_token_enc, connected_accounts.refresh_token_enc),
         token_expires_at = EXCLUDED.token_expires_at,
         scopes = EXCLUDED.scopes,
         updated_at = now()
       RETURNING id`,
      [
        userId,
        account.platform,
        account.externalId,
        account.handle,
        this.cipher.encrypt(tokens.accessToken),
        tokens.refreshToken ? this.cipher.encrypt(tokens.refreshToken) : null,
        tokens.expiresAt ? new Date(tokens.expiresAt) : null,
        tokens.scopes,
      ],
    );
    return rows[0]!.id;
  }

  /** Public view: never includes tokens. */
  async list(userId: string): Promise<{ id: string; platform: Platform; handle: string; connectedAt: Date }[]> {
    const { rows } = await this.db.query(
      "SELECT id, platform, handle, created_at AS \"connectedAt\" FROM connected_accounts WHERE user_id = $1 ORDER BY created_at",
      [userId],
    );
    return rows;
  }

  async disconnect(userId: string, id: string): Promise<boolean> {
    const res = await this.db.query("DELETE FROM connected_accounts WHERE id = $1 AND user_id = $2", [id, userId]);
    return res.rowCount === 1;
  }

  /** The most recently connected account for a platform, with decrypted tokens. */
  async forPlatform(userId: string, platform: Platform): Promise<StoredAccount | null> {
    const { rows } = await this.db.query<AccountRow>(
      "SELECT * FROM connected_accounts WHERE user_id = $1 AND platform = $2 ORDER BY updated_at DESC LIMIT 1",
      [userId, platform],
    );
    return rows[0] ? this.decode(rows[0]) : null;
  }

  async byId(id: string): Promise<StoredAccount | null> {
    const { rows } = await this.db.query<AccountRow>("SELECT * FROM connected_accounts WHERE id = $1", [id]);
    return rows[0] ? this.decode(rows[0]) : null;
  }

  async all(userId: string): Promise<StoredAccount[]> {
    const { rows } = await this.db.query<AccountRow>("SELECT * FROM connected_accounts WHERE user_id = $1", [userId]);
    return rows.map((r) => this.decode(r));
  }

  private decode(r: AccountRow): StoredAccount {
    return {
      id: r.id,
      platform: r.platform,
      externalId: r.external_id,
      handle: r.handle,
      tokens: {
        accessToken: this.cipher.decrypt(r.access_token_enc),
        refreshToken: r.refresh_token_enc ? this.cipher.decrypt(r.refresh_token_enc) : undefined,
        expiresAt: r.token_expires_at?.getTime(),
        scopes: r.scopes,
      },
    };
  }
}
