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
    return this.prisma.test.create({
      data: {
        orgId: user.orgId,
        createdById: user.id,
        createdByUserId: user.id,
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
    return this.prisma.test.update({ where: { id }, data: { isPublished: true } });
  }

  async softDelete(id: string, user: User) {
    this.assertCanManageTests(user);
    await this.findOne(id, user);
    return this.prisma.test.update({ where: { id }, data: { isDeleted: true } });
  }

  async duplicate(id: string, user: User) {
    this.assertCanManageTests(user);
    const original = await this.findOne(id, user);
    const { id: _id, createdAt: _c, updatedAt: _u, isPublished: _p, isDeleted: _d, createdBy: _cb, sections, ...testData } = original;
    const newTest = await this.prisma.test.create({
      data: {
        ...testData,
        createdByUserId: user.id,
        title: `${original.title} (Copy)`,
        isPublished: false,
        antiCheatConfig: testData.antiCheatConfig === null ? undefined : (testData.antiCheatConfig as Prisma.InputJsonValue),
        studentFields: testData.studentFields === null ? undefined : (testData.studentFields as Prisma.InputJsonValue),
      },
    });
    for (const section of sections) {
      const newSection = await this.prisma.section.create({
        data: { testId: newTest.id, title: section.title, order: section.order },
      });
      for (const q of section.questions) {
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const { id: _qid, createdAt: _qc, updatedAt: _qu, sectionId: _qs, answers: _qa, ...qData } = q as typeof q & { answers: unknown[] };
        await this.prisma.question.create({
          data: {
            ...qData,
            sectionId: newSection.id,
            content: qData.content as Prisma.InputJsonValue,
            options: qData.options === null ? undefined : (qData.options as Prisma.InputJsonValue),
            correctAnswer: qData.correctAnswer === null ? undefined : (qData.correctAnswer as Prisma.InputJsonValue),
          },
        });
      }
    }
    return newTest;
  }

  private assertCanManageTests(user: User): void {
    const allowed: UserRole[] = [UserRole.INSTITUTE_ADMIN, UserRole.TEACHER];
    if (!allowed.includes(user.role)) throw new ForbiddenException('Insufficient permissions');
  }
}
