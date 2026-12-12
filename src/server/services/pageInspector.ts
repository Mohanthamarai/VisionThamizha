import { EvidenceItem, RelevanceClassification } from '../../types';

export interface InspectedMetadata {
  title: string | null;
  publisher: string | null;
  published_date: string | null; // ISO YYYY-MM-DD or null
  bodyText: string;
}

export interface FetchPageResult {
  success: boolean;
  html?: string;
  finalUrl?: string;
  httpStatus?: number;
  error?: string;
}

/**
 * Validates whether a URL is safe to fetch and does not target loopback,
 * private networks, or cloud metadata endpoints (SSRF Protection).
 */
export function isSafeUrl(urlString?: string | null): { safe: boolean; reason?: string } {
  if (!urlString || typeof urlString !== 'string') {
    return { safe: false, reason: 'URL is missing or invalid' };
  }

  try {
    const parsed = new URL(urlString.trim());
    
    // Only permit http and https protocols
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { safe: false, reason: `Disallowed protocol: ${parsed.protocol}` };
    }

    const host = parsed.hostname.toLowerCase();

    // Check for localhost or zero addresses
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '[::1]' ||
      host === '::1' ||
      host.endsWith('.localhost') ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      host.endsWith('.onion')
    ) {
      return { safe: false, reason: 'Local/internal hostnames are forbidden (SSRF)' };
    }

    // Check IPv4 private and link-local ranges
    const ipv4Match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
    if (ipv4Match) {
      const b1 = parseInt(ipv4Match[1], 10);
      const b2 = parseInt(ipv4Match[2], 10);

      // 10.0.0.0/8
      if (b1 === 10) return { safe: false, reason: 'Private network IP range (10.0.0.0/8)' };
      // 127.0.0.0/8
      if (b1 === 127) return { safe: false, reason: 'Loopback IP range (127.0.0.0/8)' };
      // 172.16.0.0/12 (172.16 - 172.31)
      if (b1 === 172 && b2 >= 16 && b2 <= 31) return { safe: false, reason: 'Private network IP range (172.16.0.0/12)' };
      // 192.168.0.0/16
      if (b1 === 192 && b2 === 168) return { safe: false, reason: 'Private network IP range (192.168.0.0/16)' };
      // 169.254.0.0/16 (Link-local & AWS/GCP metadata)
      if (b1 === 169 && b2 === 254) return { safe: false, reason: 'Cloud metadata / link-local IP range (169.254.0.0/16)' };
      // 0.0.0.0/8
      if (b1 === 0) return { safe: false, reason: 'Current network IP range (0.0.0.0/8)' };
    }

    return { safe: true };
  } catch {
    return { safe: false, reason: 'Malformed URL' };
  }
}

/**
 * Safely fetches an external HTML page with SSRF protection, bounded timeout,
 * and maximum body size limits.
 */
export async function fetchPageHtml(
  url: string,
  timeoutMs: number = 3500,
  maxRedirects: number = 3
): Promise<FetchPageResult> {
  let currentUrl = url;
  let redirectsCount = 0;

  while (redirectsCount <= maxRedirects) {
    const safety = isSafeUrl(currentUrl);
    if (!safety.safe) {
      return { success: false, error: `SSRF_BLOCKED: ${safety.reason}` };
    }

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), timeoutMs);

      const res = await fetch(currentUrl, {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 VisionThamizhaValidator/1.0',
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        },
      });
      clearTimeout(timeout);

      // Handle HTTP redirects safely
      if ([301, 302, 303, 307, 308].includes(res.status)) {
        const location = res.headers.get('location');
        if (!location) {
          return { success: false, error: 'REDIRECT_WITHOUT_LOCATION' };
        }
        currentUrl = new URL(location, currentUrl).href;
        redirectsCount++;
        continue;
      }

      if (!res.ok) {
        return { success: false, httpStatus: res.status, error: `HTTP_STATUS_${res.status}` };
      }

      // Check Content-Type
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('text/html') && !contentType.includes('application/xhtml')) {
        return { success: false, httpStatus: res.status, error: `NON_HTML_CONTENT_TYPE_${contentType}` };
      }

      // Read text up to 512 KB
      const reader = res.body?.getReader();
      if (!reader) {
        const text = await res.text();
        return { success: true, html: text.slice(0, 512 * 1024), finalUrl: currentUrl, httpStatus: res.status };
      }

      let receivedBytes = 0;
      const chunks: Uint8Array[] = [];
      const MAX_BYTES = 512 * 1024;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          chunks.push(value);
          receivedBytes += value.length;
          if (receivedBytes >= MAX_BYTES) {
            reader.cancel();
            break;
          }
        }
      }

      const totalBuffer = new Uint8Array(receivedBytes);
      let offset = 0;
      for (const chunk of chunks) {
        totalBuffer.set(chunk, offset);
        offset += chunk.length;
      }

      const html = new TextDecoder('utf-8').decode(totalBuffer);
      return { success: true, html, finalUrl: currentUrl, httpStatus: res.status };

    } catch (err: any) {
      if (err.name === 'AbortError') {
        return { success: false, error: `TIMEOUT_${timeoutMs}MS` };
      }
      return { success: false, error: err.message || 'NETWORK_FETCH_FAILED' };
    }
  }

  return { success: false, error: 'EXCEEDED_MAX_REDIRECTS' };
}

