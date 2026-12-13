'use client';

import { GameProvider } from '@/contexts/GameContext';
import NovelGameEngine from '@/components/NovelGameEngine';

export default function Home() {
  return (
    <GameProvider>
      <div className="min-h-screen">
        <NovelGameEngine />
      </div>
    </GameProvider>
  );
}
