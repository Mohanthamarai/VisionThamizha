import React, { useState } from 'react';
import { ArrowRight, Link as LinkIcon, Globe, Sparkles } from 'lucide-react';

export function UrlInput({ onAnalyze }: { onAnalyze: (data: any) => void }) {
  const [url, setUrl] = useState('');

  const handleAnalyze = () => {
    onAnalyze({ url });
  };

  return (
    <div className="flex flex-col h-full bg-transparent p-2 justify-center">
      <div className="max-w-3xl mx-auto w-full space-y-10">
        <div className="text-center space-y-4">
          <div className="w-16 h-16 bg-gradient-to-br from-primary/20 to-accent/20 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-inner border border-white/10 relative overflow-hidden group">
            <div className="absolute inset-0 bg-primary/10 translate-y-full group-hover:translate-y-0 transition-transform"></div>
            <Globe className="w-8 h-8 text-primary relative z-10" />
          </div>
          <h3 className="text-2xl font-black text-foreground">Analyze Public URLs (இணைய இணைப்புகள்)</h3>
          <p className="text-foreground/60 text-base max-w-lg mx-auto">
            Paste a public news article or webpage URL to extract and analyze its claims in Tamil or English.
          </p>
        </div>

        <div className="relative group mx-auto w-full max-w-2xl">
          <div className="absolute inset-y-0 left-0 pl-6 flex items-center pointer-events-none z-10">
            <LinkIcon className="h-6 w-6 text-foreground/40 group-focus-within:text-primary transition-colors" />
          </div>
          <input
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            className="block w-full pl-16 pr-40 py-6 bg-card/60 backdrop-blur-md border border-border rounded-2xl text-foreground text-lg placeholder:text-foreground/30 focus:ring-2 focus:ring-primary/40 focus:border-primary transition-all shadow-[0_8px_30px_rgba(0,0,0,0.04)]"
            placeholder="https://example.com/tamil-news-article"
          />
          <div className="absolute inset-y-3 right-3">
            <button
              onClick={handleAnalyze}
              disabled={!url.startsWith('http')}
              className="h-full flex items-center space-x-2 px-6 bg-gradient-to-r from-primary to-accent text-white rounded-xl text-sm font-black hover:shadow-[0_0_20px_rgba(139,92,246,0.4)] disabled:opacity-50 disabled:cursor-not-allowed transition-all"
            >
              <span>Analyze</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="mt-12 pt-8 border-t border-border/50 text-center">
          <div className="flex items-center justify-center space-x-2 mb-6">
            <Sparkles className="w-4 h-4 text-warning-500" />
            <p className="text-xs text-foreground/50 font-bold uppercase tracking-widest">Supported Sources</p>
          </div>
          <div className="flex flex-wrap justify-center gap-3">
            {['News Websites', 'Public Blogs', 'Government Portals', 'Fact Check DBs'].map(tag => (
              <span key={tag} className="px-4 py-2 glass hover:bg-white/40 dark:hover:bg-black/40 text-foreground/70 font-semibold text-xs rounded-xl cursor-default transition-colors">
                {tag}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
