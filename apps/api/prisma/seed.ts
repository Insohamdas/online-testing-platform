import { PrismaClient, QuestionType, UserRole, OrgPlan, InstituteStatus } from '../src/generated/prisma';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main(): Promise<void> {
  console.info('🌱  Starting seed...');

  // ── Company Admin ──────────────────────────────────────────────────────────
  const companyAdminHash = await bcrypt.hash('Company@1234', 12);
  const companyAdmin = await prisma.companyAdmin.upsert({
    where: { email: 'admin@company.demo' },
    update: {},
    create: {
      email: 'admin@company.demo',
      passwordHash: companyAdminHash,
      name: 'Company Administrator',
      isSuperAdmin: true,
    },
  });
  console.info(`  ✓  Company Admin: ${companyAdmin.email}`);

  // ── Organization ──────────────────────────────────────────────────────────
  const org = await prisma.organization.upsert({
    where: { slug: 'demo-examforge' },
    update: {},
    create: {
      name: 'ExamForge Demo Institute',
      slug: 'demo-examforge',
      plan: OrgPlan.PRO,
      status: InstituteStatus.ACTIVE,
      maxTeachers: 10,
      maxTests: 100,
      onboardedAt: new Date(),
      brandingConfig: {
        primaryColor: '#6366f1',
        logoUrl: 'https://placehold.co/200x60?text=ExamForge',
      },
    },
  });
  console.info(`  ✓  Organization: ${org.name} (${org.id})`);

  // ── Users ──────────────────────────────────────────────────────────────────
  const adminHash = await bcrypt.hash('Admin@1234', 12);

  const admin = await prisma.user.upsert({
    where: { email: 'admin@examforge.demo' },
    update: {},
    create: {
      orgId: org.id,
      email: 'admin@examforge.demo',
      passwordHash: adminHash,
      role: UserRole.INSTITUTE_ADMIN,
      profile: { firstName: 'Alice', lastName: 'Admin', avatarUrl: null },
      isActive: true,
    },
  });
  console.info(`  ✓  Institute Admin: ${admin.email}`);

  const teacher = await prisma.user.upsert({
    where: { email: 'teacher@examforge.demo' },
    update: {},
    create: {
      orgId: org.id,
      email: 'teacher@examforge.demo',
      passwordHash: adminHash,
      role: UserRole.TEACHER,
      profile: { firstName: 'Bob', lastName: 'Teacher', avatarUrl: null },
      isActive: true,
    },
  });
  console.info(`  ✓  Teacher: ${teacher.email}`);

  // ── Students ────────────────────────────────────────────────────────────────
  const student1 = await prisma.student.upsert({
    where: { id: 'seed-student-001' },
    update: {},
    create: {
      id: 'seed-student-001',
      orgId: org.id,
      name: 'Charlie Student',
      email: 'charlie@student.demo',
      rollNumber: 'DEMO001',
      phone: '9876543210',
    },
  });
  console.info(`  ✓  Student: ${student1.name} (${student1.rollNumber})`);

  const student2 = await prisma.student.upsert({
    where: { id: 'seed-student-002' },
    update: {},
    create: {
      id: 'seed-student-002',
      orgId: org.id,
      name: 'Diana Student',
      email: 'diana@student.demo',
      rollNumber: 'DEMO002',
    },
  });
  console.info(`  ✓  Student: ${student2.name} (${student2.rollNumber})`);

  // ── Test ──────────────────────────────────────────────────────────────────
  const test = await prisma.test.upsert({
    where: { id: 'seed-test-001' },
    update: {},
    create: {
      id: 'seed-test-001',
      orgId: org.id,
      createdByUserId: teacher.id,
      accessCode: 'WEBDEV2024',
      title: 'Web Development Fundamentals',
      description: 'A comprehensive test covering HTML, CSS, and JavaScript basics.',
      instructions:
        'Read each question carefully. You have 30 minutes to complete this test. You may not go back to previous questions.',
      timeLimitMinutes: 30,
      shuffleQuestions: true,
      shuffleOptions: true,
      maxAttempts: 3,
      passingScore: 60,
      negativeMarking: false,
      isPublished: true,
      antiCheatConfig: {
        enforceFullscreen: true,
        disableCopyPaste: true,
        detectTabSwitch: true,
        detectMultipleFaces: false,
        detectNoFace: false,
        autoSubmitOnFlags: 10,
        blockVpn: false,
        detectMultipleDevices: false,
        webcamRequired: false,
      },
    },
  });
  console.info(`  ✓  Test: ${test.title} (Access Code: ${test.accessCode})`);

  // ── Section ────────────────────────────────────────────────────────────────
  const section = await prisma.section.upsert({
    where: { id: 'seed-section-001' },
    update: {},
    create: {
      id: 'seed-section-001',
      testId: test.id,
      title: 'General Web Concepts',
      order: 1,
    },
  });
  console.info(`  ✓  Section: ${section.title}`);

  // ── Questions (5 mixed types) ─────────────────────────────────────────────
  const questions = [
    {
      id: 'seed-q-001',
      type: QuestionType.MCQ,
      content: {
        text: 'Which HTML tag is used to define the largest heading?',
        htmlContent: '<p>Which HTML tag is used to define the largest heading?</p>',
      },
      options: [
        { id: 'o1', text: '<h6>', isCorrect: false },
        { id: 'o2', text: '<h1>', isCorrect: true },
        { id: 'o3', text: '<heading>', isCorrect: false },
        { id: 'o4', text: '<head>', isCorrect: false },
      ],
      correctAnswer: [{ id: 'o2', text: '<h1>', isCorrect: true }],
      marks: 2,
      negativeMarks: 0.5,
      difficulty: 1,
      explanation: '<h1> defines the most important (largest) heading in HTML.',
      order: 1,
    },
    {
      id: 'seed-q-002',
      type: QuestionType.TRUE_FALSE,
      content: {
        text: 'CSS stands for Cascading Style Sheets.',
        htmlContent: '<p>CSS stands for Cascading Style Sheets.</p>',
      },
      options: null,
      correctAnswer: true,
      marks: 1,
      negativeMarks: 0,
      difficulty: 1,
      explanation: 'CSS (Cascading Style Sheets) is a stylesheet language for describing the presentation of HTML documents.',
      order: 2,
    },
    {
      id: 'seed-q-003',
      type: QuestionType.MSQ,
      content: {
        text: 'Which of the following are valid JavaScript data types? (Select all that apply)',
        htmlContent: '<p>Which of the following are valid JavaScript data types? (Select all that apply)</p>',
      },
      options: [
        { id: 'o1', text: 'String', isCorrect: true },
        { id: 'o2', text: 'Integer', isCorrect: false },
        { id: 'o3', text: 'Boolean', isCorrect: true },
        { id: 'o4', text: 'Float', isCorrect: false },
        { id: 'o5', text: 'Symbol', isCorrect: true },
        { id: 'o6', text: 'Undefined', isCorrect: true },
      ],
      correctAnswer: [
        { id: 'o1', text: 'String', isCorrect: true },
        { id: 'o3', text: 'Boolean', isCorrect: true },
        { id: 'o5', text: 'Symbol', isCorrect: true },
        { id: 'o6', text: 'Undefined', isCorrect: true },
      ],
      marks: 3,
      negativeMarks: 1,
      difficulty: 2,
      explanation: 'JavaScript has 7 primitive types: String, Number, Boolean, Null, Undefined, Symbol, and BigInt. Integer and Float are not separate JS types.',
      order: 3,
    },
    {
      id: 'seed-q-004',
      type: QuestionType.SHORT_ANSWER,
      content: {
        text: 'What does the CSS property "display: flex" do? Explain in 2-3 sentences.',
        htmlContent: '<p>What does the CSS property <code>display: flex</code> do? Explain in 2-3 sentences.</p>',
        maxWords: 75,
      },
      options: null,
      correctAnswer: null,
      marks: 5,
      negativeMarks: 0,
      difficulty: 3,
      explanation: 'display: flex turns an element into a flex container, enabling the Flexbox layout model. Child elements become flex items that can be aligned and distributed efficiently.',
      order: 4,
    },
    {
      id: 'seed-q-005',
      type: QuestionType.CODING,
      content: {
        text: 'Write a JavaScript function `reverseString(str)` that takes a string and returns it reversed.',
        htmlContent: '<p>Write a JavaScript function <code>reverseString(str)</code> that takes a string and returns it reversed.</p>',
        language: 'javascript',
        starterCode: '/**\n * @param {string} str\n * @returns {string}\n */\nfunction reverseString(str) {\n  // your code here\n}\n',
        testCases: [
          { id: 'tc1', input: '"hello"', expectedOutput: '"olleh"', isHidden: false },
          { id: 'tc2', input: '"ExamForge"', expectedOutput: '"egrFomaxE"', isHidden: false },
          { id: 'tc3', input: '""', expectedOutput: '""', isHidden: true },
          { id: 'tc4', input: '"a"', expectedOutput: '"a"', isHidden: true },
        ],
      },
      options: null,
      correctAnswer: null,
      marks: 10,
      negativeMarks: 0,
      difficulty: 2,
      explanation: 'The most concise solution: return str.split("").reverse().join(""); or use Array.from(str).reverse().join("")',
      order: 5,
    },
  ];

  for (const q of questions) {
    await prisma.question.upsert({
      where: { id: q.id },
      update: {},
      create: {
        id: q.id,
        sectionId: section.id,
        type: q.type,
        content: q.content,
        options: q.options ?? undefined,
        correctAnswer: q.correctAnswer ?? undefined,
        marks: q.marks,
        negativeMarks: q.negativeMarks,
        difficulty: q.difficulty,
        mediaUrls: [],
        explanation: q.explanation,
        order: q.order,
      },
    });
    console.info(`  ✓  Question ${q.order}: ${q.type}`);
  }

  console.info('\n✅  Seed complete!');
  console.info('\nDemo credentials:');
  console.info('  Company Admin:    admin@company.demo       / Company@1234');
  console.info('  Institute Admin:  admin@examforge.demo     / Admin@1234');
  console.info('  Teacher:          teacher@examforge.demo   / Admin@1234');
  console.info('\nLink-based Exam Access:');
  console.info('  Access Code: WEBDEV2024');
  console.info('  Students: charlie@student.demo (DEMO001), diana@student.demo (DEMO002)');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => {
    void prisma.$disconnect();
  });
