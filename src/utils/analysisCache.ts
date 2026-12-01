import { DisasterAssessment } from '../types/assessment';

export interface CacheKeyInput {
  fileName: string;
  fileSizeBytes: number;
  contentHash: string;
}

export interface CachedAnalysisEntry {
  key: string;
  fileName: string;
  fileSizeBytes: number;
  contentHash: string;
  assessment: DisasterAssessment;
  cachedAt: string;
}

function cloneAssessment(assessment: DisasterAssessment): DisasterAssessment {
  return JSON.parse(JSON.stringify(assessment)) as DisasterAssessment;
}

/**
 * Deterministic 64-bit FNV-1a fallback hash for environments without Web Crypto subtle digest.
 */
function fallbackFnv1aHash(bytes: Uint8Array): string {
  let hashHi = 0x811c9dc5;
  let hashLo = 0x9e3779b9;
  for (let i = 0; i < bytes.length; i++) {
    hashHi ^= bytes[i];
    hashHi = Math.imul(hashHi, 0x01000193);
    hashLo ^= bytes[i] ^ (i & 0xff);
    hashLo = Math.imul(hashLo, 0x85ebca6b);
  }
  return `${(hashHi >>> 0).toString(16).padStart(8, '0')}${(hashLo >>> 0).toString(16).padStart(8, '0')}`;
}

export async function computeContentHash(input: Blob | ArrayBuffer | Uint8Array): Promise<string> {
  let buffer: ArrayBuffer;
  if (input instanceof ArrayBuffer) {
    buffer = input;
  } else if (input instanceof Uint8Array) {
    buffer = input.buffer.slice(input.byteOffset, input.byteOffset + input.byteLength) as ArrayBuffer;
  } else {
    buffer = await input.arrayBuffer();
  }

  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.subtle) {
    const digest = await globalThis.crypto.subtle.digest('SHA-256', buffer);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }

  return fallbackFnv1aHash(new Uint8Array(buffer));
}

export function buildAnalysisCacheKey(input: CacheKeyInput): string {
  const safeName = input.fileName.trim();
  return `${safeName}::${input.fileSizeBytes}::${input.contentHash}`;
}

export class AnalysisResultCache {
  private readonly store = new Map<string, CachedAnalysisEntry>();

  get(input: CacheKeyInput): CachedAnalysisEntry | null {
    const key = buildAnalysisCacheKey(input);
    const entry = this.store.get(key);
    if (!entry) return null;
    return {
      ...entry,
      assessment: cloneAssessment(entry.assessment),
    };
  }

  has(input: CacheKeyInput): boolean {
    return this.store.has(buildAnalysisCacheKey(input));
  }

  set(input: CacheKeyInput, assessment: DisasterAssessment): CachedAnalysisEntry {
    const key = buildAnalysisCacheKey(input);
    const entry: CachedAnalysisEntry = {
      key,
      fileName: input.fileName,
      fileSizeBytes: input.fileSizeBytes,
      contentHash: input.contentHash,
      assessment: cloneAssessment(assessment),
      cachedAt: new Date().toISOString(),
    };
    this.store.set(key, entry);
    return entry;
  }

  clear(): void {
    this.store.clear();
  }

  get size(): number {
    return this.store.size;
  }
}

export const sessionAnalysisCache = new AnalysisResultCache();
