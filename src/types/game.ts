export type SpriteSlotId =
  | 'hero_run_1'
  | 'hero_run_2'
  | 'hero_run_3'
  | 'hero_run_4'
  | 'hero_run_5'
  | 'hero_1_attack'
  | 'hero_1_guard'
  | 'hero_1_projectile'
  | 'hero_2'
  | 'hero_2_attack'
  | 'hero_2_guard'
  | 'hero_2_projectile'
  | 'obstacle_ground_1'
  | 'obstacle_ground_2'
  | 'obstacle_ground_3'
  | 'obstacle_ground_4'
  | 'obstacle_ground_5'
  | 'obstacle_ground_6'
  | 'obstacle_ground_7'
  | 'obstacle_air'
  | 'level2_enemy_1'
  | 'level2_enemy_2'
  | 'level2_enemy_3'
  | 'enemy_projectile_1'
  | 'enemy_projectile_2'
  | 'enemy_projectile_3'
  | 'boss_idle'
  | 'boss_hurt'
  | 'boss_projectile'
  | 'star_ring'
  | 'mega_star'
  | 'quicksand'
  | 'stomp_poof'
  | 'collectible'
  | 'collectible_2'
  | 'collectible_3'
  | 'collectible_4'
  | 'powerup'
  | 'heart'
  | 'ground'
  | 'background'
  | 'ground_2'
  | 'background_2'
  | 'sky_decor'
  | 'sky_decor_2'
  | 'decor_1'
  | 'decor_2'
  | 'decor_3'
  | 'decor_4'
  | 'decor_5'
  | 'cover'
  | 'cover_hero_1_name'
  | 'cover_hero_2_name'
  | 'cover_decor_1'
  | 'cover_decor_2'
  | 'cover_decor_3';

export type GameDifficulty = 'gentle' | 'normal' | 'brisk';

export type DecorFilterMode =
  | 'none'
  | 'blur'
  | 'tint'
  | 'sketch'
  | 'pixel'
  | 'diorama3d'
  | 'clay3d'
  | 'anaglyph3d';

export type GameState =
  | 'TITLE_MENU'
  | 'LEVEL_INTRO'
  | 'PLAYING'
  | 'PAUSED'
  | 'GAME_OVER'
  | 'VICTORY';

export interface CropRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface UploadedSheet {
  id: string;
  name: string;
  dataUrl: string;
  width: number;
  height: number;
  createdAt: number;
}

export interface SpriteAsset {
  slotId: SpriteSlotId;
  dataUrl: string;
  width: number;
  height: number;
  isCustom: boolean;
  sourceSheetId?: string;
  updatedAt: number;
}

export type SlotCategory =
  | 'hero'
  | 'obstacles'
  | 'boss_levels'
  | 'rewards'
  | 'decor'
  | 'cover_art'
  | 'world';

export interface SlotDefinition {
  id: SpriteSlotId;
  label: string;
  category: SlotCategory;
  categoryLabel: string;
  hint: string;
  requiredForCore: boolean;
  defaultRemoveBg: boolean;
  defaultTrim: boolean;
  recommendedOrientation: string;
}

export const SLOT_CATEGORY_ORDER: SlotCategory[] = [
  'hero',
  'boss_levels',
  'obstacles',
  'rewards',
  'world',
  'decor',
  'cover_art',
];

