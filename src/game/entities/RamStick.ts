import * as THREE from 'three';
import { GRAVITY, JUMP_VELOCITY, LANES, SLIDE_DURATION } from '../types';

function createDdr5LabelTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  // Matte-carbon background
  ctx.fillStyle = '#11151d';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Diagonal tech stripes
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

  // Border accent
  ctx.strokeStyle = '#00f0ff';
  ctx.lineWidth = 4;
  ctx.strokeRect(8, 8, canvas.width - 16, canvas.height - 16);

  // Main branding text
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 54px "Inter", system-ui, sans-serif';
  ctx.fillText('DDR5', 28, 72);

  ctx.fillStyle = '#00f0ff';
  ctx.font = '900 56px "Inter", system-ui, sans-serif';
  ctx.fillText('64GB', 190, 72);

  // Specs badge
  ctx.fillStyle = '#0c1018';
  ctx.fillRect(28, 92, 456, 68);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 2;
  ctx.strokeRect(28, 92, 456, 68);

  ctx.fillStyle = '#facc15';
  ctx.font = '700 30px monospace';
  ctx.fillText('6400 MT/s  |  CL30', 46, 136);

  // Gold corner chip icon
  ctx.fillStyle = '#eab308';
  ctx.fillRect(420, 24, 52, 48);
  ctx.fillStyle = '#11151d';
  ctx.fillRect(430, 34, 32, 28);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export class RamStick {
  public readonly group = new THREE.Group();
  private readonly bodyGroup = new THREE.Group();
  private readonly rgbBarMat: THREE.MeshStandardMaterial;
  private readonly rgbGlowLight: THREE.PointLight;
  private readonly shieldMesh: THREE.Mesh;
  private readonly xmpAuraMesh: THREE.Mesh;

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

    const metalMat = new THREE.MeshStandardMaterial({
      color: 0x161b24,
      metalness: 0.72,
      roughness: 0.3,
    });
    const finMat = new THREE.MeshStandardMaterial({
      color: 0x262f40,
      metalness: 0.8,
      roughness: 0.25,
    });
    const pcbMat = new THREE.MeshStandardMaterial({
      color: 0x0b2920,
      metalness: 0.25,
      roughness: 0.6,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xf5b727,
      metalness: 0.9,
      roughness: 0.2,
      emissive: 0x3b2600,
      emissiveIntensity: 0.4,
    });

    // Center PCB spine
    const pcb = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.82, 0.08), pcbMat);
    pcb.position.y = 1.15;
    pcb.castShadow = true;
    this.bodyGroup.add(pcb);

    // Main aluminum heatspreader shell
    const spreader = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.72, 0.19), metalMat);
    spreader.position.y = 1.24;
    spreader.castShadow = true;
    this.bodyGroup.add(spreader);

    // Vertical cooling fins on both sides
    for (let i = -3; i <= 3; i++) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.68, 0.22), finMat);
      fin.position.set(i * 0.23, 1.24, 0);
      this.bodyGroup.add(fin);
    }

    // Label plates on front & back so it's readable from camera behind AND menu orbit
    const labelTex = createDdr5LabelTexture();
    const labelMat = new THREE.MeshStandardMaterial({
      map: labelTex,
      roughness: 0.35,
      metalness: 0.15,
    });
    const labelFront = new THREE.Mesh(new THREE.PlaneGeometry(1.56, 0.56), labelMat);
    labelFront.position.set(0, 1.24, 0.112);
    this.bodyGroup.add(labelFront);

    const labelBack = new THREE.Mesh(new THREE.PlaneGeometry(1.56, 0.56), labelMat);
    labelBack.position.set(0, 1.24, -0.112);
    labelBack.rotation.y = Math.PI;
    this.bodyGroup.add(labelBack);

    // Bottom gold 288-pin contact edge with DDR5 off-center notch
    const leftPins = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.14, 0.095), goldMat);
    leftPins.position.set(-0.39, 0.72, 0);
    this.bodyGroup.add(leftPins);

    const rightPins = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.14, 0.095), goldMat);
    rightPins.position.set(0.51, 0.72, 0);
    this.bodyGroup.add(rightPins);

    // Top translucent RGB diffuser bar
    this.rgbBarMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0x00f0ff,
      emissiveIntensity: 2.2,
      roughness: 0.15,
      metalness: 0.1,
    });
    const rgbBar = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.16, 0.21), this.rgbBarMat);
    rgbBar.position.y = 1.66;
    this.bodyGroup.add(rgbBar);

    this.rgbGlowLight = new THREE.PointLight(0x00f0ff, 1.6, 5.5);
    this.rgbGlowLight.position.set(0, 1.75, 0.3);
    this.bodyGroup.add(this.rgbGlowLight);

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
    // RGB lighting cycle
    const hueSpeed = xmpActive ? 2.4 : 0.28;
    this.rgbHue = (this.rgbHue + dt * hueSpeed) % 1;
    const rgbColor = new THREE.Color().setHSL(this.rgbHue, 1, 0.55);
    this.rgbBarMat.emissive.copy(rgbColor);
    this.rgbBarMat.emissiveIntensity = xmpActive ? 3.8 : 2.2;
    this.rgbGlowLight.color.copy(rgbColor);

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
