import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service';
import type { User, Prisma } from '../generated/prisma';
import { UserRole } from '../generated/prisma';
import type { CreateQuestionDto } from './dto/create-question.dto';

@Injectable()
export class QuestionsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(sectionId: string, dto: CreateQuestionDto, user: User) {
    this.assertCanManage(user);
    await this.assertSectionOwnership(sectionId, user.orgId);
    const count = await this.prisma.question.count({ where: { sectionId } });
    return this.prisma.question.create({
      data: {
        sectionId,
        type: dto.type,
        content: dto.content as Prisma.InputJsonValue,
        options: dto.options ? (dto.options as unknown as Prisma.InputJsonValue) : undefined,
        correctAnswer: dto.correctAnswer !== undefined ? (dto.correctAnswer as Prisma.InputJsonValue) : undefined,
        marks: dto.marks ?? 1,
        negativeMarks: dto.negativeMarks ?? 0,
        difficulty: dto.difficulty ?? 1,
        explanation: dto.explanation,
        order: dto.order ?? count + 1,
        mediaUrls: dto.mediaUrls ?? [],
      },
    });
  }

  async findAll(orgId: string, sectionId?: string, type?: string, page = 1, limit = 20) {
    const skip = (page - 1) * limit;
    const where = {
      ...(sectionId
        ? { sectionId }
        : { section: { test: { orgId, isDeleted: false } } }),
      ...(type && { type: type as never }),
    };
    const [data, total] = await Promise.all([
      this.prisma.question.findMany({
        where,
        skip,
        take: limit,
        orderBy: { order: 'asc' },
        include: { section: { select: { title: true, testId: true } } },
      }),
      this.prisma.question.count({ where }),
    ]);
    return { data, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async findOne(id: string, orgId: string) {
    const question = await this.prisma.question.findFirst({
      where: { id, section: { test: { orgId } } },
    });
    if (!question) throw new NotFoundException('Question not found');
    return question;
  }

  async update(id: string, dto: Partial<CreateQuestionDto>, user: User) {
    this.assertCanManage(user);
    await this.findOne(id, user.orgId);
    return this.prisma.question.update({
      where: { id },
      data: {
        ...(dto.type && { type: dto.type }),
        ...(dto.content && { content: dto.content as Prisma.InputJsonValue }),
        ...(dto.options !== undefined && { options: dto.options as unknown as Prisma.InputJsonValue }),
        ...(dto.correctAnswer !== undefined && { correctAnswer: dto.correctAnswer as Prisma.InputJsonValue }),
        ...(dto.marks !== undefined && { marks: dto.marks }),
        ...(dto.negativeMarks !== undefined && { negativeMarks: dto.negativeMarks }),
        ...(dto.difficulty !== undefined && { difficulty: dto.difficulty }),
        ...(dto.explanation !== undefined && { explanation: dto.explanation }),
        ...(dto.order !== undefined && { order: dto.order }),
        ...(dto.mediaUrls !== undefined && { mediaUrls: dto.mediaUrls }),
      },
    });
  }

  async remove(id: string, user: User) {
    this.assertCanManage(user);
    await this.findOne(id, user.orgId);
    await this.prisma.question.delete({ where: { id } });
    return { message: 'Question deleted' };
  }

  async addMediaUrl(id: string, url: string, user: User) {
    this.assertCanManage(user);
    const question = await this.findOne(id, user.orgId);
    return this.prisma.question.update({
      where: { id },
      data: { mediaUrls: { push: url } },
    });
  }

  async importQuestions(sectionId: string, questions: CreateQuestionDto[], user: User) {
    this.assertCanManage(user);
    await this.assertSectionOwnership(sectionId, user.orgId);
    const count = await this.prisma.question.count({ where: { sectionId } });
    const created = await this.prisma.$transaction(
      questions.map((q, i) =>
        this.prisma.question.create({
          data: {
            sectionId,
            type: q.type,
            content: q.content as Prisma.InputJsonValue,
            options: q.options ? (q.options as unknown as Prisma.InputJsonValue) : undefined,
            correctAnswer: (q.correctAnswer as never) ?? undefined,
            marks: q.marks ?? 1,
            negativeMarks: q.negativeMarks ?? 0,
            difficulty: q.difficulty ?? 1,
            explanation: q.explanation,
            order: q.order ?? count + i + 1,
            mediaUrls: q.mediaUrls ?? [],
          },
        }),
      ),
    );
    return { created: created.length, message: `Imported ${created.length} questions` };
  }

  async searchBank(orgId: string, query: string, page = 1, limit = 20) {
    const skip = (page - 1) * limit;
    const [data, total] = await Promise.all([
      this.prisma.question.findMany({
        where: {
          section: { test: { orgId } },
          OR: [
            { explanation: { contains: query, mode: 'insensitive' } },
          ],
        },
        skip,
        take: limit,
      }),
      this.prisma.question.count({
        where: {
          section: { test: { orgId } },
          OR: [
            { explanation: { contains: query, mode: 'insensitive' } },
          ],
        },
      }),
    ]);
    return { data, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  private assertCanManage(user: User): void {
    const allowed: UserRole[] = [UserRole.INSTITUTE_ADMIN, UserRole.TEACHER];
    if (!allowed.includes(user.role)) throw new ForbiddenException('Insufficient permissions');
  }

  private async assertSectionOwnership(sectionId: string, orgId: string): Promise<void> {
    const section = await this.prisma.section.findFirst({
      where: { id: sectionId, test: { orgId } },
    });
    if (!section) throw new NotFoundException('Section not found');
  }
}
