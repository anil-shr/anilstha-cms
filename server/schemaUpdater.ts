import { Client as PgClient } from 'pg';
import { MASTER_MIGRATION_SQL } from '../src/lib/migrationSql.js';

export const ALLOWED_CMS_TABLES = new Set([
  'profiles',
  'projects',
  'services',
  'skills',
  'experience',
  'social_links',
  'media',
  'site_settings',
  'contact_messages',
  'testimonials',
  'blog_posts',
  'blog_categories',
  'blog_tags',
  'blog_post_tags',
  'blog_media',
  'blog_revisions',
  'blog_comments',
  'blog_bookmarks',
]);

const SAFE_COLUMN_IDENT = /^[a-z][a-z0-9_]{1,50}$/;

export interface ExtraColumnSpec {
  table: string;
  column: string;
  sampleValue?: unknown;
}

export interface SchemaUpdateOptions {
  supabaseUrl: string;
  accessToken?: string;
  dbUrl?: string;
  extraColumns?: ExtraColumnSpec[];
}

export interface SchemaUpdateResult {
  success: boolean;
  method?: 'management_api' | 'postgres_direct';
  message: string;
  repairedColumns?: string[];
}

export function extractProjectRef(supabaseUrl: string): string | null {
  const match = String(supabaseUrl || '').match(/https:\/\/([a-z0-9-]+)\.supabase\.co/i);
  return match ? match[1] : null;
}

export function getServerSchemaCredentials(overrides?: { accessToken?: string; dbUrl?: string }) {
  const accessToken = (
    overrides?.accessToken ||
    process.env.SUPABASE_ACCESS_TOKEN ||
    ''
  ).trim();

  const dbUrl = (
    overrides?.dbUrl ||
    process.env.SUPABASE_DB_URL ||
    process.env.DATABASE_URL ||
    ''
  ).trim();

  return { accessToken, dbUrl };
}

export function getSchemaUpdaterCapabilities(supabaseUrl: string) {
  const { accessToken, dbUrl } = getServerSchemaCredentials();
  const projectRef = extractProjectRef(supabaseUrl);
  return {
    projectRef,
    hasAccessToken: Boolean(accessToken),
    hasDbUrl: Boolean(dbUrl),
    autoModeAvailable: Boolean((accessToken && projectRef) || dbUrl),
  };
}

function inferPostgresType(sampleValue: unknown): string {
  if (typeof sampleValue === 'boolean') return 'BOOLEAN DEFAULT false';
  if (typeof sampleValue === 'number') {
    return Number.isInteger(sampleValue) ? 'INT DEFAULT 0' : 'DOUBLE PRECISION DEFAULT 0';
  }
  if (Array.isArray(sampleValue)) return "TEXT[] DEFAULT '{}'";
  if (sampleValue && typeof sampleValue === 'object') return "JSONB DEFAULT '{}'::jsonb";
  return 'TEXT';
}

function buildTrustedMigrationSql(extraColumns?: ExtraColumnSpec[]): {
  sql: string;
  repairedColumns: string[];
} {
  const statements: string[] = [MASTER_MIGRATION_SQL.trim()];
  const repairedColumns: string[] = [];

  if (Array.isArray(extraColumns)) {
    for (const spec of extraColumns) {
      if (
        spec &&
        ALLOWED_CMS_TABLES.has(spec.table) &&
        SAFE_COLUMN_IDENT.test(spec.column)
      ) {
        const colType = inferPostgresType(spec.sampleValue);
        statements.push(
          `ALTER TABLE public.${spec.table} ADD COLUMN IF NOT EXISTS ${spec.column} ${colType};`
        );
        repairedColumns.push(`${spec.table}.${spec.column}`);
      }
    }
  }

  statements.push("NOTIFY pgrst, 'reload schema';");

  return {
    sql: statements.join('\n\n'),
    repairedColumns,
  };
}

