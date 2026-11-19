import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service';
import { type User, type Prisma, UserRole } from '../generated/prisma';
import type { UpdateOrgDto } from './dto/update-org.dto';

@Injectable()
export class OrganizationsService {
  constructor(private readonly prisma: PrismaService) {}

  async getMyOrg(orgId: string) {
    const org = await this.prisma.organization.findUnique({
      where: { id: orgId },
      include: {
        _count: { select: { users: true, tests: true, students: true } },
      },
    });
    if (!org) throw new NotFoundException('Organization not found');
    return org;
  }

  async updateOrg(orgId: string, dto: UpdateOrgDto, requestUser: User) {
    this.assertOrgAdmin(requestUser);
    return this.prisma.organization.update({
      where: { id: orgId },
      data: {
        ...(dto.name && { name: dto.name }),
        ...(dto.customDomain !== undefined && { customDomain: dto.customDomain }),
        ...(dto.brandingConfig && { brandingConfig: dto.brandingConfig as Prisma.InputJsonValue }),
      },
    });
  }

  async getMembers(orgId: string, page = 1, limit = 20) {
    const skip = (page - 1) * limit;
    const [data, total] = await Promise.all([
      this.prisma.user.findMany({
        where: { orgId },
        skip,
        take: limit,
        select: { id: true, email: true, role: true, profile: true, createdAt: true, isActive: true },
        orderBy: { createdAt: 'asc' },
      }),
      this.prisma.user.count({ where: { orgId } }),
    ]);
    return { data, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async changeMemberRole(orgId: string, memberId: string, role: UserRole, requestUser: User) {
    this.assertOrgAdmin(requestUser);
    const member = await this.prisma.user.findFirst({ where: { id: memberId, orgId } });
    if (!member) throw new NotFoundException('Member not found');
    if (member.role === UserRole.INSTITUTE_ADMIN) throw new ForbiddenException('Cannot change institute admin role');
    return this.prisma.user.update({ where: { id: memberId }, data: { role } });
  }

  async removeMember(orgId: string, memberId: string, requestUser: User) {
    this.assertOrgAdmin(requestUser);
    const member = await this.prisma.user.findFirst({ where: { id: memberId, orgId } });
    if (!member) throw new NotFoundException('Member not found');
    if (member.role === UserRole.INSTITUTE_ADMIN) throw new ForbiddenException('Cannot remove the institute admin');
    await this.prisma.user.update({ where: { id: memberId }, data: { isActive: false } });
    return { message: 'Member deactivated' };
  }

  private assertOrgAdmin(user: User): void {
    if (user.role !== UserRole.INSTITUTE_ADMIN) {
      throw new ForbiddenException('Only institute admins can perform this action');
    }
  }
}
