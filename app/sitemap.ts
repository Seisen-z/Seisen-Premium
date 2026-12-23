import { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/site';
import { fetchScripts, scriptSlug } from '@/lib/scripts';

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = SITE_URL;
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: base,                lastModified: now, changeFrequency: 'daily',   priority: 1.0 },
    { url: `${base}/scripts`,   lastModified: now, changeFrequency: 'daily',   priority: 0.9 },
    { url: `${base}/premium`,   lastModified: now, changeFrequency: 'weekly',  priority: 0.9 },
    { url: `${base}/reiya`,     lastModified: now, changeFrequency: 'weekly',  priority: 0.8 },
    { url: `${base}/updates`,   lastModified: now, changeFrequency: 'daily',   priority: 0.8 },
    { url: `${base}/trackstat`, lastModified: now, changeFrequency: 'weekly',  priority: 0.7 },
    { url: `${base}/getkey`,    lastModified: now, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${base}/faq`,       lastModified: now, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${base}/videos`,    lastModified: now, changeFrequency: 'weekly',  priority: 0.5 },
    { url: `${base}/terms`,     lastModified: now, changeFrequency: 'yearly',  priority: 0.3 },
    { url: `${base}/privacy`,   lastModified: now, changeFrequency: 'yearly',  priority: 0.3 },
    { url: `${base}/refund`,    lastModified: now, changeFrequency: 'yearly',  priority: 0.3 },
  ];

  // Dynamically include every current and future script page automatically.
  const scripts = await fetchScripts().catch(() => []);
  const seen = new Set<string>();
  const scriptRoutes: MetadataRoute.Sitemap = [];
  for (const s of scripts) {
    const slug = scriptSlug(s.name);
    if (!slug || seen.has(slug)) continue;
    seen.add(slug);
    scriptRoutes.push({
      url: `${base}/scripts/${slug}`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.8,
    });
  }

  return [...staticRoutes, ...scriptRoutes];
}
