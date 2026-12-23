import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUp,
  Check,
  Pause,
  Play,
  RotateCcw,
  Shield,
  Sparkles,
  Swords,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { DecorFilterMode, GameDifficulty, GameState, SpriteAsset, SpriteSlotId } from '../types/game';
import { buildFilteredDecorCanvas } from '../utils/decorFilters';
import { loadImageElement } from '../utils/imageProcessing';
import { soundFx } from '../utils/soundFx';

interface RunnerGameCanvasProps {
  sprites: Record<SpriteSlotId, SpriteAsset>;
  gameTitle: string;
  hero1Name: string;
  hero2Name: string;
  activeHero: '1' | '2';
  difficulty: GameDifficulty;
  highScore: number;
  muted: boolean;
  decorFilter: DecorFilterMode;
  decorForeground: boolean;
  onChangeActiveHero: (hero: '1' | '2') => void;
  onChangeDifficulty: (diff: GameDifficulty) => void;
  onToggleMute: () => void;
  onUpdateHighScore: (score: number) => void;
}

interface ObstacleEntity {
  x: number;
  y: number;
  w: number;
  h: number;
  slotId: SpriteSlotId;
  isAir: boolean;
  passed: boolean;
  defeated: boolean;
  shootTimer: number;
  hasShot: boolean;
}

interface DecorEntity {
  x: number;
  slotId: SpriteSlotId;
  w: number;
  h: number;
  speedFactor: number;
  layer: 'bg' | 'fg';
}

interface CollectibleEntity {
  x: number;
  y: number;
  vx?: number;
  vy?: number;
  r: number;
  kind: 'coin' | 'powerup';
  slotId: SpriteSlotId;
  collected: boolean;
  bobOffset: number;
  fromEnemy?: boolean;
}

interface ProjectileEntity {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  slotId: SpriteSlotId;
  fromHero: boolean;
  active: boolean;
}

interface StarRingEntity {
  x: number;
  y: number;
  w: number;
  h: number;
  collected: boolean;
}

interface QuicksandEntity {
  x: number;
  w: number;
  h: number;
}

interface MegaStarEntity {
  x: number;
  y: number;
  r: number;
  collected: boolean;
}

interface BossEntity {
  active: boolean;
  defeated: boolean;
  x: number;
  y: number;
  baseY: number;
  w: number;
  h: number;
  hp: number;
  maxHp: number;
  hurtTimer: number;
  shootTimer: number;
  phaseTime: number;
  swoopTimer: number;
  swooping: boolean;
}

