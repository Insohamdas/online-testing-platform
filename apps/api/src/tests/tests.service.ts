import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service';
import type { CreateTestDto } from './dto/create-test.dto';
import { type User, type Prisma, UserRole } from '../generated/prisma';

@Injectable()
export class TestsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateTestDto, user: User) {
    this.assertCanManageTests(user);
    const accessCode = await this.generateUniqueAccessCode();
    return this.prisma.test.create({
      data: {
        orgId: user.orgId,
        createdById: user.id,
        createdByUserId: user.id,
        accessCode,
        title: dto.title,
        description: dto.description,
        instructions: dto.instructions,
        timeLimitMinutes: dto.timeLimitMinutes,
        shuffleQuestions: dto.shuffleQuestions ?? false,
        shuffleOptions: dto.shuffleOptions ?? false,
        startTime: dto.startTime ? new Date(dto.startTime) : undefined,
        endTime: dto.endTime ? new Date(dto.endTime) : undefined,
        maxAttempts: dto.maxAttempts ?? 1,
        passingScore: dto.passingScore,
        negativeMarking: dto.negativeMarking ?? false,
        antiCheatConfig: dto.antiCheatConfig as Prisma.InputJsonValue | undefined,
      },
    });
  }

  async findAll(user: User, page = 1, limit = 20, search?: string) {
    const skip = (page - 1) * limit;
    // Teachers see only their own tests, Institute admins see all org tests
    const where = {
      orgId: user.orgId,
      isDeleted: false,
      ...(user.role === UserRole.TEACHER && { createdByUserId: user.id }),
      ...(search && { title: { contains: search, mode: 'insensitive' as const } }),
    };
    const [data, total] = await Promise.all([
      this.prisma.test.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          _count: { select: { sections: true, attempts: true } },
          createdBy: { select: { email: true, profile: true } },
        },
      }),
      this.prisma.test.count({ where }),
    ]);
    return { data, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async findOne(id: string, user: User) {
    const where = {
      id,
      orgId: user.orgId,
      isDeleted: false,
      // Teachers can only view their own tests
      ...(user.role === UserRole.TEACHER && { createdByUserId: user.id }),
    };
    const test = await this.prisma.test.findFirst({
      where,
      include: {
        sections: {
          orderBy: { order: 'asc' },
          include: {
            questions: { orderBy: { order: 'asc' } },
          },
        },
        createdBy: { select: { email: true, profile: true } },
      },
    });
    if (!test) throw new NotFoundException('Test not found');
    return test;
  }

  async update(id: string, dto: Partial<CreateTestDto>, user: User) {
    this.assertCanManageTests(user);
    await this.findOne(id, user);
    return this.prisma.test.update({
      where: { id },
      data: {
        ...(dto.title && { title: dto.title }),
        ...(dto.description !== undefined && { description: dto.description }),
        ...(dto.instructions !== undefined && { instructions: dto.instructions }),
        ...(dto.timeLimitMinutes !== undefined && { timeLimitMinutes: dto.timeLimitMinutes }),
        ...(dto.shuffleQuestions !== undefined && { shuffleQuestions: dto.shuffleQuestions }),
        ...(dto.shuffleOptions !== undefined && { shuffleOptions: dto.shuffleOptions }),
        ...(dto.startTime !== undefined && { startTime: dto.startTime ? new Date(dto.startTime) : null }),
        ...(dto.endTime !== undefined && { endTime: dto.endTime ? new Date(dto.endTime) : null }),
        ...(dto.maxAttempts !== undefined && { maxAttempts: dto.maxAttempts }),
        ...(dto.passingScore !== undefined && { passingScore: dto.passingScore }),
        ...(dto.negativeMarking !== undefined && { negativeMarking: dto.negativeMarking }),
        ...(dto.antiCheatConfig !== undefined && { antiCheatConfig: dto.antiCheatConfig as Prisma.InputJsonValue }),
      },
    });
  }

  async publish(id: string, user: User) {
    this.assertCanManageTests(user);
    const test = await this.findOne(id, user);
    if (test.isPublished) throw new BadRequestException('Test is already published');
    const questionCount = await this.prisma.question.count({
      where: { section: { testId: id } },
    });
    if (questionCount === 0) throw new BadRequestException('Cannot publish a test with no questions');
    const accessCode = test.accessCode ?? (await this.generateUniqueAccessCode());
    return this.prisma.test.update({ where: { id }, data: { isPublished: true, accessCode } });
  }

  async softDelete(id: string, user: User) {
    this.assertCanManageTests(user);
    await this.findOne(id, user);
    return this.prisma.test.update({ where: { id }, data: { isDeleted: true } });
  }

  async duplicate(id: string, user: User) {
    this.assertCanManageTests(user);
    const original = await this.findOne(id, user);
    const accessCode = await this.generateUniqueAccessCode();
    const newTest = await this.prisma.test.create({
      data: {
        orgId: original.orgId,
        createdById: user.id,
        createdByUserId: user.id,
        accessCode,
        title: `${original.title} (Copy)`,
        description: original.description,
        instructions: original.instructions,
        timeLimitMinutes: original.timeLimitMinutes,
        shuffleQuestions: original.shuffleQuestions,
        shuffleOptions: original.shuffleOptions,
        startTime: original.startTime,
        endTime: original.endTime,
        maxAttempts: original.maxAttempts,
        passingScore: original.passingScore,
        negativeMarking: original.negativeMarking,
        showResultToStudent: original.showResultToStudent,
        isPublished: false,
        antiCheatConfig:
          original.antiCheatConfig === null ? undefined : (original.antiCheatConfig as Prisma.InputJsonValue),
        studentFields:
          original.studentFields === null ? undefined : (original.studentFields as Prisma.InputJsonValue),
      },
    });
    for (const section of original.sections) {
      const newSection = await this.prisma.section.create({
        data: { testId: newTest.id, title: section.title, order: section.order },
      });
      for (const q of section.questions) {
        await this.prisma.question.create({
          data: {
            sectionId: newSection.id,
            type: q.type,
            marks: q.marks,
            negativeMarks: q.negativeMarks,
            difficulty: q.difficulty,
            mediaUrls: q.mediaUrls,
            explanation: q.explanation,
            order: q.order,
            content: q.content as Prisma.InputJsonValue,
            options: q.options === null ? undefined : (q.options as Prisma.InputJsonValue),
            correctAnswer: q.correctAnswer === null ? undefined : (q.correctAnswer as Prisma.InputJsonValue),
          },
        });
      }
    }
    return newTest;
  }

  private async generateUniqueAccessCode(): Promise<string> {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    for (let attempt = 0; attempt < 20; attempt++) {
      let code = '';
      for (let i = 0; i < 8; i++) {
        code += chars.charAt(Math.floor(Math.random() * chars.length));
      }
      const existing = await this.prisma.test.findFirst({ where: { accessCode: code } });
      if (!existing) return code;
    }
    throw new Error('Failed to generate unique access code');
  }

  private assertCanManageTests(user: User): void {
    const allowed: UserRole[] = [UserRole.INSTITUTE_ADMIN, UserRole.TEACHER];
    if (!allowed.includes(user.role)) throw new ForbiddenException('Insufficient permissions');
  }
}
