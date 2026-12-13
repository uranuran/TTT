'use client';

import React from 'react';
import { useGame } from '@/contexts/GameContext';
import Image from 'next/image';

export default function NovelGameEngine() {
  const { dispatch, getCurrentScene, getCurrentTimeline, saveGame, loadGame } = useGame();
  
  const currentScene = getCurrentScene();
  const currentTimeline = getCurrentTimeline();

  if (!currentScene) {
    return (
      <div className="min-h-screen bg-black text-white flex items-center justify-center">
        <p>シーンが見つかりません</p>
      </div>
    );
  }

  const handleChoice = (choiceId: string, nextSceneId: string) => {
    dispatch({ type: 'MAKE_CHOICE', choiceId, nextSceneId });
  };

  const handleAdvanceScene = () => {
    if (currentScene.nextSceneId) {
      dispatch({ type: 'ADVANCE_SCENE', sceneId: currentScene.nextSceneId });
    }
  };

  const handleTimeTravel = () => {
    if (currentScene.type === 'timeTravel' && currentScene.nextSceneId) {
      // タイムトラベル先のタイムラインを決定
      const targetTimelineId = currentScene.nextSceneId.includes('past') ? 'past_1990' : 'present';
      dispatch({ 
        type: 'TIME_TRAVEL', 
        timelineId: targetTimelineId, 
        sceneId: currentScene.nextSceneId 
      });
    }
  };

  const handleSave = () => {
    saveGame();
    alert('ゲームをセーブしました！');
  };

  const handleLoad = () => {
    loadGame();
    alert('ゲームをロードしました！');
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-purple-900 to-blue-900 relative overflow-hidden">
      {/* 背景画像 */}
      {currentScene.background && (
        <div className="absolute inset-0 z-0">
          <Image
            src={currentScene.background}
            alt="背景"
            fill
            className="object-cover opacity-80"
            priority
            onError={(e) => {
              // 画像読み込みエラー時は非表示
              (e.target as HTMLImageElement).style.display = 'none';
            }}
          />
        </div>
      )}

      {/* タイムライン表示 */}
      <div className="absolute top-4 left-4 z-30 bg-black bg-opacity-70 text-white px-4 py-2 rounded-lg">
        <p className="text-sm font-semibold">{currentTimeline?.name}</p>
        <p className="text-xs opacity-80">{currentTimeline?.description}</p>
      </div>

      {/* メニューボタン */}
      <div className="absolute top-4 right-4 z-30 flex gap-2">
        <button
          onClick={handleSave}
          className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1 rounded text-sm transition-colors"
        >
          セーブ
        </button>
        <button
          onClick={handleLoad}
          className="bg-green-600 hover:bg-green-700 text-white px-3 py-1 rounded text-sm transition-colors"
        >
          ロード
        </button>
      </div>

      {/* キャラクター立ち絵 */}
      {currentScene.characterImage && (
        <div className="absolute bottom-20 right-8 z-10 max-w-[250px] pointer-events-none hidden md:block">
          <Image
            src={currentScene.characterImage}
            alt="キャラクター"
            width={250}
            height={350}
            className="object-contain"
            onError={(e) => {
              // 画像読み込みエラー時は非表示
              (e.target as HTMLImageElement).style.display = 'none';
            }}
          />
        </div>
      )}

      {/* メインコンテンツエリア */}
      <div className="relative z-20 min-h-screen flex flex-col justify-end p-8">
        
        {/* テキストボックス */}
        <div className="bg-black bg-opacity-80 text-white p-6 rounded-lg max-w-4xl mx-auto md:mr-72 relative z-30">
          
          {/* キャラクター名 */}
          {currentScene.speaker && currentScene.type === 'dialogue' && (
            <div className="mb-3">
              <span 
                className="font-bold text-lg px-3 py-1 rounded"
                style={{ color: currentScene.speaker.textColor || '#FFFFFF' }}
              >
                {currentScene.speaker.name}
              </span>
            </div>
          )}

          {/* テキスト表示 */}
          <div className="text-lg leading-relaxed mb-6">
            {currentScene.text}
          </div>

          {/* 選択肢表示 */}
          {currentScene.type === 'choice' && currentScene.choices && (
            <div className="space-y-3">
              {currentScene.choices.map((choice) => (
                <button
                  key={choice.id}
                  onClick={() => handleChoice(choice.id, choice.nextSceneId)}
                  className="w-full text-left bg-blue-600 hover:bg-blue-700 text-white p-3 rounded transition-colors border-2 border-transparent hover:border-blue-300"
                >
                  {choice.text}
                </button>
              ))}
            </div>
          )}

          {/* 次へボタン（通常のシーン） */}
          {(currentScene.type === 'dialogue' || currentScene.type === 'narration') && currentScene.nextSceneId && (
            <div className="flex justify-end">
              <button
                onClick={handleAdvanceScene}
                className="bg-gray-600 hover:bg-gray-700 text-white px-6 py-2 rounded transition-colors"
              >
                次へ ▶
              </button>
            </div>
          )}

          {/* タイムトラベルボタン */}
          {currentScene.type === 'timeTravel' && (
            <div className="flex justify-center">
              <button
                onClick={handleTimeTravel}
                className="bg-purple-600 hover:bg-purple-700 text-white px-8 py-3 rounded-lg text-xl font-bold transition-colors animate-pulse"
              >
                ⏰ タイムトラベル開始！
              </button>
            </div>
          )}
        </div>
      </div>

      {/* タイムトラベルエフェクト */}
      {currentScene.type === 'timeTravel' && (
        <div className="absolute inset-0 z-5 pointer-events-none">
          <div className="w-full h-full bg-gradient-radial from-transparent via-purple-500 to-transparent opacity-30 animate-spin-slow"></div>
        </div>
      )}
    </div>
  );
}
