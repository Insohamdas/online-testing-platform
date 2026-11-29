import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Logger } from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service';
import { EventEmitter2, OnEvent } from '@nestjs/event-emitter';
import { ProctoringService } from './proctoring.service';

@WebSocketGateway({
  cors: { origin: process.env.FRONTEND_URL ?? 'http://localhost:3000', credentials: true },
  namespace: '/',
})
export class ProctoringGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer() server: Server;
  private readonly logger = new Logger(ProctoringGateway.name);

  // attemptId → socketId map
  private readonly attemptRooms = new Map<string, Set<string>>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly eventEmitter: EventEmitter2,
    private readonly proctoringService: ProctoringService,
  ) {}

  handleConnection(client: Socket): void {
    this.logger.log(`Client connected: ${client.id}`);
  }

  handleDisconnect(client: Socket): void {
    this.logger.log(`Client disconnected: ${client.id}`);
    this.attemptRooms.forEach((sockets, attemptId) => {
      sockets.delete(client.id);
      if (sockets.size === 0) this.attemptRooms.delete(attemptId);
    });
  }

  @SubscribeMessage('join-attempt')
  async handleJoinAttempt(
    @MessageBody() data: { attemptId: string; studentId: string },
    @ConnectedSocket() client: Socket,
  ): Promise<void> {
    const { attemptId, studentId } = data;
    const attempt = await this.prisma.attempt.findFirst({
      where: { id: attemptId, studentId },
    });
    if (!attempt) {
      client.emit('error', { message: 'Attempt not found' });
      return;
    }
    await client.join(`attempt:${attemptId}`);
    if (!this.attemptRooms.has(attemptId)) this.attemptRooms.set(attemptId, new Set());
    this.attemptRooms.get(attemptId)!.add(client.id);
    client.emit('joined', { attemptId });
    this.logger.log(`Student ${studentId} joined attempt room ${attemptId}`);
  }

  @SubscribeMessage('proctor-event')
  async handleProctorEvent(
    @MessageBody() data: { attemptId: string; studentId: string; type: string; eventData?: unknown },
    @ConnectedSocket() _client: Socket,
  ): Promise<void> {
    const attempt = await this.prisma.attempt.findFirst({
      where: { id: data.attemptId, studentId: data.studentId },
    });
    if (!attempt) return;

    await this.prisma.proctorEvent.create({
      data: {
        attemptId: data.attemptId,
        type: data.type,
        data: data.eventData as never,
      },
    });

    // Calculate live risk score
    const riskScore = await this.proctoringService.getRiskScore(data.attemptId);

    // Notify admin watchers with risk score
    this.server.to(`admin:${attempt.testId}`).emit('candidate-event', {
      attemptId: data.attemptId,
      studentId: data.studentId,
      type: data.type,
      timestamp: new Date().toISOString(),
      riskScore,
    });

    // Broadcast updated risk score to the specific attempt room (for candidate UI)
    this.server.to(`attempt:${data.attemptId}`).emit('risk-score-update', {
      attemptId: data.attemptId,
      riskScore,
    });

    this.logger.log(
      `Proctor event [${data.type}] for attempt ${data.attemptId} — risk: ${riskScore.total} (${riskScore.level})`,
    );
  }

  @SubscribeMessage('admin-watch')
  async handleAdminWatch(
    @MessageBody() data: { testId: string; orgId: string },
    @ConnectedSocket() client: Socket,
  ): Promise<void> {
    await client.join(`admin:${data.testId}`);
    client.emit('admin-joined', { testId: data.testId });
    this.logger.log(`Admin watching test ${data.testId}`);
  }

  @OnEvent('attempt.graded')
  handleAttemptGraded(payload: {
    attemptId: string;
    studentId: string;
    totalScore: number;
    percentage: number;
    passed: boolean | null;
    status: string;
  }): void {
    this.server.to(`attempt:${payload.attemptId}`).emit('grading-complete', payload);
  }
}
