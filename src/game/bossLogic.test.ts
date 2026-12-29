import test from "node:test";
import assert from "node:assert/strict";
import {
  BOSS_MAX_HP,
  BOSS_MUSIC_URL,
  BOSS_PLAYER_LIVES,
  BOSS_VOLUME_BOOST,
  createBossState,
  getBossPhase,
  getBossTrackUrl,
  pickNextBossAttack,
  spawnBossAttack,
  stepBossProjectile,
} from "./bossLogic";

test("boss starts with 70 hearts and full attack metadata", () => {
  const boss = createBossState(38);
  assert.equal(BOSS_MAX_HP, 70);
  assert.equal(BOSS_PLAYER_LIVES, 10);
  assert.equal(boss.hp, 70);
  assert.equal(boss.maxHp, 70);
  assert.equal(boss.burstLeft, 0);
  assert.equal(boss.nextAttack, "spread");
});

test("boss escalates cleanly across 3 phases with wider pools and faster pace", () => {
  const p1 = getBossPhase(70, 70);
  const p2 = getBossPhase(42, 70);
  const p3 = getBossPhase(20, 70);

  assert.equal(p1.phase, 1);
  assert.equal(p2.phase, 2);
  assert.equal(p3.phase, 3);

  assert.ok(p2.speedMult > p1.speedMult && p3.speedMult > p2.speedMult);
  assert.ok(p2.cooldown < p1.cooldown && p3.cooldown < p2.cooldown);
  assert.ok(p2.telegraph < p1.telegraph && p3.telegraph < p2.telegraph);
  assert.ok(p2.pool.includes("homing"));
  assert.ok(p3.pool.includes("ring"));
});

test("attack selector never repeats the same attack consecutively", () => {
  const p3 = getBossPhase(15, 70);
  let last: ReturnType<typeof pickNextBossAttack> | null = null;
  for (let i = 0; i < 24; i++) {
    const next = pickNextBossAttack(p3, last, i);
    assert.notEqual(next, last);
    last = next;
  }
});

test("each attack pattern spawns expected projectile count and physics fields", () => {
  let id = 1;
  const nextId = () => id++;
  const origin = { x: 28, y: 2.35, z: 0 };
  const target = { x: 6, y: 1.1, z: 1.5 };
  const p3 = getBossPhase(10, 70);

  const spread = spawnBossAttack("spread", p3, origin, target, nextId);
  assert.equal(spread.projectiles.length, 7);

  const burst = spawnBossAttack("burst", p3, origin, target, nextId);
  assert.equal(burst.projectiles.length, 1);
  assert.equal(burst.burstLeft, 3);

  const sweep = spawnBossAttack("sweep", p3, origin, target, nextId, 7);
  assert.equal(sweep.projectiles.length, 7); // 8 lanes with 1 dodgeable gap

  const mortar = spawnBossAttack("mortar", p3, origin, target, nextId);
  assert.equal(mortar.projectiles.length, 5);
  assert.ok(mortar.projectiles.every((p) => (p.gravity ?? 0) > 0));

  const homing = spawnBossAttack("homing", p3, origin, target, nextId);
  assert.equal(homing.projectiles.length, 2);
  assert.ok(homing.projectiles.every((p) => (p.homingTime ?? 0) > 0));

  const ring = spawnBossAttack("ring", p3, origin, target, nextId);
  assert.equal(ring.projectiles.length, 10);
});

test("mortar falls under gravity and homing steers toward the player", () => {
  let id = 1;
  const p2 = getBossPhase(35, 70);
  const mortar = spawnBossAttack(
    "mortar",
    p2,
    { x: 28, y: 2.35, z: 0 },
    { x: 6, y: 1.1, z: 0 },
    () => id++
  ).projectiles[0];
  const initialVy = mortar.vy;
  stepBossProjectile(mortar, { x: 6, y: 1.1, z: 0 }, 0.25);
  assert.ok(mortar.vy < initialVy);

  const homing = spawnBossAttack(
    "homing",
    p2,
    { x: 28, y: 2.35, z: 0 },
    { x: 6, y: 2.35, z: 0 },
    () => id++
  ).projectiles[0];
  const initialVz = homing.vz;
  stepBossProjectile(homing, { x: 6, y: 2.35, z: 10 }, 0.2);
  assert.ok(homing.vz > initialVz);
});

test("boss stage switches music to attached boss fight mp3 with volume boost", () => {
  assert.equal(getBossTrackUrl(false, "normal.mp3"), "normal.mp3");
  assert.equal(getBossTrackUrl(true, "normal.mp3"), BOSS_MUSIC_URL);
  assert.ok(BOSS_VOLUME_BOOST > 1.5);
});