interface PoofEffect {
  x: number;
  y: number;
  size: number;
  life: number;
  maxLife: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

interface FloatingText {
  x: number;
  y: number;
  text: string;
  life: number;
  color: string;
}

interface SkyEntity {
  x: number;
  y: number;
  scale: number;
  speedFactor: number;
}

const DIFFICULTY_CONFIG: Record<
  GameDifficulty,
  {
    label: string;
    subtitle: string;
    hearts: number;
    baseSpeed: number;
    maxSpeed: number;
    accel: number;
    gravity: number;
    jumpVel: number;
    minGap: number;
    bossHp: number;
    level1Dist: number;
    level2Dist: number;
  }
> = {
  gentle: {
    label: 'Suave (5 años)',
    subtitle: '5 corazones · ritmo tranquilo',
    hearts: 5,
    baseSpeed: 275,
    maxSpeed: 400,
    accel: 3.0,
    gravity: 1620,
    jumpVel: -670,
    minGap: 370,
    bossHp: 6,
    level1Dist: 560,
    level2Dist: 620,
  },
  normal: {
    label: 'Normal (6–7 años)',
    subtitle: '3 corazones · divertido',
    hearts: 3,
    baseSpeed: 335,
    maxSpeed: 530,
    accel: 5.2,
    gravity: 1840,
    jumpVel: -710,
    minGap: 310,
    bossHp: 8,
    level1Dist: 660,
    level2Dist: 720,
  },
  brisk: {
    label: 'Rápido',
    subtitle: '3 corazones · más reto',
    hearts: 3,
    baseSpeed: 400,
    maxSpeed: 640,
    accel: 7.5,
    gravity: 2040,
    jumpVel: -750,
    minGap: 270,
    bossHp: 10,
    level1Dist: 740,
    level2Dist: 820,
  },
};

const BASE_WORLD_W = 960;
const BASE_WORLD_H = 480;
const MIN_WORLD_W = 540;
const BASE_GROUND_H = 84;
const DEFAULT_GROUND_Y = BASE_WORLD_H - BASE_GROUND_H;

const GROUND_OBSTACLE_SLOTS: SpriteSlotId[] = [
  'obstacle_ground_1',
  'obstacle_ground_2',
  'obstacle_ground_3',
  'obstacle_ground_4',
  'obstacle_ground_5',
  'obstacle_ground_6',
  'obstacle_ground_7',
];

const LEVEL2_EXCLUSIVE_ENEMIES: SpriteSlotId[] = [
  'level2_enemy_1',
  'level2_enemy_2',
  'level2_enemy_3',
];

const ENEMY_PROJECTILE_SLOTS: SpriteSlotId[] = [
  'enemy_projectile_1',
  'enemy_projectile_2',
  'enemy_projectile_3',
];

const DECOR_SLOTS: SpriteSlotId[] = ['decor_1', 'decor_2', 'decor_3', 'decor_4', 'decor_5'];

const COLLECTIBLE_SLOTS: SpriteSlotId[] = [
  'collectible',
  'collectible_2',
  'collectible_3',
  'collectible_4',
];

const HERO1_RUN_SLOTS: SpriteSlotId[] = [
  'hero_run_1',
  'hero_run_2',
  'hero_run_3',
  'hero_run_4',
  'hero_run_5',
];

function getLevelEnemyPool(
  level: 1 | 2,
  sprites: Record<SpriteSlotId, SpriteAsset>
): { ground: SpriteSlotId[]; includeAir: boolean; preview: SpriteSlotId[] } {
  const customGround = GROUND_OBSTACLE_SLOTS.filter((id) => sprites[id]?.isCustom);
  const customL2 = LEVEL2_EXCLUSIVE_ENEMIES.filter((id) => sprites[id]?.isCustom);
  const hasCustomAir = Boolean(sprites.obstacle_air?.isCustom);

  if (level === 1) {
    let ground: SpriteSlotId[];
    if (customGround.length > 0) {
      if (customL2.length === 0 && customGround.length >= 4) {
        ground = customGround.slice(0, Math.ceil(customGround.length / 2));
      } else {
        ground = customGround;
      }
    } else {
      ground = ['obstacle_ground_1', 'obstacle_ground_2'];
    }
    const preview = [...ground.slice(0, 4)];
    if (hasCustomAir && preview.length < 4) preview.push('obstacle_air');
    return { ground, includeAir: hasCustomAir, preview };
  }

  // Level 2
  let ground: SpriteSlotId[];
  if (customL2.length > 0) {
    ground = customL2;
  } else if (customGround.length >= 4) {
    ground = customGround.slice(Math.ceil(customGround.length / 2));
  } else if (customGround.length > 0) {
    ground = customGround;
  } else {
    ground = ['level2_enemy_1', 'level2_enemy_2', 'level2_enemy_3'];
  }
  const preview = [...ground.slice(0, 3)];
  if (!preview.includes('obstacle_air')) preview.push('obstacle_air');
  return { ground, includeAir: true, preview };
}

export const RunnerGameCanvas: React.FC<RunnerGameCanvasProps> = ({
  sprites,
  gameTitle,
  hero1Name,
  hero2Name,
  activeHero,
  difficulty,
  highScore,
  muted,
  decorFilter,
  decorForeground,
  onChangeActiveHero,
  onChangeDifficulty,
  onToggleMute,
  onUpdateHighScore,
}) => {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [currentLevel, setCurrentLevel] = useState<1 | 2>(1);
  const [hudScore, setHudScore] = useState(0);
  const [hudStars, setHudStars] = useState(0);
  const [hudLives, setHudLives] = useState(DIFFICULTY_CONFIG[difficulty].hearts);
  const [hudProgress, setHudProgress] = useState(0);
  const [hudBoss, setHudBoss] = useState<{ active: boolean; hp: number; maxHp: number }>({
    active: false,
    hp: 0,
    maxHp: 0,
  });
  const [hudPhaseBanner, setHudPhaseBanner] = useState<string | null>(null);
  const [hasShield, setHasShield] = useState(false);
  const [isGuardingUi, setIsGuardingUi] = useState(false);
  const [isNewRecord, setIsNewRecord] = useState(false);
  const [titleAnimFrame, setTitleAnimFrame] = useState(0);

  useEffect(() => {
    if (gameState !== 'TITLE_MENU') return;
    const id = window.setInterval(() => {
      setTitleAnimFrame((f) => (f + 1) % 60);
    }, 135);
    return () => window.clearInterval(id);
  }, [gameState]);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const loadedImagesRef = useRef<Partial<Record<SpriteSlotId, HTMLImageElement>>>({});
  const filteredDecorRef = useRef<{
    l1: Partial<Record<SpriteSlotId, HTMLCanvasElement>>;
    l2: Partial<Record<SpriteSlotId, HTMLCanvasElement>>;
  }>({ l1: {}, l2: {} });
  const [imagesRevision, setImagesRevision] = useState(0);
  const spritesRef = useRef(sprites);
  spritesRef.current = sprites;
  const activeHeroRef = useRef(activeHero);
  activeHeroRef.current = activeHero;
  const decorFilterRef = useRef<DecorFilterMode>(decorFilter);
  decorFilterRef.current = decorFilter;
  const decorForegroundRef = useRef<boolean>(decorForeground);
  decorForegroundRef.current = decorForeground;
  const stateRef = useRef<GameState>('TITLE_MENU');
  stateRef.current = gameState;

  const worldSizeRef = useRef({
    worldW: BASE_WORLD_W,
    worldH: BASE_WORLD_H,
    groundH: BASE_GROUND_H,
    groundY: DEFAULT_GROUND_Y,
    heroX: 110,
    scale: 1,
    dpr: 1,
  });

  const worldRef = useRef({
    level: 1 as 1 | 2,
    levelDistance: 0,
    speed: DIFFICULTY_CONFIG[difficulty].baseSpeed,
    distance: 0,
    bonusPoints: 0,
    stars: 0,
    lives: DIFFICULTY_CONFIG[difficulty].hearts,
    maxLives: DIFFICULTY_CONFIG[difficulty].hearts,
    invulnTimer: 0,
    shieldTimer: 0,
    attackAnimTimer: 0,
    attackCooldown: 0,
    guardHeld: false,
    guardTapTimer: 0,
    guardEnergy: 1,
    sinkDepth: 0,
    inQuicksandTimer: 0,
    bgScroll: 0,
    groundScroll: 0,
    runAnimTimer: 0,
    runFrame: 0,
    hero2WalkPhase: 0,
    heroY: DEFAULT_GROUND_Y - 90,
    heroVy: 0,
    jumpsUsed: 0,
    jumpBufferTimer: 0,
    spawnTimer: 1.1,
    collectibleTimer: 0.7,
    decorTimer: 0.6,
    powerupCooldown: 10,
    starRing: null as StarRingEntity | null,
    starRingRespawnTimer: 0,
    boss: {
      active: false,
      defeated: false,
      x: BASE_WORLD_W + 200,
      y: DEFAULT_GROUND_Y - 200,
      baseY: DEFAULT_GROUND_Y - 200,
      w: 175,
      h: 175,
      hp: 8,
      maxHp: 8,
      hurtTimer: 0,
      shootTimer: 1.8,
      phaseTime: 0,
      swoopTimer: 5,
      swooping: false,
    } as BossEntity,
    finaleActive: false,
    quicksands: [] as QuicksandEntity[],
    megaStar: null as MegaStarEntity | null,
    obstacles: [] as ObstacleEntity[],
    collectibles: [] as CollectibleEntity[],
    projectiles: [] as ProjectileEntity[],
    decorItems: [] as DecorEntity[],
    poofs: [] as PoofEffect[],
    particles: [] as Particle[],
    popups: [] as FloatingText[],
    skyDecor: [
      { x: 180, y: 65, scale: 0.9, speedFactor: 0.18 },
      { x: 520, y: 110, scale: 0.7, speedFactor: 0.13 },
      { x: 820, y: 52, scale: 1.0, speedFactor: 0.22 },
    ] as SkyEntity[],
  });

  // Dynamically size logical world & HiDPI canvas to fit the game stage without stretching or scrolling
  useEffect(() => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (!stage || !canvas) return;

    const updateSize = () => {
      const rect = stage.getBoundingClientRect();
      const stageW = Math.max(240, Math.round(rect.width));
      const stageH = Math.max(180, Math.round(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      const aspect = stageW / stageH;
      let worldW: number;
      let worldH: number;
      if (aspect >= MIN_WORLD_W / BASE_WORLD_H) {
        worldH = BASE_WORLD_H;
        worldW = Math.max(MIN_WORLD_W, Math.round(BASE_WORLD_H * aspect));
      } else {
        worldW = MIN_WORLD_W;
        worldH = Math.max(BASE_WORLD_H, Math.round(MIN_WORLD_W / aspect));
      }

      const groundH = Math.round(Math.max(BASE_GROUND_H, worldH * 0.16));
      const groundY = worldH - groundH;
      const heroX = worldW < 640 ? 58 : 108;
      const scale = stageW / worldW;

      const oldGroundY = worldSizeRef.current.groundY;
      const deltaGround = groundY - oldGroundY;

      worldSizeRef.current = {
        worldW,
        worldH,
        groundH,
        groundY,
        heroX,
        scale,
        dpr,
      };

      canvas.width = Math.round(stageW * dpr);
      canvas.height = Math.round(stageH * dpr);

      if (deltaGround !== 0) {
        const w = worldRef.current;
        if (w.heroY >= oldGroundY - 92) {
          w.heroY = groundY - 90;
        } else {
          w.heroY += deltaGround;
        }
        for (const obs of w.obstacles) obs.y += deltaGround;
        for (const col of w.collectibles) col.y += deltaGround;
        for (const proj of w.projectiles) proj.y += deltaGround;
        if (w.starRing) w.starRing.y += deltaGround;
        if (w.megaStar) w.megaStar.y += deltaGround;
        w.boss.baseY += deltaGround;
        w.boss.y += deltaGround;
      }
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(stage);
    return () => observer.disconnect();
  }, []);

  // Sync sound mute state
  useEffect(() => {
    soundFx.setMuted(muted);
  }, [muted]);

  // Preload sprite images whenever sprite map updates
  useEffect(() => {
    let cancelled = false;
    const entries = Object.entries(sprites) as [SpriteSlotId, SpriteAsset][];
    Promise.all(
      entries.map(async ([slotId, asset]) => {
        try {
          const img = await loadImageElement(asset.dataUrl);
          return [slotId, img] as const;
        } catch {
          return [slotId, undefined] as const;
        }
      })
    ).then((loaded) => {
      if (cancelled) return;
      const map: Partial<Record<SpriteSlotId, HTMLImageElement>> = {};
      for (const [id, img] of loaded) {
        if (img) map[id] = img;
      }
      loadedImagesRef.current = map;
      setImagesRevision((r) => r + 1);
    });
    return () => {
      cancelled = true;
    };
  }, [sprites]);

  // Pre-bake filtered decorative canvases whenever sprites or decorFilter change (zero per-frame blur cost)
  useEffect(() => {
    const imgs = loadedImagesRef.current;
    const targetSlots: SpriteSlotId[] = [...DECOR_SLOTS, 'sky_decor', 'sky_decor_2'];
    const l1: Partial<Record<SpriteSlotId, HTMLCanvasElement>> = {};
    const l2: Partial<Record<SpriteSlotId, HTMLCanvasElement>> = {};

    if (decorFilter !== 'none') {
      for (const slotId of targetSlots) {
        const img = imgs[slotId];
        if (!img || !img.naturalWidth || !img.naturalHeight) continue;
        l1[slotId] = buildFilteredDecorCanvas(img, decorFilter, 1);
        l2[slotId] = buildFilteredDecorCanvas(img, decorFilter, 2);
      }
    }
    filteredDecorRef.current = { l1, l2 };
  }, [decorFilter, imagesRevision]);

  const emitDust = useCallback((x: number, y: number, color: string, count: number) => {
    const w = worldRef.current;
    for (let i = 0; i < count; i++) {
      w.particles.push({
        x: x + (Math.random() - 0.5) * 24,
        y: y + (Math.random() - 0.5) * 14,
        vx: -90 + (Math.random() - 0.5) * 160,
        vy: -50 - Math.random() * 110,
        life: 0.4 + Math.random() * 0.28,
        maxLife: 0.68,
        size: 5 + Math.random() * 6,
        color,
      });
    }
  }, []);

  const setupLevel = useCallback(
    (level: 1 | 2, resetAllStats: boolean) => {
      const cfg = DIFFICULTY_CONFIG[difficulty];
      const w = worldRef.current;
      const { groundY, worldW } = worldSizeRef.current;

      w.level = level;
      w.levelDistance = 0;
      w.speed = level === 2 ? cfg.baseSpeed * 1.08 : cfg.baseSpeed;
      w.heroY = groundY - 90;
      w.heroVy = 0;
      w.jumpsUsed = 0;
      w.jumpBufferTimer = 0;
      w.attackAnimTimer = 0;
      w.attackCooldown = 0;
      w.guardHeld = false;
      w.guardTapTimer = 0;
      w.guardEnergy = 1;
      w.sinkDepth = 0;
      w.inQuicksandTimer = 0;
      w.spawnTimer = 1.1;
      w.collectibleTimer = 0.7;
      w.decorTimer = 0.4;
      w.starRing = null;
      w.starRingRespawnTimer = 0;
      w.finaleActive = false;
      w.quicksands = [];
      w.megaStar = null;
      w.obstacles = [];
      w.collectibles = [];
      w.projectiles = [];
      w.decorItems = [];
      // Pre-seed large background scenery across the horizon so the world feels rich immediately
      const customDecorInit = DECOR_SLOTS.filter((id) => spritesRef.current[id]?.isCustom);
      const hasCustomBgInit =
        level === 2
          ? Boolean(spritesRef.current.background_2?.isCustom || spritesRef.current.background?.isCustom)
          : Boolean(spritesRef.current.background?.isCustom);
      const initDecorPool =
        customDecorInit.length > 0
          ? customDecorInit
          : hasCustomBgInit
            ? []
            : (['decor_1', 'decor_2'] as SpriteSlotId[]);
      if (initDecorPool.length > 0) {
        const seedPositions = [0.14, 0.52, 0.88];
        seedPositions.forEach((ratio, idx) => {
          const size = 140 + (idx % 2) * 32 + Math.round(Math.random() * 20);
          w.decorItems.push({
            x: Math.round(worldW * ratio),
            slotId: initDecorPool[idx % initDecorPool.length],
            w: size,
            h: size,
            speedFactor: 0.32 + (idx % 2) * 0.06,
            layer: 'bg',
          });
        });
      }
      w.poofs = [];
      w.particles = [];
      w.popups = [];
      w.boss = {
        active: false,
        defeated: false,
        x: worldW + 200,
        y: groundY - 195,
        baseY: groundY - 195,
        w: 175,
        h: 175,
        hp: cfg.bossHp,
        maxHp: cfg.bossHp,
        hurtTimer: 0,
        shootTimer: 1.8,
        phaseTime: 0,
        swoopTimer: 5.5,
        swooping: false,
      };

      if (resetAllStats) {
        w.distance = 0;
        w.bonusPoints = 0;
        w.stars = 0;
        w.lives = cfg.hearts;
        w.maxLives = cfg.hearts;
        w.invulnTimer = 0;
        w.shieldTimer = 0;
        w.powerupCooldown = 9;
        setHudScore(0);
        setHudStars(0);
        setHudLives(cfg.hearts);
        setHasShield(false);
        setIsNewRecord(false);
      } else {
        // Gentle reward when arriving in Level 2: recover 1 heart if missing
        if (w.lives < w.maxLives) {
          w.lives += 1;
          setHudLives(w.lives);
        }
        w.invulnTimer = 1.0;
      }

      setCurrentLevel(level);
      setHudProgress(0);
      setHudBoss({ active: false, hp: cfg.bossHp, maxHp: cfg.bossHp });
      setHudPhaseBanner(null);
      setIsGuardingUi(false);
    },
    [difficulty]
  );

  const startGame = useCallback(() => {
    setupLevel(1, true);
    setGameState('LEVEL_INTRO');
  }, [setupLevel]);

  const beginLevelPlay = useCallback(() => {
    setGameState('PLAYING');
  }, []);

  // Auto-advance LEVEL_INTRO after 3.4s so kids can just watch or click "¡A jugar!"
  useEffect(() => {
    if (gameState !== 'LEVEL_INTRO') return;
    const timer = window.setTimeout(() => {
      setGameState((prev) => (prev === 'LEVEL_INTRO' ? 'PLAYING' : prev));
    }, 3400);
    return () => window.clearTimeout(timer);
  }, [gameState, currentLevel]);

  const triggerJump = useCallback(() => {
    if (stateRef.current === 'TITLE_MENU') {
      startGame();
      return;
    }
    if (stateRef.current === 'LEVEL_INTRO') {
      beginLevelPlay();
      return;
    }
    if (stateRef.current !== 'PLAYING') return;

    const w = worldRef.current;
    const { groundY, heroX } = worldSizeRef.current;
    const cfg = DIFFICULTY_CONFIG[difficulty];
    const heroH = 90;
    const onGround = w.heroY >= groundY - heroH - 4;
    const inSand = w.sinkDepth > 2;

    if (onGround || inSand || w.jumpsUsed < 2) {
      const isDouble = !onGround && !inSand && w.jumpsUsed === 1;
      w.heroVy = isDouble ? cfg.jumpVel * 0.92 : inSand ? cfg.jumpVel * 0.96 : cfg.jumpVel;
      w.jumpsUsed = onGround || inSand ? 1 : 2;
      w.sinkDepth = 0;
      w.inQuicksandTimer = 0;
      w.jumpBufferTimer = 0;
      soundFx.playJump(isDouble);
      emitDust(heroX + 35, w.heroY + heroH - 6, inSand ? '#F59E0B' : isDouble ? '#93C5FD' : '#E2E8F0', 7);
    } else {
      w.jumpBufferTimer = 0.14;
    }
  }, [beginLevelPlay, difficulty, emitDust, startGame]);

  const triggerAttack = useCallback(() => {
    if (stateRef.current !== 'PLAYING') return;
    const w = worldRef.current;
    if (w.attackCooldown > 0) return;

    const { heroX } = worldSizeRef.current;
    const isHero2 = activeHeroRef.current === '2';
    const projSlot: SpriteSlotId =
      isHero2 && spritesRef.current.hero_2_projectile?.isCustom
        ? 'hero_2_projectile'
        : isHero2 && !spritesRef.current.hero_1_projectile?.isCustom
          ? 'hero_2_projectile'
          : 'hero_1_projectile';

    w.attackAnimTimer = 0.3;
    w.attackCooldown = 0.42;
    w.projectiles.push({
      x: heroX + 76,
      y: w.heroY + 34,
      vx: 620,
      vy: 0,
      w: 54,
      h: 42,
      slotId: projSlot,
      fromHero: true,
      active: true,
    });
    soundFx.playAttack();
    emitDust(heroX + 80, w.heroY + 48, isHero2 ? '#F472B6' : '#38BDF8', 5);
  }, [emitDust]);

  const setGuardHeld = useCallback((held: boolean) => {
    const w = worldRef.current;
    w.guardHeld = held;
    if (held && stateRef.current === 'PLAYING' && w.guardEnergy > 0.12) {
      w.guardTapTimer = Math.max(w.guardTapTimer, 0.7);
      setIsGuardingUi(true);
    } else if (!held && w.guardTapTimer <= 0) {
      setIsGuardingUi(false);
    }
  }, []);

  // Keyboard controls (Space/Up/W: jump, X/F/Enter/Right: attack, Shift/Down/S/C: guard, P/Esc: pause)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        if (stateRef.current === 'GAME_OVER' || stateRef.current === 'VICTORY') {
          startGame();
        } else {
          triggerJump();
        }
      } else if (
        e.code === 'KeyX' ||
        e.code === 'KeyF' ||
        e.code === 'Enter' ||
        e.code === 'ArrowRight'
      ) {
        e.preventDefault();
        if (stateRef.current === 'LEVEL_INTRO') {
          beginLevelPlay();
        } else {
          triggerAttack();
        }
      } else if (
        e.code === 'ShiftLeft' ||
        e.code === 'ShiftRight' ||
        e.code === 'ArrowDown' ||
        e.code === 'KeyS' ||
        e.code === 'KeyC'
      ) {
        e.preventDefault();
        setGuardHeld(true);
      } else if (e.code === 'Escape' || e.code === 'KeyP') {
        if (stateRef.current === 'PLAYING') setGameState('PAUSED');
        else if (stateRef.current === 'PAUSED') setGameState('PLAYING');
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (
        e.code === 'ShiftLeft' ||
        e.code === 'ShiftRight' ||
        e.code === 'ArrowDown' ||
        e.code === 'KeyS' ||
        e.code === 'KeyC'
      ) {
        setGuardHeld(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [beginLevelPlay, setGuardHeld, startGame, triggerAttack, triggerJump]);

  // Main 60fps Game Loop & Renderer
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const drawSpriteFit = (
      ctx: CanvasRenderingContext2D,
      img: HTMLImageElement | HTMLCanvasElement | undefined,
      x: number,
      y: number,
      boxW: number,
      boxH: number,
      alignBottom = true
    ) => {
      if (!img) return;
      const srcW = img instanceof HTMLCanvasElement ? img.width : img.naturalWidth;
      const srcH = img instanceof HTMLCanvasElement ? img.height : img.naturalHeight;
      if (!srcW || !srcH) return;
      const ratio = Math.min(boxW / srcW, boxH / srcH);
      const dw = srcW * ratio;
      const dh = srcH * ratio;
      const dx = x + (boxW - dw) / 2;
      const dy = alignBottom ? y + (boxH - dh) : y + (boxH - dh) / 2;
      ctx.drawImage(img, dx, dy, dw, dh);
    };

    const pickCollectibleSlot = (): SpriteSlotId => {
      const customPrizes = COLLECTIBLE_SLOTS.filter((id) => spritesRef.current[id]?.isCustom);
      const pool = customPrizes.length > 0 ? customPrizes : (['collectible'] as SpriteSlotId[]);
      return pool[Math.floor(Math.random() * pool.length)];
    };

    const pickEnemyProjectileSlot = (isBoss = false): SpriteSlotId => {
      if (isBoss && spritesRef.current.boss_projectile?.isCustom) {
        return 'boss_projectile';
      }
      const customProj = ENEMY_PROJECTILE_SLOTS.filter((id) => spritesRef.current[id]?.isCustom);
      if (customProj.length > 0) {
        return customProj[Math.floor(Math.random() * customProj.length)];
      }
      return isBoss ? 'boss_projectile' : 'enemy_projectile_1';
    };

    const spawnEnemyReward = (x: number, y: number) => {
      const w = worldRef.current;
      w.collectibles.push({
        x,
        y: y - 20,
        vx: -40,
        vy: -260,
        r: 20,
        kind: 'coin',
        slotId: pickCollectibleSlot(),
        collected: false,
        bobOffset: Math.random() * Math.PI * 2,
        fromEnemy: true,
      });
    };

    const applyHeroDamage = (sourceX: number, sourceY: number) => {
      const w = worldRef.current;
      const { heroX } = worldSizeRef.current;
      if (w.invulnTimer > 0) return;

      if (w.shieldTimer > 0) {
        w.shieldTimer = 0;
        setHasShield(false);
        w.invulnTimer = 1.1;
        emitDust(sourceX, sourceY, '#60A5FA', 12);
        w.popups.push({
          x: heroX + 44,
          y: w.heroY - 10,
          text: '¡Escudo!',
          life: 0.9,
          color: '#2563EB',
        });
        soundFx.playPowerup();
        return;
      }

      w.lives -= 1;
      setHudLives(w.lives);
      w.invulnTimer = 1.5;
      emitDust(heroX + 45, w.heroY + 45, '#FCA5A5', 10);
      soundFx.playHurt();

      if (w.lives <= 0) {
        const finalScore = Math.floor(w.distance + w.bonusPoints);
        const beat = finalScore > highScore && finalScore > 0;
        if (beat) {
          onUpdateHighScore(finalScore);
          setIsNewRecord(true);
        }
        soundFx.playGameOver(beat);
        setGameState('GAME_OVER');
      }
    };

    const damageBoss = (hitX: number, hitY: number) => {
      const w = worldRef.current;
      const { worldW, groundY } = worldSizeRef.current;
      if (!w.boss.active || w.boss.defeated || w.boss.hurtTimer > 0.18) return;

      w.boss.hp = Math.max(0, w.boss.hp - 1);
      w.boss.hurtTimer = 0.38;
      w.bonusPoints += 30;
      setHudBoss({ active: true, hp: w.boss.hp, maxHp: w.boss.maxHp });
      soundFx.playBossHit();
      w.poofs.push({ x: hitX, y: hitY, size: 78, life: 0.35, maxLife: 0.35 });
      emitDust(hitX, hitY, '#FACC15', 12);
      w.popups.push({ x: hitX, y: hitY - 24, text: '¡GOLPE! +30', life: 0.8, color: '#EA580C' });

      if (w.boss.hp <= 0) {
        w.boss.defeated = true;
        w.boss.active = false;
        w.projectiles = [];
        w.obstacles = [];
        w.bonusPoints += 150;
        setHudBoss({ active: false, hp: 0, maxHp: w.boss.maxHp });
        setHudPhaseBanner('¡Cuidado! ¡Arenas movedizas! Salta hacia la Megasuperestrella');
        soundFx.playPowerup();

        // Big celebratory burst where the boss was
        for (let i = 0; i < 3; i++) {
          w.poofs.push({
            x: w.boss.x + 40 + i * 45,
            y: w.boss.y + 45 + (i % 2) * 50,
            size: 110,
            life: 0.55,
            maxLife: 0.55,
          });
        }
        emitDust(w.boss.x + w.boss.w / 2, w.boss.y + w.boss.h / 2, '#FACC15', 24);
        w.popups.push({
          x: w.boss.x + w.boss.w / 2,
          y: w.boss.y,
          text: '¡JEFE DERROTADO! +150',
          life: 1.4,
          color: '#D97706',
        });

        // Trigger finale: quicksand pits appear + Megasuperestrella beyond them!
        w.finaleActive = true;
        w.quicksands = [
          { x: worldW + 40, w: 185, h: 48 },
          { x: worldW + 345, w: 195, h: 48 },
        ];
        w.megaStar = {
          x: worldW + 645,
          y: groundY - 125,
          r: 48,
          collected: false,
        };
      }
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (!canvas || !ctx) {
        rafId = requestAnimationFrame(tick);
        return;
      }

      const imgs = loadedImagesRef.current;
      const w = worldRef.current;
      const { worldW, worldH, groundH, groundY, heroX, scale, dpr } = worldSizeRef.current;
      const cfg = DIFFICULTY_CONFIG[difficulty];
      const heroW = 90;
      const heroH = 90;
      const levelTargetDist = w.level === 1 ? cfg.level1Dist : cfg.level2Dist;

      ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);

      // Idle background scrolling on menus / intro
      if (stateRef.current === 'TITLE_MENU' || stateRef.current === 'LEVEL_INTRO') {
        w.bgScroll += 36 * dt;
        w.groundScroll = (w.groundScroll + 95 * dt) % 320;
        w.runAnimTimer += dt;
        w.hero2WalkPhase += dt * 10;
        if (w.runAnimTimer > 0.13) {
          w.runAnimTimer = 0;
          w.runFrame = (w.runFrame + 1) % 60;
        }
        for (const s of w.skyDecor) {
          s.x -= 45 * s.speedFactor * dt;
          if (s.x < -160) s.x = worldW + 100;
        }
        for (const d of w.decorItems) {
          d.x -= 60 * d.speedFactor * dt;
          if (d.x + d.w < -40) d.x = worldW + 40;
        }
      } else if (stateRef.current === 'PLAYING') {
        // Guard & attack timers
        if (w.attackAnimTimer > 0) w.attackAnimTimer = Math.max(0, w.attackAnimTimer - dt);
        if (w.attackCooldown > 0) w.attackCooldown = Math.max(0, w.attackCooldown - dt);
        if (w.guardTapTimer > 0) w.guardTapTimer = Math.max(0, w.guardTapTimer - dt);

        const wantsGuard = w.guardHeld || w.guardTapTimer > 0;
        const isGuarding = wantsGuard && w.guardEnergy > 0.06;
        if (isGuarding) {
          w.guardEnergy = Math.max(0, w.guardEnergy - dt * 0.42);
          if (w.guardEnergy <= 0.06) {
            w.guardTapTimer = 0;
            setIsGuardingUi(false);
          }
        } else {
          w.guardEnergy = Math.min(1, w.guardEnergy + dt * 0.45);
          if (!wantsGuard) setIsGuardingUi(false);
        }

        const effectiveSpeed = w.sinkDepth > 4 ? w.speed * 0.52 : w.speed;
        w.speed = Math.min(cfg.maxSpeed, w.speed + cfg.accel * dt);
        w.distance += effectiveSpeed * dt * 0.08;
        if (!w.boss.active && !w.finaleActive && !w.starRing) {
          w.levelDistance += effectiveSpeed * dt * 0.25;
        }

        const progressPct = w.boss.active || w.finaleActive || w.starRing
          ? 100
          : Math.min(99, Math.round((w.levelDistance / levelTargetDist) * 100));
        setHudProgress(progressPct);

        w.bgScroll = w.bgScroll + effectiveSpeed * 0.22 * dt;

        const groundImg = w.level === 2 && spritesRef.current.ground_2?.isCustom ? imgs.ground_2 : imgs.ground;
        const groundTileW = groundImg
          ? Math.max(80, Math.round((groundImg.naturalWidth / groundImg.naturalHeight) * groundH))
          : 320;
        w.groundScroll = (w.groundScroll + effectiveSpeed * dt) % groundTileW;

        for (const s of w.skyDecor) {
          s.x -= effectiveSpeed * s.speedFactor * dt;
          if (s.x < -180) {
            s.x = worldW + 80 + Math.random() * 140;
            s.y = Math.max(24, groundY * 0.08 + Math.random() * Math.min(140, groundY * 0.35));
          }
        }

        // Decorative scenery items (no collision: giant slow background landmarks + crisp bottom-strip foreground)
        w.decorTimer -= dt;
        if (w.decorTimer <= 0) {
          const customDecor = DECOR_SLOTS.filter((id) => spritesRef.current[id]?.isCustom);
          const hasCustomBg =
            w.level === 2
              ? Boolean(spritesRef.current.background_2?.isCustom || spritesRef.current.background?.isCustom)
              : Boolean(spritesRef.current.background?.isCustom);
          const decorPool =
            customDecor.length > 0
              ? customDecor
              : hasCustomBg
                ? []
                : (['decor_1', 'decor_2'] as SpriteSlotId[]);
          if (decorPool.length > 0) {
            const chosenDecor = decorPool[Math.floor(Math.random() * decorPool.length)];
            const isForeground = decorForegroundRef.current && Math.random() < 0.28;
            if (isForeground) {
              const fgSize = Math.min(Math.round(groundH * 0.92), 62 + Math.round(Math.random() * 24));
              w.decorItems.push({
                x: worldW + 40,
                slotId: chosenDecor,
                w: fgSize,
                h: fgSize,
                speedFactor: 1.18 + Math.random() * 0.12,
                layer: 'fg',
              });
            } else {
              const bgSize = 136 + Math.round(Math.random() * 62);
              w.decorItems.push({
                x: worldW + 60,
                slotId: chosenDecor,
                w: bgSize,
                h: bgSize,
                speedFactor: 0.3 + Math.random() * 0.12,
                layer: 'bg',
              });
            }
          }
          w.decorTimer = 1.45 + Math.random() * 1.45;
        }
        for (const d of w.decorItems) d.x -= effectiveSpeed * d.speedFactor * dt;
        w.decorItems = w.decorItems.filter((d) => d.x + d.w > -90);

        if (w.invulnTimer > 0) w.invulnTimer = Math.max(0, w.invulnTimer - dt);
        if (w.shieldTimer > 0) {
          w.shieldTimer = Math.max(0, w.shieldTimer - dt);
          if (w.shieldTimer === 0) setHasShield(false);
        }
        if (w.jumpBufferTimer > 0) w.jumpBufferTimer = Math.max(0, w.jumpBufferTimer - dt);

        // Hero physics + quicksand check
        const heroCenterX = heroX + heroW * 0.5;
        const overQuicksand = w.quicksands.some(
          (q) => heroCenterX > q.x + 14 && heroCenterX < q.x + q.w - 14
        );

        w.heroVy += cfg.gravity * dt;
        w.heroY += w.heroVy * dt;

        if (w.heroY >= groundY - heroH) {
          if (overQuicksand) {
            w.heroY = groundY - heroH;
            w.heroVy = 0;
            w.jumpsUsed = 0;
            w.sinkDepth = Math.min(34, w.sinkDepth + 36 * dt);
            w.inQuicksandTimer += dt;
            if (Math.random() < 0.35) {
              emitDust(heroCenterX, groundY - 4, '#F59E0B', 2);
            }
            if (w.inQuicksandTimer > 1.35) {
              // Gentle rescue pop so kids feel the tension of quicksand without getting permanently trapped
              w.inQuicksandTimer = 0;
              w.sinkDepth = 0;
              w.heroVy = cfg.jumpVel * 0.85;
              w.popups.push({
                x: heroCenterX,
                y: w.heroY - 12,
                text: '¡Salta!',
                life: 0.9,
                color: '#D97706',
              });
              applyHeroDamage(heroCenterX, groundY - 10);
            }
          } else {
            if (w.heroVy > 220) {
              emitDust(heroX + heroW * 0.4, groundY - 4, '#CBD5E1', 4);
            }
            w.heroY = groundY - heroH;
            w.heroVy = 0;
            w.jumpsUsed = 0;
            w.sinkDepth = Math.max(0, w.sinkDepth - 90 * dt);
            w.inQuicksandTimer = 0;

            if (w.jumpBufferTimer > 0) {
              w.heroVy = cfg.jumpVel;
              w.jumpsUsed = 1;
              w.jumpBufferTimer = 0;
              soundFx.playJump(false);
              emitDust(heroX + heroW * 0.4, groundY - 4, '#E2E8F0', 6);
            }
          }
        } else {
          w.sinkDepth = 0;
          w.inQuicksandTimer = 0;
        }

        // Run animation cadence
        w.hero2WalkPhase += dt * (11 + (effectiveSpeed - cfg.baseSpeed) * 0.015);
        w.runAnimTimer += dt;
        const frameInterval = Math.max(0.07, 0.145 - (effectiveSpeed - cfg.baseSpeed) * 0.00014);
        if (w.runAnimTimer >= frameInterval) {
          w.runAnimTimer = 0;
          w.runFrame = (w.runFrame + 1) % 60;
        }

        // Check Level 1 -> Star Ring trigger OR Level 2 -> Final Boss trigger
        if (w.level === 1 && w.levelDistance >= levelTargetDist && !w.starRing) {
          if (w.starRingRespawnTimer > 0) {
            w.starRingRespawnTimer -= dt;
          } else {
            w.starRing = {
              x: worldW + 90,
              y: groundY - 155,
              w: 112,
              h: 136,
              collected: false,
            };
            setHudPhaseBanner('¡Anillo estelar a la vista! Atraviésalo para ir al Nivel 2');
          }
        } else if (
          w.level === 2 &&
          w.levelDistance >= levelTargetDist &&
          !w.boss.active &&
          !w.boss.defeated &&
          !w.finaleActive
        ) {
          w.boss.active = true;
          w.boss.x = worldW + 120;
          w.boss.baseY = groundY - w.boss.h - 16;
          w.boss.y = w.boss.baseY;
          w.boss.hp = cfg.bossHp;
          w.boss.maxHp = cfg.bossHp;
          w.boss.shootTimer = 1.6;
          w.boss.swoopTimer = 5.0;
          setHudBoss({ active: true, hp: w.boss.hp, maxHp: w.boss.maxHp });
          setHudPhaseBanner('¡Llegó el Jefe Final! Ataca o salta encima para vencerlo');
          soundFx.playBossHit();
        }

        // Spawn regular enemies only while running the level (not during Star Ring, Boss, or Finale)
        const allowRegularSpawns = !w.starRing && !w.boss.active && !w.finaleActive && w.levelDistance < levelTargetDist;
        if (allowRegularSpawns) {
          w.spawnTimer -= dt;
          if (w.spawnTimer <= 0) {
            const { ground: groundPool, includeAir } = getLevelEnemyPool(w.level, spritesRef.current);
            const totalScore = Math.floor(w.distance + w.bonusPoints);
            const allowAir = includeAir && (w.level === 2 || totalScore > 45);
            const isAir = allowAir && Math.random() > 0.72;
            const slotId = isAir
              ? 'obstacle_air'
              : groundPool[Math.floor(Math.random() * groundPool.length)];

            const obsW = isAir ? 84 : 78;
            const obsH = isAir ? 66 : slotId === 'obstacle_ground_2' ? 82 : 76;
            const obsY = isAir ? groundY - 156 : groundY - obsH;
            const willShoot = w.level === 2 ? Math.random() < 0.65 : Math.random() < 0.42;

            w.obstacles.push({
              x: worldW + 40,
              y: obsY,
              w: obsW,
              h: obsH,
              slotId,
              isAir,
              passed: false,
              defeated: false,
              shootTimer: willShoot ? 0.62 + Math.random() * 0.48 : 99,
              hasShot: !willShoot,
            });

            // Guiding arc of floating prizes above ground enemies
            if (!isAir && Math.random() > 0.4) {
              const arcSlot = pickCollectibleSlot();
              for (let i = -1; i <= 1; i++) {
                w.collectibles.push({
                  x: worldW + 40 + obsW / 2 + i * 44,
                  y: groundY - obsH - (i === 0 ? 92 : 66),
                  r: 19,
                  kind: 'coin',
                  slotId: arcSlot,
                  collected: false,
                  bobOffset: Math.random() * Math.PI * 2,
                });
              }
            }

            const minTime = cfg.minGap / effectiveSpeed;
            w.spawnTimer = minTime + Math.random() * 0.72;
          }
        }

        // Spawn standalone collectibles / shield powerups (always floating clearly in the air)
        w.collectibleTimer -= dt;
        w.powerupCooldown -= dt;
        if (w.collectibleTimer <= 0 && !w.finaleActive) {
          if (w.powerupCooldown <= 0 && (w.lives < w.maxLives || w.boss.active || Math.random() > 0.55)) {
            w.collectibles.push({
              x: worldW + 60,
              y: groundY - 138,
              r: 23,
              kind: 'powerup',
              slotId: 'powerup',
              collected: false,
              bobOffset: 0,
            });
            w.powerupCooldown = 11 + Math.random() * 5;
          } else if (!w.boss.active) {
            const count = 2 + Math.floor(Math.random() * 2);
            const high = Math.random() > 0.45;
            for (let i = 0; i < count; i++) {
              w.collectibles.push({
                x: worldW + 40 + i * 46,
                y: high ? groundY - 148 : groundY - 100,
                r: 19,
                kind: 'coin',
                slotId: pickCollectibleSlot(),
                collected: false,
                bobOffset: i * 0.7,
              });
            }
          }
          w.collectibleTimer = w.boss.active ? 3.5 : 1.7 + Math.random() * 1.2;
        }

        // Update Star Ring (Level 1 -> Level 2)
        if (w.starRing && !w.starRing.collected) {
          w.starRing.x -= effectiveSpeed * 0.75 * dt;
          const sr = w.starRing;
          const touchRing =
            heroX + heroW - 14 > sr.x &&
            heroX + 14 < sr.x + sr.w &&
            w.heroY + heroH > sr.y &&
            w.heroY < sr.y + sr.h;

          if (touchRing) {
            sr.collected = true;
            w.bonusPoints += 100;
            soundFx.playPortal();
            emitDust(sr.x + sr.w / 2, sr.y + sr.h / 2, '#FACC15', 22);
            setupLevel(2, false);
            setGameState('LEVEL_INTRO');
            rafId = requestAnimationFrame(tick);
            return;
          } else if (sr.x + sr.w < -40) {
            // Missed it? Gently send another Star Ring shortly!
            w.starRing = null;
            w.starRingRespawnTimer = 1.6;
          }
        }

        // Update Final Boss (Level 2)
        if (w.boss.active && !w.boss.defeated) {
          const b = w.boss;
          b.phaseTime += dt;
          if (b.hurtTimer > 0) b.hurtTimer = Math.max(0, b.hurtTimer - dt);

          const targetX = Math.max(heroX + 250, worldW - b.w - 36);
          if (!b.swooping) {
            b.x += (targetX - b.x) * Math.min(1, dt * 3.2);
            b.y = b.baseY - Math.sin(b.phaseTime * 2.4) * 28;
            b.swoopTimer -= dt;
            if (b.swoopTimer <= 0) {
              b.swooping = true;
              b.swoopTimer = 2.1;
            }
          } else {
            // Gentle forward hop so players can also stomp the boss!
            b.swoopTimer -= dt;
            const progress = 1 - Math.max(0, b.swoopTimer) / 2.1;
            const forwardOffset = Math.sin(progress * Math.PI) * Math.min(210, targetX - heroX - 95);
            b.x = targetX - forwardOffset;
            b.y = groundY - b.h + 4;
            if (b.swoopTimer <= 0) {
              b.swooping = false;
              b.swoopTimer = 4.6 + Math.random() * 1.8;
            }
          }

          // Boss shoots projectiles at hero
          b.shootTimer -= dt;
          if (b.shootTimer <= 0 && b.x < worldW - 20) {
            const highShot = Math.random() > 0.55;
            w.projectiles.push({
              x: b.x + 12,
              y: highShot ? groundY - 125 : groundY - 56,
              vx: -(effectiveSpeed * 0.95 + 120),
              vy: 0,
              w: 52,
              h: 52,
              slotId: pickEnemyProjectileSlot(true),
              fromHero: false,
              active: true,
            });
            b.shootTimer = difficulty === 'gentle' ? 2.1 : difficulty === 'normal' ? 1.65 : 1.3;
          }

          // Hero vs Boss collision (stomp from above OR guard/damage)
          const hx = heroX + 18;
          const hy = w.heroY + 14;
          const hw = heroW - 36;
          const hh = heroH - 22;
          const bx = b.x + 20;
          const by = b.y + 18;
          const bw = b.w - 40;
          const bh = b.h - 24;

          if (hx < bx + bw && hx + hw > bx && hy < by + bh && hy + hh > by) {
            const heroBottom = w.heroY + heroH;
            const isStomp = w.heroVy > -20 && heroBottom <= b.y + b.h * 0.55;
            if (isStomp) {
              w.heroVy = cfg.jumpVel * 0.85;
              w.jumpsUsed = 1;
              damageBoss(b.x + b.w / 2, b.y + 24);
            } else if (isGuarding) {
              w.invulnTimer = 0.7;
              w.heroVy = -260;
              soundFx.playGuardBlock();
              emitDust(heroX + heroW, w.heroY + 45, '#38BDF8', 10);
              w.popups.push({ x: heroX + 45, y: w.heroY - 10, text: '¡Bloqueo!', life: 0.8, color: '#0284C7' });
            } else {
              applyHeroDamage(b.x + 30, b.y + b.h / 2);
            }
          }
        }

        // Update Finale: Quicksand + Megasuperestrella
        if (w.finaleActive) {
          for (const q of w.quicksands) {
            q.x -= effectiveSpeed * 0.78 * dt;
          }
          w.quicksands = w.quicksands.filter((q) => q.x + q.w > -60);

          if (w.megaStar && !w.megaStar.collected) {
            w.megaStar.x -= effectiveSpeed * 0.78 * dt;
            // Keep Megasuperestrella reachable if it scrolls past hero without pickup
            if (w.megaStar.x < heroX + 40 && w.megaStar.x < -80) {
              w.megaStar.x = worldW + 80;
            }

            const cx = heroX + heroW / 2;
            const cy = w.heroY + heroH / 2;
            const dx = cx - w.megaStar.x;
            const dy = cy - w.megaStar.y;
            const reach = w.megaStar.r + 48;
            if (dx * dx + dy * dy <= reach * reach) {
              w.megaStar.collected = true;
              w.bonusPoints += 500;
              w.stars += 10;
              const finalScore = Math.floor(w.distance + w.bonusPoints);
              setHudScore(finalScore);
              setHudStars(w.stars);
              const beat = finalScore > highScore && finalScore > 0;
              if (beat) {
                onUpdateHighScore(finalScore);
                setIsNewRecord(true);
              }
              soundFx.playVictory();
              setGameState('VICTORY');
              rafId = requestAnimationFrame(tick);
              return;
            }
          }
        }

        // Forgiving inner hero hitbox
        const hx = heroX + 18;
        const hy = w.heroY + 14 + w.sinkDepth * 0.4;
        const hw = heroW - 36;
        const hh = heroH - 22;

        // Update Projectiles (Hero & Enemy)
        for (const p of w.projectiles) {
          if (!p.active) continue;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          if (p.x > worldW + 80 || p.x < -80) {
            p.active = false;
            continue;
          }

          if (p.fromHero) {
            // Hero projectile vs Enemy projectiles
            for (const ep of w.projectiles) {
              if (!ep.active || ep.fromHero) continue;
              if (
                p.x < ep.x + ep.w &&
                p.x + p.w > ep.x &&
                p.y < ep.y + ep.h &&
                p.y + p.h > ep.y
              ) {
                p.active = false;
                ep.active = false;
                w.bonusPoints += 10;
                emitDust(ep.x + ep.w / 2, ep.y + ep.h / 2, '#38BDF8', 8);
                w.popups.push({ x: ep.x, y: ep.y - 10, text: '+10', life: 0.7, color: '#0284C7' });
                soundFx.playCollect();
                break;
              }
            }
            if (!p.active) continue;

            // Hero projectile vs Obstacles/Enemies
            for (const obs of w.obstacles) {
              if (obs.defeated) continue;
              if (
                p.x < obs.x + obs.w &&
                p.x + p.w > obs.x &&
                p.y < obs.y + obs.h &&
                p.y + p.h > obs.y
              ) {
                p.active = false;
                obs.defeated = true;
                w.bonusPoints += 20;
                soundFx.playStomp();
                w.poofs.push({
                  x: obs.x + obs.w / 2,
                  y: obs.y + obs.h / 2,
                  size: 76,
                  life: 0.34,
                  maxLife: 0.34,
                });
                emitDust(obs.x + obs.w / 2, obs.y + obs.h / 2, '#FACC15', 10);
                w.popups.push({
                  x: obs.x + obs.w / 2,
                  y: obs.y - 8,
                  text: '¡PUM! +20',
                  life: 0.85,
                  color: '#EA580C',
                });
                spawnEnemyReward(obs.x + obs.w / 2, obs.y + obs.h * 0.4);
                break;
              }
            }
            if (!p.active) continue;

            // Hero projectile vs Final Boss
            if (w.boss.active && !w.boss.defeated) {
              const b = w.boss;
              if (
                p.x < b.x + b.w - 14 &&
                p.x + p.w > b.x + 14 &&
                p.y < b.y + b.h - 14 &&
                p.y + p.h > b.y + 14
              ) {
                p.active = false;
                damageBoss(p.x + p.w / 2, p.y + p.h / 2);
              }
            }
          } else {
            // Enemy projectile vs Hero
            const hit =
              hx < p.x + p.w - 8 &&
              hx + hw > p.x + 8 &&
              hy < p.y + p.h - 8 &&
              hy + hh > p.y + 8;
            if (hit) {
              p.active = false;
              if (isGuarding) {
                w.bonusPoints += 5;
                soundFx.playGuardBlock();
                emitDust(p.x, p.y + p.h / 2, '#38BDF8', 10);
                w.popups.push({
                  x: heroX + 60,
                  y: w.heroY - 8,
                  text: '¡Bloqueo! +5',
                  life: 0.8,
                  color: '#0284C7',
                });
              } else {
                applyHeroDamage(p.x, p.y + p.h / 2);
              }
            }
          }
        }
        w.projectiles = w.projectiles.filter((p) => p.active);

        // Update Obstacles / Enemies (shooting + stomp elimination + collision)
        for (const obs of w.obstacles) {
          if (obs.defeated) continue;
          obs.x -= effectiveSpeed * dt;

          // Enemy throws projectile when in comfortable sight ahead of hero
          if (!obs.hasShot && obs.x < worldW - 40 && obs.x > heroX + 200) {
            obs.shootTimer -= dt;
            if (obs.shootTimer <= 0) {
              obs.hasShot = true;
              w.projectiles.push({
                x: obs.x - 10,
                y: obs.y + obs.h * 0.3,
                vx: -(effectiveSpeed + 115),
                vy: 0,
                w: 44,
                h: 44,
                slotId: pickEnemyProjectileSlot(false),
                fromHero: false,
                active: true,
              });
            }
          }

          const ox = obs.x + 10;
          const oy = obs.y + 8;
          const ow = obs.w - 20;
          const oh = obs.h - 14;
          const hit = hx < ox + ow && hx + hw > ox && hy < oy + oh && hy + hh > oy;

          if (hit) {
            const heroBottom = w.heroY + heroH;
            const isStomp = w.heroVy > -45 && heroBottom <= obs.y + obs.h * 0.65;

            if (isStomp) {
              // Stomping enemy eliminates it, bounces hero, and pops out a prize!
              obs.defeated = true;
              w.heroVy = cfg.jumpVel * 0.64;
              w.jumpsUsed = 1;
              w.bonusPoints += 25;
              soundFx.playStomp();
              w.poofs.push({
                x: obs.x + obs.w / 2,
                y: obs.y + obs.h / 2,
                size: 84,
                life: 0.36,
                maxLife: 0.36,
              });
              emitDust(obs.x + obs.w / 2, obs.y + obs.h / 2, '#FACC15', 11);
              w.popups.push({
                x: obs.x + obs.w / 2,
                y: obs.y - 12,
                text: '¡Aplastado! +25',
                life: 0.9,
                color: '#16A34A',
              });
              spawnEnemyReward(obs.x + obs.w / 2, obs.y + obs.h * 0.35);
            } else if (isGuarding) {
              // Guard knocks enemy away safely!
              obs.defeated = true;
              w.bonusPoints += 10;
              soundFx.playGuardBlock();
              emitDust(obs.x + obs.w / 2, obs.y + obs.h / 2, '#38BDF8', 10);
              w.popups.push({
                x: heroX + 54,
                y: w.heroY - 10,
                text: '¡Bloqueo!',
                life: 0.8,
                color: '#0284C7',
              });
            } else {
              applyHeroDamage(obs.x + obs.w / 2, obs.y + obs.h / 2);
            }
          }
        }
        w.obstacles = w.obstacles.filter((o) => !o.defeated && o.x + o.w > -60);

        // Update Collectibles (including popped-out enemy prizes hovering in mid-air)
        for (const col of w.collectibles) {
          if (col.fromEnemy) {
            col.x += (col.vx ?? -60) * dt;
            col.vy = (col.vy ?? 0) + 640 * dt;
            col.y += col.vy * dt;
            const hoverY = groundY - 68;
            if (col.y > hoverY) {
              col.y = hoverY;
              col.vy = 0;
              col.vx = -effectiveSpeed;
            }
          } else {
            col.x -= effectiveSpeed * dt;
          }
          if (col.collected) continue;

          const cx = heroX + heroW / 2;
          const cy = w.heroY + heroH / 2;
          const dx = cx - col.x;
          const dy = cy - col.y;
          const reach = col.r + (col.fromEnemy ? 58 : 44);
          if (dx * dx + dy * dy <= reach * reach) {
            col.collected = true;
            if (col.kind === 'powerup') {
              w.shieldTimer = 6.5;
              setHasShield(true);
              if (w.lives < w.maxLives) {
                w.lives += 1;
                setHudLives(w.lives);
              }
              w.bonusPoints += 25;
              soundFx.playPowerup();
              emitDust(col.x, col.y, '#F472B6', 12);
              w.popups.push({
                x: col.x,
                y: col.y - 12,
                text: '+Escudo!',
                life: 1.0,
                color: '#DB2777',
              });
            } else {
              w.stars += 1;
              w.bonusPoints += col.fromEnemy ? 15 : 10;
              setHudStars(w.stars);
              soundFx.playCollect();
              emitDust(col.x, col.y, '#FACC15', 7);
              w.popups.push({
                x: col.x,
                y: col.y - 10,
                text: col.fromEnemy ? '+15 ¡Premio!' : '+10',
                life: 0.78,
                color: '#D97706',
              });
            }
          }
        }
        w.collectibles = w.collectibles.filter((c) => !c.collected && c.x > -60);

        // Update Poofs, Particles & Popups
        for (const pf of w.poofs) pf.life -= dt;
        w.poofs = w.poofs.filter((pf) => pf.life > 0);

        for (const p of w.particles) {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vy += 260 * dt;
          p.life -= dt;
        }
        w.particles = w.particles.filter((p) => p.life > 0);

        for (const pop of w.popups) {
          pop.y -= 45 * dt;
          pop.life -= dt;
        }
        w.popups = w.popups.filter((pop) => pop.life > 0);

        setHudScore(Math.floor(w.distance + w.bonusPoints));
      }

      // --- RENDER SCENE ---
      ctx.clearRect(0, 0, worldW, worldH);

      // 1. Background parallax (Level 1 vs Level 2)
      const useL2Bg = w.level === 2;
      const bgImg = useL2Bg
        ? spritesRef.current.background_2?.isCustom
          ? imgs.background_2
          : spritesRef.current.background?.isCustom
            ? imgs.background
            : imgs.background_2
        : imgs.background;

      if (bgImg && bgImg.naturalWidth > 0 && bgImg.naturalHeight > 0) {
        // Keep exact natural aspect ratio (no horizontal stretching on wide screens)
        const bgTileW = Math.max(1, (bgImg.naturalWidth / bgImg.naturalHeight) * worldH);
        const shift = ((w.bgScroll % bgTileW) + bgTileW) % bgTileW;
        for (let bx = -shift; bx < worldW + bgTileW; bx += bgTileW) {
          ctx.drawImage(bgImg, bx, 0, bgTileW + 1, worldH);
        }
        // Subtle twilight glow tint if Level 2 is reusing Level 1's custom background
        if (useL2Bg && !spritesRef.current.background_2?.isCustom && spritesRef.current.background?.isCustom) {
          ctx.fillStyle = 'rgba(79, 70, 229, 0.18)';
          ctx.fillRect(0, 0, worldW, worldH);
        }
      } else {
        ctx.fillStyle = useL2Bg ? '#312E81' : '#E0F2FE';
        ctx.fillRect(0, 0, worldW, worldH);
      }

      // 2. Sky decor parallax (applies selected landscape filter)
      const filteredMap = useL2Bg ? filteredDecorRef.current.l2 : filteredDecorRef.current.l1;
      const skySlot: SpriteSlotId =
        w.level === 2 && spritesRef.current.sky_decor_2?.isCustom
          ? 'sky_decor_2'
          : w.level === 2 && !spritesRef.current.sky_decor?.isCustom
            ? 'sky_decor_2'
            : 'sky_decor';
      const skyImg = filteredMap[skySlot] || imgs[skySlot];
      if (skyImg) {
        ctx.save();
        if (decorFilterRef.current === 'pixel') ctx.imageSmoothingEnabled = false;
        for (const s of w.skyDecor) {
          drawSpriteFit(ctx, skyImg, s.x, s.y, 120 * s.scale, 70 * s.scale, false);
        }
        ctx.restore();
      }

      // 2b. Giant slow-parallax background scenery behind the running lane
      let hasBgDecor = false;
      for (const d of w.decorItems) {
        if (d.layer !== 'bg') continue;
        const dImg = filteredMap[d.slotId] || imgs[d.slotId];
        if (dImg) {
          hasBgDecor = true;
          ctx.save();
          if (decorFilterRef.current === 'pixel') {
            ctx.imageSmoothingEnabled = false;
          } else if (decorFilterRef.current === 'none') {
            ctx.globalAlpha = 0.85;
            ctx.shadowColor = useL2Bg ? 'rgba(224, 231, 255, 0.45)' : 'rgba(255, 255, 255, 0.72)';
            ctx.shadowBlur = 10;
          }
          drawSpriteFit(ctx, dImg, d.x, groundY - d.h + 18, d.w, d.h, true);
          ctx.restore();
        }
      }

      // Soft horizon depth veil between background scenery and the foreground running track
      if (hasBgDecor) {
        ctx.save();
        const mistGrad = ctx.createLinearGradient(0, groundY - 34, 0, groundY + 6);
        mistGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
        mistGrad.addColorStop(
          1,
          useL2Bg ? 'rgba(49, 46, 129, 0.24)' : 'rgba(240, 249, 255, 0.42)'
        );
        ctx.fillStyle = mistGrad;
        ctx.fillRect(0, groundY - 34, worldW, 40);
        ctx.restore();
      }

      // 3. Repeating infinite ground
      const groundImg =
        w.level === 2
          ? spritesRef.current.ground_2?.isCustom
            ? imgs.ground_2
            : spritesRef.current.ground?.isCustom
              ? imgs.ground
              : imgs.ground_2
          : imgs.ground;
      if (groundImg && groundImg.naturalWidth > 0 && groundImg.naturalHeight > 0) {
        const tileW = Math.max(24, (groundImg.naturalWidth / groundImg.naturalHeight) * groundH);
        const offset = ((w.groundScroll % tileW) + tileW) % tileW;
        for (let gx = -offset; gx < worldW + tileW; gx += tileW) {
          ctx.drawImage(groundImg, gx, groundY, tileW + 1, groundH);
        }
      } else {
        ctx.fillStyle = w.level === 2 ? '#EA580C' : '#22C55E';
        ctx.fillRect(0, groundY, worldW, 24);
        ctx.fillStyle = w.level === 2 ? '#7C2D12' : '#B45309';
        ctx.fillRect(0, groundY + 24, worldW, groundH - 24);
      }

      // 3b. Quicksand patches (appear after defeating Final Boss!)
      const timeSec = now / 1000;
      for (const q of w.quicksands) {
        const qImg = imgs.quicksand;
        ctx.save();
        if (qImg) {
          const wobble = Math.sin(timeSec * 6) * 2;
          ctx.drawImage(qImg, q.x, groundY - 12 + wobble, q.w, q.h);
        } else {
          ctx.fillStyle = '#D97706';
          ctx.beginPath();
          ctx.ellipse(q.x + q.w / 2, groundY + 12, q.w / 2, 18, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // 4. Star Ring (Level 1 -> Level 2 portal)
      if (w.starRing && !w.starRing.collected) {
        const sr = w.starRing;
        const pulse = 1 + Math.sin(timeSec * 6) * 0.06;
        ctx.save();
        ctx.translate(sr.x + sr.w / 2, sr.y + sr.h / 2);
        ctx.scale(pulse, pulse);
        // Subtle golden aura
        ctx.fillStyle = 'rgba(250, 204, 21, 0.22)';
        ctx.beginPath();
        ctx.ellipse(0, 0, sr.w * 0.52, sr.h * 0.54, 0, 0, Math.PI * 2);
        ctx.fill();
        drawSpriteFit(ctx, imgs.star_ring, -sr.w / 2, -sr.h / 2, sr.w, sr.h, false);
        ctx.restore();
      }

      // 4b. Megasuperestrella (Final victory prize!)
      if (w.megaStar && !w.megaStar.collected) {
        const ms = w.megaStar;
        const bob = Math.sin(timeSec * 5) * 8;
        const pulse = 1 + Math.sin(timeSec * 7) * 0.08;
        ctx.save();
        ctx.translate(ms.x, ms.y + bob);
        ctx.scale(pulse, pulse);
        ctx.fillStyle = 'rgba(250, 204, 21, 0.28)';
        ctx.beginPath();
        ctx.arc(0, 0, ms.r + 14, 0, Math.PI * 2);
        ctx.fill();
        drawSpriteFit(ctx, imgs.mega_star, -ms.r, -ms.r, ms.r * 2, ms.r * 2, false);
        ctx.restore();
      }

      // Helper: crisp 4-point sparkle star for collectibles
      const drawSparkle = (cx: number, cy: number, size: number, color: string) => {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(0, -size);
        ctx.quadraticCurveTo(size * 0.22, -size * 0.22, size, 0);
        ctx.quadraticCurveTo(size * 0.22, size * 0.22, 0, size);
        ctx.quadraticCurveTo(-size * 0.22, size * 0.22, -size, 0);
        ctx.quadraticCurveTo(-size * 0.22, -size * 0.22, 0, -size);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      };

      // Helper: red "!" pre-shot warning badge above enemies/boss
      const drawWarningBadge = (cx: number, cy: number, pulsePhase: number) => {
        const sc = 1 + Math.sin(pulsePhase * 18) * 0.12;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(sc, sc);
        ctx.fillStyle = '#DC2626';
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 16px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('!', 0, 1);
        ctx.restore();
      };

      // 5. Collectibles (Golden glow + gentle pulse + floating sparkles)
      for (const col of w.collectibles) {
        const bobAmp = col.fromEnemy ? 4 : 8;
        const bobY = col.y + Math.sin(timeSec * 5.4 + col.bobOffset) * bobAmp;
        const pulse = 1 + Math.sin(timeSec * 6.2 + col.bobOffset) * 0.06;
        const img =
          col.kind === 'powerup'
            ? imgs.powerup || imgs.collectible
            : imgs[col.slotId] || imgs.collectible;

        ctx.save();
        if (col.kind === 'powerup') {
          const haloR = col.r + 16;
          const grad = ctx.createRadialGradient(col.x, bobY, col.r * 0.2, col.x, bobY, haloR);
          grad.addColorStop(0, 'rgba(244, 114, 182, 0.52)');
          grad.addColorStop(0.65, 'rgba(236, 72, 153, 0.2)');
          grad.addColorStop(1, 'rgba(236, 72, 153, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(col.x, bobY, haloR, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = 'rgba(236, 72, 153, 0.7)';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(col.x, bobY, col.r + 6 + Math.sin(timeSec * 8) * 2.5, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          // Warm golden aura so collectibles immediately read as friendly prizes
          const haloR = col.r + 15;
          const grad = ctx.createRadialGradient(col.x, bobY, col.r * 0.15, col.x, bobY, haloR);
          grad.addColorStop(0, 'rgba(254, 240, 138, 0.72)');
          grad.addColorStop(0.6, 'rgba(250, 204, 21, 0.34)');
          grad.addColorStop(1, 'rgba(250, 204, 21, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(col.x, bobY, haloR, 0, Math.PI * 2);
          ctx.fill();

          // Soft pulsing golden ring
          ctx.strokeStyle = 'rgba(245, 158, 11, 0.62)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(col.x, bobY, col.r + 4 + Math.sin(timeSec * 7 + col.bobOffset) * 2, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Draw sprite with gentle pulse
        ctx.translate(col.x, bobY);
        ctx.scale(pulse, pulse);
        drawSpriteFit(ctx, img, -col.r, -col.r, col.r * 2, col.r * 2, false);
        ctx.restore();

        // Orbiting twinkle sparkles
        const spAngle = timeSec * 2.6 + col.bobOffset;
        const spDist = col.r + 8;
        const sp1Size = 4 + Math.sin(timeSec * 9 + col.bobOffset) * 2;
        const sp2Size = 3.5 + Math.cos(timeSec * 9 + col.bobOffset) * 1.8;
        drawSparkle(
          col.x + Math.cos(spAngle) * spDist,
          bobY + Math.sin(spAngle) * spDist,
          Math.max(1.5, sp1Size),
          col.kind === 'powerup' ? '#FBCFE8' : '#FEF08A'
        );
        drawSparkle(
          col.x - Math.cos(spAngle) * (spDist - 2),
          bobY - Math.sin(spAngle) * (spDist - 2),
          Math.max(1.5, sp2Size),
          '#FFFFFF'
        );
      }

      // 6. Obstacles / Enemies (Red danger shadow/aura + pre-shot "!" cue)
      for (const obs of w.obstacles) {
        const img = imgs[obs.slotId] || imgs.obstacle_ground_1;
        const cx = obs.x + obs.w / 2;
        const cy = obs.y + obs.h / 2;

        ctx.save();
        if (obs.isAir) {
          // Subtle pulsing red danger halo behind flying enemies
          const airBob = Math.sin(timeSec * 6.5 + obs.x * 0.02) * 5;
          const auraR = Math.max(obs.w, obs.h) * 0.62;
          const grad = ctx.createRadialGradient(cx, cy + airBob, 8, cx, cy + airBob, auraR);
          grad.addColorStop(0, 'rgba(239, 68, 68, 0.32)');
          grad.addColorStop(0.7, 'rgba(220, 38, 38, 0.14)');
          grad.addColorStop(1, 'rgba(220, 38, 38, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(cx, cy + airBob, auraR, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = 'rgba(239, 68, 68, 0.5)';
          ctx.lineWidth = 2;
          ctx.setLineDash([6, 5]);
          ctx.beginPath();
          ctx.ellipse(cx, cy + airBob, obs.w * 0.52, obs.h * 0.52, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);

          drawSpriteFit(ctx, img, obs.x, obs.y + airBob, obs.w, obs.h, false);
        } else {
          // Crimson ground shadow + subtle danger rim underneath ground enemies
          ctx.fillStyle = 'rgba(185, 28, 28, 0.34)';
          ctx.beginPath();
          ctx.ellipse(cx, groundY + 1, obs.w * 0.48, 9, 0, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = 'rgba(127, 29, 29, 0.38)';
          ctx.beginPath();
          ctx.ellipse(cx, groundY + 1, obs.w * 0.32, 5, 0, 0, Math.PI * 2);
          ctx.fill();

          // Soft red danger aura behind enemy
          const auraR = Math.max(obs.w, obs.h) * 0.58;
          const grad = ctx.createRadialGradient(cx, cy + 4, 8, cx, cy + 4, auraR);
          grad.addColorStop(0, 'rgba(239, 68, 68, 0.24)');
          grad.addColorStop(0.7, 'rgba(220, 38, 38, 0.08)');
          grad.addColorStop(1, 'rgba(220, 38, 38, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(cx, cy + 4, auraR, 0, Math.PI * 2);
          ctx.fill();

          // Subtle stomping wobble so enemies feel alive & distinct from static decor
          const stompBounce = Math.abs(Math.sin(timeSec * 8 + obs.x * 0.015)) * 3;
          drawSpriteFit(ctx, img, obs.x, obs.y - stompBounce, obs.w, obs.h, true);
        }
        ctx.restore();

        // Pre-shot "!" danger warning shortly before enemy throws projectile
        if (
          !obs.hasShot &&
          obs.shootTimer > 0 &&
          obs.shootTimer <= 0.48 &&
          obs.x < worldW - 15 &&
          obs.x > heroX + 140
        ) {
          drawWarningBadge(cx, obs.y - 16, timeSec);
        }
      }

      // 6b. Final Boss
      if (w.boss.active && !w.boss.defeated) {
        const b = w.boss;
        const isHurt = b.hurtTimer > 0;
        const shakeX = isHurt ? (Math.random() - 0.5) * 10 : 0;
        const bossImg =
          isHurt && spritesRef.current.boss_hurt?.isCustom
            ? imgs.boss_hurt
            : isHurt && !spritesRef.current.boss_idle?.isCustom
              ? imgs.boss_hurt
              : imgs.boss_idle;
        ctx.save();
        // Boss menacing crimson shadow & aura
        ctx.fillStyle = 'rgba(185, 28, 28, 0.35)';
        ctx.beginPath();
        ctx.ellipse(b.x + b.w / 2, groundY + 2, b.w * 0.44, 12, 0, 0, Math.PI * 2);
        ctx.fill();

        const bossGrad = ctx.createRadialGradient(
          b.x + b.w / 2,
          b.y + b.h / 2,
          20,
          b.x + b.w / 2,
          b.y + b.h / 2,
          b.w * 0.62
        );
        bossGrad.addColorStop(0, 'rgba(239, 68, 68, 0.28)');
        bossGrad.addColorStop(1, 'rgba(239, 68, 68, 0)');
        ctx.fillStyle = bossGrad;
        ctx.beginPath();
        ctx.arc(b.x + b.w / 2, b.y + b.h / 2, b.w * 0.62, 0, Math.PI * 2);
        ctx.fill();

        if (isHurt && !spritesRef.current.boss_hurt?.isCustom) {
          ctx.globalAlpha = 0.72;
        }
        drawSpriteFit(ctx, bossImg, b.x + shakeX, b.y, b.w, b.h, true);
        ctx.restore();

        if (b.shootTimer > 0 && b.shootTimer <= 0.45) {
          drawWarningBadge(b.x + b.w * 0.3, b.y - 14, timeSec);
        }
      }

      // 6c. Projectiles (Red danger aura for enemy shots, sky-blue aura for hero shots)
      for (const p of w.projectiles) {
        const img = imgs[p.slotId] || (p.fromHero ? imgs.hero_1_projectile : imgs.enemy_projectile_1);
        const pcx = p.x + p.w / 2;
        const pcy = p.y + p.h / 2;
        const r = Math.max(p.w, p.h) * 0.56;

        ctx.save();
        if (p.fromHero) {
          const grad = ctx.createRadialGradient(pcx, pcy, 4, pcx, pcy, r + 8);
          grad.addColorStop(0, 'rgba(56, 189, 248, 0.42)');
          grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(pcx, pcy, r + 8, 0, Math.PI * 2);
          ctx.fill();
          drawSpriteFit(ctx, img, p.x, p.y, p.w, p.h, false);
        } else {
          // Clear red danger glow + pulsing outline on incoming enemy projectiles
          const grad = ctx.createRadialGradient(pcx, pcy, 4, pcx, pcy, r + 10);
          grad.addColorStop(0, 'rgba(239, 68, 68, 0.55)');
          grad.addColorStop(0.65, 'rgba(249, 115, 22, 0.25)');
          grad.addColorStop(1, 'rgba(239, 68, 68, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(pcx, pcy, r + 10, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = 'rgba(220, 38, 38, 0.72)';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(pcx, pcy, r + 2 + Math.sin(timeSec * 14) * 2, 0, Math.PI * 2);
          ctx.stroke();

          ctx.translate(pcx, pcy);
          ctx.rotate(-timeSec * 5.5);
          drawSpriteFit(ctx, img, -p.w / 2, -p.h / 2, p.w, p.h, false);
        }
        ctx.restore();
      }

      // 6d. Stomp / Hit Poof effects
      for (const pf of w.poofs) {
        const progress = 1 - pf.life / pf.maxLife;
        const sc = 0.65 + progress * 0.55;
        ctx.save();
        ctx.globalAlpha = Math.max(0, pf.life / pf.maxLife);
        ctx.translate(pf.x, pf.y);
        ctx.scale(sc, sc);
        drawSpriteFit(ctx, imgs.stomp_poof, -pf.size / 2, -pf.size / 2, pf.size, pf.size, false);
        ctx.restore();
      }

      // 7. Particles
      for (const p of w.particles) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 8. Hero character (with Attack & Guard poses!)
      const drawRotatedHero = (
        img: HTMLImageElement | undefined,
        x: number,
        y: number,
        width: number,
        height: number,
        angle: number
      ) => {
        if (!img) return;
        ctx.save();
        const cx = x + width / 2;
        const cy = y + height * 0.65;
        ctx.translate(cx, cy);
        ctx.rotate(angle);
        drawSpriteFit(ctx, img, -width / 2, -height * 0.65, width, height, true);
        ctx.restore();
      };

      const isCurrentlyGuarding = (w.guardHeld || w.guardTapTimer > 0) && w.guardEnergy > 0.06;
      const isCurrentlyAttacking = w.attackAnimTimer > 0;
      const blinkHide = w.invulnTimer > 0 && Math.floor(w.invulnTimer * 14) % 2 === 0;

      if (!blinkHide) {
        const onGround = w.heroY >= groundY - heroH - 2;
        const customHero1Frames = HERO1_RUN_SLOTS.filter((id) => spritesRef.current[id]?.isCustom);
        const hero1Frames = customHero1Frames.length > 0 ? customHero1Frames : HERO1_RUN_SLOTS;
        const hero1Slot = hero1Frames[w.runFrame % hero1Frames.length];
        const hero1RunImg = imgs[hero1Slot] || imgs.hero_run_1;
        const hero2RunImg = imgs.hero_2 || imgs.hero_run_1;

        const isHero2 = activeHeroRef.current === '2';
        let heroImg = isHero2 ? hero2RunImg : hero1RunImg;
        let lungeX = 0;

        if (isCurrentlyAttacking) {
          lungeX = 8;
          const atkSlot: SpriteSlotId = isHero2 ? 'hero_2_attack' : 'hero_1_attack';
          if (spritesRef.current[atkSlot]?.isCustom || (!isHero2 && customHero1Frames.length === 0) || (isHero2 && !spritesRef.current.hero_2?.isCustom)) {
            heroImg = imgs[atkSlot] || heroImg;
          }
        } else if (isCurrentlyGuarding) {
          const grdSlot: SpriteSlotId = isHero2 ? 'hero_2_guard' : 'hero_1_guard';
          if (spritesRef.current[grdSlot]?.isCustom || (!isHero2 && customHero1Frames.length === 0) || (isHero2 && !spritesRef.current.hero_2?.isCustom)) {
            heroImg = imgs[grdSlot] || heroImg;
          }
        }

        const airTilt = onGround ? 0 : Math.max(-0.14, Math.min(0.11, w.heroVy * 0.00018));
        const hero2GroundBob = onGround && !isCurrentlyGuarding ? -Math.abs(Math.sin(w.hero2WalkPhase)) * 5 : 0;
        const hero2GroundTilt = onGround && !isCurrentlyGuarding ? Math.sin(w.hero2WalkPhase) * 0.045 : airTilt;

        drawRotatedHero(
          heroImg,
          heroX + lungeX,
          w.heroY + w.sinkDepth + (isHero2 ? hero2GroundBob : 0),
          heroW,
          heroH,
          isCurrentlyAttacking ? 0.07 : isHero2 ? hero2GroundTilt : airTilt
        );
      }

      // Guard protective arc aura
      if (isCurrentlyGuarding) {
        ctx.save();
        ctx.strokeStyle = '#0EA5E9';
        ctx.fillStyle = 'rgba(14, 165, 233, 0.16)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(heroX + heroW / 2 + 8, w.heroY + heroH / 2 + w.sinkDepth, 50, -Math.PI * 0.6, Math.PI * 0.6);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Active shield powerup bubble
      if (w.shieldTimer > 0) {
        ctx.save();
        ctx.strokeStyle =
          w.shieldTimer < 1.5 && Math.floor(w.shieldTimer * 10) % 2 === 0 ? '#93C5FD' : '#3B82F6';
        ctx.fillStyle = 'rgba(59, 130, 246, 0.14)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(heroX + heroW / 2, w.heroY + heroH / 2 + w.sinkDepth, 56, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // 8b. Optional foreground decorative framing along the bottom soil strip
      if (decorForegroundRef.current) {
        for (const d of w.decorItems) {
          if (d.layer !== 'fg') continue;
          const dImg = filteredMap[d.slotId] || imgs[d.slotId];
          if (dImg) {
            ctx.save();
            if (decorFilterRef.current === 'pixel') ctx.imageSmoothingEnabled = false;
            ctx.globalAlpha = decorFilterRef.current === 'none' ? 0.94 : 0.9;
            ctx.shadowColor = 'rgba(15, 23, 42, 0.24)';
            ctx.shadowBlur = 6;
            ctx.shadowOffsetY = 2;
            const fgY = Math.max(groundY + 12, worldH - d.h + 10);
            drawSpriteFit(ctx, dImg, d.x, fgY, d.w, d.h, true);
            ctx.restore();
          }
        }
      }

      // 9. Floating popups
      for (const pop of w.popups) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, pop.life * 1.4);
        ctx.font = 'bold 20px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 4;
        ctx.strokeText(pop.text, pop.x, pop.y);
        ctx.fillStyle = pop.color;
        ctx.fillText(pop.text, pop.x, pop.y);
        ctx.restore();
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [difficulty, emitDust, highScore, onUpdateHighScore, setupLevel]);

  const cleanHero1 = hero1Name.trim() || 'Héroe 1';
  const cleanHero2 = hero2Name.trim() || 'Héroe 2';
  const activeRunnerLabel = activeHero === '2' ? cleanHero2 : cleanHero1;
  const activeNameSprite =
    activeHero === '2' ? sprites.cover_hero_2_name : sprites.cover_hero_1_name;

  const customHero1Frames = HERO1_RUN_SLOTS.filter((id) => sprites[id]?.isCustom);
  const hero1PreviewFrames = customHero1Frames.length > 0 ? customHero1Frames : HERO1_RUN_SLOTS;
  const hero1PreviewSlot = hero1PreviewFrames[titleAnimFrame % hero1PreviewFrames.length];

  const introEnemySlots = useMemo(
    () => getLevelEnemyPool(currentLevel, sprites).preview,
    [currentLevel, sprites]
  );

  const introCollectibleSlots = useMemo(() => {
    const customPrizes = COLLECTIBLE_SLOTS.filter((id) => sprites[id]?.isCustom);
    const basePrizes: SpriteSlotId[] = customPrizes.length > 0 ? customPrizes : ['collectible'];
    return [...basePrizes, 'powerup' as SpriteSlotId];
  }, [sprites]);

  return (
    <div className="flex h-full w-full flex-col px-1.5 py-1 sm:px-3 sm:py-2">
      {/* Compact Top Game Bar */}
      <div className="mb-1 flex shrink-0 items-center justify-between gap-2 sm:mb-1.5">
        <div className="flex min-w-0 items-baseline gap-2.5">
          <h1 className="font-hand truncate text-lg font-normal tracking-normal text-slate-900 sm:text-2xl">
            {gameTitle}
          </h1>
          <span className="shrink-0 text-xs font-semibold text-slate-500">
            Nivel {currentLevel} / 2
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={onToggleMute}
            title={muted ? 'Activar sonido' : 'Silenciar sonido'}
            className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white p-1.5 text-slate-700 transition-colors hover:bg-slate-50"
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>

          {gameState === 'PLAYING' && (
            <button
              type="button"
              onClick={() => setGameState('PAUSED')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap sm:px-3"
            >
              <Pause className="h-3.5 w-3.5" />
              Pausa
            </button>
          )}
        </div>
      </div>

      {/* Game Frame (maximizes viewport width & height without scrollbars) */}
      <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-slate-200 bg-slate-900 shadow-sm sm:rounded-2xl">
        {/* In-game HUD Bar */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-200/80 bg-white px-2.5 py-1.5 sm:gap-4 sm:px-4 sm:py-2">
          {/* Active Hero Name & Lives */}
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <div className="flex items-center gap-1.5 border-r border-slate-200 pr-2 sm:gap-2 sm:pr-3">
              <img
                src={activeHero === '2' ? sprites.hero_2?.dataUrl : sprites.hero_run_1?.dataUrl}
                alt={activeRunnerLabel}
                className="h-6 w-6 rounded object-contain sm:h-7 sm:w-7"
              />
              {activeNameSprite?.isCustom ? (
                <img
                  src={activeNameSprite.dataUrl}
                  alt={activeRunnerLabel}
                  className="h-5 max-w-[78px] object-contain sm:h-6 sm:max-w-[130px]"
                />
              ) : (
                <span className="max-w-[82px] truncate text-xs font-semibold text-slate-800 sm:max-w-[140px]">
                  {activeRunnerLabel}
                </span>
              )}
            </div>

            <div className="flex items-center gap-0.5 sm:gap-1" aria-label={`Vidas: ${hudLives}`}>
              {Array.from({ length: DIFFICULTY_CONFIG[difficulty].hearts }).map((_, i) => {
                const alive = i < hudLives;
                return (
                  <img
                    key={i}
                    src={sprites.heart?.dataUrl}
                    alt={alive ? 'Vida' : 'Vida perdida'}
                    className={`h-4 w-4 object-contain transition-opacity sm:h-5 sm:w-5 ${
                      alive ? 'opacity-100' : 'opacity-20 grayscale'
                    }`}
                  />
                );
              })}
              {hasShield && (
                <span className="ml-1 text-[11px] font-semibold text-blue-600 sm:ml-2 sm:text-xs">
                  · Escudo
                </span>
              )}
            </div>
          </div>

          {/* Level Progress Bar (Desktop & Wide) */}
          {gameState === 'PLAYING' && !hudBoss.active && (
            <div className="hidden min-w-[130px] max-w-[190px] flex-1 items-center gap-2 md:flex">
              <span className="text-[11px] font-medium text-slate-500 whitespace-nowrap">
                {currentLevel === 1 ? 'Anillo' : 'Jefe'}
              </span>
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full rounded-full bg-blue-600 transition-all duration-150"
                  style={{ width: `${hudProgress}%` }}
                />
              </div>
              <span className="font-mono text-[11px] font-semibold text-slate-600 tabular-nums">
                {hudProgress}%
              </span>
            </div>
          )}

          {/* Scoreboard */}
          <div className="flex shrink-0 items-center gap-2.5 text-xs sm:gap-4 sm:text-sm">
            <div className="flex items-center gap-1">
              <img
                src={sprites.collectible?.dataUrl}
                alt="Premios"
                className="h-4 w-4 object-contain sm:h-5 sm:w-5"
              />
              <span className="font-mono font-semibold text-slate-900 tabular-nums">{hudStars}</span>
            </div>
            <div className="text-slate-600">
              <span className="hidden sm:inline">Puntos: </span>
              <span className="font-mono font-bold text-slate-900 tabular-nums">{hudScore}</span>
            </div>
            <div className="hidden text-slate-500 sm:block">
              Récord:{' '}
              <span className="font-mono font-semibold text-slate-700 tabular-nums">
                {Math.max(highScore, hudScore)}
              </span>
            </div>
          </div>
        </div>

        {/* Interactive Canvas Stage */}
        <div ref={stageRef} className="relative min-h-0 w-full flex-1 select-none overflow-hidden bg-sky-50">
          <canvas
            ref={canvasRef}
            onPointerDown={(e) => {
              e.preventDefault();
              if (gameState === 'PLAYING') triggerJump();
            }}
            className="block h-full w-full cursor-pointer touch-none"
          />

          {/* Top Canvas Boss HP Bar & Phase Cue */}
          {gameState === 'PLAYING' && (hudBoss.active || hudPhaseBanner) && (
            <div className="pointer-events-none absolute inset-x-3 top-2.5 flex flex-col items-center gap-1.5">
              {hudBoss.active && (
                <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white/95 px-3 py-1.5 shadow-sm backdrop-blur">
                  <div className="mb-1 flex items-center justify-between text-xs font-bold text-slate-900">
                    <span>Jefe Final</span>
                    <span className="font-mono text-red-600 tabular-nums">
                      HP {hudBoss.hp} / {hudBoss.maxHp}
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className="h-full rounded-full bg-red-600 transition-all duration-150"
                      style={{
                        width: `${hudBoss.maxHp > 0 ? Math.round((hudBoss.hp / hudBoss.maxHp) * 100) : 0}%`,
                      }}
                    />
                  </div>
                </div>
              )}

              {hudPhaseBanner && (
                <div className="rounded-lg border border-amber-200 bg-amber-50/95 px-3 py-1 text-center text-xs font-semibold text-amber-900 shadow-sm">
                  {hudPhaseBanner}
                </div>
              )}
            </div>
          )}

          {/* On-Screen Action Controls during Gameplay (Jump / Attack / Guard) */}
          {gameState === 'PLAYING' && (
            <div className="pointer-events-none absolute inset-x-3 bottom-3 flex items-end justify-between gap-2">
              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.preventDefault();
                  triggerJump();
                }}
                className="pointer-events-auto inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-300/90 bg-white/90 px-3.5 py-2 text-xs font-bold text-slate-900 shadow-sm backdrop-blur active:scale-95 sm:px-4 sm:text-sm"
              >
                <ArrowUp className="h-4 w-4 text-blue-600" />
                Saltar
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    setGuardHeld(true);
                  }}
                  onPointerUp={(e) => {
                    e.stopPropagation();
                    setGuardHeld(false);
                  }}
                  onPointerLeave={() => setGuardHeld(false)}
                  onPointerCancel={() => setGuardHeld(false)}
                  className={`pointer-events-auto inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold shadow-sm backdrop-blur transition-colors active:scale-95 sm:px-4 sm:text-sm ${
                    isGuardingUi
                      ? 'border-sky-600 bg-sky-600 text-white'
                      : 'border-slate-300/90 bg-white/90 text-slate-900'
                  }`}
                >
                  <Shield className="h-4 w-4" />
                  Cubrirse
                </button>

                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    triggerAttack();
                  }}
                  className="pointer-events-auto inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-amber-500 bg-amber-500 px-3.5 py-2 text-xs font-bold text-white shadow-sm active:scale-95 hover:bg-amber-600 sm:px-4 sm:text-sm"
                >
                  <Swords className="h-4 w-4" />
                  Atacar
                </button>
              </div>
            </div>
          )}

          {/* LEVEL INTRO OVERLAY — Shows Enemies ("Esquiva o derrota") vs Collectibles ("Atrapa") */}
          {gameState === 'LEVEL_INTRO' && (
            <div className="absolute inset-0 flex items-center justify-center overflow-hidden bg-slate-900/45 p-2 backdrop-blur-[2px] sm:p-3">
              <div className="flex max-h-full w-full max-w-xl flex-col rounded-2xl border border-slate-200 bg-white p-3 text-center shadow-xl sm:p-5 [@media(max-height:500px)]:max-w-2xl [@media(max-height:500px)]:p-2.5">
                {/* Header */}
                <div className="shrink-0 [@media(max-height:500px)]:flex [@media(max-height:500px)]:items-center [@media(max-height:500px)]:justify-between [@media(max-height:500px)]:gap-2 [@media(max-height:500px)]:text-left">
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold text-blue-600 [@media(max-height:500px)]:hidden">
                      {currentLevel === 1 ? 'Primera etapa' : 'Etapa final'}
                    </p>
                    <h2 className="font-hand text-xl leading-tight text-slate-900 sm:text-3xl [@media(max-height:500px)]:text-lg">
                      {currentLevel === 1 ? 'Nivel 1' : 'Nivel 2 — ¡Jefe Final!'}
                    </h2>
                    <p className="mt-0.5 text-[11px] text-slate-600 sm:text-sm [@media(max-height:500px)]:text-[11px]">
                      {currentLevel === 1
                        ? 'Brillo dorado = atrapa · Sombra roja = salta encima o ataca'
                        : '¡Al final espera el oponente enorme! Ataca o salta encima'}
                    </p>
                  </div>

                  {/* Landscape inline CTA so button is always prominent and easy to tap */}
                  <button
                    type="button"
                    onClick={beginLevelPlay}
                    className="hidden shrink-0 items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-blue-700 active:scale-95 [@media(max-height:500px)]:inline-flex"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    ¡A correr!
                  </button>
                </div>

                {/* Enemies vs Collectibles Grid (scroll-safe if needed, compact 2-col in landscape) */}
                <div className="my-2.5 grid min-h-0 flex-1 grid-cols-1 gap-2 overflow-y-auto sm:my-4 sm:grid-cols-2 sm:gap-3 [@media(max-height:500px)]:my-2 [@media(max-height:500px)]:grid-cols-2 [@media(max-height:500px)]:gap-2">
                  {/* Enemies: Esquiva o derrota */}
                  <div className="rounded-xl border border-red-200/90 bg-red-50/55 p-2 sm:p-3 [@media(max-height:500px)]:p-1.5">
                    <p className="mb-1.5 text-[11px] font-bold text-red-700 sm:mb-2 sm:text-xs [@media(max-height:500px)]:mb-1">
                      Esquiva o derrota
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
                      {introEnemySlots.map((slotId) => (
                        <div
                          key={slotId}
                          className="flex h-12 w-12 items-center justify-center rounded-lg border border-red-200 bg-white p-1 shadow-xs sm:h-16 sm:w-16 sm:p-1.5 [@media(max-height:500px)]:h-10 [@media(max-height:500px)]:w-10"
                        >
                          <img
                            src={sprites[slotId]?.dataUrl}
                            alt="Enemigo del nivel"
                            className="max-h-full max-w-full object-contain"
                          />
                        </div>
                      ))}
                      {currentLevel === 2 && (
                        <div className="flex flex-col items-center">
                          <div className="flex h-12 w-12 items-center justify-center rounded-lg border-2 border-red-400 bg-white p-1 shadow-xs sm:h-16 sm:w-16 sm:p-1.5 [@media(max-height:500px)]:h-10 [@media(max-height:500px)]:w-10">
                            <img
                              src={sprites.boss_idle?.dataUrl}
                              alt="Jefe final"
                              className="max-h-full max-w-full object-contain"
                            />
                          </div>
                          <span className="mt-0.5 text-[10px] font-bold text-red-700">Jefe final</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Collectibles: Atrapa */}
                  <div className="rounded-xl border border-amber-200/90 bg-amber-50/65 p-2 sm:p-3 [@media(max-height:500px)]:p-1.5">
                    <p className="mb-1.5 text-[11px] font-bold text-amber-800 sm:mb-2 sm:text-xs [@media(max-height:500px)]:mb-1">
                      Atrapa (brillo dorado)
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
                      {introCollectibleSlots.map((slotId) => {
                        const isShieldItem = slotId === 'powerup';
                        return (
                          <div key={slotId} className="flex flex-col items-center">
                            <div
                              className={`flex h-12 w-12 items-center justify-center rounded-full border-2 bg-white p-1 shadow-xs sm:h-16 sm:w-16 sm:p-1.5 [@media(max-height:500px)]:h-10 [@media(max-height:500px)]:w-10 ${
                                isShieldItem
                                  ? 'border-pink-300 ring-2 ring-pink-100'
                                  : 'border-amber-300 ring-2 ring-amber-100'
                              }`}
                            >
                              <img
                                src={sprites[slotId]?.dataUrl}
                                alt={isShieldItem ? 'Escudo' : 'Recolectable'}
                                className="max-h-full max-w-full object-contain"
                              />
                            </div>
                            {isShieldItem && (
                              <span className="mt-0.5 text-[10px] font-bold text-pink-700">Escudo</span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Portrait / Desktop pinned bottom CTA */}
                <button
                  type="button"
                  onClick={beginLevelPlay}
                  className="inline-flex w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-blue-700 active:scale-95 [@media(max-height:500px)]:hidden"
                >
                  <Play className="h-4 w-4 fill-current" />
                  ¡Listos, a correr!
                </button>
              </div>
            </div>
          )}

          {/* Title Menu Overlay */}
          {gameState === 'TITLE_MENU' && (
            <div className="absolute inset-0 flex items-center justify-center overflow-hidden bg-slate-900/35 p-2 backdrop-blur-[2px] sm:p-4">
              <div className="relative flex w-full max-w-md flex-col rounded-2xl border border-slate-200 bg-white p-3 text-center shadow-xl sm:max-w-lg sm:p-5 [@media(max-height:480px)]:max-w-2xl [@media(max-height:480px)]:grid [@media(max-height:480px)]:grid-cols-2 [@media(max-height:480px)]:items-center [@media(max-height:480px)]:gap-3 [@media(max-height:480px)]:p-3">
                {/* Cover Title & Decorative Elements */}
                <div className="[@media(max-height:480px)]:flex [@media(max-height:480px)]:flex-col [@media(max-height:480px)]:justify-center">
                  <div className="mb-1.5 flex items-center justify-center gap-2 sm:mb-2 sm:gap-3">
                    {sprites.cover_decor_1?.isCustom ? (
                      <img
                        src={sprites.cover_decor_1.dataUrl}
                        alt="Decoración de portada 1"
                        className="h-9 w-9 shrink-0 object-contain sm:h-12 sm:w-12"
                      />
                    ) : null}

                    <div className="min-w-0 flex-1">
                      {sprites.cover?.isCustom ? (
                        <img
                          src={sprites.cover.dataUrl}
                          alt={gameTitle}
                          className="mx-auto mb-0.5 max-h-11 object-contain sm:mb-1 sm:max-h-16 [@media(max-height:480px)]:max-h-10"
                        />
                      ) : null}
                      <h2 className="font-hand text-center text-xl leading-tight text-slate-900 sm:py-0.5 sm:text-[26px] [@media(max-height:480px)]:text-lg">
                        {gameTitle}
                      </h2>
                    </div>

                    {sprites.cover_decor_2?.isCustom ? (
                      <img
                        src={sprites.cover_decor_2.dataUrl}
                        alt="Decoración de portada 2"
                        className="h-9 w-9 shrink-0 object-contain sm:h-12 sm:w-12"
                      />
                    ) : null}
                  </div>

                  {sprites.cover_decor_3?.isCustom ? (
                    <img
                      src={sprites.cover_decor_3.dataUrl}
                      alt="Decoración de portada 3"
                      className="mx-auto mb-1.5 h-7 object-contain sm:mb-2 sm:h-9 [@media(max-height:480px)]:hidden"
                    />
                  ) : null}

                  <div className="hidden [@media(max-height:480px)]:block">
                    <div className="mb-2 grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1">
                      {(['gentle', 'normal', 'brisk'] as const).map((mode) => {
                        const active = difficulty === mode;
                        return (
                          <button
                            key={mode}
                            type="button"
                            onClick={() => onChangeDifficulty(mode)}
                            className={`rounded-md px-1.5 py-1 text-[11px] font-semibold transition-colors ${
                              active
                                ? 'bg-white text-slate-900 shadow-sm'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            {DIFFICULTY_CONFIG[mode].label}
                          </button>
                        );
                      })}
                    </div>
                    <button
                      type="button"
                      onClick={startGame}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-blue-700"
                    >
                      <Play className="h-4 w-4 fill-current" />
                      ¡Empezar a jugar!
                    </button>
                  </div>
                </div>

                <div>
                  <p className="mb-1.5 text-xs font-semibold text-slate-500 sm:mb-2">
                    Escoge a tu héroe
                  </p>

                  {/* 2 Visual Hero Selection Cards */}
                  <div className="mb-2.5 grid grid-cols-2 gap-2 sm:mb-3.5 sm:gap-3 [@media(max-height:480px)]:mb-0">
                    {/* Hero 1 Card */}
                    <button
                      type="button"
                      onClick={() => onChangeActiveHero('1')}
                      className={`group relative flex flex-col items-center rounded-xl border-2 p-2 transition-all sm:p-2.5 ${
                        activeHero === '1'
                          ? 'border-blue-600 bg-blue-50/70 ring-2 ring-blue-200'
                          : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/60'
                      }`}
                    >
                      <div className="mb-1 flex h-12 w-full items-center justify-center sm:mb-1.5 sm:h-16 [@media(max-height:480px)]:h-10">
                        <img
                          src={sprites[hero1PreviewSlot]?.dataUrl}
                          alt={cleanHero1}
                          className="max-h-full max-w-full object-contain"
                        />
                      </div>
                      <div className="flex h-6 w-full items-center justify-center sm:h-8">
                        {sprites.cover_hero_1_name?.isCustom ? (
                          <img
                            src={sprites.cover_hero_1_name.dataUrl}
                            alt={cleanHero1}
                            className="max-h-full max-w-full object-contain"
                          />
                        ) : (
                          <span className="truncate text-xs font-bold text-slate-900 sm:text-sm">
                            {cleanHero1}
                          </span>
                        )}
                      </div>
                      <span
                        className={`mt-1 inline-flex items-center gap-1 text-[10px] font-semibold sm:mt-1.5 sm:text-[11px] ${
                          activeHero === '1' ? 'text-blue-700' : 'text-slate-400'
                        }`}
                      >
                        {activeHero === '1' ? (
                          <>
                            <Check className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                            Elegido
                          </>
                        ) : (
                          'Tocar para elegir'
                        )}
                      </span>
                    </button>

                    {/* Hero 2 Card */}
                    <button
                      type="button"
                      onClick={() => onChangeActiveHero('2')}
                      className={`group relative flex flex-col items-center rounded-xl border-2 p-2 transition-all sm:p-2.5 ${
                        activeHero === '2'
                          ? 'border-blue-600 bg-blue-50/70 ring-2 ring-blue-200'
                          : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/60'
                      }`}
                    >
                      <div className="mb-1 flex h-12 w-full items-center justify-center sm:mb-1.5 sm:h-16 [@media(max-height:480px)]:h-10">
                        <img
                          src={sprites.hero_2?.dataUrl}
                          alt={cleanHero2}
                          className="max-h-full max-w-full object-contain"
                        />
                      </div>
                      <div className="flex h-6 w-full items-center justify-center sm:h-8">
                        {sprites.cover_hero_2_name?.isCustom ? (
                          <img
                            src={sprites.cover_hero_2_name.dataUrl}
                            alt={cleanHero2}
                            className="max-h-full max-w-full object-contain"
                          />
                        ) : (
                          <span className="truncate text-xs font-bold text-slate-900 sm:text-sm">
                            {cleanHero2}
                          </span>
                        )}
                      </div>
                      <span
                        className={`mt-1 inline-flex items-center gap-1 text-[10px] font-semibold sm:mt-1.5 sm:text-[11px] ${
                          activeHero === '2' ? 'text-blue-700' : 'text-slate-400'
                        }`}
                      >
                        {activeHero === '2' ? (
                          <>
                            <Check className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                            Elegido
                          </>
                        ) : (
                          'Tocar para elegir'
                        )}
                      </span>
                    </button>
                  </div>

                  {/* Portrait & Desktop Difficulty + CTA */}
                  <div className="[@media(max-height:480px)]:hidden">
                    <div className="mb-2.5 grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1 sm:mb-3.5 sm:gap-1.5">
                      {(['gentle', 'normal', 'brisk'] as const).map((mode) => {
                        const active = difficulty === mode;
                        return (
                          <button
                            key={mode}
                            type="button"
                            onClick={() => onChangeDifficulty(mode)}
                            className={`rounded-md px-1.5 py-1.5 text-[11px] font-semibold transition-colors sm:px-2 sm:text-xs ${
                              active
                                ? 'bg-white text-slate-900 shadow-sm'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            {DIFFICULTY_CONFIG[mode].label}
                          </button>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      onClick={startGame}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-blue-700 sm:px-6 sm:text-base"
                    >
                      <Play className="h-4 w-4 fill-current sm:h-5 sm:w-5" />
                      ¡Empezar a jugar!
                    </button>

                    <p className="mt-2 text-[11px] text-slate-500 sm:mt-2.5 sm:text-xs">
                      <strong>Espacio</strong> saltar · <strong>X</strong> atacar · <strong>Shift</strong> cubrirse (o usa los botones en pantalla)
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Pause Overlay */}
          {gameState === 'PAUSED' && (
            <div className="absolute inset-0 flex items-center justify-center overflow-hidden bg-slate-900/45 p-3 backdrop-blur-[2px]">
              <div className="w-full max-w-xs rounded-2xl border border-slate-200 bg-white p-4 text-center shadow-xl sm:p-6">
                <h2 className="mb-3 font-display text-lg font-bold text-slate-900 sm:mb-4 sm:text-xl">
                  Juego en pausa
                </h2>
                <div className="flex flex-col gap-2 sm:gap-2.5">
                  <button
                    type="button"
                    onClick={() => setGameState('PLAYING')}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
                  >
                    <Play className="h-4 w-4 fill-current" />
                    Seguir jugando
                  </button>
                  <button
                    type="button"
                    onClick={startGame}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <RotateCcw className="h-4 w-4" />
                    Reiniciar aventura
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* VICTORY Overlay (after defeating Boss, jumping Quicksand & grabbing Megasuperestrella!) */}
          {gameState === 'VICTORY' && (
            <div className="absolute inset-0 flex items-center justify-center overflow-hidden bg-slate-900/50 p-2 backdrop-blur-[2px] sm:p-3">
              <div className="flex max-h-full w-full max-w-sm flex-col overflow-y-auto rounded-2xl border border-amber-300 bg-white p-3.5 text-center shadow-xl sm:p-6 [@media(max-height:500px)]:max-w-lg [@media(max-height:500px)]:p-3">
                <div className="mb-1.5 flex items-center justify-center gap-3 [@media(max-height:500px)]:mb-1">
                  <img
                    src={activeHero === '2' ? sprites.hero_2?.dataUrl : sprites.hero_run_1?.dataUrl}
                    alt={activeRunnerLabel}
                    className="h-12 w-12 object-contain sm:h-14 sm:w-14 [@media(max-height:500px)]:h-9 [@media(max-height:500px)]:w-9"
                  />
                  <img
                    src={sprites.mega_star?.dataUrl}
                    alt="Megasuperestrella"
                    className="h-14 w-14 object-contain sm:h-16 sm:w-16 [@media(max-height:500px)]:h-10 [@media(max-height:500px)]:w-10"
                  />
                </div>
                {activeNameSprite?.isCustom ? (
                  <img
                    src={activeNameSprite.dataUrl}
                    alt={activeRunnerLabel}
                    className="mx-auto mb-1 h-6 max-w-[160px] object-contain sm:h-7 [@media(max-height:500px)]:hidden"
                  />
                ) : null}
                <h2 className="font-hand text-xl text-amber-600 sm:text-3xl [@media(max-height:500px)]:text-lg">
                  ¡Megasuperestrella conseguida!
                </h2>
                <p className="mt-0.5 text-xs text-slate-600 sm:text-sm [@media(max-height:500px)]:hidden">
                  ¡Venciste al Jefe Final y escapaste de las arenas movedizas!
                </p>

                <div className="my-2.5 grid grid-cols-2 gap-2.5 rounded-xl bg-amber-50/70 p-2.5 sm:my-4 sm:p-4 [@media(max-height:500px)]:my-2 [@media(max-height:500px)]:p-2">
                  <div>
                    <div className="text-[11px] text-slate-600 sm:text-xs">Puntos totales</div>
                    <div className="mt-0.5 font-mono text-lg font-bold text-slate-900 tabular-nums sm:text-2xl">
                      {hudScore}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-600 sm:text-xs">Premios recogidos</div>
                    <div className="mt-0.5 font-mono text-lg font-bold text-amber-600 tabular-nums sm:text-2xl">
                      {hudStars}
                    </div>
                  </div>
                </div>

                <div className="flex flex-col gap-1.5 sm:gap-2 [@media(max-height:500px)]:flex-row">
                  <button
                    type="button"
                    onClick={startGame}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-blue-700 sm:px-5 sm:py-2.5"
                  >
                    <Sparkles className="h-4 w-4" />
                    Jugar otra vez
                  </button>
                  <button
                    type="button"
                    onClick={() => setGameState('TITLE_MENU')}
                    className="rounded-lg px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 whitespace-nowrap"
                  >
                    Cambiar héroe
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Game Over Overlay */}
          {gameState === 'GAME_OVER' && (
            <div className="absolute inset-0 flex items-center justify-center overflow-hidden bg-slate-900/45 p-3 backdrop-blur-[2px]">
              <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-4 text-center shadow-xl sm:p-6 [@media(max-height:440px)]:max-w-md [@media(max-height:440px)]:p-3">
                {activeNameSprite?.isCustom ? (
                  <div className="mb-1.5 flex flex-col items-center gap-1 sm:mb-2">
                    <img
                      src={activeHero === '2' ? sprites.hero_2?.dataUrl : sprites.hero_run_1?.dataUrl}
                      alt={activeRunnerLabel}
                      className="h-10 w-10 object-contain sm:h-12 sm:w-12 [@media(max-height:440px)]:hidden"
                    />
                    <img
                      src={activeNameSprite.dataUrl}
                      alt={activeRunnerLabel}
                      className="h-6 max-w-[170px] object-contain sm:h-8 sm:max-w-[200px]"
                    />
                    <h2 className="font-display text-lg font-bold text-slate-900 sm:text-xl">
                      {isNewRecord ? '¡Nuevo récord!' : '¡Gran aventura!'}
                    </h2>
                  </div>
                ) : (
                  <h2 className="font-display text-xl font-bold text-slate-900 sm:text-2xl">
                    {isNewRecord
                      ? `¡Nuevo récord, ${activeRunnerLabel}!`
                      : `¡Gran aventura, ${activeRunnerLabel}!`}
                  </h2>
                )}
                <p className="mt-0.5 text-xs text-slate-600 sm:mt-1 sm:text-sm [@media(max-height:440px)]:hidden">
                  {isNewRecord
                    ? 'Superaste tu mejor puntaje anterior.'
                    : '¿Listo para intentarlo otra vez?'}
                </p>

                <div className="my-3 grid grid-cols-2 gap-2.5 rounded-xl bg-slate-50 p-3 sm:my-5 sm:gap-3 sm:p-4 [@media(max-height:440px)]:my-2 [@media(max-height:440px)]:p-2">
                  <div>
                    <div className="text-[11px] text-slate-500 sm:text-xs">Puntos totales</div>
                    <div className="mt-0.5 font-mono text-xl font-bold text-slate-900 tabular-nums sm:text-2xl">
                      {hudScore}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500 sm:text-xs">Premios recogidos</div>
                    <div className="mt-0.5 font-mono text-xl font-bold text-amber-600 tabular-nums sm:text-2xl">
                      {hudStars}
                    </div>
                  </div>
                </div>

                <div className="flex flex-col gap-1.5 sm:gap-2">
                  <button
                    type="button"
                    onClick={startGame}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-blue-700 sm:py-3"
                  >
                    <RotateCcw className="h-4 w-4" />
                    Jugar otra vez
                  </button>
                  <button
                    type="button"
                    onClick={() => setGameState('TITLE_MENU')}
                    className="rounded-lg px-4 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 sm:py-2"
                  >
                    Cambiar héroe o dificultad
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
