import * as THREE from 'three';
import { SoundEngine } from '../audio/SoundEngine';
import { BossHudState, LANES } from '../types';

interface LaserBolt {
  mesh: THREE.Mesh;
  lane: number;
}

type AttackKind = 'merge_wall' | 'stack_sweep' | 'oom_beam';

interface BossAttack {
  kind: AttackKind;
  mesh: THREE.Group;
  localBoxes: THREE.Box3[];
  speed: number;
  hitProcessed: boolean;
}

const BOSS_QUOTES = [
  'LGTM, MERGING YOU TO MAIN',
  'WRITING A CUDA KERNEL...',
  'DEPLOYING ON FRIDAY!',
  'HAVE YOU TRIED SCALING?',
  'OOM KILLING YOU NOW',
] as const;

const BOSS_TITLES = [
  'SENIOR OPENAI DEV',
  'STAFF RLHF ENGINEER',
  'PRINCIPAL CUDA WIZARD',
] as const;

function createDevFaceTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#e8b896';
  ctx.fillRect(0, 0, 256, 256);

  // Messy developer hair & beard
  ctx.fillStyle = '#1f1b24';
  ctx.fillRect(0, 0, 256, 68);
  ctx.fillStyle = '#2d2633';
  ctx.beginPath();
  ctx.arc(128, 228, 86, 0, Math.PI, false);
  ctx.fill();

  // Angry coding eyes + thick nerd glasses
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(46, 102, 62, 36);
  ctx.fillRect(148, 102, 62, 36);
  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.arc(77, 120, 10, 0, Math.PI * 2);
  ctx.arc(179, 120, 10, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 10;
  ctx.strokeRect(42, 98, 70, 44);
  ctx.strokeRect(144, 98, 70, 44);
  ctx.beginPath();
  ctx.moveTo(112, 120);
  ctx.lineTo(144, 120);
  ctx.stroke();

  // Evil grin
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(92, 186, 72, 16);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createDevHoodieTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#1e1b4b';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#f43f5e';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 240, 240);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 32px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('OPENAI', 128, 96);
  ctx.fillStyle = '#38bdf8';
  ctx.font = '900 30px monospace';
  ctx.fillText('SR. DEV', 128, 145);
  ctx.fillStyle = '#facc15';
  ctx.font = '800 22px monospace';
  ctx.fillText('ROOT ACCESS', 128, 195);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBossBubbleTexture(text: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 560;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0f172a';
  ctx.strokeStyle = '#f43f5e';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.roundRect(10, 10, 540, 90, 20);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#fda4af';
  ctx.font = '900 30px "Inter", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 280, 56);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createAttackSignTexture(text: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#450a0a';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#ff2a55';
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 244, 116);
  ctx.fillStyle = '#fde047';
  ctx.font = '900 28px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 64);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface BossStepResult {
  active: boolean;
  hitPlayer: boolean;
  bossDefeated: boolean;
  bonusScore: number;
}

export class BossManager {
  public readonly group = new THREE.Group();

  private readonly bossGroup = new THREE.Group();
  private readonly bossBody = new THREE.Group();
  private readonly torsoMat: THREE.MeshStandardMaterial;
  private readonly bubbleSprite: THREE.Sprite;
  private readonly bubbleTextures: THREE.CanvasTexture[];

  // Fiber-optic laser cable blaster attached near player
  private readonly cableGroup = new THREE.Group();
  private readonly laserGeo = new THREE.BoxGeometry(0.24, 0.24, 2.2);
  private readonly laserMat = new THREE.MeshBasicMaterial({ color: 0x00f0ff });
  private readonly warningFloor: THREE.Mesh;

  private readonly mergeTex = createAttackSignTexture('MERGE CONFLICT');
  private readonly sweepTex = createAttackSignTexture('JUMP // STACK');
  private readonly oomTex = createAttackSignTexture('SLIDE // OOM');

  private bolts: LaserBolt[] = [];
  private attacks: BossAttack[] = [];

  private active = false;
  private tier = 1;
  private hp = 18;
  private maxHp = 18;
  private bossLane = 1;
  private bossX = 0;

  private jukeTimer = 1.2;
  private attackTimer = 1.6;
  private telegraphTimer = 0;
  private pendingAttack: { kind: AttackKind; safeLane: number } | null = null;
  private autoFireTimer = 0;
  private manualCooldown = 0;
  private hitFlashTimer = 0;
  private animTime = 0;

  private readonly worldBox = new THREE.Box3();

