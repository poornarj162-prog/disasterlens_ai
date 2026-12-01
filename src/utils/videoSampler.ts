import { VideoSampledFrame } from '../types/assessment';

const SUPPORTED_VIDEO_MIME = new Set(['video/mp4', 'video/webm']);
const MAX_VIDEO_BYTES = 30 * 1024 * 1024; // 30 MB

export function validateVideoFile(file: File): void {
  const mime = (file.type || '').toLowerCase();
  const ext = file.name.toLowerCase();
  const isMp4OrWebm =
    SUPPORTED_VIDEO_MIME.has(mime) || ext.endsWith('.mp4') || ext.endsWith('.webm');

  if (!isMp4OrWebm) {
    throw new Error(
      `Unsupported video format (${file.type || file.name}). Only MP4 and WebM videos are supported.`
    );
  }
  if (file.size === 0) {
    throw new Error('The selected video file is empty.');
  }
  if (file.size > MAX_VIDEO_BYTES) {
    throw new Error(
      `Video size (${(file.size / (1024 * 1024)).toFixed(1)} MB) exceeds the 30 MB limit.`
    );
  }
}

export function formatVideoTimestamp(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = (seconds % 60).toFixed(1).padStart(4, '0');
  return `${String(mins).padStart(2, '0')}:${secs}s`;
}

export async function sampleVideoFrames(
  file: File,
  intervalSeconds: number,
  maxFrames = 10,
  onSamplingProgress?: (current: number, total: number) => void
): Promise<VideoSampledFrame[]> {
  validateVideoFile(file);

  const clampedInterval = Math.max(1, Math.min(60, intervalSeconds));
  const clampedMaxFrames = Math.max(1, Math.min(10, maxFrames));

  const objectUrl = URL.createObjectURL(file);
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  video.src = objectUrl;

  try {
    await new Promise<void>((resolve, reject) => {
      video.onloadedmetadata = () => resolve();
      video.onerror = () =>
        reject(new Error('Browser could not decode this video file. Ensure it is a valid MP4 or WebM.'));
    });

    const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 0;
    if (duration <= 0) {
      throw new Error('Could not read a valid duration from the video file.');
    }

    const timestamps: number[] = [];
    for (let t = 0; t < duration && timestamps.length < clampedMaxFrames; t += clampedInterval) {
      timestamps.push(Number(t.toFixed(2)));
    }
    if (timestamps.length === 0) {
      timestamps.push(0);
    }

    const sourceW = video.videoWidth || 1280;
    const sourceH = video.videoHeight || 720;
    const scale = Math.min(1, 1280 / Math.max(sourceW, sourceH));
    const targetW = Math.max(1, Math.round(sourceW * scale));
    const targetH = Math.max(1, Math.round(sourceH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D context unavailable for frame sampling.');
    }

    const frames: VideoSampledFrame[] = [];

    for (let i = 0; i < timestamps.length; i++) {
      const ts = timestamps[i];
      onSamplingProgress?.(i + 1, timestamps.length);

      await new Promise<void>((resolve, reject) => {
        const onSeeked = () => {
          video.removeEventListener('seeked', onSeeked);
          video.removeEventListener('error', onErr);
          resolve();
        };
        const onErr = () => {
          video.removeEventListener('seeked', onSeeked);
          video.removeEventListener('error', onErr);
          reject(new Error(`Failed seeking video at ${ts}s.`));
        };
        video.addEventListener('seeked', onSeeked);
        video.addEventListener('error', onErr);
        video.currentTime = Math.min(ts, Math.max(0, duration - 0.05));
      });

      ctx.drawImage(video, 0, 0, targetW, targetH);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
      const base64 = dataUrl.split(',')[1] || '';

      frames.push({
        id: `frame-${i + 1}`,
        frameIndex: i + 1,
        timestampSec: ts,
        timestampLabel: formatVideoTimestamp(ts),
        dataUrl,
        base64,
        mimeType: 'image/jpeg',
        width: targetW,
        height: targetH,
        assessment: null,
      });
    }

    return frames;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
