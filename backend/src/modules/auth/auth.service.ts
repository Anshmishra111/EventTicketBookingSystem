import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { ConflictError, ForbiddenError, UnauthorizedError } from '../../utils/errors';
import type { UserRole } from '../../types/auth';
import { AuthRepository, type PublicUser } from './auth.repository';
import type { LoginInput, RegisterInput } from './auth.schema';

export interface AuthServiceOptions {
  jwtSecret: string;
  jwtExpiresIn: string;
  adminRegistrationSecret?: string;
  bcryptRounds?: number;
  now?: () => Date;
}

export interface AuthResponse {
  user: PublicUser;
  token: string;
}

export class AuthService {
  private readonly bcryptRounds: number;
  private readonly now: () => Date;

  constructor(
    private readonly repo: AuthRepository,
    private readonly options: AuthServiceOptions,
  ) {
    this.bcryptRounds = options.bcryptRounds ?? 10;
    this.now = options.now ?? (() => new Date());
  }

  async register(input: RegisterInput): Promise<AuthResponse> {
    let role: UserRole = 'USER';

    if (input.role === 'ADMIN' || input.adminSecret !== undefined) {
      if (
        !this.options.adminRegistrationSecret ||
        input.adminSecret !== this.options.adminRegistrationSecret
      ) {
        throw new ForbiddenError('Invalid or missing admin registration secret', 'INVALID_ADMIN_SECRET');
      }
      role = 'ADMIN';
    }

    const existing = this.repo.findByEmail(input.email);
    if (existing) {
      throw new ConflictError('An account with this email already exists', 'EMAIL_ALREADY_EXISTS');
    }

    const passwordHash = await bcrypt.hash(input.password, this.bcryptRounds);
    const timestamp = this.now().toISOString();

    const user = this.repo.create({
      id: crypto.randomUUID(),
      name: input.name,
      email: input.email,
      passwordHash,
      role,
      createdAt: timestamp,
      updatedAt: timestamp,
    });

    const token = this.signToken(user);
    return { user, token };
  }

  async login(input: LoginInput): Promise<AuthResponse> {
    const user = this.repo.findByEmail(input.email);
    if (!user) {
      throw new UnauthorizedError('Invalid email or password', 'INVALID_CREDENTIALS');
    }

    const isPasswordValid = await bcrypt.compare(input.password, user.passwordHash);
    if (!isPasswordValid) {
      throw new UnauthorizedError('Invalid email or password', 'INVALID_CREDENTIALS');
    }

    const publicUser: PublicUser = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };

    const token = this.signToken(publicUser);
    return { user: publicUser, token };
  }

  private signToken(user: PublicUser): string {
    return jwt.sign(
      {
        sub: user.id,
        email: user.email,
        role: user.role,
      },
      this.options.jwtSecret,
      { expiresIn: this.options.jwtExpiresIn as jwt.SignOptions['expiresIn'] },
    );
  }
}
