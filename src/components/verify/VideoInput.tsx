import React, { useState, useRef } from 'react';
import { Upload, Film, ArrowRight, Video as VideoIcon, AlertCircle, CheckCircle2, ShieldAlert, Sparkles } from 'lucide-react';

interface VideoInputProps {
  onAnalyze: (data: any) => void;
}

export function VideoInput({ onAnalyze }: VideoInputProps) {
  const [dragActive, setDragActive] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [videoResult, setVideoResult] = useState<any | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFile(e.dataTransfer.files[0]);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    e.preventDefault();
    if (e.target.files && e.target.files[0]) {
      handleFile(e.target.files[0]);
    }
  };

  const handleFile = (selectedFile: File) => {
    if (selectedFile.type.startsWith('video/')) {
      setFile(selectedFile);
      setVideoResult(null);
      setErrorMessage(null);
    } else {
      setErrorMessage('Please select a valid video file (MP4, MOV, WEBM).');
    }
  };

  const processVideo = async () => {
    if (!file) return;
    setIsProcessing(true);
    setErrorMessage(null);

    try {
      const buffer = await file.arrayBuffer();
      const response = await fetch('/api/ml/media/video', {
        method: 'POST',
        headers: { 'Content-Type': file.type || 'video/mp4' },
        body: buffer,
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Video processing failed: ${errorText}`);
      }

      const data = await response.json();
      setVideoResult(data);
    } catch (err: any) {
      console.error('Video processing error:', err);
      setErrorMessage(err.message || 'Failed to process video file.');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-card rounded-xl p-6">
      {!file ? (
        <div 
          className={`flex-1 flex flex-col items-center justify-center border-2 border-dashed rounded-xl transition-colors cursor-pointer ${
            dragActive ? 'border-primary bg-primary/5' : 'border-border hover:bg-secondary/50 hover:border-foreground/30'
          }`}
          onDragEnter={handleDrag}
          onDragLeave={handleDrag}
          onDragOver={handleDrag}
          onDrop={handleDrop}
          onClick={() => inputRef.current?.click()}
        >
          <input
            ref={inputRef}
            type="file"
            accept="video/*"
            className="hidden"
            onChange={handleChange}
          />
          <div className="w-16 h-16 bg-background rounded-full shadow-sm flex items-center justify-center mb-4">
            <VideoIcon className="w-8 h-8 text-foreground/50" />
          </div>
          <p className="text-lg font-bold text-foreground">Drop Video Here</p>
          <p className="text-sm text-foreground/50 mt-1">Extract audio transcript and inspect keyframes for facial deepfakes</p>
          <div className="mt-6 flex gap-2 text-xs font-semibold text-foreground/40 uppercase tracking-wider">
            <span>MP4</span> • <span>MOV</span> • <span>WEBM</span>
          </div>
        </div>
      ) : (
        <div className="flex-1 flex flex-col max-w-xl mx-auto w-full space-y-4">
          <div className="flex items-center justify-between bg-secondary/40 p-4 rounded-xl border border-border">
            <div className="flex items-center space-x-3">
              <div className="w-12 h-12 bg-primary/10 rounded-lg flex items-center justify-center flex-shrink-0">
                <Film className="w-6 h-6 text-primary" />
              </div>
              <div className="overflow-hidden">
                <h3 className="font-bold text-sm truncate">{file.name}</h3>
                <p className="text-xs text-foreground/50">{(file.size / (1024 * 1024)).toFixed(2)} MB</p>
              </div>
            </div>
            <button 
              onClick={() => { setFile(null); setVideoResult(null); setErrorMessage(null); }}
              className="text-xs font-medium text-danger hover:underline ml-2"
            >
              Remove
            </button>
          </div>

          {errorMessage && (
            <div className="bg-danger/10 text-danger text-xs font-semibold px-4 py-3 rounded-lg flex items-center space-x-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {!videoResult && !isProcessing && (
            <div className="bg-secondary/30 rounded-lg p-4 border border-border space-y-2">
              <h4 className="text-xs font-bold text-foreground/60 uppercase">Deep Learning Video Pipeline</h4>
              <p className="text-xs text-foreground/70">
                • Extracts keyframes at regular intervals using OpenCV<br/>
                • Inspects human facial regions for synthetic manipulation (Xception)<br/>
                • Extracts audio track and transcribes Tamil/English speech (Faster-Whisper)
              </p>
              <button 
                onClick={processVideo}
                className="w-full mt-3 flex items-center justify-center space-x-2 py-3 rounded-lg text-sm font-bold bg-primary text-primary-foreground hover:bg-primary-600 transition-colors shadow-sm"
              >
                <span>Run Video Analysis</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {isProcessing && (
            <div className="bg-secondary/40 rounded-xl p-8 border border-border flex flex-col items-center justify-center space-y-3">
              <div className="w-8 h-8 border-4 border-primary/30 border-t-primary rounded-full animate-spin"></div>
              <p className="text-sm font-semibold text-foreground/80">Analyzing keyframes and extracting audio...</p>
              <p className="text-xs text-foreground/50">Running OpenCV frame extraction and Whisper ASR</p>
            </div>
          )}

          {videoResult && (
            <div className="space-y-4">
              {/* Deepfake & Face status */}
              <div className="bg-secondary/40 rounded-lg p-4 border border-border space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <ShieldAlert className="w-4 h-4 text-warning" />
                    <span className="text-xs font-bold uppercase tracking-wider">Facial Manipulation (Xception)</span>
                  </div>
                  <span className={`text-xs font-bold px-2 py-0.5 rounded ${
                    videoResult.deepfake_status === 'MODEL_NOT_READY' 
                      ? 'bg-warning/10 text-warning' 
                      : 'bg-primary/10 text-primary'
                  }`}>
                    {videoResult.deepfake_status}
                  </span>
                </div>
                <p className="text-xs text-foreground/70 leading-relaxed">
                  {videoResult.explanation}
                </p>
                <div className="grid grid-cols-3 gap-2 pt-2 text-center text-xs">
                  <div className="bg-background/80 p-2 rounded border border-border/50">
                    <div className="text-foreground/50 text-[10px] uppercase font-bold">Duration</div>
                    <div className="font-bold text-sm">{videoResult.duration_seconds}s</div>
                  </div>
                  <div className="bg-background/80 p-2 rounded border border-border/50">
                    <div className="text-foreground/50 text-[10px] uppercase font-bold">Keyframes</div>
                    <div className="font-bold text-sm">{videoResult.frames_analyzed}</div>
                  </div>
                  <div className="bg-background/80 p-2 rounded border border-border/50">
                    <div className="text-foreground/50 text-[10px] uppercase font-bold">Faces Found</div>
                    <div className="font-bold text-sm">{videoResult.faces_detected_total}</div>
                  </div>
                </div>
              </div>

              {/* Speech transcript */}
              {videoResult.transcript ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-foreground/70">
                    <span>Extracted Video Speech Transcript:</span>
                    <span className="text-primary flex items-center space-x-1">
                      <Sparkles className="w-3 h-3" />
                      <span>Whisper ASR</span>
                    </span>
                  </div>
                  <div className="bg-background border border-border rounded-lg p-3 text-sm font-tamil">
                    {videoResult.transcript}
                  </div>
                  <button 
                    onClick={() => onAnalyze({ text: videoResult.transcript })}
                    className="w-full flex items-center justify-center space-x-2 py-2.5 rounded-lg text-sm font-bold bg-primary text-primary-foreground hover:bg-primary-600 transition-colors shadow-sm"
                  >
                    <span>Verify Spoken Claim from Video</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <div className="text-xs text-foreground/50 text-center py-2">
                  No legible speech track detected in this video file.
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
