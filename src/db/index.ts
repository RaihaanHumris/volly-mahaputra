import { neon, Pool } from "@neondatabase/serverless";

export class DbConfigError extends Error {
  constructor(message = "DATABASE_URL belum dikonfigurasi. Isi DATABASE_URL Neon di file .env.local.") {
    super(message);
    this.name = "DbConfigError";
  }
}

export function getDatabaseUrl(): string {
  const url = process.env.DATABASE_URL;
  if (!url || !url.trim()) {
    throw new DbConfigError();
  }
  return url.trim();
}

export function isDbConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL?.trim());
}

export function getSql() {
  return neon(getDatabaseUrl());
}

export function createPool() {
  return new Pool({ connectionString: getDatabaseUrl() });
}
