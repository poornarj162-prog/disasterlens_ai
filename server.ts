import 'dotenv/config';
import express, { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = 'gemini-4-hydrogen';
const MAX_IMAGE_BYTES = 15 * 1024 * 1024; // 15 MB
const RATE_LIMIT_WINDOW_MS = 60_000; // 1 minute
const RATE_LIMIT_MAX_REQUESTS = 10;

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function detectImageSignature(buffer: Buffer): 'image/jpeg' | 'image/png' | 'image/webp' | null {
  if (buffer.length < 12) return null;
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return 'image/png';
  }
  // WebP: "RIFF" .... "WEBP"
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}

const analysisResponseSchema = {
  type: Type.OBJECT,
  properties: {
    disasterType: {
      type: Type.STRING,
      description: 'Primary disaster or hazard category observed.',
    },
    overallSeverity: {
      type: Type.STRING,
      description: 'One of: Critical, Severe, Moderate, Minor, Minimal, Undetermined.',
    },
    severityConfidence: {
      type: Type.INTEGER,
      description: 'Confidence score from 0 to 100.',
    },
    severitySummary: {
      type: Type.STRING,
      description: '2-3 sentence damage severity summary citing visible evidence.',
    },
    affectedAreaSummary: {
      type: Type.STRING,
      description: '1-2 sentence summary of the affected footprint.',
    },
    estimatedAffectedPercent: {
      type: Type.INTEGER,
      description: 'Estimated percentage (0 to 100) of the visible scene impacted.',
    },
    imageObservations: {
      type: Type.STRING,
      description: 'Objective 2-3 sentence description of visible scene contents.',
    },
    detectedObjects: {
      type: Type.ARRAY,
      description: 'List 3 to 8 distinct visible people, vehicle groups, buildings, floodwater regions, or hazards.',
      items: {
        type: Type.OBJECT,
        properties: {
          label: { type: Type.STRING },
          category: {
            type: Type.STRING,
            description: 'One of: Person, Vehicle, Building, Flood Region, Infrastructure, Debris / Hazard.',
          },
          count: { type: Type.INTEGER },
          confidence: { type: Type.INTEGER },
          condition: { type: Type.STRING },
          notes: { type: Type.STRING },
          box2d: {
            type: Type.OBJECT,
            description: 'Bounding box in 0..1000 normalized image coordinates (ymin, xmin, ymax, xmax).',
            properties: {
              ymin: { type: Type.INTEGER },
              xmin: { type: Type.INTEGER },
              ymax: { type: Type.INTEGER },
              xmax: { type: Type.INTEGER },
            },
            required: ['ymin', 'xmin', 'ymax', 'xmax'],
          },
        },
        required: ['label', 'category', 'count', 'confidence', 'condition', 'notes', 'box2d'],
      },
    },
    infrastructureBreakdown: {
      type: Type.ARRAY,
      description: 'List 3 to 5 infrastructure categories (Buildings, Roadways, Vehicles, Utilities/Drainage).',
      items: {
        type: Type.OBJECT,
        properties: {
          category: { type: Type.STRING },
          status: {
            type: Type.STRING,
            description: 'One of: Destroyed / Collapsed, Severely Damaged / Flooded, Partially Impacted, Passable / Intact, Not Observed.',
          },
          affectedExtent: { type: Type.STRING },
          explanation: { type: Type.STRING },
          confidence: { type: Type.INTEGER },
        },
        required: ['category', 'status', 'affectedExtent', 'explanation', 'confidence'],
      },
    },
    recommendations: {
      type: Type.ARRAY,
      description: 'Always provide 2 to 4 prioritized emergency response recommendations linked to visible observations.',
      items: {
        type: Type.OBJECT,
        properties: {
          priority: {
            type: Type.STRING,
            description: 'One of: P1 - Immediate, P2 - Urgent, P3 - Sustainment.',
          },
          title: { type: Type.STRING },
          unitType: { type: Type.STRING },
          actionSteps: { type: Type.STRING },
          rationale: { type: Type.STRING },
          linkedObservations: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
        },
        required: ['priority', 'title', 'unitType', 'actionSteps', 'rationale', 'linkedObservations'],
      },
    },
    limitations: {
      type: Type.ARRAY,
      description: 'List 2 to 3 analytical limitations.',
      items: { type: Type.STRING },
    },
  },
  required: [
    'disasterType',
    'overallSeverity',
    'severityConfidence',
    'severitySummary',
    'affectedAreaSummary',
    'estimatedAffectedPercent',
    'imageObservations',
    'detectedObjects',
    'infrastructureBreakdown',
    'recommendations',
    'limitations',
  ],
};

