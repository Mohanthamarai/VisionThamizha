import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { 
  isSafeUrl, 
  extractMetadataFromHtml, 
  verifyPassageInText, 
  assessCitationRelevanceAndTemporal,
  inspectAndVerifyCitation
} from './pageInspector';
import { EvidenceItem } from '../../types';

describe('Phase 1.2: Page Inspector, Destination Metadata & Temporal Verification', () => {

  describe('SSRF Protection (isSafeUrl)', () => {
    it('blocks localhost, loopback, and zero IPs', () => {
      expect(isSafeUrl('http://localhost:3000').safe).toBe(false);
      expect(isSafeUrl('http://127.0.0.1/admin').safe).toBe(false);
      expect(isSafeUrl('http://0.0.0.0:8080').safe).toBe(false);
      expect(isSafeUrl('http://[::1]/').safe).toBe(false);
    });

    it('blocks private IPv4 address blocks', () => {
      expect(isSafeUrl('http://10.0.1.5/internal').safe).toBe(false);
      expect(isSafeUrl('http://172.16.0.1/secret').safe).toBe(false);
      expect(isSafeUrl('http://192.168.1.1/router').safe).toBe(false);
      expect(isSafeUrl('http://169.254.169.254/latest/meta-data').safe).toBe(false); // Cloud metadata
    });

    it('blocks disallowed protocols and internal TLDs', () => {
      expect(isSafeUrl('ftp://example.com').safe).toBe(false);
      expect(isSafeUrl('file:///etc/passwd').safe).toBe(false);
      expect(isSafeUrl('http://internal.service.local').safe).toBe(false);
    });

    it('allows valid public HTTP and HTTPS URLs', () => {
      expect(isSafeUrl('https://www.thehindu.com/news').safe).toBe(true);
      expect(isSafeUrl('https://pib.gov.in/PressReleasePage.aspx').safe).toBe(true);
      expect(isSafeUrl('http://news.bbc.co.uk').safe).toBe(true);
    });
  });

  describe('Metadata Extraction (extractMetadataFromHtml)', () => {
    it('extracts OpenGraph and standard title, publisher, date, and clean text', () => {
      const sampleHtml = `
        <!DOCTYPE html>
        <html>
        <head>
          <title>Cabinet approves Semiconductor Fab in Dholera | Press Information Bureau</title>
          <meta property="og:title" content="Cabinet approves Semiconductor Fab in Dholera" />
          <meta property="og:site_name" content="Press Information Bureau" />
          <meta property="article:published_time" content="2026-06-09T14:30:00Z" />
        </head>
        <body>
          <header><nav>Navigation links</nav></header>
          <main>
            <h1>Cabinet approves Semiconductor Fab in Dholera</h1>
            <p>Tata Electronics will construct India's first commercial semiconductor fab in Dholera, Gujarat.</p>
          </main>
          <footer>Footer info</footer>
        </body>
        </html>
      `;

      const meta = extractMetadataFromHtml(sampleHtml, 'https://pib.gov.in/test');
      expect(meta.title).toBe('Cabinet approves Semiconductor Fab in Dholera');
      expect(meta.publisher).toBe('Press Information Bureau');
      expect(meta.published_date).toBe('2026-06-09');
      expect(meta.bodyText).toContain('Tata Electronics will construct');
      expect(meta.bodyText).not.toContain('Navigation links');
    });

    it('extracts Schema.org JSON-LD metadata when present', () => {
      const jsonLdHtml = `
        <html>
        <head>
          <script type="application/ld+json">
          {
            "@context": "https://schema.org",
            "@type": "NewsArticle",
            "headline": "Tamil Nadu Announces 3% DA Hike for Employees",
            "datePublished": "2025-11-13T10:00:00+05:30",
            "publisher": {
              "@type": "Organization",
              "name": "DT Next"
            }
          }
          </script>
        </head>
        <body><article><p>Chief Minister MK Stalin announces dearness allowance hike from 55% to 58%.</p></article></body>
        </html>
      `;

      const meta = extractMetadataFromHtml(jsonLdHtml, 'https://dtnext.in/article');
      expect(meta.title).toBe('Tamil Nadu Announces 3% DA Hike for Employees');
      expect(meta.publisher).toBe('DT Next');
      expect(meta.published_date).toBe('2025-11-13');
    });
  });

  describe('Passage Matching (verifyPassageInText)', () => {
    const pageText = 'Tata Electronics in partnership with PSMC Taiwan is constructing a 300mm wafer semiconductor fab at Dholera Gujarat with initial capacity of 50000 wafers.';

    it('matches exact passages with score 1.0', () => {
      const match = verifyPassageInText('semiconductor fab at Dholera Gujarat', pageText);
      expect(match.matched).toBe(true);
      expect(match.score).toBe(1.0);
    });

    it('matches passages with significant token overlap', () => {
      const match = verifyPassageInText('Tata Electronics and PSMC Taiwan constructing wafer fab at Dholera', pageText);
      expect(match.matched).toBe(true);
      expect(match.score).toBeGreaterThan(0.5);
    });

    it('rejects unrelated text', () => {
      const match = verifyPassageInText('Spacecraft launched to Mars orbit from Kennedy Space Center', pageText);
      expect(match.matched).toBe(false);
      expect(match.score).toBe(0);
    });
  });

  describe('Phase 1.2 Regressions (Tasks 1 to 7)', () => {

    // 1. Source title mismatches destination page
    it('1. Detects title mismatch and updates to actual destination page title', () => {
      const sampleHtml = `
        <html>
        <head><title>Press Release Page | Press Information Bureau</title></head>
        <body><p>Government has notified that an SEZ to be set up by Tata Semiconductor in Dholera, Gujarat.</p></body>
        </html>
      `;
      const inspected = extractMetadataFromHtml(sampleHtml, 'https://pib.gov.in/PressReleasePage.aspx?PRID=2252649');
      
      const citationTitle = 'Tata Semiconductor Dholera: Complete Timeline, Construction Progress, and Future Plans (2024–2028)'; // Mismatched title from LLM index pairing
      const normCitation = citationTitle.toLowerCase().replace(/[^a-z0-9]/g, '');
      const normInspected = (inspected.title || '').toLowerCase().replace(/[^a-z0-9]/g, '');
      const mismatch = !normInspected.includes(normCitation.slice(0, 15)) && !normCitation.includes(normInspected.slice(0, 15));
      
      expect(mismatch).toBe(true);
      expect(inspected.title).toBe('Press Release Page | Press Information Bureau');
    });

    // 2. Publication date mismatches destination metadata
    it('2. Detects publication date mismatch and updates to verified destination date', () => {
      const sampleHtml = `
        <html>
        <head>
          <meta name="publication_date" content="2026-04-16" />
        </head>
        <body><p>Notification issued on April 16, 2026 for Dholera SEZ.</p></body>
        </html>
      `;
      const inspected = extractMetadataFromHtml(sampleHtml, 'https://pib.gov.in/page');
      const citationDate = '2024-02-29'; // Mismatched date from earlier LLM guess

      expect(inspected.published_date).toBe('2026-04-16');
      expect(inspected.published_date).not.toBe(citationDate);
    });

    // 3. A contextual update is NOT counted as direct supporting evidence
    it('3. Classifies a later 2% DA hike as CONTEXTUAL_UPDATE, not direct evidence for the earlier 3% hike', () => {
      const claim = 'தமிழ்நாட்டில் அரசு ஊழியர்களுக்கான அகவிலைப்படி 3 சதவீதம் உயர்த்தப்பட்டுள்ளது.';
      const citation: Partial<EvidenceItem> = {
        snippet: 'Tamil Nadu government hiked DA by 2% from 58% to 60% with effect from 1 January 2026.',
        relationship: 'supports', // LLM might have thought keyword DA hike supported the claim
      };
      const inspected: any = {
        bodyText: 'Tamil Nadu hiked DA by 2%, effective from 1 January 2026, raising allocation to 60%. State will bear additional annual expenditure.',
        published_date: '2026-10-24',
      };

      const assessment = assessCitationRelevanceAndTemporal(claim, citation, inspected);
      expect(assessment.relevance).toBe('CONTEXTUAL_UPDATE');
      expect(assessment.temporalStatus).toBe('subsequent_update');
      expect(assessment.relationship).toBe('related'); // Downgraded from 'supports' to 'related'
    });

    // 4. Source supports historical claim while explaining later development
    it('4. Distinguishes historical support from subsequent updates when both are reported', () => {
      const claim = 'தமிழ்நாட்டில் அரசு ஊழியர்களுக்கான அகவிலைப்படி 3 சதவீதம் உயர்த்தப்பட்டுள்ளது.';
      const citation: Partial<EvidenceItem> = {
        snippet: 'The government earlier raised DA by 3 percentage points from 55% to 58%, and has now announced another 2% hike to 60%.',
        relationship: 'supports',
      };
      const inspected: any = {
        bodyText: 'The government earlier raised DA by 3 percentage points from 55% to 58%, and has now announced another 2% hike to 60%.',
        published_date: '2026-10-25',
      };

      const assessment = assessCitationRelevanceAndTemporal(claim, citation, inspected);
      expect(assessment.relevance).toBe('VERIFIED_RELEVANT');
      expect(assessment.relationship).toBe('supports');
      expect(assessment.notes).toContain('Confirms historical 3% DA hike');
    });

    // 5. Grounding redirect resolves, but article content cannot be verified
    it('5. Returns URL_RESOLVED_CONTENT_UNVERIFIED when page content cannot be retrieved reliably', async () => {
      // Create a mock citation pointing to an unroutable port or non-responsive endpoint
      const citation: EvidenceItem = {
        title: 'Paywalled Article',
        source: 'Paywall News',
        url: 'https://example.com/blocked-article',
        original_url: 'https://example.com/blocked-article',
        relevance_classification: 'VERIFIED_RELEVANT',
        relationship: 'supports',
        snippet: 'Some passage that cannot be inspected.',
        published_date: null,
      };

      // Mock fetch failure (e.g. HTTP 403 or network failure)
      const originalFetch = globalThis.fetch;
      globalThis.fetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 403,
        headers: new Headers(),
      } as any);

      try {
        const result = await inspectAndVerifyCitation(citation, 'Some claim', 1000);
        expect(result.relevance_classification).toBe('URL_RESOLVED_CONTENT_UNVERIFIED');
        expect(result.content_inspected).toBe(false);
        expect(result.inspection_notes).toContain('could not be inspected');
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    // 6. Unrelated citation attempts to produce a SUPPORTED verdict
    it('6. Does not allow unrelated sources or missing passage to be classified as VERIFIED_RELEVANT', () => {
      const claim = 'Tata Electronics is building a semiconductor plant in Dholera.';
      const citation: Partial<EvidenceItem> = {
        snippet: 'Local school students in Coimbatore celebrate science day.',
        relationship: 'supports', // Malformed model claim
      };
      const inspected: any = {
        bodyText: 'Local school students in Coimbatore celebrate science day with exciting projects.',
        published_date: '2026-10-20',
      };

      const assessment = assessCitationRelevanceAndTemporal(claim, citation, inspected);
      // Snippet doesn't match Tata semiconductor at all
      expect(assessment.relevance).not.toBe('VERIFIED_RELEVANT');
    });

    // 7. Page metadata and passage correctly match a genuinely relevant source
    it('7. Page metadata and passage correctly match a genuinely relevant source', () => {
      const claim = 'Tata Electronics is building a semiconductor plant in Dholera.';
      const citation: Partial<EvidenceItem> = {
        snippet: 'Tata Electronics in partnership with PSMC Taiwan is constructing a semiconductor fabrication plant in Dholera, Gujarat.',
        relationship: 'supports',
      };
      const inspected: any = {
        bodyText: 'Tata Electronics in partnership with PSMC Taiwan is constructing a semiconductor fabrication plant in Dholera, Gujarat with an 11 billion dollar investment.',
        published_date: '2026-09-17',
      };

      const assessment = assessCitationRelevanceAndTemporal(claim, citation, inspected);
      expect(assessment.relevance).toBe('VERIFIED_RELEVANT');
      expect(assessment.relationship).toBe('supports');
      expect(assessment.temporalStatus).toBe('historical_event');
    });

  });
});
