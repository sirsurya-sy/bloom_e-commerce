import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import type * as schema from './schema.js';

export type BloomDb = PgDatabase<PgQueryResultHKT, typeof schema>;
