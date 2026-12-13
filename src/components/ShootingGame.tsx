'use client';

import { useRef, useEffect, useCallback } from 'react';

const W = 640;
const H = 480;
const FOCAL = 300;
const GROUND_Y = 120;
const MAX_Z = 1200;

interface Vec3 { x: number; y: number; z: number }
interface Projected { sx: number; sy: number; scale: number }

function project(x: number, y: number, z: number): Projected {
  const scale = FOCAL / (FOCAL + z);
  return { sx: W / 2 + x * scale, sy: H / 2 + y * scale, scale };
}

interface Star3D extends Vec3 { speed: number; size: number }
interface Bullet3D extends Vec3 { speed: number; r: number }
interface EnemyBullet3D extends Vec3 { dx: number; dy: number; dz: number; r: number }
interface Particle3D extends Vec3 { dx: number; dy: number; dz: number; life: number; maxLife: number; color: string; size: number }
interface Item3D extends Vec3 { type: 'P' | 'B' | 'S'; life: number; dz: number }

interface Enemy3D extends Vec3 {
  hp: number; maxHp: number; r: number;
  type: 'straight' | 'weave' | 'dive' | 'spiral' | 'formation' | 'turret' | 'split' | 'boss';
  timer: number; score: number;
  vx: number; vy: number; vz: number;
  anchorX: number; anchorY: number;
  shootTimer: number;
  bossPhase?: number;
  spiralAngle?: number;
  diveReady?: boolean;
}

interface WaveEntry { time: number; type: Enemy3D['type']; x: number; y: number; count?: number; spacing?: number }

type GameState = 'title' | 'playing' | 'stageClear' | 'gameOver' | 'allClear';

const STAGE_WAVES: WaveEntry[][] = [
  [
    { time: 60, type: 'straight', x: -80, y: -40 },
    { time: 80, type: 'straight', x: 80, y: -40 },
    { time: 100, type: 'straight', x: 0, y: -60 },
    { time: 200, type: 'weave', x: -100, y: -30 },
    { time: 230, type: 'weave', x: 100, y: -30 },
    { time: 350, type: 'straight', x: -120, y: -20 },
    { time: 365, type: 'straight', x: -40, y: -50 },
    { time: 380, type: 'straight', x: 40, y: -50 },
    { time: 395, type: 'straight', x: 120, y: -20 },
    { time: 500, type: 'formation', x: 0, y: -40, count: 5, spacing: 60 },
    { time: 650, type: 'weave', x: -80, y: -60 },
    { time: 670, type: 'weave', x: 80, y: -60 },
    { time: 750, type: 'straight', x: -60, y: -30 },
    { time: 760, type: 'straight', x: 0, y: -30 },
    { time: 770, type: 'straight', x: 60, y: -30 },
    { time: 880, type: 'formation', x: 0, y: -50, count: 5, spacing: 55 },
  ],
  [
    { time: 60, type: 'dive', x: -80, y: -100 },
    { time: 80, type: 'dive', x: 80, y: -100 },
    { time: 160, type: 'spiral', x: 0, y: -40 },
    { time: 250, type: 'straight', x: -100, y: -30 },
    { time: 265, type: 'straight', x: 0, y: -30 },
    { time: 280, type: 'straight', x: 100, y: -30 },
    { time: 380, type: 'dive', x: -60, y: -120 },
    { time: 400, type: 'dive', x: 60, y: -120 },
    { time: 480, type: 'spiral', x: -80, y: -40 },
    { time: 500, type: 'spiral', x: 80, y: -40 },
    { time: 600, type: 'formation', x: 0, y: -50, count: 5, spacing: 50 },
    { time: 720, type: 'weave', x: -100, y: -40 },
    { time: 740, type: 'dive', x: 100, y: -80 },
    { time: 820, type: 'spiral', x: 0, y: -50 },
    { time: 880, type: 'straight', x: -80, y: -30 },
    { time: 890, type: 'straight', x: 80, y: -30 },
  ],
  [
    { time: 60, type: 'turret', x: -100, y: GROUND_Y - 15 },
    { time: 80, type: 'turret', x: 100, y: GROUND_Y - 15 },
    { time: 160, type: 'formation', x: 0, y: -50, count: 7, spacing: 45 },
    { time: 300, type: 'turret', x: -50, y: GROUND_Y - 15 },
    { time: 320, type: 'turret', x: 50, y: GROUND_Y - 15 },
    { time: 400, type: 'weave', x: -80, y: -40 },
    { time: 420, type: 'weave', x: 80, y: -40 },
    { time: 500, type: 'formation', x: 0, y: -40, count: 5, spacing: 55 },
    { time: 600, type: 'turret', x: -120, y: GROUND_Y - 15 },
    { time: 610, type: 'dive', x: 0, y: -100 },
    { time: 620, type: 'turret', x: 120, y: GROUND_Y - 15 },
    { time: 750, type: 'spiral', x: -60, y: -50 },
    { time: 770, type: 'spiral', x: 60, y: -50 },
    { time: 850, type: 'formation', x: 0, y: -45, count: 7, spacing: 40 },
  ],
  [
    { time: 60, type: 'split', x: -60, y: -40 },
    { time: 80, type: 'split', x: 60, y: -40 },
    { time: 180, type: 'turret', x: 0, y: GROUND_Y - 15 },
    { time: 200, type: 'dive', x: -100, y: -100 },
    { time: 220, type: 'dive', x: 100, y: -100 },
    { time: 320, type: 'split', x: 0, y: -50 },
    { time: 340, type: 'spiral', x: -80, y: -40 },
    { time: 360, type: 'spiral', x: 80, y: -40 },
    { time: 450, type: 'formation', x: 0, y: -40, count: 7, spacing: 40 },
    { time: 550, type: 'turret', x: -80, y: GROUND_Y - 15 },
    { time: 560, type: 'turret', x: 80, y: GROUND_Y - 15 },
    { time: 570, type: 'split', x: 0, y: -60 },
    { time: 660, type: 'dive', x: -50, y: -120 },
    { time: 670, type: 'dive', x: 50, y: -120 },
    { time: 700, type: 'split', x: -100, y: -40 },
    { time: 710, type: 'split', x: 100, y: -40 },
    { time: 800, type: 'formation', x: 0, y: -50, count: 5, spacing: 55 },
  ],
  [
    { time: 60, type: 'straight', x: -80, y: -40 },
    { time: 70, type: 'straight', x: 0, y: -40 },
    { time: 80, type: 'straight', x: 80, y: -40 },
    { time: 180, type: 'dive', x: -60, y: -100 },
    { time: 200, type: 'dive', x: 60, y: -100 },
    { time: 300, type: 'split', x: 0, y: -50 },
    { time: 350, type: 'turret', x: -100, y: GROUND_Y - 15 },
    { time: 360, type: 'turret', x: 100, y: GROUND_Y - 15 },
    { time: 550, type: 'boss', x: 0, y: -60 },
  ],
];

