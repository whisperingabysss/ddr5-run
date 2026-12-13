import * as THREE from 'three';
import { SoundEngine } from './audio/SoundEngine';
import { BossManager } from './entities/BossManager';
import { ClusterCutscene } from './entities/ClusterCutscene';
import { RamStick } from './entities/RamStick';
import { SamAltman } from './entities/SamAltman';
import {
  ActivePowerUps,
  BASE_SPEED,
  GAME_OVER_REASONS,
  GamePhase,
  HudState,
  MAX_SPEED,
  RAM_TIERS,
} from './types';
import { Hud } from './ui/Hud';
import { DatacenterTrack } from './world/DatacenterTrack';
import { ObstacleManager } from './world/ObstacleManager';

const HIGHSCORE_KEY = 'ddr5_run_highscore';
const WALLET_KEY = 'ddr5_run_wallet';
const TIER_KEY = 'ddr5_run_tier';

export class Game {
  private readonly scene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;
  private readonly renderer: THREE.WebGLRenderer;

  private readonly sound = new SoundEngine();
  private readonly ram = new RamStick();
  private readonly sam = new SamAltman();
  private readonly track = new DatacenterTrack();
  private readonly obstacles = new ObstacleManager();
  private readonly cutscene = new ClusterCutscene();
  private readonly boss = new BossManager();
  private readonly hud: Hud;

  private phase: GamePhase = 'menu';
  private score = 0;
  private highScore = 0;
  private distance = 0;
  private chips = 0;
  private wallet = 0;
  private tierIndex = 0;
  private chipStreak = 0;
  private speed = BASE_SPEED;
  private shakeTime = 0;
  private shakeIntensity = 0;
  private menuOrbitAngle = 0;
  private gameOverReason = '';
  private pendingGameOverReason = '';
  private nextBossScore = 10000;
  private bossTier = 1;
  private speechSubtitle = '';

  private powerUps: ActivePowerUps = {
    xmp: 0,
    shield: false,
    magnet: 0,
  };

  private lastTime = performance.now();
  private touchStartX = 0;
  private touchStartY = 0;
  private touchActive = false;

  constructor(container: HTMLElement) {
    this.highScore = Number(localStorage.getItem(HIGHSCORE_KEY) || '0') || 0;
    this.wallet = Number(localStorage.getItem(WALLET_KEY) || '0') || 0;
    const savedTier = Number(localStorage.getItem(TIER_KEY) || '0') || 0;
    this.tierIndex = Math.max(0, Math.min(RAM_TIERS.length - 1, savedTier));

    // Scene & fog (vibrant deep synth-indigo so obstacles read clearly far ahead)
    this.scene.background = new THREE.Color(0x0c142c);
    this.scene.fog = new THREE.FogExp2(0x0c142c, 0.0078);

    this.camera = new THREE.PerspectiveCamera(
      62,
      window.innerWidth / window.innerHeight,
      0.1,
      200
    );
    this.camera.position.set(0, 4.2, 7.0);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    this.setupLighting();

    this.scene.add(this.track.group);
    this.scene.add(this.obstacles.group);
    this.scene.add(this.ram.group);
    this.scene.add(this.sam.group);
    this.scene.add(this.cutscene.group);
    this.scene.add(this.boss.group);

    this.hud = new Hud(container, {
      onStart: () => this.startRun(),
      onResume: () => this.togglePause(),
      onRestart: () => this.startRun(),
      onUpgrade: () => this.upgradeRam(),
      onTogglePause: () => this.togglePause(),
      onToggleMute: () => {
        this.sound.toggleMute();
        this.syncHud();
      },
    });

    this.ram.setTier(this.tierIndex);
    this.ram.reset();
    this.sam.setTargetLabel(RAM_TIERS[this.tierIndex].shortLabel);
    this.sam.reset();
    this.bindEvents();
    this.syncHud();
    requestAnimationFrame(this.loop);
  }

