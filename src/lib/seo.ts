import SEO from '@/data/seo.json';
import type { GroupId, ToolId } from '@/lib/tools';
import { getTool, TOOLS } from '@/lib/tools';
import { AppConfig, SITE_URL } from '@/utils/AppConfig';

export type Faq = { q: string; a: string };

export type PageSeo = {
  path?: string;
  title: string;
  description: string;
  h1?: string;
  catchphrase?: string;
  /** Visible intro paragraph that uses the search terms naturally. */
  intro?: string;
  keywords: string[];
  features?: string[];
  howTo?: string[];
  faqs?: Faq[];
  /** Group hubs: ids of their tools (kept in sync with tools.ts by a test). */
  toolKeys?: string[];
};

export type PageKey = ToolId | GroupId | 'home' | 'privacy' | 'terms';

const DATA = SEO as Record<PageKey, PageSeo>;

export function pageSeo(key: PageKey): PageSeo {
  return DATA[key];
}

/** Absolute canonical URL with the site's trailing-slash convention. */
export const absoluteUrl = (path: string) =>
  `${SITE_URL}${path === '/' ? '/' : `${path.replace(/\/$/, '')}/`}`;

/** Social preview image for a page (generated into public/og/). */
export const ogImage = (key: PageKey) =>
  `${SITE_URL}/og/${key === 'privacy' || key === 'terms' ? 'home' : key}.png`;

type JsonLd = Record<string, unknown>;

const PERSON_ID = `${SITE_URL}/#person`;
const WEBSITE_ID = `${SITE_URL}/#website`;

export function personLd(): JsonLd {
  return {
    '@type': 'Person',
    '@id': PERSON_ID,
    name: AppConfig.author,
    url: AppConfig.githubProfile,
    image: `${SITE_URL}/profile.jpg`,
    jobTitle: 'Software engineer',
    sameAs: [
      AppConfig.githubProfile,
      AppConfig.linkedin,
      AppConfig.xUrl,
      AppConfig.csharpCorner,
      AppConfig.googleScholar,
      AppConfig.researchGate,
      AppConfig.iiasa,
    ],
  };
}

export function websiteLd(): JsonLd {
  const home = pageSeo('home');
  return {
    '@type': 'WebSite',
    '@id': WEBSITE_ID,
    name: AppConfig.site_name,
    alternateName: 'DecodeTools',
    url: `${SITE_URL}/`,
    description: home.description,
    inLanguage: 'en',
    publisher: { '@id': PERSON_ID },
    keywords: home.keywords.join(', '),
  };
}

export function toolListLd(): JsonLd {
  return {
    '@type': 'ItemList',
    name: 'Developer tools',
    itemListElement: TOOLS.map((t, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      url: absoluteUrl(t.path),
      name: pageSeo(t.id).h1 ?? t.name,
    })),
  };
}

export function webAppLd(id: ToolId): JsonLd {
  const seo = pageSeo(id);
  const tool = getTool(id);
  return {
    '@type': 'WebApplication',
    '@id': `${absoluteUrl(tool.path)}#app`,
    name: seo.h1 ?? tool.name,
    url: absoluteUrl(tool.path),
    description: seo.description,
    applicationCategory: 'DeveloperApplication',
    applicationSubCategory: tool.name,
    operatingSystem: 'Any (runs in the web browser)',
    browserRequirements: 'Requires JavaScript',
    isAccessibleForFree: true,
    inLanguage: 'en',
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    featureList: seo.features,
    keywords: seo.keywords.join(', '),
    image: ogImage(id),
    author: { '@id': PERSON_ID },
    isPartOf: { '@id': WEBSITE_ID },
  };
}

export function breadcrumbLd(items: { name: string; path: string }[]): JsonLd {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

export function faqLd(faqs: Faq[]): JsonLd {
  return {
    '@type': 'FAQPage',
    mainEntity: faqs.map((f) => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a },
    })),
  };
}

export function howToLd(name: string, steps: string[]): JsonLd {
  return {
    '@type': 'HowTo',
    name,
    step: steps.map((text, i) => ({
      '@type': 'HowToStep',
      position: i + 1,
      text,
    })),
  };
}

/** Wraps entities in one @graph document for a single <script> tag. */
export const graph = (...nodes: JsonLd[]) => ({
  '@context': 'https://schema.org',
  '@graph': nodes,
});

/** JSON for a <script type="application/ld+json">, safe against </script>. */
export const ldJson = (data: object) =>
  JSON.stringify(data).replace(/</g, '\\u003c');
