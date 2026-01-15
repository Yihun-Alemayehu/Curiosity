import dotenv from 'dotenv';
dotenv.config();

import fs from 'fs';
import path from 'path';
import { pool, query } from '../config';
import { logger } from '../../utils/logger';

const MIGRATIONS_TABLE = 'schema_migrations';

async function ensureMigrationsTable(): Promise<void> {
    await query(`
    CREATE TABLE IF NOT EXISTS ${MIGRATIONS_TABLE} (
      id SERIAL PRIMARY KEY,
      name VARCHAR(255) NOT NULL UNIQUE,
      executed_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
  `);
}

async function getExecutedMigrations(): Promise<string[]> {
    const result = await query(`SELECT name FROM ${MIGRATIONS_TABLE} ORDER BY id`);
    return result.rows.map((row: { name: string }) => row.name);
}

async function markMigrationExecuted(name: string): Promise<void> {
    await query(`INSERT INTO ${MIGRATIONS_TABLE} (name) VALUES ($1)`, [name]);
}

async function runMigrations(): Promise<void> {
    try {
        logger.info('Starting database migrations...');

        await ensureMigrationsTable();
        const executedMigrations = await getExecutedMigrations();

        const migrationsDir = __dirname;
        const migrationFiles = fs.readdirSync(migrationsDir)
            .filter(file => file.endsWith('.sql'))
            .sort();

        for (const file of migrationFiles) {
            if (executedMigrations.includes(file)) {
                logger.info(`Skipping already executed migration: ${file}`);
                continue;
            }

            logger.info(`Running migration: ${file}`);
            const filePath = path.join(migrationsDir, file);
            const sql = fs.readFileSync(filePath, 'utf-8');

            await query(sql);
            await markMigrationExecuted(file);

            logger.info(`Completed migration: ${file}`);
        }

        logger.info('All migrations completed successfully');
    } catch (error) {
        logger.error('Migration failed', { error });
        throw error;
    } finally {
        await pool.end();
    }
}

// Run migrations if this file is executed directly
if (require.main === module) {
    runMigrations()
        .then(() => process.exit(0))
        .catch(() => process.exit(1));
}

export { runMigrations };
