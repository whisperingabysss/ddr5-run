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

function createH100ArtTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Emerald PCB + metallic dark shroud
  ctx.fillStyle = '#062c1b';
  ctx.fillRect(0, 0, 512, 512);
  ctx.fillStyle = '#111827';
  ctx.beginPath();
  ctx.roundRect(20, 20, 472, 472, 24);
  ctx.fill();
  ctx.strokeStyle = '#4ade80';
  ctx.lineWidth = 10;
  ctx.stroke();

  // Gold heatsink fins at top
  ctx.fillStyle = '#eab308';
  for (let x = 44; x < 468; x += 22) {
    ctx.fillRect(x, 38, 12, 58);
  }

  // Dual cooling fans
  for (const cx of [148, 364]) {
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(cx, 215, 86, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#22c55e';
    ctx.lineWidth = 6;
    ctx.stroke();

    // Fan blades
    ctx.fillStyle = '#334155';
    for (let b = 0; b < 6; b++) {
      ctx.save();
      ctx.translate(cx, 215);
      ctx.rotate((b * Math.PI) / 3);
      ctx.fillRect(-10, -76, 20, 62);
      ctx.restore();
    }

    // Goofy wide cartoon eyes inside the fans!
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx, 215, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#020617';
    ctx.beginPath();
    ctx.arc(cx + (cx < 256 ? 8 : -8), 218, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx + (cx < 256 ? 12 : -4), 212, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Price & meme badges
  ctx.fillStyle = '#22c55e';
  ctx.font = '900 48px "Inter", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('NVIDIA H100', 256, 365);

  ctx.fillStyle = '#facc15';
  ctx.font = '900 34px monospace';
  ctx.fillText('$40,000 GPU', 256, 412);

  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.roundRect(126, 430, 260, 44, 12);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 26px "Inter", system-ui, sans-serif';
  ctx.fillText('NO GAMERS ALLOWED', 256, 460);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBladeArtTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#082f49';
  ctx.fillRect(0, 0, 512, 256);

  // Yellow & black hazard chevrons along bottom
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 206, 512, 50);
  ctx.fillStyle = '#0f172a';
  for (let x = -40; x < 540; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 256);
    ctx.lineTo(x + 24, 256);
    ctx.lineTo(x + 44, 206);
    ctx.lineTo(x + 20, 206);
    ctx.closePath();
    ctx.fill();
  }

  // Twin turbine fans
  for (const cx of [92, 420]) {
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(cx, 108, 62, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.fillStyle = '#38bdf8';
    for (let b = 0; b < 5; b++) {
      ctx.save();
      ctx.translate(cx, 108);
      ctx.rotate((b * Math.PI * 2) / 5);
      ctx.fillRect(-7, -50, 14, 42);
      ctx.restore();
    }
  }

  // Sweating cartoon CPU box in center
  ctx.fillStyle = '#1e293b';
  ctx.strokeStyle = '#f97316';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(178, 28, 156, 152, 18);
  ctx.fill();
  ctx.stroke();

  // Sweat drop + panicked face
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.arc(312, 54, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(228, 86, 14, 0, Math.PI * 2);
  ctx.arc(284, 86, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#020617';
  ctx.beginPath();
  ctx.arc(228, 88, 6, 0, Math.PI * 2);
  ctx.arc(284, 88, 6, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#facc15';
  ctx.font = '900 32px "Inter", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('99°C JUMP!', 256, 154);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createFundingGateArtTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#450a0a';
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = '#ff2a55';
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 496, 240);

  // Cartoon stack of $100 bills on left & right
  for (const bx of [32, 372]) {
    for (let layer = 0; layer < 4; layer++) {
      ctx.fillStyle = layer % 2 === 0 ? '#16a34a' : '#22c55e';
      ctx.fillRect(bx, 142 - layer * 18, 108, 48);
      ctx.strokeStyle = '#052e16';
      ctx.lineWidth = 3;
      ctx.strokeRect(bx, 142 - layer * 18, 108, 48);
    }
    ctx.fillStyle = '#fef08a';
    ctx.font = '900 28px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('$100', bx + 54, 118);
  }

  ctx.fillStyle = '#fde047';
  ctx.font = '900 44px "Inter", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('$7 TRILLION', 256, 86);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 30px "Inter", system-ui, sans-serif';
  ctx.fillText('SLIDE UNDER!', 256, 162);

  ctx.fillStyle = '#ff2a55';
  ctx.fillRect(156, 186, 200, 34);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 22px monospace';
  ctx.fillText('LASER GATE', 256, 210);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createTrolleyArtTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#431407';
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = '#ff7b00';
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 496, 240);

  // Angry runaway server cart eyes
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(192, 92, 30, 0, Math.PI * 2);
  ctx.arc(320, 92, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.arc(198, 96, 13, 0, Math.PI * 2);
  ctx.arc(314, 96, 13, 0, Math.PI * 2);
  ctx.fill();

  // Angry eyebrows
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.moveTo(150, 48);
  ctx.lineTo(224, 72);
  ctx.moveTo(362, 48);
  ctx.lineTo(288, 72);
  ctx.stroke();

  ctx.fillStyle = '#fdba74';
  ctx.font = '900 38px "Inter", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('STARGATE EXPRESS', 256, 174);

  ctx.fillStyle = '#facc15';
  ctx.font = '900 24px monospace';
  ctx.fillText('DODGE FAST!!', 256, 214);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSamcoinTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const drawCoin = (faceImg?: HTMLImageElement) => {
    ctx.clearRect(0, 0, 512, 512);

    // Outer gleaming gold coin rim
    const grad = ctx.createRadialGradient(256, 256, 60, 256, 256, 256);
    grad.addColorStop(0, '#fef08a');
    grad.addColorStop(0.72, '#facc15');
    grad.addColorStop(1, '#ca8a04');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(256, 256, 252, 0, Math.PI * 2);
    ctx.fill();

    // Inner emerald ring
    ctx.strokeStyle = '#10a37f';
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.arc(256, 256, 206, 0, Math.PI * 2);
    ctx.stroke();

    // Center portrait clip
    ctx.save();
    ctx.beginPath();
    ctx.arc(256, 256, 178, 0, Math.PI * 2);
    ctx.clip();

    if (faceImg) {
      ctx.drawImage(faceImg, 78, 78, 356, 356);
    } else {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(78, 78, 356, 356);
      ctx.fillStyle = '#10a37f';
      ctx.font = '900 92px "Inter", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('$SAM', 256, 256);
    }
    ctx.restore();

    // Bold coin stamp banner at bottom
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.beginPath();
    ctx.roundRect(126, 378, 260, 58, 18);
    ctx.fill();
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 5;
    ctx.stroke();

    ctx.fillStyle = '#facc15';
    ctx.font = '900 34px "Inter", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SAMCOIN', 256, 408);
  };

  drawCoin();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;

  const img = new Image();
  img.onload = () => {
    drawCoin(img);
    tex.needsUpdate = true;
  };
  img.src = './sam-face.png';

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

  // Shared SAMCOIN geometry & materials (Sam's face PNG on both faces + gold rim)
  private readonly chipGeo = new THREE.CylinderGeometry(0.55, 0.55, 0.14, 24);
  private readonly samcoinTex = createSamcoinTexture();
  private readonly chipMats: THREE.Material[] = [
    new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xd97706,
      emissiveIntensity: 0.9,
      metalness: 0.85,
      roughness: 0.2,
    }),
    new THREE.MeshBasicMaterial({ map: this.samcoinTex }),
    new THREE.MeshBasicMaterial({ map: this.samcoinTex }),
  ];

  private readonly particleGeo = new THREE.BoxGeometry(0.18, 0.18, 0.18);

  private readonly h100Tex = createH100ArtTexture();
  private readonly sevenTTex = createFundingGateArtTexture();
  private readonly bladeTex = createBladeArtTexture();
  private readonly trolleyTex = createTrolleyArtTexture();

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
          color: 0x0c4a6e,
          emissive: 0x0284c7,
          emissiveIntensity: 0.55,
          metalness: 0.45,
          roughness: 0.3,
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
        new THREE.BoxGeometry(2.64, 0.18, 0.84),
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
        color: 0x7f1d1d,
        emissive: 0xef4444,
        emissiveIntensity: 0.55,
        metalness: 0.5,
        roughness: 0.3,
      });
      for (const sx of [-1.25, 1.25]) {
        const p = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.2, 0.38), pillarMat);
        p.position.set(sx, 1.6, 0);
        g.add(p);
      }

      const gate = new THREE.Mesh(
        new THREE.BoxGeometry(2.7, 1.45, 0.45),
        new THREE.MeshStandardMaterial({
          color: 0x991b1b,
          emissive: 0xff2a55,
          emissiveIntensity: 0.9,
          roughness: 0.25,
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
        new THREE.BoxGeometry(2.55, 0.14, 0.52),
        new THREE.MeshBasicMaterial({ color: 0xff2a55 })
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
          color: 0x431407,
          emissive: 0xc2410c,
          emissiveIntensity: 0.45,
          metalness: 0.5,
          roughness: 0.3,
        })
      );
      rack.position.y = 1.45;
      rack.castShadow = true;
      g.add(rack);

      const topTrim = new THREE.Mesh(
        new THREE.BoxGeometry(2.42, 0.18, 2.46),
        new THREE.MeshBasicMaterial({ color: 0xff7b00 })
      );
      topTrim.position.y = 2.75;
      g.add(topTrim);

      const sign = new THREE.Mesh(
        new THREE.PlaneGeometry(2.0, 0.95),
        new THREE.MeshBasicMaterial({ map: this.trolleyTex })
      );
      sign.position.set(0, 1.7, 1.21);
      g.add(sign);

      // Headlights
      const lightMat = new THREE.MeshBasicMaterial({ color: 0xffedd5 });
      for (const lx of [-0.75, 0.75]) {
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.24, 0.12), lightMat);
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
        color: 0x052e16,
        emissive: 0x15803d,
        emissiveIntensity: 0.45,
        metalness: 0.5,
        roughness: 0.28,
      })
    );
    tower.position.y = 1.8;
    tower.castShadow = true;
    g.add(tower);

    // Bright neon green side rails for unmistakable silhouette
    const railMat = new THREE.MeshBasicMaterial({ color: 0x4ade80 });
    for (const sx of [-1.22, 1.22]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 3.62, 1.56), railMat);
      rail.position.set(sx, 1.8, 0);
      g.add(rail);
    }

    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(2.2, 2.7),
      new THREE.MeshBasicMaterial({ map: this.h100Tex })
    );
    sign.position.set(0, 1.85, 0.77);
    g.add(sign);

    const accent = new THREE.Mesh(
      new THREE.BoxGeometry(2.54, 0.18, 1.58),
      new THREE.MeshBasicMaterial({ color: 0x4ade80 })
    );
    accent.position.y = 3.55;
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
    const mesh = new THREE.Mesh(this.chipGeo, this.chipMats);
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
    magnetActive: boolean,
    pauseSpawning = false
  ): StepResult {
    const result: StepResult = {
      chipsCollected: 0,
      powerUpCollected: null,
      smashedObstacles: 0,
      hitKind: 'none',
    };

    // Wave spawning (paused during boss fights so boss attacks have clean lanes)
    if (!pauseSpawning) {
      this.spawnDistAccum += speed * dt;
      if (this.spawnDistAccum >= this.nextWaveDist) {
        this.spawnDistAccum = 0;
        const minGap = Math.max(19, 30 - distance * 0.008);
        this.nextWaveDist = minGap + Math.random() * 9;
        this.spawnWave(distance);
      }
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
