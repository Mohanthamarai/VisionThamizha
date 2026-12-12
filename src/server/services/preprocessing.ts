/**
 * Preprocessing & Language Normalization for Tamil Text
 */

export interface PreprocessedText {
  cleanedText: string;
  language: 'ta' | 'ta-en' | 'en' | 'other';
  tokenCount: number;
  hasPunctuationAnomaly: boolean;
  punctuationDensity: number;
  hasCodeMixing: boolean;
  emojis: string[];
  urls: string[];
}

// Tamil Unicode Block range: U+0B80 to U+0BFF
const TAMIL_REGEX = /[\u0B80-\u0BFF]/g;
const ENGLISH_REGEX = /[a-zA-Z]/g;
const URL_REGEX = /(https?:\/\/[^\s]+)/g;
const EMOJI_REGEX = /[\u{1F300}-\u{1F9FF}]|[\u{2600}-\u{26FF}]/gu;

export function preprocessTamilText(text: string): PreprocessedText {
  if (!text) {
    return {
      cleanedText: '',
      language: 'other',
      tokenCount: 0,
      hasPunctuationAnomaly: false,
      punctuationDensity: 0,
      hasCodeMixing: false,
      emojis: [],
      urls: [],
    };
  }

  // Extract URLs
  const urls = text.match(URL_REGEX) || [];
  
  // Extract Emojis
  const emojis = text.match(EMOJI_REGEX) || [];

  // Punctuation analysis
  const exclamationCount = (text.match(/!/g) || []).length;
  const questionCount = (text.match(/\?/g) || []).length;
  const punctuationDensity = (exclamationCount + questionCount) / Math.max(text.length, 1);
  const hasPunctuationAnomaly = exclamationCount >= 3 || questionCount >= 3 || punctuationDensity > 0.05;

  // Language ratio detection
  const tamilCharCount = (text.match(TAMIL_REGEX) || []).length;
  const englishCharCount = (text.match(ENGLISH_REGEX) || []).length;
  const totalLetters = tamilCharCount + englishCharCount;

  let language: 'ta' | 'ta-en' | 'en' | 'other' = 'ta';
  if (totalLetters > 0) {
    const tamilRatio = tamilCharCount / totalLetters;
    const englishRatio = englishCharCount / totalLetters;

    if (tamilRatio > 0.7) {
      language = englishRatio > 0.15 ? 'ta-en' : 'ta';
    } else if (englishRatio > 0.7) {
      language = 'en';
    } else if (tamilCharCount > 0) {
      language = 'ta-en';
    } else {
      language = 'other';
    }
  }

  const hasCodeMixing = tamilCharCount > 0 && englishCharCount > 5;

  // Cleaned text (normalizing multiple spaces & repeated symbols)
  const cleanedText = text
    .replace(/\s+/g, ' ')
    .trim();

  const tokens = cleanedText.split(/\s+/).filter(Boolean);

  return {
    cleanedText,
    language,
    tokenCount: tokens.length,
    hasPunctuationAnomaly,
    punctuationDensity,
    hasCodeMixing,
    emojis,
    urls,
  };
}
