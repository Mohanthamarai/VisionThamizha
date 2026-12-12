import React, { useState, useEffect } from 'react';
import { History, Search, FileText, CheckCircle2, AlertTriangle, XCircle, HelpCircle, ExternalLink } from 'lucide-react';
import { AnalysisResult } from '../types';
import { ResultCard } from './ResultCard';

export const HistoryViewer: React.FC = () => {
  const [history, setHistory] = useState<AnalysisResult[]>([]);
  const [selectedAnalysis, setSelectedAnalysis] = useState<AnalysisResult | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterClass, setFilterClass] = useState<string>('ALL');

  const fetchHistory = async () => {
    try {
      const res = await fetch('/api/analyses');
      if (res.ok) {
        const data = await res.json();
        setHistory(data);
      }
    } catch (err) {
      console.error('Failed to fetch verification history:', err);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, []);

  const filteredHistory = history.filter((item) => {
    const matchesSearch =
      item.extracted_claim.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.raw_input.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesFilter = filterClass === 'ALL' || item.classification === filterClass;
    return matchesSearch && matchesFilter;
  });

  return (
    <div className="space-y-8 max-w-6xl mx-auto px-4 py-8">
      
      {/* Header */}
      <div className="bg-slate-900 text-white rounded-2xl p-6 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-teal-500/20 text-teal-300 text-xs font-semibold mb-2">
            <History className="w-3.5 h-3.5" />
            <span>Verification Log Archive</span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight">
            கடந்த சரிபார்ப்பு அறிக்கைகள் (Verification History)
          </h2>
          <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-2xl">
            Audit trail of all Tamil claims verified during the session with full linguistic signals, source reputation scores, and grounded web evidence links.
          </p>
        </div>
      </div>

      {/* Selected Analysis Full Report Modal / View */}
      {selectedAnalysis && (
        <div className="space-y-3">
          <div className="flex items-center justify-between bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Viewing Full Report: {selectedAnalysis.analysis_id}
            </h3>
            <button
              onClick={() => setSelectedAnalysis(null)}
              className="px-3 py-1 bg-slate-200 dark:bg-slate-800 rounded-lg text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-300"
            >
              Close Detailed View
            </button>
          </div>
          <ResultCard result={selectedAnalysis} />
        </div>
      )}

      {/* Filter and Search */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search past claims or keywords..."
            className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs sm:text-sm"
          />
        </div>

        <div className="flex items-center space-x-1 overflow-x-auto w-full sm:w-auto text-xs">
          {['ALL', 'LIKELY_RELIABLE', 'POTENTIALLY_MISLEADING', 'LIKELY_FALSE', 'NEEDS_VERIFICATION'].map((cls) => (
            <button
              key={cls}
              onClick={() => setFilterClass(cls)}
              className={`px-3 py-1.5 rounded-lg font-semibold transition-all shrink-0 ${
                filterClass === cls
                  ? 'bg-teal-600 text-white shadow-xs'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
              }`}
            >
              {cls}
            </button>
          ))}
        </div>
      </div>

      {/* History List */}
      {filteredHistory.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-12 text-center border border-slate-200 dark:border-slate-800">
          <FileText className="w-10 h-10 mx-auto text-slate-400 mb-3" />
          <h3 className="text-base font-bold text-slate-800 dark:text-slate-200">
            No Verification Records Found
          </h3>
          <p className="text-xs text-slate-500 mt-1">
            Perform claim verifications in the 'சரிபார்ப்பு' main tab to build your session audit log.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredHistory.map((item) => (
            <div
              key={item.analysis_id}
              onClick={() => setSelectedAnalysis(item)}
              className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-teal-500/50 transition-all cursor-pointer shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-1 max-w-2xl">
                <div className="flex items-center space-x-2">
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase ${
                    item.classification === 'LIKELY_RELIABLE' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' :
                    item.classification === 'POTENTIALLY_MISLEADING' ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300' :
                    item.classification === 'LIKELY_FALSE' ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300' :
                    'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}>
                    {item.classification}
                  </span>

                  <span className="text-xs font-mono font-bold text-slate-500">
                    ID: {item.analysis_id}
                  </span>

                  <span className="text-xs text-slate-400">
                    {new Date(item.created_at).toLocaleTimeString()}
                  </span>
                </div>

                <h4 className="text-sm font-bold text-slate-900 dark:text-white line-clamp-1">
                  "{item.extracted_claim}"
                </h4>

                <p className="text-xs text-slate-500 truncate">
                  Input ({item.input_type}): {item.raw_input}
                </p>
              </div>

              <div className="flex items-center space-x-3 shrink-0">
                <span className="text-xs font-bold text-teal-600 dark:text-teal-400 font-mono">
                  {item.confidence}% Confidence
                </span>
                <span className="text-xs px-3 py-1.5 rounded-lg bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 font-semibold border border-teal-200 dark:border-teal-800">
                  View Report
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

    </div>
  );
};