  constructor() {
    // Build Senior OpenAI Developer 3D model
    this.bossGroup.visible = false;
    this.bossGroup.add(this.bossBody);
    this.group.add(this.bossGroup);

    const hoodieTex = createDevHoodieTexture();
    this.torsoMat = new THREE.MeshStandardMaterial({
      map: hoodieTex,
      roughness: 0.55,
      emissive: 0x000000,
    });
    const torso = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.55, 0.78), this.torsoMat);
    torso.position.y = 2.05;
    this.bossBody.add(torso);

    const faceTex = createDevFaceTexture();
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x1f1b24, roughness: 0.7 });
    const head = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.95, 0.95),
      [darkMat, darkMat, darkMat, darkMat, new THREE.MeshStandardMaterial({ map: faceTex }), darkMat]
    );
    head.position.y = 3.38;
    this.bossBody.add(head);

    // Legs
    const legGeo = new THREE.BoxGeometry(0.42, 1.25, 0.48);
    const legMat = new THREE.MeshStandardMaterial({ color: 0x1e293b });
    const leftLeg = new THREE.Mesh(legGeo, legMat);
    leftLeg.position.set(-0.38, 0.65, 0);
    const rightLeg = new THREE.Mesh(legGeo, legMat);
    rightLeg.position.set(0.38, 0.65, 0);
    this.bossBody.add(leftLeg, rightLeg);

    // Glowing MacBook in left hand & coffee mug in right hand
    const laptop = new THREE.Mesh(
      new THREE.BoxGeometry(0.9, 0.58, 0.1),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    laptop.position.set(-1.05, 2.25, 0.45);
    laptop.rotation.x = -0.3;
    this.bossBody.add(laptop);

    const mug = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.18, 0.34, 12),
      new THREE.MeshBasicMaterial({ color: 0xfacc15 })
    );
    mug.position.set(1.02, 2.25, 0.42);
    this.bossBody.add(mug);

    const bossAura = new THREE.PointLight(0xf43f5e, 3.0, 12);
    bossAura.position.set(0, 2.5, 1.5);
    this.bossBody.add(bossAura);

    this.bubbleTextures = BOSS_QUOTES.map((q) => createBossBubbleTexture(q));
    this.bubbleSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: this.bubbleTextures[0], transparent: true, depthTest: false })
    );
    this.bubbleSprite.position.set(0, 4.65, 0);
    this.bubbleSprite.scale.set(4.6, 1.05, 1);
    this.bossGroup.add(this.bubbleSprite);

    // Fiber-optic laser cable emitter floating beside the RAM stick
    this.cableGroup.visible = false;
    const emitter = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.18, 0.9, 10),
      new THREE.MeshBasicMaterial({ color: 0x00f0ff })
    );
    emitter.rotation.x = Math.PI / 2;
    const cableTail = new THREE.Mesh(
      new THREE.TorusGeometry(0.45, 0.05, 6, 18, Math.PI),
      new THREE.MeshBasicMaterial({ color: 0xf43f5e })
    );
    cableTail.position.set(-0.35, -0.1, 0.35);
    this.cableGroup.add(emitter, cableTail);
    this.group.add(this.cableGroup);

    // Pulsing telegraph warning strip ahead of player
    this.warningFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(9.6, 16),
      new THREE.MeshBasicMaterial({
        color: 0xff2a55,
        transparent: true,
        opacity: 0.32,
        side: THREE.DoubleSide,
      })
    );
    this.warningFloor.rotation.x = -Math.PI / 2;
    this.warningFloor.position.set(0, 0.05, -8);
    this.warningFloor.visible = false;
    this.group.add(this.warningFloor);
  }

  public isActive(): boolean {
    return this.active;
  }

  public reset(): void {
    this.active = false;
    this.bossGroup.visible = false;
    this.cableGroup.visible = false;
    this.warningFloor.visible = false;
    this.pendingAttack = null;
    this.telegraphTimer = 0;

    for (const b of this.bolts) this.group.remove(b.mesh);
    for (const a of this.attacks) this.group.remove(a.mesh);
    this.bolts = [];
    this.attacks = [];
  }

  public startBoss(tier: number, sound: SoundEngine): void {
    this.reset();
    this.active = true;
    this.tier = tier;
    this.maxHp = 18 + (tier - 1) * 8;
    this.hp = this.maxHp;
    this.bossLane = 1;
    this.bossX = LANES[1];

    this.bossGroup.visible = true;
    this.bossGroup.position.set(0, 0, -17);
    this.cableGroup.visible = true;

    this.jukeTimer = 1.0;
    this.attackTimer = 1.4;
    this.autoFireTimer = 0.15;
    this.hitFlashTimer = 0;

    this.bubbleSprite.material.map = this.bubbleTextures[(tier - 1) % this.bubbleTextures.length];
    this.bubbleSprite.material.needsUpdate = true;

    sound.playBossWarn();
  }

  public triggerManualShot(playerLane: number, playerPos: THREE.Vector3, sound: SoundEngine): void {
    if (!this.active || this.manualCooldown > 0) return;
    this.manualCooldown = 0.14;
    this.fireBolt(playerLane, playerPos, sound);
  }

  private fireBolt(lane: number, playerPos: THREE.Vector3, sound: SoundEngine): void {
    const mesh = new THREE.Mesh(this.laserGeo, this.laserMat);
    mesh.position.set(playerPos.x, playerPos.y + 1.15, -1.0);
    this.group.add(mesh);
    this.bolts.push({ mesh, lane });
    sound.playLaser();
  }

  private spawnAttack(kind: AttackKind, safeLane: number): void {
    const g = new THREE.Group();
    const localBoxes: THREE.Box3[] = [];
    const speed = 46 + this.tier * 4;

    if (kind === 'merge_wall') {
      const mat = new THREE.MeshBasicMaterial({ color: 0xff2a55 });
      const signMat = new THREE.MeshBasicMaterial({ map: this.mergeTex });
      for (const lane of [0, 1, 2]) {
        if (lane === safeLane) continue;
        const wall = new THREE.Mesh(new THREE.BoxGeometry(2.5, 3.2, 0.8), mat);
        wall.position.set(LANES[lane], 1.6, 0);
        const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 1.0), signMat);
        sign.position.set(LANES[lane], 1.8, 0.42);
        g.add(wall, sign);
        localBoxes.push(
          new THREE.Box3(
            new THREE.Vector3(LANES[lane] - 1.15, 0, -0.4),
            new THREE.Vector3(LANES[lane] + 1.15, 3.2, 0.4)
          )
        );
      }
    } else if (kind === 'stack_sweep') {
      const beam = new THREE.Mesh(
        new THREE.BoxGeometry(9.6, 0.85, 0.6),
        new THREE.MeshBasicMaterial({ color: 0xf97316 })
      );
      beam.position.set(0, 0.45, 0);
      const sign = new THREE.Mesh(
        new THREE.PlaneGeometry(3.2, 0.8),
        new THREE.MeshBasicMaterial({ map: this.sweepTex })
      );
      sign.position.set(0, 0.5, 0.32);
      g.add(beam, sign);
      localBoxes.push(new THREE.Box3(new THREE.Vector3(-4.8, 0, -0.3), new THREE.Vector3(4.8, 0.9, 0.3)));
    } else {
      // oom_beam: high laser across all 3 lanes — must SLIDE under
      const beam = new THREE.Mesh(
        new THREE.BoxGeometry(9.6, 1.45, 0.55),
        new THREE.MeshBasicMaterial({ color: 0xff2a55 })
      );
      beam.position.set(0, 1.98, 0);
      const sign = new THREE.Mesh(
        new THREE.PlaneGeometry(3.2, 0.9),
        new THREE.MeshBasicMaterial({ map: this.oomTex })
      );
      sign.position.set(0, 1.98, 0.3);
      g.add(beam, sign);
      localBoxes.push(new THREE.Box3(new THREE.Vector3(-4.8, 1.22, -0.3), new THREE.Vector3(4.8, 2.8, 0.3)));
    }

    g.position.set(0, 0, -16);
    this.group.add(g);
    this.attacks.push({ kind, mesh: g, localBoxes, speed, hitProcessed: false });
  }

  public getHudState(): BossHudState {
    const title = BOSS_TITLES[Math.min(this.tier - 1, BOSS_TITLES.length - 1)];
    return {
      active: this.active,
      name: `${title} (LVL ${this.tier})`,
      hp: Math.max(0, this.hp),
      maxHp: this.maxHp,
      isWarning: Boolean(this.pendingAttack),
      bannerText: this.pendingAttack
        ? 'INCOMING SUDDEN ATTACK — DODGE!'
        : 'FIBER OPTIC LASER ACTIVE — LINE UP & BLAST HIM!',
    };
  }

  public update(
    dt: number,
    playerLane: number,
    playerBox: THREE.Box3,
    playerPos: THREE.Vector3,
    sound: SoundEngine,
    spawnBurst: (pos: THREE.Vector3, colorHex: number, count?: number) => void,
    laserDamage = 1
  ): BossStepResult {
    const res: BossStepResult = {
      active: this.active,
      hitPlayer: false,
      bossDefeated: false,
      bonusScore: 0,
    };
    if (!this.active) return res;

    this.animTime += dt;
    if (this.manualCooldown > 0) this.manualCooldown -= dt;

    // Position fiber optic blaster next to the player
    this.cableGroup.position.set(playerPos.x + 0.95, playerPos.y + 1.15, -0.35);

    // Auto-fire fiber optic laser down player's current lane
    this.autoFireTimer -= dt;
    if (this.autoFireTimer <= 0) {
      this.autoFireTimer = 0.24;
      this.fireBolt(playerLane, playerPos, sound);
    }

    // Sudden boss jukes / lane teleports
    this.jukeTimer -= dt;
    if (this.jukeTimer <= 0) {
      this.jukeTimer = Math.max(0.75, 1.45 - this.tier * 0.14) + Math.random() * 0.45;
      const otherLanes = [0, 1, 2].filter((l) => l !== this.bossLane);
      this.bossLane = otherLanes[Math.floor(Math.random() * otherLanes.length)];
      spawnBurst(new THREE.Vector3(this.bossX, 2.0, -17), 0xf43f5e, 10);
      this.bubbleSprite.material.map =
        this.bubbleTextures[Math.floor(Math.random() * this.bubbleTextures.length)];
      this.bubbleSprite.material.needsUpdate = true;
    }
    this.bossX = THREE.MathUtils.lerp(this.bossX, LANES[this.bossLane], Math.min(1, dt * 16));
    this.bossGroup.position.x = this.bossX;
    this.bossBody.position.y = Math.sin(this.animTime * 9) * 0.16;
    this.bossBody.rotation.z = Math.sin(this.animTime * 6) * 0.08;

    // Boss hit flash recovery
    if (this.hitFlashTimer > 0) {
      this.hitFlashTimer -= dt;
      this.torsoMat.emissive.setHex(this.hitFlashTimer > 0 ? 0x00f0ff : 0x000000);
    }

    // Telegraph & sudden boss attacks
    if (this.pendingAttack) {
      this.telegraphTimer -= dt;
      this.warningFloor.visible = Math.floor(this.telegraphTimer * 18) % 2 === 0;
      if (this.telegraphTimer <= 0) {
        this.warningFloor.visible = false;
        this.spawnAttack(this.pendingAttack.kind, this.pendingAttack.safeLane);
        this.pendingAttack = null;
      }
    } else {
      this.attackTimer -= dt;
      if (this.attackTimer <= 0) {
        this.attackTimer = Math.max(1.15, 1.85 - this.tier * 0.14);
        const kinds: AttackKind[] = ['merge_wall', 'stack_sweep', 'oom_beam'];
        const kind = kinds[Math.floor(Math.random() * kinds.length)];
        const safeLane = Math.floor(Math.random() * 3);
        this.pendingAttack = { kind, safeLane };
        this.telegraphTimer = Math.max(0.38, 0.55 - this.tier * 0.04);
        sound.playBossWarn();
      }
    }

    // Update fiber optic laser bolts
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const bolt = this.bolts[i];
      bolt.mesh.position.z -= 64 * dt;

      if (
        bolt.mesh.position.z <= -15.6 &&
        bolt.mesh.position.z >= -18.4 &&
        Math.abs(bolt.mesh.position.x - this.bossX) < 1.35
      ) {
        this.group.remove(bolt.mesh);
        this.bolts.splice(i, 1);
        this.hp -= laserDamage;
        this.hitFlashTimer = 0.08;
        sound.playBossHit();
        spawnBurst(new THREE.Vector3(this.bossX, 2.2, -16.5), 0x00f0ff, 8);

        if (this.hp <= 0) {
          spawnBurst(new THREE.Vector3(this.bossX, 2.2, -17), 0xfacc15, 36);
          spawnBurst(new THREE.Vector3(this.bossX, 2.8, -17), 0xf43f5e, 28);
          sound.playBossDefeat();
          this.reset();
          res.active = false;
          res.bossDefeated = true;
          res.bonusScore = 2500;
          return res;
        }
        continue;
      }

      if (bolt.mesh.position.z < -26) {
        this.group.remove(bolt.mesh);
        this.bolts.splice(i, 1);
      }
    }

    // Update boss attacks & check player collision
    for (let i = this.attacks.length - 1; i >= 0; i--) {
      const atk = this.attacks[i];
      atk.mesh.position.z += atk.speed * dt;

      if (!atk.hitProcessed) {
        for (const lb of atk.localBoxes) {
          this.worldBox.copy(lb).translate(atk.mesh.position);
          if (this.worldBox.intersectsBox(playerBox)) {
            atk.hitProcessed = true;
            res.hitPlayer = true;
            spawnBurst(playerPos.clone().setY(1.2), 0xff2a55, 18);
            break;
          }
        }
      }

      if (atk.mesh.position.z > 12) {
        this.group.remove(atk.mesh);
        this.attacks.splice(i, 1);
      }
    }

    return res;
  }
}
