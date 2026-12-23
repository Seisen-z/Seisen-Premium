import { supabase } from './server/db';

export interface TestimonialData {
  content: string;
  author: string;
  role: string;
  avatar: string;
  rating: number;
  highlight: boolean;
}

/** One of Discord's default avatars, always the same one for the same review. */
const defaultAvatar = (id: number) => `https://cdn.discordapp.com/embed/avatars/${id % 5}.png`;

/**
 * Reviews customers wrote themselves (see /api/reviews), newest first. Never add generated or
 * placeholder reviews here: with no reviews, the review sections are simply hidden.
 */
export async function getRecentTestimonials(): Promise<TestimonialData[]> {
  const { data, error } = await supabase
    .from('reviews')
    .select('id, display_name, rating, content')
    .not('content', 'is', null)
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) {
    console.error('Error fetching reviews:', error);
    return [];
  }
  return data.filter(r => r.content.trim()).map(r => ({
    content: r.content.trim(),
    author: r.display_name?.trim() || 'Anonymous customer',
    role: 'Verified customer',
    avatar: defaultAvatar(r.id),
    rating: r.rating,
    highlight: r.rating >= 5,
  }));
}
