import React, { useState, useRef } from 'react';
import { Mic, Square, Play, RotateCcw, ArrowRight, Activity, Sparkles, CheckCircle2, AlertCircle } from 'lucide-react';

interface VoiceInputProps {
  onAnalyze: (data: any) => void;
}

export function VoiceInput({ onAnalyze }: VoiceInputProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [detectedLanguage, setDetectedLanguage] = useState<string | null>(null);
  const [languageProbability, setLanguageProbability] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const timerRef = useRef<number | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  const startRecording = async () => {
    setErrorMessage(null);
    setAudioBlob(null);
    setAudioUrl(null);
    setTranscript('');
    audioChunksRef.current = [];

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
          audioChunksRef.current.push(e.data);
        }
      };

      recorder.onstop = () => {
        const fullBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        setAudioBlob(fullBlob);
        setAudioUrl(URL.createObjectURL(fullBlob));
        stream.getTracks().forEach((t) => t.stop());
        transcribeAudio(fullBlob);
      };

      recorder.start();
      setIsRecording(true);
      setRecordingSeconds(0);

      timerRef.current = window.setInterval(() => {
        setRecordingSeconds((prev) => prev + 1);
      }, 1000);
    } catch (err: any) {
      console.error('Microphone error:', err);
      setErrorMessage('Microphone access was denied or is unavailable. Please check browser permissions.');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    }
  };

  const reset = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
    setRecordingSeconds(0);
    setAudioBlob(null);
    setAudioUrl(null);
    setTranscript('');
    setErrorMessage(null);
  };

  const transcribeAudio = async (blob: Blob) => {
    setIsTranscribing(true);
    setErrorMessage(null);

    try {
      const reader = new FileReader();
      const base64Promise = new Promise<string>((resolve) => {
        reader.onloadend = () => resolve(reader.result as string);
      });
      reader.readAsDataURL(blob);
      const base64Data = await base64Promise;

      const response = await fetch('/api/ml/asr', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ audioBase64: base64Data, mimeType: 'audio/webm' }),
      });

      if (!response.ok) {
        // Fallback to /api/analyze/audio
        const fbRes = await fetch('/api/analyze/audio', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ audioBase64: base64Data, mimeType: 'audio/webm' }),
        });
        if (!fbRes.ok) throw new Error('Speech recognition service could not process audio.');
        const fbData = await fbRes.json();
        setTranscript(fbData.transcript || fbData.extracted_claim || '');
        setDetectedLanguage(fbData.asr_language || 'ta');
        return;
      }

      const data = await response.json();
      setTranscript(data.transcript || '');
      setDetectedLanguage(data.language || 'ta');
      setLanguageProbability(data.language_probability || null);

      if (!data.transcript || data.transcript.trim() === '') {
        setErrorMessage('No legible speech detected in audio. Please try speaking again or type your claim.');
      }
    } catch (err: any) {
      console.error('ASR Error:', err);
      setErrorMessage(err.message || 'Speech recognition failed.');
    } finally {
      setIsTranscribing(false);
    }
  };

  const formatTime = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const remaining = secs % 60;
    return `${mins.toString().padStart(2, '0')}:${remaining.toString().padStart(2, '0')}`;
  };

  return (
    <div className="flex flex-col h-full bg-card rounded-xl p-6 justify-center">
      <div className="max-w-xl mx-auto w-full space-y-6 flex flex-col items-center">
        
        <div className="text-center space-y-1">
          <h3 className="text-xl font-bold">Bilingual Spoken Audio Verification</h3>
          <p className="text-foreground/60 text-sm">Speak or record a WhatsApp forward voice note in Tamil or English</p>
        </div>

        {/* Visualizer / Status */}
        <div className="h-16 w-full flex items-center justify-center">
          {isRecording ? (
            <div className="flex items-center space-x-1.5">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => (
                <div 
                  key={i} 
                  className="w-2 bg-danger rounded-full animate-pulse"
                  style={{ 
                    height: `${Math.max(16, (i % 3 + 1) * 18)}px`,
                    animationDelay: `${i * 0.08}s` 
                  }}
                />
              ))}
            </div>
          ) : audioBlob ? (
            <div className="flex items-center space-x-2 text-success-600 bg-success-500/10 px-4 py-2 rounded-full font-medium text-sm">
              <Activity className="w-4 h-4" />
              <span>Voice Note Recorded ({recordingSeconds}s)</span>
            </div>
          ) : (
            <div className="text-foreground/40 flex items-center space-x-2 text-sm font-medium">
              <span>Click microphone to record your voice note</span>
            </div>
          )}
        </div>

        {/* Controls */}
        <div className="flex items-center space-x-6">
          {audioBlob && !isRecording && (
            <button 
              onClick={reset} 
              className="p-3 rounded-full hover:bg-secondary text-foreground/50 hover:text-foreground transition-colors"
              title="Record again"
            >
              <RotateCcw className="w-5 h-5" />
            </button>
          )}
          
          <button
            onClick={isRecording ? stopRecording : startRecording}
            className={`w-20 h-20 rounded-full flex items-center justify-center transition-all shadow-lg ${
              isRecording 
                ? 'bg-danger/20 text-danger animate-pulse scale-110' 
                : audioBlob
                  ? 'bg-secondary text-foreground hover:bg-secondary/80'
                  : 'bg-primary text-primary-foreground hover:bg-primary-600 hover:scale-105'
            }`}
          >
            {isRecording ? (
              <Square className="w-8 h-8 fill-current" />
            ) : (
              <Mic className="w-8 h-8" />
            )}
          </button>
        </div>

        {isRecording && (
          <div className="text-danger font-mono font-bold text-sm tracking-widest">
            {formatTime(recordingSeconds)}
          </div>
        )}

        {/* Transcription Area */}
        {isTranscribing && (
          <div className="w-full bg-secondary/50 rounded-lg p-4 flex items-center justify-center space-x-3 text-sm text-foreground/70">
            <div className="w-5 h-5 border-2 border-primary/30 border-t-primary rounded-full animate-spin"></div>
            <span>Transcribing Tamil / English speech via Whisper...</span>
          </div>
        )}

        {errorMessage && (
          <div className="w-full bg-danger/10 text-danger text-xs font-semibold px-4 py-2.5 rounded-lg flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {transcript && !isTranscribing && (
          <div className="w-full space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2 text-xs font-bold text-success-600">
                <CheckCircle2 className="w-4 h-4" />
                <span>Transcript Ready</span>
              </div>
              {detectedLanguage && (
                <div className="flex items-center space-x-1 text-xs font-semibold text-primary px-2 py-0.5 rounded bg-primary/10">
                  <Sparkles className="w-3 h-3" />
                  <span>Language: {detectedLanguage.toUpperCase()}{languageProbability ? ` (${(languageProbability * 100).toFixed(0)}%)` : ''}</span>
                </div>
              )}
            </div>

            <textarea
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
              className="w-full bg-background border border-border rounded-lg p-3 text-sm font-tamil resize-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all shadow-sm min-h-[90px]"
              placeholder="Transcript will appear here. You can edit it before analyzing."
            />

            <button 
              onClick={() => onAnalyze({ text: transcript })}
              disabled={!transcript.trim()}
              className="w-full flex items-center justify-center space-x-2 px-6 py-3 rounded-lg text-sm font-bold bg-primary text-primary-foreground hover:bg-primary-600 disabled:opacity-50 transition-colors shadow-sm"
            >
              <span>Verify Spoken Claim</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}

      </div>
    </div>
  );
}
