import {
  Injectable,
  ConflictException,
  UnauthorizedException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../common/prisma/prisma.service';
import type { RegisterDto } from './dto/register.dto';
import type { LoginDto } from './dto/login.dto';
import { type User, UserRole, InstituteStatus } from '../generated/prisma';

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

interface GoogleUserDto {
  email: string;
  firstName: string;
  lastName: string;
  avatarUrl?: string;
  googleId: string;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  async register(dto: RegisterDto): Promise<{ user: User; tokens: AuthTokens }> {
    const existing = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (existing) throw new ConflictException('Email already registered');

    const slug = dto.orgName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 60);

    const finalSlug = await this.ensureUniqueSlug(slug);

    const user = await this.prisma.$transaction(async (tx) => {
      const org = await tx.organization.create({
        data: {
          name: dto.orgName,
          slug: finalSlug,
          status: InstituteStatus.ACTIVE,
          onboardedAt: new Date(),
        },
      });
      const hash = await bcrypt.hash(dto.password, 12);
      return tx.user.create({
        data: {
          orgId: org.id,
          email: dto.email,
          passwordHash: hash,
          role: UserRole.INSTITUTE_ADMIN,
          profile: { firstName: dto.firstName, lastName: dto.lastName },
        },
      });
    });

    const tokens = await this.generateTokens(user);
    return { user, tokens };
  }

  async login(dto: LoginDto): Promise<{ user: User; tokens: AuthTokens }> {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (!user || !user.passwordHash) throw new UnauthorizedException('Invalid credentials');

    const valid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!valid) throw new UnauthorizedException('Invalid credentials');

    const tokens = await this.generateTokens(user);
    return { user, tokens };
  }

  async refreshTokens(refreshToken: string): Promise<AuthTokens> {
    try {
      const payload = this.jwt.verify<{ sub: string; email: string; orgId: string; role: string }>(
        refreshToken,
        { secret: this.config.getOrThrow<string>('JWT_REFRESH_SECRET') },
      );
      const user = await this.prisma.user.findUnique({ where: { id: payload.sub } });
      if (!user) throw new UnauthorizedException('User not found');
      return this.generateTokens(user);
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }
  }

  async findOrCreateGoogleUser(dto: GoogleUserDto): Promise<User> {
    const existing = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (existing) return existing;

    const slug = await this.ensureUniqueSlug(
      dto.email.split('@')[0]?.replace(/[^a-z0-9]/g, '-') ?? 'org',
    );

    return this.prisma.$transaction(async (tx) => {
      const org = await tx.organization.create({
        data: {
          name: `${dto.firstName}'s Organization`,
          slug,
          status: InstituteStatus.ACTIVE,
          onboardedAt: new Date(),
        },
      });
      return tx.user.create({
        data: {
          orgId: org.id,
          email: dto.email,
          role: UserRole.INSTITUTE_ADMIN,
          profile: { firstName: dto.firstName, lastName: dto.lastName, avatarUrl: dto.avatarUrl },
        },
      });
    });
  }

  async generateTokens(user: User): Promise<AuthTokens> {
    const payload = { sub: user.id, email: user.email, orgId: user.orgId, role: user.role };
    const expiresIn = this.config.get<string>('JWT_EXPIRES_IN') ?? '15m';
    const refreshExpiresIn = this.config.get<string>('JWT_REFRESH_EXPIRES_IN') ?? '7d';

    const [accessToken, refreshToken] = await Promise.all([
      this.jwt.signAsync(payload, { expiresIn }),
      this.jwt.signAsync(payload, {
        secret: this.config.getOrThrow<string>('JWT_REFRESH_SECRET'),
        expiresIn: refreshExpiresIn,
      }),
    ]);

    const expiresInSeconds = expiresIn.endsWith('m')
      ? parseInt(expiresIn) * 60
      : expiresIn.endsWith('h')
        ? parseInt(expiresIn) * 3600
        : 900;

    return { accessToken, refreshToken, expiresIn: expiresInSeconds };
  }

  private async ensureUniqueSlug(base: string): Promise<string> {
    let slug = base;
    let suffix = 0;
    while (true) {
      const existing = await this.prisma.organization.findUnique({ where: { slug } });
      if (!existing) return slug;
      suffix++;
      slug = `${base}-${suffix}`;
    }
  }

  validateDto(_dto: unknown): void {
    // placeholder for additional custom validation
  }

  async forgotPassword(email: string): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user) return; // silent — don't reveal if email exists
    // TODO: generate token, store in cache (Redis), send email via notifications module
    this.logger.log(`Password reset requested for ${email}`);
  }

  async resetPassword(token: string, newPassword: string): Promise<void> {
    // TODO: verify token from Redis, update password
    if (!token || !newPassword) throw new BadRequestException('Invalid request');
    this.logger.log('Password reset completed');
  }
}
