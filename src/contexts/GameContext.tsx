'use client';

import React, { createContext, useContext, useReducer, ReactNode } from 'react';
import { GameState, Scene, Timeline } from '@/types/game';
import { gameData } from '@/data/story';

// ゲーム状態の初期値
const initialGameState: GameState = {
  currentSceneId: gameData.startingScene,
  currentTimelineId: gameData.startingTimeline,
  visitedScenes: [],
  choices: {},
  gameFlags: {},
  savedAt: new Date()
};

// アクションの型定義
type GameAction = 
  | { type: 'ADVANCE_SCENE'; sceneId: string }
  | { type: 'MAKE_CHOICE'; choiceId: string; nextSceneId: string }
  | { type: 'TIME_TRAVEL'; timelineId: string; sceneId: string }
  | { type: 'SET_FLAG'; flag: string; value: boolean }
  | { type: 'LOAD_GAME'; gameState: GameState }
  | { type: 'RESET_GAME' };

// ゲーム状態のReducer
function gameReducer(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    case 'ADVANCE_SCENE':
      return {
        ...state,
        currentSceneId: action.sceneId,
        visitedScenes: [...state.visitedScenes, action.sceneId],
        savedAt: new Date()
      };

    case 'MAKE_CHOICE':
      return {
        ...state,
        currentSceneId: action.nextSceneId,
        visitedScenes: [...state.visitedScenes, action.nextSceneId],
        choices: {
          ...state.choices,
          [state.currentSceneId]: action.choiceId
        },
        savedAt: new Date()
      };

    case 'TIME_TRAVEL':
      return {
        ...state,
        currentTimelineId: action.timelineId,
        currentSceneId: action.sceneId,
        visitedScenes: [...state.visitedScenes, action.sceneId],
        savedAt: new Date()
      };

    case 'SET_FLAG':
      return {
        ...state,
        gameFlags: {
          ...state.gameFlags,
          [action.flag]: action.value
        },
        savedAt: new Date()
      };

    case 'LOAD_GAME':
      return action.gameState;

    case 'RESET_GAME':
      return initialGameState;

    default:
      return state;
  }
}

// Context作成
const GameContext = createContext<{
  gameState: GameState;
  dispatch: React.Dispatch<GameAction>;
  getCurrentScene: () => Scene | undefined;
  getCurrentTimeline: () => Timeline | undefined;
  saveGame: () => void;
  loadGame: () => void;
} | undefined>(undefined);

// GameProvider コンポーネント
export function GameProvider({ children }: { children: ReactNode }) {
  const [gameState, dispatch] = useReducer(gameReducer, initialGameState);

  // 現在のシーンを取得
  const getCurrentScene = (): Scene | undefined => {
    const timeline = gameData.timelines.find(t => t.id === gameState.currentTimelineId);
    return timeline?.scenes.find(s => s.id === gameState.currentSceneId);
  };

  // 現在のタイムラインを取得
  const getCurrentTimeline = (): Timeline | undefined => {
    return gameData.timelines.find(t => t.id === gameState.currentTimelineId);
  };

  // ゲームセーブ
  const saveGame = () => {
    localStorage.setItem('novelGameSave', JSON.stringify(gameState));
  };

  // ゲームロード
  const loadGame = () => {
    const savedGame = localStorage.getItem('novelGameSave');
    if (savedGame) {
      try {
        const loadedState = JSON.parse(savedGame) as GameState;
        dispatch({ type: 'LOAD_GAME', gameState: loadedState });
      } catch (error) {
        console.error('セーブデータの読み込みに失敗しました:', error);
      }
    }
  };

  return (
    <GameContext.Provider value={{
      gameState,
      dispatch,
      getCurrentScene,
      getCurrentTimeline,
      saveGame,
      loadGame
    }}>
      {children}
    </GameContext.Provider>
  );
}

// カスタムフック
export function useGame() {
  const context = useContext(GameContext);
  if (context === undefined) {
    throw new Error('useGame must be used within a GameProvider');
  }
  return context;
}
