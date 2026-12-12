import { GoogleGenAI, Type } from '@google/genai';
import { 
  AnalysisResult, 
  ClaimAssessment, 
  ClassificationType, 
  EvidenceItem, 
  ProviderDiagnosticResult, 
  ProviderStatus,
  RelevanceClassification,
  TemporalContext,
  UrlType 
} from '../../types';
import { preprocessTamilText } from './preprocessing';
import { analyzeLinguisticSignals } from './linguistic';
import { lookupSourceByUrlOrText } from './sources';
import { isSafeUrl, inspectAndVerifyCitation } from './pageInspector';
import { runMLClaimEvidence } from './mlClient';

let lastKnownProviderStatus: ProviderStatus = 'CONFIGURED_UNVERIFIED';

/**
 * Checks whether server-side Gemini API credentials are configured.
 */
export function isGroundedVerificationAvailable(): boolean {
  const apiKey = process.env.GEMINI_API_KEY;
  return Boolean(apiKey && apiKey.trim() && apiKey.trim() !== 'MY_GEMINI_API_KEY');
}

/**
 * Returns the last known provider status without making repeated network requests.
 */
export function getLastKnownProviderStatus(): ProviderStatus {
  if (!isGroundedVerificationAvailable()) {
    lastKnownProviderStatus = 'KEY_MISSING';
  }
  return lastKnownProviderStatus;
}

/**
 * Server-side initialization of Gemini SDK.
 * Never exposes the API key to frontend clients.
 */
function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !apiKey.trim() || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured on the server. Live search grounding is unavailable.');
  }
  return new GoogleGenAI({
    apiKey: apiKey.trim(),
    httpOptions: {
      headers: {
        'User-Agent': 'vision-thamizha-verification',
      },
    },
  });
}

/**
 * Validates that a string is a well-formed HTTP/HTTPS URL.
 */
