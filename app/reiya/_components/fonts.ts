import { Manrope, Sora } from 'next/font/google';

/** Fonts used only on the Reiya page: Sora for headings, Manrope for everything else. */
export const reiyaHeading = Sora({ subsets: ['latin'], weight: ['500', '600', '700'], variable: '--font-reiya-heading' });
export const reiyaBody = Manrope({ subsets: ['latin'], weight: ['400', '500', '600', '700'], variable: '--font-reiya-body' });