  private setupLighting(): void {
    const hemi = new THREE.HemisphereLight(0x7dd3fc, 0x1e293b, 1.55);
    this.scene.add(hemi);

    const dir = new THREE.DirectionalLight(0xffffff, 2.2);
    dir.position.set(8, 18, 12);
    dir.castShadow = true;
    dir.shadow.mapSize.set(1024, 1024);
    dir.shadow.camera.near = 1;
    dir.shadow.camera.far = 50;
    dir.shadow.camera.left = -12;
    dir.shadow.camera.right = 12;
    dir.shadow.camera.top = 12;
    dir.shadow.camera.bottom = -12;
    this.scene.add(dir);

    const cyanRim = new THREE.PointLight(0x00f0ff, 2.8, 40);
    cyanRim.position.set(-7, 4, -8);
    this.scene.add(cyanRim);

    const magentaRim = new THREE.PointLight(0xf43f5e, 2.4, 40);
    magentaRim.position.set(7, 4, -10);
    this.scene.add(magentaRim);

    const emeraldRim = new THREE.PointLight(0x10a37f, 2.0, 45);
    emeraldRim.position.set(0, 6, -24);
    this.scene.add(emeraldRim);
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', this.onKeyDown);

    const canvas = this.renderer.domElement;
    canvas.addEventListener('touchstart', this.onTouchStart, { passive: true });
    canvas.addEventListener('touchend', this.onTouchEnd, { passive: true });
  }

  private onResize = (): void => {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    this.sound.unlock();

    if (e.code === 'KeyM') {
      this.sound.toggleMute();
      this.syncHud();
      return;
    }

    if (e.code === 'KeyP' || e.code === 'Escape') {
      if (this.phase === 'playing' || this.phase === 'paused') {
        this.togglePause();
      }
      return;
    }

    if (this.phase === 'menu' || this.phase === 'gameover') {
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        this.startRun();
      }
      return;
    }

    if (this.phase !== 'playing') return;

