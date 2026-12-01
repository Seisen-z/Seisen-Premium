import { Bricolage_Grotesque, Instrument_Sans, JetBrains_Mono } from 'next/font/google';

/** The site's three fonts, used on every page. */
export const fontDisplay = Bricolage_Grotesque({ subsets: ['latin'], weight: ['500', '600', '700', '800'], variable: '--font-display' });
export const fontBody = Instrument_Sans({ subsets: ['latin'], weight: ['400', '500', '600', '700'], style: ['normal', 'italic'], variable: '--font-body' });
export const fontCode = JetBrains_Mono({ subsets: ['latin'], weight: ['400', '500', '600'], variable: '--font-code' });
