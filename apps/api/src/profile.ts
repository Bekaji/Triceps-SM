import type { BrandProfile } from "@triceps/ai";
import type { Pool } from "@triceps/db";
import { parseSkill, type Skill } from "@triceps/skills";

export class BrandService {
  constructor(private readonly db: Pool) {}

  async get(userId: string): Promise<BrandProfile | null> {
    const { rows } = await this.db.query<BrandProfile>(
      `SELECT name, about, audience, voice, example_posts AS "examplePosts" FROM brand_profiles WHERE user_id = $1`,
      [userId],
    );
    return rows[0] ?? null;
  }

  async put(userId: string, b: BrandProfile): Promise<void> {
    await this.db.query(
      `INSERT INTO brand_profiles (user_id, name, about, audience, voice, example_posts)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (user_id) DO UPDATE SET name = $2, about = $3, audience = $4, voice = $5,
         example_posts = $6, updated_at = now()`,
      [userId, b.name, b.about, b.audience ?? null, b.voice ?? null, b.examplePosts ?? []],
    );
  }
}

/** Skills a user installed. Built-in skills live on disk and are shared. */
export class UserSkillService {
  constructor(private readonly db: Pool) {}

  async save(userId: string, skill: Skill, markdown: string): Promise<void> {
    await this.db.query(
      `INSERT INTO user_skills (user_id, name, version, markdown) VALUES ($1, $2, $3, $4)
       ON CONFLICT (user_id, name) DO UPDATE SET version = $3, markdown = $4, updated_at = now()`,
      [userId, skill.name, skill.version, markdown],
    );
  }

  async load(userId: string): Promise<Skill[]> {
    const { rows } = await this.db.query<{ markdown: string }>(
      "SELECT markdown FROM user_skills WHERE user_id = $1 ORDER BY name",
      [userId],
    );
    return rows.map((r) => parseSkill(r.markdown, "user"));
  }

  async remove(userId: string, name: string): Promise<boolean> {
    const res = await this.db.query("DELETE FROM user_skills WHERE user_id = $1 AND name = $2", [userId, name]);
    return res.rowCount === 1;
  }
}
