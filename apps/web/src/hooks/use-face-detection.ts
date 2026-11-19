'use client';

import { useEffect, useRef, useState, useCallback } from 'react';

/**
 * Dynamically loads face-api.js models from the CDN and configures detection.
 * Runs face detection every `intervalMs` using the webcam feed.
 * Calls `onEvent` with 'no_face_detected' or 'multiple_faces' when anomalies occur.
 */

interface UseFaceDetectionOptions {
  /** Whether face detection is enabled */
  enabled?: boolean;
  /** Detection interval in milliseconds (default 5000) */
  intervalMs?: number;
  /** Callback when a proctoring event should be fired */
  onEvent: (type: 'no_face_detected' | 'multiple_faces', data: { faceCount: number }) => void;
}

type FaceApiModule = typeof import('face-api.js');

export function useFaceDetection({
  enabled = true,
  intervalMs = 5000,
  onEvent,
}: UseFaceDetectionOptions) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const faceApiRef = useRef<FaceApiModule | null>(null);
  const [modelsLoaded, setModelsLoaded] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [lastFaceCount, setLastFaceCount] = useState<number>(1);
  const [error, setError] = useState<string | null>(null);
  const onEventRef = useRef(onEvent);
  onEventRef.current = onEvent;

  // Load face-api.js dynamically and models from CDN
  const loadModels = useCallback(async () => {
    try {
      const faceapi = await import('face-api.js');
      faceApiRef.current = faceapi;

      const MODEL_URL = 'https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.12/model';

      await Promise.all([
        faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
        faceapi.nets.faceLandmark68TinyNet.loadFromUri(MODEL_URL),
      ]);

      setModelsLoaded(true);
    } catch (err) {
      console.error('[FaceDetection] Failed to load models:', err);
      setError('Failed to load face detection models');
    }
  }, []);

  // Start webcam
  const startCamera = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 320, height: 240, facingMode: 'user' },
        audio: false,
      });
      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);
    } catch (err) {
      console.error('[FaceDetection] Camera access denied:', err);
      setError('Camera access denied');
    }
  }, []);

  // Stop webcam
  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  // Run a single detection cycle
  const detectFaces = useCallback(async () => {
    const faceapi = faceApiRef.current;
    const video = videoRef.current;
    if (!faceapi || !video || video.readyState < 2) return;

    try {
      const detections = await faceapi
        .detectAllFaces(video, new faceapi.TinyFaceDetectorOptions({ inputSize: 224, scoreThreshold: 0.5 }));

      const count = detections.length;
      setLastFaceCount(count);

      if (count === 0) {
        onEventRef.current('no_face_detected', { faceCount: 0 });
      } else if (count > 1) {
        onEventRef.current('multiple_faces', { faceCount: count });
      }
    } catch (err) {
      console.error('[FaceDetection] Detection error:', err);
    }
  }, []);

  // Main lifecycle
  useEffect(() => {
    if (!enabled) return;

    let cancelled = false;

    (async () => {
      await loadModels();
      if (cancelled) return;
      await startCamera();
      if (cancelled) return;

      // Start detection loop
      intervalRef.current = setInterval(() => {
        void detectFaces();
      }, intervalMs);
    })();

    return () => {
      cancelled = true;
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      stopCamera();
    };
  }, [enabled, intervalMs, loadModels, startCamera, stopCamera, detectFaces]);

  return {
    videoRef,
    modelsLoaded,
    cameraActive,
    lastFaceCount,
    error,
  };
}