export function isValidUrl(urlString?: string | null): boolean {
  if (!urlString || typeof urlString !== 'string') return false;
  try {
    const parsed = new URL(urlString.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Resolves Google Grounding redirect URLs (vertexaisearch.cloud.google.com/grounding-api-redirect/...)
 * to the actual destination publisher URL via HTTP 302/301 location header inspection.
 * Times out gracefully without throwing, and never crashes on network failure.
 */
export async function resolveRedirectUrl(url: string, timeoutMs: number = 2500): Promise<string | null> {
  if (!url || typeof url !== 'string' || !isValidUrl(url)) return null;
  const safety = isSafeUrl(url);
  if (!safety.safe) return null;

  // If it's already a direct publisher URL, return it directly
  if (!url.includes('grounding-api-redirect')) {
    return url;
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);

    // Use HEAD with redirect: 'manual' to inspect 302 location without fetching full body
    const res = await fetch(url, {
      method: 'HEAD',
      redirect: 'manual',
      signal: controller.signal,
    });
    clearTimeout(timeout);

    const location = res.headers.get('location');
    if (location && isValidUrl(location) && isSafeUrl(location).safe) {
      return location;
    }
    return null;
  } catch {
    // If HEAD fails or times out, return null rather than crashing
    return null;
  }
}

/**
 * Sanitize error message to prevent leaking any credential fragments or internal paths.
 */
function sanitizeErrorMessage(error: any): string {
  if (!error) return 'Unknown error occurred';
  const msg = typeof error === 'string' ? error : error.message || String(error);
  // Strip out any key=... query strings or headers
  return msg
    .replace(/key=[a-zA-Z0-9_\-]+/gi, 'key=[REDACTED]')
    .replace(/Bearer\s+[a-zA-Z0-9_\.\-]+/gi, 'Bearer [REDACTED]')
    .slice(0, 300);
}

/**
 * Classifies Google Gemini provider errors into structured states.
 * Distinguishes missing keys, unverified configs, 429 quota exhaustion vs transient rate limits,
 * billing/access restrictions, and model availability.
 */
export function classifyProviderError(err: any): {
  status: ProviderStatus;
  httpStatus: number | null;
  errorCode: string;
  message: string;
  resolutionAction: string;
} {
  const rawMsg = err?.message || String(err || '');
  const sanitized = sanitizeErrorMessage(err);

  // Extract HTTP status code if present
  let httpStatus: number | null = null;
  if (err?.status && typeof err.status === 'number') {
    httpStatus = err.status;
  } else {
    const statusMatch = rawMsg.match(/\b(400|401|403|404|429|500|502|503|504)\b/);
    if (statusMatch) {
      httpStatus = parseInt(statusMatch[1], 10);
    }
  }

  // 1. Missing Key
  if (!isGroundedVerificationAvailable()) {
    return {
      status: 'KEY_MISSING',
      httpStatus: null,
      errorCode: 'API_KEY_MISSING',
      message: 'GEMINI_API_KEY is not configured or is using default placeholder.',
      resolutionAction: 'Configure a valid GEMINI_API_KEY in the .env file.',
    };
  }

  // 2. Billing or Project Access Problem (403, 400 with API_KEY_INVALID, PERMISSION_DENIED)
  if (
    httpStatus === 403 ||
    rawMsg.includes('PERMISSION_DENIED') ||
    rawMsg.includes('API_KEY_INVALID') ||
    rawMsg.includes('API key not valid') ||
    rawMsg.includes('SERVICE_DISABLED') ||
    rawMsg.includes('unregistered callers')
  ) {
    return {
      status: 'BILLING_OR_ACCESS_PROBLEM',
      httpStatus: httpStatus || 403,
      errorCode: 'BILLING_OR_ACCESS_RESTRICTION',
      message: sanitized,
      resolutionAction:
        'Verify Google AI Studio API key validity, ensure the Generative Language API is enabled, and confirm project billing/region permissions.',
    };
  }

  // 3. 429 Quota Exhausted vs Rate Limit Exceeded
  if (
    httpStatus === 429 ||
    rawMsg.includes('RESOURCE_EXHAUSTED') ||
    rawMsg.includes('Too Many Requests') ||
    rawMsg.includes('quota')
  ) {
    const isPlanOrDailyQuota =
      /exceeded your current quota|plan and billing|daily|RequestsPerDay|quota metric/i.test(rawMsg);

    if (isPlanOrDailyQuota) {
      return {
        status: 'QUOTA_EXHAUSTED',
        httpStatus: 429,
        errorCode: 'RESOURCE_EXHAUSTED_QUOTA',
        message: sanitized,
        resolutionAction:
          'Current model quota is exhausted on your plan. Check Google AI Studio rate limits and billing. Use a model with active quota (e.g. gemini-2.5-flash) or attach billing.',
      };
    }

    return {
      status: 'RATE_LIMIT_EXCEEDED',
      httpStatus: 429,
      errorCode: 'RESOURCE_EXHAUSTED_RATE_LIMIT',
      message: sanitized,
      resolutionAction:
        'Short-term request rate limit exceeded (RPM/TPM). Pause requests or retry with bounded backoff.',
    };
  }

  // 4. Model Deprecated / Not Found
  if (httpStatus === 404 || rawMsg.includes('NOT_FOUND') || rawMsg.includes('is no longer available')) {
    return {
      status: 'MODEL_UNAVAILABLE',
      httpStatus: 404,
      errorCode: 'MODEL_NOT_FOUND',
      message: sanitized,
      resolutionAction:
        'The specified model is deprecated or not available in the v1beta API. Switch GEMINI_MODEL to gemini-2.5-flash.',
    };
  }

  // 5. 503 Model High Demand
  if (httpStatus === 503 || rawMsg.includes('UNAVAILABLE') || rawMsg.includes('high demand')) {
    return {
      status: 'MODEL_UNAVAILABLE',
      httpStatus: 503,
      errorCode: 'MODEL_OVERLOADED_503',
      message: sanitized,
      resolutionAction:
        'The model is currently experiencing high demand spikes from Google servers. Wait a few moments or switch to gemini-2.5-flash.',
    };
  }

  // Fallback
  return {
    status: 'PROVIDER_ERROR',
    httpStatus,
    errorCode: 'PROVIDER_ERROR',
    message: sanitized,
    resolutionAction: 'Check network connectivity and provider service health status.',
  };
}

/**
 * Call Gemini with bounded backoff retry (at most 1 retry for transient RATE_LIMIT_EXCEEDED).
 * Does NOT retry on daily quota exhaustion or billing errors.
 */
async function callGeminiWithBoundedRetry(
  ai: GoogleGenAI,
  params: any,
  maxRetries: number = 1
): Promise<any> {
  let attempt = 0;
  while (true) {
    try {
      return await ai.models.generateContent(params);
    } catch (err: any) {
      const classification = classifyProviderError(err);
      if (attempt < maxRetries && classification.status === 'RATE_LIMIT_EXCEEDED') {
        console.warn(
          `Transient 429 rate limit encountered. Waiting 1500ms before bounded retry (attempt ${attempt + 1}/${maxRetries})...`
        );
        await new Promise((res) => setTimeout(res, 1500));
        attempt++;
      } else {
        throw err;
      }
    }
  }
}

/**
 * Executes AT MOST ONE controlled provider request with Google Search Grounding.
 * Never called repeatedly or on every health check.
 * Reports sanitized HTTP error, provider status, configured model, and whether search grounding succeeded.
 */
export async function runControlledDiagnostic(): Promise<ProviderDiagnosticResult> {
  const configuredModel = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  const timestamp = new Date().toISOString();

  if (!isGroundedVerificationAvailable()) {
    lastKnownProviderStatus = 'KEY_MISSING';
    return {
      provider_status: 'KEY_MISSING',
      http_status: null,
      configured_model: configuredModel,
      grounding_supported: true,
      search_succeeded: false,
      grounding_chunks_count: 0,
      sample_citations: [],
      error_code: 'API_KEY_MISSING',
      error_message: 'GEMINI_API_KEY is not configured on the server.',
      resolution_action: 'Configure a valid GEMINI_API_KEY in the .env file.',
      timestamp,
    };
  }

  try {
    const ai = getGeminiClient();
    const response = await ai.models.generateContent({
      model: configuredModel,
      contents: 'Provide a 1-sentence factual update on India semiconductor manufacturing mission.',
      config: {
        tools: [{ googleSearch: {} }],
      },
    });

    const groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
    const citations = groundingChunks
      .filter((c: any) => c?.web?.uri && isValidUrl(c.web.uri))
      .map((c: any) => ({
        title: c.web?.title || 'Web Citation',
        uri: c.web?.uri,
      }));

    if (citations.length > 0) {
      lastKnownProviderStatus = 'PROVIDER_SUCCESS';
      return {
        provider_status: 'PROVIDER_SUCCESS',
        http_status: 200,
        configured_model: configuredModel,
        grounding_supported: true,
        search_succeeded: true,
        grounding_chunks_count: citations.length,
        sample_citations: citations.slice(0, 3),
        resolution_action: 'Provider and Google Search Grounding are fully functional.',
        timestamp,
      };
    } else {
      lastKnownProviderStatus = 'SEARCH_EMPTY';
      return {
        provider_status: 'SEARCH_EMPTY',
        http_status: 200,
        configured_model: configuredModel,
        grounding_supported: true,
        search_succeeded: false,
        grounding_chunks_count: 0,
        sample_citations: [],
        resolution_action: 'Search grounding executed but no citations were returned for the probe.',
        timestamp,
      };
    }
  } catch (err: any) {
    const classification = classifyProviderError(err);
    lastKnownProviderStatus = classification.status;
    return {
      provider_status: classification.status,
      http_status: classification.httpStatus,
      configured_model: configuredModel,
      grounding_supported: true,
      search_succeeded: false,
      grounding_chunks_count: 0,
      sample_citations: [],
      error_code: classification.errorCode,
      error_message: classification.message,
      resolution_action: classification.resolutionAction,
      timestamp,
    };
  }
}

/**
 * Perform OCR on Image Screenshot (Server-Side)
 */
export async function processImageOCR(base64Data: string, mimeType: string = 'image/png'): Promise<string> {
  if (!isGroundedVerificationAvailable()) {
    throw new Error('Image OCR service unavailable: GEMINI_API_KEY is not configured on the server.');
  }

  const ai = getGeminiClient();
  const cleanBase64 = base64Data.replace(/^data:image\/[a-zA-Z0-9]+;base64,/, '');

  try {
    const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
    const response = await ai.models.generateContent({
      model,
      contents: {
        parts: [
          {
            inlineData: {
              data: cleanBase64,
              mimeType,
            },
          },
          {
            text: 'Extract all Tamil and English text from this screenshot or image accurately. Return only the extracted text without introductory chatter.',
          },
        ],
      },
    });

    return response.text?.trim() || 'No legible text found in the image.';
  } catch (error: any) {
    console.error('Image OCR Error:', sanitizeErrorMessage(error));
    throw new Error(`Failed to process image OCR: ${sanitizeErrorMessage(error)}`);
  }
}

/**
 * Transcribe Audio to Text (Server-Side)
 */
export async function processAudioTranscription(base64Data: string, mimeType: string = 'audio/mp3'): Promise<string> {
  if (!isGroundedVerificationAvailable()) {
    throw new Error('Audio transcription service unavailable: GEMINI_API_KEY is not configured on the server.');
  }

  const ai = getGeminiClient();
  const cleanBase64 = base64Data.replace(/^data:audio\/[a-zA-Z0-9]+;base64,/, '');

  try {
    const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
    const response = await ai.models.generateContent({
      model,
      contents: {
        parts: [
          {
            inlineData: {
              data: cleanBase64,
              mimeType,
            },
          },
          {
            text: 'Transcribe this spoken audio into clear Tamil or English text. Return only the transcription.',
          },
        ],
      },
    });

    return response.text?.trim() || 'No audio speech detected.';
  } catch (error: any) {
    console.error('Audio Transcription Error:', sanitizeErrorMessage(error));
    throw new Error(`Failed to transcribe audio: ${sanitizeErrorMessage(error)}`);
  }
}

/**
 * Core Claim Verification Pipeline with Grounded Web Search (RAG)
 * Transparently distinguishes between:
 * 1. Search unavailable (API key missing / request failed)
 * 2. Search succeeded with retrieved evidence (SUPPORTED / CONTRADICTED)
 * 3. Search succeeded but evidence is insufficient (INSUFFICIENT_EVIDENCE)
 * Never fabricates source URLs, publishers, snippets, or publication dates.
 */
export async function runVerificationPipeline(
  rawInput: string,
  inputType: 'text' | 'url' | 'image' | 'audio' = 'text'
): Promise<AnalysisResult> {
  // 1. Preprocessing & Linguistic Analysis
  const preprocessed = preprocessTamilText(rawInput);
  const linguisticSignals = analyzeLinguisticSignals(rawInput);
  const sourceInfo = lookupSourceByUrlOrText(rawInput);
  const analysisId = `TL-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

  // 2. Check if Grounded Verification is Available
  if (!isGroundedVerificationAvailable()) {
    return {
      analysis_id: analysisId,
      created_at: new Date().toISOString(),
      input_type: inputType,
      raw_input: rawInput,
      language: preprocessed.language,
      extracted_claim: rawInput,
      urgency_level: linguisticSignals.urgency > 0.6 ? 'High' : linguisticSignals.urgency > 0.3 ? 'Medium' : 'Low',
      has_forward_request: linguisticSignals.forwarding_request,
      claim_assessment: 'SEARCH_UNAVAILABLE',
      classification: 'SEARCH_UNAVAILABLE',
      search_occurred: false,
      search_status: 'SEARCH_UNAVAILABLE',
      assessment_source: 'Linguistic Heuristic Only (Grounded Web Search Unavailable)',
      confidence: null,
      evidence_strength: 'Insufficient',
      linguistic_signals: linguisticSignals,
      source_info: sourceInfo,
      evidence: [], // NEVER fabricate evidence!
      explanation_ta: [
        `உரை வடிவங்கள் பகுப்பாய்வு செய்யப்பட்டன: பரபரப்பு ${(linguisticSignals.sensationalism * 100).toFixed(0)}%, அவசரம் ${(linguisticSignals.urgency * 100).toFixed(0)}%.`,
        'சர்வரில் GEMINI_API_KEY கட்டமைக்கப்படாததால் நேரடி இணையத் தேடல் கிடைக்கவில்லை. வெளிப்புற ஆதாரங்கள் எதுவும் மீட்டெடுக்கப்படவில்லை.',
        'அவசர சொற்கள் அல்லது பகிர்வு வேண்டுகோள்கள் மட்டுமே ஒரு கூற்றைப் பொய்யானது என்று நிரூபிக்காது. சரிபார்க்கப்பட்ட ஆதாரங்கள் இல்லாமல் இறுதித் தீர்ப்பு வழங்க முடியாது.',
      ],
      explanation_en: [
        `Linguistic patterns analyzed: sensationalism ${(linguisticSignals.sensationalism * 100).toFixed(0)}%, urgency ${(linguisticSignals.urgency * 100).toFixed(0)}%.`,
        'Live web search is unavailable because GEMINI_API_KEY is not configured on the server. No external evidence could be retrieved.',
        'Sensational wording or forward requests alone do not prove a claim is false. A factual verdict cannot be established without verified evidence.',
      ],
      disclaimer: 'Vision Thamizha uses evidence-based signals and does not fabricate verification results.',
      error_details: 'GEMINI_API_KEY is not configured on the server.',
    };
  }

  // 3. Execute Grounded Web Search Verification
  const prompt = `
You are Vision Thamizha, an evidence-based fact-checking verification system for English and Tamil claims.

INPUT CONTENT TO VERIFY:
"""
${rawInput}
"""

LINGUISTIC ANALYSIS SIGNALS PRE-EXTRACTED (HEURISTIC ONLY):
- Sensationalism Score: ${linguisticSignals.sensationalism}
- Clickbait Score: ${linguisticSignals.clickbait}
- Urgency Level Score: ${linguisticSignals.urgency}
- Forward Request Detected: ${linguisticSignals.forwarding_request}
- Source Reputation Category: ${sourceInfo.category} (Tier: ${sourceInfo.tier}, Score: ${sourceInfo.reliability_score})

CRITICAL VERIFICATION RULES:
1. Extract the core factual claim in clear, concise language (preserve Tamil if Tamil input, English if English input).
2. Use Google Search grounding to search for authoritative news articles, government press releases (e.g. PIB, TN Gov, Official Gazette), or established fact-checkers (e.g. YouTurn, AltNews, BoomLive, Hindu Tamil, Dinamani, BBC, The Hindu) regarding this specific claim.
3. Assess each retrieved source:
   - "relevance_classification": "VERIFIED_RELEVANT" if the article directly reports or verifies the exact claim event, actors, and subject; "RELEVANCE_UNCERTAIN" if the article is only broadly related or shares keywords; "UNRELATED" if it does not address the claim.
   - "relationship": "supports" (explicitly confirms claim), "contradicts" (explicitly refutes claim), "related" (background context only), or "insufficient".
4. STRICT TRUTH RULE: A claim is ONLY "SUPPORTED" if at least one authoritative source is "VERIFIED_RELEVANT" with "supports". A claim is ONLY "CONTRADICTED" if at least one authoritative source is "VERIFIED_RELEVANT" with "contradicts". If evidence is ambiguous, absent, or only loosely related, assign "INSUFFICIENT_EVIDENCE".
5. SENSATIONAL WORDS OR FORWARD REQUESTS DO NOT PROVE A CLAIM IS FALSE: Linguistic signals are communication patterns, not factual evidence. If evidence is missing, choose "INSUFFICIENT_EVIDENCE".
6. Heuristic Confidence Score: Set between 60 and 90 based ONLY on direct evidence quality. If evidence is insufficient, set confidence to null or 50. NEVER claim 100% certainty.
7. Provide honest, bulleted explanations in Tamil (explanation_ta) and English (explanation_en).
8. If no relevant evidence was found, leave evidence_summary empty ([]). DO NOT invent or fabricate articles, dates, or URLs.

Format your response strictly as a JSON object inside a \`\`\`json code block with these exact keys:
{
  "extracted_claim": "concise core claim",
  "urgency_level": "High or Medium or Low",
  "has_forward_request": false,
  "claim_assessment": "SUPPORTED or CONTRADICTED or INSUFFICIENT_EVIDENCE",
  "confidence": 85,
  "evidence_strength": "Strong or Moderate or Weak or Insufficient",
  "explanation_ta": ["bullet 1 in Tamil", "bullet 2 in Tamil"],
  "explanation_en": ["bullet 1 in English", "bullet 2 in English"],
  "evidence_summary": [
    {
      "title": "Article title",
      "source": "Publisher name",
      "url": "https://...",
      "relevance_classification": "VERIFIED_RELEVANT or RELEVANCE_UNCERTAIN or UNRELATED",
      "relationship": "supports or contradicts or related or insufficient",
      "confidence": 0.85,
      "snippet": "Direct passage or summary from source",
      "published_date": "YYYY-MM-DD or null"
    }
  ]
}
\`\`\`
`;

  try {
    const ai = getGeminiClient();
    const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

    // Note: When tools: [{ googleSearch: {} }] is active, Gemini does not support responseMimeType: 'application/json'.
    // Grounded text is parsed via JSON code block extraction.
    const searchResponse = await callGeminiWithBoundedRetry(ai, {
      model,
      contents: prompt,
      config: {
        tools: [{ googleSearch: {} }],
      },
    });

    const rawText = searchResponse.text?.trim() || '{}';
    let parsed: any = {};
    try {
      const codeBlockRegex = new RegExp('```json\\s*([\\s\\S]*?)\\s*```');
      const jsonMatch = rawText.match(codeBlockRegex) || rawText.match(/\{[\s\S]*\}/);
      const jsonStr = jsonMatch ? (jsonMatch[1] || jsonMatch[0]) : rawText;
      parsed = JSON.parse(jsonStr);
    } catch {
      console.warn('Could not parse Gemini JSON output; raw text:', rawText);
    }

    // Extract Grounding Chunks and actual Search Queries executed by Google
    const groundingMetadata = searchResponse.candidates?.[0]?.groundingMetadata;
    const groundingChunks = groundingMetadata?.groundingChunks || [];
    const webSearchQueries: string[] = groundingMetadata?.webSearchQueries || [];
    const retrievedEvidence: EvidenceItem[] = [];

    // Map evidence items
    const rawItems: any[] = [];
    if (parsed.evidence_summary && Array.isArray(parsed.evidence_summary) && parsed.evidence_summary.length > 0) {
      parsed.evidence_summary.forEach((item: any, idx: number) => {
        const chunk = groundingChunks[idx]?.web;
        rawItems.push({
          title: item.title || chunk?.title || 'Verified Search Result',
          source: item.source || chunk?.title?.split(' - ')?.[0] || 'Web Source',
          candidateUrl: (chunk?.uri || item.url || '').trim(),
          relationship: item.relationship || 'related',
          confidence: typeof item.confidence === 'number' ? item.confidence : undefined,
          snippet: item.snippet || 'Passage retrieved during search grounding.',
          published_date: (item.published_date && item.published_date.length >= 4) ? item.published_date : null,
          relevance: item.relevance_classification || 'VERIFIED_RELEVANT',
        });
      });
    } else if (groundingChunks.length > 0) {
      groundingChunks.forEach((chunk: any) => {
        rawItems.push({
          title: chunk?.web?.title || 'Grounding Search Result',
          source: chunk?.web?.title?.split(' - ')?.[0] || 'Web Search',
          candidateUrl: (chunk?.web?.uri || '').trim(),
          relationship: parsed.claim_assessment === 'SUPPORTED' ? 'supports' : parsed.claim_assessment === 'CONTRADICTED' ? 'contradicts' : 'related',
          confidence: 0.80,
          snippet: 'Retrieved during evidence verification process.',
          published_date: null,
          relevance: 'VERIFIED_RELEVANT',
        });
      });
    }

    // Resolve URLs asynchronously
    for (let idx = 0; idx < rawItems.length; idx++) {
      const item = rawItems[idx];
      const candidateUrl = item.candidateUrl;
      const validUrl = isValidUrl(candidateUrl);

      if (validUrl) {
        const isGroundingRedirect = candidateUrl.includes('grounding-api-redirect');
        let originalUrl: string | null = null;
        let urlType: UrlType = isGroundingRedirect ? 'google_grounding_redirect' : 'direct_publisher';

        if (isGroundingRedirect) {
          const resolved = await resolveRedirectUrl(candidateUrl);
          if (resolved) {
            originalUrl = resolved;
            urlType = 'direct_publisher';
          }
        } else {
          originalUrl = candidateUrl;
        }

        const baseEvidence: EvidenceItem = {
          id: `EV-${analysisId}-${idx + 1}`,
          title: item.title,
          source: item.source,
          url: originalUrl || candidateUrl,
          original_url: originalUrl,
          grounding_redirect_url: isGroundingRedirect ? candidateUrl : null,
          url_type: urlType,
          relevance_classification: 'URL_RESOLVED_CONTENT_UNVERIFIED',
          relationship: item.relationship,
          confidence: item.confidence,
          snippet: item.snippet,
          published_date: item.published_date, // NEVER assign today's date!
          retrieval_timestamp: new Date().toISOString(),
          claim_id: analysisId,
        };

        // Phase 1.2: Retrieve & inspect destination page HTML for title, date, passage matching & SSRF protection
        const inspectedEvidence = await inspectAndVerifyCitation(baseEvidence, rawInput);

        // Phase 2A: Deep-Learning MuRIL Claim-Evidence Cross-Encoder Inference (Advisory audit only)
        try {
          const passageForNli = inspectedEvidence.snippet || item.snippet;
          if (passageForNli && passageForNli.trim().length > 5) {
            const murilRes = await runMLClaimEvidence(rawInput, passageForNli);
            if (murilRes && murilRes.is_fine_tuned) {
              inspectedEvidence.muril_label = murilRes.label;
              inspectedEvidence.muril_confidence = murilRes.confidence_score;
              inspectedEvidence.muril_probabilities = murilRes.probabilities;
              // Advisory audit only: Do NOT overwrite inspectedEvidence.relationship.
              // Primary factual relationship is strictly anchored in Google Search Grounding & verified sources.
            }
          }
        } catch {
          // Gracefully continue with Gemini grounding if ML microservice is offline
        }

        retrievedEvidence.push(inspectedEvidence);
      }
    }

    // Update last known provider status based on actual search outcome
    lastKnownProviderStatus = retrievedEvidence.length > 0 ? 'PROVIDER_SUCCESS' : 'SEARCH_EMPTY';

    // Strict Guardrail: Check for verified relevant sources
    // CONTEXTUAL_UPDATE must NOT count as direct supporting evidence for the earlier event!
    const verifiedSupporting = retrievedEvidence.filter(
      (e) => e.relevance_classification === 'VERIFIED_RELEVANT' && e.relationship === 'supports'
    );
    const verifiedContradicting = retrievedEvidence.filter(
      (e) => e.relevance_classification === 'VERIFIED_RELEVANT' && e.relationship === 'contradicts'
    );
    const contextualUpdates = retrievedEvidence.filter(
      (e) => e.relevance_classification === 'CONTEXTUAL_UPDATE'
    );

    let finalAssessment: ClaimAssessment = 'INSUFFICIENT_EVIDENCE';
    if (parsed.claim_assessment === 'SUPPORTED' && verifiedSupporting.length > 0 && verifiedContradicting.length === 0) {
      finalAssessment = 'SUPPORTED';
    } else if (parsed.claim_assessment === 'CONTRADICTED' && verifiedContradicting.length > 0 && verifiedSupporting.length === 0) {
      finalAssessment = 'CONTRADICTED';
    } else {
      finalAssessment = 'INSUFFICIENT_EVIDENCE';
    }

    // Map to legacy classification for backward compatibility
    const legacyClassification: ClassificationType = 
      finalAssessment === 'SUPPORTED' ? 'LIKELY_RELIABLE' :
      finalAssessment === 'CONTRADICTED' ? 'LIKELY_FALSE' :
      'NEEDS_VERIFICATION';

    // Honest confidence score labeling (Task 8: not a calibrated probability)
    const hasVerifiedEvidence = finalAssessment !== 'INSUFFICIENT_EVIDENCE' && verifiedSupporting.length > 0;
    const finalConfidence = hasVerifiedEvidence ? (parsed.confidence || 85) : null;
    const confidenceLabel = hasVerifiedEvidence
      ? 'Heuristic Evidence Agreement Score (Not a Calibrated Statistical Probability)'
      : 'Insufficient direct verified evidence to compute agreement score';

    // Phase 1.2: Temporal Context Reasoning
    const temporalContext: TemporalContext = {
      historical_event_supported: verifiedSupporting.length > 0,
      later_developments_detected: contextualUpdates.length > 0,
      later_developments_summary: contextualUpdates.length > 0
        ? contextualUpdates.map((c) => c.snippet).join(' ')
        : null,
      temporal_note_en: contextualUpdates.length > 0
        ? `Temporal Notice: Subsequent developments were detected after the initial claim event (e.g. later policy revisions).`
        : undefined,
      temporal_note_ta: contextualUpdates.length > 0
        ? `காலவரிசை தகவல்: ஆரம்ப அறிவிப்பிற்குப் பிறகு அடுத்தடுத்த கூடுதல் திருத்தங்கள் நிகழ்ந்துள்ளன.`
        : undefined,
    };

    const explanationsTa = parsed.explanation_ta && parsed.explanation_ta.length > 0 
      ? [...parsed.explanation_ta] 
      : ['இந்த கூற்று குறித்து பொது ஆவணங்களில் போதிய ஆதாரம் கிடைக்கவில்லை.'];
    const explanationsEn = parsed.explanation_en && parsed.explanation_en.length > 0
      ? [...parsed.explanation_en]
      : ['Insufficient public evidence on record to conclusively verify this claim.'];

    if (temporalContext.temporal_note_en && !explanationsEn.some(e => e.includes('Subsequent'))) {
      explanationsEn.push(temporalContext.temporal_note_en);
    }
    if (temporalContext.temporal_note_ta && !explanationsTa.some(e => e.includes('காலவரிசை'))) {
      explanationsTa.push(temporalContext.temporal_note_ta);
    }

    const murilApplied = retrievedEvidence.some((e) => Boolean(e.muril_label));
    const murilModelStatus = murilApplied ? 'EXPERIMENTAL' : 'MODEL_NOT_READY';

    if (murilApplied) {
      if (!explanationsEn.some(e => e.includes('MuRIL'))) {
        explanationsEn.push('MuRIL cross-encoder sequence classification evaluated retrieved evidence passages against the claim (Advisory/Experimental).');
      }
      if (!explanationsTa.some(e => e.includes('MuRIL'))) {
        explanationsTa.push('MuRIL ஆழமான கற்றல் மாதிரி மீட்டெடுக்கப்பட்ட ஆதாரப் பத்திகளை கூற்றுடன் ஒப்பிட்டு பகுப்பாய்வு செய்தது (ஆலோசனை நிலை/பரிசோதனை நிலை).');
      }
    }

    return {
      analysis_id: analysisId,
      created_at: new Date().toISOString(),
      input_type: inputType,
      raw_input: rawInput,
      language: preprocessed.language,
      extracted_claim: parsed.extracted_claim || rawInput,
      search_queries: webSearchQueries,
      urgency_level: parsed.urgency_level || (linguisticSignals.urgency > 0.5 ? 'High' : 'Medium'),
      has_forward_request: parsed.has_forward_request ?? linguisticSignals.forwarding_request,
      claim_assessment: finalAssessment,
      classification: legacyClassification,
      search_occurred: true,
      search_status: retrievedEvidence.length > 0 ? 'SUCCESS' : 'EMPTY_RESULTS',
      assessment_source: murilApplied
        ? 'Grounded Web Search (Gemini Grounding) + MuRIL NLI'
        : 'Grounded Web Search (Gemini Grounding)',
      confidence: finalConfidence,
      confidence_label: confidenceLabel,
      evidence_strength: verifiedSupporting.length > 0 ? (parsed.evidence_strength || 'Moderate') : 'Insufficient',
      linguistic_signals: linguisticSignals,
      source_info: sourceInfo,
      evidence: retrievedEvidence,
      temporal_context: temporalContext,
      muril_applied: murilApplied,
      muril_model_status: murilModelStatus,
      explanation_ta: explanationsTa,
      explanation_en: explanationsEn,
      disclaimer: 'Vision Thamizha uses evidence-based signals and does not claim 100% deterministic truth.',
    };

  } catch (err: any) {
    const classification = classifyProviderError(err);
    lastKnownProviderStatus = classification.status;
    const sanitizedError = classification.message;
    console.error(`Gemini Verification Pipeline Error [${classification.status}]:`, sanitizedError);

    // Return honest SEARCH_FAILED status without fabricating evidence
    return {
      analysis_id: analysisId,
      created_at: new Date().toISOString(),
      input_type: inputType,
      raw_input: rawInput,
      language: preprocessed.language,
      extracted_claim: rawInput,
      urgency_level: linguisticSignals.urgency > 0.6 ? 'High' : 'Medium',
      has_forward_request: linguisticSignals.forwarding_request,
      claim_assessment: 'SEARCH_UNAVAILABLE',
      classification: 'SEARCH_UNAVAILABLE',
      search_occurred: false,
      search_status: 'SEARCH_FAILED',
      assessment_source: 'Linguistic Heuristic Only (Search Call Failed)',
      confidence: null,
      evidence_strength: 'Insufficient',
      linguistic_signals: linguisticSignals,
      source_info: sourceInfo,
      evidence: [], // DO NOT FABRICATE FALLBACK EVIDENCE!
      explanation_ta: [
        `தேடல் பிழை (${classification.status}): நேரடி இணையத் தேடலை முடிக்க முடியவில்லை (${sanitizedError}).`,
        `உரை வடிவங்கள் பகுப்பாய்வு செய்யப்பட்டன: பரபரப்பு ${(linguisticSignals.sensationalism * 100).toFixed(0)}%, அவசரம் ${(linguisticSignals.urgency * 100).toFixed(0)}%.`,
        'வெளிப்புற ஆதாரங்கள் கிடைக்காததால் இந்த கூற்றின் உண்மைத்தன்மையை தீர்மானிக்க முடியாது.',
      ],
      explanation_en: [
        `Search execution failed (${classification.status}): Unable to retrieve live web evidence (${sanitizedError}).`,
        `Linguistic patterns analyzed independently: sensationalism ${(linguisticSignals.sensationalism * 100).toFixed(0)}%, urgency ${(linguisticSignals.urgency * 100).toFixed(0)}%.`,
        'Because live external evidence search failed, no factual claim verdict can be established.',
      ],
      disclaimer: 'Vision Thamizha uses evidence-based signals and does not fabricate verification results.',
      error_details: `[${classification.status}] ${sanitizedError}`,
    };
  }
}
