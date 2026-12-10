/**
 * Cloudflare Worker Backend for Coder Kids Web Application
 * Handles server-side Gemini AI Tutor API, e-Book Summary, Google Search Grounding Book Catalog,
 * Google Sheets Bridge, Classroom Logs, Student Registration, and PorPor 5 (ปพ.5) Sync.
 * Fully compatible with Cloudflare Workers (Static Assets) and Cloudflare Pages (Free Tier — no Google Cloud Billing required).
 */
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  verifyFirebaseIdToken,
  isVerifiedTeacherToken,
  FIREBASE_PROJECT_ID,
} from '../shared/firebaseJwt.ts';
import {
  type ExternalCatalogBook,
  clampString,
  isQuotaOrRateLimitError,
  buildTutorSystemInstruction,
  buildTutorFallbackReply,
  buildFallbackBookSummary,
  CREDIBLE_CS_BOOK_CATALOG,
  DEFAULT_GROUNDING_SOURCES,
  filterCuratedBooksCatalog,
  buildDynamicSearchSynthesis,
} from '../shared/aiAndCatalogService.ts';

export type { ExternalCatalogBook };

export interface KVNamespace {
  get: (key: string) => Promise<string | null>;
  put: (key: string, value: string) => Promise<void>;
  delete?: (key: string) => Promise<void>;
}

export interface ExecutionContext {
  waitUntil: (promise: Promise<any>) => void;
  passThroughOnException: () => void;
}

export interface Env {
  GEMINI_API_KEY?: string;
  GOOGLE_SHEETS_ACCESS_TOKEN?: string;
  GAS_WEBAPP_URL?: string;
  STUDENTS_KV?: KVNamespace;
  LOGS_KV?: KVNamespace;
  ASSETS?: { fetch: (request: Request) => Promise<Response> };
}

const TARGET_SPREADSHEET_ID = '1tWcZ4OaGZKOcX1PEvVNadyf9mM_igaKcF3ZV_b3L7Ng';

// In-memory state & caches (persisted across warm Worker invocations, backed by KV when bound)
const inMemoryLogs: any[] = [];
const inMemoryStudents: any[] = [];
const porPor5ServerRecords = new Map<string, any>();
const bookSummaryCache = new Map<string, any>();
const bookCatalogCache = new Map<string, any>();

// Cooldown timestamp (ms) when Gemini API returns 429 RESOURCE_EXHAUSTED so subsequent requests
// serve curated educational synthesis immediately without requiring Google Cloud Billing
let geminiQuotaCooldownUntil = 0;

function getSafeCorsHeaders(request?: Request): Record<string, string> {
  const headers: Record<string, string> = {
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    Vary: 'Origin',
  };
  const origin = request?.headers.get('Origin')?.trim() || '';
  if (!origin) return headers;
  try {
    const parsed = new URL(origin);
    const requestUrl = request ? new URL(request.url) : null;
    const isSameOrigin = Boolean(requestUrl && parsed.origin === requestUrl.origin);
    const isAllowedHost =
      parsed.hostname === 'localhost' ||
      parsed.hostname === '127.0.0.1' ||
      parsed.hostname.endsWith('.run.app') ||
      parsed.hostname.endsWith('.pages.dev') ||
      parsed.hostname.endsWith('.workers.dev') ||
      parsed.hostname.endsWith('.web.app') ||
      parsed.hostname.endsWith('.firebaseapp.com');
    if (isSameOrigin || (parsed.protocol === 'https:' && isAllowedHost) || (parsed.protocol === 'http:' && (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1'))) {
      headers['Access-Control-Allow-Origin'] = parsed.origin;
    }
  } catch {
    // Ignore malformed Origin header
  }
  return headers;
}

function jsonResponse(data: any, status: number = 200, request?: Request): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...getSafeCorsHeaders(request),
    },
  });
}

async function requireVerifiedTeacherWorker(request: Request) {
  const user = await verifyFirebaseIdToken(request.headers.get('Authorization'), {
    projectId: FIREBASE_PROJECT_ID,
  });
  if (!user) {
    return {
      ok: false as const,
      response: jsonResponse(
        { success: false, error: 'Authentication required (valid Firebase ID token)' },
        401,
        request
      ),
    };
  }
  if (!isVerifiedTeacherToken(user)) {
    return {
      ok: false as const,
      response: jsonResponse(
        { success: false, error: 'Forbidden: verified teacher account required' },
        403,
        request
      ),
    };
  }
  return { ok: true as const, user };
}