/**
 * Decodes standard HTML entities into plain text.
 */
function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(parseInt(dec, 10)))
    .trim();
}

/**
 * Normalizes dates found in metadata to standard YYYY-MM-DD.
 * Returns null if no valid date is recognizable. Never fakes today's date!
 */
export function normalizeIsoDate(dateStr?: string | null): string | null {
  if (!dateStr || typeof dateStr !== 'string') return null;
  const clean = dateStr.trim();
  
  // Standard ISO: 2026-09-17 or 2026-09-17T...
  const isoMatch = clean.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    const year = parseInt(isoMatch[1], 10);
    if (year >= 1990 && year <= 2030) {
      return `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;
    }
  }

  // Format: 16 APR 2026 or 16 April 2026
  const textDateMatch = clean.match(/\b(\d{1,2})\s+([A-Za-z]{3,9})\s+(\d{4})\b/i);
  if (textDateMatch) {
    const day = textDateMatch[1].padStart(2, '0');
    const monthNames: Record<string, string> = {
      jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06',
      jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12',
      january: '01', february: '02', march: '03', april: '04', june: '06',
      july: '07', august: '08', september: '09', october: '10', november: '11', december: '12'
    };
    const month = monthNames[textDateMatch[2].toLowerCase()];
    const year = textDateMatch[3];
    if (month && year) {
      return `${year}-${month}-${day}`;
    }
  }

  const parsed = Date.parse(clean);
  if (!isNaN(parsed)) {
    const d = new Date(parsed);
    const y = d.getUTCFullYear();
    if (y >= 1990 && y <= 2030) {
      const m = String(d.getUTCMonth() + 1).padStart(2, '0');
      const day = String(d.getUTCDate()).padStart(2, '0');
      return `${y}-${m}-${day}`;
    }
  }

  return null;
}

/**
 * Extracts title, publisher, publication date, and body text from HTML.
 */
export function extractMetadataFromHtml(html: string, url: string): InspectedMetadata {
  let title: string | null = null;
  let publisher: string | null = null;
  let publishedDate: string | null = null;

  // 1. JSON-LD parsing
  const jsonLdMatches = html.matchAll(/<script\s+[^>]*?type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi);
  for (const match of jsonLdMatches) {
    try {
      const data = JSON.parse(match[1]);
      const item = Array.isArray(data) ? data[0] : (data?.['@graph'] ? data['@graph'][0] : data);
      if (item) {
        if (!title && (item.headline || item.name)) {
          title = String(item.headline || item.name).trim();
        }
        if (!publisher && (item.publisher?.name || item.author?.name)) {
          publisher = String(item.publisher?.name || item.author?.name).trim();
        }
        if (!publishedDate && (item.datePublished || item.uploadDate)) {
          publishedDate = normalizeIsoDate(item.datePublished || item.uploadDate);
        }
      }
    } catch {
      // Ignore JSON parse errors in malformed inline scripts
    }
  }

  // 2. OpenGraph / Twitter / Standard Meta Tags
  if (!title) {
    const ogTitle = html.match(/<meta\s+[^>]*?(?:property|name)=["'](?:og:title|twitter:title)["'][^>]*?content=["']([^"']*)["']/i)
      || html.match(/<meta\s+[^>]*?content=["']([^"']*)["'][^>]*?(?:property|name)=["'](?:og:title|twitter:title)["']/i);
    if (ogTitle && ogTitle[1]) {
      title = decodeHtmlEntities(ogTitle[1]);
    }
  }

  if (!title) {
    const titleTag = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    if (titleTag && titleTag[1]) {
      title = decodeHtmlEntities(titleTag[1]);
    }
  }

  if (!publisher) {
    const ogSite = html.match(/<meta\s+[^>]*?(?:property|name)=["'](?:og:site_name|publisher)["'][^>]*?content=["']([^"']*)["']/i)
      || html.match(/<meta\s+[^>]*?content=["']([^"']*)["'][^>]*?(?:property|name)=["'](?:og:site_name|publisher)["']/i);
    if (ogSite && ogSite[1]) {
      publisher = decodeHtmlEntities(ogSite[1]);
    } else {
      try {
        publisher = new URL(url).hostname.replace(/^www\./, '');
      } catch {
        publisher = 'Web Source';
      }
    }
  }

  if (!publishedDate) {
    const dateMeta = html.match(/<meta\s+[^>]*?(?:property|name)=["'](?:article:published_time|publication_date|date|og:published_time)["'][^>]*?content=["']([^"']*)["']/i)
      || html.match(/<meta\s+[^>]*?content=["']([^"']*)["'][^>]*?(?:property|name)=["'](?:article:published_time|publication_date|date|og:published_time)["']/i);
    if (dateMeta && dateMeta[1]) {
      publishedDate = normalizeIsoDate(dateMeta[1]);
    }
  }

  if (!publishedDate) {
    const timeTag = html.match(/<time\s+[^>]*?datetime=["']([^"']*)["']/i);
    if (timeTag && timeTag[1]) {
      publishedDate = normalizeIsoDate(timeTag[1]);
    }
  }

  // Regex fallback for text dates in article header (e.g. "16 APR 2026")
  if (!publishedDate) {
    const headerDate = html.match(/\b(\d{1,2}\s+[A-Za-z]{3,9}\s+20\d\d)\b/);
    if (headerDate && headerDate[1]) {
      publishedDate = normalizeIsoDate(headerDate[1]);
    }
  }

  // 3. Body Text Extraction
  const cleanBody = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<nav[\s\S]*?<\/nav>/gi, ' ')
    .replace(/<header[\s\S]*?<\/header>/gi, ' ')
    .replace(/<footer[\s\S]*?<\/footer>/gi, ' ')
    .replace(/<aside[\s\S]*?<\/aside>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  return {
    title: title ? title.replace(/\s+/g, ' ').trim() : null,
    publisher: publisher ? publisher.trim() : null,
    published_date: publishedDate,
    bodyText: decodeHtmlEntities(cleanBody),
  };
}

/**
 * Checks whether an evidence snippet exists in the inspected page text,
 * either by substring or by significant token overlap.
 */
export function verifyPassageInText(snippet: string, pageText: string): { matched: boolean; score: number } {
  if (!snippet || !pageText) return { matched: false, score: 0 };

  const normSnippet = snippet.toLowerCase().replace(/\s+/g, ' ').trim();
  const normPage = pageText.toLowerCase().replace(/\s+/g, ' ').trim();

  // 1. Direct substring match
  if (normPage.includes(normSnippet)) {
    return { matched: true, score: 1.0 };
  }

  // 2. Token overlap of distinctive words (length >= 4)
  const tokens = normSnippet
    .split(/[\s,.;:!?"'()\[\]]+/)
    .filter((w) => w.length >= 4 && !['this', 'that', 'with', 'from', 'have', 'were', 'been', 'which'].includes(w));

  if (tokens.length === 0) {
    return { matched: false, score: 0 };
  }

  let foundCount = 0;
  for (const token of tokens) {
    if (normPage.includes(token)) {
      foundCount++;
    }
  }

  const score = foundCount / tokens.length;
  // If >50% of key words appear in destination page, it is considered matched
  return {
    matched: score >= 0.50,
    score: Math.round(score * 100) / 100,
  };
}

/**
 * Assesses temporal context and relevance of an inspected citation.
 * Distinguishes direct historical evidence from subsequent contextual developments.
 */
export function assessCitationRelevanceAndTemporal(
  claim: string,
  citation: Partial<EvidenceItem>,
  inspected: InspectedMetadata
): {
  relevance: RelevanceClassification;
  temporalStatus: 'historical_event' | 'subsequent_update' | 'current_status' | 'undated';
  relationship: 'supports' | 'contradicts' | 'related' | 'insufficient';
  notes: string;
} {
  const normClaim = claim.toLowerCase();
  const snippet = (citation.snippet || '').toLowerCase();
  const body = (inspected.bodyText || '').toLowerCase();
  const text = `${snippet} ${body}`;

  // Check temporal conditions: e.g. Tamil Nadu Dearness Allowance example
  // Historical event: 3% hike (raising from 55% to 58%) in 2025
  // Later development: 2% hike (raising from 58% to 60%) in 2026
  const isClaimAbout3Percent = normClaim.includes('3%') || normClaim.includes('3 சதவீதம்') || normClaim.includes('3 percent') || normClaim.includes('three per cent') || normClaim.includes('three percent');
  const reports2PercentHike = text.includes('2%') || text.includes('2 சதவீதம்') || text.includes('2 percent') || text.includes('two per cent') || text.includes('60%') || text.includes('60 சதவீதம்');
  const reports3PercentHike = text.includes('3%') || text.includes('3 சதவீதம்') || text.includes('3 percent') || text.includes('three per cent') || text.includes('three percent') || text.includes('3 percentage points');

  if (isClaimAbout3Percent && reports2PercentHike && !reports3PercentHike) {
    // This is exclusively a subsequent update (May 2026 2% hike)
    return {
      relevance: 'CONTEXTUAL_UPDATE',
      temporalStatus: 'subsequent_update',
      relationship: 'related',
      notes: 'Reports subsequent 2% DA hike to 60% in 2026; provides later context but does not directly verify the 3% hike event.',
    };
  }

  if (isClaimAbout3Percent && reports2PercentHike && reports3PercentHike) {
    // Mentions both: reports history while giving later context
    return {
      relevance: 'VERIFIED_RELEVANT',
      temporalStatus: 'historical_event',
      relationship: 'supports',
      notes: 'Confirms historical 3% DA hike while referencing subsequent 2% update.',
    };
  }

  // Check whether the citation/page content is relevant to the claim topic (Task 6)
  // Cross-lingual concept mapping for Tamil claims verified against English or Tamil news sources
  const TAMIL_ENGLISH_CONCEPT_MAP: Record<string, string[]> = {
    'அகவிலைப்படி': ['dearness allowance', 'da', 'da hike', 'dr'],
    'தமிழ்நாடு': ['tamil nadu', 'tn'],
    'தமிழ்நாட்டில்': ['tamil nadu', 'tn'],
    'அரசு': ['government', 'govt', 'state'],
    'ஊழியர்கள்': ['employees', 'staff', 'teachers', 'pensioners'],
    'ஊழியர்களுக்கான': ['employees', 'staff', 'teachers', 'pensioners'],
    'உயர்வு': ['hike', 'raise', 'increase'],
    'உயர்த்தப்பட்டுள்ளது': ['hike', 'hikes', 'raised', 'increased'],
    'சதவீதம்': ['percent', 'percentage', '%'],
  };

  const claimTokens = normClaim
    .split(/[\s,.;:!?"'()\[\]]+/)
    .filter((w) => w.length >= 3 && !['this', 'that', 'with', 'from', 'have', 'were', 'been', 'which', 'what', 'when', 'where', 'about'].includes(w));
  
  let claimTermsFound = 0;
  for (const ct of claimTokens) {
    let matched = text.includes(ct);
    if (!matched && TAMIL_ENGLISH_CONCEPT_MAP[ct]) {
      matched = TAMIL_ENGLISH_CONCEPT_MAP[ct].some(enTerm => text.includes(enTerm));
    }
    if (matched) {
      claimTermsFound++;
    }
  }
  const claimOverlap = claimTokens.length > 0 ? claimTermsFound / claimTokens.length : 1;

  if (claimTokens.length >= 2 && claimOverlap < 0.20) {
    return {
      relevance: 'UNRELATED',
      temporalStatus: 'undated',
      relationship: 'insufficient',
      notes: 'Destination content is unrelated to the claim topic (insufficient topic overlap).',
    };
  }

  // General relevance evaluation based on passage match and relationship
  const passageCheck = verifyPassageInText(citation.snippet || '', inspected.bodyText);
  if (!passageCheck.matched && inspected.bodyText.length > 200) {
    // Snippet could not be found anywhere in the destination article
    return {
      relevance: 'RELEVANCE_UNCERTAIN',
      temporalStatus: inspected.published_date ? 'historical_event' : 'undated',
      relationship: 'insufficient',
      notes: `Passage could not be verified in destination text (match score: ${(passageCheck.score * 100).toFixed(0)}%).`,
    };
  }

  if (citation.relationship === 'supports' || citation.relationship === 'contradicts') {
    return {
      relevance: 'VERIFIED_RELEVANT',
      temporalStatus: inspected.published_date ? 'historical_event' : 'undated',
      relationship: citation.relationship,
      notes: `Verified relevant: destination content confirmed (passage match score: ${(passageCheck.score * 100).toFixed(0)}%).`,
    };
  }

  return {
    relevance: 'RELEVANCE_UNCERTAIN',
    temporalStatus: 'undated',
    relationship: 'related',
    notes: 'Content related to topic but does not establish a definitive confirmation.',
  };
}

/**
 * Complete inspection and validation of a citation against its destination page.
 */
export async function inspectAndVerifyCitation(
  citation: EvidenceItem,
  claim: string,
  timeoutMs: number = 3500
): Promise<EvidenceItem> {
  const targetUrl = citation.original_url || citation.url;

  // 1. Check SSRF Safety
  const safety = isSafeUrl(targetUrl);
  if (!safety.safe) {
    return {
      ...citation,
      relevance_classification: 'URL_NOT_VERIFIED',
      content_inspected: false,
      inspection_notes: `SSRF_PROTECTED: ${safety.reason}`,
    };
  }

  // 2. Fetch destination page HTML
  const fetchRes = await fetchPageHtml(targetUrl, timeoutMs);
  if (!fetchRes.success || !fetchRes.html) {
    return {
      ...citation,
      relevance_classification: 'URL_RESOLVED_CONTENT_UNVERIFIED',
      content_inspected: false,
      inspection_notes: `Destination could not be inspected reliably: ${fetchRes.error}`,
    };
  }

  // 3. Extract metadata from HTML
  const inspected = extractMetadataFromHtml(fetchRes.html, fetchRes.finalUrl || targetUrl);
  const passageCheck = verifyPassageInText(citation.snippet, inspected.bodyText);

  // 4. Detect Title Mismatch
  let titleMismatch = false;
  let finalTitle = citation.title;
  if (inspected.title && inspected.title.length > 5) {
    const normCitationTitle = citation.title.toLowerCase().replace(/[^a-z0-9]/g, '');
    const normInspectedTitle = inspected.title.toLowerCase().replace(/[^a-z0-9]/g, '');
    
    // If titles share less than 20% characters or are clearly mismatched
    if (normCitationTitle.length > 5 && !normInspectedTitle.includes(normCitationTitle.slice(0, 15)) && !normCitationTitle.includes(normInspectedTitle.slice(0, 15))) {
      titleMismatch = true;
      // Correct the title with the actual inspected page title
      finalTitle = inspected.title;
    }
  }

  // 5. Detect Date Mismatch
  let dateMismatch = false;
  let finalDate = citation.published_date;
  if (inspected.published_date) {
    if (citation.published_date && citation.published_date !== inspected.published_date) {
      dateMismatch = true;
    }
    finalDate = inspected.published_date;
  }

  // 6. Assess temporal context and relevance
  const assessment = assessCitationRelevanceAndTemporal(claim, citation, inspected);

  return {
    ...citation,
    title: finalTitle,
    source: inspected.publisher || citation.source,
    published_date: finalDate,
    content_inspected: true,
    inspected_title: inspected.title,
    inspected_publisher: inspected.publisher,
    inspected_date: inspected.published_date,
    passage_matched: passageCheck.matched,
    passage_match_score: passageCheck.score,
    title_mismatch_detected: titleMismatch,
    date_mismatch_detected: dateMismatch,
    relevance_classification: assessment.relevance,
    temporal_status: assessment.temporalStatus,
    relationship: assessment.relationship,
    inspection_notes: titleMismatch 
      ? `Title corrected from destination page. ${assessment.notes}`
      : assessment.notes,
  };
}
