import React, { useState } from 'react';
import { ArrowRight, AlertCircle, Sparkles } from 'lucide-react';

export function TextInput({ onAnalyze }: { onAnalyze: (data: any) => void }) {
  const [text, setText] = useState('');
  const [isFocused, setIsFocused] = useState(false);
  
  const handleAnalyze = () => {
    onAnalyze({ text });
  };

  return (
    <div className="flex flex-col h-full bg-transparent p-2">
      <div 
        className={`flex-1 relative rounded-2xl overflow-hidden transition-all duration-500 ${
          isFocused 
            ? 'ring-2 ring-primary/50 shadow-[0_0_30px_rgba(79,115,229,0.15)] bg-card/80' 
            : 'ring-1 ring-border bg-card/40 hover:bg-card/60'
        }`}
      >
        <div className="absolute top-4 left-4 flex items-center space-x-2 pointer-events-none">
          {!text && (
            <div className="text-foreground/40 font-tamil text-lg leading-relaxed">
              செய்தியை இங்கே ஒட்டவும்...
              <span className="block text-sm opacity-60 mt-1 font-sans">Paste a Tamil news article, WhatsApp message, or suspicious claim.</span>
            </div>
          )}
        </div>
        
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          className="w-full h-[250px] resize-none bg-transparent border-0 focus:ring-0 p-6 pt-4 text-xl text-foreground font-tamil leading-relaxed relative z-10"
        />
        
        <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between">
          <div className="flex items-center space-x-4 text-xs font-bold text-foreground/50 bg-background/50 px-3 py-1.5 rounded-full backdrop-blur-md">
            <span>{text.length} chars</span>
            {text.length > 0 && (
              <span className="flex items-center space-x-1 text-primary-600 dark:text-primary-400">
                <AlertCircle className="w-3 h-3" />
                <span>Tamil / English Detected</span>
              </span>
            )}
          </div>
        </div>
      </div>
      
      <div className="flex flex-col sm:flex-row items-center justify-end pt-6 gap-4">
        <button 
          onClick={() => setText('')}
          className="px-6 py-3 rounded-xl text-sm font-bold text-foreground/60 hover:text-foreground hover:bg-secondary transition-all"
        >
          Clear (அழி)
        </button>
        <button 
          onClick={handleAnalyze}
          disabled={text.length < 10}
          className="group relative flex items-center justify-center space-x-2 px-8 py-3 rounded-xl text-sm font-black bg-gradient-to-r from-primary to-accent text-white disabled:opacity-50 disabled:cursor-not-allowed hover:shadow-[0_0_20px_rgba(139,92,246,0.4)] transition-all overflow-hidden"
        >
          <div className="absolute inset-0 bg-white/20 translate-y-full group-hover:translate-y-0 transition-transform duration-300 ease-out"></div>
          <span className="relative flex items-center space-x-2">
            <span>Analyze (பகுப்பாய்வு செய்)</span>
            <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
          </span>
        </button>
      </div>
      
      {/* Demo Section */}
      <div className="mt-8 pt-6 border-t border-border/50">
        <div className="flex items-center space-x-2 mb-4">
          <Sparkles className="w-4 h-4 text-warning-500" />
          <p className="text-xs text-foreground/60 font-bold uppercase tracking-widest">Try an example</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <button 
            onClick={() => setText('தமிழக அரசு அனைத்து கல்லூரி மாணவர்களுக்கும் ₹25,000 வழங்கும்.')}
            className="text-left p-4 rounded-xl glass hover:bg-white/40 dark:hover:bg-black/40 border border-transparent hover:border-primary/30 transition-all group"
          >
            <span className="block text-[10px] font-bold text-primary mb-1 uppercase">Financial Scam Claim</span>
            <span className="font-tamil text-sm text-foreground/80 group-hover:text-foreground transition-colors line-clamp-2">
              "தமிழக அரசு அனைத்து கல்லூரி மாணவர்களுக்கும் ₹25,000 வழங்கும்."
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
