import type { DbClient } from '../../db/database';
import type { UserRole } from '../../types/auth';

export interface UserRecord {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  createdAt: string;
  updatedAt: string;
}

export type PublicUser = Omit<UserRecord, 'passwordHash'>;

interface UserRow {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  role: UserRole;
  created_at: string;
  updated_at: string;
}

function mapRow(row: UserRow): UserRecord {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    passwordHash: row.password_hash,
    role: row.role,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function toPublicUser(user: UserRecord): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

export class AuthRepository {
  constructor(private readonly db: DbClient) {}

  findByEmail(email: string): UserRecord | undefined {
    const row = this.db
      .prepare(
        `SELECT id, name, email, password_hash, role, created_at, updated_at
         FROM users
         WHERE email = ? COLLATE NOCASE`,
      )
      .get(email) as UserRow | undefined;

    return row ? mapRow(row) : undefined;
  }

  findById(id: string): PublicUser | undefined {
    const row = this.db
      .prepare(
        `SELECT id, name, email, password_hash, role, created_at, updated_at
         FROM users
         WHERE id = ?`,
      )
      .get(id) as UserRow | undefined;

    return row ? toPublicUser(mapRow(row)) : undefined;
  }

  create(user: UserRecord): PublicUser {
    this.db
      .prepare(
        `INSERT INTO users (id, name, email, password_hash, role, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        user.id,
        user.name,
        user.email,
        user.passwordHash,
        user.role,
        user.createdAt,
        user.updatedAt,
      );

    return toPublicUser(user);
  }
}
