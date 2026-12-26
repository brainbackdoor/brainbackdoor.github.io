import type { APIRoute } from 'astro';
import { generateCard } from '../../lib/og';

// Keep old shared URLs live without generating new artwork for unlisted articles.
export const GET: APIRoute = async () => {
  const png = await generateCard({ title: '기술과 일상에 관한 기록' });
  return new Response(new Uint8Array(png), { headers: { 'Content-Type': 'image/png' } });
};
