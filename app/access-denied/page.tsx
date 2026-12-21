import type { Metadata } from 'next';
import FlappyReel from '@/components/game/FlappyReel';

// Shown (via rewrite in proxy.ts) for every route while the site gate is
// locked. Deliberately looks like a harmless arcade page: no "access denied"
// wording, no hints about what sits behind it.
export const metadata: Metadata = {
  title: { absolute: 'Flappy Reel' },
  description: 'A tiny cinema-themed arcade game.',
  robots: { index: false, follow: false },
};

export default function AccessDeniedPage() {
  return <FlappyReel />;
}