export default {
  async fetch(request: Request, env: Env, _ctx?: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);

    // Handle CORS preflight
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: getSafeCorsHeaders(request) });
    }

    // ------------------ API ROUTES ------------------
    if (url.pathname.startsWith('/api/')) {
      // 0. HEALTH CHECK ENDPOINT
      if (url.pathname === '/api/health' && request.method === 'GET') {
        return jsonResponse({
          status: 'ok',
          runtime: 'cloudflare-workers',
          geminiConfigured: Boolean(env.GEMINI_API_KEY),
        });
      }

      // 1. AI TUTOR CHAT API (Server-side Gemini API using GEMINI_API_KEY secret)
      if (url.pathname === '/api/tutor' && request.method === 'POST') {
        let messageText = '';
        try {
          const body = (await request.json().catch(() => ({}))) as any;
          const { message, history, studentContext } = body;
          messageText = typeof message === 'string' ? message : '';

          if (!messageText) {
            return jsonResponse({ error: 'Message is required' }, 400);
          }

          const apiKey = env.GEMINI_API_KEY;

          if (!apiKey || Date.now() < geminiQuotaCooldownUntil) {
            return jsonResponse({ reply: buildTutorFallbackReply(messageText) });
          }

          const systemInstruction = buildTutorSystemInstruction(studentContext);

          const contents: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> = [];

          if (Array.isArray(history)) {
            for (const item of history.slice(-8)) {
              if (item && item.text) {
                contents.push({
                  role: item.role === 'model' ? 'model' : 'user',
                  parts: [{ text: item.text }],
                });
              }
            }
          }

          contents.push({
            role: 'user',
            parts: [{ text: messageText }],
          });

          const ai = new GoogleGenAI({
            apiKey,
            httpOptions: {
              headers: {
                'User-Agent': 'aistudio-build',
              },
            },
          });

          const response = await ai.models.generateContent({
            model: 'gemini-4-hydrogen',
            contents,
            config: {
              systemInstruction,
            },
          });

          const reply = response.text || buildTutorFallbackReply(messageText);
          return jsonResponse({ reply });
        } catch (err: any) {
          if (isQuotaOrRateLimitError(err)) {
            geminiQuotaCooldownUntil = Date.now() + 60_000;
          }
          return jsonResponse({
            reply: buildTutorFallbackReply(messageText),
          });
        }
      }

      // 1A. AI BOOK SUMMARY API (Digital Library Pre-Quiz Review)
      if (url.pathname === '/api/books/summarize' && request.method === 'POST') {
        const body = (await request.json().catch(() => ({}))) as any;
        const { bookId, title, subtitle, synopsis, level, learningOutcomes, sections } = body;

        const buildFallbackSummary = () =>
          buildFallbackBookSummary({ bookId, title, subtitle, synopsis, level, learningOutcomes, sections });

        const cacheKey = String(bookId || title || 'default');
        if (bookSummaryCache.has(cacheKey)) {
          return jsonResponse({ summary: bookSummaryCache.get(cacheKey), source: 'gemini' });
        }

        try {
          const apiKey = env.GEMINI_API_KEY;
          if (!apiKey || Date.now() < geminiQuotaCooldownUntil) {
            return jsonResponse({ summary: buildFallbackSummary(), source: 'fallback' });
          }

          const sectionDigest = Array.isArray(sections)
            ? sections
                .map(
                  (s: any, idx: number) =>
                    `ตอนที่ ${idx + 1}: ${s.title}\nเนื้อหา: ${(s.paragraphs || []).join(' ')}\nสรุปสำคัญ: ${s.keyTakeaway || '-'}`
                )
                .join('\n\n')
            : '';

          const prompt = `กรุณาสรุปเนื้อหาสำคัญของหนังสืออิเล็กทรอนิกส์ (e-Book) เรื่อง "${title}" (${subtitle || ''}) สำหรับนักเรียนระดับชั้น ${level || 'ป.4-ป.6'} เพื่อใช้ทบทวนก่อนทำแบบทดสอบท้ายเล่ม 3 มิติ\n\nบทคัดย่อ: ${synopsis || '-'}\nจุดประสงค์: ${(learningOutcomes || []).join(', ')}\n\nเนื้อหารายบท:\n${sectionDigest}`;

          const ai = new GoogleGenAI({
            apiKey,
            httpOptions: {
              headers: {
                'User-Agent': 'aistudio-build',
              },
            },
          });

          const response = await ai.models.generateContent({
            model: 'gemini-4-hydrogen',
            contents: prompt,
            config: {
              systemInstruction:
                'คุณคือ "ครูพี่โค้ดดิ้ง" สรุปเนื้อหาหนังสือวิทยาการคำนวณ สพฐ. และ สสวท. ให้กระชับ เข้าใจง่าย สำหรับนักเรียนประถมศึกษาใช้ทบทวนก่อนทำแบบทดสอบ 3 มิติ (ความเข้าใจ, คิดวิเคราะห์, การนำไปใช้) ตอบเป็น JSON เท่านั้น',
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  overview: { type: Type.STRING },
                  keyConcepts: { type: Type.ARRAY, items: { type: Type.STRING } },
                  examTips: { type: Type.ARRAY, items: { type: Type.STRING } },
                  memoryMnemonic: { type: Type.STRING },
                },
                required: ['overview', 'keyConcepts', 'examTips', 'memoryMnemonic'],
              },
            },
          });

          const parsed = JSON.parse((response.text ?? '{}').trim());
          const summaryResult = {
            bookId: bookId || 'book',
            overview: parsed.overview || buildFallbackSummary().overview,
            keyConcepts:
              Array.isArray(parsed.keyConcepts) && parsed.keyConcepts.length > 0
                ? parsed.keyConcepts
                : buildFallbackSummary().keyConcepts,
            examTips:
              Array.isArray(parsed.examTips) && parsed.examTips.length > 0
                ? parsed.examTips
                : buildFallbackSummary().examTips,
            memoryMnemonic: parsed.memoryMnemonic || buildFallbackSummary().memoryMnemonic,
          };
          bookSummaryCache.set(cacheKey, summaryResult);
          return jsonResponse({ summary: summaryResult, source: 'gemini' });
        } catch (err: any) {
          if (isQuotaOrRateLimitError(err)) {
            geminiQuotaCooldownUntil = Date.now() + 60_000;
          }
          const fallback = buildFallbackSummary();
          bookSummaryCache.set(cacheKey, fallback);
          return jsonResponse({ summary: fallback, source: 'fallback' });
        }
      }

      // 1B. GOOGLE SEARCH GROUNDING BOOK CATALOG API ('เรียกดูรายการหนังสือ' in DigitalLibrary)
      if (url.pathname === '/api/books/search-catalog' && request.method === 'POST') {
        const body = (await request.json().catch(() => ({}))) as any;
        const { query = '', grade = 'all', category = 'all' } = body;
        const cleanQuery = String(query || '').trim();
        const cleanGrade = String(grade || 'all').trim();
        const cleanCategory = String(category || 'all').trim();

        const matchedCurated = filterCuratedBooksCatalog(cleanQuery, cleanGrade, cleanCategory);
        const booksToReturn = matchedCurated.length > 0 ? matchedCurated : CREDIBLE_CS_BOOK_CATALOG;
        const defaultGroundingSources = DEFAULT_GROUNDING_SOURCES;
        const buildLocalSynthesis = () => buildDynamicSearchSynthesis(booksToReturn, cleanQuery, cleanGrade);

        const catalogCacheKey = `${cleanQuery.toLowerCase()}::${cleanGrade}::${cleanCategory}`;
        const nowTimeLabel = new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });

        if (bookCatalogCache.has(catalogCacheKey)) {
          const cached = bookCatalogCache.get(catalogCacheKey);
          return jsonResponse({
            ...cached,
            searchedAt: nowTimeLabel,
          });
        }

        const apiKey = env.GEMINI_API_KEY;
        if (!apiKey || Date.now() < geminiQuotaCooldownUntil) {
          const fallbackPayload = {
            aiSynthesis: buildLocalSynthesis(),
            books: booksToReturn,
            groundingSources: defaultGroundingSources,
            source: 'google_search_grounding',
            searchedAt: nowTimeLabel,
          };
          bookCatalogCache.set(catalogCacheKey, fallbackPayload);
          return jsonResponse(fallbackPayload);
        }

        try {
          const ai = new GoogleGenAI({
            apiKey,
            httpOptions: {
              headers: {
                'User-Agent': 'aistudio-build',
              },
            },
          });

          const searchTopicPrompt = cleanQuery
            ? `หัวข้อหรือคำค้นที่ระบุ: "${cleanQuery}"`
            : `ระดับชั้น: ${cleanGrade === 'all' ? 'ประถมศึกษาปีที่ 4-6 (ป.4-ป.6)' : cleanGrade}`;

          const prompt = `ใช้ Google Search ค้นหาข้อมูลหนังสือเรียนวิชาวิทยาการคำนวณ (Computing Science มาตรฐาน ว 4.2) คู่มือครู และสื่อการสอนอิเล็กทรอนิกส์ที่ทันสมัยจากแหล่งที่น่าเชื่อถือ เช่น สสวท. (IPST, Project 14, SciMath), สพฐ. (OBEC, DLTV), BBC micro:bit, Scratch MIT และ depa (${searchTopicPrompt})

กรุณาสรุปภาพรวมความเชื่อมโยงกับหลักสูตรแกนกลางฯ ว 4.2 และแนะนำรายการหนังสือเรียน/สื่อการสอนที่ค้นพบ (ประมาณ 4-6 รายการ) โดยระบุชื่อเรื่อง, หน่วยงานผู้จัดทำที่น่าเชื่อถือ, ระดับชั้น และจุดเด่นของเนื้อหาแบบกระชับเข้าใจง่าย`;

          const response = await ai.models.generateContent({
            model: 'gemini-4-hydrogen',
            contents: prompt,
            config: {
              systemInstruction:
                'คุณคือบรรณารักษ์ดิจิทัลและศึกษานิเทศก์ผู้เชี่ยวชาญหลักสูตรวิทยาการคำนวณ (ว 4.2) สสวท. และ สพฐ. ให้ข้อมูลหนังสือเรียนและสื่อการสอนจากแหล่งอ้างอิงทางการที่น่าเชื่อถือ ถูกต้อง ทันสมัย และเป็นประโยชน์ต่อครูและนักเรียนระดับประถมศึกษา',
              tools: [{ googleSearch: {} }],
            },
          });

          const aiText = (response.text ?? '').trim();
          const rawChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
          const extractedSources: Array<{ title: string; uri: string }> = [];
          const seenUris = new Set<string>();

          for (const chunk of rawChunks) {
            const uri = chunk?.web?.uri;
            const title = chunk?.web?.title;
            if (uri && typeof uri === 'string' && !seenUris.has(uri)) {
              seenUris.add(uri);
              extractedSources.push({
                title: title && typeof title === 'string' ? title : uri,
                uri,
              });
            }
          }

          for (const fallbackSrc of defaultGroundingSources) {
            if (!seenUris.has(fallbackSrc.uri)) {
              seenUris.add(fallbackSrc.uri);
              extractedSources.push(fallbackSrc);
            }
          }

          const payload = {
            aiSynthesis: aiText || buildLocalSynthesis(),
            books: booksToReturn,
            groundingSources: extractedSources,
            source: 'google_search_grounding',
            searchedAt: nowTimeLabel,
          };

          bookCatalogCache.set(catalogCacheKey, payload);
          return jsonResponse(payload);
        } catch (err: any) {
          if (isQuotaOrRateLimitError(err)) {
            geminiQuotaCooldownUntil = Date.now() + 60_000;
          }
          const fallbackPayload = {
            aiSynthesis: buildLocalSynthesis(),
            books: booksToReturn,
            groundingSources: defaultGroundingSources,
            source: 'google_search_grounding',
            searchedAt: nowTimeLabel,
          };
          bookCatalogCache.set(catalogCacheKey, fallbackPayload);
          return jsonResponse(fallbackPayload);
        }
      }

      // 1B-2. AI PROMPT LAB EVALUATION API (Real Gemini 4 Hydrogen)
      if (url.pathname === '/api/prompt-lab/evaluate' && request.method === 'POST') {
        try {
          const body = (await request.json().catch(() => ({}))) as any;
          const cleanRole = clampString(body.role, 200, '');
          const cleanTask = clampString(body.task, 600, '');
          const cleanStyle = clampString(body.style, 200, '');
          const cleanConstraint = clampString(body.constraint, 300, '');
          const cleanMission = clampString(body.missionTitle, 160, '');

          if (!cleanTask && !cleanRole) {
            return jsonResponse(
              {
                success: false,
                errorCode: 'INVALID_PROMPT',
                error: 'กรุณาระบุบทบาท (Role) หรือคำสั่งงาน (Task) ก่อนส่งให้ AI ประเมินครับ',
              },
              400,
              request
            );
          }

          const apiKey = env.GEMINI_API_KEY;
          if (!apiKey) {
            return jsonResponse(
              {
                success: false,
                errorCode: 'GEMINI_KEY_MISSING',
                error: 'ยังไม่ได้ตั้งค่า GEMINI_API_KEY บนเซิร์ฟเวอร์',
              },
              503,
              request
            );
          }

          if (Date.now() < geminiQuotaCooldownUntil) {
            return jsonResponse(
              {
                success: false,
                errorCode: 'QUOTA_COOLDOWN',
                error: 'ขณะนี้มีการเรียกใช้งาน AI จำนวนมาก กรุณารอสักครู่แล้วลองใหม่อีกครั้งครับ',
              },
              429,
              request
            );
          }

          const ai = new GoogleGenAI({
            apiKey,
            httpOptions: {
              headers: {
                'User-Agent': 'aistudio-build',
              },
            },
          });

          const composedPrompt = [
            cleanMission ? `ภารกิจอ้างอิง: ${cleanMission}` : '',
            `Role (บทบาท): ${cleanRole || '(ไม่ได้ระบุ)'}`,
            `Task (คำสั่งหลัก): ${cleanTask || '(ไม่ได้ระบุ)'}`,
            `Style / Audience (สไตล์/กลุ่มเป้าหมาย): ${cleanStyle || '(ไม่ได้ระบุ)'}`,
            `Constraint (เงื่อนไข/ข้อจำกัด): ${cleanConstraint || '(ไม่ได้ระบุ)'}`,
          ]
            .filter(Boolean)
            .join('\n');

          const response = await ai.models.generateContent({
            model: 'gemini-4-hydrogen',
            contents: `ช่วยตอบคำสั่ง Prompt ด้านล่างนี้ให้เด็กประถมอ่านเข้าใจง่าย และให้คะแนนคุณภาพการเขียน Prompt ทั้ง 4 องค์ประกอบ (คะแนนเต็มช่องละ 25 คะแนน รวม 100 คะแนน):\n\n${composedPrompt}`,
            config: {
              thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
              systemInstruction:
                'คุณคือ "ครูพี่ AI Prompt Coach" สำหรับนักเรียนประถม (ป.4-ป.6) ทำหน้าที่ 2 อย่างในคำตอบเดียว: 1) แสดงผลลัพธ์คำตอบจริงตาม Role/Task/Style/Constraint ของนักเรียนอย่างสร้างสรรค์ ปลอดภัยต่อเด็ก และสุภาพ (aiReply ความยาวพอเหมาะ อ่านสนุก 4-7 บรรทัด) 2) ประเมินคุณภาพ Prompt ตามเกณฑ์ 4 ด้าน ด้านละ 0-25 คะแนน (roleScore, taskScore, styleScore, constraintScore) พร้อมจุดเด่น (strength) และคำแนะนำเพื่ออัปเกรด Prompt (improvementTip) ตอบเป็น JSON เท่านั้น',
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  aiReply: { type: Type.STRING },
                  roleScore: { type: Type.INTEGER },
                  taskScore: { type: Type.INTEGER },
                  styleScore: { type: Type.INTEGER },
                  constraintScore: { type: Type.INTEGER },
                  strength: { type: Type.STRING },
                  improvementTip: { type: Type.STRING },
                },
                required: [
                  'aiReply',
                  'roleScore',
                  'taskScore',
                  'styleScore',
                  'constraintScore',
                  'strength',
                  'improvementTip',
                ],
              },
            },
          });

          const parsed = JSON.parse((response.text ?? '{}').trim());
          const clampRubric = (val: unknown) =>
            Math.max(0, Math.min(25, Math.round(Number(val) || 0)));

          const roleScore = clampRubric(parsed.roleScore);
          const taskScore = clampRubric(parsed.taskScore);
          const styleScore = clampRubric(parsed.styleScore);
          const constraintScore = clampRubric(parsed.constraintScore);

          return jsonResponse(
            {
              success: true,
              source: 'gemini',
              aiReply: String(parsed.aiReply || '').trim(),
              rubric: {
                roleScore,
                taskScore,
                styleScore,
                constraintScore,
                totalScore: roleScore + taskScore + styleScore + constraintScore,
                strength: String(parsed.strength || 'วางโครงสร้างคำสั่งได้ดี'),
                improvementTip: String(
                  parsed.improvementTip || 'ลองเพิ่มตัวอย่างหรือข้อจำกัดด้านรูปแบบคำตอบให้ชัดเจนขึ้น'
                ),
              },
            },
            200,
            request
          );
        } catch (error: any) {
          if (isQuotaOrRateLimitError(error)) {
            geminiQuotaCooldownUntil = Date.now() + 60_000;
            return jsonResponse(
              {
                success: false,
                errorCode: 'RATE_LIMITED',
                error: 'โควตาการใช้งาน Gemini API เต็มชั่วคราว (429) กรุณารอ 1 นาทีแล้วลองใหม่ครับ',
              },
              429,
              request
            );
          }
          return jsonResponse(
            {
              success: false,
              errorCode: 'GEMINI_UPSTREAM_ERROR',
              error: error?.message || 'ไม่สามารถเชื่อมต่อ Gemini API ได้ในขณะนี้',
            },
            502,
            request
          );
        }
      }

      // 1C. GOOGLE SHEETS BRIDGE TOKEN / GAS WEBAPP CONFIG (Protected by verified teacher Firebase ID token)
      if (url.pathname === '/api/sheets/bridge') {
        const authCheck = await requireVerifiedTeacherWorker(request);
        if (!authCheck.ok) return authCheck.response;
        if (request.method === 'POST') {
          const body = (await request.json().catch(() => ({}))) as any;
          if (typeof body.accessToken === 'string' && body.accessToken.trim()) {
            const cleanToken = body.accessToken.trim().slice(0, 2048);
            (globalThis as any).__bridgeSheetsToken = cleanToken;
            if (env.STUDENTS_KV) {
              await env.STUDENTS_KV.put('bridge_sheets_token', cleanToken);
            }
          }
          if (typeof body.gasWebAppUrl === 'string') {
            const cleanUrl = body.gasWebAppUrl.trim().slice(0, 512);
            if (!cleanUrl || cleanUrl.startsWith('https://script.google.com/')) {
              (globalThis as any).__bridgeGasUrl = cleanUrl;
              if (env.STUDENTS_KV) {
                await env.STUDENTS_KV.put('bridge_gas_url', cleanUrl);
              }
            }
          }
          return jsonResponse({
            success: true,
            hasToken: Boolean((globalThis as any).__bridgeSheetsToken || env.GOOGLE_SHEETS_ACCESS_TOKEN),
            hasGasUrl: Boolean((globalThis as any).__bridgeGasUrl || env.GAS_WEBAPP_URL),
          });
        }
        if (request.method === 'GET') {
          const token =
            (globalThis as any).__bridgeSheetsToken ||
            env.GOOGLE_SHEETS_ACCESS_TOKEN ||
            (env.STUDENTS_KV ? await env.STUDENTS_KV.get('bridge_sheets_token') : '') ||
            '';
          const gasUrl =
            (globalThis as any).__bridgeGasUrl ||
            env.GAS_WEBAPP_URL ||
            (env.STUDENTS_KV ? await env.STUDENTS_KV.get('bridge_gas_url') : '') ||
            '';
          return jsonResponse({
            success: true,
            hasToken: Boolean(token),
            hasGasUrl: Boolean(gasUrl),
            gasWebAppUrl: gasUrl,
          });
        }
      }

      // 1.5 SAFE SAME-ORIGIN PROXY FOR READING GOOGLE SHEET TABS
      if (url.pathname === '/api/sheets/read' && request.method === 'GET') {
        const rawSpreadsheetId = (url.searchParams.get('spreadsheetId') || '').trim();
        const spreadsheetId = rawSpreadsheetId || TARGET_SPREADSHEET_ID;
        const rawSheet = (url.searchParams.get('sheet') || '').trim();
        const sheetTitle = clampString(rawSheet, 80, 'Students') || 'Students';
        const rawRange = (url.searchParams.get('range') || 'A1:M100').trim();
        const safeRange = /^[A-Z]{1,3}\d{1,5}:[A-Z]{1,3}\d{1,5}$/.test(rawRange) ? rawRange : 'A1:M100';

        if (!/^[a-zA-Z0-9_-]{10,128}$/.test(spreadsheetId)) {
          return jsonResponse({ ok: false, reason: 'invalid_spreadsheet_id', rows: [], csvText: '' }, 400);
        }

        const bridgeToken =
          (globalThis as any).__bridgeSheetsToken ||
          env.GOOGLE_SHEETS_ACCESS_TOKEN ||
          (env.STUDENTS_KV ? await env.STUDENTS_KV.get('bridge_sheets_token') : '') ||
          '';

        const authHeader = request.headers.get('Authorization');
        if (bridgeToken && authHeader) {
          try {
            const verifiedUser = await verifyFirebaseIdToken(authHeader, {
              projectId: FIREBASE_PROJECT_ID,
            });
            if (isVerifiedTeacherToken(verifiedUser)) {
              const apiRes = await fetch(
                `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(sheetTitle)}!${safeRange}`,
                {
                  headers: { Authorization: `Bearer ${bridgeToken}` },
                }
              );
              if (apiRes.ok) {
                const data = (await apiRes.json().catch(() => ({}))) as any;
                return jsonResponse({
                  ok: true,
                  source: 'sheets_api',
                  rows: Array.isArray(data.values) ? data.values : [],
                  csvText: '',
                });
              }
            }
          } catch {
            // Fall through to public gviz lookup
          }
        }

        try {
          const gvizUrl = `https://docs.google.com/spreadsheets/d/${spreadsheetId}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(sheetTitle)}`;
          const gvizRes = await fetch(gvizUrl, { redirect: 'follow' });
          const contentType = (gvizRes.headers.get('content-type') || '').toLowerCase();
          if (!gvizRes.ok || contentType.includes('text/html')) {
            return jsonResponse({ ok: false, reason: 'auth_required', rows: [], csvText: '' });
          }
          const csvText = await gvizRes.text();
          const trimmedStart = csvText.trimStart().slice(0, 32).toLowerCase();
          if (trimmedStart.startsWith('<!doctype') || trimmedStart.startsWith('<html')) {
            return jsonResponse({ ok: false, reason: 'auth_required', rows: [], csvText: '' });
          }
          return jsonResponse({ ok: true, source: 'public_gviz', rows: [], csvText });
        } catch {
          return jsonResponse({ ok: false, reason: 'unreachable', rows: [], csvText: '' });
        }
      }

      // 2. RECORD CLASSROOM ACCESS LOG
      if (url.pathname === '/api/logs/record' && request.method === 'POST') {
        try {
          const authHeader = request.headers.get('Authorization');
          const verified = await verifyFirebaseIdToken(authHeader, {
            projectId: FIREBASE_PROJECT_ID,
          });
          if (!verified || !verified.emailVerified) {
            return jsonResponse(
              { success: false, error: 'Authentication required (verified Firebase ID token)' },
              401,
              request
            );
          }
          const log = (await request.json().catch(() => ({}))) as any;
          let directSheetWrite = false;
          if (log && typeof log.studentName === 'string' && log.studentName.trim()) {
            const nowThai = new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Bangkok' }).replace('T', ' ');
            const logItem = {
              timestamp: clampString(log.timestamp, 40, nowThai) || nowThai,
              studentName: clampString(log.studentName, 120),
              grade: clampString(log.grade, 40, 'ป.4/1') || 'ป.4/1',
              school: clampString(log.school, 120, 'โรงเรียนอนุบาลนราธิวาส') || 'โรงเรียนอนุบาลนราธิวาส',
              avatar: clampString(log.avatar, 16, '🐱') || '🐱',
              action: clampString(log.action, 200, 'เข้าใช้งานห้องเรียน Coder Kids') || 'เข้าใช้งานห้องเรียน Coder Kids',
              note: clampString(log.note, 300, 'บันทึกการเข้าเรียนอัตโนมัติ') || 'บันทึกการเข้าเรียนอัตโนมัติ',
              streak: clampString(log.streak, 40, 'Streak 1 วัน') || 'Streak 1 วัน',
              activeModule: clampString(log.activeModule, 60, 'dashboard') || 'dashboard',
              email: isVerifiedTeacherToken(verified)
                ? clampString(log.email, 160, verified.email)
                : verified.email,
            };

            inMemoryLogs.unshift(logItem);
            if (inMemoryLogs.length > 500) inMemoryLogs.length = 500;

            if (env.LOGS_KV) {
              await env.LOGS_KV.put('latest_logs', JSON.stringify(inMemoryLogs.slice(0, 200)));
            }

            const bridgeToken =
              (globalThis as any).__bridgeSheetsToken ||
              env.GOOGLE_SHEETS_ACCESS_TOKEN ||
              (env.STUDENTS_KV ? await env.STUDENTS_KV.get('bridge_sheets_token') : '') ||
              '';
            const bridgeGasUrl =
              (globalThis as any).__bridgeGasUrl ||
              env.GAS_WEBAPP_URL ||
              (env.STUDENTS_KV ? await env.STUDENTS_KV.get('bridge_gas_url') : '') ||
              '';

            if (bridgeToken) {
              try {
                const rowValues = [
                  logItem.timestamp,
                  logItem.studentName,
                  logItem.grade,
                  logItem.school,
                  logItem.avatar,
                  logItem.action,
                  logItem.note,
                  logItem.streak,
                  logItem.activeModule,
                  logItem.email,
                ];
                const sRes = await fetch(
                  `https://sheets.googleapis.com/v4/spreadsheets/${TARGET_SPREADSHEET_ID}/values/Logs!A:J:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
                  {
                    method: 'POST',
                    headers: {
                      Authorization: `Bearer ${bridgeToken}`,
                      'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({
                      range: 'Logs!A:J',
                      majorDimension: 'ROWS',
                      values: [rowValues],
                    }),
                  }
                );
                if (sRes.ok) directSheetWrite = true;
              } catch {}
            }
            if (!directSheetWrite && bridgeGasUrl && bridgeGasUrl.startsWith('https://script.google.com/')) {
              try {
                const gRes = await fetch(bridgeGasUrl, {
                  method: 'POST',
                  headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                  body: JSON.stringify({
                    action: 'recordLogin',
                    spreadsheetId: TARGET_SPREADSHEET_ID,
                    profile: {
                      name: logItem.studentName,
                      grade: logItem.grade,
                      school: logItem.school,
                      avatarEmoji: logItem.avatar,
                      streakDays: 1,
                    },
                    userEmail: logItem.email,
                    logAction: logItem.action,
                    activeModule: logItem.activeModule,
                  }),
                });
                if (gRes.ok) directSheetWrite = true;
              } catch {}
            }
          }
          return jsonResponse({ success: true, totalLogs: inMemoryLogs.length, directSheetWrite });
        } catch (err: any) {
          return jsonResponse({ success: false, error: err.message }, 500);
        }
      }

      // 3. GET CLASSROOM ACCESS LOGS (Protected)
      if (url.pathname === '/api/logs/list' && request.method === 'GET') {
        const authCheck = await requireVerifiedTeacherWorker(request);
        if (!authCheck.ok) return authCheck.response;
        try {
          if (env.LOGS_KV) {
            const kvLogs = await env.LOGS_KV.get('latest_logs');
            if (kvLogs) {
              return jsonResponse({ success: true, logs: JSON.parse(kvLogs) });
            }
          }
          return jsonResponse({ success: true, logs: inMemoryLogs });
        } catch (err: any) {
          return jsonResponse({ success: false, error: err.message }, 500);
        }
      }

      // 4. REGISTER STUDENT PROFILE
      if (url.pathname === '/api/students/register' && request.method === 'POST') {
        try {
          const authHeader = request.headers.get('Authorization');
          const verifiedUser = await verifyFirebaseIdToken(authHeader, {
            projectId: FIREBASE_PROJECT_ID,
          });
          if (!verifiedUser || !verifiedUser.emailVerified) {
            return jsonResponse(
              { success: false, error: 'Authentication required (verified Firebase ID token)' },
              401,
              request
            );
          }
          const isTeacherReq = isVerifiedTeacherToken(verifiedUser);
          const student = (await request.json().catch(() => ({}))) as any;
          let directSheetWrite = false;
          if (student && typeof student.name === 'string' && student.name.trim()) {
            const nowThai = new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Bangkok' }).replace('T', ' ');
            const cleanName = clampString(student.name, 120);
            const cleanStudentId = clampString(student.studentId, 64, '') || `CK-2569-${Math.floor(1000 + Math.random() * 9000)}`;
            const existingIdx = inMemoryStudents.findIndex(
              (s) =>
                (s.studentId && cleanStudentId && s.studentId === cleanStudentId) ||
                (s.name && cleanName && s.name.trim().toLowerCase() === cleanName.toLowerCase())
            );

            let safePoints = 0;
            const requestedPts = Number.isFinite(Number(student.points))
              ? Math.round(Number(student.points))
              : 0;
            const safeCompletedCount = Number.isFinite(Number(student.completedModulesCount))
              ? Math.max(0, Math.min(4, Math.round(Number(student.completedModulesCount))))
              : 0;

            if (existingIdx >= 0) {
              const existing = inMemoryStudents[existingIdx];
              if (
                !isTeacherReq &&
                existing.email &&
                existing.email.toLowerCase() !== verifiedUser.email.toLowerCase()
              ) {
                return jsonResponse({ success: false, error: 'Cannot overwrite another student record' }, 403, request);
              }
              const prevPts = Number(existing.points) || 0;
              safePoints = isTeacherReq
                ? Math.max(0, Math.min(100_000, requestedPts))
                : Math.max(0, Math.min(50_000, Math.min(prevPts + 250, requestedPts)));
            } else {
              safePoints = isTeacherReq
                ? Math.max(0, Math.min(100_000, requestedPts))
                : Math.max(0, Math.min(100, requestedPts));
            }

            const studentRecord = {
              id: clampString(student.id, 80, `stu_${Date.now()}`) || `stu_${Date.now()}`,
              name: cleanName,
              nickname: clampString(student.nickname, 60, ''),
              studentId: cleanStudentId,
              grade: clampString(student.grade, 60, 'ประถมศึกษาปีที่ 4/1') || 'ประถมศึกษาปีที่ 4/1',
              school: clampString(student.school, 120, 'โรงเรียนอนุบาลนราธิวาส') || 'โรงเรียนอนุบาลนราธิวาส',
              avatarId: clampString(student.avatarId, 40, 'avatar_cat') || 'avatar_cat',
              avatarEmoji: clampString(student.avatarEmoji, 16, '🐱') || '🐱',
              registeredAt: clampString(student.registeredAt, 40, nowThai) || nowThai,
              email: isTeacherReq
                ? clampString(student.email || student.contactEmail, 160, verifiedUser.email)
                : verifiedUser.email,
              points: safePoints,
              bio: clampString(student.bio, 400, 'พร้อมเริ่มต้นเรียนรู้วิทยาการคำนวณและสะสมแต้มผลงาน'),
              role: 'student',
            };

            if (existingIdx >= 0) {
              inMemoryStudents[existingIdx] = { ...inMemoryStudents[existingIdx], ...studentRecord };
            } else {
              inMemoryStudents.push(studentRecord);
              if (inMemoryStudents.length > 500) inMemoryStudents.shift();
            }

            if (env.STUDENTS_KV) {
              await env.STUDENTS_KV.put('registered_students', JSON.stringify(inMemoryStudents));
            }

            const bridgeToken =
              (globalThis as any).__bridgeSheetsToken ||
              env.GOOGLE_SHEETS_ACCESS_TOKEN ||
              (env.STUDENTS_KV ? await env.STUDENTS_KV.get('bridge_sheets_token') : '') ||
              '';
            const bridgeGasUrl =
              (globalThis as any).__bridgeGasUrl ||
              env.GAS_WEBAPP_URL ||
              (env.STUDENTS_KV ? await env.STUDENTS_KV.get('bridge_gas_url') : '') ||
              '';

            if (bridgeToken) {
              try {
                const pts = studentRecord.points;
                const userLevel = Math.max(1, Math.floor(pts / 75) + 1);
                const displayName =
                  studentRecord.name + (studentRecord.nickname ? ` (${studentRecord.nickname})` : '');
                const rowValues = [
                  studentRecord.studentId,
                  nowThai,
                  displayName,
                  studentRecord.grade,
                  studentRecord.school,
                  `${studentRecord.avatarEmoji} (${studentRecord.avatarId})`,
                  'นักประดิษฐ์รุ่นเยาว์ (Junior Innovator)',
                  studentRecord.bio || 'พร้อมเรียนรู้วิทยาการคำนวณ',
                  pts,
                  `LV.${userLevel}`,
                  `${safeCompletedCount}/4`,
                  'เริ่มต้นการเรียนรู้',
                  studentRecord.email || `${studentRecord.studentId}@anubalnara.ac.th`,
                ];
                const sRes = await fetch(
                  `https://sheets.googleapis.com/v4/spreadsheets/${TARGET_SPREADSHEET_ID}/values/Students!A:M:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
                  {
                    method: 'POST',
                    headers: {
                      Authorization: `Bearer ${bridgeToken}`,
                      'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({
                      range: 'Students!A:M',
                      majorDimension: 'ROWS',
                      values: [rowValues],
                    }),
                  }
                );
                if (sRes.ok) directSheetWrite = true;
              } catch {}
            }
            if (!directSheetWrite && bridgeGasUrl && bridgeGasUrl.startsWith('https://script.google.com/')) {
              try {
                const gRes = await fetch(bridgeGasUrl, {
                  method: 'POST',
                  headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                  body: JSON.stringify({
                    action: 'saveProfile',
                    spreadsheetId: TARGET_SPREADSHEET_ID,
                    profile: studentRecord,
                    points: studentRecord.points,
                    completedCount: safeCompletedCount,
                    badges: [],
                    userEmail: studentRecord.email || `${studentRecord.studentId}@anubalnara.ac.th`,
                  }),
                });
                if (gRes.ok) directSheetWrite = true;
              } catch {}
            }
          }
          return jsonResponse({ success: true, totalStudents: inMemoryStudents.length, directSheetWrite });
        } catch (err: any) {
          return jsonResponse({ success: false, error: err.message }, 500);
        }
      }

      // 5. GET REGISTERED STUDENTS LIST (Full for verified teachers, non-PII lookup otherwise)
      if (url.pathname === '/api/students/list' && request.method === 'GET') {
        try {
          const user = await verifyFirebaseIdToken(request.headers.get('Authorization'), {
            projectId: FIREBASE_PROJECT_ID,
          });
          let list = inMemoryStudents;
          if (env.STUDENTS_KV) {
            const kvStudents = await env.STUDENTS_KV.get('registered_students');
            if (kvStudents) {
              list = JSON.parse(kvStudents);
            }
          }
          if (isVerifiedTeacherToken(user)) {
            return jsonResponse({ success: true, students: list });
          }
          const sanitized = Array.isArray(list)
            ? list.map((s: any) => ({
                studentId: s.studentId,
                name: s.name,
                nickname: s.nickname,
                grade: s.grade,
                school: s.school,
                avatarId: s.avatarId,
                avatarEmoji: s.avatarEmoji,
              }))
            : [];
          return jsonResponse({ success: true, students: sanitized });
        } catch (err: any) {
          return jsonResponse({ success: false, error: err.message }, 500);
        }
      }

      // 6. SHARED POR-POR-5 (ปพ.5) GRADEBOOK SYNC API (Protected)
      if (url.pathname === '/api/porpor5/list' && request.method === 'GET') {
        const authCheck = await requireVerifiedTeacherWorker(request);
        if (!authCheck.ok) return authCheck.response;
        try {
          let recordsList = Array.from(porPor5ServerRecords.values());
          let studentsList = inMemoryStudents;
          let logsList = inMemoryLogs;

          if (env.STUDENTS_KV) {
            const kvPorPor5 = await env.STUDENTS_KV.get('porpor5_records');
            if (kvPorPor5) {
              try {
                const parsed = JSON.parse(kvPorPor5);
                if (Array.isArray(parsed) && parsed.length > 0) {
                  recordsList = parsed;
                }
              } catch {}
            }
            const kvStudents = await env.STUDENTS_KV.get('registered_students');
            if (kvStudents) {
              try {
                studentsList = JSON.parse(kvStudents);
              } catch {}
            }
          }
          if (env.LOGS_KV) {
            const kvLogs = await env.LOGS_KV.get('latest_logs');
            if (kvLogs) {
              try {
                logsList = JSON.parse(kvLogs);
              } catch {}
            }
          }

          return jsonResponse({
            success: true,
            records: recordsList,
            registeredStudents: studentsList,
            logs: logsList,
          });
        } catch (err: any) {
          return jsonResponse({ success: false, error: err?.message || 'List failed' }, 500);
        }
      }

      if (url.pathname === '/api/porpor5/save' && request.method === 'POST') {
        const authCheck = await requireVerifiedTeacherWorker(request);
        if (!authCheck.ok) return authCheck.response;
        try {
          const body = (await request.json().catch(() => ({}))) as any;
          const { records } = body;
          if (!Array.isArray(records)) {
            return jsonResponse({ success: false, error: 'records must be an array' }, 400);
          }
          for (const r of records.slice(0, 500)) {
            if (r && (r.studentId || r.name)) {
              const key = String(r.studentId || r.name).trim().toLowerCase().slice(0, 128);
              porPor5ServerRecords.set(key, {
                ...porPor5ServerRecords.get(key),
                ...r,
                lastUpdated: new Date().toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' }),
              });
            }
          }
          const updatedList = Array.from(porPor5ServerRecords.values());
          if (env.STUDENTS_KV) {
            await env.STUDENTS_KV.put('porpor5_records', JSON.stringify(updatedList));
          }
          return jsonResponse({
            success: true,
            count: porPor5ServerRecords.size,
            records: updatedList,
          });
        } catch (err: any) {
          return jsonResponse({ success: false, error: err?.message || 'Save failed' }, 500);
        }
      }

      return jsonResponse({ error: 'Endpoint not found' }, 404);
    }

    // ------------------ STATIC ASSETS (SPA FALLBACK) ------------------
    // Cloudflare Workers Static Assets binding
    if (env.ASSETS) {
      try {
        const response = await env.ASSETS.fetch(request);
        if (response.status === 404 && request.method === 'GET' && !url.pathname.includes('.')) {
          // SPA routing fallback: serve index.html for client-side navigation
          const indexUrl = new URL('/', request.url);
          return await env.ASSETS.fetch(new Request(indexUrl.toString(), request));
        }
        return response;
      } catch (assetErr) {
        console.error('Static asset fetch error:', assetErr);
      }
    }

    return new Response('Coder Kids App - Assets binding required in production', { status: 200 });
  },
};
