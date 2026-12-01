import mariadb from 'mariadb';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import { PrismaClient } from '@prisma/client';
import * as fs from 'fs';
import * as path from 'path';

export const ALLOWED_STAGING_HOST = 'sakura.proxy.rlwy.net';
export const ALLOWED_STAGING_PORT = 45488;
export const FORBIDDEN_PRODUCTION_PORT = 53744;

export interface DatabaseValidationResult {
  valid: boolean;
  error?: string;
  sanitizedTarget?: string;
}

/**
 * Validates database target URL against strict fail-closed criteria.
 * Explicitly blocks production port 53744, unverified hosts, missing URLs, or ambient fallback.
 */
export function validateStagingDatabaseUrl(urlString?: string): DatabaseValidationResult {
  if (!urlString || typeof urlString !== 'string' || urlString.trim().length === 0) {
    return {
      valid: false,
      error: 'FAIL-CLOSED SECURITY ERROR: E2E_DATABASE_URL is missing or empty. Refusing connection.',
    };
  }

  const cleanUrl = urlString.trim().replace(/^["']|["']$/g, '');

  let parsed: URL;
  try {
    parsed = new URL(cleanUrl);
  } catch (err: any) {
    return {
      valid: false,
      error: `FAIL-CLOSED SECURITY ERROR: Malformed database connection string: ${err.message}`,
    };
  }

  // 1. Protocol Verification (must be mysql:)
  if (!parsed.protocol.startsWith('mysql')) {
    return {
      valid: false,
      error: `FAIL-CLOSED SECURITY ERROR: Malformed database connection string (invalid protocol: ${parsed.protocol})`,
    };
  }

  const port = parseInt(parsed.port || '3306', 10);
  const hostname = parsed.hostname.toLowerCase();

  // 2. Explicit Fail-Closed Rejection of Production Port 53744
  if (port === FORBIDDEN_PRODUCTION_PORT) {
    return {
      valid: false,
      error: `CRITICAL PRODUCTION SAFETY BLOCK: Target port ${port} corresponds to Railway PRODUCTION database proxy! Connection strictly forbidden.`,
    };
  }

  // 3. Exact Staging Host and Port Enforcement
  if (hostname !== ALLOWED_STAGING_HOST || port !== ALLOWED_STAGING_PORT) {
    return {
      valid: false,
      error: `FAIL-CLOSED SECURITY ERROR: Target ${hostname}:${port} does not match verified Railway Staging endpoint (${ALLOWED_STAGING_HOST}:${ALLOWED_STAGING_PORT}). Connection refused.`,
    };
  }

  return {
    valid: true,
    sanitizedTarget: `${parsed.protocol}//${parsed.username ? parsed.username + ':***@' : ''}${hostname}:${port}${parsed.pathname}`,
  };
}

/**
 * Loads E2E_DATABASE_URL exclusively from .env.test.local.
 * Strictly never falls back to normal .env or ambient process.env.DATABASE_URL.
 */
export function loadStagingDatabaseUrl(): string {
  const envTestPath = path.resolve(process.cwd(), '.env.test.local');
  if (!fs.existsSync(envTestPath)) {
    throw new Error(
      'FAIL-CLOSED ERROR: .env.test.local does not exist in workspace. E2E test runner requires isolated test environment file.'
    );
  }

  const content = fs.readFileSync(envTestPath, 'utf8');
  for (const line of content.split('\n')) {
    const match = line.match(/^E2E_DATABASE_URL=(.*)$/);
    if (match) {
      return match[1].trim().replace(/^["']|["']$/g, '');
    }
  }

  throw new Error(
    'FAIL-CLOSED ERROR: E2E_DATABASE_URL definition missing from .env.test.local. Ambient fallback is disabled.'
  );
}

let stagingPoolInstance: any = null;
let stagingPrismaInstance: PrismaClient | null = null;

/**
 * Creates or retrieves a validated, fail-closed PrismaClient connected strictly to Staging (port 45488).
 */
export function getStagingPrismaClient(): PrismaClient {
  if (stagingPrismaInstance) {
    return stagingPrismaInstance;
  }

  const rawUrl = loadStagingDatabaseUrl();
  const validation = validateStagingDatabaseUrl(rawUrl);

  if (!validation.valid) {
    throw new Error(validation.error);
  }

  const parsed = new URL(rawUrl);
  stagingPoolInstance = mariadb.createPool({
    host: parsed.hostname,
    port: parseInt(parsed.port || '3306', 10),
    user: parsed.username,
    password: decodeURIComponent(parsed.password),
    database: parsed.pathname.replace(/^\//, ''),
    connectTimeout: 30000,
    acquireTimeout: 30000,
    idleTimeout: 30000,
    connectionLimit: 5,
  });

  const adapter = new PrismaMariaDb(stagingPoolInstance);
  stagingPrismaInstance = new PrismaClient({
    adapter,
    log: ['error'],
  });

  return stagingPrismaInstance;
}

export async function closeStagingPrismaClient(): Promise<void> {
  if (stagingPrismaInstance) {
    await stagingPrismaInstance.$disconnect();
    stagingPrismaInstance = null;
  }
  if (stagingPoolInstance) {
    await stagingPoolInstance.end();
    stagingPoolInstance = null;
  }
}
