import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service';
import type { User } from '../generated/prisma';
import { UserRole } from '../generated/prisma';
import type { CreateSectionDto, UpdateSectionDto } from './dto/section.dto';

@Injectable()
export class SectionsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(testId: string, dto: CreateSectionDto, user: User) {
    this.assertCanManage(user);
    await this.assertTestOwnership(testId, user.orgId);
    const count = await this.prisma.section.count({ where: { testId } });
    return this.prisma.section.create({
      data: { testId, title: dto.title, order: dto.order ?? count + 1 },
    });
  }

  async update(testId: string, sectionId: string, dto: UpdateSectionDto, user: User) {
    this.assertCanManage(user);
    await this.assertTestOwnership(testId, user.orgId);
    const section = await this.prisma.section.findFirst({ where: { id: sectionId, testId } });
    if (!section) throw new NotFoundException('Section not found');
    return this.prisma.section.update({
      where: { id: sectionId },
      data: { ...(dto.title && { title: dto.title }), ...(dto.order && { order: dto.order }) },
    });
  }

  async remove(testId: string, sectionId: string, user: User) {
    this.assertCanManage(user);
    await this.assertTestOwnership(testId, user.orgId);
    const section = await this.prisma.section.findFirst({ where: { id: sectionId, testId } });
    if (!section) throw new NotFoundException('Section not found');
    await this.prisma.section.delete({ where: { id: sectionId } });
    return { message: 'Section deleted' };
  }

  private assertCanManage(user: User): void {
    const allowed: UserRole[] = [UserRole.INSTITUTE_ADMIN, UserRole.TEACHER];
    if (!allowed.includes(user.role)) throw new ForbiddenException('Insufficient permissions');
  }

  private async assertTestOwnership(testId: string, orgId: string): Promise<void> {
    const test = await this.prisma.test.findFirst({ where: { id: testId, orgId } });
    if (!test) throw new NotFoundException('Test not found');
  }
}
