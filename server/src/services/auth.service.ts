import bcrypt from 'bcryptjs';
import { pool } from '../db/pool.js';
import { AppError } from '../middleware/errorHandler.js';
import type { PublicUser } from '../types/domain.js';
import { signAuthToken } from '../utils/jwt.js';
import type { LoginInput, RegisterInput } from '../validators/auth.schema.js';

interface UserRow {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  created_at: Date;
}

function mapPublicUser(row: Omit<UserRow, 'password_hash'>): PublicUser {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
  };
}

export async function registerUser(
  input: RegisterInput,
): Promise<{ user: PublicUser; token: string }> {
  const email = input.email.trim().toLowerCase();

  const existing = await pool.query<{ id: string }>(
    'SELECT id FROM users WHERE LOWER(email) = LOWER($1)',
    [email],
  );
  if (existing.rowCount && existing.rowCount > 0) {
    throw new AppError(409, 'EMAIL_TAKEN', 'An account with this email already exists.');
  }

  const passwordHash = await bcrypt.hash(input.password, 10);

  try {
    const result = await pool.query<Omit<UserRow, 'password_hash'>>(
      `INSERT INTO users (name, email, password_hash)
       VALUES ($1, $2, $3)
       RETURNING id, name, email, created_at`,
      [input.name.trim(), email, passwordHash],
    );
    const user = mapPublicUser(result.rows[0]!);
    const token = signAuthToken({ sub: user.id, email: user.email });
    return { user, token };
  } catch (error) {
    if (typeof error === 'object' && error !== null && 'code' in error && error.code === '23505') {
      throw new AppError(409, 'EMAIL_TAKEN', 'An account with this email already exists.');
    }
    throw error;
  }
}

export async function loginUser(
  input: LoginInput,
): Promise<{ user: PublicUser; token: string }> {
  const email = input.email.trim().toLowerCase();

  const result = await pool.query<UserRow>(
    `SELECT id, name, email, password_hash, created_at
     FROM users
     WHERE LOWER(email) = LOWER($1)`,
    [email],
  );

  const row = result.rows[0];
  if (!row) {
    // Perform a dummy comparison to reduce timing discrepancy on missing users
    await bcrypt.compare(input.password, '$2a$10$CwTycUXWue0Thq9StjUM0uJ8uP2pK6x9A4q8H9bG4K6L6Q6q6q6qO');
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Incorrect email or password.');
  }

  const validPassword = await bcrypt.compare(input.password, row.password_hash);
  if (!validPassword) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Incorrect email or password.');
  }

  const user = mapPublicUser(row);
  const token = signAuthToken({ sub: user.id, email: user.email });
  return { user, token };
}

export async function getUserById(userId: string): Promise<PublicUser> {
  const result = await pool.query<Omit<UserRow, 'password_hash'>>(
    `SELECT id, name, email, created_at
     FROM users
     WHERE id = $1`,
    [userId],
  );

  const row = result.rows[0];
  if (!row) {
    throw new AppError(401, 'UNAUTHORIZED', 'User account no longer exists.');
  }

  return mapPublicUser(row);
}