async function generateWithRetry(
  ai: GoogleGenAI,
  effectiveMime: string,
  cleanBase64: string,
  promptText: string,
  systemInstruction: string
) {
  const maxAttempts = 2;
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await ai.models.generateContent({
        model: MODEL_NAME,
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: effectiveMime,
                data: cleanBase64,
              },
            },
            { text: promptText },
          ],
        },
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: analysisResponseSchema,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : '';
      const isTransient = msg.includes('503') || msg.includes('UNAVAILABLE');
      if (isTransient && attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, 800 * attempt));
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

const analysisRateBuckets = new Map<string, number[]>();

function analysisRateLimiter(req: Request, res: Response, next: NextFunction) {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  const windowStart = now - RATE_LIMIT_WINDOW_MS;

  const existing = analysisRateBuckets.get(ip) ?? [];
  const recent = existing.filter((ts) => ts > windowStart);

  if (recent.length >= RATE_LIMIT_MAX_REQUESTS) {
    const oldestInWindow = recent[0];
    const retryAfterSec = Math.max(1, Math.ceil((oldestInWindow + RATE_LIMIT_WINDOW_MS - now) / 1000));
    res.setHeader('Retry-After', String(retryAfterSec));
    res.setHeader('X-RateLimit-Limit', String(RATE_LIMIT_MAX_REQUESTS));
    res.setHeader('X-RateLimit-Remaining', '0');
    res.status(429).json({
      error: `Too many analysis requests. Limit is ${RATE_LIMIT_MAX_REQUESTS} requests per minute per IP. Please wait ${retryAfterSec} seconds and retry.`,
    });
    return;
  }

  recent.push(now);
  analysisRateBuckets.set(ip, recent);

  // Prune stale IPs opportunistically to keep memory bounded
  if (analysisRateBuckets.size > 500) {
    for (const [key, timestamps] of analysisRateBuckets.entries()) {
      if (timestamps.every((ts) => ts <= windowStart)) {
        analysisRateBuckets.delete(key);
      }
    }
  }

  res.setHeader('X-RateLimit-Limit', String(RATE_LIMIT_MAX_REQUESTS));
  res.setHeader('X-RateLimit-Remaining', String(Math.max(0, RATE_LIMIT_MAX_REQUESTS - recent.length)));
  next();
}