export const SLOT_DEFINITIONS: SlotDefinition[] = [
  // PROTAGONISTAS Y ACCIONES
  {
    id: 'hero_run_1',
    label: 'Héroe 1 caminando (1)',
    category: 'hero',
    categoryLabel: 'Protagonistas y acciones',
    hint: 'Dibujo 1 de la secuencia para caminar del Héroe 1 (mirando a la derecha).',
    requiredForCore: true,
    defaultRemoveBg: true,
    defaultTrim: true,
    recommendedOrientation: 'Mirando a la derecha →',
  },
  {
    id: 'hero_run_2',
    label: 'Héroe 1 caminando (2)',
    category: 'hero',
    categoryLabel: 'Protagonistas y acciones',
    hint: 'Dibujo 2 de la secuencia para caminar del Héroe 1.',
    requiredForCore: false,
    defaultRemoveBg: true,
    defaultTrim: true,
    recommendedOrientation: 'Mirando a la derecha →',
  },
  {
    id: 'hero_run_3',
    label: 'Héroe 1 caminando (3)',
    category: 'hero',
    categoryLabel: 'Protagonistas y acciones',
    hint: 'Dibujo 3 de la secuencia para caminar del Héroe 1.',
    requiredForCore: false,
    defaultRemoveBg: true,
    defaultTrim: true,
    recommendedOrientation: 'Mirando a la derecha →',
  },
  {
    id: 'hero_run_4',
    label: 'Héroe 1 caminando (4)',
    category: 'hero',
    categoryLabel: 'Protagonistas y acciones',
    hint: 'Dibujo 4 de la secuencia para caminar del Héroe 1.',
    requiredForCore: false,
    defaultRemoveBg: true,
    defaultTrim: true,
    recommendedOrientation: 'Mirando a la derecha →',
  },
  {
    id: 'hero_run_5',
    label: 'Héroe 1 caminando (5)',
    category: 'hero',
    categoryLabel: 'Protagonistas y acciones',
    hint: 'Dibujo 5 de la secuencia para caminar del Héroe 1.',
    requiredForCore: false,
    defaultRemoveBg: true,
    defaultTrim: true,
    recommendedOrientation: 'Mirando a la derecha →',
  },
  {
    id: 'hero_1_attack',
    label: 'Héroe 1 atacando',
    category: 'hero',
    categoryLabel: 'Protagonistas y acciones',
    hint: 'Pose del Héroe 1 cuando presiona el botón de atacar.',
    requiredForCore: false,
    defaultRemoveBg: true,
    defaultTrim: true,
    recommendedOrientation: 'Mirando a la derecha →',
  },
  {
    id: 'hero_1_guard',
    label: 'Héroe 1 cubriéndose',
    category: 'hero',
    categoryLabel: 'Protagonistas y acciones',
    hint: 'Pose del Héroe 1 protegiéndose de ataques enemigos.',
    requiredForCore: false,
    defaultRemoveBg: true,
    defaultTrim: true,
    recommendedOrientation: 'Mirando a la derecha →',
  },
  {
    id: 'hero_1_projectile',
    label: 'Poder de ataque (Héroe 1)',
    category: 'hero',
    categoryLabel: 'Protagonistas y acciones',
    hint: 'Rayo, bola de energía o golpe que lanza Héroe 1 al atacar.',
    requiredForCore: false,
    defaultRemoveBg: true,
    defaultTrim: true,
    recommendedOrientation: 'Mirando a la derecha →',
  },
  {
    id: 'hero_2',
    label: 'Héroe 2 (dibujo único)',
    category: 'hero',
    categoryLabel: 'Protagonistas y acciones',
    hint: 'Dibujo principal del segundo héroe (se anima con un brinquito suave al correr).',
    requiredForCore: false,
    defaultRemoveBg: true,
    defaultTrim: true,
    recommendedOrientation: 'Mirando a la derecha →',
  },
  {
    id: 'hero_2_attack',
    label: 'Héroe 2 atacando',
    category: 'hero',
    categoryLabel: 'Protagonistas y acciones',
    hint: 'Pose del Héroe 2 cuando presiona el botón de atacar.',
    requiredForCore: false,
    defaultRemoveBg: true,
    defaultTrim: true,
    recommendedOrientation: 'Mirando a la derecha →',
  },
  {
    id: 'hero_2_guard',
    label: 'Héroe 2 cubriéndose',
    category: 'hero',
    categoryLabel: 'Protagonistas y acciones',
    hint: 'Pose del Héroe 2 protegiéndose de los proyectiles enemigos.',
    requiredForCore: false,
    defaultRemoveBg: true,
    defaultTrim: true,
    recommendedOrientation: 'Mirando a la derecha →',
  },
  {
    id: 'hero_2_projectile',
    label: 'Poder de ataque (Héroe 2)',
    category: 'hero',
    categoryLabel: 'Protagonistas y acciones',
    hint: 'Poder que lanza Héroe 2 al atacar (opcional: si no subes, usa el del Héroe 1).',
    requiredForCore: false,
    defaultRemoveBg: true,
    defaultTrim: true,
    recommendedOrientation: 'Mirando a la derecha →',
  },

  // NIVELES, JEFE FINAL Y ARENAS MOVEDIZAS
  {
    id: 'star_ring',
    label: 'Anillo estelar (portal)',
    category: 'boss_levels',
    categoryLabel: 'Niveles, Jefe Final y especiales',
    hint: 'Anillo brillante que aparece al final del Nivel 1 para viajar al Nivel 2.',
    requiredForCore: false,
    defaultRemoveBg: true,
    defaultTrim: true,
    recommendedOrientation: 'Vertical / Redondo',
  },
  {
    id: 'boss_idle',
    label: 'Jefe final enorme',
    category: 'boss_levels',
    categoryLabel: 'Niveles, Jefe Final y especiales',
    hint: 'Oponente gigante que aparece al final del Nivel 2.',
    requiredForCore: false,
    defaultRemoveBg: true,
    defaultTrim: true,
    recommendedOrientation: 'Mirando a la izquierda ←',
  },
  {
    id: 'boss_hurt',
    label: 'Jefe final herido (opcional)',
    category: 'boss_levels',
    categoryLabel: 'Niveles, Jefe Final y especiales',
    hint: 'Cara de ¡auch! o enojado del jefe cuando recibe un golpe.',
    requiredForCore: false,
    defaultRemoveBg: true,
    defaultTrim: true,
    recommendedOrientation: 'Mirando a la izquierda ←',
  },
  {
    id: 'boss_projectile',
    label: 'Ataque del jefe final (opcional)',
    category: 'boss_levels',
    categoryLabel: 'Niveles, Jefe Final y especiales',
    hint: 'Proyectil grande que lanza el jefe final (si no subes, usa proyectiles enemigos).',
    requiredForCore: false,
    defaultRemoveBg: true,
    defaultTrim: true,
    recommendedOrientation: 'Mirando a la izquierda ←',
  },
  {
    id: 'mega_star',
    label: 'Megasuperestrella',
    category: 'boss_levels',
    categoryLabel: 'Niveles, Jefe Final y especiales',
    hint: 'Gran premio brillante que aparece al derrotar al jefe final.',
    requiredForCore: false,
    defaultRemoveBg: true,
    defaultTrim: true,
    recommendedOrientation: 'Cuadrado / Estrella',
  },
  {
    id: 'quicksand',
    label: 'Arenas movedizas',
    category: 'boss_levels',
    categoryLabel: 'Niveles, Jefe Final y especiales',
    hint: 'Pozo o remolino de arena que aparece en el suelo al vencer al jefe final.',
    requiredForCore: false,
    defaultRemoveBg: true,
    defaultTrim: true,
    recommendedOrientation: 'Horizontal',
  },
  {
    id: 'stomp_poof',
    label: 'Efecto "¡PUM!" (opcional)',
    category: 'boss_levels',
    categoryLabel: 'Niveles, Jefe Final y especiales',
    hint: 'Nubecita o explosión cómic al eliminar un enemigo saltando encima.',
    requiredForCore: false,
    defaultRemoveBg: true,
    defaultTrim: true,
    recommendedOrientation: 'Cualquier ángulo',
  },

  // OBSTÁCULOS, ENEMIGOS Y PROYECTILES
  {
    id: 'obstacle_ground_1',
    label: 'Enemigo / Obstáculo 1',
    category: 'obstacles',
    categoryLabel: 'Enemigos y proyectiles',
    hint: 'Enemigo o monstruito del Nivel 1 (puedes saltar encima para eliminarlo).',
    requiredForCore: true,
    defaultRemoveBg: true,
    defaultTrim: true,
    recommendedOrientation: 'Mirando a la izquierda ←',
  },
  {
    id: 'obstacle_ground_2',
    label: 'Enemigo / Obstáculo 2',
    category: 'obstacles',
    categoryLabel: 'Enemigos y proyectiles',
    hint: 'Segundo enemigo del camino para darle variedad.',
    requiredForCore: false,
    defaultRemoveBg: true,
    defaultTrim: true,
    recommendedOrientation: 'Mirando a la izquierda ←',
  },
  {
    id: 'obstacle_ground_3',
    label: 'Enemigo / Obstáculo 3',
    category: 'obstacles',
    categoryLabel: 'Enemigos y proyectiles',
    hint: 'Tercer enemigo de suelo.',
    requiredForCore: false,
    defaultRemoveBg: true,
    defaultTrim: true,
    recommendedOrientation: 'Mirando a la izquierda ←',
  },
  {
    id: 'obstacle_ground_4',
    label: 'Enemigo / Obstáculo 4',
    category: 'obstacles',
    categoryLabel: 'Enemigos y proyectiles',
    hint: 'Cuarto enemigo de suelo.',
    requiredForCore: false,
    defaultRemoveBg: true,
    defaultTrim: true,
    recommendedOrientation: 'Mirando a la izquierda ←',
  },
  {
    id: 'obstacle_ground_5',
    label: 'Enemigo / Obstáculo 5',
    category: 'obstacles',
    categoryLabel: 'Enemigos y proyectiles',
    hint: 'Quinto enemigo de suelo.',
    requiredForCore: false,
    defaultRemoveBg: true,
    defaultTrim: true,
    recommendedOrientation: 'Mirando a la izquierda ←',
  },
  {
    id: 'obstacle_ground_6',
    label: 'Enemigo / Obstáculo 6',
    category: 'obstacles',
    categoryLabel: 'Enemigos y proyectiles',
    hint: 'Sexto enemigo de suelo.',
    requiredForCore: false,
    defaultRemoveBg: true,
    defaultTrim: true,
    recommendedOrientation: 'Mirando a la izquierda ←',
  },
  {
    id: 'obstacle_ground_7',
    label: 'Enemigo / Obstáculo 7',
    category: 'obstacles',
    categoryLabel: 'Enemigos y proyectiles',
    hint: 'Séptimo enemigo de suelo.',
    requiredForCore: false,
    defaultRemoveBg: true,
    defaultTrim: true,
    recommendedOrientation: 'Mirando a la izquierda ←',
  },
  {
    id: 'obstacle_air',
    label: 'Enemigo volador',
    category: 'obstacles',
    categoryLabel: 'Enemigos y proyectiles',
    hint: 'Pájaro, abeja, ovni o nube que vuela a media altura.',
    requiredForCore: false,
    defaultRemoveBg: true,
    defaultTrim: true,
    recommendedOrientation: 'Mirando a la izquierda ←',
  },
  {
    id: 'level2_enemy_1',
    label: 'Enemigo Nivel 2 (1)',
    category: 'obstacles',
    categoryLabel: 'Enemigos y proyectiles',
    hint: 'Enemigo exclusivo del Nivel 2 (opcional: si no subes, se reparten los de arriba).',
    requiredForCore: false,
    defaultRemoveBg: true,
    defaultTrim: true,
    recommendedOrientation: 'Mirando a la izquierda ←',
  },
  {
    id: 'level2_enemy_2',
    label: 'Enemigo Nivel 2 (2)',
    category: 'obstacles',
    categoryLabel: 'Enemigos y proyectiles',
    hint: 'Segundo enemigo exclusivo del Nivel 2.',
    requiredForCore: false,
    defaultRemoveBg: true,
    defaultTrim: true,
    recommendedOrientation: 'Mirando a la izquierda ←',
  },
  {
    id: 'level2_enemy_3',
    label: 'Enemigo Nivel 2 (3)',
    category: 'obstacles',
    categoryLabel: 'Enemigos y proyectiles',
    hint: 'Tercer enemigo exclusivo del Nivel 2.',
    requiredForCore: false,
    defaultRemoveBg: true,
    defaultTrim: true,
    recommendedOrientation: 'Mirando a la izquierda ←',
  },
  {
    id: 'enemy_projectile_1',
    label: 'Proyectil enemigo 1',
    category: 'obstacles',
    categoryLabel: 'Enemigos y proyectiles',
    hint: 'Objeto que lanzan los enemigos (bola de fuego, piedra, rayo, baba...).',
    requiredForCore: false,
    defaultRemoveBg: true,
    defaultTrim: true,
    recommendedOrientation: 'Mirando a la izquierda ←',
  },
  {
    id: 'enemy_projectile_2',
    label: 'Proyectil enemigo 2',
    category: 'obstacles',
    categoryLabel: 'Enemigos y proyectiles',
    hint: 'Segundo tipo de proyectil que pueden lanzar los enemigos.',
    requiredForCore: false,
    defaultRemoveBg: true,
    defaultTrim: true,
    recommendedOrientation: 'Mirando a la izquierda ←',
  },
  {
    id: 'enemy_projectile_3',
    label: 'Proyectil enemigo 3',
    category: 'obstacles',
    categoryLabel: 'Enemigos y proyectiles',
    hint: 'Tercer tipo de proyectil enemigo.',
    requiredForCore: false,
    defaultRemoveBg: true,
    defaultTrim: true,
    recommendedOrientation: 'Mirando a la izquierda ←',
  },

  // PREMIOS E INTERFAZ
  {
    id: 'collectible',
    label: 'Premio 1 (Puntos)',
    category: 'rewards',
    categoryLabel: 'Premios e interfaz',
    hint: 'Estrella, moneda, fruta o dulce que suma puntos y sale al eliminar enemigos.',
    requiredForCore: true,
    defaultRemoveBg: true,
    defaultTrim: true,
    recommendedOrientation: 'Cualquier ángulo',
  },
  {
    id: 'collectible_2',
    label: 'Premio 2 (Puntos)',
    category: 'rewards',
    categoryLabel: 'Premios e interfaz',
    hint: 'Segundo premio distinto que aparece en el camino para sumar puntos.',
    requiredForCore: false,
    defaultRemoveBg: true,
    defaultTrim: true,
    recommendedOrientation: 'Cualquier ángulo',
  },
  {
    id: 'collectible_3',
    label: 'Premio 3 (Puntos)',
    category: 'rewards',
    categoryLabel: 'Premios e interfaz',
    hint: 'Tercer premio coleccionable (fruta, gema, juguete, moneda...).',
    requiredForCore: false,
    defaultRemoveBg: true,
    defaultTrim: true,
    recommendedOrientation: 'Cualquier ángulo',
  },
  {
    id: 'collectible_4',
    label: 'Premio 4 (Puntos)',
    category: 'rewards',
    categoryLabel: 'Premios e interfaz',
    hint: 'Cuarto premio coleccionable para variar las recompensas.',
    requiredForCore: false,
    defaultRemoveBg: true,
    defaultTrim: true,
    recommendedOrientation: 'Cualquier ángulo',
  },
  {
    id: 'powerup',
    label: 'Premio especial (Escudo)',
    category: 'rewards',
    categoryLabel: 'Premios e interfaz',
    hint: 'Da un escudo protector y recupera una vida.',
    requiredForCore: false,
    defaultRemoveBg: true,
    defaultTrim: true,
    recommendedOrientation: 'Cualquier ángulo',
  },
  {
    id: 'heart',
    label: 'Ícono de vida',
    category: 'rewards',
    categoryLabel: 'Premios e interfaz',
    hint: 'Corazón o mini-carita para mostrar las vidas en pantalla.',
    requiredForCore: false,
    defaultRemoveBg: true,
    defaultTrim: true,
    recommendedOrientation: 'Cuadrado',
  },

  // ESCENARIO (NIVEL 1 Y NIVEL 2)
  {
    id: 'ground',
    label: 'Suelo Nivel 1',
    category: 'world',
    categoryLabel: 'Escenario (Nivel 1 y Nivel 2)',
    hint: 'Tira horizontal de pasto, camino o tierra que se repite en el Nivel 1.',
    requiredForCore: true,
    defaultRemoveBg: false,
    defaultTrim: false,
    recommendedOrientation: 'Horizontal ancho',
  },
  {
    id: 'background',
    label: 'Fondo Nivel 1',
    category: 'world',
    categoryLabel: 'Escenario (Nivel 1 y Nivel 2)',
    hint: 'Paisaje lejano del Nivel 1. Desactiva quitafondo si está todo pintado.',
    requiredForCore: false,
    defaultRemoveBg: false,
    defaultTrim: false,
    recommendedOrientation: 'Horizontal completo',
  },
  {
    id: 'ground_2',
    label: 'Suelo Nivel 2 (opcional)',
    category: 'world',
    categoryLabel: 'Escenario (Nivel 1 y Nivel 2)',
    hint: 'Suelo diferente para el Nivel 2 (si no subes, se reutiliza el del Nivel 1).',
    requiredForCore: false,
    defaultRemoveBg: false,
    defaultTrim: false,
    recommendedOrientation: 'Horizontal ancho',
  },
  {
    id: 'background_2',
    label: 'Fondo Nivel 2',
    category: 'world',
    categoryLabel: 'Escenario (Nivel 1 y Nivel 2)',
    hint: 'Paisaje del Nivel 2 (espacio, volcán, noche, desierto...). Desactiva quitafondo si está todo pintado.',
    requiredForCore: false,
    defaultRemoveBg: false,
    defaultTrim: false,
    recommendedOrientation: 'Horizontal completo',
  },

  // OBJETOS DECORATIVOS
  {
    id: 'sky_decor',
    label: 'Adorno del cielo (Nivel 1)',
    category: 'decor',
    categoryLabel: 'Objetos decorativos',
    hint: 'Nube, planeta o globo que pasa flotando despacio por el cielo en Nivel 1.',
    requiredForCore: false,
    defaultRemoveBg: true,
    defaultTrim: true,
    recommendedOrientation: 'Horizontal',
  },
  {
    id: 'sky_decor_2',
    label: 'Adorno del cielo (Nivel 2)',
    category: 'decor',
    categoryLabel: 'Objetos decorativos',
    hint: 'Nube, luna, planeta o cometa flotando en el cielo del Nivel 2 (opcional).',
    requiredForCore: false,
    defaultRemoveBg: true,
    defaultTrim: true,
    recommendedOrientation: 'Horizontal',
  },
  {
    id: 'decor_1',
    label: 'Objeto decorativo 1',
    category: 'decor',
    categoryLabel: 'Objetos decorativos',
    hint: 'Árbol, flor, casa o adorno que pasa por el fondo sin chocar.',
    requiredForCore: false,
    defaultRemoveBg: true,
    defaultTrim: true,
    recommendedOrientation: 'Cualquier ángulo',
  },
  {
    id: 'decor_2',
    label: 'Objeto decorativo 2',
    category: 'decor',
    categoryLabel: 'Objetos decorativos',
    hint: 'Segundo adorno para el paisaje del juego (no hace daño).',
    requiredForCore: false,
    defaultRemoveBg: true,
    defaultTrim: true,
    recommendedOrientation: 'Cualquier ángulo',
  },
  {
    id: 'decor_3',
    label: 'Objeto decorativo 3',
    category: 'decor',
    categoryLabel: 'Objetos decorativos',
    hint: 'Tercer adorno de paisaje (arbustos, letreros, hongos, etc.).',
    requiredForCore: false,
    defaultRemoveBg: true,
    defaultTrim: true,
    recommendedOrientation: 'Cualquier ángulo',
  },
  {
    id: 'decor_4',
    label: 'Objeto decorativo 4',
    category: 'decor',
    categoryLabel: 'Objetos decorativos',
    hint: 'Cuarto adorno que acompaña la aventura en el fondo.',
    requiredForCore: false,
    defaultRemoveBg: true,
    defaultTrim: true,
    recommendedOrientation: 'Cualquier ángulo',
  },
  {
    id: 'decor_5',
    label: 'Objeto decorativo 5',
    category: 'decor',
    categoryLabel: 'Objetos decorativos',
    hint: 'Quinto adorno decorativo para darle vida al escenario.',
    requiredForCore: false,
    defaultRemoveBg: true,
    defaultTrim: true,
    recommendedOrientation: 'Cualquier ángulo',
  },

  // PORTADA Y TÍTULO
  {
    id: 'cover',
    label: 'Portada / Título',
    category: 'cover_art',
    categoryLabel: 'Portada y título',
    hint: 'Dibujo o letrero principal para mostrar en la pantalla inicial.',
    requiredForCore: false,
    defaultRemoveBg: true,
    defaultTrim: true,
    recommendedOrientation: 'Horizontal',
  },
  {
    id: 'cover_hero_1_name',
    label: 'Nombre Héroe 1 (Portada)',
    category: 'cover_art',
    categoryLabel: 'Portada y título',
    hint: 'Letrero o nombre dibujado a mano del primer héroe para la portada.',
    requiredForCore: false,
    defaultRemoveBg: true,
    defaultTrim: true,
    recommendedOrientation: 'Horizontal',
  },
  {
    id: 'cover_hero_2_name',
    label: 'Nombre Héroe 2 (Portada)',
    category: 'cover_art',
    categoryLabel: 'Portada y título',
    hint: 'Letrero o nombre dibujado a mano del segundo héroe para la portada.',
    requiredForCore: false,
    defaultRemoveBg: true,
    defaultTrim: true,
    recommendedOrientation: 'Horizontal',
  },
  {
    id: 'cover_decor_1',
    label: 'Decoración de portada 1',
    category: 'cover_art',
    categoryLabel: 'Portada y título',
    hint: 'Adorno dibujado (estrella, rayo, corona, corazón...) para decorar la portada.',
    requiredForCore: false,
    defaultRemoveBg: true,
    defaultTrim: true,
    recommendedOrientation: 'Cualquier ángulo',
  },
  {
    id: 'cover_decor_2',
    label: 'Decoración de portada 2',
    category: 'cover_art',
    categoryLabel: 'Portada y título',
    hint: 'Segundo adorno para acompañar el título en la pantalla inicial.',
    requiredForCore: false,
    defaultRemoveBg: true,
    defaultTrim: true,
    recommendedOrientation: 'Cualquier ángulo',
  },
  {
    id: 'cover_decor_3',
    label: 'Decoración de portada 3',
    category: 'cover_art',
    categoryLabel: 'Portada y título',
    hint: 'Tercer elemento decorativo para la portada del juego.',
    requiredForCore: false,
    defaultRemoveBg: true,
    defaultTrim: true,
    recommendedOrientation: 'Cualquier ángulo',
  },
];