    switch (e.code) {
      case 'ArrowLeft':
      case 'KeyA':
        if (this.ram.moveLane(-1)) this.sound.playLaneSwitch();
        break;
      case 'ArrowRight':
      case 'KeyD':
        if (this.ram.moveLane(1)) this.sound.playLaneSwitch();
        break;
      case 'ArrowUp':
      case 'KeyW':
      case 'Space':
        e.preventDefault();
        if (this.ram.jump()) this.sound.playJump();
        break;
      case 'ArrowDown':
      case 'KeyS':
        if (this.ram.slide()) this.sound.playSlide();
        break;
      case 'KeyF':
      case 'ShiftLeft':
      case 'ShiftRight':
        this.boss.triggerManualShot(this.ram.laneIndex, this.ram.group.position, this.sound);
        break;
    }
  };

  private onTouchStart = (e: TouchEvent): void => {
    if (e.touches.length === 0) return;
    this.sound.unlock();
    this.touchActive = true;
    this.touchStartX = e.touches[0].clientX;
    this.touchStartY = e.touches[0].clientY;
  };

  private onTouchEnd = (e: TouchEvent): void => {
    if (!this.touchActive || e.changedTouches.length === 0) return;
    this.touchActive = false;

    if (this.phase !== 'playing') return;

    const dx = e.changedTouches[0].clientX - this.touchStartX;
    const dy = e.changedTouches[0].clientY - this.touchStartY;
    const threshold = 28;

    if (Math.abs(dx) < threshold && Math.abs(dy) < threshold) {
      this.boss.triggerManualShot(this.ram.laneIndex, this.ram.group.position, this.sound);
      return;
    }

    if (Math.abs(dx) > Math.abs(dy)) {
      if (this.ram.moveLane(dx > 0 ? 1 : -1)) this.sound.playLaneSwitch();
    } else if (dy < 0) {
      if (this.ram.jump()) this.sound.playJump();
    } else {
      if (this.ram.slide()) this.sound.playSlide();
    }
  };

  public startRun(): void {
    this.sound.unlock();
    this.phase = 'playing';
    this.score = 0;
    this.distance = 0;
    this.chips = 0;
    this.chipStreak = 0;
    this.speed = BASE_SPEED;
    this.shakeTime = 0;
    this.gameOverReason = '';
    this.pendingGameOverReason = '';
    this.nextBossScore = 10000;
    this.bossTier = 1;
    this.speechSubtitle = '';
    const tier = RAM_TIERS[this.tierIndex];
    this.powerUps = { xmp: 0, shield: tier.startsWithShield, magnet: 0 };

    this.ram.setTier(this.tierIndex);
    this.ram.reset();
    this.ram.group.rotation.set(0, 0, 0);
    this.sam.setTargetLabel(tier.shortLabel);
    this.sam.reset();
    this.sam.group.rotation.set(0, 0, 0);
    this.track.reset();
    this.obstacles.reset();
    this.cutscene.hide();
    this.boss.reset();

    this.sound.startBassLoop();
    this.sound.startRamSpeech(true);
    this.syncHud();
  }

  public upgradeRam(): void {
    if (this.tierIndex >= RAM_TIERS.length - 1) return;
    const nextTier = RAM_TIERS[this.tierIndex + 1];
    if (this.wallet < nextTier.cost) return;

    this.sound.unlock();
    this.wallet -= nextTier.cost;
    this.tierIndex += 1;
    localStorage.setItem(WALLET_KEY, String(this.wallet));
    localStorage.setItem(TIER_KEY, String(this.tierIndex));

    this.ram.setTier(this.tierIndex);
    this.sam.setTargetLabel(RAM_TIERS[this.tierIndex].shortLabel);
    this.sound.playPowerUp();
    this.obstacles.spawnBurst(this.ram.group.position.clone().setY(1.4), 0x00f0ff, 22);
    this.syncHud();
  }

  public togglePause(): void {
    if (this.phase === 'playing') {
      this.phase = 'paused';
      this.sound.stopBassLoop();
      this.sound.stopRamSpeech();
    } else if (this.phase === 'paused') {
      this.phase = 'playing';
      this.lastTime = performance.now();
      this.sound.startBassLoop();
      this.sound.startRamSpeech(false);
    }
    this.syncHud();
  }

  private triggerCaught(reason?: string): void {
    this.phase = 'caught';
    this.sound.stopBassLoop();
    this.sound.stopRamSpeech();
    this.sound.playStumble();
    this.addShake(0.32, 0.25);
    this.boss.reset();
    this.pendingGameOverReason =
      reason ?? GAME_OVER_REASONS[Math.floor(Math.random() * GAME_OVER_REASONS.length)];
    this.cutscene.start(
      this.ram.group.position,
      this.sam.group.position,
      RAM_TIERS[this.tierIndex].shortLabel
    );
    this.syncHud();
  }

  private finishGameOver(reason?: string): void {
    this.phase = 'gameover';
    this.sound.playGameOver();
    this.addShake(0.45, 0.35);

    const finalScore = Math.floor(this.score);
    if (finalScore > this.highScore) {
      this.highScore = finalScore;
      localStorage.setItem(HIGHSCORE_KEY, String(this.highScore));
    }

    this.gameOverReason =
      reason ?? GAME_OVER_REASONS[Math.floor(Math.random() * GAME_OVER_REASONS.length)];
    this.syncHud();
  }

  private addShake(duration: number, intensity: number): void {
    this.shakeTime = Math.max(this.shakeTime, duration);
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
  }

  private loop = (now: number): void => {
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;

    if (this.phase === 'playing') {
      this.updatePlaying(dt);
    } else if (this.phase === 'caught') {
      this.obstacles.update(dt, 0, this.distance, this.ram.getHitbox(), this.ram.group.position, false, false, true);
      const done = this.cutscene.update(
        dt,
        this.ram.group,
        this.sam.group,
        this.camera,
        this.sound,
        (pos, color, count) => this.obstacles.spawnBurst(pos, color, count)
      );
      if (done) {
        this.finishGameOver(this.pendingGameOverReason);
      }
    } else if (this.phase === 'menu') {
      this.updateMenu(dt);
    } else {
      // Still let camera shake decay on gameover
      this.updateCamera(dt, false);
    }

    this.renderer.render(this.scene, this.camera);
    requestAnimationFrame(this.loop);
  };

  private updateMenu(dt: number): void {
    this.menuOrbitAngle += dt * 0.65;
    this.ram.update(dt, BASE_SPEED, false, false, false);
    this.sam.update(dt, 0, BASE_SPEED, false);
    this.track.update(dt, 10, false);

    // Keep DDR5 stick on right & Sam Altman on left facing the viewer
    this.ram.group.position.set(1.35, 0, 0.4);
    this.camera.position.set(
      0.6 + Math.sin(this.menuOrbitAngle) * 1.4,
      2.75 + Math.sin(this.menuOrbitAngle * 1.3) * 0.18,
      6.4
    );
    this.camera.lookAt(-0.35, 1.7, -0.2);
  }

  private updatePlaying(dt: number): void {
    // Power-up timers
    if (this.powerUps.xmp > 0) {
      this.powerUps.xmp = Math.max(0, this.powerUps.xmp - dt);
    }
    if (this.powerUps.magnet > 0) {
      this.powerUps.magnet = Math.max(0, this.powerUps.magnet - dt);
    }

    const xmpActive = this.powerUps.xmp > 0;
    const magnetActive = this.powerUps.magnet > 0;

    // Speed ramp
    const targetSpeed = Math.min(MAX_SPEED, BASE_SPEED + this.distance * 0.018);
    this.speed = xmpActive ? Math.min(MAX_SPEED + 12, targetSpeed * 1.35) : targetSpeed;

    // Advance distance & score (scaled by RAM tier multiplier)
    const tier = RAM_TIERS[this.tierIndex];
    const distDelta = this.speed * dt;
    this.distance += distDelta;
    this.score += distDelta * (xmpActive ? 6.0 : 3.5) * tier.scoreMult;

    // Trigger Senior OpenAI Developer boss fight every 10,000 points
    if (this.score >= this.nextBossScore && !this.boss.isActive()) {
      this.boss.startBoss(this.bossTier, this.sound);
    }

    // Update entities & world
    this.ram.update(dt, this.speed, xmpActive, this.powerUps.shield, true);
    this.sam.update(dt, this.ram.group.position.x, this.speed, true);
    this.track.update(dt, this.speed, xmpActive);

    const step = this.obstacles.update(
      dt,
      this.speed,
      this.distance,
      this.ram.getHitbox(),
      this.ram.group.position,
      xmpActive,
      magnetActive || tier.passiveMagnet,
      this.boss.isActive()
    );

    if (step.chipsCollected > 0) {
      this.chips += step.chipsCollected;
      this.wallet += step.chipsCollected;
      localStorage.setItem(WALLET_KEY, String(this.wallet));
      this.chipStreak += step.chipsCollected;
      this.score += step.chipsCollected * 100 * tier.scoreMult;
      this.sound.playChip(this.chipStreak);
    }

    if (step.smashedObstacles > 0) {
      this.score += step.smashedObstacles * 250;
      this.sound.playSmash();
      this.addShake(0.16, 0.14);
    }

    if (step.powerUpCollected) {
      this.sound.playPowerUp();
      if (step.powerUpCollected === 'xmp') this.powerUps.xmp = 6.0;
      if (step.powerUpCollected === 'shield') this.powerUps.shield = true;
      if (step.powerUpCollected === 'magnet') this.powerUps.magnet = 8.0;
    }

    if (step.hitKind === 'stumble') {
      this.chipStreak = 0;
      this.ram.triggerStumble();
      this.addShake(0.28, 0.22);
      this.sound.playStumble();
      const caught = this.sam.surge();
      if (caught) {
        this.triggerCaught('Sam caught up and slammed you into the Stargate Cluster!');
        return;
      }
    } else if (step.hitKind === 'fatal') {
      if (this.powerUps.shield) {
        this.powerUps.shield = false;
        this.ram.triggerStumble();
        this.addShake(0.26, 0.2);
        this.sound.playShieldBreak();
        this.obstacles.spawnBurst(this.ram.group.position.clone().setY(1.1), 0x38bdf8, 20);
      } else {
        this.triggerCaught();
        return;
      }
    }

    // Boss fight update & attacks
    const bossRes = this.boss.update(
      dt,
      this.ram.laneIndex,
      this.ram.getHitbox(),
      this.ram.group.position,
      this.sound,
      (pos, color, count) => this.obstacles.spawnBurst(pos, color, count),
      tier.laserDamage
    );
    if (bossRes.bossDefeated) {
      this.score += bossRes.bonusScore;
      this.bossTier++;
      this.nextBossScore = Math.floor(this.score) + 10000;
      this.addShake(0.35, 0.28);
    } else if (bossRes.hitPlayer) {
      if (this.powerUps.shield) {
        this.powerUps.shield = false;
        this.ram.triggerStumble();
        this.addShake(0.26, 0.2);
        this.sound.playShieldBreak();
        this.obstacles.spawnBurst(this.ram.group.position.clone().setY(1.1), 0x38bdf8, 20);
      } else {
        this.triggerCaught('Wrecked by the Senior OpenAI Developer and allocated to GPT-6.');
        return;
      }
    }

    this.updateCamera(dt, xmpActive);
    this.syncHud();
  }

  private updateCamera(dt: number, xmpActive: boolean): void {
    const targetFov = xmpActive ? 74 : 62 + ((this.speed - BASE_SPEED) / (MAX_SPEED - BASE_SPEED)) * 8;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, dt * 6);
      this.camera.updateProjectionMatrix();
    }

    const baseCamX = this.ram.group.position.x * 0.52;
    const baseCamY = 4.4 + this.ram.group.position.y * 0.35;
    const baseCamZ = 8.4;

    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
      shakeX = (Math.random() - 0.5) * this.shakeIntensity;
      shakeY = (Math.random() - 0.5) * this.shakeIntensity;
    }

    this.camera.position.x = THREE.MathUtils.lerp(this.camera.position.x, baseCamX, dt * 8) + shakeX;
    this.camera.position.y = THREE.MathUtils.lerp(this.camera.position.y, baseCamY, dt * 8) + shakeY;
    this.camera.position.z = baseCamZ;

    this.camera.lookAt(this.ram.group.position.x * 0.4, 1.45, -9);
  }

  private syncHud(): void {
    const tier = RAM_TIERS[this.tierIndex];
    const mtSpeed = Math.round(tier.baseMt + ((this.speed - BASE_SPEED) / (MAX_SPEED - BASE_SPEED)) * 2400);
    const state: HudState = {
      phase: this.phase,
      score: Math.floor(this.score),
      highScore: Math.max(this.highScore, Math.floor(this.score)),
      distance: Math.floor(this.distance),
      chips: this.chips,
      wallet: this.wallet,
      tierIndex: this.tierIndex,
      mtSpeed,
      samThreat: this.sam.proximity,
      powerUps: { ...this.powerUps },
      boss: this.boss.getHudState(),
      speechSubtitle: this.speechSubtitle,
      muted: this.sound.isMuted(),
      gameOverReason: this.gameOverReason,
    };
    this.hud.render(state);
  }
}
