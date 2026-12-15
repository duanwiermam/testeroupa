export interface SeoOptions {
  title: string;
  description: string;
  path?: string;
  jsonLd?: Record<string, unknown>;
}

export function applySeo({ title, description, path = '/', jsonLd }: SeoOptions) {
  const fullTitle = title.includes('Òsétúrá') ? title : `${title} | Òsétúrá`;
  document.title = fullTitle;

  const setMeta = (selector: string, content: string) => {
    const el = document.querySelector(selector);
    if (el) el.setAttribute('content', content);
  };

  setMeta('meta[name="description"]', description);
  setMeta('meta[property="og:title"]', fullTitle);
  setMeta('meta[property="og:description"]', description);
  setMeta('meta[name="twitter:title"]', fullTitle);
  setMeta('meta[name="twitter:description"]', description);

  const canonicalUrl = `${window.location.origin}${path}`;
  let canonical = document.querySelector('link[rel="canonical"]');
  if (!canonical) {
    canonical = document.createElement('link');
    canonical.setAttribute('rel', 'canonical');
    document.head.appendChild(canonical);
  }
  canonical.setAttribute('href', canonicalUrl);

  const existingScript = document.getElementById('osetura-jsonld');
  if (existingScript) existingScript.remove();

  const schemaObj = jsonLd ?? {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'Òsétúrá',
    url: window.location.origin,
    description,
    contactPoint: {
      '@type': 'ContactPoint',
      telephone: '+55-79-99142-4372',
      contactType: 'customer service',
      areaServed: 'BR',
      availableLanguage: 'Portuguese',
    },
  };

  const script = document.createElement('script');
  script.id = 'osetura-jsonld';
  script.type = 'application/ld+json';
  script.textContent = JSON.stringify(schemaObj);
  document.head.appendChild(script);
}
