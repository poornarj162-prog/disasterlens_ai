import exifr from 'exifr';
import { GeoLocationData, ImageMetadataInfo } from '../types/assessment';

export interface ExtractedImageInfo {
  dataUrl: string;
  base64: string;
  metadata: ImageMetadataInfo;
  gpsLocation: GeoLocationData | null;
}

const SUPPORTED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

const MAX_UPLOAD_BYTES = 15 * 1024 * 1024; // 15 MB

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read image file.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

function getImageDimensions(dataUrl: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      resolve({ width: img.naturalWidth, height: img.naturalHeight });
    };
    img.onerror = () => reject(new Error('The selected file is not a valid readable image.'));
    img.src = dataUrl;
  });
}

export function validateImageFile(file: File): void {
  const mime = (file.type || '').toLowerCase();
  if (!SUPPORTED_MIME_TYPES.has(mime)) {
    throw new Error(
      `Unsupported image format (${file.type || file.name}). Please upload a JPEG, PNG, or WebP photograph.`
    );
  }
  if (file.size === 0) {
    throw new Error('The selected image file is empty.');
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error(
      `Image size (${(file.size / (1024 * 1024)).toFixed(1)} MB) exceeds the 15 MB limit.`
    );
  }
}

export const MAX_ANALYSIS_DIMENSION_PX = 1600;
export const JPEG_COMPRESSION_QUALITY = 0.85;

export function calculateTargetDimensions(
  width: number,
  height: number,
  maxLongestSide = MAX_ANALYSIS_DIMENSION_PX
): { width: number; height: number; scale: number; resized: boolean } {
  const safeW = Math.max(1, Math.round(width || 1));
  const safeH = Math.max(1, Math.round(height || 1));
  const longest = Math.max(safeW, safeH);
  const scale = Math.min(1, maxLongestSide / longest);
  const targetW = Math.max(1, Math.round(safeW * scale));
  const targetH = Math.max(1, Math.round(safeH * scale));
  return {
    width: targetW,
    height: targetH,
    scale,
    resized: scale < 1,
  };
}

export function estimateBase64ByteLength(base64: string): number {
  const clean = base64.replace(/^data:[^;]+;base64,/, '').replace(/\s+/g, '');
  if (!clean) return 0;
  let padding = 0;
  if (clean.endsWith('==')) padding = 2;
  else if (clean.endsWith('=')) padding = 1;
  return Math.max(0, Math.floor((clean.length * 3) / 4) - padding);
}

export function formatFileSize(bytes?: number): string {
  if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes <= 0) {
    return 'Unknown size';
  }
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${Math.round(bytes / 1024)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

async function downscaleForAnalysis(
  dataUrl: string,
  mimeType: string
): Promise<{ base64: string; mimeType: string; compressedSizeBytes: number; width?: number; height?: number }> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const target = calculateTargetDimensions(
        img.naturalWidth || 1,
        img.naturalHeight || 1,
        MAX_ANALYSIS_DIMENSION_PX
      );
      const canvas = document.createElement('canvas');
      canvas.width = target.width;
      canvas.height = target.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        const rawBase64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
        resolve({
          base64: rawBase64,
          mimeType: mimeType === 'image/jpg' ? 'image/jpeg' : mimeType,
          compressedSizeBytes: estimateBase64ByteLength(rawBase64),
          width: img.naturalWidth || undefined,
          height: img.naturalHeight || undefined,
        });
        return;
      }

      ctx.drawImage(img, 0, 0, target.width, target.height);
      const outDataUrl = canvas.toDataURL('image/jpeg', JPEG_COMPRESSION_QUALITY);
      const jpegBase64 = outDataUrl.split(',')[1] || '';
      const jpegBytes = estimateBase64ByteLength(jpegBase64);

      const originalBase64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
      const originalBytes = estimateBase64ByteLength(originalBase64);

      // If image was not resized and re-encoding as JPEG 0.85 somehow grew larger than an already-small file, keep smaller bytes
      if (!target.resized && originalBytes > 0 && originalBytes < jpegBytes && originalBytes < 200_000) {
        resolve({
          base64: originalBase64,
          mimeType: mimeType === 'image/jpg' ? 'image/jpeg' : mimeType,
          compressedSizeBytes: originalBytes,
          width: target.width,
          height: target.height,
        });
        return;
      }

      resolve({
        base64: jpegBase64,
        mimeType: 'image/jpeg',
        compressedSizeBytes: jpegBytes,
        width: target.width,
        height: target.height,
      });
    };
    img.onerror = () => {
      const rawBase64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
      resolve({
        base64: rawBase64,
        mimeType,
        compressedSizeBytes: estimateBase64ByteLength(rawBase64),
      });
    };
    img.src = dataUrl;
  });
}

