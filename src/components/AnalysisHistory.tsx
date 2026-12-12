import React, { useState, useEffect } from 'react';
import { Clock, CheckCircle2, AlertTriangle, HelpCircle, XCircle } from 'lucide-react';
import { AnalysisResult } from '../types';

export const AnalysisHistory: React.FC = () => {
  const [history, setHistory] = useState<AnalysisResult[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchHistory = async () => {
      try {
        const res = await fetch('/api/analyses');
        if (res.ok) {
          const data = await res.json();
          setHistory(data);
        }
      } catch (err) {
        console.error('Failed to fetch analysis history:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchHistory();
  }, []);

  const getClassificationIcon = (classification: string) => {
    switch (classification) {
      case 'LIKELY_RELIABLE':
        return <CheckCircle2 className="w-5 h-5 text-emerald-500" />;
      case 'POTENTIALLY_MISLEADING':
        return <AlertTriangle className="w-5 h-5 text-amber-500" />;
      case 'LIKELY_FALSE':
        return <XCircle className="w-5 h-5 text-rose-500" />;
      case 'NEEDS_VERIFICATION':
      default:
        return <HelpCircle className="w-5 h-5 text-slate-500" />;
    }
  };

  const getClassificationBadge = (classification: string) => {
    switch (classification) {
      case 'LIKELY_RELIABLE':
        return <span className="bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400 px-2.5 py-1 rounded-full text-xs font-bold border border-emerald-200 dark:border-emerald-800">Likely Reliable</span>;
      case 'POTENTIALLY_MISLEADING':
        return <span className="bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400 px-2.5 py-1 rounded-full text-xs font-bold border border-amber-200 dark:border-amber-800">Potentially Misleading</span>;
      case 'LIKELY_FALSE':
        return <span className="bg-rose-100 text-rose-800 dark:bg-rose-900/30 dark:text-rose-400 px-2.5 py-1 rounded-full text-xs font-bold border border-rose-200 dark:border-rose-800">Likely False</span>;
      case 'NEEDS_VERIFICATION':
      default:
        return <span className="bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-300 px-2.5 py-1 rounded-full text-xs font-bold border border-slate-200 dark:border-slate-700">Needs Verification</span>;
    }
  };

  if (loading) {
    return <div className="p-8 text-center text-slate-500">Loading history...</div>;
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto px-4 py-8">
      <div className="bg-slate-900 text-white rounded-2xl p-6 border border-slate-800 flex items-center space-x-3">
        <Clock className="w-6 h-6 text-teal-400" />
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Analysis History</h2>
          <p className="text-sm text-slate-300">Live log of claims verified during this session.</p>
        </div>
      </div>

      {history.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-8 border border-slate-200 dark:border-slate-800 text-center shadow-sm">
          <p className="text-slate-500 dark:text-slate-400 font-medium">No verifications performed yet. Use the main verify tab to analyze a claim.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {history.map((result) => (
            <div key={result.analysis_id} className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm hover:border-teal-500/50 transition-all flex flex-col sm:flex-row gap-4 items-start">
              
              <div className="shrink-0 pt-1">
                {getClassificationIcon(result.classification)}
              </div>
              
              <div className="flex-1 space-y-2">
                <div className="flex flex-wrap items-center gap-2 mb-2">
                  {getClassificationBadge(result.classification)}
                  <span className="text-xs font-mono font-semibold text-teal-600 dark:text-teal-400 bg-teal-50 dark:bg-teal-950/40 px-2 py-0.5 rounded">
                    Confidence: {result.confidence}%
                  </span>
                  <span className="text-[10px] text-slate-400 dark:text-slate-500">
                    {new Date(result.created_at).toLocaleString()}
                  </span>
                </div>
                
                <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white leading-snug">
                  {result.extracted_claim || result.raw_input}
                </h3>
                
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <div className="text-[10px] uppercase font-bold text-slate-500">
                    Sensationalism <br/>
                    <span className="text-slate-800 dark:text-slate-200">{result.linguistic_signals.sensationalism}</span>
                  </div>
                  <div className="text-[10px] uppercase font-bold text-slate-500">
                    Urgency <br/>
                    <span className="text-slate-800 dark:text-slate-200">{result.linguistic_signals.urgency}</span>
                  </div>
                  <div className="text-[10px] uppercase font-bold text-slate-500">
                    Evidence <br/>
                    <span className="text-slate-800 dark:text-slate-200">{result.evidence_strength}</span>
                  </div>
                  <div className="text-[10px] uppercase font-bold text-slate-500">
                    Source Tier <br/>
                    <span className="text-slate-800 dark:text-slate-200">{result.source_info.tier}</span>
                  </div>
                </div>
              </div>
              
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
