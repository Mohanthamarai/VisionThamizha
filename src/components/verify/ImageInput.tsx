import React, { useState, useRef } from 'react';
import { Upload, FileImage, ArrowRight, ScanText, CheckCircle2, AlertCircle, Sparkles } from 'lucide-react';

interface ImageInputProps {
  onAnalyze: (data: any) => void;
}

export function ImageInput({ onAnalyze }: ImageInputProps) {
  const [dragActive, setDragActive] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [isExtracting, setIsExtracting] = useState(false);
  const [extractedText, setExtractedText] = useState('');
  const [ocrConfidence, setOcrConfidence] = useState<number | null>(null);
  const [ocrLanguages, setOcrLanguages] = useState<string[]>([]);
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
    if (selectedFile.type.startsWith('image/')) {
      setFile(selectedFile);
      setErrorMessage(null);

      const reader = new FileReader();
      reader.onloadend = () => {
        const base64Data = reader.result as string;
        setImagePreview(base64Data);
        runRealOCR(base64Data, selectedFile.type);
      };
      reader.readAsDataURL(selectedFile);
    } else {
      setErrorMessage('Please select a valid image file (PNG, JPG, WEBP).');
    }
  };

  const runRealOCR = async (imageBase64: string, mimeType: string) => {
    setIsExtracting(true);
    setErrorMessage(null);
    try {
      // Call server endpoint
      const response = await fetch('/api/ml/ocr', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageBase64, mimeType }),
      });

      if (!response.ok) {
        // Fallback to /api/analyze/image if standalone OCR is starting up
        const fbRes = await fetch('/api/analyze/image', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ imageBase64, mimeType }),
        });
        if (!fbRes.ok) throw new Error('OCR service could not process image.');
        const fbData = await fbRes.json();
        setExtractedText(fbData.extractedText || fbData.extracted_claim || '');
        setOcrConfidence(fbData.ocr_confidence || null);
        setOcrLanguages(fbData.ocr_languages || ['ta', 'en']);
        return;
      }

      const data = await response.json();
      setExtractedText(data.extracted_text || '');
      setOcrConfidence(data.average_confidence || null);
      setOcrLanguages(data.languages_detected || []);
      
      if (!data.extracted_text || data.extracted_text.trim() === '') {
        setErrorMessage('No legible Tamil or English text was detected in this image. You can type the claim manually below.');
      }
    } catch (err: any) {
      console.error('OCR Error:', err);
      setErrorMessage(err.message || 'Failed to extract text from image.');
    } finally {
      setIsExtracting(false);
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
            accept="image/*"
            className="hidden"
            onChange={handleChange}
          />
          <div className="w-16 h-16 bg-background rounded-full shadow-sm flex items-center justify-center mb-4">
            <Upload className="w-8 h-8 text-foreground/50" />
          </div>
          <p className="text-lg font-bold text-foreground">Drop Image / Screenshot Here</p>
          <p className="text-sm text-foreground/50 mt-1">or click to browse your files</p>
          <div className="mt-6 flex gap-2 text-xs font-semibold text-foreground/40 uppercase tracking-wider">
            <span>PNG</span> • <span>JPG</span> • <span>WEBP</span>
          </div>
        </div>
      ) : (
        <div className="flex-1 flex flex-col md:flex-row gap-6">
          <div className="w-full md:w-1/3 flex flex-col">
            <div className="aspect-square bg-secondary rounded-lg overflow-hidden border border-border relative flex items-center justify-center">
              {imagePreview ? (
                <img src={imagePreview} alt="Uploaded claim" className="w-full h-full object-contain" />
              ) : (
                <FileImage className="w-12 h-12 text-foreground/20" />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent pointer-events-none"></div>
              <p className="absolute bottom-3 left-3 text-white text-xs font-medium truncate right-3">
                {file.name}
              </p>
            </div>
            <button 
              onClick={() => { setFile(null); setImagePreview(null); setExtractedText(''); setErrorMessage(null); }}
              className="mt-3 text-xs font-medium text-danger hover:underline text-center"
            >
              Remove image
            </button>
          </div>

          <div className="flex-1 flex flex-col">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center space-x-2">
                <ScanText className="w-5 h-5 text-primary" />
                <h3 className="font-bold">Bilingual OCR Extraction</h3>
              </div>
              {ocrLanguages.length > 0 && (
                <div className="flex items-center space-x-1.5 text-xs font-semibold px-2 py-0.5 rounded bg-primary/10 text-primary">
                  <Sparkles className="w-3 h-3" />
                  <span>Detected: {ocrLanguages.join(', ').toUpperCase()}</span>
                </div>
              )}
            </div>
            
            {isExtracting ? (
              <div className="flex-1 bg-secondary/50 rounded-lg border border-border p-4 flex flex-col items-center justify-center space-y-4">
                <div className="w-8 h-8 border-4 border-primary/30 border-t-primary rounded-full animate-spin"></div>
                <p className="text-sm font-medium text-foreground/70 animate-pulse">Running real bilingual OCR on image...</p>
              </div>
            ) : (
              <div className="flex-1 flex flex-col space-y-3">
                {errorMessage ? (
                  <div className="bg-danger/10 text-danger text-xs font-semibold px-3 py-2 rounded-lg flex items-center space-x-2">
                    <AlertCircle className="w-4 h-4 flex-shrink-0" />
                    <span>{errorMessage}</span>
                  </div>
                ) : extractedText ? (
                  <div className="bg-success-500/10 text-success-600 dark:text-success-500 text-xs font-bold px-3 py-2 rounded-lg flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Text successfully extracted</span>
                    </div>
                    {ocrConfidence !== null && (
                      <span className="opacity-80">Confidence: {(ocrConfidence * 100).toFixed(1)}%</span>
                    )}
                  </div>
                ) : null}

                <textarea
                  value={extractedText}
                  onChange={(e) => setExtractedText(e.target.value)}
                  className="flex-1 w-full bg-background border border-border rounded-lg p-3 text-sm font-tamil resize-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all shadow-sm min-h-[140px]"
                  placeholder="Extracted text will appear here. You can review and edit before verifying."
                />

                <button 
                  onClick={() => onAnalyze({ text: extractedText })}
                  disabled={!extractedText.trim()}
                  className="w-full flex items-center justify-center space-x-2 px-6 py-3 rounded-lg text-sm font-bold bg-primary text-primary-foreground hover:bg-primary-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-sm"
                >
                  <span>Verify Extracted Claim</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
