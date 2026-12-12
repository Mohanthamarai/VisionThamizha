import React, { useState } from 'react';
import {
  Mic,
  FileText,
  ImageIcon,
  Link as LinkIcon,
  Sparkles,
  Upload,
  Search,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  Volume2,
  ArrowRight,
  ShieldCheck
} from 'lucide-react';
import { AnalysisResult } from '../types';
import { ResultCard } from './ResultCard';
import { motion, AnimatePresence } from 'motion/react';

interface MainAnalyzerProps {
  onNewAnalysis?: (result: AnalysisResult) => void;
}

export const MainAnalyzer: React.FC<MainAnalyzerProps> = ({ onNewAnalysis }) => {
  const [activeInputType, setActiveInputType] = useState<'voice' | 'paste' | 'image' | 'url'>('voice');
  
  // Inputs
  const [textContent, setTextContent] = useState('');
  const [urlContent, setUrlContent] = useState('');
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  
  // Audio State
  const [isRecording, setIsRecording] = useState(false);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [mediaRecorder, setMediaRecorder] = useState<MediaRecorder | null>(null);

  // Analysis Pipeline State
  const [loading, setLoading] = useState(false);
  const [pipelineStep, setPipelineStep] = useState<string>('');
  const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Instant Viral Tamil Preset Forwards
  const VIRAL_PRESETS = [
    {
      label: '🚨 கல்லூரி விடுமுறை வதந்தி',
      claim: 'அவசர செய்தி! நாளை தமிழ்நாட்டில் அனைத்து கல்லூரிகளுக்கும் மின்சார கட்டண உயர்வு காரணமாக தொடர் விடுமுறை. உடனே அனைவருக்கும் பகிருங்கள்.',
      type: 'paste' as const,
    },
    {
      label: '✅ TNEA சேர்க்கை அதிகாரப்பூர்வ செய்தி',
      claim: 'தமிழ்நாடு உயர்கல்வித் துறை அறிவிப்பு: பொறியியல் கல்லூரி சேர்க்கைக்கான கலந்தாய்வு தேதிகள் அதிகாரப்பூர்வமாக tneaonline.org இணையதளத்தில் வெளியிடப்பட்டுள்ளன.',
      type: 'paste' as const,
    },
    {
      label: '⚠️ ரேஷன் அரிசி நிறுத்தம் வதந்தி',
      claim: 'அதிர்ச்சி தகவல்! தமிழக ரேஷன் கடைகளில் அடுத்த மாதம் முதல் இலவச அரிசி நிறுத்தம். மத்திய அரசு அதிரடி உத்தரவு!',
      type: 'paste' as const,
    },
  ];

  // Image Upload Handler
  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setSelectedImage(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  // Voice Microphone Handlers
  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      const chunks: Blob[] = [];

      recorder.ondataavailable = (e) => chunks.push(e.data);
      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: 'audio/mp3' });
        setAudioBlob(blob);
      };

      recorder.start();
      setMediaRecorder(recorder);
      setIsRecording(true);
    } catch (err) {
      alert('Microphone permission required to speak to Vision Thamizha.');
    }
  };

  const stopRecording = () => {
    if (mediaRecorder) {
      mediaRecorder.stop();
      setIsRecording(false);
    }
  };

  // Trigger Analysis Endpoint
  const handleAnalyze = async () => {
    setLoading(true);
    setErrorMessage(null);
    setAnalysisResult(null);

    try {
      let endpoint = '/api/analyze/text';
      let payload: any = {};

      if (activeInputType === 'voice') {
        if (!audioBlob) {
          throw new Error('Please record your voice claim first by clicking "Speak to Verify".');
        }
        setPipelineStep('Transcribing Spoken Tamil / Tanglish Speech...');
        endpoint = '/api/analyze/audio';

        const reader = new FileReader();
        const base64Promise = new Promise<string>((resolve) => {
          reader.onloadend = () => resolve(reader.result as string);
        });
        reader.readAsDataURL(audioBlob);
        const base64Data = await base64Promise;
        payload = { audioBase64: base64Data, mimeType: 'audio/mp3' };

      } else if (activeInputType === 'paste') {
        if (!textContent.trim()) {
          throw new Error('Please paste or type the Tamil message content to verify.');
        }
        setPipelineStep('Analyzing Tamil Claim & Linguistic Risk Patterns...');
        endpoint = '/api/analyze/text';
        payload = { text: textContent.trim() };

      } else if (activeInputType === 'image') {
        if (!imagePreview) {
          throw new Error('Please upload an image screenshot to verify.');
        }
        setPipelineStep('Reading Tamil Text from Image Screenshot...');
        endpoint = '/api/analyze/image';
        payload = { imageBase64: imagePreview, mimeType: selectedImage?.type || 'image/png' };

      } else if (activeInputType === 'url') {
        if (!urlContent.trim()) {
          throw new Error('Please enter a valid web article link.');
        }
        setPipelineStep('Fetching Web Article & Checking Domain Trust...');
        endpoint = '/api/analyze/url';
        payload = { url: urlContent.trim() };
      }

      setTimeout(() => setPipelineStep('Searching Grounded Web Evidence (TN Gov, PIB Tamil, YouTurn, Mainstream Media)...'), 900);
      setTimeout(() => setPipelineStep('Fusing Signals & Generating Bilingual Verdict...'), 1900);

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Verification request failed');
      }

      const data: AnalysisResult = await response.json();
      setAnalysisResult(data);
      if (onNewAnalysis) {
        onNewAnalysis(data);
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Verification engine experienced an error.');
    } finally {
      setLoading(false);
      setPipelineStep('');
    }
  };

  const handleClear = () => {
    setTextContent('');
    setUrlContent('');
    setSelectedImage(null);
    setImagePreview(null);
    setAudioBlob(null);
    setAnalysisResult(null);
    setErrorMessage(null);
  };

  return (
    <div className="space-y-8 max-w-4xl mx-auto px-4 py-8">
      
      {/* Consumer Hero Container */}
      <div className="text-center space-y-6">
        <div className="inline-flex items-center space-x-2 px-4 py-1.5 rounded-full bg-teal-500/10 text-teal-400 border border-teal-500/20 text-xs font-bold shadow-sm">
          <Sparkles className="w-4 h-4 text-teal-400 animate-pulse" />
          <span>TAMIL-FIRST AI MISINFORMATION VERIFICATION</span>
        </div>

        {/* Visual Proof / Logo Animation */}
        <div className="relative w-24 h-24 mx-auto mb-4">
          <div className="absolute inset-0 bg-teal-500/20 rounded-[2rem] blur-xl animate-pulse"></div>
          <div className="relative w-full h-full bg-gradient-to-tr from-slate-900 to-slate-800 border border-slate-700 rounded-[2rem] flex items-center justify-center overflow-hidden shadow-2xl">
            <ShieldCheck className="w-12 h-12 text-teal-400 z-10" />
            <div className="absolute inset-0 scan-line opacity-50 z-20 pointer-events-none"></div>
          </div>
        </div>

        <h1 className="text-3xl sm:text-5xl font-black text-slate-900 dark:text-white tracking-tight leading-tight">
          இந்த தகவல் உண்மையா?
        </h1>
        <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 max-w-xl mx-auto font-medium">
          உண்மை தெரிந்து பகிருங்கள் — Speak, paste, upload screenshot, or share link to instantly check claims against grounded evidence.
        </p>
      </div>

      {/* 4 Clean Interaction Cards Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <button
          onClick={() => setActiveInputType('voice')}
          className={`p-4 rounded-2xl border flex flex-col items-center justify-center space-y-2 transition-all cursor-pointer ${
            activeInputType === 'voice'
              ? 'bg-teal-600 text-white border-teal-500 shadow-lg shadow-teal-600/30 scale-[1.02] ring-2 ring-teal-500/50'
              : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-teal-500/50 hover:bg-teal-50/50 dark:hover:bg-teal-900/10'
          }`}
        >
          <div className={`p-2.5 rounded-xl ${activeInputType === 'voice' ? 'bg-white/20' : 'bg-teal-500/10 text-teal-500'}`}>
            <Mic className="w-6 h-6" />
          </div>
          <span className="font-bold text-xs sm:text-sm">🎤 Speak (பேச)</span>
        </button>

        <button
          onClick={() => setActiveInputType('paste')}
          className={`p-4 rounded-2xl border flex flex-col items-center justify-center space-y-2 transition-all cursor-pointer ${
            activeInputType === 'paste'
              ? 'bg-teal-600 text-white border-teal-500 shadow-lg shadow-teal-600/30 scale-[1.02] ring-2 ring-teal-500/50'
              : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-teal-500/50 hover:bg-emerald-50/50 dark:hover:bg-emerald-900/10'
          }`}
        >
          <div className={`p-2.5 rounded-xl ${activeInputType === 'paste' ? 'bg-white/20' : 'bg-emerald-500/10 text-emerald-500'}`}>
            <FileText className="w-6 h-6" />
          </div>
          <span className="font-bold text-xs sm:text-sm">📋 Paste (ஒட்ட)</span>
        </button>

        <button
          onClick={() => setActiveInputType('image')}
          className={`p-4 rounded-2xl border flex flex-col items-center justify-center space-y-2 transition-all cursor-pointer ${
            activeInputType === 'image'
              ? 'bg-teal-600 text-white border-teal-500 shadow-lg shadow-teal-600/30 scale-[1.02] ring-2 ring-teal-500/50'
              : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-teal-500/50 hover:bg-cyan-50/50 dark:hover:bg-cyan-900/10'
          }`}
        >
          <div className={`p-2.5 rounded-xl ${activeInputType === 'image' ? 'bg-white/20' : 'bg-cyan-500/10 text-cyan-500'}`}>
            <ImageIcon className="w-6 h-6" />
          </div>
          <span className="font-bold text-xs sm:text-sm">📷 Screenshot (படம்)</span>
        </button>

        <button
          onClick={() => setActiveInputType('url')}
          className={`p-4 rounded-2xl border flex flex-col items-center justify-center space-y-2 transition-all cursor-pointer ${
            activeInputType === 'url'
              ? 'bg-teal-600 text-white border-teal-500 shadow-lg shadow-teal-600/30 scale-[1.02] ring-2 ring-teal-500/50'
              : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-teal-500/50 hover:bg-purple-50/50 dark:hover:bg-purple-900/10'
          }`}
        >
          <div className={`p-2.5 rounded-xl ${activeInputType === 'url' ? 'bg-white/20' : 'bg-purple-500/10 text-purple-500'}`}>
            <LinkIcon className="w-6 h-6" />
          </div>
          <span className="font-bold text-xs sm:text-sm">🔗 Link (இணைப்பு)</span>
        </button>
      </div>

      {/* Primary Input Container */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl p-6 sm:p-8 space-y-6">
        
        {/* VOICE MODE */}
        {activeInputType === 'voice' && (
          <div className="text-center py-6 space-y-6">
            <div className="relative inline-block">
              {!isRecording ? (
                <button
                  onClick={startRecording}
                  className="w-24 h-24 rounded-full bg-gradient-to-tr from-teal-500 to-emerald-500 hover:scale-105 text-white flex flex-col items-center justify-center shadow-xl shadow-teal-500/30 transition-all cursor-pointer mx-auto"
                >
                  <Mic className="w-10 h-10" />
                  <span className="text-[10px] font-extrabold uppercase mt-1">TAP TO SPEAK</span>
                </button>
              ) : (
                <button
                  onClick={stopRecording}
                  className="w-24 h-24 rounded-full bg-rose-600 text-white flex flex-col items-center justify-center shadow-xl shadow-rose-600/40 animate-pulse transition-all cursor-pointer mx-auto"
                >
                  <Mic className="w-10 h-10" />
                  <span className="text-[10px] font-extrabold uppercase mt-1">STOP</span>
                </button>
              )}
            </div>

            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {isRecording ? 'Listening... Speak your Tamil / Tanglish claim naturally' : 'Speak to Vision Thamizha in Tamil or Tanglish'}
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                Automatic language detection — no manual language selection needed.
              </p>
            </div>

            {audioBlob && (
              <div className="inline-flex items-center space-x-2 px-4 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 text-emerald-700 dark:text-emerald-300 text-xs font-bold">
                <Volume2 className="w-4 h-4" />
                <span>Voice Audio recorded successfully. Click "Verify Claim" below.</span>
              </div>
            )}
          </div>
        )}

        {/* PASTE TEXT MODE */}
        {activeInputType === 'paste' && (
          <div className="space-y-2">
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
              Paste Tamil Message or Forward:
            </label>
            <textarea
              value={textContent}
              onChange={(e) => setTextContent(e.target.value)}
              placeholder="எ.கா: நாளை தமிழ்நாட்டில் அனைத்து பள்ளிகளுக்கும் விடுமுறை..."
              rows={5}
              className="w-full p-4 rounded-2xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:ring-2 focus:ring-teal-500 text-sm leading-relaxed"
            />
          </div>
        )}

        {/* SCREENSHOT MODE */}
        {activeInputType === 'image' && (
          <div className="space-y-4">
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
              Upload Screenshot of WhatsApp Forward or Social Post:
            </label>
            <div className="border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-2xl p-8 text-center hover:border-teal-500 transition-all bg-slate-50/50 dark:bg-slate-800/30 cursor-pointer relative">
              <input
                type="file"
                accept="image/*"
                onChange={handleImageChange}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              />
              <Upload className="w-10 h-10 mx-auto text-slate-400 mb-2" />
              <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
                Click or drop screenshot here
              </p>
              <p className="text-xs text-slate-500 mt-1">Vision reads Tamil & English text automatically from images.</p>
            </div>

            {imagePreview && (
              <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 flex items-center space-x-3">
                <img src={imagePreview} alt="Screenshot preview" className="w-14 h-14 object-cover rounded-lg border" />
                <span className="text-xs font-bold text-teal-600 dark:text-teal-400">
                  ✓ Image loaded and ready to read Tamil text.
                </span>
              </div>
            )}
          </div>
        )}

        {/* LINK MODE */}
        {activeInputType === 'url' && (
          <div className="space-y-2">
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
              Enter News Article or Social Media Link:
            </label>
            <input
              type="url"
              value={urlContent}
              onChange={(e) => setUrlContent(e.target.value)}
              placeholder="https://example.com/tamil-news-article"
              className="w-full p-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:ring-2 focus:ring-teal-500 text-sm"
            />
          </div>
        )}

        {/* Viral Tamil Claim Chips */}
        <div>
          <span className="text-xs font-bold text-slate-500 block mb-2">
            Try Sample Viral Tamil Claims (மாதிரி தகவல்கள்):
          </span>
          <div className="flex flex-wrap gap-2">
            {VIRAL_PRESETS.map((preset, idx) => (
              <button
                key={idx}
                onClick={() => {
                  setActiveInputType('paste');
                  setTextContent(preset.claim);
                }}
                className="text-xs px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 hover:bg-teal-50 dark:hover:bg-teal-950/40 hover:border-teal-500 text-slate-700 dark:text-slate-300 font-medium transition-all text-left"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        {/* Action Button */}
        <div className="pt-2 flex items-center space-x-3">
          <button
            onClick={handleAnalyze}
            disabled={loading}
            className={`flex-1 flex items-center justify-center space-x-2 px-8 py-4 rounded-2xl text-white font-extrabold text-base shadow-xl disabled:opacity-80 transition-all cursor-pointer relative overflow-hidden ${
              loading ? 'bg-slate-800 border border-teal-500/30 text-teal-400' : 'bg-teal-600 hover:bg-teal-700 shadow-teal-600/30'
            }`}
          >
            {loading && <div className="absolute inset-0 scan-line opacity-20"></div>}
            {loading ? (
              <>
                <RefreshCw className="w-5 h-5 animate-spin relative z-10" />
                <span className="relative z-10">{pipelineStep || 'Checking Vision Thamizha Evidence Engine...'}</span>
              </>
            ) : (
              <>
                <Search className="w-5 h-5" />
                <span>Verify Claim (சரிபார்க்க)</span>
              </>
            )}
          </button>

          <button
            onClick={handleClear}
            disabled={loading}
            className="px-5 py-4 rounded-2xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-sm transition-all"
          >
            Clear
          </button>
        </div>

        {/* Error Alert */}
        {errorMessage && (
          <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300 text-xs sm:text-sm flex items-start space-x-2">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
            <span>{errorMessage}</span>
          </div>
        )}

      </div>

      {/* Verification Result Output */}
      <AnimatePresence>
        {analysisResult && (
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ type: "spring", stiffness: 200, damping: 20 }}
            className="space-y-4 pt-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-black text-slate-900 dark:text-white flex items-center space-x-2">
                <CheckCircle2 className="w-6 h-6 text-teal-500" />
                <span>Vision Thamizha Verification Verdict</span>
              </h2>
            </div>

            <ResultCard result={analysisResult} />
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
};
