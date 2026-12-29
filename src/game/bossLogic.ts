/**
 * Pure boss state, phase scaling, and diverse attack pattern generator
 * for COLD MACARONY 3D Stage 6 (Boss Arena).
 */

export const BOSS_MAX_HP = 70;
export const BOSS_PLAYER_LIVES = 10;
export const BOSS_MUSIC_URL = "/assets/aistudio/boss_fight_5bf95bae.mp3";
export const BOSS_VOLUME_BOOST = 2.2;

export type BossAttackKind =
  | "spread"
  | "burst"
  | "sweep"
  | "mortar"
  | "homing"
  | "ring";

export type BossProjectileKind = BossAttackKind;

export interface BossProjectile {
  id: number;
  kind: BossProjectileKind;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  radius: number;
  life: number;
  gravity?: number;
  homingTime?: number;
  turnRate?: number;
  speed?: number;
}

export interface BossState {
  active: boolean;
  x: number;
  y: number;
  z: number;
  baseX: number;
  hp: number;
  maxHp: number;
  radius: number;
  height: number;
  movePhase: number;
  attackCooldown: number;
  telegraphTimer: number;
  hitFlashTimer: number;
  defeated: boolean;
  defeatTimer: number;
  nextAttack: BossAttackKind;
  lastAttack: BossAttackKind | null;
  attackCounter: number;
  burstLeft: number;
  burstTimer: number;
  projectiles: BossProjectile[];
  bullets: Array<{
    id: number;
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    life: number;
  }>;
}

export interface BossPhaseInfo {
  phase: 1 | 2 | 3;
  speedMult: number;
  cooldown: number;
  telegraph: number;
  pool: BossAttackKind[];
}

export function getBossPhase(hp: number, maxHp: number): BossPhaseInfo {
  const ratio = hp / Math.max(1, maxHp);
  if (ratio <= 0.33) {
    return {
      phase: 3,
      speedMult: 1.78,
      cooldown: 0.95,
      telegraph: 0.36,
      pool: ["spread", "burst", "sweep", "mortar", "homing", "ring"],
    };
  }
  if (ratio <= 0.66) {
    return {
      phase: 2,
      speedMult: 1.38,
      cooldown: 1.3,
      telegraph: 0.42,
      pool: ["spread", "burst", "sweep", "mortar", "homing"],
    };
  }
  return {
    phase: 1,
    speedMult: 1.0,
    cooldown: 1.65,
    telegraph: 0.5,
    pool: ["spread", "burst", "sweep", "mortar"],
  };
}

export function createBossState(worldLength: number): BossState {
  return {
    active: true,
    x: worldLength - 8.5,
    y: 0,
    z: 0,
    baseX: worldLength - 8.5,
    hp: BOSS_MAX_HP,
    maxHp: BOSS_MAX_HP,
    radius: 2.05,
    height: 4.5,
    movePhase: 0,
    attackCooldown: 1.45,
    telegraphTimer: 0,
    hitFlashTimer: 0,
    defeated: false,
    defeatTimer: 0,
    nextAttack: "spread",
    lastAttack: null,
    attackCounter: 0,
    burstLeft: 0,
    burstTimer: 0,
    projectiles: [],
    bullets: [],
  };
}

export function pickNextBossAttack(
  phaseInfo: BossPhaseInfo,
  lastAttack: BossAttackKind | null,
  counter: number
): BossAttackKind {
  const candidates =
    phaseInfo.pool.length > 1 && lastAttack
      ? phaseInfo.pool.filter((k) => k !== lastAttack)
      : phaseInfo.pool;
  return candidates[Math.abs(counter) % candidates.length];
}

