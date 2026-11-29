import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../common/prisma/prisma.service';
import { UserRole, type User } from '../generated/prisma';
import { TestsService } from './tests.service';

const makeUser = (overrides: Partial<User> = {}): User => ({
  id: 'user-1',
  orgId: 'org-1',
  email: 'teacher@examora.io',
  passwordHash: 'hashed',
  role: UserRole.TEACHER,
  profile: { firstName: 'Ada', lastName: 'Lovelace' },
  isActive: true,
  createdAt: new Date('2026-01-01T00:00:00Z'),
  ...overrides,
});

describe('TestsService', () => {
  let service: TestsService;
  let testFindFirst: jest.Mock;
  let testCreate: jest.Mock;
  let testUpdate: jest.Mock;
  let testFindMany: jest.Mock;
  let testCount: jest.Mock;
  let questionCount: jest.Mock;

  beforeEach(() => {
    testFindFirst = jest.fn();
    testCreate = jest.fn();
    testUpdate = jest.fn();
    testFindMany = jest.fn();
    testCount = jest.fn();
    questionCount = jest.fn();

    const prismaMock = {
      test: {
        findFirst: testFindFirst,
        create: testCreate,
        update: testUpdate,
        findMany: testFindMany,
        count: testCount,
      },
      question: {
        count: questionCount,
      },
    } as unknown as PrismaService;

    service = new TestsService(prismaMock);
  });

  describe('create', () => {
    it('creates a test with a generated 8-char accessCode for a teacher', async () => {
      const user = makeUser();
      testFindFirst.mockResolvedValueOnce(null);
      testCreate.mockImplementationOnce(({ data }: { data: Record<string, unknown> }) =>
        Promise.resolve({ id: 'test-1', ...data }),
      );

      const created = await service.create(
        { title: 'Midterm Exam', timeLimitMinutes: 45, maxAttempts: 2 },
        user,
      );

      expect(created).toMatchObject({
        id: 'test-1',
        orgId: 'org-1',
        createdByUserId: 'user-1',
        title: 'Midterm Exam',
        timeLimitMinutes: 45,
        maxAttempts: 2,
      });
      expect(typeof created.accessCode).toBe('string');
      expect(created.accessCode).toHaveLength(8);
    });

    it('rejects roles that cannot manage tests', async () => {
      const companyAdmin = makeUser({ role: UserRole.COMPANY_ADMIN });

      await expect(service.create({ title: 'Unauthorized' }, companyAdmin)).rejects.toThrow(
        ForbiddenException,
      );
      expect(testCreate).not.toHaveBeenCalled();
    });
  });

  describe('publish', () => {
    it('throws BadRequestException when the test is already published', async () => {
      const user = makeUser();
      testFindFirst.mockResolvedValueOnce({
        id: 'test-1',
        isPublished: true,
        accessCode: 'ABCD1234',
        sections: [],
      });

      await expect(service.publish('test-1', user)).rejects.toThrow(BadRequestException);
      expect(testUpdate).not.toHaveBeenCalled();
    });

    it('throws BadRequestException when the test has zero questions', async () => {
      const user = makeUser();
      testFindFirst.mockResolvedValueOnce({
        id: 'test-1',
        isPublished: false,
        accessCode: 'ABCD1234',
        sections: [],
      });
      questionCount.mockResolvedValueOnce(0);

      await expect(service.publish('test-1', user)).rejects.toThrow(BadRequestException);
      expect(testUpdate).not.toHaveBeenCalled();
    });

    it('publishes a valid test and preserves existing accessCode', async () => {
      const user = makeUser({ role: UserRole.INSTITUTE_ADMIN });
      testFindFirst.mockResolvedValueOnce({
        id: 'test-1',
        isPublished: false,
        accessCode: 'EXIST123',
        sections: [],
      });
      questionCount.mockResolvedValueOnce(5);
      testUpdate.mockResolvedValueOnce({ id: 'test-1', isPublished: true, accessCode: 'EXIST123' });

      const result = await service.publish('test-1', user);

      expect(result).toEqual({ id: 'test-1', isPublished: true, accessCode: 'EXIST123' });
      expect(testUpdate).toHaveBeenCalledWith({
        where: { id: 'test-1' },
        data: { isPublished: true, accessCode: 'EXIST123' },
      });
    });
  });

  describe('findOne & softDelete', () => {
    it('throws NotFoundException when test is missing', async () => {
      testFindFirst.mockResolvedValueOnce(null);

      await expect(service.findOne('missing-id', makeUser())).rejects.toThrow(NotFoundException);
    });

    it('scopes findOne queries by createdByUserId for teachers', async () => {
      const teacher = makeUser({ id: 'teacher-42', role: UserRole.TEACHER });
      testFindFirst.mockResolvedValueOnce({ id: 'test-1', sections: [] });

      await service.findOne('test-1', teacher);

      expect(testFindFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: 'test-1',
            orgId: 'org-1',
            isDeleted: false,
            createdByUserId: 'teacher-42',
          },
        }),
      );
    });

    it('marks test isDeleted on softDelete', async () => {
      const user = makeUser();
      testFindFirst.mockResolvedValueOnce({ id: 'test-1', sections: [] });
      testUpdate.mockResolvedValueOnce({ id: 'test-1', isDeleted: true });

      const result = await service.softDelete('test-1', user);

      expect(result.isDeleted).toBe(true);
      expect(testUpdate).toHaveBeenCalledWith({
        where: { id: 'test-1' },
        data: { isDeleted: true },
      });
    });
  });
});

