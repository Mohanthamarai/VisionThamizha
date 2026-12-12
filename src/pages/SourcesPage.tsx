import React, { useState, useEffect } from 'react';
import { Search, ShieldCheck, AlertTriangle, Globe, Filter, Info } from 'lucide-react';
import { SourceInfo } from '../types';

export function SourcesPage() {
  const [searchTerm, setSearchTerm] = useState('');
  const [sources, setSources] = useState<SourceInfo[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadSources() {
      try {
        const res = await fetch('/api/sources');
        if (res.ok) {
          const data = await res.json();
          setSources(Array.isArray(data) ? data : []);
        }
      } catch (err) {
        console.error('Failed to load sources from backend:', err);
      } finally {
        setLoading(false);
      }
    }
    loadSources();
  }, []);

  const filteredSources = sources.filter((s) => {
    const q = searchTerm.toLowerCase();
    return s.name.toLowerCase().includes(q) || (s.domain || '').toLowerCase().includes(q) || s.category.toLowerCase().includes(q);
  });

  return (
    <div className="p-6 md:p-10 max-w-5xl mx-auto w-full relative z-10">
      <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">Media Source Reputation Directory</h1>
          <p className="text-sm text-foreground/70 mt-1">
            Registered Tamil and Indian publishers categorized by authoritative reliability tier.
          </p>
        </div>
        
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-foreground/40" />
          <input 
            type="text" 
            placeholder="Search sources or domains..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-9 pr-4 py-2 bg-card border border-border rounded-xl text-sm w-full md:w-64 focus:ring-2 focus:ring-primary/40 focus:border-primary transition-all"
          />
        </div>
      </div>

      {/* Directory stats bar */}
      <div className="mb-6 p-4 rounded-xl bg-secondary/50 border border-border flex flex-wrap items-center justify-between text-xs text-foreground/70 gap-2">
        <div className="flex items-center space-x-2">
          <Info className="w-4 h-4 text-primary" />
          <span>Active Registry: {sources.length} Verified Tamil & National Media Entities</span>
        </div>
        <span className="font-mono text-foreground/50">Tiers 1 through 5</span>
      </div>

      {loading ? (
        <div className="text-center p-12 text-foreground/50 text-sm">Loading media sources directory...</div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {filteredSources.map((source, idx) => {
            const isHighTrust = source.tier === 'Tier 1' || source.tier === 'Tier 2';
            return (
              <div key={idx} className="bg-card border border-border rounded-xl p-5 hover:border-primary/50 transition-all flex flex-col md:flex-row gap-4 justify-between md:items-center">
                <div className="flex items-start space-x-4">
                  <div className={`p-3 rounded-lg flex-shrink-0 ${isHighTrust ? 'bg-success-500/10 text-success-600' : 'bg-warning-500/10 text-warning-600'}`}>
                    {isHighTrust ? <ShieldCheck className="w-6 h-6" /> : <AlertTriangle className="w-6 h-6" />}
                  </div>
                  <div>
                    <div className="flex items-center space-x-2">
                      <h3 className="font-bold text-base text-foreground">{source.name}</h3>
                      {source.is_verified_media && <ShieldCheck className="w-4 h-4 text-success-500" />}
                    </div>
                    <div className="flex items-center space-x-2 text-xs text-foreground/60 mt-1">
                      <Globe className="w-3 h-3" />
                      <span>{source.domain || 'N/A'}</span>
                      <span>•</span>
                      <span>{source.category}</span>
                    </div>
                    {source.description && (
                      <p className="text-xs text-foreground/50 mt-1.5 leading-relaxed">
                        {source.description}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center space-x-4 self-end md:self-center shrink-0">
                  <div className="text-right">
                    <span className="text-[10px] uppercase font-bold text-foreground/40 block">Reliability</span>
                    <span className="text-lg font-black text-foreground">
                      {Math.round(source.reliability_score * 100)}%
                    </span>
                  </div>
                  <span className={`px-3 py-1 rounded-full text-xs font-bold ${
                    source.tier === 'Tier 1' ? 'bg-emerald-500/10 text-emerald-600 border border-emerald-500/30' :
                    source.tier === 'Tier 2' ? 'bg-teal-500/10 text-teal-600 border border-teal-500/30' :
                    source.tier === 'Tier 3' ? 'bg-blue-500/10 text-blue-600 border border-blue-500/30' :
                    'bg-slate-500/10 text-slate-600 border border-slate-500/30'
                  }`}>
                    {source.tier}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
