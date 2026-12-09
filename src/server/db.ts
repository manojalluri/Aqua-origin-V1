// PostgreSQL access. Uses DATABASE_URL when set, otherwise an embedded
// PostgreSQL (PGlite) stored in ./data so the app runs with no database install.
import { mkdirSync } from "node:fs";
import path from "node:path";
import { SCHEMA, TABLES } from "./schema";
import { hashPassword } from "./password";

export type Q = <T = any>(sql: string, params?: unknown[]) => Promise<T[]>;
type Db = { q: Q; tx: <T>(fn: (q: Q) => Promise<T>) => Promise<T> };

async function connect(): Promise<Db> {
  const url = process.env.PGLITE_DIR ? "" : process.env.DATABASE_URL;
  if (url) {
    const { Pool, types } = await import("pg");
    types.setTypeParser(1082, (v) => v); // DATE stays YYYY-MM-DD
    // Hosts such as Supabase sign with their own certificate authority. When it is given in
    // DATABASE_CA_CERT, the connection is encrypted and the server's identity is checked.
    const ca = process.env.DATABASE_CA_CERT?.replace(/\\n/g, "\n").trim();
    let connectionString = url;
    if (ca) {
      const u = new URL(url);
      u.searchParams.delete("sslmode"); // otherwise it overrides the settings below
      connectionString = u.toString();
    }
    const pool = new Pool({ connectionString, max: process.env.VERCEL ? 3 : 10, ...(ca ? { ssl: { ca } } : {}) });
    const q: Q = async (sql, params) => (await pool.query(sql, params as any[])).rows;
    const client = await pool.connect();
    try {
      // Lock so that two server instances never run the setup at once.
      await client.query("BEGIN");
      await client.query("SELECT pg_advisory_xact_lock(724001)");
      await client.query(SCHEMA);
      for (const t of TABLES) await client.query(`ALTER TABLE ${t} ENABLE ROW LEVEL SECURITY`);
      await client.query("COMMIT");
    } catch (e) {
      await client.query("ROLLBACK");
      throw e;
    } finally {
      client.release();
    }
    return {
      q,
      tx: async (fn) => {
        const c = await pool.connect();
        try {
          await c.query("BEGIN");
          const out = await fn(async (sql, params) => (await c.query(sql, params as any[])).rows);
          await c.query("COMMIT");
          return out;
        } catch (e) {
          await c.query("ROLLBACK");
          throw e;
        } finally {
          c.release();
        }
      },
    };
  }

  const { PGlite } = await import("@electric-sql/pglite");
  const dir = path.resolve(/*turbopackIgnore: true*/ process.env.PGLITE_DIR || "data/pg");
  mkdirSync(path.dirname(dir), { recursive: true });
  const lite = new PGlite(dir, { parsers: { 1082: (v: string) => v } });
  await lite.waitReady;
  await lite.exec(SCHEMA);
  return {
    q: async (sql, params) => (await lite.query(sql, params as any[])).rows as any[],
    tx: (fn) => lite.transaction((t) => fn(async (sql, params) => (await t.query(sql, params as any[])).rows as any[])) as any,
  };
}

async function seed(db: Db) {
  await db.tx(async (q) => {
    await q("INSERT INTO company_settings (id) VALUES (1) ON CONFLICT DO NOTHING");
    const [{ n }] = await q("SELECT count(*)::int AS n FROM prawn_counts");
    // Count categories only. No prices are ever seeded.
    if (n === 0) await q("INSERT INTO prawn_counts (count) SELECT unnest(ARRAY[30,40,50,60,70,80,90,100]) ON CONFLICT DO NOTHING");

    const [{ admins }] = await q("SELECT count(*)::int AS admins FROM users WHERE role = 'super_admin'");
    if (admins === 0) {
      const mobile = process.env.ADMIN_MOBILE;
      const password = process.env.ADMIN_PASSWORD;
      if (mobile && password && password.length >= 8 && password !== "choose-a-strong-password") {
        await q(
          "INSERT INTO users (mobile, name, password_hash, role) VALUES ($1, 'Super Admin', $2, 'super_admin') ON CONFLICT (mobile) DO NOTHING",
          [mobile, await hashPassword(password)],
        );
      } else {
        console.warn("[aqua-origin] No administrator yet. Run `npm run setup` (or set ADMIN_MOBILE and ADMIN_PASSWORD) and restart.");
      }
    }
  });
}

const g = globalThis as unknown as { __aquaDb?: Promise<Db> };
export function getDb(): Promise<Db> {
  if (!g.__aquaDb) {
    g.__aquaDb = connect()
      .then(async (db) => (await seed(db), db))
      .catch((e) => {
        g.__aquaDb = undefined;
        throw e;
      });
  }
  return g.__aquaDb;
}
export const q: Q = async (sql, params) => (await getDb()).q(sql, params);
export const tx = async <T>(fn: (q: Q) => Promise<T>) => (await getDb()).tx(fn);
