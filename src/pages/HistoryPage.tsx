import React, { useState, useEffect } from 'react';
import { Search, Filter, ShieldCheck, AlertTriangle, Info, MessageSquare, Globe, ArrowRight, CheckCircle2, XCircle, HelpCircle } from 'lucide-react';
import { AnalysisResult } from '../types';

export function HistoryPage() {
  const [searchTerm, setSearchTerm] = useState('');
  const [filterClass, setFilterClass] = useState<string>('ALL');
  const [history, setHistory] = useState<AnalysisResult[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    async function loadHistory() {
      try {
        const res = await fetch('/api/analyses');
        if (res.ok) {
          const data = await res.json();
          setHistory(Array.isArray(data) ? data : []);
        }
      } catch (err) {
        console.error('Failed to load session history:', err);
      } finally {
        setLoading(false);
      }
    }
    loadHistory();
  }, []);

  const filteredHistory = history.filter((item) => {
    const assessment = item.claim_assessment || item.classification;
    const matchesSearch =
      (item.extracted_claim || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (item.raw_input || '').toLowerCase().includes(searchTerm.toLowerCase());
    const matchesFilter = filterClass === 'ALL' || assessment === filterClass;
    return matchesSearch && matchesFilter;
  });

  const getAssessmentBadge = (item: AnalysisResult) => {
    const assessment = item.claim_assessment || item.classification;
    switch (assessment) {
      case 'SUPPORTED':
      case 'LIKELY_RELIABLE':
        return (
          <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-success-500/10 text-success-600 border border-success-500/20">
            <CheckCircle2 className="w-3 h-3" />
            <span>Supported</span>
          </span>
        );
      case 'CONTRADICTED':
      case 'LIKELY_FALSE':
        return (
          <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-danger-500/10 text-danger-600 border border-danger-500/20">
            <XCircle className="w-3 h-3" />
            <span>Contradicted</span>
          </span>
        );
      case 'SEARCH_UNAVAILABLE':
        return (
          <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-500/10 text-amber-600 border border-amber-500/20">
            <AlertTriangle className="w-3 h-3" />
            <span>Search Unavailable</span>
          </span>
        );
      case 'INSUFFICIENT_EVIDENCE':
      case 'NEEDS_VERIFICATION':
      default:
        return (
          <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-500/10 text-slate-600 border border-slate-500/20">
            <HelpCircle className="w-3 h-3" />
            <span>Insufficient Evidence</span>
          </span>
        );
    }
  };

  return (
    <div className="p-6 md:p-10 max-w-5xl mx-auto w-full">
      <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">Investigation History</h1>
          <p className="text-sm text-foreground/50 mt-1">
            Real verification records generated during this session.
          </p>
        </div>
        
        <div className="flex space-x-2">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-foreground/40" />
            <input 
              type="text" 
              placeholder="Search history..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9 pr-4 py-2 bg-card border border-border rounded-lg text-sm w-full md:w-64 focus:ring-2 focus:ring-primary/20 focus:border-primary"
            />
          </div>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-2 mb-6">
        {['ALL', 'SUPPORTED', 'CONTRADICTED', 'INSUFFICIENT_EVIDENCE', 'SEARCH_UNAVAILABLE'].map((filter) => (
          <button
            key={filter}
            onClick={() => setFilterClass(filter)}
            className={`px-4 py-1.5 rounded-full text-xs font-semibold border transition-all ${
              filterClass === filter 
                ? 'bg-primary text-primary-foreground border-primary' 
                : 'bg-card border-border text-foreground/60 hover:bg-secondary'
            }`}
          >
            {filter}
          </button>
        ))}
      </div>

      {/* Persistence Note */}
      <div className="mb-6 p-4 rounded-xl bg-secondary/50 border border-border text-xs text-foreground/60 flex items-center justify-between">
        <span>Session Storage: Records are stored in server in-memory cache for the current session.</span>
        <span className="font-mono text-foreground/40">{history.length} records</span>
      </div>

      {loading ? (
        <div className="text-center p-12 text-foreground/50 text-sm">Loading verification history...</div>
      ) : filteredHistory.length === 0 ? (
        <div className="bg-card border border-border rounded-xl p-12 text-center space-y-2">
          <HelpCircle className="w-8 h-8 text-foreground/30 mx-auto" />
          <h3 className="font-bold text-foreground/80">No Investigation Records Found</h3>
          <p className="text-xs text-foreground/50 max-w-sm mx-auto">
            {history.length === 0
              ? 'No verifications have been performed in this session yet. Go to the Verify tab to test a claim.'
              : 'No records matched your search filter.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredHistory.map((item) => (
            <div key={item.analysis_id} className="bg-card border border-border rounded-xl p-5 hover:shadow-md transition-shadow">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
                <div className="flex items-center space-x-2">
                  {getAssessmentBadge(item)}
                  <span className="text-[10px] text-foreground/40 font-mono">
                    {new Date(item.created_at).toLocaleString()}
                  </span>
                </div>
                <div className="text-xs font-medium text-foreground/50">
                  {item.evidence.length} evidence sources
                </div>
              </div>

              <h4 className="font-bold text-base text-foreground leading-snug my-2">
                {item.extracted_claim || item.raw_input}
              </h4>

              <div className="flex flex-wrap gap-4 text-xs text-foreground/60 pt-2 border-t border-border mt-3">
                <div>
                  <span className="text-foreground/40">Language:</span>{' '}
                  <span className="font-semibold uppercase">{item.language}</span>
                </div>
                <div>
                  <span className="text-foreground/40">Source Tier:</span>{' '}
                  <span className="font-semibold">{item.source_info.tier}</span>
                </div>
                <div>
                  <span className="text-foreground/40">Sensationalism:</span>{' '}
                  <span className="font-semibold">{Math.round(item.linguistic_signals.sensationalism * 100)}%</span>
                </div>
                <div>
                  <span className="text-foreground/40">Pipeline:</span>{' '}
                  <span className="font-mono text-[11px]">{item.search_occurred ? 'Live Grounding' : 'Heuristic'}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