export function spawnBossAttack(
  kind: BossAttackKind,
  phaseInfo: BossPhaseInfo,
  origin: { x: number; y: number; z: number },
  target: { x: number; y: number; z: number },
  nextId: () => number,
  corridorHalfWidth = 7
): { projectiles: BossProjectile[]; burstLeft: number; burstTimer: number } {
  const dx = target.x - origin.x;
  const dy = target.y - origin.y;
  const dz = target.z - origin.z;
  const yaw = Math.atan2(dz, dx);
  const flat = Math.max(0.01, Math.hypot(dx, dz));
  const pitch = Math.atan2(dy, flat);
  const baseSpeed = 17.5 + (phaseInfo.phase - 1) * 3.8;
  const out: BossProjectile[] = [];

  if (kind === "spread") {
    const count = phaseInfo.phase === 3 ? 7 : phaseInfo.phase === 2 ? 5 : 3;
    const step = phaseInfo.phase === 3 ? 0.14 : 0.16;
    for (let i = 0; i < count; i++) {
      const a = yaw + (i - (count - 1) * 0.5) * step;
      const p = pitch + (i % 2 === 1 && phaseInfo.phase === 3 ? 0.05 : 0);
      out.push({
        id: nextId(),
        kind: "spread",
        x: origin.x,
        y: origin.y,
        z: origin.z,
        vx: Math.cos(a) * Math.cos(p) * baseSpeed,
        vy: Math.sin(p) * baseSpeed,
        vz: Math.sin(a) * Math.cos(p) * baseSpeed,
        radius: 0.48,
        life: 4.5,
      });
    }
    return { projectiles: out, burstLeft: 0, burstTimer: 0 };
  }

  if (kind === "burst") {
    const spd = baseSpeed * 1.38;
    out.push({
      id: nextId(),
      kind: "burst",
      x: origin.x,
      y: origin.y,
      z: origin.z,
      vx: Math.cos(yaw) * Math.cos(pitch) * spd,
      vy: Math.sin(pitch) * spd,
      vz: Math.sin(yaw) * Math.cos(pitch) * spd,
      radius: 0.44,
      life: 4.0,
    });
    const followups = phaseInfo.phase === 3 ? 3 : phaseInfo.phase === 2 ? 2 : 1;
    return { projectiles: out, burstLeft: followups, burstTimer: 0.17 };
  }

  if (kind === "sweep") {
    const wallSpeed = baseSpeed * 0.92;
    const count = phaseInfo.phase === 3 ? 8 : phaseInfo.phase === 2 ? 7 : 6;
    const gapIndex = Math.max(
      1,
      Math.min(count - 2, Math.floor(count * 0.5) + ((nextId() % 3) - 1))
    );
    const maxZ = corridorHalfWidth - 1.1;
    for (let i = 0; i < count; i++) {
      if (i === gapIndex) continue;
      const frac = count > 1 ? i / (count - 1) : 0.5;
      const z = -maxZ + frac * maxZ * 2;
      const y = phaseInfo.phase >= 2 && i % 2 === 1 ? 2.1 : 1.05;
      out.push({
        id: nextId(),
        kind: "sweep",
        x: origin.x,
        y,
        z,
        vx: -wallSpeed,
        vy: 0,
        vz: 0,
        radius: 0.54,
        life: 4.8,
      });
    }
    return { projectiles: out, burstLeft: 0, burstTimer: 0 };
  }

  if (kind === "mortar") {
    const count = phaseInfo.phase === 3 ? 5 : phaseInfo.phase === 2 ? 4 : 2;
    const g = 16;
    for (let i = 0; i < count; i++) {
      const offsetZ = (i - (count - 1) * 0.5) * 2.1;
      const offsetX = (i % 2 === 0 ? -1 : 1) * 1.4;
      const landX = target.x + offsetX;
      const landZ = Math.max(
        -(corridorHalfWidth - 1),
        Math.min(corridorHalfWidth - 1, target.z + offsetZ)
      );
      const flight = Math.max(0.85, Math.min(1.55, 1.15 - (phaseInfo.phase - 1) * 0.1));
      out.push({
        id: nextId(),
        kind: "mortar",
        x: origin.x,
        y: origin.y + 1.0,
        z: origin.z,
        vx: (landX - origin.x) / flight,
        vy: (target.y - (origin.y + 1.0) + 0.5 * g * flight * flight) / flight,
        vz: (landZ - origin.z) / flight,
        radius: 0.68,
        life: 4.0,
        gravity: g,
      });
    }
    return { projectiles: out, burstLeft: 0, burstTimer: 0 };
  }

  if (kind === "homing") {
    const count = phaseInfo.phase === 3 ? 2 : 1;
    const spd = 11.2 + (phaseInfo.phase - 1) * 1.8;
    for (let i = 0; i < count; i++) {
      const side = count === 1 ? 0 : i === 0 ? -1 : 1;
      const a = yaw + side * 0.65;
      out.push({
        id: nextId(),
        kind: "homing",
        x: origin.x,
        y: origin.y + 0.6,
        z: origin.z + side * 1.2,
        vx: Math.cos(a) * spd,
        vy: 0,
        vz: Math.sin(a) * spd,
        radius: 0.56,
        life: 4.6,
        homingTime: phaseInfo.phase === 3 ? 2.6 : 2.1,
        turnRate: phaseInfo.phase === 3 ? 2.4 : 1.9,
        speed: spd,
      });
    }
    return { projectiles: out, burstLeft: 0, burstTimer: 0 };
  }

  // ring / spiral nova
  const count = phaseInfo.phase === 3 ? 10 : 8;
  const spd = baseSpeed * 0.9;
  for (let i = 0; i < count; i++) {
    const theta = yaw + ((i / count) - 0.5) * Math.PI * 0.95;
    const elev = Math.sin((i / count) * Math.PI * 2) * 0.22;
    out.push({
      id: nextId(),
      kind: "ring",
      x: origin.x,
      y: origin.y + Math.sin((i / count) * Math.PI * 2) * 0.9,
      z: origin.z,
      vx: Math.cos(theta) * Math.cos(elev) * spd,
      vy: Math.sin(elev) * spd,
      vz: Math.sin(theta) * Math.cos(elev) * spd,
      radius: 0.5,
      life: 4.8,
    });
  }
  return { projectiles: out, burstLeft: 0, burstTimer: 0 };
}

export function stepBossProjectile(
  p: BossProjectile,
  target: { x: number; y: number; z: number },
  dt: number
): void {
  if (p.gravity) {
    p.vy -= p.gravity * dt;
  }
  if (p.homingTime && p.homingTime > 0 && p.turnRate && p.speed) {
    p.homingTime = Math.max(0, p.homingTime - dt);
    const dx = target.x - p.x;
    const dy = target.y - p.y;
    const dz = target.z - p.z;
    const dist = Math.hypot(dx, dy, dz);
    if (dist > 0.01) {
      const tx = (dx / dist) * p.speed;
      const ty = (dy / dist) * p.speed;
      const tz = (dz / dist) * p.speed;
      const blend = Math.min(1, p.turnRate * dt);
      p.vx += (tx - p.vx) * blend;
      p.vy += (ty - p.vy) * blend;
      p.vz += (tz - p.vz) * blend;
      const cur = Math.hypot(p.vx, p.vy, p.vz);
      if (cur > 0.01) {
        p.vx = (p.vx / cur) * p.speed;
        p.vy = (p.vy / cur) * p.speed;
        p.vz = (p.vz / cur) * p.speed;
      }
    }
  }
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.z += p.vz * dt;
  p.life -= dt;
}

export function getBossTrackUrl(isBossStage: boolean, normalUrl: string): string {
  return isBossStage ? BOSS_MUSIC_URL : normalUrl;
}
