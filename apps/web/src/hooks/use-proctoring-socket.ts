'use client';

import { useEffect, useRef, useCallback, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import { useAuthStore } from '@/store/auth-store';

export interface RiskScore {
  total: number;
  breakdown: Record<string, number>;
  level: 'low' | 'medium' | 'high' | 'critical';
}

export interface CandidateEvent {
  attemptId: string;
  userId: string;
  type: string;
  timestamp: string;
  riskScore: RiskScore;
}

interface UseProctoringSocketOptions {
  /** The current exam attempt ID */
  attemptId?: string | undefined;
  /** The user ID for the current candidate */
  userId?: string | undefined;
  /** If set, join as admin watcher for this testId instead */
  adminTestId?: string | undefined;
  /** Organization ID (required for admin mode) */
  orgId?: string | undefined;
  /** Enable/disable the socket connection */
  enabled?: boolean | undefined;
  /** Callback when a candidate event arrives (admin mode) */
  onCandidateEvent?: ((event: CandidateEvent) => void) | undefined;
}

const SOCKET_URL = process.env.NEXT_PUBLIC_SOCKET_URL ?? 'http://localhost:4000';

export function useProctoringSocket({
  attemptId,
  userId,
  adminTestId,
  orgId,
  enabled = true,
  onCandidateEvent,
}: UseProctoringSocketOptions) {
  const socketRef = useRef<Socket | null>(null);
  const [connected, setConnected] = useState(false);
  const [riskScore, setRiskScore] = useState<RiskScore>({ total: 0, breakdown: {}, level: 'low' });
  const onCandidateEventRef = useRef(onCandidateEvent);
  onCandidateEventRef.current = onCandidateEvent;

  useEffect(() => {
    if (!enabled) return;

    const token = useAuthStore.getState().accessToken;
    const socket = io(SOCKET_URL, {
      transports: ['websocket'],
      auth: { token },
      autoConnect: true,
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      setConnected(true);

      // Candidate mode: join the attempt room
      if (attemptId && userId) {
        socket.emit('join-attempt', { attemptId, userId });
      }

      // Admin mode: watch a test
      if (adminTestId && orgId) {
        socket.emit('admin-watch', { testId: adminTestId, orgId });
      }
    });

    socket.on('disconnect', () => setConnected(false));

    // Listen for live risk score updates (candidate side)
    socket.on('risk-score-update', (data: { attemptId: string; riskScore: RiskScore }) => {
      setRiskScore(data.riskScore);
    });

    // Listen for candidate events (admin side)
    socket.on('candidate-event', (event: CandidateEvent) => {
      onCandidateEventRef.current?.(event);
    });

    // Listen for grading complete
    socket.on('grading-complete', () => {
      // Could navigate to results – handled at page level
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
      setConnected(false);
    };
  }, [enabled, attemptId, userId, adminTestId, orgId]);

  /** Send a proctoring event to the backend */
  const sendEvent = useCallback(
    (type: string, eventData?: Record<string, unknown>) => {
      if (!socketRef.current?.connected || !attemptId || !userId) return;
      socketRef.current.emit('proctor-event', {
        attemptId,
        userId,
        type,
        eventData,
      });
    },
    [attemptId, userId],
  );

  return { connected, riskScore, sendEvent };
}
