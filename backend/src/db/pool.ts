import { Pool } from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const isProduction = process.env.NODE_ENV === 'production';

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgresql://chatdocs:chatdocs_dev@localhost:5432/chatdocs',
  ssl: isProduction ? { rejectUnauthorized: false } : false,
});
