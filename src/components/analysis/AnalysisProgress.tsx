import React from 'react';
import { Loader2, Search, FileText, Shield } from 'lucide-react';

interface Props {
  isProcessing: boolean;
}

export function AnalysisProgress({ isProcessing }: Props) {
  if (!isProcessing) return null;

  return (
    <div className="flex flex-col items-center justify-center p-12 bg-card rounded-2xl shadow-sm border border-border min-h-[350px]">
      
      <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mb-6 relative">
        <Loader2 className="w-8 h-8 text-primary animate-spin" />
        <Search className="w-4 h-4 text-primary absolute" />
      </div>

      <div className="text-center max-w-md space-y-2 mb-6">
        <h2 className="text-xl font-extrabold tracking-tight">
          Investigating Claim & Retrieving Evidence
        </h2>
        <p className="text-sm text-foreground/60 leading-relaxed">
          Executing Tamil/English text preprocessing, linguistic risk analysis, and searching authoritative news archives via Google Search Grounding.
        </p>
      </div>

      <div className="w-full max-w-sm bg-secondary/50 rounded-xl p-4 border border-border/50 text-xs text-foreground/70 space-y-2">
        <div className="flex items-center space-x-2">
          <FileText className="w-3.5 h-3.5 text-primary" />
          <span>Extracting factual claim statement</span>
        </div>
        <div className="flex items-center space-x-2">
          <Shield className="w-3.5 h-3.5 text-primary" />
          <span>Evaluating sensationalism & source credibility tier</span>
        </div>
        <div className="flex items-center space-x-2">
          <Search className="w-3.5 h-3.5 text-primary" />
          <span>Cross-referencing live web search grounding results</span>
        </div>
      </div>
    </div>
  );
}
