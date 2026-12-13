import * as THREE from 'three';
import { LANES, ObstacleKind, PowerUpType } from '../types';

interface ActiveObstacle {
  kind: ObstacleKind;
  mesh: THREE.Group;
  lane: number;
  extraSpeed: number;
  hitProcessed: boolean;
  localBox: THREE.Box3; // bounds relative to mesh.position
}

interface ActiveChip {
  mesh: THREE.Mesh;
  lane: number;
  collected: boolean;
}

interface ActivePowerUp {
  type: PowerUpType;
  mesh: THREE.Group;
  collected: boolean;
}

interface Particle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

export interface StepResult {
  chipsCollected: number;
  powerUpCollected: PowerUpType | null;
  smashedObstacles: number;
  hitKind: 'none' | 'stumble' | 'fatal';
}

function createWarningTexture(title: string, bg: string, fg: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 128);

  // Hazard border stripes
  ctx.strokeStyle = fg;
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 244, 116);

  ctx.fillStyle = fg;
  ctx.font = '900 32px "Inter", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 128, 64);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class ObstacleManager {
  public readonly group = new THREE.Group();

  private obstacles: ActiveObstacle[] = [];
  private chips: ActiveChip[] = [];
  private powerUps: ActivePowerUp[] = [];
  private particles: Particle[] = [];

  private spawnDistAccum = 0;
  private nextWaveDist = 26;

  // Shared geometries & materials
  private readonly chipGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.12, 12);
  private readonly chipMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xb45309,
    emissiveIntensity: 0.75,
    metalness: 0.85,
    roughness: 0.2,
  });

  private readonly particleGeo = new THREE.BoxGeometry(0.18, 0.18, 0.18);

  private readonly h100Tex = createWarningTexture('H100 CLUSTER', '#071c12', '#22c55e');
  private readonly sevenTTex = createWarningTexture('$7 TRILLION', '#2b0909', '#f87171');
  private readonly bladeTex = createWarningTexture('JUMP // BLADE', '#0c1829', '#38bdf8');
  private readonly trolleyTex = createWarningTexture('RACK EXPRESS', '#271705', '#fb923c');

  private readonly worldBox = new THREE.Box3();
  private readonly tempVec = new THREE.Vector3();

  public reset(): void {
    for (const o of this.obstacles) this.group.remove(o.mesh);
    for (const c of this.chips) this.group.remove(c.mesh);
    for (const p of this.powerUps) this.group.remove(p.mesh);
    for (const pt of this.particles) this.group.remove(pt.mesh);

    this.obstacles = [];
    this.chips = [];
    this.powerUps = [];
    this.particles = [];
    this.spawnDistAccum = 0;
    this.nextWaveDist = 24;
  }

  private createObstacleMesh(kind: ObstacleKind): { mesh: THREE.Group; localBox: THREE.Box3; extraSpeed: number } {
    const g = new THREE.Group();

    if (kind === 'low_blade') {
      const base = new THREE.Mesh(
        new THREE.BoxGeometry(2.55, 0.92, 0.75),
        new THREE.MeshStandardMaterial({
          color: 0x162238,
          metalness: 0.6,
          roughness: 0.35,
        })
      );
      base.position.y = 0.46;
      base.castShadow = true;
      g.add(base);

      const sign = new THREE.Mesh(
        new THREE.PlaneGeometry(2.2, 0.62),
        new THREE.MeshBasicMaterial({ map: this.bladeTex })
      );
      sign.position.set(0, 0.5, 0.39);
      g.add(sign);

      const topBar = new THREE.Mesh(
        new THREE.BoxGeometry(2.6, 0.14, 0.8),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
      );
      topBar.position.y = 0.94;
      g.add(topBar);

      return {
        mesh: g,
        localBox: new THREE.Box3(new THREE.Vector3(-1.25, 0, -0.38), new THREE.Vector3(1.25, 1.0, 0.38)),
        extraSpeed: 0,
      };
    }

    if (kind === 'high_beam') {
      const pillarMat = new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        metalness: 0.75,
        roughness: 0.3,
      });
      for (const sx of [-1.25, 1.25]) {
        const p = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.2, 0.35), pillarMat);
        p.position.set(sx, 1.6, 0);
        g.add(p);
      }

      const gate = new THREE.Mesh(
        new THREE.BoxGeometry(2.7, 1.45, 0.45),
        new THREE.MeshStandardMaterial({
          color: 0x3f0d12,
          emissive: 0x991b1b,
          emissiveIntensity: 0.8,
          roughness: 0.35,
        })
      );
      gate.position.y = 2.05;
      g.add(gate);

      const sign = new THREE.Mesh(
        new THREE.PlaneGeometry(2.3, 1.05),
        new THREE.MeshBasicMaterial({ map: this.sevenTTex })
      );
      sign.position.set(0, 2.05, 0.24);
      g.add(sign);

      const laser = new THREE.Mesh(
        new THREE.BoxGeometry(2.5, 0.1, 0.5),
        new THREE.MeshBasicMaterial({ color: 0xff3b3b })
      );
      laser.position.y = 1.25;
      g.add(laser);

      // Clearance below y=1.18 so sliding RAM (height 0.75) passes cleanly underneath
      return {
        mesh: g,
        localBox: new THREE.Box3(new THREE.Vector3(-1.2, 1.18, -0.25), new THREE.Vector3(1.2, 3.0, 0.25)),
        extraSpeed: 0,
      };
    }

    if (kind === 'rolling_rack') {
      const rack = new THREE.Mesh(
        new THREE.BoxGeometry(2.35, 2.6, 2.4),
        new THREE.MeshStandardMaterial({
          color: 0x1c1917,
          metalness: 0.65,
          roughness: 0.35,
        })
      );
      rack.position.y = 1.45;
      rack.castShadow = true;
      g.add(rack);

      const sign = new THREE.Mesh(
        new THREE.PlaneGeometry(2.0, 0.95),
        new THREE.MeshBasicMaterial({ map: this.trolleyTex })
      );
      sign.position.set(0, 1.7, 1.21);
      g.add(sign);

      // Headlights
      const lightMat = new THREE.MeshBasicMaterial({ color: 0xfb923c });
      for (const lx of [-0.75, 0.75]) {
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.2, 0.1), lightMat);
        lamp.position.set(lx, 0.7, 1.22);
        g.add(lamp);
      }

      return {
        mesh: g,
        localBox: new THREE.Box3(new THREE.Vector3(-1.12, 0, -1.15), new THREE.Vector3(1.12, 2.75, 1.15)),
        extraSpeed: 12,
      };
    }

    // gpu_tower (tall H100 rack)
    const tower = new THREE.Mesh(
      new THREE.BoxGeometry(2.45, 3.6, 1.5),
      new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        metalness: 0.7,
        roughness: 0.3,
      })
    );
    tower.position.y = 1.8;
    tower.castShadow = true;
    g.add(tower);

    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(2.1, 1.05),
      new THREE.MeshBasicMaterial({ map: this.h100Tex })
    );
    sign.position.set(0, 2.2, 0.76);
    g.add(sign);

    const accent = new THREE.Mesh(
      new THREE.BoxGeometry(2.5, 0.14, 1.55),
      new THREE.MeshBasicMaterial({ color: 0x22c55e })
    );
    accent.position.y = 3.5;
    g.add(accent);

    return {
      mesh: g,
      localBox: new THREE.Box3(new THREE.Vector3(-1.18, 0, -0.75), new THREE.Vector3(1.18, 3.6, 0.75)),
      extraSpeed: 0,
    };
  }

  private spawnObstacle(kind: ObstacleKind, lane: number, z: number): void {
    const built = this.createObstacleMesh(kind);
    built.mesh.position.set(LANES[lane], 0, z);
    this.group.add(built.mesh);

    this.obstacles.push({
      kind,
      mesh: built.mesh,
      lane,
      extraSpeed: built.extraSpeed,
      hitProcessed: false,
      localBox: built.localBox,
    });
  }

  private spawnChip(lane: number, y: number, z: number): void {
    const mesh = new THREE.Mesh(this.chipGeo, this.chipMat);
    mesh.rotation.x = Math.PI / 2;
    mesh.position.set(LANES[lane], y, z);
    this.group.add(mesh);
    this.chips.push({ mesh, lane, collected: false });
  }

  private spawnPowerUp(type: PowerUpType, lane: number, z: number): void {
    const g = new THREE.Group();
    const colorMap: Record<PowerUpType, number> = {
      xmp: 0xf43f5e,
      shield: 0x38bdf8,
      magnet: 0xfacc15,
    };
    const color = colorMap[type];

    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.55, 0),
      new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 1.8,
        roughness: 0.2,
      })
    );
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.75, 0.06, 8, 24),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    g.add(core, ring);
    g.position.set(LANES[lane], 1.35, z);
    this.group.add(g);
    this.powerUps.push({ type, mesh: g, collected: false });
  }

  private spawnWave(distance: number): void {
    const spawnZ = -130;
    const allowRolling = distance > 240;

    // Pick 1 guaranteed clear/solvable lane, populate 1-2 others
    const lanes = [0, 1, 2];
    const openLane = lanes[Math.floor(Math.random() * 3)];

    for (const lane of lanes) {
      if (lane === openLane) {
        // Put chips or occasional jump/slide challenge on open lane after 120m
        if (distance > 120 && Math.random() < 0.35) {
          const jumpable = Math.random() < 0.5;
          if (jumpable) {
            this.spawnObstacle('low_blade', lane, spawnZ);
            // Jump arc of chips over the low blade
            for (let k = -1; k <= 1; k++) {
              this.spawnChip(lane, k === 0 ? 2.45 : 1.75, spawnZ + k * 2.4);
            }
          } else {
            this.spawnObstacle('high_beam', lane, spawnZ);
            this.spawnChip(lane, 0.55, spawnZ);
          }
        } else if (Math.random() < 0.75) {
          for (let k = 0; k < 4; k++) {
            this.spawnChip(lane, 0.85, spawnZ - k * 2.8);
          }
        }
        continue;
      }

      // Blocked lanes
      if (Math.random() < 0.82) {
        const roll = Math.random();
        let kind: ObstacleKind = 'gpu_tower';
        if (allowRolling && roll < 0.24) {
          kind = 'rolling_rack';
        } else if (roll < 0.48) {
          kind = 'low_blade';
        } else if (roll < 0.72) {
          kind = 'high_beam';
        }
        this.spawnObstacle(kind, lane, spawnZ);
      }
    }

    // Rare power-up in the open lane ahead of the wave
    if (Math.random() < 0.14) {
      const types: PowerUpType[] = ['xmp', 'shield', 'magnet'];
      const chosen = types[Math.floor(Math.random() * types.length)];
      this.spawnPowerUp(chosen, openLane, spawnZ - 11);
    }
  }

  public spawnBurst(pos: THREE.Vector3, colorHex: number, count = 12): void {
    const mat = new THREE.MeshBasicMaterial({ color: colorHex });
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(this.particleGeo, mat);
      mesh.position.copy(pos);
      this.group.add(mesh);
      const vel = new THREE.Vector3(
        (Math.random() - 0.5) * 12,
        Math.random() * 8 + 2,
        (Math.random() - 0.5) * 10
      );
      this.particles.push({ mesh, vel, life: 0.45, maxLife: 0.45 });
    }
  }

  public update(
    dt: number,
    speed: number,
    distance: number,
    playerBox: THREE.Box3,
    playerPos: THREE.Vector3,
    xmpActive: boolean,
    magnetActive: boolean
  ): StepResult {
    const result: StepResult = {
      chipsCollected: 0,
      powerUpCollected: null,
      smashedObstacles: 0,
      hitKind: 'none',
    };

    // Wave spawning
    this.spawnDistAccum += speed * dt;
    if (this.spawnDistAccum >= this.nextWaveDist) {
      this.spawnDistAccum = 0;
      const minGap = Math.max(19, 30 - distance * 0.008);
      this.nextWaveDist = minGap + Math.random() * 9;
      this.spawnWave(distance);
    }

    // Update obstacles & check collisions
    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const obs = this.obstacles[i];
      obs.mesh.position.z += (speed + obs.extraSpeed) * dt;

      if (!obs.hitProcessed) {
        this.worldBox.copy(obs.localBox).translate(obs.mesh.position);
        if (this.worldBox.intersectsBox(playerBox)) {
          obs.hitProcessed = true;

          if (xmpActive) {
            // Smash obstacle during XMP Overclock
            this.spawnBurst(obs.mesh.position.clone().setY(1.2), 0xf43f5e, 16);
            this.group.remove(obs.mesh);
            this.obstacles.splice(i, 1);
            result.smashedObstacles++;
            continue;
          }

          // Check whether it's a side graze vs solid head-on hit
          const obsCenterX = obs.mesh.position.x;
          const playerCenterX = (playerBox.min.x + playerBox.max.x) * 0.5;
          const dx = Math.abs(obsCenterX - playerCenterX);

          if (dx > 1.15) {
            result.hitKind = 'stumble';
            this.spawnBurst(playerPos.clone().setY(1.0), 0xf59e0b, 10);
          } else {
            result.hitKind = 'fatal';
            this.spawnBurst(playerPos.clone().setY(1.2), 0xef4444, 18);
          }
        }
      }

      if (obs.mesh.position.z > 18) {
        this.group.remove(obs.mesh);
        this.obstacles.splice(i, 1);
      }
    }

    // Update MHz chips
    for (let i = this.chips.length - 1; i >= 0; i--) {
      const chip = this.chips[i];
      chip.mesh.position.z += speed * dt;
      chip.mesh.rotation.z += dt * 4.5;

      if (magnetActive && !chip.collected && chip.mesh.position.z > -22 && chip.mesh.position.z < 3) {
        this.tempVec.set(playerPos.x, playerPos.y + 1.0, 0);
        chip.mesh.position.lerp(this.tempVec, Math.min(1, dt * 14));
      }

      if (!chip.collected) {
        const dx = Math.abs(chip.mesh.position.x - playerPos.x);
        const dy = Math.abs(chip.mesh.position.y - (playerPos.y + 1.0));
        const dz = Math.abs(chip.mesh.position.z);
        if (dx < 1.15 && dy < 1.25 && dz < 1.1) {
          chip.collected = true;
          result.chipsCollected++;
          this.spawnBurst(chip.mesh.position, 0xfacc15, 6);
          this.group.remove(chip.mesh);
          this.chips.splice(i, 1);
          continue;
        }
      }

      if (chip.mesh.position.z > 15) {
        this.group.remove(chip.mesh);
        this.chips.splice(i, 1);
      }
    }

    // Update power-ups
    for (let i = this.powerUps.length - 1; i >= 0; i--) {
      const pu = this.powerUps[i];
      pu.mesh.position.z += speed * dt;
      pu.mesh.rotation.y += dt * 2.8;
      pu.mesh.children[1].rotation.x += dt * 3.5;

      if (!pu.collected) {
        const dx = Math.abs(pu.mesh.position.x - playerPos.x);
        const dy = Math.abs(pu.mesh.position.y - (playerPos.y + 1.0));
        const dz = Math.abs(pu.mesh.position.z);
        if (dx < 1.3 && dy < 1.4 && dz < 1.3) {
          pu.collected = true;
          result.powerUpCollected = pu.type;
          this.spawnBurst(pu.mesh.position, 0x38bdf8, 14);
          this.group.remove(pu.mesh);
          this.powerUps.splice(i, 1);
          continue;
        }
      }

      if (pu.mesh.position.z > 15) {
        this.group.remove(pu.mesh);
        this.powerUps.splice(i, 1);
      }
    }

    // Update burst particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.group.remove(p.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      p.vel.y -= 24 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      const s = Math.max(0.01, p.life / p.maxLife);
      p.mesh.scale.setScalar(s);
    }

    return result;
  }
}
