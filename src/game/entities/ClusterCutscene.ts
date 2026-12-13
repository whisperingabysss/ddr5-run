import * as THREE from 'three';
import { SoundEngine } from '../audio/SoundEngine';

function createScreenTexture(allocated: boolean, tierLabel = 'RAM'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = allocated ? '#052e16' : '#2b1206';
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = allocated ? '#22c55e' : '#f59e0b';
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 496, 240);

  ctx.fillStyle = allocated ? '#4ade80' : '#fbbf24';
  ctx.font = '900 36px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(allocated ? `${tierLabel} ALLOCATED!` : 'STARGATE CLUSTER RACK', 256, 95);

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 28px "Inter", system-ui, sans-serif';
  ctx.fillText(allocated ? 'NOW TRAINING GPT-6...' : 'EMPTY DIMM SLOT READY', 256, 165);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class ClusterCutscene {
  public readonly group = new THREE.Group();
  private readonly screenMat: THREE.MeshBasicMaterial;
  private readonly emptyTex = createScreenTexture(false);
  private allocatedTex = createScreenTexture(true);
  private readonly slotGlow: THREE.Mesh;

  private timer = 0;
  private slammed = false;
  private readonly duration = 2.35;
  private readonly startRamPos = new THREE.Vector3();
  private readonly startSamPos = new THREE.Vector3();
  private readonly slotPos = new THREE.Vector3(2.35, 1.9, -1.2);

  constructor() {
    this.group.visible = false;

    // Towering Stargate Cluster Server Rack beside the lane
    const rack = new THREE.Mesh(
      new THREE.BoxGeometry(2.3, 4.8, 2.2),
      new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        metalness: 0.72,
        roughness: 0.28,
      })
    );
    rack.position.set(2.85, 2.4, -1.2);
    this.group.add(rack);

    // Glowing emerald trim rails
    const railMat = new THREE.MeshBasicMaterial({ color: 0x10a37f });
    for (const dz of [-1.08, 1.08]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(2.36, 4.82, 0.12), railMat);
      rail.position.set(2.85, 2.4, -1.2 + dz);
      this.group.add(rail);
    }

    // Open glowing DIMM slot on the left face of the rack
    this.slotGlow = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 1.85, 0.34),
      new THREE.MeshBasicMaterial({ color: 0x00f0ff })
    );
    this.slotGlow.position.set(1.72, 1.9, -1.2);
    this.group.add(this.slotGlow);

    // Status monitor mounted above slot facing the camera
    this.screenMat = new THREE.MeshBasicMaterial({ map: this.emptyTex });
    const monitor = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.1), this.screenMat);
    monitor.position.set(2.85, 3.8, -0.08);
    this.group.add(monitor);
  }

  public start(ramPos: THREE.Vector3, samPos: THREE.Vector3, tierLabel = 'RAM'): void {
    this.group.visible = true;
    this.timer = 0;
    this.slammed = false;
    this.allocatedTex = createScreenTexture(true, tierLabel);
    this.screenMat.map = this.emptyTex;
    this.screenMat.needsUpdate = true;
    this.startRamPos.copy(ramPos);
    this.startSamPos.copy(samPos);
  }

  public hide(): void {
    this.group.visible = false;
  }

  public update(
    dt: number,
    ramGroup: THREE.Group,
    samGroup: THREE.Group,
    camera: THREE.PerspectiveCamera,
    sound: SoundEngine,
    spawnBurst: (pos: THREE.Vector3, colorHex: number, count?: number) => void
  ): boolean {
    this.timer += dt;

    // Dramatic close-up camera framing Sam + Cluster Rack
    camera.position.lerp(new THREE.Vector3(-0.2, 3.15, 5.4), Math.min(1, dt * 4.5));
    camera.lookAt(1.5, 1.9, -1.1);

    if (this.timer < 0.65) {
      // Phase 1: Sam grabs & hoists the flailing DDR5 stick
      const p = this.timer / 0.65;
      samGroup.visible = true;
      samGroup.position.lerpVectors(this.startSamPos, new THREE.Vector3(this.startRamPos.x, 0, 0.6), p);
      ramGroup.position.set(
        samGroup.position.x,
        THREE.MathUtils.lerp(this.startRamPos.y, 2.55, p),
        THREE.MathUtils.lerp(this.startRamPos.z, 0.2, p)
      );
      ramGroup.rotation.z = Math.sin(this.timer * 34) * 0.35;
    } else if (this.timer < 1.45) {
      // Phase 2: Sam carries the DDR5 stick to the open Stargate DIMM slot
      const p = (this.timer - 0.65) / 0.8;
      samGroup.position.lerpVectors(
        new THREE.Vector3(this.startRamPos.x, 0, 0.6),
        new THREE.Vector3(0.95, 0, -1.0),
        p
      );
      ramGroup.position.set(
        THREE.MathUtils.lerp(this.startRamPos.x, 1.35, p),
        THREE.MathUtils.lerp(2.55, 1.95, p),
        THREE.MathUtils.lerp(0.2, -1.2, p)
      );
      ramGroup.rotation.z = Math.sin(this.timer * 38) * 0.25 + p * (Math.PI * 0.5);
    } else {
      // Phase 3: Sam SLAMS the DDR5 stick straight into the cluster slot
      const p = Math.min(1, (this.timer - 1.45) / 0.28);
      samGroup.position.set(0.95, 0, -1.0);
      ramGroup.position.set(
        THREE.MathUtils.lerp(1.35, 1.82, p),
        1.9,
        -1.2
      );
      ramGroup.rotation.set(0, Math.PI * 0.5, Math.PI * 0.5);

      if (!this.slammed && p >= 0.85) {
        this.slammed = true;
        this.screenMat.map = this.allocatedTex;
        this.screenMat.needsUpdate = true;
        sound.playClusterSlam();
        spawnBurst(this.slotPos, 0x00f0ff, 28);
        spawnBurst(this.slotPos, 0x22c55e, 22);
      }
    }

    return this.timer >= this.duration;
  }
}
