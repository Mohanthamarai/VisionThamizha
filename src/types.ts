export type ClaimAssessment = 
  | 'SUPPORTED'
  | 'CONTRADICTED'
  | 'INSUFFICIENT_EVIDENCE'
  | 'SEARCH_UNAVAILABLE';

export type SearchStatus = 
  | 'SUCCESS'
  | 'EMPTY_RESULTS'
  | 'SEARCH_FAILED'
  | 'SEARCH_UNAVAILABLE';

export type ClassificationType = 
  | 'SUPPORTED'
  | 'CONTRADICTED'
  | 'INSUFFICIENT_EVIDENCE'
  | 'SEARCH_UNAVAILABLE'
  | 'LIKELY_RELIABLE'
  | 'POTENTIALLY_MISLEADING'
  | 'LIKELY_FALSE'
  | 'NEEDS_VERIFICATION';

export interface LinguisticSignals {
  sensationalism: number; // 0 to 1
  emotional_language: number; // 0 to 1
  urgency: number; // 0 to 1
  clickbait: number; // 0 to 1
  forwarding_request: boolean;
  punctuation_anomaly: number; // 0 to 1
  tamil_code_mixing: boolean;
  detected_patterns: string[];
}

export interface SourceInfo {
  name: string;
  domain?: string;
  tier: 'Tier 1' | 'Tier 2' | 'Tier 3' | 'Tier 4' | 'Tier 5';
  reliability_score: number; // 0 to 1
  category: string;
  is_verified_media: boolean;
  description?: string;
}

export type RelevanceClassification = 
  | 'VERIFIED_RELEVANT'
  | 'CONTEXTUAL_UPDATE'
  | 'RELEVANCE_UNCERTAIN'
  | 'UNRELATED'
  | 'URL_RESOLVED_CONTENT_UNVERIFIED'
  | 'URL_NOT_VERIFIED';

export type UrlType = 
  | 'direct_publisher'
  | 'google_grounding_redirect'
  | 'unverified';

export interface EvidenceItem {
  id?: string;
  title: string;
  source: string; // Publisher name
  url: string; // Validated source URL (destination if resolved, else grounding URL)
  original_url?: string | null; // Direct publisher URL if verified / resolved from redirect
  grounding_redirect_url?: string | null; // Raw Google Vertex AI grounding redirect URL if applicable
  url_type?: UrlType;
  relevance_classification: RelevanceClassification;
  relationship: 'supports' | 'contradicts' | 'related' | 'insufficient';
  confidence?: number;
  snippet: string;
  published_date: string | null; // null if publication date cannot be established. Never faked!
  retrieval_timestamp?: string;
  claim_id?: string;

  // Phase 1.2 Destination Page Inspection & Temporal Fields
  content_inspected?: boolean; // True if destination page HTML was retrieved and inspected
  inspected_title?: string | null; // Real title extracted from destination HTML
  inspected_publisher?: string | null; // Real publisher extracted from destination HTML
  inspected_date?: string | null; // Real publication date extracted from destination HTML
  passage_matched?: boolean; // True if snippet/passage was located in destination HTML text
  passage_match_score?: number; // 0 to 1 containment/similarity score
  title_mismatch_detected?: boolean; // True if citation title differed from destination title
  date_mismatch_detected?: boolean; // True if citation date differed from destination date
  inspection_notes?: string; // Diagnostic notes from page inspection
  temporal_status?: 'historical_event' | 'subsequent_update' | 'current_status' | 'undated';

  // Phase 2A: MuRIL Cross-Encoder Inference Provenance
  muril_label?: 'SUPPORTS' | 'CONTRADICTS' | 'NEUTRAL';
  muril_confidence?: number;
  muril_probabilities?: Record<string, number>;
}

export interface TemporalContext {
  claim_time_scope?: 'historical' | 'current' | 'unspecified';
  historical_event_supported?: boolean | null;
  later_developments_detected: boolean;
  later_developments_summary?: string | null;
  temporal_note_ta?: string;
  temporal_note_en?: string;
}

export interface AnalysisResult {
  analysis_id: string;
  created_at: string;
  input_type: 'text' | 'url' | 'image' | 'audio';
  raw_input: string;
  language: 'ta' | 'ta-en' | 'en' | 'other';
  extracted_claim: string;
  search_queries?: string[]; // Actual search queries executed by Google Search Grounding
  urgency_level: 'High' | 'Medium' | 'Low';
  has_forward_request: boolean;

  // Real assessment outcomes
  claim_assessment: ClaimAssessment;
  classification: ClassificationType; // Backward-compatible mirror

  // Honest search tracking
  search_occurred: boolean;
  search_status: SearchStatus;
  assessment_source: 
    | 'Grounded Web Search (Gemini Grounding)'
    | 'Grounded Web Search (Gemini Grounding) + MuRIL NLI'
    | 'Linguistic Heuristic Only (Grounded Web Search Unavailable)'
    | 'Linguistic Heuristic Only (Search Call Failed)';

  confidence: number | null; // null if search was unavailable or inconclusive
  confidence_label?: string; // Honest label explaining it is a heuristic score, not a calibrated probability
  evidence_strength: 'Strong' | 'Moderate' | 'Weak' | 'Insufficient';
  linguistic_signals: LinguisticSignals;
  source_info: SourceInfo;
  evidence: EvidenceItem[]; // Empty list if no real evidence was retrieved
  temporal_context?: TemporalContext; // Phase 1.2: Structured temporal reasoning
  muril_applied?: boolean; // Phase 2A: True if fine-tuned MuRIL classified evidence items
  muril_model_status?: string; // 'EXPERIMENTAL', 'READY', or 'MODEL_NOT_READY'
  explanation_ta: string[];
  explanation_en: string[];
  disclaimer: string;
  error_details?: string | null;
}

export interface SampleDatasetItem {
  id: string;
  text: string;
  claim: string;
  label: 'reliable' | 'misleading' | 'false' | 'unknown';
  source_name: string;
  source_type: string;
  publication_date: string;
  emotion: string;
  clickbait: boolean;
  urgency: 'High' | 'Medium' | 'Low';
}

export interface MLEvalMetrics {
  model_name: string;
  accuracy: number;
  precision: number;
  recall: number;
  macro_f1: number;
  confusion_matrix: {
    reliable: { reliable: number; misleading: number; false_val: number; unknown: number };
    misleading: { reliable: number; misleading: number; false_val: number; unknown: number };
    false_val: { reliable: number; misleading: number; false_val: number; unknown: number };
    unknown: { reliable: number; misleading: number; false_val: number; unknown: number };
  };
}

export type ProviderStatus = 
  | 'KEY_MISSING'
  | 'CONFIGURED_UNVERIFIED'
  | 'PROVIDER_SUCCESS'
  | 'RATE_LIMIT_EXCEEDED'
  | 'QUOTA_EXHAUSTED'
  | 'BILLING_OR_ACCESS_PROBLEM'
  | 'MODEL_UNAVAILABLE'
  | 'SEARCH_EMPTY'
  | 'PROVIDER_ERROR';

export interface ProviderDiagnosticResult {
  provider_status: ProviderStatus;
  http_status: number | null;
  configured_model: string;
  grounding_supported: boolean;
  search_succeeded: boolean;
  grounding_chunks_count: number;
  sample_citations: Array<{ title?: string; uri?: string }>;
  error_code?: string;
  error_message?: string;
  resolution_action: string;
  timestamp: string;
}

