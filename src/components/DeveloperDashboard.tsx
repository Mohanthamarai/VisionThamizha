import React, { useState } from 'react';
import { Cpu, Database, Layers, History, ShieldCheck } from 'lucide-react';
import { MLModelBenchmark } from './MLModelBenchmark';
import { SourceDirectory } from './SourceDirectory';
import { AnalysisHistory } from './AnalysisHistory';

export const DeveloperDashboard: React.FC = () => {
  const [subTab, setSubTab] = useState<'benchmarks' | 'sources' | 'history'>('benchmarks');

  return (
    <div className="space-y-6 max-w-6xl mx-auto px-4 py-8">
      
      {/* Top Banner for Judges */}
      <div className="bg-slate-950 text-white rounded-3xl p-6 sm:p-8 border border-purple-900/50 shadow-2xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center space-x-2 px-3.5 py-1 rounded-full bg-purple-500/20 text-purple-300 text-xs font-bold mb-2 border border-purple-500/30">
            <Cpu className="w-4 h-4 text-purple-400" />
            <span>DEVELOPER & RESEARCH MODE FOR HACKATHON JUDGES</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-black tracking-tight bg-gradient-to-r from-white via-purple-100 to-purple-300 bg-clip-text text-transparent">
            Technical Architecture & Tamil NLP Benchmarks
          </h2>
          <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-2xl font-medium">
            Inspect model pipeline benchmarks, confusion matrices, macro F1 evaluation, and the Tier 1-5 Tamil Media Source Database.
          </p>
        </div>

        {/* Sub-tab switcher */}
        <div className="flex bg-slate-900 p-1.5 rounded-2xl border border-slate-800 text-xs font-bold shrink-0">
          <button
            onClick={() => setSubTab('benchmarks')}
            className={`flex items-center space-x-2 px-4 py-2.5 rounded-xl transition-all cursor-pointer ${
              subTab === 'benchmarks' ? 'bg-purple-600 text-white shadow-lg' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Layers className="w-4 h-4" />
            <span>ML Benchmarks</span>
          </button>

          <button
            onClick={() => setSubTab('sources')}
            className={`flex items-center space-x-2 px-4 py-2.5 rounded-xl transition-all cursor-pointer ${
              subTab === 'sources' ? 'bg-purple-600 text-white shadow-lg' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Database className="w-4 h-4" />
            <span>Media Source DB</span>
          </button>

          <button
            onClick={() => setSubTab('history')}
            className={`flex items-center space-x-2 px-4 py-2.5 rounded-xl transition-all cursor-pointer ${
              subTab === 'history' ? 'bg-purple-600 text-white shadow-lg' : 'text-slate-400 hover:text-white'
            }`}
          >
            <History className="w-4 h-4" />
            <span>History Logs</span>
          </button>
        </div>
      </div>

      {/* Sub-tab view */}
      {subTab === 'benchmarks' && <MLModelBenchmark />}
      {subTab === 'sources' && <SourceDirectory />}
      {subTab === 'history' && <AnalysisHistory />}

    </div>
  );
};
