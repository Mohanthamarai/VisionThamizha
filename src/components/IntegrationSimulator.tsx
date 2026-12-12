import React, { useState } from 'react';
import { Chrome, Send, ShieldCheck, Smartphone, CheckCircle2, AlertTriangle, XCircle, ArrowRight, Share2, MessageSquare, Instagram } from 'lucide-react';
import { AnalysisResult } from '../types';

export const IntegrationSimulator: React.FC = () => {
  const [activeWorkflow, setActiveWorkflow] = useState<'whatsapp' | 'instagram' | 'extension'>('whatsapp');

  // WhatsApp State
  const [waMessage, setWaMessage] = useState('🚨 அவசர செய்தி! நாளை தமிழ்நாட்டில் அனைத்து கல்லூரிகளுக்கும் மின்சார கட்டண உயர்வு காரணமாக தொடர் விடுமுறை. உடனே 10 பேருக்கு பகிருங்கள்.');
  const [waResult, setWaResult] = useState<AnalysisResult | null>(null);
  const [waLoading, setWaLoading] = useState(false);

  // Instagram State
  const [instaPost, setInstaPost] = useState('Breaking News: தமிழக அரசு நாளை முதல் பெண்களுக்கு ₹25,000 வழங்கும் புதிய திட்டம் தொடங்குகிறது!');
  const [instaResult, setInstaResult] = useState<AnalysisResult | null>(null);
  const [instaLoading, setInstaLoading] = useState(false);

  // Extension State
  const [extTitle, setExtTitle] = useState('நாளை தமிழ்நாட்டில் கல்லூரிகளுக்கு விடுமுறை அறிவிப்பு - வைரல் செய்தி உண்மை நிலவரம்');
  const [extResult, setExtResult] = useState<AnalysisResult | null>(null);
  const [extLoading, setExtLoading] = useState(false);

  // Handle WhatsApp Share Verification
  const handleVerifyWa = async () => {
    setWaLoading(true);
    try {
      const res = await fetch('/api/analyze/text', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: waMessage }),
      });
      if (res.ok) {
        const data = await res.json();
        setWaResult(data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setWaLoading(false);
    }
  };

  // Handle Instagram Verification
  const handleVerifyInsta = async () => {
    setInstaLoading(true);
    try {
      const res = await fetch('/api/analyze/text', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: instaPost }),
      });
      if (res.ok) {
        const data = await res.json();
        setInstaResult(data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setInstaLoading(false);
    }
  };

  // Handle Extension Verification
  const handleVerifyExt = async () => {
    setExtLoading(true);
    try {
      const res = await fetch('/api/analyze/text', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: extTitle }),
      });
      if (res.ok) {
        const data = await res.json();
        setExtResult(data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setExtLoading(false);
    }
  };

  return (
    <div className="space-y-8 max-w-5xl mx-auto px-4 py-8">
      
      {/* Header Banner */}
      <div className="bg-slate-950 text-white rounded-3xl p-6 sm:p-8 border border-slate-800 shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-teal-500/20 text-teal-300 text-xs font-bold mb-2">
            <Smartphone className="w-3.5 h-3.5" />
            <span>REAL-WORLD MOBILE & BROWSER WORKFLOWS</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-black tracking-tight">
            Vision Thamizha Everywhere Verification Layer
          </h2>
          <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-2xl font-medium">
            Vision Thamizha follows users wherever misinformation appears: WhatsApp, Telegram, Instagram, and Chrome.
          </p>
        </div>

        {/* Workflow Toggle Buttons */}
        <div className="flex bg-slate-900 p-1.5 rounded-2xl border border-slate-800 text-xs font-bold shrink-0">
          <button
            onClick={() => setActiveWorkflow('whatsapp')}
            className={`flex items-center space-x-1.5 px-3 py-2 rounded-xl transition-all cursor-pointer ${
              activeWorkflow === 'whatsapp' ? 'bg-emerald-600 text-white shadow-md' : 'text-slate-400 hover:text-white'
            }`}
          >
            <MessageSquare className="w-4 h-4" />
            <span>WhatsApp / Telegram</span>
          </button>

          <button
            onClick={() => setActiveWorkflow('instagram')}
            className={`flex items-center space-x-1.5 px-3 py-2 rounded-xl transition-all cursor-pointer ${
              activeWorkflow === 'instagram' ? 'bg-rose-600 text-white shadow-md' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Instagram className="w-4 h-4" />
            <span>Instagram Post</span>
          </button>

          <button
            onClick={() => setActiveWorkflow('extension')}
            className={`flex items-center space-x-1.5 px-3 py-2 rounded-xl transition-all cursor-pointer ${
              activeWorkflow === 'extension' ? 'bg-cyan-600 text-white shadow-md' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Chrome className="w-4 h-4" />
            <span>Browser Tab</span>
          </button>
        </div>
      </div>

      {/* WORKFLOW 1: WHATSAPP / TELEGRAM */}
      {activeWorkflow === 'whatsapp' && (
        <div className="max-w-md mx-auto bg-slate-950 border border-slate-800 rounded-3xl overflow-hidden shadow-2xl space-y-0">
          <div className="bg-emerald-800 text-white p-4 flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <MessageSquare className="w-5 h-5" />
              <span className="font-bold text-sm">WhatsApp Chat Forward</span>
            </div>
            <span className="text-[10px] bg-emerald-950 px-2 py-0.5 rounded font-mono">Mobile Share</span>
          </div>

          <div className="p-6 bg-slate-900 space-y-4">
            <div className="p-4 rounded-2xl bg-emerald-950/60 border border-emerald-800 text-emerald-100 text-xs sm:text-sm leading-relaxed">
              <span className="text-[10px] uppercase font-bold text-emerald-400 block mb-1">
                Forwarded Many Times 🚨
              </span>
              <p>"{waMessage}"</p>
            </div>

            <button
              onClick={handleVerifyWa}
              disabled={waLoading}
              className="w-full py-3.5 bg-teal-600 hover:bg-teal-500 text-white font-extrabold text-xs sm:text-sm rounded-2xl shadow-lg transition-all cursor-pointer flex items-center justify-center space-x-2"
            >
              <Share2 className="w-4 h-4" />
              <span>{waLoading ? 'Verifying Forward with Vision Thamizha...' : 'Share to Vision Thamizha → Verify'}</span>
            </button>

            {waResult && (
              <div className="p-4 rounded-2xl bg-slate-800 border border-slate-700 text-xs space-y-2 text-white animate-fade-in">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-amber-400">{waResult.classification}</span>
                  <span className="font-mono text-slate-400">{waResult.confidence}% Confidence</span>
                </div>
                <p className="text-slate-300 italic">"{waResult.explanation_ta[0]}"</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* WORKFLOW 2: INSTAGRAM */}
      {activeWorkflow === 'instagram' && (
        <div className="max-w-md mx-auto bg-slate-950 border border-slate-800 rounded-3xl overflow-hidden shadow-2xl space-y-0">
          <div className="bg-gradient-to-r from-purple-600 to-rose-600 text-white p-4 flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Instagram className="w-5 h-5" />
              <span className="font-bold text-sm">Instagram Mobile Workflow</span>
            </div>
            <span className="text-[10px] bg-black/40 px-2 py-0.5 rounded font-mono">Mobile Share</span>
          </div>

          <div className="p-6 bg-slate-900 space-y-4">
            <div className="p-4 rounded-2xl bg-purple-950/60 border border-purple-800 text-purple-100 text-xs sm:text-sm leading-relaxed">
              <span className="text-[10px] uppercase font-bold text-purple-300 block mb-1">
                Viral Instagram Post Caption
              </span>
              <p>"{instaPost}"</p>
            </div>

            <button
              onClick={handleVerifyInsta}
              disabled={instaLoading}
              className="w-full py-3.5 bg-rose-600 hover:bg-rose-500 text-white font-extrabold text-xs sm:text-sm rounded-2xl shadow-lg transition-all cursor-pointer flex items-center justify-center space-x-2"
            >
              <Share2 className="w-4 h-4" />
              <span>{instaLoading ? 'Verifying Post...' : 'Share Post → Verify with Vision Thamizha'}</span>
            </button>

            {instaResult && (
              <div className="p-4 rounded-2xl bg-slate-800 border border-slate-700 text-xs space-y-2 text-white animate-fade-in">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-amber-400">{instaResult.classification}</span>
                  <span className="font-mono text-slate-400">{instaResult.confidence}% Confidence</span>
                </div>
                <p className="text-slate-300 italic">"{instaResult.explanation_ta[0]}"</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* WORKFLOW 3: BROWSER EXTENSION */}
      {activeWorkflow === 'extension' && (
        <div className="bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden shadow-2xl p-6 space-y-6">
          <div className="bg-slate-950 p-3 rounded-xl border border-slate-800 flex items-center space-x-2 text-xs font-mono text-slate-300">
            <Chrome className="w-4 h-4 text-cyan-400" />
            <span className="truncate flex-1">https://news.example.com/tamil-college-leave-news</span>
            <span className="bg-teal-500/20 text-teal-300 text-[10px] px-2 py-0.5 rounded font-bold">Extension Active</span>
          </div>

          <div className="p-6 rounded-2xl bg-slate-950 border border-slate-800 space-y-4">
            <h3 className="text-lg font-bold text-white leading-snug">{extTitle}</h3>
            <p className="text-xs text-slate-400">
              Active web browser tab content ready for 1-click verification.
            </p>

            <button
              onClick={handleVerifyExt}
              disabled={extLoading}
              className="py-3 px-6 bg-cyan-600 hover:bg-cyan-500 text-white font-extrabold text-xs sm:text-sm rounded-xl shadow-lg transition-all cursor-pointer"
            >
              {extLoading ? 'Verifying Active Tab...' : 'Verify Page with Vision Thamizha Extension'}
            </button>

            {extResult && (
              <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 text-xs space-y-2 text-white">
                <span className="font-bold text-amber-400">{extResult.classification} ({extResult.confidence}% Confidence)</span>
                <p className="text-slate-300 italic">"{extResult.explanation_ta[0]}"</p>
              </div>
            )}
          </div>
        </div>
      )}

    </div>
  );
};
