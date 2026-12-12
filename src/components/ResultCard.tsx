import React, { useState } from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  XCircle,
  HelpCircle,
  ExternalLink,
  ShieldCheck,
  Share2,
  Cpu,
  Search,
  ChevronDown,
  ChevronUp,
  Sparkles,
  Info
} from 'lucide-react';
import { AnalysisResult } from '../types';

interface ResultCardProps {
  result: AnalysisResult;
}

export const ResultCard: React.FC<ResultCardProps> = ({ result }) => {
  const [copied, setCopied] = useState(false);
  const [showTechnicalDetails, setShowTechnicalDetails] = useState(false);

  const assessment = result.claim_assessment || 
    (result.classification === 'LIKELY_RELIABLE' ? 'SUPPORTED' :
     result.classification === 'LIKELY_FALSE' ? 'CONTRADICTED' :
     result.classification === 'SEARCH_UNAVAILABLE' ? 'SEARCH_UNAVAILABLE' :
     'INSUFFICIENT_EVIDENCE');

  const getStatusBadge = () => {
    switch (assessment) {
      case 'SUPPORTED':
        return {
          label: 'Supported (ஆதாரங்களால் உறுதிப்படுத்தப்பட்டது)',
          color: 'bg-emerald-500/10 text-emerald-800 border-emerald-300 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
          badgeBg: 'bg-emerald-600',
          icon: <CheckCircle2 className="w-8 h-8 text-emerald-600 dark:text-emerald-400" />,
          description: 'Authoritative reporting and verified evidence confirm this claim.',
        };
      case 'CONTRADICTED':
        return {
          label: 'Contradicted (ஆதாரங்களால் மறுக்கப்பட்டது)',
          color: 'bg-rose-500/10 text-rose-900 border-rose-300 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800',
          badgeBg: 'bg-rose-600',
          icon: <XCircle className="w-8 h-8 text-rose-600 dark:text-rose-400" />,
          description: 'Official sources, press releases, or fact-checkers explicitly refute this claim.',
        };
      case 'SEARCH_UNAVAILABLE':
        return {
          label: 'Search Unavailable (இணையத் தேடல் கிடைக்கவில்லை)',
          color: 'bg-amber-500/10 text-amber-900 border-amber-300 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
          badgeBg: 'bg-amber-600',
          icon: <AlertTriangle className="w-8 h-8 text-amber-600 dark:text-amber-400" />,
          description: 'Live web search could not be executed. Verdict cannot be established without evidence.',
        };
      case 'INSUFFICIENT_EVIDENCE':
      default:
        return {
          label: 'Insufficient Evidence (கூடுதல் ஆதாரம் தேவை)',
          color: 'bg-slate-500/10 text-slate-800 border-slate-300 dark:bg-slate-900/70 dark:text-slate-300 dark:border-slate-700',
          badgeBg: 'bg-slate-600',
          icon: <HelpCircle className="w-8 h-8 text-slate-600 dark:text-slate-400" />,
          description: 'No authoritative public evidence found on record to conclusively confirm or refute this claim.',
        };
    }
  };

  const status = getStatusBadge();

  const handleCopyWhatsAppReport = () => {
    const text = `🚨 *VISION THAMIZHA VERIFICATION REPORT*\n"உண்மை தெரிந்து பகிருங்கள்"\n\n*Claim:* "${result.extracted_claim}"\n*Assessment:* ${assessment}${result.confidence ? ` (${result.confidence}% Confidence)` : ''}\n*Evidence Sources:* ${result.evidence.length} verified records\n\n*Why did Vision Thamizha say this?*\n${result.explanation_ta.map(r => `• ${r}`).join('\n')}\n\nVerified via Vision Thamizha Platform`;
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const getRelationshipColor = (rel: string) => {
    switch(rel?.toLowerCase()) {
      case 'supports': return 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30';
      case 'contradicts': return 'bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/30';
      case 'related': return 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/30';
      default: return 'bg-slate-500/10 text-slate-700 dark:text-slate-400 border-slate-500/30';
    }
  };

  const getRelevanceBadge = (relevance?: string) => {
    switch(relevance) {
      case 'VERIFIED_RELEVANT':
        return {
          label: 'VERIFIED RELEVANT',
          style: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
        };
      case 'CONTEXTUAL_UPDATE':
        return {
          label: 'CONTEXTUAL UPDATE',
          style: 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/30'
        };
      case 'RELEVANCE_UNCERTAIN':
        return {
          label: 'RELEVANCE UNCERTAIN',
          style: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30'
        };
      case 'URL_RESOLVED_CONTENT_UNVERIFIED':
        return {
          label: 'CONTENT UNVERIFIED',
          style: 'bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/30'
        };
      case 'UNRELATED':
        return {
          label: 'UNRELATED',
          style: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30'
        };
      case 'URL_NOT_VERIFIED':
      default:
        return {
          label: 'URL UNVERIFIED',
          style: 'bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-500/30'
        };
    }
  };

  const radius = 24;
  const circumference = 2 * Math.PI * radius;
  const confidenceVal = result.confidence ?? 0;
  const strokeDashoffset = circumference - (confidenceVal / 100) * circumference;

  return (
    <div className="space-y-6 transition-all">
      
      {/* High Impact Verdict Header */}
      <div className={`p-6 sm:p-8 border rounded-3xl shadow-2xl ${status.color} flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 relative overflow-hidden`}>
        <div className="flex items-start space-x-4 relative z-10">
          <div className="p-3 rounded-2xl bg-white/50 dark:bg-slate-900/50 shadow-md border border-white/20 dark:border-slate-700/50 backdrop-blur-sm">
            {status.icon}
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <span className={`px-3 py-0.5 text-xs font-black text-white rounded-full shadow-sm ${status.badgeBg}`}>
                CLAIM ASSESSMENT
              </span>
              <h3 className="text-2xl sm:text-3xl font-black tracking-tight">
                {status.label}
              </h3>
            </div>
            <p className="text-sm sm:text-base mt-2 opacity-90 font-medium leading-relaxed max-w-xl">
              {status.description}
            </p>
          </div>
        </div>

        {/* Confidence Gauge - Honestly labeled as a heuristic score */}
        <div className="flex flex-col items-end bg-white/90 dark:bg-slate-900/90 px-6 py-4 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-xl shrink-0 relative z-10 max-w-xs">
          <div className="flex items-center space-x-4">
            <div className="text-right">
              <span className="text-[10px] font-extrabold uppercase text-slate-500 block tracking-wider">
                Heuristic Agreement
              </span>
              <span className="text-3xl font-black text-slate-900 dark:text-white">
                {result.confidence !== null ? `${result.confidence}%` : 'N/A'}
              </span>
            </div>
            <div className="relative w-16 h-16 flex items-center justify-center">
              <svg className="transform -rotate-90 w-16 h-16">
                <circle
                  cx="32"
                  cy="32"
                  r={radius}
                  stroke="currentColor"
                  strokeWidth="6"
                  fill="transparent"
                  className="text-slate-200 dark:text-slate-800"
                />
                {result.confidence !== null && (
                  <circle
                    cx="32"
                    cy="32"
                    r={radius}
                    stroke="currentColor"
                    strokeWidth="6"
                    fill="transparent"
                    strokeDasharray={circumference}
                    strokeDashoffset={strokeDashoffset}
                    className="text-teal-500 transition-all duration-1000 ease-out"
                    strokeLinecap="round"
                  />
                )}
              </svg>
              <Sparkles className="w-5 h-5 text-teal-500 absolute" />
            </div>
          </div>
          <span className="text-[9px] text-slate-400 dark:text-slate-500 mt-1 text-right">
            Heuristic indicator, not a calibrated probability
          </span>
        </div>
      </div>

      {/* Explanations Section */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-4">
        <h4 className="text-xs font-black uppercase tracking-wider text-slate-500 flex items-center space-x-2">
          <Info className="w-4 h-4 text-teal-500" />
          <span>Verification Explanations & Evidence Reasoning</span>
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-slate-50 dark:bg-slate-950 p-4 rounded-2xl border border-slate-100 dark:border-slate-800">
            <span className="text-[10px] font-bold text-teal-600 dark:text-teal-400 uppercase tracking-wider block mb-2">Tamil Explanation</span>
            <ul className="space-y-2">
              {result.explanation_ta?.map((exp, idx) => (
                <li key={idx} className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 font-medium leading-relaxed flex items-start space-x-2">
                  <span className="text-teal-500 mt-1">•</span>
                  <span>{exp}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="bg-slate-50 dark:bg-slate-950 p-4 rounded-2xl border border-slate-100 dark:border-slate-800">
            <span className="text-[10px] font-bold text-teal-600 dark:text-teal-400 uppercase tracking-wider block mb-2">English Explanation</span>
            <ul className="space-y-2">
              {result.explanation_en?.map((exp, idx) => (
                <li key={idx} className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 font-medium leading-relaxed flex items-start space-x-2">
                  <span className="text-teal-500 mt-1">•</span>
                  <span>{exp}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Grounded Web Evidence Sources */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 shadow-lg space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-4">
          <div>
            <h4 className="text-sm font-black uppercase text-slate-900 dark:text-white flex items-center space-x-2">
              <Search className="w-4 h-4 text-teal-500" />
              <span>Grounded Web Evidence ({result.evidence.length} Sources)</span>
            </h4>
            <p className="text-xs text-slate-500 mt-0.5">
              Live retrieval via Google Search Grounding • Traceable URLs and actual article snippets
            </p>
          </div>
          <span className="text-[11px] font-mono px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
            Status: {result.search_status}
          </span>
        </div>

        {result.evidence.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {result.evidence.map((item, idx) => {
              const relevanceBadge = getRelevanceBadge(item.relevance_classification);
              return (
                <div key={idx} className="flex flex-col justify-between p-5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-md transition-shadow">
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2 flex-wrap">
                      <div className="flex items-center space-x-2">
                        <span className="font-black text-sm text-teal-600 dark:text-teal-400">{item.source}</span>
                        {item.url_type && (
                          <span className={`text-[9px] px-1.5 py-0.5 rounded font-mono font-medium ${item.url_type === 'direct_publisher' ? 'bg-blue-500/10 text-blue-600 dark:text-blue-400' : 'bg-purple-500/10 text-purple-600 dark:text-purple-400'}`}>
                            {item.url_type === 'direct_publisher' ? 'Direct URL' : 'Google Redirect'}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center space-x-1.5">
                        <span className={`px-2 py-0.5 rounded-lg text-[9px] font-black tracking-wider uppercase border ${relevanceBadge.style}`}>
                          {relevanceBadge.label}
                        </span>
                        <span className={`px-2 py-0.5 rounded-lg text-[10px] font-black tracking-wider uppercase border ${getRelationshipColor(item.relationship)}`}>
                          {item.relationship}
                        </span>
                      </div>
                    </div>
                    <h6 className="font-bold text-slate-900 dark:text-white text-sm leading-snug line-clamp-2">{item.title}</h6>
                    {item.title_mismatch_detected && (
                      <span className="inline-block text-[9px] font-bold text-blue-600 dark:text-blue-400 bg-blue-500/10 px-2 py-0.5 rounded border border-blue-500/20">
                        ✓ Title Verified & Corrected from Page
                      </span>
                    )}
                    <p className="text-slate-600 dark:text-slate-400 text-xs leading-relaxed line-clamp-3">"{item.snippet}"</p>
                    <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 flex-wrap gap-1">
                      <span>{item.published_date ? `Published: ${item.published_date}` : 'Publication date not available'}</span>
                      {item.content_inspected && (
                        <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium">
                          ✓ Content Inspected
                        </span>
                      )}
                    </div>
                    {item.inspection_notes && (
                      <p className="text-[10px] text-slate-400 dark:text-slate-500 italic border-l-2 border-slate-200 dark:border-slate-800 pl-2">
                        {item.inspection_notes}
                      </p>
                    )}
                  </div>
                  {item.url && (item.url.startsWith('http://') || item.url.startsWith('https://')) ? (
                    <div className="mt-4 pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-col space-y-1">
                      <a href={item.url} target="_blank" rel="noopener noreferrer" className="text-teal-600 dark:text-teal-400 text-xs font-bold flex items-center space-x-1 group">
                        <span className="truncate flex-1">Read Source Article</span>
                        <ExternalLink className="w-3.5 h-3.5 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                      </a>
                      <span className="text-[10px] text-slate-400 dark:text-slate-500 truncate font-mono">
                        {item.original_url || item.url}
                      </span>
                    </div>
                  ) : (
                    <span className="mt-4 pt-3 border-t border-slate-200 dark:border-slate-800 text-slate-400 text-xs italic">
                      Direct link not available
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="p-8 text-center bg-slate-50 dark:bg-slate-950 rounded-2xl border border-slate-200 dark:border-slate-800">
            <Search className="w-8 h-8 text-slate-400 mx-auto mb-2 opacity-60" />
            <h6 className="font-bold text-slate-700 dark:text-slate-300 text-sm">No External Evidence Retrieved</h6>
            <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto leading-relaxed">
              {result.search_status === 'SEARCH_UNAVAILABLE'
                ? 'Server-side GEMINI_API_KEY is not configured, so live web search could not be executed.'
                : result.search_status === 'SEARCH_FAILED'
                ? 'Live web search request failed. External articles could not be fetched.'
                : 'Google Search grounding executed, but no authoritative matching sources were found on public record for this specific claim.'}
            </p>
          </div>
        )}
      </div>

      {/* SHARE VERIFIED REPORT */}
      <div className="p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-slate-900 via-slate-800 to-teal-950 text-white shadow-2xl flex flex-col sm:flex-row items-center justify-between gap-6 border border-slate-700 relative overflow-hidden">
        <div className="space-y-1 text-center sm:text-left relative z-10">
          <span className="text-[10px] font-black uppercase tracking-widest text-teal-400">
            FORWARD BEFORE YOU SHARE
          </span>
          <h4 className="text-lg font-black">
            உண்மை தெரிந்து பகிருங்கள் (Share Truth, Stop Rumors)
          </h4>
          <p className="text-xs text-slate-300">
            Help prevent misinformation propagation by sharing verified evidence reports.
          </p>
        </div>

        <button
          onClick={handleCopyWhatsAppReport}
          className="flex items-center space-x-2 px-6 py-3 rounded-2xl bg-teal-500 hover:bg-teal-400 text-slate-900 font-extrabold text-sm shadow-xl shadow-teal-500/20 transition-all shrink-0 cursor-pointer relative z-10"
        >
          <Share2 className="w-4 h-4" />
          <span>{copied ? 'Copied Report!' : 'Copy WhatsApp Report'}</span>
        </button>
      </div>

      {/* INSPECT TECHNICAL PIPELINE & PROVENANCE */}
      <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-md overflow-hidden">
        <button
          onClick={() => setShowTechnicalDetails(!showTechnicalDetails)}
          className="w-full flex items-center justify-between p-5 bg-slate-50/50 dark:bg-slate-900/50 text-slate-700 dark:text-slate-300 font-bold text-sm hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-all cursor-pointer"
        >
          <div className="flex items-center space-x-3">
            <Cpu className="w-4 h-4 text-purple-500" />
            <span>🔍 Inspect Verification Pipeline & Provenance Signals</span>
          </div>
          {showTechnicalDetails ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
        </button>

        {showTechnicalDetails && (
          <div className="p-6 border-t border-slate-200 dark:border-slate-800 space-y-6 bg-slate-50 dark:bg-slate-950">
            {/* Assessment Source & Pipeline Info */}
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs space-y-1">
              <div className="flex justify-between font-mono">
                <span className="text-slate-500">Pipeline Source:</span>
                <span className="font-bold text-teal-600 dark:text-teal-400">{result.assessment_source}</span>
              </div>
              <div className="flex justify-between font-mono">
                <span className="text-slate-500">Live Search Occurred:</span>
                <span className="font-bold">{result.search_occurred ? 'YES' : 'NO'}</span>
              </div>
              <div className="flex justify-between font-mono">
                <span className="text-slate-500">Analysis ID:</span>
                <span>{result.analysis_id}</span>
              </div>
              {result.search_queries && result.search_queries.length > 0 && (
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1">
                  <span className="text-slate-500 font-mono block">Google Grounding Search Queries Executed:</span>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {result.search_queries.map((q, qIdx) => (
                      <span key={qIdx} className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-[11px] text-slate-700 dark:text-slate-300">
                        "{q}"
                      </span>
                    ))}
                  </div>
                </div>
              )}
              {result.confidence_label && (
                <div className="flex justify-between font-mono pt-1 text-[11px]">
                  <span className="text-slate-500">Confidence Metric:</span>
                  <span className="italic text-slate-600 dark:text-slate-400">{result.confidence_label}</span>
                </div>
              )}
              <p className="pt-2 text-[11px] text-slate-400 border-t border-slate-100 dark:border-slate-800">
                Notice: Deep learning models (MuRIL cross-encoder, Xception vision, AASIST audio, EasyOCR, Faster-Whisper) run live via FastAPI microservice (Port 8000). MuRIL, Xception, and AASIST are in EXPERIMENTAL advisory status; primary factual verdicts are strictly anchored in Google Search Grounding and institutional source provenance.
              </p>
            </div>

            {/* Linguistic Risk Metrics */}
            <div className="space-y-3">
              <h5 className="font-black uppercase text-slate-700 dark:text-slate-300 text-xs tracking-wider">
                Linguistic Risk Signals (Rule-Based Heuristic)
              </h5>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center">
                  <span className="text-[10px] uppercase font-black text-slate-500 block mb-1">Sensationalism</span>
                  <span className="text-lg font-bold text-slate-900 dark:text-white">{Math.round(result.linguistic_signals.sensationalism * 100)}%</span>
                </div>
                <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center">
                  <span className="text-[10px] uppercase font-black text-slate-500 block mb-1">Clickbait</span>
                  <span className="text-lg font-bold text-slate-900 dark:text-white">{Math.round(result.linguistic_signals.clickbait * 100)}%</span>
                </div>
                <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center">
                  <span className="text-[10px] uppercase font-black text-slate-500 block mb-1">Urgency</span>
                  <span className="text-lg font-bold text-slate-900 dark:text-white">{Math.round(result.linguistic_signals.urgency * 100)}%</span>
                </div>
                <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center">
                  <span className="text-[10px] uppercase font-black text-slate-500 block mb-1">Source Tier</span>
                  <span className="text-lg font-bold text-teal-600 dark:text-teal-400">{result.source_info.tier}</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

    </div>
  );
};
