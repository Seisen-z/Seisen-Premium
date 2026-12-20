import { MetadataRoute } from 'next';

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
    sitemap: 'https://seisen.store/sitemap.xml',
  };
}
