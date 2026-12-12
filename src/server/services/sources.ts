import { SourceInfo } from '../../types';

export const TAMIL_SOURCE_DATABASE: Record<string, SourceInfo> = {
  // Tier 1: Official Government Sources & Fact-Check Portals
  'tn.gov.in': {
    name: 'Government of Tamil Nadu Official Portal',
    domain: 'tn.gov.in',
    tier: 'Tier 1',
    reliability_score: 0.98,
    category: 'Official Government',
    is_verified_media: true,
    description: 'Official portal of the State Government of Tamil Nadu.',
  },
  'tnelections.tn.gov.in': {
    name: 'Tamil Nadu Election Commission',
    domain: 'tnelections.tn.gov.in',
    tier: 'Tier 1',
    reliability_score: 0.99,
    category: 'Official Electoral Body',
    is_verified_media: true,
    description: 'Official statutory election management body in Tamil Nadu.',
  },
  'pib.gov.in': {
    name: 'Press Information Bureau (PIB Tamil)',
    domain: 'pib.gov.in',
    tier: 'Tier 1',
    reliability_score: 0.97,
    category: 'Official Press Bureau',
    is_verified_media: true,
    description: 'Nodal agency of the Government of India for press dissemination.',
  },
  'factcheck.pib.gov.in': {
    name: 'PIB Fact Check',
    domain: 'pib.gov.in',
    tier: 'Tier 1',
    reliability_score: 0.99,
    category: 'Official Fact Checker',
    is_verified_media: true,
    description: 'Official fact-checking arm of the Indian Government.',
  },

  // Tier 2: Established Professional Fact-Checking Bodies
  'youturn.in': {
    name: 'YouTurn Tamil Fact Check',
    domain: 'youturn.in',
    tier: 'Tier 2',
    reliability_score: 0.94,
    category: 'Independent Fact Checker',
    is_verified_media: true,
    description: 'IFCN signatory independent fact-checking platform for Tamil content.',
  },
  'altnews.in': {
    name: 'Alt News Tamil',
    domain: 'altnews.in',
    tier: 'Tier 2',
    reliability_score: 0.94,
    category: 'Independent Fact Checker',
    is_verified_media: true,
    description: 'Non-profit fact-checking website certified by IFCN.',
  },
  'boomlive.in': {
    name: 'Boom Live Tamil',
    domain: 'boomlive.in',
    tier: 'Tier 2',
    reliability_score: 0.93,
    category: 'Independent Fact Checker',
    is_verified_media: true,
    description: 'Verified independent fact-checking organisation.',
  },

  // Tier 3: Established Mainstream Tamil Media & News Organizations
  'hindutamil.in': {
    name: 'Hindu Tamil Thisai (இந்து தமிழ் திசை)',
    domain: 'hindutamil.in',
    tier: 'Tier 3',
    reliability_score: 0.91,
    category: 'Mainstream Print & Digital Newspaper',
    is_verified_media: true,
    description: 'Leading Tamil daily newspaper published by Kasturi & Sons.',
  },
  'dinamani.com': {
    name: 'Dinamani (தினமணி)',
    domain: 'dinamani.com',
    tier: 'Tier 3',
    reliability_score: 0.89,
    category: 'Mainstream Newspaper',
    is_verified_media: true,
    description: 'Long-standing daily newspaper of The New Indian Express Group.',
  },
  'bbc.com/tamil': {
    name: 'BBC News Tamil (பிபிசி தமிழ்)',
    domain: 'bbc.com',
    tier: 'Tier 3',
    reliability_score: 0.95,
    category: 'International Public Broadcaster',
    is_verified_media: true,
    description: 'Tamil language news service of the British Broadcasting Corporation.',
  },
  'vikatan.com': {
    name: 'Ananda Vikatan (ஆனந்த விகடன்)',
    domain: 'vikatan.com',
    tier: 'Tier 3',
    reliability_score: 0.88,
    category: 'Mainstream News & Magazine Media',
    is_verified_media: true,
    description: 'Established media house with print magazines and news portal.',
  },
  'puthiyathaimurai.com': {
    name: 'Puthiya Thalaimurai TV (புதிய தலைமுறை)',
    domain: 'puthiyathaimurai.com',
    tier: 'Tier 3',
    reliability_score: 0.86,
    category: 'Mainstream Satellite News Channel',
    is_verified_media: true,
    description: 'Major 24/7 Tamil satellite news network.',
  },
  'sunnews.in': {
    name: 'Sun News Tamil (சன் நியூஸ்)',
    domain: 'sunnews.in',
    tier: 'Tier 3',
    reliability_score: 0.85,
    category: 'Mainstream Television Network',
    is_verified_media: true,
    description: '24-hour Tamil news television network of Sun TV Network.',
  },
  'polimernews.com': {
    name: 'Polimer News (பாலிமர் நியூஸ்)',
    domain: 'polimernews.com',
    tier: 'Tier 3',
    reliability_score: 0.82,
    category: 'Television News Outlet',
    is_verified_media: true,
    description: 'Popular regional satellite news television network.',
  },

  // Tier 4: Regional Digital News Portals / Blogs
  'tamil.oneindia.com': {
    name: 'Oneindia Tamil',
    domain: 'oneindia.com',
    tier: 'Tier 4',
    reliability_score: 0.75,
    category: 'Digital Online News Portal',
    is_verified_media: false,
    description: 'Online multilingual news portal aggregation.',
  },
  'samayam.com': {
    name: 'Samayam Tamil (Times Internet)',
    domain: 'samayam.com',
    tier: 'Tier 4',
    reliability_score: 0.77,
    category: 'Digital News Portal',
    is_verified_media: false,
    description: 'Digital news product of Times Internet Group.',
  },

  // Default / Unknown Source
  'unknown_whatsapp_forward': {
    name: 'Unverified Social Media Forward / Channel',
    domain: 'social-media-forward',
    tier: 'Tier 5',
    reliability_score: 0.35,
    category: 'Anonymous Forward / User Generated Content',
    is_verified_media: false,
    description: 'Unverified message forwarded via WhatsApp, Telegram, or social media.',
  }
};

export function lookupSourceByUrlOrText(inputUrlOrText: string): SourceInfo {
  if (!inputUrlOrText) {
    return TAMIL_SOURCE_DATABASE['unknown_whatsapp_forward'];
  }

  const lower = inputUrlOrText.toLowerCase();

  for (const [key, source] of Object.entries(TAMIL_SOURCE_DATABASE)) {
    if (source.domain && lower.includes(source.domain)) {
      return source;
    }
    if (lower.includes(source.name.toLowerCase())) {
      return source;
    }
  }

  // Check if it is a general URL
  if (lower.includes('http://') || lower.includes('https://')) {
    try {
      const match = lower.match(/https?:\/\/(?:www\.)?([^\/]+)/);
      const domainName = match ? match[1] : 'unknown-domain.com';
      return {
        name: domainName,
        domain: domainName,
        tier: 'Tier 4',
        reliability_score: 0.50,
        category: 'Unverified External Website',
        is_verified_media: false,
        description: 'External domain with no prior recorded reputation track record.',
      };
    } catch {
      // ignore
    }
  }

  return TAMIL_SOURCE_DATABASE['unknown_whatsapp_forward'];
}
