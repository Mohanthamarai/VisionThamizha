import { describe, it, expect } from 'vitest';
import { analyzeLinguisticSignals } from './linguistic';

describe('analyzeLinguisticSignals', () => {
  it('should correctly flag highly sensational text with forward requests', () => {
    const text = 'அதிர்ச்சி தகவல்! இதை உடனே அனைவருக்கும் பகிருங்கள்!';
    const result = analyzeLinguisticSignals(text);
    
    expect(result.sensationalism).toBeGreaterThan(0.2);
    expect(result.urgency).toBeGreaterThan(0.2);
    expect(result.forwarding_request).toBe(true);
    expect(result.clickbait).toBeGreaterThan(0.3);
    expect(result.detected_patterns).toContain('அதிர்ச்சி தகவல்');
  });

  it('should return zero or very low risk scores for neutral official news', () => {
    const text = 'தமிழக அரசு புதிய திட்டத்தை இன்று அறிவித்துள்ளது.';
    const result = analyzeLinguisticSignals(text);
    
    expect(result.sensationalism).toBeLessThan(0.1);
    expect(result.forwarding_request).toBe(false);
    expect(result.clickbait).toBeLessThan(0.1);
  });
  
  it('should detect excessive punctuation anomalies', () => {
    const text = 'என்ன நடக்கிறது இங்கே?! அதிர்ச்சி!!!';
    const result = analyzeLinguisticSignals(text);
    
    expect(result.punctuation_anomaly).toBeGreaterThan(0.3);
    expect(result.sensationalism).toBeGreaterThan(0.2);
  });
});