function sendSanitizedAiError(res: Response, err: unknown, contextLabel: string) {
  console.error(`Error in ${contextLabel}:`, err);
  const rawMessage = err instanceof Error ? err.message : '';
  const upper = rawMessage.toUpperCase();

  if (upper.includes('API_KEY_INVALID') || upper.includes('PERMISSION_DENIED') || upper.includes('UNAUTHENTICATED')) {
    res.status(403).json({
      error: 'The AI service rejected the server API credentials. Please verify GEMINI_API_KEY configuration.',
    });
    return;
  }
  if (upper.includes('RESOURCE_EXHAUSTED') || rawMessage.includes('429')) {
    res.status(429).json({
      error: 'AI analysis rate limit or quota reached. Please wait a moment and click Retry.',
    });
    return;
  }
  if (
    upper.includes('DEADLINE_EXCEEDED') ||
    upper.includes('TIMEOUT') ||
    (err instanceof Error && err.name === 'AbortError')
  ) {
    res.status(504).json({
      error: 'The AI analysis timed out before completing. Please retry with a smaller image.',
    });
    return;
  }
  res.status(502).json({
    error: 'The AI analysis service could not complete this request right now. Please click Retry.',
  });
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  // Security headers compatible with Vite dev/preview iframe and Leaflet map tiles
  app.use(
    helmet({
      frameguard: false,
      contentSecurityPolicy: false,
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );
  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  app.use(express.json({ limit: '20mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    const hasKey = Boolean(
      process.env.GEMINI_API_KEY?.trim() &&
        process.env.GEMINI_API_KEY?.trim() !== 'MY_GEMINI_API_KEY'
    );
    res.json({ ok: true, geminiConfigured: hasKey });
  });

  app.post('/api/analyze', analysisRateLimiter, async (req: Request, res: Response) => {
    try {
      const { imageBase64, mimeType, fileName, gpsSummary } = req.body ?? {};

      if (typeof imageBase64 !== 'string' || imageBase64.trim().length < 32) {
        res.status(400).json({ error: 'A valid base64-encoded image payload is required.' });
        return;
      }

      const normalizedMime = typeof mimeType === 'string' ? mimeType.toLowerCase().trim() : 'image/jpeg';
      if (!ALLOWED_MIME_TYPES.has(normalizedMime)) {
        res.status(415).json({
          error: `Unsupported image format (${normalizedMime}). Please upload a JPEG, PNG, or WebP photograph.`,
        });
        return;
      }

      const cleanBase64 = imageBase64.replace(/^data:[^;]+;base64,/, '').trim();
      const decodedBuffer = Buffer.from(cleanBase64, 'base64');

      if (decodedBuffer.length === 0) {
        res.status(400).json({ error: 'Uploaded image data could not be decoded.' });
        return;
      }

      if (decodedBuffer.length > MAX_IMAGE_BYTES) {
        res.status(413).json({
          error: 'Image exceeds the 15 MB analysis limit. Please upload a smaller photograph.',
        });
        return;
      }

      const detectedSignature = detectImageSignature(decodedBuffer);
      if (!detectedSignature) {
        res.status(415).json({
          error:
            'Unrecognized or corrupted image file. Only valid JPEG, PNG, and WebP photographs are supported.',
        });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error:
            'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets, or use Demonstration Mode to inspect pre-loaded scenarios.',
        });
        return;
      }

      const safeFileName =
        typeof fileName === 'string'
          ? fileName.replace(/[^\w.\- ]/g, '_').slice(0, 120)
          : 'uploaded_imagery';
      const safeGpsSummary =
        typeof gpsSummary === 'string'
          ? gpsSummary.slice(0, 200)
          : 'No EXIF GNSS position (GPS / NavIC / other) coordinates provided.';

      const systemInstruction = `You are DisasterLens AI, an emergency response vision analyst assisting Emergency Operations Centers (EOC) and Urban Search & Rescue (USAR) teams.

STRICT GROUNDING RULES:
1. Report ONLY people, vehicles, buildings, infrastructure, floodwaters, and hazards that are visibly present in the submitted image.
2. NEVER fabricate, guess, or hallucinate detections that cannot be seen. If no people are visible, do not report people.
3. Provide calibrated integer confidence scores (0-100) reflecting image clarity and occlusion.
4. For bounding boxes (box2d: {ymin, xmin, ymax, xmax} in 0..1000), include them when the target object or region is clearly localized.
5. Every emergency response recommendation must explain WHY it is suggested based on exact visible observations and remain advisory pending human commander verification.
6. You MUST populate all four arrays completely: detectedObjects (3-6 distinct visible items/groups), infrastructureBreakdown (3-4 infrastructure categories), recommendations (3 prioritized actions), and limitations (2-3 honest blind spots).`;

      const promptText = `Analyze this disaster / reconnaissance photograph for emergency assessment and response planning.
Filename: ${safeFileName}
Geolocation Context: ${safeGpsSummary}

Return complete structured JSON covering:
1. All visible people, vehicles, buildings, floodwater/hazard regions in detectedObjects.
2. Categorized damage evaluation in infrastructureBreakdown (Buildings, Roadways, Vehicles, Utilities/Flooding).
3. 3 prioritized, explainable recommendations in recommendations.
4. 2-3 analytical limitations in limitations.`;

      const response = await generateWithRetry(
        ai,
        detectedSignature,
        cleanBase64,
        promptText,
        systemInstruction
      );

      const rawText = (response?.text ?? '').trim();
      const finishReason = response?.candidates?.[0]?.finishReason;
      if (!rawText) {
        res.status(502).json({ error: 'Gemini returned an empty response for this image.' });
        return;
      }

      const cleanedJson = rawText
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();

      let parsed: Record<string, unknown>;
      try {
        parsed = JSON.parse(cleanedJson);
      } catch {
        const firstBrace = cleanedJson.indexOf('{');
        const lastBrace = cleanedJson.lastIndexOf('}');
        if (firstBrace !== -1 && lastBrace > firstBrace) {
          try {
            parsed = JSON.parse(cleanedJson.slice(firstBrace, lastBrace + 1));
          } catch (innerErr) {
            console.error('Gemini JSON parse error:', {
              finishReason,
              length: rawText.length,
              innerErr,
            });
            res.status(502).json({
              error: 'The AI vision service returned an unreadable response. Please click Retry.',
            });
            return;
          }
        } else {
          console.error('Gemini non-JSON response:', {
            finishReason,
            length: rawText.length,
          });
          res.status(502).json({
            error: 'The AI vision service returned an unreadable response. Please click Retry.',
          });
          return;
        }
      }

      const allowedSeverities = new Set([
        'Critical',
        'Severe',
        'Moderate',
        'Minor',
        'Minimal',
        'Undetermined',
      ]);
      const allowedCategories = new Set([
        'Person',
        'Vehicle',
        'Building',
        'Flood Region',
        'Infrastructure',
        'Debris / Hazard',
      ]);
      const allowedPriorities = new Set([
        'P1 - Immediate',
        'P2 - Urgent',
        'P3 - Sustainment',
      ]);

      const detectedObjects = Array.isArray(parsed.detectedObjects)
        ? parsed.detectedObjects.map((obj: Record<string, unknown>, idx: number) => {
            let validBox: [number, number, number, number] | undefined;
            const rawBox = obj.box2d;
            if (Array.isArray(rawBox) && rawBox.length === 4) {
              if (rawBox.every((n) => typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 1000)) {
                validBox = [rawBox[0], rawBox[1], rawBox[2], rawBox[3]];
              }
            } else if (rawBox && typeof rawBox === 'object') {
              const b = rawBox as Record<string, unknown>;
              const coords = [b.ymin, b.xmin, b.ymax, b.xmax];
              if (coords.every((n) => typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 1000)) {
                validBox = [
                  coords[0] as number,
                  coords[1] as number,
                  coords[2] as number,
                  coords[3] as number,
                ];
              }
            }

            return {
              id: `det-${idx + 1}`,
              label: String(obj.label ?? 'Observed Feature'),
              category: allowedCategories.has(String(obj.category))
                ? String(obj.category)
                : 'Infrastructure',
              count: Math.max(1, Math.round(Number(obj.count) || 1)),
              confidence: Math.min(100, Math.max(1, Math.round(Number(obj.confidence) || 70))),
              condition: String(obj.condition ?? 'Observed'),
              notes: String(obj.notes ?? ''),
              ...(validBox ? { box2d: validBox } : {}),
            };
          })
        : [];

      const infrastructureBreakdown = Array.isArray(parsed.infrastructureBreakdown)
        ? parsed.infrastructureBreakdown.map((item: Record<string, unknown>) => ({
            category: String(item.category ?? 'General Infrastructure'),
            status: String(item.status ?? 'Partially Impacted'),
            affectedExtent: String(item.affectedExtent ?? 'Observed in frame'),
            explanation: String(item.explanation ?? ''),
            confidence: Math.min(100, Math.max(1, Math.round(Number(item.confidence) || 75))),
          }))
        : [];

      const recommendations = Array.isArray(parsed.recommendations)
        ? parsed.recommendations.map((rec: Record<string, unknown>, idx: number) => ({
            id: `rec-${idx + 1}`,
            priority: allowedPriorities.has(String(rec.priority))
              ? String(rec.priority)
              : 'P2 - Urgent',
            title: String(rec.title ?? 'Field Verification Required'),
            unitType: String(rec.unitType ?? 'Assessment Team'),
            actionSteps: String(rec.actionSteps ?? ''),
            rationale: String(rec.rationale ?? ''),
            linkedObservations: Array.isArray(rec.linkedObservations)
              ? rec.linkedObservations.map(String)
              : [],
            reviewStatus: 'Pending Review',
          }))
        : [];

      const assessment = {
        id: `assess-${Date.now()}`,
        analysisSource: 'gemini-vision',
        modelUsed: MODEL_NAME,
        analyzedAt: new Date().toISOString(),
        disasterType: String(parsed.disasterType ?? 'Disaster Assessment'),
        overallSeverity: allowedSeverities.has(String(parsed.overallSeverity))
          ? String(parsed.overallSeverity)
          : 'Undetermined',
        severityConfidence: Math.min(
          100,
          Math.max(1, Math.round(Number(parsed.severityConfidence) || 75))
        ),
        severitySummary: String(parsed.severitySummary ?? ''),
        affectedAreaSummary: String(parsed.affectedAreaSummary ?? ''),
        estimatedAffectedPercent:
          typeof parsed.estimatedAffectedPercent === 'number'
            ? Math.min(100, Math.max(0, Math.round(parsed.estimatedAffectedPercent)))
            : null,
        imageObservations: String(parsed.imageObservations ?? ''),
        detectedObjects,
        infrastructureBreakdown,
        recommendations,
        limitations: Array.isArray(parsed.limitations) ? parsed.limitations.map(String) : [],
      };

      res.json({ assessment });
    } catch (err: unknown) {
      sendSanitizedAiError(res, err, '/api/analyze');
    }
  });

  app.post('/api/compare', analysisRateLimiter, async (req: Request, res: Response) => {
    try {
      const {
        beforeBase64,
        beforeMimeType,
        beforeFileName,
        afterBase64,
        afterMimeType,
        afterFileName,
      } = req.body ?? {};

      if (
        typeof beforeBase64 !== 'string' ||
        beforeBase64.trim().length < 32 ||
        typeof afterBase64 !== 'string' ||
        afterBase64.trim().length < 32
      ) {
        res.status(400).json({
          error: 'Both before and after base64-encoded images are required.',
        });
        return;
      }

      const normBeforeMime = String(beforeMimeType || 'image/jpeg').toLowerCase().trim();
      const normAfterMime = String(afterMimeType || 'image/jpeg').toLowerCase().trim();
      if (!ALLOWED_MIME_TYPES.has(normBeforeMime) || !ALLOWED_MIME_TYPES.has(normAfterMime)) {
        res.status(415).json({
          error: 'Unsupported image format. Please provide JPEG, PNG, or WebP images.',
        });
        return;
      }

      const cleanBefore = beforeBase64.replace(/^data:[^;]+;base64,/, '').trim();
      const cleanAfter = afterBase64.replace(/^data:[^;]+;base64,/, '').trim();
      const bufBefore = Buffer.from(cleanBefore, 'base64');
      const bufAfter = Buffer.from(cleanAfter, 'base64');

      if (bufBefore.length > MAX_IMAGE_BYTES || bufAfter.length > MAX_IMAGE_BYTES) {
        res.status(413).json({
          error: 'Each comparison image must be 15 MB or smaller.',
        });
        return;
      }

      const sigBefore = detectImageSignature(bufBefore);
      const sigAfter = detectImageSignature(bufAfter);
      if (!sigBefore || !sigAfter) {
        res.status(415).json({
          error: 'One or both uploaded files are not valid JPEG, PNG, or WebP images.',
        });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error:
            'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets.',
        });
        return;
      }

      const safeBeforeName = String(beforeFileName || 'before_image')
        .replace(/[^\w.\- ]/g, '_')
        .slice(0, 100);
      const safeAfterName = String(afterFileName || 'after_image')
        .replace(/[^\w.\- ]/g, '_')
        .slice(0, 100);

      const compareSchema = {
        type: Type.OBJECT,
        properties: {
          summary: { type: Type.STRING },
          changeCategories: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                areaOrFeature: { type: Type.STRING },
                changeType: {
                  type: Type.STRING,
                  description:
                    'One of: New Flooding, Structural Damage, Debris / Blocked Access, Unchanged, Other.',
                },
                description: { type: Type.STRING },
                confidence: { type: Type.INTEGER },
              },
              required: ['areaOrFeature', 'changeType', 'description', 'confidence'],
            },
          },
          limitations: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
        },
        required: ['summary', 'changeCategories', 'limitations'],
      };

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: {
          parts: [
            { text: `Image 1 (BEFORE): ${safeBeforeName}` },
            { inlineData: { mimeType: sigBefore, data: cleanBefore } },
            { text: `Image 2 (AFTER): ${safeAfterName}` },
            { inlineData: { mimeType: sigAfter, data: cleanAfter } },
            {
              text: 'Compare the BEFORE and AFTER images carefully. Describe visible disaster changes (new flooding, newly damaged or collapsed buildings, debris or blocked roads, and areas that appear unchanged). Never fabricate changes not supported by the two images, and list viewpoint/alignment limitations.',
            },
          ],
        },
        config: {
          systemInstruction:
            'You are DisasterLens AI performing honest before/after disaster change detection. Only report visual differences observable between Image 1 (BEFORE) and Image 2 (AFTER). If camera angle, lighting, or framing differs, explicitly note it in limitations.',
          responseMimeType: 'application/json',
          responseSchema: compareSchema,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      const rawText = (response?.text ?? '').trim();
      const cleaned = rawText
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();
      const parsed = JSON.parse(cleaned);

      const allowedChangeTypes = new Set([
        'New Flooding',
        'Structural Damage',
        'Debris / Blocked Access',
        'Unchanged',
        'Other',
      ]);

      const comparison = {
        analyzedAt: new Date().toISOString(),
        beforeFileName: safeBeforeName,
        afterFileName: safeAfterName,
        label: 'AI-estimated, not verified' as const,
        summary: String(parsed.summary ?? ''),
        changeCategories: Array.isArray(parsed.changeCategories)
          ? parsed.changeCategories.map((c: Record<string, unknown>) => ({
              areaOrFeature: String(c.areaOrFeature ?? 'Observed Area'),
              changeType: allowedChangeTypes.has(String(c.changeType))
                ? String(c.changeType)
                : 'Other',
              description: String(c.description ?? ''),
              confidence: Math.min(100, Math.max(1, Math.round(Number(c.confidence) || 70))),
            }))
          : [],
        limitations: Array.isArray(parsed.limitations) ? parsed.limitations.map(String) : [],
      };

      res.json({ comparison });
    } catch (err: unknown) {
      sendSanitizedAiError(res, err, '/api/compare');
    }
  });

  // Handle oversized JSON payloads gracefully
  app.use((err: unknown, _req: Request, res: Response, next: express.NextFunction) => {
    if (
      err &&
      typeof err === 'object' &&
      'type' in err &&
      (err as { type?: string }).type === 'entity.too.large'
    ) {
      res.status(413).json({
        error: 'Uploaded image payload is too large. Maximum supported size is 15 MB.',
      });
      return;
    }
    next(err);
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`DisasterLens AI server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start DisasterLens AI server:', err);
  process.exit(1);
});
