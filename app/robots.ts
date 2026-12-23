import { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/site';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: [
          '/admin',
          '/api/',
          '/client/',
          '/getkey/cb/',
          '/cart',
          '/checkout',
          '/success',
          '/trackstat/admin',
          '/trackstat/login',
          '/styleguide',
        ],
      },
    ],
    sitemap: SITE_URL + '/sitemap.xml',
  };
}
