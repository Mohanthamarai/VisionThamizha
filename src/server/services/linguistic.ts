import { LinguisticSignals } from '../../types';

// Configurable Tamil pattern dictionary for misinformation indicators
const SENSATIONAL_TERMS_TA = [
  'அதிர்ச்சி', 'அதிர்ச்சி தகவல்', 'பரபரப்பு', 'அவசரம்', 'அவசர செய்தி', 
  'உடனே', 'மறைக்கப்படும்', 'மறைக்கிறார்கள்', 'ரகசியம்', 'உண்மை வெளிவந்தது',
  'ஆதாரங்களுடன்', 'உடனே பகிரவும்', 'அனைவருக்கும் பகிருங்கள்', 'பகிருங்கள்',
  'எச்சரிக்கை', 'ஆபத்து', 'உயிருக்கு ஆபத்து', 'இப்போதே பாருங்கள்', 'கண்டிப்பாக'
];

const CLICKBAIT_PATTERNS_TA = [
  'உடனே பாருங்கள்', 'அனைவருக்கும் பகிருங்கள்', 'இந்த செய்தியை மறைக்கிறார்கள்',
  '99% பேருக்கு தெரியாது', 'இதை பார்த்தால் அதிர்ச்சி அடைவீர்கள்',
  'யாருக்கும் தெரியாத உண்மை', 'அரசு மறைக்கும் ரகசியம்', 'உடனே வாட்ஸ்அப்பில் பகிருங்கள்',
  'பகிராமல் போகாதீர்கள்', 'கண்டிப்பாக பகிரவும்', 'கீழே கிளிக் செய்யுங்கள்'
];

const FORWARD_REQUESTS_TA = [
  'பகிருங்கள்', 'பகிரவும்', 'வாட்ஸ்அப் குழுக்களில்', 'அனைவருக்கும் பகிரவும்',
  'உடனே பகிருங்கள்', '10 பேருக்கு அனுப்புங்கள்', 'ஷேர் செய்யுங்கள்', 'forward'
];

const URGENCY_TERMS_TA = [
  'இன்றே', 'நாளை முதல்', 'உடனே', 'அவசரம்', 'இப்போதே', 'கடைசி வாய்ப்பு',
  'இன்று இரவு', 'இன்றோடு முடிவடைகிறது', 'உடனடி அறிவிப்பு'
];

export function analyzeLinguisticSignals(text: string): LinguisticSignals {
  if (!text) {
    return {
      sensationalism: 0,
      emotional_language: 0,
      urgency: 0,
      clickbait: 0,
      forwarding_request: false,
      punctuation_anomaly: 0,
      tamil_code_mixing: false,
      detected_patterns: [],
    };
  }

  const lowerText = text.toLowerCase();
  const detected_patterns: string[] = [];

  // Check Sensational Terms
  let sensationalHits = 0;
  for (const term of SENSATIONAL_TERMS_TA) {
    if (text.includes(term) || lowerText.includes(term)) {
      sensationalHits++;
      if (!detected_patterns.includes(term)) {
        detected_patterns.push(term);
      }
    }
  }

  // Check Clickbait Patterns
  let clickbaitHits = 0;
  for (const term of CLICKBAIT_PATTERNS_TA) {
    if (text.includes(term) || lowerText.includes(term)) {
      clickbaitHits++;
      if (!detected_patterns.includes(term)) {
        detected_patterns.push(term);
      }
    }
  }

  // Check Forwarding Requests
  let isForwardRequest = false;
  for (const term of FORWARD_REQUESTS_TA) {
    if (text.includes(term) || lowerText.includes(term)) {
      isForwardRequest = true;
      if (!detected_patterns.includes(`பகிர்வு வேண்டுகோள் (${term})`)) {
        detected_patterns.push(`பகிர்வு வேண்டுகோள் (${term})`);
      }
      break;
    }
  }

  // Check Urgency
  let urgencyHits = 0;
  for (const term of URGENCY_TERMS_TA) {
    if (text.includes(term) || lowerText.includes(term)) {
      urgencyHits++;
      if (!detected_patterns.includes(term)) {
        detected_patterns.push(term);
      }
    }
  }

  // Punctuation Anomaly
  const exclamations = (text.match(/!/g) || []).length;
  const questions = (text.match(/\?/g) || []).length;
  const punctScore = Math.min(1, (exclamations * 0.2) + (questions * 0.15));

  // Compute normalized scores
  const sensationalism = Math.min(1, Math.max(0, (sensationalHits * 0.25) + (punctScore * 0.3)));
  const emotional_language = Math.min(1, Math.max(0, (sensationalHits * 0.2) + (urgencyHits * 0.2) + (exclamations > 1 ? 0.3 : 0)));
  const urgency = Math.min(1, Math.max(0, (urgencyHits * 0.35) + (isForwardRequest ? 0.3 : 0)));
  const clickbait = Math.min(1, Math.max(0, (clickbaitHits * 0.4) + (isForwardRequest ? 0.3 : 0) + (sensationalHits * 0.15)));

  return {
    sensationalism: Number(sensationalism.toFixed(2)),
    emotional_language: Number(emotional_language.toFixed(2)),
    urgency: Number(urgency.toFixed(2)),
    clickbait: Number(clickbait.toFixed(2)),
    forwarding_request: isForwardRequest,
    punctuation_anomaly: Number(punctScore.toFixed(2)),
    tamil_code_mixing: /[a-zA-Z]/.test(text) && /[\u0B80-\u0BFF]/.test(text),
    detected_patterns,
  };
}
