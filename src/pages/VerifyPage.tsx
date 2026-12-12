import React, { useState } from 'react';
import { Type, Link as LinkIcon, Image as ImageIcon, Mic, Video, ArrowLeft, Sparkles, AlertCircle } from 'lucide-react';
import { TextInput } from '../components/verify/TextInput';
import { UrlInput } from '../components/verify/UrlInput';
import { ImageInput } from '../components/verify/ImageInput';
import { VoiceInput } from '../components/verify/VoiceInput';
import { VideoInput } from '../components/verify/VideoInput';
import { AnalysisProgress } from '../components/analysis/AnalysisProgress';
import { ResultDashboard } from '../components/analysis/ResultDashboard';
import { motion, AnimatePresence } from 'motion/react';
import { AnalysisResult } from '../types';

type InputMode = 'text' | 'url' | 'image' | 'voice' | 'video';
type ViewState = 'input' | 'analyzing' | 'result';

export function VerifyPage() {
  const [activeMode, setActiveMode] = useState<InputMode>('text');
  const [viewState, setViewState] = useState<ViewState>('input');
  const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleAnalyze = async (data: any) => {
    setViewState('analyzing');
    setError(null);
    setAnalysisResult(null);

    try {
      let endpoint = '';
      let payload = {};

      if (data.text) {
        endpoint = '/api/analyze/text';
        payload = { text: data.text.trim() };
      } else if (data.url) {
        endpoint = '/api/analyze/url';
        payload = { url: data.url.trim() };
      } else if (data.audioBase64) {
        endpoint = '/api/analyze/audio';
        payload = { audioBase64: data.audioBase64, mimeType: data.mimeType || 'audio/webm' };
      } else if (data.imageBase64) {
        endpoint = '/api/analyze/image';
        payload = { imageBase64: data.imageBase64, mimeType: data.mimeType || 'image/png' };
      } else {
        throw new Error('No valid content provided for verification.');
      }

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.error || 'Failed to analyze content');
      }

      const result: AnalysisResult = await response.json();
      setAnalysisResult(result);
      setViewState('result');
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'An unexpected error occurred during analysis.');
      setViewState('input');
    }
  };

  const resetToInput = () => {
    setViewState('input');
    setAnalysisResult(null);
    setError(null);
  };

  const modes = [
    { id: 'text', label: 'Text', tamil: 'உரை', icon: Type },
    { id: 'url', label: 'URL / Link', tamil: 'இணைப்பு', icon: LinkIcon },
    { id: 'image', label: 'Image', tamil: 'படம்', icon: ImageIcon },
    { id: 'voice', label: 'Voice', tamil: 'குரல்', icon: Mic },
    { id: 'video', label: 'Video', tamil: 'காணொளி', icon: Video },
  ] as const;

  return (
    <div className="p-6 md:p-10 max-w-5xl mx-auto w-full relative z-10">
      {viewState === 'input' && (
        <div className="text-center space-y-6 mb-16 mt-8 md:mt-12">
          <div className="inline-flex items-center justify-center space-x-2 bg-primary/10 border border-primary/20 px-4 py-1.5 rounded-full mb-4">
            <Sparkles className="w-4 h-4 text-primary" />
            <span className="text-xs font-bold text-primary tracking-widest uppercase font-tamil">தமிழ் AI சரிபார்ப்பு மையம்</span>
          </div>
          
          <h1 className="text-5xl md:text-7xl font-black tracking-tight text-gradient drop-shadow-sm">
            VISION THAMIZH
          </h1>
          
          <div className="space-y-2">
            <p className="text-xl md:text-2xl text-foreground/80 font-medium max-w-2xl mx-auto leading-relaxed">
              AI-powered credibility analysis for Tamil and regional-language content.
            </p>
            <p className="text-sm md:text-base text-foreground/50 font-tamil max-w-xl mx-auto">
              தகவல்களின் உண்மையை அறிய உரை, படம், குரல் அல்லது இணைப்பை இங்கே சரிபார்க்கவும்.
            </p>
          </div>
        </div>
      )}

      {viewState === 'result' && (
        <div className="mb-6">
          <button 
            onClick={resetToInput}
            className="flex items-center space-x-2 px-4 py-2 bg-card border border-border rounded-lg text-sm font-semibold text-foreground/70 hover:text-primary hover:border-primary/50 transition-all shadow-sm"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Verify another item (மீண்டும் சரிபார்)</span>
          </button>
        </div>
      )}

      {error && viewState === 'input' && (
        <div className="mb-8 p-4 bg-danger-500/10 border border-danger-500/20 rounded-xl flex items-center space-x-3 text-danger-600">
          <AlertCircle className="w-5 h-5 flex-shrink-0" />
          <p className="text-sm font-medium">{error}</p>
        </div>
      )}

      <div className="space-y-8">
        {viewState === 'input' && (
          <div className="flex flex-col items-center">
            <h2 className="text-sm font-bold text-center tracking-widest text-foreground/50 uppercase mb-6 flex items-center space-x-4 w-full">
              <span className="flex-1 h-px bg-border"></span>
              <span>Select Input Mode</span>
              <span className="flex-1 h-px bg-border"></span>
            </h2>
            
            <div className="flex flex-wrap justify-center gap-3 md:gap-4 w-full max-w-3xl">
              {modes.map((mode) => (
                <button
                  key={mode.id}
                  onClick={() => setActiveMode(mode.id as InputMode)}
                  className={`flex items-center space-x-3 px-6 py-4 rounded-2xl transition-all duration-300 border ${
                    activeMode === mode.id
                      ? 'bg-gradient-to-br from-primary to-accent text-white border-transparent shadow-[0_8px_30px_rgba(79,115,229,0.3)] scale-105 transform z-10'
                      : 'glass text-foreground/70 hover:bg-white/40 dark:hover:bg-black/40 hover:text-foreground hover:scale-105'
                  }`}
                >
                  <mode.icon className={`w-6 h-6 ${activeMode === mode.id ? 'text-white' : 'text-primary/70'}`} />
                  <div className="flex flex-col items-start text-left">
                    <span className="font-bold text-sm">{mode.label}</span>
                    <span className={`text-[11px] font-tamil font-medium ${activeMode === mode.id ? 'text-white/80' : 'text-foreground/50'}`}>
                      {mode.tamil}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        <div className={viewState === 'input' ? "glass rounded-3xl p-1.5 md:p-2 shadow-xl shadow-primary/5 overflow-hidden min-h-[450px]" : ""}>
          <div className={viewState === 'input' ? "bg-card/50 rounded-2xl h-full p-4 md:p-8" : ""}>
            <AnimatePresence mode="wait">
              <motion.div
                key={viewState + activeMode}
                initial={{ opacity: 0, y: 20, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -20, scale: 0.98 }}
                transition={{ duration: 0.3, type: "spring", stiffness: 200, damping: 20 }}
                className="h-full"
              >
                {viewState === 'input' && activeMode === 'text' && <TextInput onAnalyze={handleAnalyze} />}
                {viewState === 'input' && activeMode === 'url' && <UrlInput onAnalyze={handleAnalyze} />}
                {viewState === 'input' && activeMode === 'image' && <ImageInput onAnalyze={handleAnalyze} />}
                {viewState === 'input' && activeMode === 'voice' && <VoiceInput onAnalyze={handleAnalyze} />}
                {viewState === 'input' && activeMode === 'video' && <VideoInput onAnalyze={handleAnalyze} />}
                
                {viewState === 'analyzing' && <AnalysisProgress isProcessing={true} />}
                
                {viewState === 'result' && analysisResult && <ResultDashboard result={analysisResult} />}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  );
}