function spawnEnemy(type: Enemy3D['type'], x: number, y: number): Enemy3D {
  const base: Enemy3D = {
    x, y, z: MAX_Z, hp: 2, maxHp: 2, r: 20, type, timer: 0, score: 100,
    vx: 0, vy: 0, vz: -4, anchorX: x, anchorY: y, shootTimer: 0,
  };
  switch (type) {
    case 'straight': return { ...base, hp: 2, maxHp: 2, vz: -5 };
    case 'weave': return { ...base, hp: 3, maxHp: 3, vz: -4, score: 150 };
    case 'dive': return { ...base, hp: 3, maxHp: 3, vz: -3, score: 200, diveReady: false };
    case 'spiral': return { ...base, hp: 4, maxHp: 4, vz: -3.5, score: 250, spiralAngle: 0 };
    case 'formation': return { ...base, hp: 2, maxHp: 2, vz: -4.5, score: 100 };
    case 'turret': return { ...base, hp: 5, maxHp: 5, r: 25, vz: -3, score: 350, shootTimer: 90 };
    case 'split': return { ...base, hp: 5, maxHp: 5, r: 28, vz: -3.5, score: 300 };
    case 'boss': return { ...base, hp: 250, maxHp: 250, r: 80, vz: -2, score: 10000, shootTimer: 0, bossPhase: 1 };
    default: return base;
  }
}

function spawnParticles3D(pos: Vec3, count: number, color: string, particles: Particle3D[]) {
  for (let i = 0; i < count; i++) {
    const angle1 = Math.random() * Math.PI * 2;
    const angle2 = Math.random() * Math.PI - Math.PI / 2;
    const speed = Math.random() * 5 + 2;
    particles.push({
      x: pos.x, y: pos.y, z: pos.z,
      dx: Math.cos(angle1) * Math.cos(angle2) * speed,
      dy: Math.sin(angle2) * speed,
      dz: Math.sin(angle1) * Math.cos(angle2) * speed,
      life: 25 + Math.random() * 20,
      maxLife: 45,
      color,
      size: Math.random() * 4 + 1,
    });
  }
}

function dist3D(a: Vec3, b: Vec3) {
  return Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2);
}

function initGame() {
  const stars: Star3D[] = [];
  for (let i = 0; i < 150; i++) {
    stars.push({
      x: (Math.random() - 0.5) * 800,
      y: (Math.random() - 0.5) * 600,
      z: Math.random() * MAX_Z,
      speed: Math.random() * 6 + 4,
      size: Math.random() * 2 + 1,
    });
  }

  return {
    state: 'title' as GameState,
    player: { x: 0, y: 30, z: 0, r: 15, speed: 4, power: 0, bombs: 3, lives: 3, invincible: 0, shootCooldown: 0, roll: 0 },
    bullets: [] as Bullet3D[],
    enemies: [] as Enemy3D[],
    enemyBullets: [] as EnemyBullet3D[],
    particles: [] as Particle3D[],
    items: [] as Item3D[],
    stars,
    score: 0,
    combo: 0,
    comboTimer: 0,
    comboMultiplier: 1,
    stage: 1,
    stageTimer: 0,
    stageTextTimer: 0,
    warningTimer: 0,
    bombEffect: 0,
    waveIndex: 0,
    bossDefeated: false,
    stageClearTimer: 0,
    gameOverTimer: 0,
    hiScore: 0,
    shake: 0,
    groundOffset: 0,
  };
}

type GameData = ReturnType<typeof initGame>;

