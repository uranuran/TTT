import { NovelGameData, Character, Timeline } from '@/types/game';

// キャラクター定義
const characters: Character[] = [
  {
    id: 'protagonist',
    name: '桜 美咲（さくら みさき）',
    avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=64&h=64&fit=crop&crop=face', // 女子高生風の画像
    textColor: '#FF69B4'
  },
  {
    id: 'mother',
    name: '桜 恵子（さくら けいこ）',
    avatar: 'https://images.unsplash.com/photo-1582750433449-648ed127bb54?w=64&h=64&fit=crop&crop=face', // 母親風の画像
    textColor: '#4A90E2'
  },
  {
    id: 'businessman',
    name: '田中 部長',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=64&h=64&fit=crop&crop=face', // ビジネスマン風の画像
    textColor: '#333333'
  },
  {
    id: 'narrator',
    name: 'ナレーター',
    avatar: '',
    textColor: '#666666'
  }
];

// タイムライン定義
const timelines: Timeline[] = [
  {
    id: 'present',
    name: '現在 (2024年)',
    year: 2024,
    description: '美咲の高校3年生時代。実家が買収の危機に直面している。',
    scenes: [
      {
        id: 'opening',
        type: 'narration',
        text: '桜美咲、17歳。普通の女子高生だった私の日常が、この日から大きく変わることになる。',
        background: 'https://images.unsplash.com/photo-1580582932707-520aed937b7b?w=1920&h=1080&fit=crop', // 学校の廊下
        nextSceneId: 'home_crisis'
      },
      {
        id: 'home_crisis',
        type: 'dialogue',
        speaker: characters.find(c => c.id === 'mother'),
        text: '美咲...実は大変なことになったの。お父さんの会社が倒産して、この家を手放さなければならなくなったの。',
        background: 'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?w=1920&h=1080&fit=crop', // リビングルーム
        characterImage: 'https://images.unsplash.com/photo-1582750433449-648ed127bb54?w=300&h=400&fit=crop', // 悲しい表情の女性
        nextSceneId: 'misaki_shock'
      },
      {
        id: 'misaki_shock',
        type: 'dialogue',
        speaker: characters.find(c => c.id === 'protagonist'),
        text: 'そんな...この家は私たちの思い出がたくさん詰まっているのに！',
        background: 'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?w=1920&h=1080&fit=crop', // リビングルーム
        characterImage: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=300&h=400&fit=crop', // ショックを受けた女子高生風
        nextSceneId: 'choice_react'
      },
      {
        id: 'choice_react',
        type: 'choice',
        text: 'あなたはどうしますか？',
        background: 'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?w=1920&h=1080&fit=crop', // リビングルーム
        choices: [
          {
            id: 'accept',
            text: '仕方がない...諦めよう',
            nextSceneId: 'bad_ending'
          },
          {
            id: 'fight',
            text: '絶対に諦めない！何か方法があるはず',
            nextSceneId: 'determination'
          },
          {
            id: 'investigate',
            text: 'まずは詳しい状況を聞こう',
            nextSceneId: 'learn_details'
          }
        ]
      },
      {
        id: 'determination',
        type: 'dialogue',
        speaker: characters.find(c => c.id === 'protagonist'),
        text: '私が何とかする！きっと方法があるはず...！',
        background: 'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?w=1920&h=1080&fit=crop', // リビングルーム
        characterImage: 'https://images.unsplash.com/photo-1489424731084-a5d8b219a5bb?w=300&h=400&fit=crop', // 決意に満ちた女性
        nextSceneId: 'mysterious_light'
      },
      {
        id: 'mysterious_light',
        type: 'narration',
        text: 'その時、祖母から受け継いだ古い時計が突然光り始めた...',
        background: 'https://images.unsplash.com/photo-1501139083538-0139583c060f?w=1920&h=1080&fit=crop', // 神秘的な時計
        nextSceneId: 'time_travel_discovery'
      },
      {
        id: 'time_travel_discovery',
        type: 'timeTravel',
        text: 'これは...タイムトラベル？！過去に戻って何かを変えることができるかもしれない！',
        background: 'https://images.unsplash.com/photo-1419242902214-272b3f66ee7a?w=1920&h=1080&fit=crop', // 宇宙・時空の渦
        nextSceneId: 'past_1990'
      }
    ]
  },
  {
    id: 'past_1990',
    name: '過去 (1990年)',
    year: 1990,
    description: '美咲の両親が若い頃。まだ家族の幸せな時代。',
    scenes: [
      {
        id: 'past_1990',
        type: 'narration',
        text: '1990年...お父さんとお母さんがまだ若い頃の時代に来てしまった。',
        background: 'https://images.unsplash.com/photo-1449824913935-59a10b8d2000?w=1920&h=1080&fit=crop', // 1990年代風の街並み
        nextSceneId: 'young_parents'
      },
      {
        id: 'young_parents',
        type: 'dialogue',
        speaker: characters.find(c => c.id === 'mother'),
        text: '今日は素敵な日ね。将来は素敵な家を建てて、家族みんなで幸せに暮らしましょう。',
        background: 'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=1920&h=1080&fit=crop', // 美しい公園
        characterImage: 'https://images.unsplash.com/photo-1494790108755-2616c9f0e8b0?w=300&h=400&fit=crop', // 若い女性（母親）
        nextSceneId: 'investigate_past'
      },
      {
        id: 'investigate_past',
        type: 'choice',
        text: '過去で何を調べますか？',
        background: 'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=1920&h=1080&fit=crop', // 美しい公園
        choices: [
          {
            id: 'business_history',
            text: 'お父さんの会社の歴史を調べる',
            nextSceneId: 'discover_business_secret'
          },
          {
            id: 'family_history',
            text: '家族の歴史を詳しく知る',
            nextSceneId: 'family_secret'
          },
          {
            id: 'return_present',
            text: '現在に戻る',
            nextSceneId: 'return_to_present'
          }
        ]
      },
      {
        id: 'discover_business_secret',
        type: 'narration',
        text: '過去の調査で、お父さんの会社が失敗した本当の理由を発見した。重要な契約書が紛失していたのだ！',
        background: 'https://images.unsplash.com/photo-1568992687947-868a62a9f521?w=1920&h=1080&fit=crop', // オフィス・書類
        nextSceneId: 'find_solution'
      },
      {
        id: 'family_secret',
        type: 'narration', 
        text: '家族の歴史を調べていると、祖母が残した重要な遺産の存在を知った。それは家を救う鍵になるかもしれない。',
        background: 'https://images.unsplash.com/photo-1481026469463-66327c86e544?w=1920&h=1080&fit=crop', // 古い家族写真
        nextSceneId: 'find_solution'
      },
      {
        id: 'find_solution',
        type: 'dialogue',
        speaker: characters.find(c => c.id === 'protagonist'),
        text: '分かった！過去で得た情報を使って、現在で家族を救う方法が見つかったわ！',
        background: 'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=1920&h=1080&fit=crop', // 公園
        characterImage: 'https://images.unsplash.com/photo-1489424731084-a5d8b219a5bb?w=300&h=400&fit=crop', // 希望に満ちた表情
        nextSceneId: 'return_to_present'
      },
      {
        id: 'return_to_present',
        type: 'timeTravel',
        text: '現在に戻って、家族を救おう！新しい情報を持って、きっと状況を変えられる！',
        background: 'https://images.unsplash.com/photo-1419242902214-272b3f66ee7a?w=1920&h=1080&fit=crop', // 時空の渦
        nextSceneId: 'final_choice'
      },
      {
        id: 'final_choice',
        type: 'choice',
        text: '現在に戻りました。どのように行動しますか？',
        background: 'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?w=1920&h=1080&fit=crop', // リビングルーム
        choices: [
          {
            id: 'use_past_info',
            text: '過去で得た情報を活用する',
            nextSceneId: 'happy_ending'
          },
          {
            id: 'tell_family',
            text: '家族にタイムトラベルの真実を話す',
            nextSceneId: 'truth_ending'
          }
        ]
      },
      {
        id: 'happy_ending',
        type: 'narration',
        text: '過去で得た情報のおかげで、家族の危機を救うことができた。実家は守られ、みんなで幸せに暮らすことができるようになった。',
        background: 'https://images.unsplash.com/photo-1449824913935-59a10b8d2000?w=1920&h=1080&fit=crop', // 幸せな家族の場面
        nextSceneId: 'credits'
      },
      {
        id: 'truth_ending',
        type: 'narration',
        text: '家族にタイムトラベルの体験を話すと、最初は信じてもらえなかったが、やがて理解してくれた。みんなで力を合わせて新しい解決策を見つけることができた。',
        background: 'https://images.unsplash.com/photo-1511895426328-dc8714191300?w=1920&h=1080&fit=crop', // 家族団らん
        nextSceneId: 'credits'
      },
      {
        id: 'credits',
        type: 'narration',
        text: 'おしまい\n\nタイムトラベル少女 〜家族を救う時の旅〜\n\nプレイしていただき、ありがとうございました！',
        background: 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=1920&h=1080&fit=crop', // 美しい夕日
        nextSceneId: 'opening'
      }
    ]
  }
];

export const gameData: NovelGameData = {
  title: 'タイムトラベル少女 〜家族を救う時の旅〜',
  characters,
  timelines,
  startingScene: 'opening',
  startingTimeline: 'present'
};
