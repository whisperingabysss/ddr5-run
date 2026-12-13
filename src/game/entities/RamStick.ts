import * as THREE from 'three';
import { GRAVITY, JUMP_VELOCITY, LANES, SLIDE_DURATION } from '../types';

function createStickLabelTexture(
  gen: string,
  cap: string,
  spec: string,
  accentHex: string
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#11151d';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = '#1a2232';
  for (let x = -40; x < canvas.width + 60; x += 28) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 14, 0);
    ctx.lineTo(x - 24, canvas.height);
    ctx.lineTo(x - 38, canvas.height);
    ctx.closePath();
    ctx.fill();
  }

  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 4;
  ctx.strokeRect(8, 8, canvas.width - 16, canvas.height - 16);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 50px "Inter", system-ui, sans-serif';
  ctx.fillText(gen, 28, 72);

  ctx.fillStyle = accentHex;
  ctx.font = '900 52px "Inter", system-ui, sans-serif';
  ctx.fillText(cap, 200, 72);

  ctx.fillStyle = '#0c1018';
  ctx.fillRect(28, 92, 456, 68);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 2;
  ctx.strokeRect(28, 92, 456, 68);

  ctx.fillStyle = '#facc15';
  ctx.font = '700 28px monospace';
  ctx.fillText(spec, 44, 136);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createMiniDatacenterTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 384;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#090d16';
  ctx.fillRect(0, 0, 256, 384);
  ctx.strokeStyle = '#00f0ff';
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 244, 372);

  // Neon banner at top
  ctx.fillStyle = '#10a37f';
  ctx.fillRect(16, 16, 224, 52);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 20px "Inter", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('MY OWN DATACENTER', 128, 49);

  // Server blade bays + blinking LEDs
  const ledColors = ['#22c55e', '#00f0ff', '#facc15', '#f43f5e'];
  for (let y = 82; y < 354; y += 28) {
    ctx.fillStyle = '#151e30';
    ctx.fillRect(18, y, 220, 21);
    ctx.fillStyle = '#070a10';
    for (let x = 26; x < 146; x += 14) {
      ctx.fillRect(x, y + 5, 9, 11);
    }
    for (let l = 0; l < 4; l++) {
      ctx.fillStyle = ledColors[(y + l) % ledColors.length];
      ctx.fillRect(168 + l * 15, y + 6, 8, 8);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class RamStick {
  public readonly group = new THREE.Group();
  private readonly bodyGroup = new THREE.Group();
  private readonly visualGroup = new THREE.Group();
  private readonly rgbBarMat: THREE.MeshStandardMaterial;
  private readonly rgbGlowLight: THREE.PointLight;
  private readonly shieldMesh: THREE.Mesh;
  private readonly xmpAuraMesh: THREE.Mesh;
  private hbmRing: THREE.Mesh | null = null;
  private tierIndex = 0;

  private readonly leftArmPivot = new THREE.Group();
  private readonly rightArmPivot = new THREE.Group();
  private readonly leftLegPivot = new THREE.Group();
  private readonly rightLegPivot = new THREE.Group();

  public laneIndex = 1; // 0 = left, 1 = center, 2 = right
  private currentX = 0;
  private velocityY = 0;
  private posY = 0;
  private isGrounded = true;
  private slideTimer = 0;
  private stumbleFlash = 0;
  private runCycle = 0;
  private rgbHue = 0;

  private readonly hitbox = new THREE.Box3();
  private readonly hitboxCenter = new THREE.Vector3();
  private readonly hitboxSize = new THREE.Vector3();

  constructor() {
    this.group.add(this.bodyGroup);
    this.bodyGroup.add(this.visualGroup);

    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xf5b727,
      metalness: 0.9,
      roughness: 0.2,
      emissive: 0x3b2600,
      emissiveIntensity: 0.4,
    });

    this.rgbBarMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0x00f0ff,
      emissiveIntensity: 2.2,
      roughness: 0.15,
      metalness: 0.1,
    });

    this.rgbGlowLight = new THREE.PointLight(0x00f0ff, 1.6, 5.5);
    this.rgbGlowLight.position.set(0, 1.75, 0.3);
    this.bodyGroup.add(this.rgbGlowLight);

    this.buildTierVisual(0);

    // Stubby cartoon limbs
    const limbMat = new THREE.MeshStandardMaterial({
      color: 0x202938,
      roughness: 0.45,
      metalness: 0.4,
    });
    const shoeMat = new THREE.MeshStandardMaterial({
      color: 0x00f0ff,
      emissive: 0x007799,
      emissiveIntensity: 0.7,
      roughness: 0.3,
    });

    // Arms
    const armGeo = new THREE.CapsuleGeometry(0.09, 0.38, 4, 8);
    const gloveGeo = new THREE.SphereGeometry(0.11, 8, 8);

    this.leftArmPivot.position.set(-0.96, 1.28, 0);
    const leftArm = new THREE.Mesh(armGeo, limbMat);
    leftArm.position.y = -0.22;
    const leftGlove = new THREE.Mesh(gloveGeo, goldMat);
    leftGlove.position.y = -0.45;
    this.leftArmPivot.add(leftArm, leftGlove);
    this.bodyGroup.add(this.leftArmPivot);

    this.rightArmPivot.position.set(0.96, 1.28, 0);
    const rightArm = new THREE.Mesh(armGeo, limbMat);
    rightArm.position.y = -0.22;
    const rightGlove = new THREE.Mesh(gloveGeo, goldMat);
    rightGlove.position.y = -0.45;
    this.rightArmPivot.add(rightArm, rightGlove);
    this.bodyGroup.add(this.rightArmPivot);

    // Legs
    const legGeo = new THREE.CapsuleGeometry(0.11, 0.34, 4, 8);
    const shoeGeo = new THREE.BoxGeometry(0.24, 0.16, 0.42);

    this.leftLegPivot.position.set(-0.42, 0.65, 0);
    const leftLeg = new THREE.Mesh(legGeo, limbMat);
    leftLeg.position.y = -0.26;
    const leftShoe = new THREE.Mesh(shoeGeo, shoeMat);
    leftShoe.position.set(0, -0.56, -0.06);
    leftShoe.castShadow = true;
    this.leftLegPivot.add(leftLeg, leftShoe);
    this.bodyGroup.add(this.leftLegPivot);

    this.rightLegPivot.position.set(0.42, 0.65, 0);
    const rightLeg = new THREE.Mesh(legGeo, limbMat);
    rightLeg.position.y = -0.26;
    const rightShoe = new THREE.Mesh(shoeGeo, shoeMat);
    rightShoe.position.set(0, -0.56, -0.06);
    rightShoe.castShadow = true;
    this.rightLegPivot.add(rightLeg, rightShoe);
    this.bodyGroup.add(this.rightLegPivot);

    // Thermal Paste Shield bubble
    this.shieldMesh = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.38, 1),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        wireframe: true,
        transparent: true,
        opacity: 0.45,
      })
    );
    this.shieldMesh.position.y = 1.05;
    this.shieldMesh.visible = false;
    this.group.add(this.shieldMesh);

    // XMP Overclock aura ring
    this.xmpAuraMesh = new THREE.Mesh(
      new THREE.TorusGeometry(1.25, 0.06, 8, 32),
      new THREE.MeshBasicMaterial({
        color: 0xf43f5e,
        transparent: true,
        opacity: 0.8,
      })
    );
    this.xmpAuraMesh.position.y = 1.05;
    this.xmpAuraMesh.visible = false;
    this.group.add(this.xmpAuraMesh);
  }

  public setTier(tierIndex: number): void {
    const clamped = Math.max(0, Math.min(6, tierIndex));
    if (clamped === this.tierIndex && this.visualGroup.children.length > 0) return;
    this.tierIndex = clamped;
    this.buildTierVisual(clamped);
  }

  private buildTierVisual(tier: number): void {
    this.visualGroup.clear();
    this.hbmRing = null;

    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xf5b727,
      metalness: 0.9,
      roughness: 0.2,
      emissive: 0x3b2600,
      emissiveIntensity: 0.4,
    });

    if (tier === 0) {
      // 2GB DDR3: bare exposed green PCB with visible black DRAM IC chips
      const pcb = new THREE.Mesh(
        new THREE.BoxGeometry(1.72, 0.8, 0.09),
        new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.55, metalness: 0.2 })
      );
      pcb.position.y = 1.15;
      pcb.castShadow = true;
      this.visualGroup.add(pcb);

      const chipMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 });
      for (let i = -3; i <= 3; i++) {
        const ic = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.34, 0.13), chipMat);
        ic.position.set(i * 0.22, 1.24, 0);
        this.visualGroup.add(ic);
      }

      const labelMat = new THREE.MeshBasicMaterial({
        map: createStickLabelTexture('DDR3', '2GB', '1333 MT/s  |  CL9', '#4ade80'),
      });
      const front = new THREE.Mesh(new THREE.PlaneGeometry(1.36, 0.42), labelMat);
      front.position.set(0, 1.24, 0.072);
      const back = new THREE.Mesh(new THREE.PlaneGeometry(1.36, 0.42), labelMat);
      back.position.set(0, 1.24, -0.072);
      back.rotation.y = Math.PI;
      this.visualGroup.add(front, back);
      this.addPinEdge(goldMat);
      return;
    }

    if (tier === 5) {
      // 256GB HBM3E: stacked silicon cube + golden interposer plates + floating halo
      const siliconMat = new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        metalness: 0.85,
        roughness: 0.18,
      });
      for (let layer = 0; layer < 4; layer++) {
        const die = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.18, 1.05), siliconMat);
        die.position.y = 0.84 + layer * 0.24;
        this.visualGroup.add(die);
        const plate = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.05, 1.12), goldMat);
        plate.position.y = 0.96 + layer * 0.24;
        this.visualGroup.add(plate);
      }
      const labelMat = new THREE.MeshBasicMaterial({
        map: createStickLabelTexture('HBM3E', '256GB', '9600 MT/s  |  STACKED', '#38bdf8'),
      });
      const front = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.54), labelMat);
      front.position.set(0, 1.26, 0.57);
      const back = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.54), labelMat);
      back.position.set(0, 1.26, -0.57);
      back.rotation.y = Math.PI;
      this.visualGroup.add(front, back);

      this.hbmRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.95, 0.055, 8, 28),
        this.rgbBarMat
      );
      this.hbmRing.rotation.x = Math.PI / 2;
      this.hbmRing.position.y = 1.85;
      this.visualGroup.add(this.hbmRing);
      return;
    }

    if (tier === 6) {
      // FULL DATACENTER: sprinting mini datacenter server rack!
      const rackMat = new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        metalness: 0.72,
        roughness: 0.28,
      });
      const cabinet = new THREE.Mesh(new THREE.BoxGeometry(1.65, 1.55, 1.05), rackMat);
      cabinet.position.y = 1.38;
      cabinet.castShadow = true;
      this.visualGroup.add(cabinet);

      const dcTex = createMiniDatacenterTexture();
      const faceMat = new THREE.MeshBasicMaterial({ map: dcTex });
      const front = new THREE.Mesh(new THREE.PlaneGeometry(1.52, 1.44), faceMat);
      front.position.set(0, 1.38, 0.535);
      const back = new THREE.Mesh(new THREE.PlaneGeometry(1.52, 1.44), faceMat);
      back.position.set(0, 1.38, -0.535);
      back.rotation.y = Math.PI;
      this.visualGroup.add(front, back);

      const roofBar = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.16, 1.12), this.rgbBarMat);
      roofBar.position.y = 2.2;
      this.visualGroup.add(roofBar);
      return;
    }

    // Tiers 1..4 (8GB DDR4, 16GB DDR5, 64GB DDR5 RGB, 128GB ECC Twin Sticks)
    const configs: Record<number, { zOffsets: number[]; gen: string; cap: string; spec: string; color: number; accent: string; fins: boolean }> = {
      1: { zOffsets: [0], gen: 'DDR4', cap: '8GB', spec: '3200 MT/s  |  CL16', color: 0x1e293b, accent: '#38bdf8', fins: false },
      2: { zOffsets: [0], gen: 'DDR5', cap: '16GB', spec: '5200 MT/s  |  CL36', color: 0x334155, accent: '#e879f9', fins: true },
      3: { zOffsets: [0], gen: 'DDR5', cap: '64GB', spec: '6400 MT/s  |  CL30', color: 0x161b24, accent: '#00f0ff', fins: true },
      4: { zOffsets: [-0.2, 0.2], gen: 'ECC', cap: '128GB', spec: '7200 MT/s  |  DUAL CH', color: 0x064e3b, accent: '#facc15', fins: true },
    };
    const cfg = configs[tier] ?? configs[3];

    const metalMat = new THREE.MeshStandardMaterial({ color: cfg.color, metalness: 0.72, roughness: 0.28 });
    const finMat = new THREE.MeshStandardMaterial({ color: 0x262f40, metalness: 0.8, roughness: 0.25 });
    const labelMat = new THREE.MeshStandardMaterial({
      map: createStickLabelTexture(cfg.gen, cfg.cap, cfg.spec, cfg.accent),
      roughness: 0.35,
      metalness: 0.15,
    });

    for (const zOff of cfg.zOffsets) {
      const spreader = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.72, 0.19), metalMat);
      spreader.position.set(0, 1.24, zOff);
      spreader.castShadow = true;
      this.visualGroup.add(spreader);

      if (cfg.fins) {
        for (let i = -3; i <= 3; i++) {
          const fin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.68, 0.22), finMat);
          fin.position.set(i * 0.23, 1.24, zOff);
          this.visualGroup.add(fin);
        }
      }

      const front = new THREE.Mesh(new THREE.PlaneGeometry(1.56, 0.56), labelMat);
      front.position.set(0, 1.24, zOff + 0.112);
      const back = new THREE.Mesh(new THREE.PlaneGeometry(1.56, 0.56), labelMat);
      back.position.set(0, 1.24, zOff - 0.112);
      back.rotation.y = Math.PI;
      this.visualGroup.add(front, back);

      const rgbBar = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.16, 0.21), this.rgbBarMat);
      rgbBar.position.set(0, 1.66, zOff);
      this.visualGroup.add(rgbBar);
    }

    this.addPinEdge(goldMat);
  }

  private addPinEdge(goldMat: THREE.Material): void {
    const leftPins = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.14, 0.095), goldMat);
    leftPins.position.set(-0.39, 0.72, 0);
    const rightPins = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.14, 0.095), goldMat);
    rightPins.position.set(0.51, 0.72, 0);
    this.visualGroup.add(leftPins, rightPins);
  }

  public reset(): void {
    this.laneIndex = 1;
    this.currentX = LANES[1];
    this.velocityY = 0;
    this.posY = 0;
    this.isGrounded = true;
    this.slideTimer = 0;
    this.stumbleFlash = 0;
    this.runCycle = 0;

    this.group.position.set(0, 0, 0);
    this.bodyGroup.position.set(0, 0, 0);
    this.bodyGroup.rotation.set(0, 0, 0);
    this.bodyGroup.visible = true;
    this.shieldMesh.visible = false;
    this.xmpAuraMesh.visible = false;
  }

  public moveLane(delta: -1 | 1): boolean {
    const next = Math.max(0, Math.min(2, this.laneIndex + delta));
    if (next === this.laneIndex) return false;
    this.laneIndex = next;
    return true;
  }

  public jump(): boolean {
    if (!this.isGrounded) return false;
    this.velocityY = JUMP_VELOCITY;
    this.isGrounded = false;
    this.slideTimer = 0;
    return true;
  }

  public slide(): boolean {
    if (!this.isGrounded) {
      // Fast-fall slam in mid-air
      this.velocityY = Math.min(this.velocityY, -28);
      this.slideTimer = SLIDE_DURATION;
      return true;
    }
    if (this.slideTimer > 0.15) return false;
    this.slideTimer = SLIDE_DURATION;
    return true;
  }

  public isSliding(): boolean {
    return this.slideTimer > 0 && this.isGrounded;
  }

  public triggerStumble(): void {
    this.stumbleFlash = 0.85;
  }

  public update(
    dt: number,
    speed: number,
    xmpActive: boolean,
    shieldActive: boolean,
    isPlaying: boolean
  ): void {
    // RGB lighting cycle (tier-aware)
    const hueSpeed = xmpActive ? 2.4 : this.tierIndex >= 2 ? 0.32 : 0;
    this.rgbHue = (this.rgbHue + dt * hueSpeed) % 1;
    const rgbColor =
      this.tierIndex === 1 && !xmpActive
        ? new THREE.Color(0x38bdf8)
        : new THREE.Color().setHSL(this.rgbHue, 1, 0.55);
    this.rgbBarMat.emissive.copy(rgbColor);
    this.rgbBarMat.emissiveIntensity = xmpActive ? 3.8 : this.tierIndex === 0 ? 0.2 : 2.2;
    this.rgbGlowLight.color.copy(rgbColor);
    this.rgbGlowLight.intensity = this.tierIndex === 0 && !xmpActive ? 0.35 : 1.6;
    if (this.hbmRing) {
      this.hbmRing.rotation.z += dt * 3.2;
    }

    // Shield & XMP visuals
    this.shieldMesh.visible = shieldActive;
    if (shieldActive) {
      this.shieldMesh.rotation.y += dt * 1.4;
      this.shieldMesh.rotation.x += dt * 0.7;
    }

    this.xmpAuraMesh.visible = xmpActive;
    if (xmpActive) {
      this.xmpAuraMesh.rotation.z += dt * 7;
      (this.xmpAuraMesh.material as THREE.MeshBasicMaterial).color.copy(rgbColor);
    }

    if (!isPlaying) {
      // Subtle idle float on menu screen
      this.runCycle += dt * 2.5;
      this.bodyGroup.position.y = Math.sin(this.runCycle) * 0.06;
      this.bodyGroup.rotation.z = Math.sin(this.runCycle * 0.5) * 0.04;
      return;
    }

    // Smooth lane X interpolation + bank tilt
    const targetX = LANES[this.laneIndex];
    const diffX = targetX - this.currentX;
    this.currentX += diffX * Math.min(1, dt * 16);
    this.group.position.x = this.currentX;

    // Vertical physics
    if (!this.isGrounded) {
      this.velocityY -= GRAVITY * dt;
      this.posY += this.velocityY * dt;
      if (this.posY <= 0) {
        this.posY = 0;
        this.velocityY = 0;
        this.isGrounded = true;
      }
    }
    this.group.position.y = this.posY;

    // Slide timer
    if (this.slideTimer > 0) {
      this.slideTimer = Math.max(0, this.slideTimer - dt);
    }

    // Stumble blink
    if (this.stumbleFlash > 0) {
      this.stumbleFlash = Math.max(0, this.stumbleFlash - dt);
      this.bodyGroup.visible = Math.floor(this.stumbleFlash * 22) % 2 === 0;
    } else {
      this.bodyGroup.visible = true;
    }

    // Limb & body animation
    const speedFactor = speed / 24;
    this.runCycle += dt * 13 * speedFactor;

    const sliding = this.isSliding();
    if (sliding) {
      // Lean flat backward to slide under high laser gates
      this.bodyGroup.rotation.x = THREE.MathUtils.lerp(this.bodyGroup.rotation.x, 1.18, dt * 18);
      this.bodyGroup.position.y = THREE.MathUtils.lerp(this.bodyGroup.position.y, -0.35, dt * 18);
      this.leftLegPivot.rotation.x = -0.8;
      this.rightLegPivot.rotation.x = -0.8;
      this.leftArmPivot.rotation.x = 0.7;
      this.rightArmPivot.rotation.x = 0.7;
    } else if (!this.isGrounded) {
      // Tuck jump pose
      this.bodyGroup.rotation.x = THREE.MathUtils.lerp(this.bodyGroup.rotation.x, -0.18, dt * 10);
      this.bodyGroup.position.y = THREE.MathUtils.lerp(this.bodyGroup.position.y, 0, dt * 14);
      this.leftLegPivot.rotation.x = 0.75;
      this.rightLegPivot.rotation.x = -0.35;
      this.leftArmPivot.rotation.x = -1.2;
      this.rightArmPivot.rotation.x = -1.2;
    } else {
      // Sprinting pose
      this.bodyGroup.rotation.x = THREE.MathUtils.lerp(this.bodyGroup.rotation.x, -0.14, dt * 12);
      const bob = Math.abs(Math.sin(this.runCycle)) * 0.1;
      this.bodyGroup.position.y = THREE.MathUtils.lerp(this.bodyGroup.position.y, bob, dt * 20);

      const swing = Math.sin(this.runCycle) * 1.1;
      this.leftLegPivot.rotation.x = swing;
      this.rightLegPivot.rotation.x = -swing;
      this.leftArmPivot.rotation.x = -swing * 0.85;
      this.rightArmPivot.rotation.x = swing * 0.85;
    }

    // Lane bank lean
    const targetBank = THREE.MathUtils.clamp(-diffX * 0.14, -0.35, 0.35);
    this.bodyGroup.rotation.z = THREE.MathUtils.lerp(this.bodyGroup.rotation.z, targetBank, dt * 14);
  }

  public getHitbox(): THREE.Box3 {
    const sliding = this.isSliding();
    const height = sliding ? 0.75 : 1.65;
    this.hitboxCenter.set(this.currentX, this.posY + height * 0.5 + 0.05, 0);
    this.hitboxSize.set(1.25, height, 0.45);
    this.hitbox.setFromCenterAndSize(this.hitboxCenter, this.hitboxSize);
    return this.hitbox;
  }
}
