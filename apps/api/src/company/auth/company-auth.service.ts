import { Injectable, UnauthorizedException, ConflictException, NotFoundException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../../common/prisma/prisma.service';

@Injectable()
export class CompanyAuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  async register(dto: { email: string; password: string; name: string }) {
    // Check if email already exists
    const existing = await this.prisma.companyAdmin.findUnique({
      where: { email: dto.email.toLowerCase() },
    });

    if (existing) {
      throw new ConflictException('Email already registered');
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);

    const admin = await this.prisma.companyAdmin.create({
      data: {
        email: dto.email.toLowerCase(),
        passwordHash,
        name: dto.name,
      },
    });

    const tokens = this.generateTokens(admin.id, admin.email);

    return {
      admin: {
        id: admin.id,
        email: admin.email,
        name: admin.name,
      },
      ...tokens,
    };
  }

  async login(email: string, password: string) {
    const admin = await this.prisma.companyAdmin.findUnique({
      where: { email: email.toLowerCase() },
    });

    if (!admin) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const passwordValid = await bcrypt.compare(password, admin.passwordHash);
    if (!passwordValid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const tokens = this.generateTokens(admin.id, admin.email);

    return {
      admin: {
        id: admin.id,
        email: admin.email,
        name: admin.name,
      },
      ...tokens,
    };
  }

  async refreshToken(adminId: string) {
    const admin = await this.prisma.companyAdmin.findUnique({
      where: { id: adminId },
    });

    if (!admin) {
      throw new NotFoundException('Admin not found');
    }

    const tokens = this.generateTokens(admin.id, admin.email);

    return {
      admin: {
        id: admin.id,
        email: admin.email,
        name: admin.name,
      },
      ...tokens,
    };
  }

  async getProfile(adminId: string) {
    const admin = await this.prisma.companyAdmin.findUnique({
      where: { id: adminId },
      select: {
        id: true,
        email: true,
        name: true,
        createdAt: true,
      },
    });

    if (!admin) {
      throw new NotFoundException('Admin not found');
    }

    return admin;
  }

  async updateProfile(adminId: string, dto: { name?: string; password?: string }) {
    const updateData: { name?: string; passwordHash?: string } = {};

    if (dto.name) {
      updateData.name = dto.name;
    }

    if (dto.password) {
      updateData.passwordHash = await bcrypt.hash(dto.password, 10);
    }

    const admin = await this.prisma.companyAdmin.update({
      where: { id: adminId },
      data: updateData,
      select: {
        id: true,
        email: true,
        name: true,
      },
    });

    return admin;
  }

  private generateTokens(adminId: string, email: string) {
    const payload = { sub: adminId, email, type: 'company_admin' };

    const accessToken = this.jwtService.sign(payload, { expiresIn: '24h' });
    const refreshToken = this.jwtService.sign(payload, { expiresIn: '7d' });

    return { accessToken, refreshToken };
  }
}
