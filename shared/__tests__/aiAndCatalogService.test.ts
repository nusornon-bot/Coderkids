import { describe, expect, it } from 'vitest';
import {
  buildTutorInteractionInput,
  buildTutorSystemInstruction,
  classifyGeminiError,
  isQuotaOrRateLimitError,
  sanitizeTutorHistory,
} from '../aiAndCatalogService.ts';

describe('aiAndCatalogService', () => {
  describe('isQuotaOrRateLimitError & classifyGeminiError', () => {
    it('classifies HTTP 402 prepayment credits depleted as QUOTA_DEPLETED with cooldown', () => {
      const err = new Error(
        'got status: 402 . {"error":{"code":402,"message":"Your prepayment credits are depleted.","status":"RESOURCE_EXHAUSTED"}}'
      );
      expect(isQuotaOrRateLimitError(err)).toBe(true);
      const classified = classifyGeminiError(err);
      expect(classified.httpStatus).toBe(402);
      expect(classified.errorCode).toBe('QUOTA_DEPLETED');
      expect(classified.isQuotaCooldown).toBe(true);
      expect(classified.userMessageThai).toContain('402');
    });

    it('classifies HTTP 429 rate-limit as RATE_LIMITED with cooldown', () => {
      const classified = classifyGeminiError({ status: 429, message: 'RESOURCE_EXHAUSTED' });
      expect(classified.httpStatus).toBe(429);
      expect(classified.errorCode).toBe('RATE_LIMITED');
      expect(classified.isQuotaCooldown).toBe(true);
    });

    it('classifies 403/API_KEY_INVALID without quota cooldown', () => {
      const classified = classifyGeminiError({ status: 403, message: 'PERMISSION_DENIED' });
      expect(classified.httpStatus).toBe(403);
      expect(classified.errorCode).toBe('API_KEY_INVALID');
      expect(classified.isQuotaCooldown).toBe(false);
    });

    it('classifies timeout errors as 504 TIMEOUT', () => {
      const classified = classifyGeminiError(new Error('Gemini API timeout'));
      expect(classified.httpStatus).toBe(504);
      expect(classified.errorCode).toBe('TIMEOUT');
      expect(classified.isQuotaCooldown).toBe(false);
    });
  });

  describe('sanitizeTutorHistory & buildTutorInteractionInput', () => {
    it('returns plain string input when history only has the local welcome message or errors', () => {
      const input = buildTutorInteractionInput(
        [
          { role: 'model', text: 'สวัสดีครับน้องๆ!' },
          { role: 'user', text: 'คำถามที่ error', isError: true },
          { role: 'model', text: 'แจ้งเตือน error', isError: true },
        ],
        'if-else คืออะไร'
      );
      expect(input).toBe('if-else คืออะไร');
    });

    it('strips leading welcome turn and enforces alternating user/model steps', () => {
      const cleaned = sanitizeTutorHistory([
        { role: 'model', text: 'ยินดีต้อนรับ' },
        { role: 'user', text: 'PDPA คืออะไร' },
        { role: 'model', text: 'กฎหมายคุ้มครองข้อมูลส่วนบุคคลครับ' },
        { role: 'user', text: 'ขอตัวอย่างเพิ่มเติม' },
      ]);
      expect(cleaned).toEqual([
        { role: 'user', text: 'PDPA คืออะไร' },
        { role: 'model', text: 'กฎหมายคุ้มครองข้อมูลส่วนบุคคลครับ' },
      ]);

      const steps = buildTutorInteractionInput(
        [
          { role: 'model', text: 'ยินดีต้อนรับ' },
          { role: 'user', text: 'PDPA คืออะไร' },
          { role: 'model', text: 'กฎหมายคุ้มครองข้อมูลส่วนบุคคลครับ' },
        ],
        'แล้วรหัส OTP แชร์ได้ไหม'
      );

      expect(steps).toEqual([
        { type: 'user_input', content: [{ type: 'text', text: 'PDPA คืออะไร' }] },
        { type: 'model_output', content: [{ type: 'text', text: 'กฎหมายคุ้มครองข้อมูลส่วนบุคคลครับ' }] },
        { type: 'user_input', content: [{ type: 'text', text: 'แล้วรหัส OTP แชร์ได้ไหม' }] },
      ]);
    });

    it('prefers nickname and safely clamps student context in system instruction', () => {
      const sys = buildTutorSystemInstruction({
        name: 'เด็กชาย ตัวอย่าง',
        nickname: 'น้องต้นกล้า',
        grade: 'ป.5/1',
        points: 120,
        activeModule: 'codingLab',
      });
      expect(sys).toContain('น้องต้นกล้า');
      expect(sys).toContain('ป.5/1');
      expect(sys).toContain('120 แต้ม');
      expect(sys).toContain('codingLab');
    });
  });
});
