// ノベルゲームのストーリーとゲーム状態の型定義

export interface Character {
  id: string;
  name: string;
  avatar: string; // 画像ファイルパス
  textColor?: string;
}

export interface DialogueChoice {
  id: string;
  text: string;
  nextSceneId: string;
  condition?: string; // オプション: 条件付き選択肢
}

export interface Scene {
  id: string;
  type: 'dialogue' | 'narration' | 'choice' | 'timeTravel';
  speaker?: Character;
  text: string;
  background?: string; // 背景画像パス
  characterImage?: string; // キャラクター立ち絵パス
  choices?: DialogueChoice[];
  nextSceneId?: string;
  timelineId?: string; // タイムトラベル用
}

export interface Timeline {
  id: string;
  name: string;
  year: number;
  description: string;
  scenes: Scene[];
}

export interface GameState {
  currentSceneId: string;
  currentTimelineId: string;
  visitedScenes: string[];
  choices: Record<string, string>; // 選択した選択肢の記録
  gameFlags: Record<string, boolean>; // ゲームフラグ
  savedAt: Date;
}

export interface NovelGameData {
  title: string;
  characters: Character[];
  timelines: Timeline[];
  startingScene: string;
  startingTimeline: string;
}