export async function extractImageAndExif(file: File): Promise<ExtractedImageInfo> {
  validateImageFile(file);

  // Read EXIF GNSS and drone metadata directly from the original un-resized file first
  const [parsedExif, gpsOnly, dataUrl] = await Promise.all([
    exifr
      .parse(file, {
        gps: true,
        tiff: true,
        exif: true,
      })
      .catch(() => null),
    exifr.gps(file).catch(() => null),
    readFileAsDataUrl(file),
  ]);

  const [dimensions, optimized] = await Promise.all([
    getImageDimensions(dataUrl),
    downscaleForAnalysis(dataUrl, file.type || 'image/jpeg'),
  ]);

  let gpsLocation: GeoLocationData | null = null;
  const lat = gpsOnly?.latitude ?? parsedExif?.latitude;
  const lng = gpsOnly?.longitude ?? parsedExif?.longitude;

  const cameraParts = [parsedExif?.Make, parsedExif?.Model]
    .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
    .map((v) => v.trim());
  const cameraModel = cameraParts.length > 0 ? cameraParts.join(' ') : undefined;

  const capturedAt =
    parsedExif?.DateTimeOriginal instanceof Date
      ? parsedExif.DateTimeOriginal.toISOString()
      : typeof parsedExif?.DateTimeOriginal === 'string'
        ? parsedExif.DateTimeOriginal
        : undefined;

  const altitudeMeters =
    typeof parsedExif?.GPSAltitude === 'number' && Number.isFinite(parsedExif.GPSAltitude)
      ? Math.round(parsedExif.GPSAltitude)
      : undefined;

  const focalLengthMm =
    typeof parsedExif?.FocalLength === 'number' && Number.isFinite(parsedExif.FocalLength)
      ? Number(parsedExif.FocalLength.toFixed(2))
      : undefined;

  const headingDegrees =
    typeof parsedExif?.GPSImgDirection === 'number' && Number.isFinite(parsedExif.GPSImgDirection)
      ? Math.round(parsedExif.GPSImgDirection)
      : undefined;

  if (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lng) <= 180 &&
    !(lat === 0 && lng === 0)
  ) {
    gpsLocation = {
      latitude: Number(lat.toFixed(6)),
      longitude: Number(lng.toFixed(6)),
      altitudeMeters,
      capturedAt,
      cameraModel,
      source: 'exif-gps',
      locationLabel: 'Verified Image EXIF GNSS position (GPS / NavIC / other)',
      estimatedRadiusMeters: 250,
    };
  }

  return {
    dataUrl,
    base64: optimized.base64,
    metadata: {
      fileName: file.name,
      mimeType: optimized.mimeType,
      fileSizeBytes: file.size,
      compressedSizeBytes: optimized.compressedSizeBytes,
      width: dimensions.width || undefined,
      height: dimensions.height || undefined,
      compressedWidth: optimized.width,
      compressedHeight: optimized.height,
      hasExifGps: gpsLocation !== null,
      cameraModel,
      capturedAt,
      focalLengthMm,
      altitudeMeters,
      headingDegrees,
    },
    gpsLocation,
  };
}

export async function urlToBase64(imageUrl: string): Promise<{ base64: string; mimeType: string }> {
  const response = await fetch(imageUrl);
  if (!response.ok) {
    throw new Error(`Could not load image asset (${response.status}).`);
  }
  const blob = await response.blob();
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to encode image asset.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to encode image asset.'));
    reader.readAsDataURL(blob);
  });

  const optimized = await downscaleForAnalysis(dataUrl, blob.type || 'image/jpeg');
  return {
    base64: optimized.base64,
    mimeType: optimized.mimeType,
  };
}
