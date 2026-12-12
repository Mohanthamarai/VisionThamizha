import React from 'react';
import { AlertTriangle, CheckCircle, Info, FileText, Globe, Search, Activity, ExternalLink } from 'lucide-react';
import { AnalysisResult } from '../../types';

export function ResultDashboard({ result }: { result: AnalysisResult }) {
  const assessment = result.claim_assessment || 
    (result.classification === 'LIKELY_RELIABLE' ? 'SUPPORTED' :
     result.classification === 'LIKELY_FALSE' ? 'CONTRADICTED' :
     result.classification === 'SEARCH_UNAVAILABLE' ? 'SEARCH_UNAVAILABLE' :
     'INSUFFICIENT_EVIDENCE');

  // Determine color theme based on claim assessment
  let themeColor = 'text-warning-600 dark:text-warning-500';
  let bgTheme = 'bg-warning-500';
  let title = 'INSUFFICIENT EVIDENCE';
  let icon = <Info className="w-8 h-8 text-warning-500" />;

  if (assessment === 'CONTRADICTED') {
    themeColor = 'text-danger-600 dark:text-danger-500';
    bgTheme = 'bg-danger-500';
    title = 'CONTRADICTED BY EVIDENCE';
    icon = <AlertTriangle className="w-8 h-8 text-danger-500" />;
  } else if (assessment === 'SUPPORTED') {
    themeColor = 'text-success-600 dark:text-success-500';
    bgTheme = 'bg-success-500';
    title = 'SUPPORTED BY EVIDENCE';
    icon = <CheckCircle className="w-8 h-8 text-success-500" />;
  } else if (assessment === 'SEARCH_UNAVAILABLE') {
    themeColor = 'text-amber-600 dark:text-amber-500';
    bgTheme = 'bg-amber-500';
    title = 'SEARCH UNAVAILABLE';
    icon = <AlertTriangle className="w-8 h-8 text-amber-500" />;
  }

  // Real signal values (NOT mock equations)
  const sensationalScore = Math.round(result.linguistic_signals.sensationalism * 100);
  const clickbaitScore = Math.round(result.linguistic_signals.clickbait * 100);
  const urgencyScore = Math.round(result.linguistic_signals.urgency * 100);
  const sourceScore = Math.round(result.source_info.reliability_score * 100);

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      
      {/* 1. Top Section: CREDIBILITY ASSESSMENT */}
      <div className="bg-card border border-border rounded-2xl p-6 md:p-8 shadow-sm relative overflow-hidden">
        <div className={`absolute top-0 left-0 w-full h-2 ${bgTheme}`}></div>
        <div className="flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="text-center md:text-left space-y-2">
            <h1 className="text-xs font-bold text-foreground/50 uppercase tracking-widest">
              Evidence-Based Claim Assessment
            </h1>
            <div className="flex items-center space-x-3 justify-center md:justify-start">
              {icon}
              <h2 className={`text-2xl md:text-3xl font-extrabold ${themeColor}`}>
                {title}
              </h2>
            </div>
            <p className="text-sm font-medium text-foreground/70 pt-2 max-w-xl">
              {result.disclaimer || "Based on grounded web search and linguistic heuristics."}
            </p>
          </div>
          <div className={`flex flex-col items-center justify-center p-4 ${bgTheme}/10 rounded-2xl border border-border w-36 text-center`}>
            <span className={`text-3xl font-black ${themeColor}`}>
              {result.confidence !== null ? `${Math.round(result.confidence)}%` : 'N/A'}
            </span>
            <span className={`text-[10px] font-bold ${themeColor} opacity-90 uppercase mt-0.5`}>
              Agreement Score
            </span>
            <span className="text-[8px] text-foreground/40 mt-1 leading-tight">
              Heuristic score, not a calibrated probability
            </span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* 2. Signal Breakdown */}
        <div className="bg-card border border-border rounded-2xl p-6 shadow-sm">
          <div className="flex justify-between items-center mb-6">
            <h3 className="text-sm font-bold uppercase tracking-wider text-foreground/50 flex items-center space-x-2">
              <Activity className="w-4 h-4" />
              <span>Linguistic Risk Analysis (Heuristic)</span>
            </h3>
            <span className="text-[10px] text-foreground/40 font-mono">Rule-based</span>
          </div>
          <div className="space-y-4">
            <SignalBar label="Sensational Language" value={sensationalScore} color={sensationalScore > 50 ? 'bg-danger-500' : 'bg-primary'} />
            <SignalBar label="Clickbait Indicators" value={clickbaitScore} color={clickbaitScore > 50 ? 'bg-danger-500' : 'bg-primary'} />
            <SignalBar label="Urgency Signal" value={urgencyScore} color={urgencyScore > 50 ? 'bg-danger-500' : 'bg-primary'} />
            <SignalBar label="Source Reliability Tier" value={sourceScore} color={sourceScore < 50 ? 'bg-danger-500' : 'bg-success-500'} />
          </div>
          <p className="text-[11px] text-foreground/50 mt-4 pt-3 border-t border-border">
            Note: Sensational or urgent wording indicates suspicious style, but does not prove a claim is false without verified external evidence.
          </p>
        </div>

        {/* 3. Why This Result */}
        <div className="bg-card border border-border rounded-2xl p-6 shadow-sm flex flex-col h-full max-h-[400px] overflow-y-auto">
          <h3 className="text-sm font-bold uppercase tracking-wider text-foreground/50 mb-6 flex items-center space-x-2">
            <Info className="w-4 h-4" />
            <span>Verification Reasoning</span>
          </h3>
          <div className="space-y-4">
            <div className="mb-4">
              <h4 className="text-xs font-bold text-primary mb-2 uppercase">Tamil Explanation</h4>
              <ul className="space-y-2">
                {result.explanation_ta?.map((exp, i) => (
                  <ExplanationItem key={i} icon={Info} color="text-primary-500" text={exp} />
                ))}
              </ul>
            </div>
            <div>
              <h4 className="text-xs font-bold text-foreground/50 mb-2 uppercase">English Explanation</h4>
              <ul className="space-y-2">
                {result.explanation_en?.map((exp, i) => (
                  <ExplanationItem key={i} icon={Info} color="text-foreground/50" text={exp} />
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>

      {/* 4. Claim Extraction */}
      <div className="bg-card border border-border rounded-2xl p-6 shadow-sm">
        <h3 className="text-sm font-bold uppercase tracking-wider text-foreground/50 mb-2 flex items-center space-x-2">
          <FileText className="w-4 h-4" />
          <span>Extracted Claim Under Investigation</span>
        </h3>
        <blockquote className="border-l-4 border-primary pl-4 py-3 my-2 text-base md:text-lg bg-secondary/30 rounded-r-lg font-medium">
          "{result.extracted_claim || result.raw_input}"
        </blockquote>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* 5. Source Credibility */}
        <div className="bg-card border border-border rounded-2xl p-6 shadow-sm">
          <h3 className="text-sm font-bold uppercase tracking-wider text-foreground/50 mb-4 flex items-center space-x-2">
            <Globe className="w-4 h-4" />
            <span>Source Credibility</span>
          </h3>
          <div className="mb-4 flex justify-between items-center bg-secondary/50 p-4 rounded-xl">
            <div>
              <p className="font-bold text-sm">{result.source_info.name}</p>
              <p className="text-xs text-foreground/50">{result.source_info.category} • {result.source_info.tier}</p>
            </div>
            <div className="text-right">
              <span className={`text-2xl font-black ${sourceScore < 50 ? 'text-warning-600' : 'text-success-600'}`}>
                {sourceScore}
              </span>
              <span className="text-xs text-foreground/50 ml-1">/ 100</span>
            </div>
          </div>
          <p className="text-xs text-foreground/60 leading-relaxed">
            {result.source_info.description || 'Source evaluated against the Tamil media source credibility database.'}
          </p>
        </div>

        {/* 6. Evidence Section */}
        <div className="bg-card border border-border rounded-2xl p-6 shadow-sm h-full max-h-[400px] overflow-y-auto">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-sm font-bold uppercase tracking-wider text-foreground/50 flex items-center space-x-2">
              <Search className="w-4 h-4" />
              <span>Grounded Evidence ({result.evidence?.length || 0})</span>
            </h3>
            <span className="text-[10px] text-foreground/40 font-mono">
              Status: {result.search_status}
            </span>
          </div>
          
          {result.search_queries && result.search_queries.length > 0 && (
            <div className="mb-4 p-3 bg-secondary/30 rounded-xl border border-border">
              <span className="text-[10px] font-bold text-foreground/50 uppercase block mb-1.5">Search Queries Executed</span>
              <div className="flex flex-wrap gap-1.5">
                {result.search_queries.map((q, qIdx) => (
                  <span key={qIdx} className="px-2 py-0.5 rounded bg-background/80 text-[11px] font-mono border border-border text-foreground/80">
                    "{q}"
                  </span>
                ))}
              </div>
            </div>
          )}

          {result.evidence?.length > 0 ? result.evidence.map((ev, idx) => {
            const isRelevant = ev.relevance_classification === 'VERIFIED_RELEVANT';
            const isContextual = ev.relevance_classification === 'CONTEXTUAL_UPDATE';
            const isUncertain = ev.relevance_classification === 'RELEVANCE_UNCERTAIN';
            const isContentUnverified = ev.relevance_classification === 'URL_RESOLVED_CONTENT_UNVERIFIED';

            return (
              <div key={idx} className={`border ${ev.relationship === 'contradicts' ? 'border-danger-500/30 bg-danger-500/5' : ev.relationship === 'supports' ? 'border-success-500/30 bg-success-500/5' : 'border-border bg-secondary/20'} rounded-xl p-4 mb-4`}>
                 <div className="flex justify-between items-start mb-2 flex-wrap gap-1.5">
                   <div className="flex items-center space-x-1.5 flex-wrap gap-1">
                     <span className={`text-[10px] font-bold px-2 py-0.5 text-white rounded uppercase ${ev.relationship === 'contradicts' ? 'bg-danger-500' : ev.relationship === 'supports' ? 'bg-success-500' : 'bg-warning-500'}`}>
                       {ev.relationship}
                     </span>
                     <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded border uppercase ${
                       isRelevant ? 'bg-success-500/10 text-success-600 border-success-500/30' : 
                       isContextual ? 'bg-blue-500/10 text-blue-600 border-blue-500/30' :
                       isContentUnverified ? 'bg-orange-500/10 text-orange-600 border-orange-500/30' :
                       isUncertain ? 'bg-warning-500/10 text-warning-600 border-warning-500/30' : 
                       'bg-secondary text-foreground/60 border-border'
                     }`}>
                       {ev.relevance_classification || 'VERIFIED_RELEVANT'}
                     </span>
                     {ev.url_type && (
                       <span className="text-[9px] px-1.5 py-0.5 rounded bg-background/60 font-mono text-foreground/50">
                         {ev.url_type === 'direct_publisher' ? 'Direct' : 'Redirect'}
                       </span>
                     )}
                     {ev.muril_label && (
                       <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/30 uppercase">
                         MuRIL: {ev.muril_label} ({Math.round((ev.muril_confidence || 0) * 100)}%) [EXPERIMENTAL]
                       </span>
                     )}
                   </div>
                   <span className="text-[11px] text-foreground/50 font-mono">
                     {ev.published_date ? `Date: ${ev.published_date}` : 'Date: Not available'}
                   </span>
                 </div>
                 <h4 className="font-bold text-sm mb-1">{ev.title}</h4>
                 {ev.title_mismatch_detected && (
                   <span className="inline-block text-[9px] text-blue-600 font-semibold mb-1">
                     ✓ Title verified from destination HTML
                   </span>
                 )}
                 <p className="text-xs text-foreground/70 mb-2 leading-relaxed">"{ev.snippet}"</p>
                 {ev.inspection_notes && (
                   <p className="text-[10px] text-foreground/50 italic mb-2">
                     {ev.inspection_notes}
                   </p>
                 )}
                 {ev.url && (ev.url.startsWith('http://') || ev.url.startsWith('https://')) ? (
                   <div className="flex flex-col space-y-0.5 pt-1 border-t border-border/50">
                     <a href={ev.url} target="_blank" rel="noopener noreferrer" className="text-xs text-primary hover:underline flex items-center space-x-1 font-semibold">
                       <Globe className="w-3 h-3" /> <span>{ev.source} — Read Original Source</span>
                     </a>
                     <span className="text-[10px] text-foreground/40 font-mono truncate">
                       {ev.original_url || ev.url}
                     </span>
                   </div>
                 ) : (
                   <span className="text-xs text-foreground/40 italic">Source link unavailable</span>
                 )}
              </div>
            );
          }) : (
            <div className="text-center p-6 text-foreground/50 text-sm space-y-1">
              <p className="font-semibold text-foreground/70">No direct evidence retrieved</p>
              <p className="text-xs text-foreground/40">
                {result.search_status === 'SEARCH_UNAVAILABLE'
                  ? 'Server-side GEMINI_API_KEY is not configured for live search grounding.'
                  : result.search_status === 'SEARCH_FAILED'
                  ? 'Search query execution failed.'
                  : 'Search completed with no authoritative matching records found on public web sources.'}
              </p>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}

function SignalBar({ label, value, color }: { label: string, value: number, color: string }) {
  return (
    <div>
      <div className="flex justify-between text-xs font-bold mb-1">
        <span>{label}</span>
        <span>{value}%</span>
      </div>
      <div className="w-full bg-secondary h-2 rounded-full overflow-hidden">
        <div className={`h-full ${color}`} style={{ width: `${Math.min(100, Math.max(0, value))}%` }}></div>
      </div>
    </div>
  );
}

function ExplanationItem({ color, text }: { key?: React.Key; icon: any; color: string; text: string }) {
  return (
    <li className="flex items-start space-x-2 text-xs leading-relaxed text-foreground/80">
      <span className={`${color} font-bold mt-0.5`}>•</span>
      <span className="font-medium">{text}</span>
    </li>
  );
}
