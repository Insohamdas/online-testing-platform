import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../../common/prisma/prisma.service';
import { InstituteStatus, UserRole } from '../../generated/prisma';
import type { CreateInstituteDto, UpdateInstituteDto, ListInstitutesQueryDto } from './dto/institutes.dto';

@Injectable()
export class InstitutesService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Generate a unique slug from the institute name
   */
  private generateSlug(name: string): string {
    const baseSlug = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const uniqueSuffix = Date.now().toString(36);
    return `${baseSlug}-${uniqueSuffix}`;
  }

  /**
   * Create a new institute with its admin user
   */
  async create(dto: CreateInstituteDto, companyAdminId: string) {
    // Check if admin email is already used
    const existingUser = await this.prisma.user.findUnique({
      where: { email: dto.adminEmail.toLowerCase() },
    });

    if (existingUser) {
      throw new ConflictException('Admin email is already registered');
    }

    // Create organization and admin user in a transaction
    const result = await this.prisma.$transaction(async (tx) => {
      // Create the organization (institute)
      const org = await tx.organization.create({
        data: {
          name: dto.name,
          slug: this.generateSlug(dto.name),
          status: InstituteStatus.ACTIVE,
          phone: dto.phone,
          address: dto.address,
          maxTeachers: dto.maxTeachers ?? 10,
          maxTests: dto.maxTests ?? 100,
          planExpiresAt: dto.planExpiresAt ? new Date(dto.planExpiresAt) : null,
          onboardedAt: new Date(),
        },
      });

      // Create the admin user
      const passwordHash = await bcrypt.hash(dto.adminPassword, 10);
      const adminUser = await tx.user.create({
        data: {
          email: dto.adminEmail.toLowerCase(),
          passwordHash,
          profile: { firstName: dto.adminName.split(' ')[0], lastName: dto.adminName.split(' ').slice(1).join(' ') },
          role: UserRole.INSTITUTE_ADMIN,
          orgId: org.id,
          isActive: true,
        },
      });

      // Log the creation
      await tx.auditLog.create({
        data: {
          companyAdminId,
          action: 'INSTITUTE_CREATED',
          entity: 'Organization',
          entityId: org.id,
          metadata: { name: dto.name, adminEmail: dto.adminEmail },
        },
      });

      return { org, adminUser };
    });

    return {
      id: result.org.id,
      name: result.org.name,
      slug: result.org.slug,
      status: result.org.status,
      maxTeachers: result.org.maxTeachers,
      maxTests: result.org.maxTests,
      planExpiresAt: result.org.planExpiresAt,
      onboardedAt: result.org.onboardedAt,
      admin: {
        id: result.adminUser.id,
        email: result.adminUser.email,
        name: dto.adminName,
      },
    };
  }

  /**
   * List all institutes with pagination
   */
  async findAll(query: ListInstitutesQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const where = {
      ...(query.status && { status: query.status }),
      ...(query.search && {
        OR: [
          { name: { contains: query.search, mode: 'insensitive' as const } },
        ],
      }),
    };

    const [data, total] = await Promise.all([
      this.prisma.organization.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          _count: { select: { users: true, tests: true } },
        },
      }),
      this.prisma.organization.count({ where }),
    ]);

    return {
      data: data.map((org) => ({
        id: org.id,
        name: org.name,
        slug: org.slug,
        status: org.status,
        maxTeachers: org.maxTeachers,
        maxTests: org.maxTests,
        planExpiresAt: org.planExpiresAt,
        onboardedAt: org.onboardedAt,
        createdAt: org.createdAt,
        teacherCount: org._count.users,
        testCount: org._count.tests,
      })),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  /**
   * Get a single institute by ID
   */
  async findOne(id: string) {
    const org = await this.prisma.organization.findUnique({
      where: { id },
      include: {
        _count: { select: { users: true, tests: true, students: true } },
        users: {
          where: { role: UserRole.INSTITUTE_ADMIN },
          select: { id: true, email: true, profile: true },
          take: 1,
        },
      },
    });

    if (!org) {
      throw new NotFoundException('Institute not found');
    }

    const admin = org.users[0];
    const adminProfile = admin?.profile as { firstName?: string; lastName?: string } | null;

    return {
      id: org.id,
      name: org.name,
      slug: org.slug,
      status: org.status,
      phone: org.phone,
      address: org.address,
      logoUrl: org.logoUrl,
      maxTeachers: org.maxTeachers,
      maxTests: org.maxTests,
      planExpiresAt: org.planExpiresAt,
      onboardedAt: org.onboardedAt,
      createdAt: org.createdAt,
      teacherCount: org._count.users,
      testCount: org._count.tests,
      studentCount: org._count.students,
      admin: admin
        ? {
            id: admin.id,
            email: admin.email,
            name: adminProfile
              ? `${adminProfile.firstName ?? ''} ${adminProfile.lastName ?? ''}`.trim()
              : admin.email,
          }
        : null,
    };
  }

  /**
   * Update an institute
   */
  async update(id: string, dto: UpdateInstituteDto) {
    const org = await this.prisma.organization.findUnique({ where: { id } });

    if (!org) {
      throw new NotFoundException('Institute not found');
    }

    const updated = await this.prisma.organization.update({
      where: { id },
      data: {
        ...(dto.name && { name: dto.name }),
        ...(dto.phone !== undefined && { phone: dto.phone }),
        ...(dto.address !== undefined && { address: dto.address }),
        ...(dto.maxTeachers !== undefined && { maxTeachers: dto.maxTeachers }),
        ...(dto.maxTests !== undefined && { maxTests: dto.maxTests }),
        ...(dto.planExpiresAt !== undefined && {
          planExpiresAt: dto.planExpiresAt ? new Date(dto.planExpiresAt) : null,
        }),
        ...(dto.status && { status: dto.status }),
      },
    });

    return {
      id: updated.id,
      name: updated.name,
      status: updated.status,
      phone: updated.phone,
      address: updated.address,
      maxTeachers: updated.maxTeachers,
      maxTests: updated.maxTests,
      planExpiresAt: updated.planExpiresAt,
      message: 'Institute updated successfully',
    };
  }

  /**
   * Suspend an institute
   */
  async suspend(id: string, companyAdminId: string, reason?: string) {
    const org = await this.prisma.organization.findUnique({ where: { id } });

    if (!org) {
      throw new NotFoundException('Institute not found');
    }

    if (org.status === InstituteStatus.SUSPENDED) {
      throw new BadRequestException('Institute is already suspended');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.organization.update({
        where: { id },
        data: { status: InstituteStatus.SUSPENDED },
      });

      // Deactivate all users in this institute
      await tx.user.updateMany({
        where: { orgId: id },
        data: { isActive: false },
      });

      // Log the suspension
      await tx.auditLog.create({
        data: {
          companyAdminId,
          action: 'INSTITUTE_SUSPENDED',
          entity: 'Organization',
          entityId: id,
          metadata: { reason: reason ?? 'No reason provided' },
        },
      });
    });

    return { message: 'Institute suspended successfully' };
  }

  /**
   * Reactivate a suspended institute
   */
  async reactivate(id: string, companyAdminId: string) {
    const org = await this.prisma.organization.findUnique({ where: { id } });

    if (!org) {
      throw new NotFoundException('Institute not found');
    }

    if (org.status !== InstituteStatus.SUSPENDED) {
      throw new BadRequestException('Institute is not suspended');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.organization.update({
        where: { id },
        data: { status: InstituteStatus.ACTIVE },
      });

      // Reactivate all users in this institute
      await tx.user.updateMany({
        where: { orgId: id },
        data: { isActive: true },
      });

      // Log the reactivation
      await tx.auditLog.create({
        data: {
          companyAdminId,
          action: 'INSTITUTE_REACTIVATED',
          entity: 'Organization',
          entityId: id,
        },
      });
    });

    return { message: 'Institute reactivated successfully' };
  }

  /**
   * Get institute statistics
   */
  async getStats(id: string) {
    const org = await this.prisma.organization.findUnique({ where: { id } });

    if (!org) {
      throw new NotFoundException('Institute not found');
    }

    const [teacherCount, testCount, attemptCount, studentCount, recentAttempts] = await Promise.all([
      this.prisma.user.count({ where: { orgId: id, isActive: true } }),
      this.prisma.test.count({ where: { orgId: id, isDeleted: false } }),
      this.prisma.attempt.count({ where: { test: { orgId: id } } }),
      this.prisma.student.count({ where: { orgId: id } }),
      this.prisma.attempt.findMany({
        where: { test: { orgId: id } },
        orderBy: { startedAt: 'desc' },
        take: 10,
        include: {
          student: { select: { name: true, email: true } },
          test: { select: { title: true } },
        },
      }),
    ]);

    return {
      teacherCount,
      testCount,
      attemptCount,
      studentCount,
      limits: {
        maxTeachers: org.maxTeachers,
        maxTests: org.maxTests,
        teachersUsed: teacherCount,
        testsUsed: testCount,
      },
      recentAttempts: recentAttempts.map((a) => ({
        id: a.id,
        testTitle: a.test.title,
        studentName: a.student.name,
        studentEmail: a.student.email,
        startedAt: a.startedAt,
        status: a.status,
        percentage: a.percentage,
      })),
    };
  }
}
