import { describe, it, expect } from 'vitest';
import { lookupSourceByUrlOrText } from './sources';

describe('lookupSourceByUrlOrText', () => {
  it('should identify Tier 1 government sources', () => {
    const result = lookupSourceByUrlOrText('https://tn.gov.in/news');
    expect(result.tier).toBe('Tier 1');
    expect(result.name).toContain('Government of Tamil Nadu');
  });

  it('should identify Tier 2 certified fact checkers', () => {
    const result = lookupSourceByUrlOrText('https://youturn.in/factcheck/123');
    expect(result.tier).toBe('Tier 2');
    expect(result.category).toContain('Fact Checker');
  });

  it('should fallback to Tier 4 for unknown domains', () => {
    const result = lookupSourceByUrlOrText('https://some-random-blog.com/post');
    expect(result.tier).toBe('Tier 4');
    expect(result.domain).toBe('some-random-blog.com');
  });

  it('should fallback to Tier 5 for plain text with no urls', () => {
    const result = lookupSourceByUrlOrText('I heard this on whatsapp');
    expect(result.tier).toBe('Tier 5');
    expect(result.domain).toBe('social-media-forward');
  });
});