export function parseMissingSchemaEntity(error: any):
  | { kind: 'table'; table: string }
  | { kind: 'column'; table?: string; column: string }
  | null {
  if (!error) return null;
  const code = String(error.code || '');
  const msg = String(error.message || '');

  // PostgREST missing table: Could not find the table 'public.blog_posts' in the schema cache
  const pgrstTableMatch = msg.match(/Could not find the table ['"](?:public\.)?([a-z0-9_]+)['"]/i);
  if (pgrstTableMatch) {
    return { kind: 'table', table: pgrstTableMatch[1] };
  }

  // Postgres undefined_table: relation "public.blog_posts" does not exist
  const pgTableMatch = msg.match(/relation ['"](?:public\.)?([a-z0-9_]+)['"] does not exist/i);
  if (code === '42P01' || pgTableMatch) {
    return { kind: 'table', table: pgTableMatch?.[1] || '' };
  }

  // PostgREST missing column: Could not find the 'short_description' column of 'projects' in the schema cache
  const pgrstColMatch = msg.match(
    /Could not find the ['"]([a-z0-9_]+)['"] column of ['"]([a-z0-9_]+)['"]/i
  );
  if (code === 'PGRST204' || pgrstColMatch) {
    if (pgrstColMatch) {
      return { kind: 'column', column: pgrstColMatch[1], table: pgrstColMatch[2] };
    }
  }

  // Postgres undefined_column: column "extended_settings" of relation "site_settings" does not exist
  const pgColMatch = msg.match(/column ['"]([a-z0-9_]+)['"](?: of relation ['"]([a-z0-9_]+)['"])? does not exist/i);
  if (code === '42703' || pgColMatch) {
    if (pgColMatch) {
      return { kind: 'column', column: pgColMatch[1], table: pgColMatch[2] };
    }
  }

  return null;
}

export async function runTrustedCmsMigration(options: SchemaUpdateOptions): Promise<SchemaUpdateResult> {
  const { accessToken, dbUrl } = getServerSchemaCredentials({
    accessToken: options.accessToken,
    dbUrl: options.dbUrl,
  });

  if (!accessToken && !dbUrl) {
    return {
      success: false,
      message:
        'Automatic schema updater credentials are not configured on the server (requires SUPABASE_ACCESS_TOKEN or SUPABASE_DB_URL).',
    };
  }

  const { sql, repairedColumns } = buildTrustedMigrationSql(options.extraColumns);

  // Option A: Direct PostgreSQL connection string via `pg`
  if (dbUrl) {
    if (!/^postgres(ql)?:\/\//i.test(dbUrl)) {
      return {
        success: false,
        message: 'Invalid Postgres connection string. URI must start with postgresql:// or postgres://.',
      };
    }

    const client = new PgClient({
      connectionString: dbUrl,
      ssl: { rejectUnauthorized: false },
      connectionTimeoutMillis: 10000,
      statement_timeout: 30000,
    });

    try {
      await client.connect();
      await client.query(sql);
      return {
        success: true,
        method: 'postgres_direct',
        repairedColumns,
        message:
          'All Supabase CMS & blog tables, missing columns, RLS policies, storage bucket, and Realtime publications were automatically created/updated!',
      };
    } catch (err: any) {
      // If both dbUrl and accessToken were provided, fall through to Management API
      if (!accessToken) {
        return {
          success: false,
          message: `Postgres schema update error: ${err?.message || 'Connection failed'}`,
        };
      }
    } finally {
      await client.end().catch(() => {});
    }
  }

  // Option B: Supabase Management API (requires SUPABASE_ACCESS_TOKEN)
  if (accessToken) {
    const projectRef = extractProjectRef(options.supabaseUrl);
    if (!projectRef) {
      return {
        success: false,
        message: 'Could not extract Supabase project reference ID from URL.',
      };
    }

    try {
      const apiRes = await fetch(
        `https://api.supabase.com/v1/projects/${encodeURIComponent(projectRef)}/database/query`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({ query: sql }),
        }
      );

      if (!apiRes.ok) {
        const errBody = await apiRes.json().catch(() => ({}));
        return {
          success: false,
          message:
            errBody?.message ||
            errBody?.error ||
            `Supabase Management API rejected schema query (HTTP ${apiRes.status}). Check that your SUPABASE_ACCESS_TOKEN (sbp_...) is valid.`,
        };
      }

      return {
        success: true,
        method: 'management_api',
        repairedColumns,
        message:
          'All Supabase CMS & blog tables, missing columns, RLS policies, storage bucket, and Realtime publications were automatically updated via Supabase API!',
      };
    } catch (err: any) {
      return {
        success: false,
        message: `Supabase Management API request failed: ${err?.message || 'Network error'}`,
      };
    }
  }

  return {
    success: false,
    message: 'Unable to execute schema update.',
  };
}