export default function ShootingGame() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gameRef = useRef<GameData | null>(null);
  const keysRef = useRef<Set<string>>(new Set());
  const rafRef = useRef<number>(0);

  const update = useCallback((g: GameData) => {
    const keys = keysRef.current;

    if (g.state === 'title') {
      if (keys.has('z') || keys.has('Z') || keys.has('Enter')) {
        Object.assign(g, initGame());
        g.state = 'playing';
        g.stageTextTimer = 120;
      }
      g.stars.forEach(s => { s.z -= s.speed; if (s.z < -FOCAL) { s.z = MAX_Z; s.x = (Math.random() - 0.5) * 800; s.y = (Math.random() - 0.5) * 600; } });
      g.groundOffset = (g.groundOffset + 5) % 100;
      return;
    }

    if (g.state === 'stageClear') {
      g.stageClearTimer++;
      g.stars.forEach(s => { s.z -= s.speed; if (s.z < -FOCAL) { s.z = MAX_Z; s.x = (Math.random() - 0.5) * 800; s.y = (Math.random() - 0.5) * 600; } });
      g.groundOffset = (g.groundOffset + 5) % 100;
      if (g.stageClearTimer > 180) {
        if (g.stage >= 5) {
          g.state = 'allClear';
          g.gameOverTimer = 0;
        } else {
          g.stage++;
          g.waveIndex = 0;
          g.stageTimer = 0;
          g.stageTextTimer = 120;
          g.bossDefeated = false;
          g.enemies = [];
          g.enemyBullets = [];
          g.items = [];
          g.state = 'playing';
        }
      }
      return;
    }

    if (g.state === 'gameOver' || g.state === 'allClear') {
      g.gameOverTimer++;
      g.stars.forEach(s => { s.z -= s.speed; if (s.z < -FOCAL) { s.z = MAX_Z; s.x = (Math.random() - 0.5) * 800; s.y = (Math.random() - 0.5) * 600; } });
      g.particles = g.particles.filter(p => { p.x += p.dx; p.y += p.dy; p.z += p.dz; p.life--; return p.life > 0; });
      if (g.gameOverTimer > 120 && (keys.has('z') || keys.has('Z') || keys.has('Enter'))) {
        Object.assign(g, initGame());
        g.state = 'title';
      }
      return;
    }

    const p = g.player;
    if (g.stageTextTimer > 0) g.stageTextTimer--;
    if (g.shake > 0) g.shake--;

    let dx = 0, dy = 0;
    if (keys.has('ArrowLeft') || keys.has('a') || keys.has('A')) dx -= 1;
    if (keys.has('ArrowRight') || keys.has('d') || keys.has('D')) dx += 1;
    if (keys.has('ArrowUp') || keys.has('w') || keys.has('W')) dy -= 1;
    if (keys.has('ArrowDown') || keys.has('s') || keys.has('S')) dy += 1;
    if (dx !== 0 && dy !== 0) { dx *= 0.707; dy *= 0.707; }
    p.x = Math.max(-180, Math.min(180, p.x + dx * p.speed));
    p.y = Math.max(-120, Math.min(GROUND_Y - 10, p.y + dy * p.speed));

    const targetRoll = -dx * 0.4;
    p.roll += (targetRoll - p.roll) * 0.15;

    if (p.shootCooldown > 0) p.shootCooldown--;
    if ((keys.has('z') || keys.has('Z')) && p.shootCooldown <= 0) {
      p.shootCooldown = 6;
      g.bullets.push({ x: p.x, y: p.y, z: 30, speed: 18, r: 5 });
      if (p.power >= 1) {
        g.bullets.push({ x: p.x - 15, y: p.y, z: 30, speed: 18, r: 4 });
        g.bullets.push({ x: p.x + 15, y: p.y, z: 30, speed: 18, r: 4 });
      }
      if (p.power >= 2) {
        g.bullets.push({ x: p.x - 25, y: p.y + 5, z: 25, speed: 17, r: 4 });
        g.bullets.push({ x: p.x + 25, y: p.y + 5, z: 25, speed: 17, r: 4 });
      }
      if (p.power >= 3) {
        g.bullets.push({ x: p.x - 10, y: p.y - 8, z: 35, speed: 19, r: 5 });
        g.bullets.push({ x: p.x + 10, y: p.y - 8, z: 35, speed: 19, r: 5 });
      }
    }

    if ((keys.has('x') || keys.has('X')) && p.bombs > 0 && g.bombEffect <= 0) {
      p.bombs--;
      g.bombEffect = 60;
      p.invincible = Math.max(p.invincible, 90);
      g.enemyBullets = [];
      g.enemies.forEach(e => { e.hp -= e.type === 'boss' ? 30 : 10; });
    }

    if (g.bombEffect > 0) g.bombEffect--;
    if (p.invincible > 0) p.invincible--;

    g.bullets = g.bullets.filter(b => { b.z += b.speed; return b.z < MAX_Z + 100; });

    g.stars.forEach(s => { s.z -= s.speed; if (s.z < -FOCAL) { s.z = MAX_Z; s.x = (Math.random() - 0.5) * 800; s.y = (Math.random() - 0.5) * 600; } });
    g.groundOffset = (g.groundOffset + 5) % 100;

    if (g.comboTimer > 0) {
      g.comboTimer--;
      if (g.comboTimer <= 0) { g.combo = 0; g.comboMultiplier = 1; }
    }

    g.stageTimer++;
    const waves = STAGE_WAVES[g.stage - 1];
    while (g.waveIndex < waves.length && g.stageTimer >= waves[g.waveIndex].time) {
      const w = waves[g.waveIndex];
      if (w.type === 'formation' && w.count) {
        for (let i = 0; i < w.count; i++) {
          const e = spawnEnemy('formation', w.x + (i - (w.count - 1) / 2) * (w.spacing || 50), w.y);
          e.z = MAX_Z + i * 40;
          g.enemies.push(e);
        }
      } else if (w.type === 'boss') {
        g.warningTimer = 120;
        const boss = spawnEnemy('boss', 0, -50);
        boss.z = MAX_Z + 200;
        g.enemies.push(boss);
      } else {
        g.enemies.push(spawnEnemy(w.type, w.x, w.y));
      }
      g.waveIndex++;
    }

    if (g.warningTimer > 0) g.warningTimer--;

    g.enemies = g.enemies.filter(e => {
      e.timer++;

      switch (e.type) {
        case 'straight':
        case 'formation':
          e.z += e.vz;
          break;
        case 'weave':
          e.z += e.vz;
          e.x = e.anchorX + Math.sin(e.timer * 0.06) * 100;
          break;
        case 'dive':
          if (!e.diveReady && e.z > 600) {
            e.z += e.vz;
          } else if (!e.diveReady) {
            e.diveReady = true;
            e.vz = 0;
            e.timer = 0;
          } else if (e.timer > 40) {
            e.z -= 8;
            e.y += 3;
          }
          break;
        case 'spiral':
          e.z += e.vz;
          e.spiralAngle = (e.spiralAngle || 0) + 0.06;
          e.x = e.anchorX + Math.cos(e.spiralAngle) * 80;
          e.y = e.anchorY + Math.sin(e.spiralAngle) * 50;
          break;
        case 'turret':
          if (e.z > 400) e.z += e.vz;
          else e.vz = 0;
          e.y = GROUND_Y - 15;
          e.shootTimer--;
          if (e.shootTimer <= 0) {
            e.shootTimer = 70;
            const dxb = p.x - e.x;
            const dyb = p.y - e.y;
            const dzb = -e.z;
            const len = Math.sqrt(dxb * dxb + dyb * dyb + dzb * dzb) || 1;
            g.enemyBullets.push({ x: e.x, y: e.y, z: e.z, dx: dxb / len * 5, dy: dyb / len * 5, dz: dzb / len * 5, r: 6 });
          }
          break;
        case 'split':
          e.z += e.vz;
          e.x += Math.sin(e.timer * 0.04) * 2;
          break;
        case 'boss':
          if (e.z > 500) {
            e.z += e.vz;
          } else {
            e.vz = 0;
            e.x = Math.sin(e.timer * 0.015) * 100;
            const hpRatio = e.hp / e.maxHp;
            if (hpRatio > 0.6) e.bossPhase = 1;
            else if (hpRatio > 0.3) e.bossPhase = 2;
            else e.bossPhase = 3;

            e.shootTimer++;
            if (e.bossPhase === 1 && e.shootTimer % 25 === 0) {
              for (let i = -3; i <= 3; i++) {
                const angle = i * 0.15;
                g.enemyBullets.push({ x: e.x, y: e.y, z: e.z, dx: Math.sin(angle) * 4, dy: 1, dz: -5, r: 7 });
              }
            }
            if (e.bossPhase === 2) {
              if (e.shootTimer % 18 === 0) {
                const dxb = p.x - e.x, dyb = p.y - e.y, dzb = -e.z;
                const len = Math.sqrt(dxb * dxb + dyb * dyb + dzb * dzb) || 1;
                g.enemyBullets.push({ x: e.x, y: e.y, z: e.z, dx: dxb / len * 6, dy: dyb / len * 6, dz: dzb / len * 6, r: 7 });
              }
              if (e.shootTimer % 50 === 0) {
                for (let i = -1; i <= 1; i++) {
                  g.enemyBullets.push({ x: e.x + i * 40, y: e.y, z: e.z, dx: 0, dy: 2, dz: -7, r: 10 });
                }
              }
            }
            if (e.bossPhase === 3) {
              if (e.shootTimer % 12 === 0) {
                const baseAngle = e.shootTimer * 0.08;
                for (let i = 0; i < 8; i++) {
                  const a = baseAngle + (Math.PI * 2 / 8) * i;
                  g.enemyBullets.push({ x: e.x, y: e.y, z: e.z, dx: Math.cos(a) * 3, dy: Math.sin(a) * 3, dz: -5, r: 5 });
                }
              }
              if (e.shootTimer % 90 < 25) {
                e.z -= 2;
              } else if (e.z < 500) {
                e.z += 1;
              }
            }
          }
          break;
      }

      for (let i = g.bullets.length - 1; i >= 0; i--) {
        const b = g.bullets[i];
        const hitDist = e.type === 'boss' ? e.r + b.r + 20 : e.r + b.r;
        if (dist3D(b, e) < hitDist) {
          g.bullets.splice(i, 1);
          e.hp--;
          spawnParticles3D(e, 3, '#ffaa00', g.particles);
          if (e.hp <= 0) {
            spawnParticles3D(e, e.type === 'boss' ? 60 : 18, e.type === 'boss' ? '#ff4400' : '#ff8800', g.particles);
            spawnParticles3D(e, e.type === 'boss' ? 40 : 8, '#ffff00', g.particles);

            g.combo++;
            g.comboTimer = 120;
            g.comboMultiplier = Math.min(10, 1 + Math.floor(g.combo / 3));
            g.score += e.score * g.comboMultiplier;
            g.hiScore = Math.max(g.hiScore, g.score);

            if (e.type === 'split') {
              for (let si = -1; si <= 1; si += 2) {
                const child = spawnEnemy('straight', e.x + si * 20, e.y);
                child.z = e.z;
                child.r = 14;
                child.hp = 1;
                child.maxHp = 1;
                child.vz = -5;
                child.score = 50;
                g.enemies.push(child);
              }
            }

            if (e.type === 'boss') {
              g.bossDefeated = true;
              g.enemyBullets = [];
              for (let j = 0; j < 8; j++) {
                setTimeout(() => {
                  spawnParticles3D(
                    { x: e.x + (Math.random() - 0.5) * 100, y: e.y + (Math.random() - 0.5) * 80, z: e.z + (Math.random() - 0.5) * 60 },
                    25, '#ff2200', g.particles
                  );
                }, j * 150);
              }
            }

            if (Math.random() < 0.15 && e.type !== 'boss') {
              const types: Item3D['type'][] = ['P', 'P', 'P', 'B', 'S', 'S'];
              g.items.push({ x: e.x, y: e.y, z: e.z, type: types[Math.floor(Math.random() * types.length)], life: 300, dz: -3 });
            }
            if (e.type === 'boss') {
              for (let j = 0; j < 5; j++) {
                g.items.push({ x: e.x + (Math.random() - 0.5) * 80, y: e.y + (Math.random() - 0.5) * 50, z: e.z, type: 'S', life: 600, dz: -3 });
              }
            }

            return false;
          }
        }
      }

      return e.z > -FOCAL && e.z < MAX_Z + 300;
    });

    g.enemyBullets = g.enemyBullets.filter(b => {
      b.x += b.dx;
      b.y += b.dy;
      b.z += b.dz;
      if (b.z < -FOCAL || b.z > MAX_Z) return false;

      if (p.invincible <= 0) {
        const playerPos = { x: p.x, y: p.y, z: 0 };
        if (dist3D(b, playerPos) < p.r + b.r) {
          p.lives--;
          p.invincible = 120;
          p.power = Math.max(0, p.power - 1);
          g.shake = 15;
          spawnParticles3D(playerPos, 20, '#00aaff', g.particles);
          if (p.lives <= 0) {
            g.state = 'gameOver';
            g.gameOverTimer = 0;
            g.hiScore = Math.max(g.hiScore, g.score);
          }
          return false;
        }
      }
      return true;
    });

    if (p.invincible <= 0) {
      for (const e of g.enemies) {
        const playerPos = { x: p.x, y: p.y, z: 0 };
        if (e.z < 60 && dist3D(e, playerPos) < p.r + e.r) {
          p.lives--;
          p.invincible = 120;
          p.power = Math.max(0, p.power - 1);
          g.shake = 15;
          spawnParticles3D(playerPos, 20, '#00aaff', g.particles);
          if (p.lives <= 0) {
            g.state = 'gameOver';
            g.gameOverTimer = 0;
            g.hiScore = Math.max(g.hiScore, g.score);
          }
          break;
        }
      }
    }

    g.items = g.items.filter(item => {
      item.z += item.dz;
      item.life--;
      const playerPos = { x: p.x, y: p.y, z: 0 };
      if (dist3D(item, playerPos) < p.r + 20) {
        switch (item.type) {
          case 'P': p.power = Math.min(3, p.power + 1); break;
          case 'B': p.bombs = Math.min(3, p.bombs + 1); break;
          case 'S': g.score += 500 * g.comboMultiplier; break;
        }
        return false;
      }
      return item.life > 0 && item.z > -FOCAL;
    });

    g.particles = g.particles.filter(pa => {
      pa.x += pa.dx; pa.y += pa.dy; pa.z += pa.dz;
      pa.dx *= 0.96; pa.dy *= 0.96; pa.dz *= 0.96;
      pa.life--;
      return pa.life > 0 && pa.z > -FOCAL;
    });

    const allWavesSpawned = g.waveIndex >= waves.length;
    if (allWavesSpawned && g.enemies.length === 0) {
      if ((g.stage === 5 && g.bossDefeated) || g.stage !== 5) {
        g.state = 'stageClear';
        g.stageClearTimer = 0;
      }
    }
  }, []);

  const draw = useCallback((ctx: CanvasRenderingContext2D, g: GameData) => {
    const shakeX = g.shake > 0 ? (Math.random() - 0.5) * g.shake : 0;
    const shakeY = g.shake > 0 ? (Math.random() - 0.5) * g.shake : 0;
    ctx.save();
    ctx.translate(shakeX, shakeY);

    const bgColors: Record<number, [string, string]> = {
      1: ['#020818', '#040420'],
      2: ['#0a0505', '#050202'],
      3: ['#080208', '#040104'],
      4: ['#060208', '#030104'],
      5: ['#0a0802', '#050401'],
    };
    const [c1, c2] = bgColors[g.stage] || bgColors[1];
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, c1);
    grad.addColorStop(1, c2);
    ctx.fillStyle = grad;
    ctx.fillRect(-10, -10, W + 20, H + 20);

    // Stars
    g.stars.forEach(s => {
      if (s.z <= 0) return;
      const p = project(s.x, s.y, s.z);
      if (p.sx < 0 || p.sx > W || p.sy < 0 || p.sy > H) return;
      const alpha = Math.min(1, p.scale * 2);
      ctx.fillStyle = `rgba(255,255,255,${alpha})`;
      const sz = s.size * p.scale * 2;
      ctx.fillRect(p.sx - sz / 2, p.sy - sz / 2, sz, sz);
    });

    // Ground grid
    const gridColors: Record<number, string> = {
      1: '#0044aa', 2: '#884400', 3: '#aa2222', 4: '#6622aa', 5: '#aa8800',
    };
    const gridColor = gridColors[g.stage] || '#0044aa';
    ctx.strokeStyle = gridColor;
    ctx.lineWidth = 1;

    // Horizontal grid lines
    for (let z = (g.groundOffset % 100); z < MAX_Z; z += 100) {
      if (z <= 0) continue;
      const left = project(-400, GROUND_Y, z);
      const right = project(400, GROUND_Y, z);
      const alpha = Math.max(0, 1 - z / MAX_Z);
      ctx.globalAlpha = alpha * 0.5;
      ctx.beginPath();
      ctx.moveTo(left.sx, left.sy);
      ctx.lineTo(right.sx, right.sy);
      ctx.stroke();
    }

    // Vertical grid lines
    ctx.globalAlpha = 0.4;
    for (let x = -400; x <= 400; x += 80) {
      const near = project(x, GROUND_Y, 10);
      const far = project(x, GROUND_Y, MAX_Z);
      ctx.beginPath();
      ctx.moveTo(near.sx, near.sy);
      ctx.lineTo(far.sx, far.sy);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Bomb effect
    if (g.bombEffect > 0) {
      const bf = g.bombEffect / 60;
      ctx.fillStyle = `rgba(255,255,200,${bf * 0.3})`;
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = `rgba(255,255,100,${bf})`;
      ctx.lineWidth = 3;
      const pp = project(g.player.x, g.player.y, 0);
      ctx.beginPath();
      ctx.arc(pp.sx, pp.sy, (60 - g.bombEffect) * 6, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (g.state === 'title') {
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 52px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('STAR BLAZE', W / 2, H / 3);
      ctx.font = 'bold 20px monospace';
      ctx.fillStyle = '#88aaff';
      ctx.fillText('3D ASSAULT', W / 2, H / 3 + 35);
      ctx.font = '15px monospace';
      ctx.fillStyle = '#aaa';
      ctx.fillText('Arrow Keys / WASD - Move', W / 2, H / 2 + 10);
      ctx.fillText('Z - Shoot  |  X - Bomb', W / 2, H / 2 + 35);
      ctx.font = '18px monospace';
      ctx.fillStyle = Math.floor(Date.now() / 500) % 2 ? '#fff' : '#666';
      ctx.fillText('PRESS Z OR ENTER TO START', W / 2, H * 0.75);
      ctx.restore();
      return;
    }

    // Collect all drawable objects and sort by z (far to near)
    type Drawable = { z: number; draw: () => void };
    const drawables: Drawable[] = [];

    // Items
    g.items.forEach(item => {
      if (item.z <= 0) return;
      const flash = item.life < 60 && Math.floor(item.life / 4) % 2;
      if (flash) return;
      drawables.push({ z: item.z, draw: () => {
        const p = project(item.x, item.y, item.z);
        const sz = 12 * p.scale;
        const colors = { P: '#ff4444', B: '#4444ff', S: '#ffff44' };
        ctx.fillStyle = colors[item.type];
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2 * p.scale;
        ctx.beginPath();
        ctx.arc(p.sx, p.sy, sz, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fff';
        ctx.font = `bold ${Math.max(8, 14 * p.scale)}px monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(item.type, p.sx, p.sy);
      }});
    });

    // Player bullets
    g.bullets.forEach(b => {
      if (b.z <= 0) return;
      drawables.push({ z: b.z, draw: () => {
        const p = project(b.x, b.y, b.z);
        const sz = b.r * p.scale * 2;
        ctx.fillStyle = '#00ffcc';
        ctx.beginPath();
        ctx.arc(p.sx, p.sy, sz, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#aaffee';
        ctx.beginPath();
        ctx.arc(p.sx, p.sy, sz * 0.5, 0, Math.PI * 2);
        ctx.fill();
        // Laser trail
        const p2 = project(b.x, b.y, b.z - 15);
        ctx.strokeStyle = 'rgba(0,255,200,0.4)';
        ctx.lineWidth = sz * 0.8;
        ctx.beginPath();
        ctx.moveTo(p.sx, p.sy);
        ctx.lineTo(p2.sx, p2.sy);
        ctx.stroke();
      }});
    });

    // Enemy bullets
    g.enemyBullets.forEach(b => {
      if (b.z <= 0) return;
      drawables.push({ z: b.z, draw: () => {
        const p = project(b.x, b.y, b.z);
        const sz = b.r * p.scale * 2;
        ctx.fillStyle = '#ff5555';
        ctx.beginPath();
        ctx.arc(p.sx, p.sy, Math.max(2, sz), 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffaaaa';
        ctx.beginPath();
        ctx.arc(p.sx, p.sy, Math.max(1, sz * 0.5), 0, Math.PI * 2);
        ctx.fill();
      }});
    });

    // Enemies
    g.enemies.forEach(e => {
      if (e.z <= 0) return;
      drawables.push({ z: e.z, draw: () => {
        const p = project(e.x, e.y, e.z);
        const s = p.scale;

        if (e.type === 'boss') {
          const hpRatio = e.hp / e.maxHp;
          const bodyColor = hpRatio > 0.6 ? '#884488' : hpRatio > 0.3 ? '#aa4444' : '#cc2222';
          const bossR = e.r * s;

          ctx.fillStyle = bodyColor;
          ctx.beginPath();
          ctx.moveTo(p.sx, p.sy - bossR);
          ctx.lineTo(p.sx - bossR * 1.2, p.sy + bossR * 0.3);
          ctx.lineTo(p.sx - bossR * 0.7, p.sy + bossR);
          ctx.lineTo(p.sx + bossR * 0.7, p.sy + bossR);
          ctx.lineTo(p.sx + bossR * 1.2, p.sy + bossR * 0.3);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#ff88ff';
          ctx.lineWidth = 2 * s;
          ctx.stroke();

          ctx.fillStyle = '#664466';
          ctx.beginPath();
          ctx.moveTo(p.sx - bossR * 0.9, p.sy);
          ctx.lineTo(p.sx - bossR * 1.8, p.sy - bossR * 0.4);
          ctx.lineTo(p.sx - bossR * 1.5, p.sy + bossR * 0.4);
          ctx.closePath();
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(p.sx + bossR * 0.9, p.sy);
          ctx.lineTo(p.sx + bossR * 1.8, p.sy - bossR * 0.4);
          ctx.lineTo(p.sx + bossR * 1.5, p.sy + bossR * 0.4);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = '#ff0000';
          ctx.beginPath();
          ctx.arc(p.sx, p.sy - bossR * 0.2, 10 * s, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fff';
          ctx.beginPath();
          ctx.arc(p.sx, p.sy - bossR * 0.2, 4 * s, 0, Math.PI * 2);
          ctx.fill();

          const barW = 120 * s;
          ctx.fillStyle = '#333';
          ctx.fillRect(p.sx - barW / 2, p.sy - bossR - 15 * s, barW, 8 * s);
          ctx.fillStyle = hpRatio > 0.3 ? '#44ff44' : '#ff4444';
          ctx.fillRect(p.sx - barW / 2, p.sy - bossR - 15 * s, barW * hpRatio, 8 * s);
        } else {
          const colors: Record<string, string> = {
            straight: '#44aa44', weave: '#4488cc', dive: '#cc8844',
            spiral: '#8844cc', formation: '#44aa44', split: '#aa4488', turret: '#888844',
          };
          ctx.fillStyle = colors[e.type] || '#888';
          const eR = e.r * s;

          ctx.beginPath();
          ctx.moveTo(p.sx, p.sy - eR);
          ctx.lineTo(p.sx - eR * 0.9, p.sy + eR * 0.6);
          ctx.lineTo(p.sx - eR * 0.3, p.sy + eR);
          ctx.lineTo(p.sx + eR * 0.3, p.sy + eR);
          ctx.lineTo(p.sx + eR * 0.9, p.sy + eR * 0.6);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = 'rgba(255,255,255,0.6)';
          ctx.lineWidth = Math.max(0.5, s);
          ctx.stroke();

          if (e.type === 'split') {
            ctx.fillStyle = '#ff88cc';
            ctx.beginPath();
            ctx.arc(p.sx, p.sy, 6 * s, 0, Math.PI * 2);
            ctx.fill();
          }
          if (e.type === 'turret') {
            ctx.fillStyle = '#ffff44';
            ctx.fillRect(p.sx - 3 * s, p.sy - eR - 4 * s, 6 * s, 10 * s);
          }
        }
      }});
    });

    // Particles
    g.particles.forEach(pa => {
      if (pa.z <= 0) return;
      drawables.push({ z: pa.z, draw: () => {
        const p = project(pa.x, pa.y, pa.z);
        const alpha = pa.life / pa.maxLife;
        ctx.globalAlpha = alpha;
        ctx.fillStyle = pa.color;
        const sz = pa.size * p.scale * 2;
        ctx.beginPath();
        ctx.arc(p.sx, p.sy, Math.max(0.5, sz), 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }});
    });

    // Sort far to near
    drawables.sort((a, b) => b.z - a.z);
    drawables.forEach(d => d.draw());

    // Player (always on top, z=0)
    if (g.state === 'playing') {
      const pl = g.player;
      if (pl.invincible <= 0 || Math.floor(pl.invincible / 3) % 2 === 0) {
        const pp = project(pl.x, pl.y, 10);
        ctx.save();
        ctx.translate(pp.sx, pp.sy);
        ctx.rotate(pl.roll);

        const sc = 1.8;
        // Engine glow
        ctx.fillStyle = '#ff6600';
        ctx.beginPath();
        ctx.moveTo(-5 * sc, 8 * sc);
        ctx.lineTo(0, (16 + Math.random() * 8) * sc);
        ctx.lineTo(5 * sc, 8 * sc);
        ctx.closePath();
        ctx.fill();

        // Ship body
        ctx.fillStyle = '#4488ff';
        ctx.beginPath();
        ctx.moveTo(0, -12 * sc);
        ctx.lineTo(-14 * sc, 6 * sc);
        ctx.lineTo(-10 * sc, 8 * sc);
        ctx.lineTo(0, 4 * sc);
        ctx.lineTo(10 * sc, 8 * sc);
        ctx.lineTo(14 * sc, 6 * sc);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#88bbff';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Wings
        ctx.fillStyle = '#3366cc';
        ctx.beginPath();
        ctx.moveTo(-8 * sc, 2 * sc);
        ctx.lineTo(-18 * sc, 6 * sc);
        ctx.lineTo(-12 * sc, 8 * sc);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(8 * sc, 2 * sc);
        ctx.lineTo(18 * sc, 6 * sc);
        ctx.lineTo(12 * sc, 8 * sc);
        ctx.closePath();
        ctx.fill();

        // Cockpit
        ctx.fillStyle = '#aaddff';
        ctx.beginPath();
        ctx.arc(0, -2 * sc, 4, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();

        // Reticle
        const ret = project(pl.x, pl.y, 200);
        ctx.strokeStyle = 'rgba(0,255,128,0.6)';
        ctx.lineWidth = 1.5;
        const retR = 18;
        ctx.beginPath();
        ctx.arc(ret.sx, ret.sy, retR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(ret.sx - retR - 5, ret.sy);
        ctx.lineTo(ret.sx - retR + 5, ret.sy);
        ctx.moveTo(ret.sx + retR - 5, ret.sy);
        ctx.lineTo(ret.sx + retR + 5, ret.sy);
        ctx.moveTo(ret.sx, ret.sy - retR - 5);
        ctx.lineTo(ret.sx, ret.sy - retR + 5);
        ctx.moveTo(ret.sx, ret.sy + retR - 5);
        ctx.lineTo(ret.sx, ret.sy + retR + 5);
        ctx.stroke();
      }
    }

    // HUD
    ctx.fillStyle = '#fff';
    ctx.font = '14px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`SCORE: ${g.score.toLocaleString()}`, 10, 24);
    ctx.fillText(`HI: ${g.hiScore.toLocaleString()}`, 10, 42);
    ctx.textAlign = 'right';
    ctx.fillText(`STAGE ${g.stage}`, W - 10, 24);
    ctx.fillText(`LIVES: ${'♥'.repeat(Math.max(0, g.player.lives))}`, W - 10, 42);
    ctx.fillText(`BOMB: ${'★'.repeat(Math.max(0, g.player.bombs))}`, W - 10, 60);

    const powerLabels = ['', 'TWIN', 'TRIPLE', 'FULL'];
    if (g.player.power > 0) {
      ctx.fillStyle = '#ffaa00';
      ctx.fillText(powerLabels[g.player.power], W - 10, 78);
    }

    if (g.combo > 1) {
      ctx.textAlign = 'center';
      ctx.font = 'bold 26px monospace';
      ctx.fillStyle = '#ffff00';
      ctx.fillText(`${g.combo} COMBO`, W / 2, 80);
      ctx.font = '16px monospace';
      ctx.fillStyle = '#ff8800';
      ctx.fillText(`x${g.comboMultiplier}`, W / 2, 102);
    }

    if (g.stageTextTimer > 0) {
      ctx.textAlign = 'center';
      const alpha = g.stageTextTimer > 90 ? (120 - g.stageTextTimer) / 30 : g.stageTextTimer > 30 ? 1 : g.stageTextTimer / 30;
      ctx.globalAlpha = alpha;
      ctx.font = 'bold 42px monospace';
      ctx.fillStyle = '#fff';
      ctx.fillText(`STAGE ${g.stage}`, W / 2, H / 2 - 20);
      const names = ['', 'DEEP SPACE', 'ASTEROID BELT', 'OUTER BASE', 'INNER BASE', 'FINAL BATTLE'];
      ctx.font = '18px monospace';
      ctx.fillStyle = '#aaa';
      ctx.fillText(names[g.stage], W / 2, H / 2 + 15);
      ctx.globalAlpha = 1;
    }

    if (g.warningTimer > 0) {
      ctx.textAlign = 'center';
      ctx.font = 'bold 48px monospace';
      ctx.fillStyle = Math.floor(g.warningTimer / 8) % 2 ? '#ff0000' : '#880000';
      ctx.fillText('WARNING', W / 2, H / 2 - 30);
      ctx.font = '16px monospace';
      ctx.fillStyle = '#ff4444';
      ctx.fillText('BOSS APPROACHING', W / 2, H / 2 + 10);
    }

    if (g.state === 'gameOver') {
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(-10, -10, W + 20, H + 20);
      ctx.textAlign = 'center';
      ctx.font = 'bold 48px monospace';
      ctx.fillStyle = '#ff4444';
      ctx.fillText('GAME OVER', W / 2, H / 3);
      ctx.font = '20px monospace';
      ctx.fillStyle = '#fff';
      ctx.fillText(`SCORE: ${g.score.toLocaleString()}`, W / 2, H / 2);
      ctx.fillText(`STAGE ${g.stage}`, W / 2, H / 2 + 35);
      if (g.gameOverTimer > 120) {
        ctx.font = '16px monospace';
        ctx.fillStyle = Math.floor(Date.now() / 500) % 2 ? '#fff' : '#888';
        ctx.fillText('PRESS Z TO CONTINUE', W / 2, H * 0.7);
      }
    }

    if (g.state === 'stageClear') {
      ctx.textAlign = 'center';
      ctx.font = 'bold 36px monospace';
      ctx.fillStyle = '#44ff44';
      ctx.fillText('STAGE CLEAR!', W / 2, H / 2 - 20);
      ctx.font = '18px monospace';
      ctx.fillStyle = '#fff';
      ctx.fillText(`SCORE: ${g.score.toLocaleString()}`, W / 2, H / 2 + 20);
    }

    if (g.state === 'allClear') {
      ctx.fillStyle = 'rgba(0,0,20,0.7)';
      ctx.fillRect(-10, -10, W + 20, H + 20);
      ctx.textAlign = 'center';
      ctx.font = 'bold 44px monospace';
      ctx.fillStyle = '#ffdd44';
      ctx.fillText('ALL CLEAR!', W / 2, H / 4);
      ctx.font = 'bold 26px monospace';
      ctx.fillStyle = '#fff';
      ctx.fillText('CONGRATULATIONS', W / 2, H / 3 + 10);
      ctx.font = '20px monospace';
      ctx.fillText('FINAL SCORE', W / 2, H / 2 - 10);
      ctx.font = 'bold 32px monospace';
      ctx.fillStyle = '#ffaa00';
      ctx.fillText(g.score.toLocaleString(), W / 2, H / 2 + 30);
      if (g.gameOverTimer > 120) {
        ctx.font = '16px monospace';
        ctx.fillStyle = Math.floor(Date.now() / 500) % 2 ? '#fff' : '#888';
        ctx.fillText('PRESS Z TO RETURN', W / 2, H * 0.75);
      }
    }

    ctx.restore();
  }, []);

  const gameLoop = useCallback(() => {
    const g = gameRef.current;
    const canvas = canvasRef.current;
    if (!g || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    update(g);
    draw(ctx, g);
    rafRef.current = requestAnimationFrame(gameLoop);
  }, [update, draw]);

  useEffect(() => {
    gameRef.current = initGame();

    const handleKeyDown = (e: KeyboardEvent) => {
      keysRef.current.add(e.key);
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
        e.preventDefault();
      }
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.key);
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    rafRef.current = requestAnimationFrame(gameLoop);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      cancelAnimationFrame(rafRef.current);
    };
  }, [gameLoop]);

  return (
    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh', background: '#000' }}>
      <canvas
        ref={canvasRef}
        width={W}
        height={H}
        style={{ border: '2px solid #222', imageRendering: 'pixelated' }}
      />
    </div>
  );
}
