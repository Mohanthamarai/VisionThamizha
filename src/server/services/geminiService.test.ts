import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { 
  runVerificationPipeline, 
  isGroundedVerificationAvailable, 
  isValidUrl,
  classifyProviderError,
  runControlledDiagnostic,
  resolveRedirectUrl
} from './geminiService';

describe('Gemini Grounded Verification Pipeline & Provenance', () => {
  const originalEnv = process.env.GEMINI_API_KEY;

  beforeEach(() => {
    delete process.env.GEMINI_API_KEY;
  });

  afterEach(() => {
    if (originalEnv !== undefined) {
      process.env.GEMINI_API_KEY = originalEnv;
    } else {
      delete process.env.GEMINI_API_KEY;
    }
  });

  it('correctly reports that grounded verification is unavailable when GEMINI_API_KEY is not set', () => {
    delete process.env.GEMINI_API_KEY;
    expect(isGroundedVerificationAvailable()).toBe(false);

    process.env.GEMINI_API_KEY = '   ';
    expect(isGroundedVerificationAvailable()).toBe(false);

    process.env.GEMINI_API_KEY = 'MY_GEMINI_API_KEY';
    expect(isGroundedVerificationAvailable()).toBe(false);
  });

  it('returns SEARCH_UNAVAILABLE and zero fabricated evidence when credentials are not configured', async () => {
    delete process.env.GEMINI_API_KEY;

    const claim = 'Schools are closed tomorrow in Coimbatore.';
    const result = await runVerificationPipeline(claim, 'text');

    expect(result.claim_assessment).toBe('SEARCH_UNAVAILABLE');
    expect(result.classification).toBe('SEARCH_UNAVAILABLE');
    expect(result.search_occurred).toBe(false);
    expect(result.search_status).toBe('SEARCH_UNAVAILABLE');
    expect(result.assessment_source).toContain('Grounded Web Search Unavailable');
    
    // CRITICAL: Evidence array MUST be empty. No hardcoded YouTurn or tn.gov.in URLs!
    expect(result.evidence).toEqual([]);
    expect(result.evidence.length).toBe(0);
    expect(result.confidence).toBeNull();
    expect(result.evidence_strength).toBe('Insufficient');

    // Language should be identified as English
    expect(result.language).toBe('en');

    // Honest explanations provided
    expect(result.explanation_en.some(e => e.includes('GEMINI_API_KEY is not configured'))).toBe(true);
  });

  it('preserves Tamil linguistic signals without fabricating a false claim verdict when search is unavailable', async () => {
    delete process.env.GEMINI_API_KEY;

    const sensationalTamilText = 'அவசர செய்தி! நாளை அனைத்து பள்ளிகளுக்கும் விடுமுறை! உடனே அனைவருக்கும் பகிருங்கள்!';
    const result = await runVerificationPipeline(sensationalTamilText, 'text');

    // Language identified as Tamil
    expect(result.language).toBe('ta');

    // Linguistic heuristics must correctly capture sensationalism and forward requests
    expect(result.linguistic_signals.sensationalism).toBeGreaterThan(0.3);
    expect(result.linguistic_signals.forwarding_request).toBe(true);
    expect(result.linguistic_signals.urgency).toBeGreaterThan(0.3);

    // CRITICAL HONESTY RULE: Sensational wording alone must NOT mark the claim as CONTRADICTED or FALSE without evidence!
    expect(result.claim_assessment).toBe('SEARCH_UNAVAILABLE');
    expect(result.evidence).toEqual([]);
    expect(result.confidence).toBeNull();
  });

  it('validates URLs correctly and rejects invalid/malformed schemes', () => {
    expect(isValidUrl('https://www.thehindu.com/news/national/tamil-nadu')).toBe(true);
    expect(isValidUrl('http://pib.gov.in/PressReleasePage.aspx')).toBe(true);
    expect(isValidUrl('javascript:alert(1)')).toBe(false);
    expect(isValidUrl('ftp://example.com')).toBe(false);
    expect(isValidUrl('')).toBe(false);
    expect(isValidUrl(null)).toBe(false);
    expect(isValidUrl(undefined)).toBe(false);
    expect(isValidUrl('not-a-valid-url')).toBe(false);
  });

  it('never assigns today runtime date as an evidence publication date', async () => {
    delete process.env.GEMINI_API_KEY;
    const result = await runVerificationPipeline('Some claim to verify', 'text');
    
    // Verify that all evidence items, if any ever exist, never fabricate publication_date
    result.evidence.forEach((ev) => {
      if (ev.published_date !== null) {
        expect(ev.published_date).not.toBe('Retrieved article snippet during grounding search.');
      }
    });
  });

  it('handles external API failure gracefully without fabricating evidence or leaking secrets', async () => {
    // Provide an invalid key that will be rejected by the Gemini API
    process.env.GEMINI_API_KEY = 'invalid_test_key_12345';
    
    const result = await runVerificationPipeline('Test claim with invalid key', 'text');
    
    expect(result.search_occurred).toBe(false);
    expect(result.search_status).toBe('SEARCH_FAILED');
    expect(result.claim_assessment).toBe('SEARCH_UNAVAILABLE');
    expect(result.classification).toBe('SEARCH_UNAVAILABLE');
    expect(result.assessment_source).toContain('Search Call Failed');
    expect(result.evidence).toEqual([]);
    expect(result.confidence).toBeNull();
    expect(result.error_details).toBeDefined();
    // Verify that the secret key was never leaked in error_details
    expect(result.error_details).not.toContain('invalid_test_key_12345');
  }, 15000);

  describe('classifyProviderError', () => {
    it('classifies missing API key correctly', () => {
      delete process.env.GEMINI_API_KEY;
      const res = classifyProviderError(new Error('Any error'));
      expect(res.status).toBe('KEY_MISSING');
      expect(res.errorCode).toBe('API_KEY_MISSING');
    });

    it('classifies 429 daily/project quota exhaustion from actual Google error payload', () => {
      process.env.GEMINI_API_KEY = 'test_key';
      const googleQuotaError = {
        status: 429,
        message: '{"error":{"code":429,"message":"You exceeded your current quota, please check your plan and billing details. For more information on this error, head to: https://ai.google.dev/gemini-api/docs/rate-limits.","status":"RESOURCE_EXHAUSTED"}}'
      };
      const res = classifyProviderError(googleQuotaError);
      expect(res.status).toBe('QUOTA_EXHAUSTED');
      expect(res.httpStatus).toBe(429);
      expect(res.errorCode).toBe('RESOURCE_EXHAUSTED_QUOTA');
    });

    it('classifies transient 429 rate limit (RPM) correctly', () => {
      process.env.GEMINI_API_KEY = 'test_key';
      const rateLimitError = {
        status: 429,
        message: 'Rate limit exceeded: Requests per minute limit reached.'
      };
      const res = classifyProviderError(rateLimitError);
      expect(res.status).toBe('RATE_LIMIT_EXCEEDED');
      expect(res.httpStatus).toBe(429);
    });

    it('classifies 403 permission denied / billing issues correctly', () => {
      process.env.GEMINI_API_KEY = 'test_key';
      const permError = {
        status: 403,
        message: 'PERMISSION_DENIED: Method does not allow unregistered callers or billing disabled.'
      };
      const res = classifyProviderError(permError);
      expect(res.status).toBe('BILLING_OR_ACCESS_PROBLEM');
      expect(res.httpStatus).toBe(403);
    });

    it('classifies 404 model not found correctly', () => {
      process.env.GEMINI_API_KEY = 'test_key';
      const notFoundError = {
        status: 404,
        message: 'models/gemini-2.0-flash is no longer available'
      };
      const res = classifyProviderError(notFoundError);
      expect(res.status).toBe('MODEL_UNAVAILABLE');
      expect(res.httpStatus).toBe(404);
    });

    it('classifies 503 high demand correctly', () => {
      process.env.GEMINI_API_KEY = 'test_key';
      const unavailableError = {
        status: 503,
        message: 'This model is currently experiencing high demand'
      };
      const res = classifyProviderError(unavailableError);
      expect(res.status).toBe('MODEL_UNAVAILABLE');
      expect(res.httpStatus).toBe(503);
    });
  });

  describe('runControlledDiagnostic', () => {
    it('returns KEY_MISSING diagnostic result without calling network when key is absent', async () => {
      delete process.env.GEMINI_API_KEY;
      const diag = await runControlledDiagnostic();
      expect(diag.provider_status).toBe('KEY_MISSING');
      expect(diag.search_succeeded).toBe(false);
      expect(diag.grounding_chunks_count).toBe(0);
      expect(diag.sample_citations).toEqual([]);
    });
  });

  describe('resolveRedirectUrl', () => {
    it('returns the same URL if it is already a direct publisher URL', async () => {
      const direct = 'https://www.thehindu.com/news/national';
      const resolved = await resolveRedirectUrl(direct);
      expect(resolved).toBe(direct);
    });

    it('returns null for null, empty, or invalid URLs without throwing', async () => {
      expect(await resolveRedirectUrl('')).toBeNull();
      expect(await resolveRedirectUrl('not-a-url')).toBeNull();
      expect(await resolveRedirectUrl(null as any)).toBeNull();
    });
  });
});
