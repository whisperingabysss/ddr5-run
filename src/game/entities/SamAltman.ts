import * as THREE from 'three';

function buildSamQuotes(label: string): string[] {
  const isDc = label === 'DATACENTER';
  return [
    isDc ? 'WAIT, A WHOLE DATACENTER?!' : `GET BACK HERE ${label}!`,
    'NEED MORE COMPUTE',
    '$7 TRILLION PLEASE',
    'AGI IN 2 WEEKS',
    'GET IN THE CLUSTER',
    'GPT-6 IS HUNGRY',
    isDc ? 'HAND OVER THAT CLUSTER!' : `HAND OVER THAT ${label}`,
  ];
}

function createHoodiePrintTexture(roleLine: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#262932';
  ctx.fillRect(0, 0, 256, 256);

  // Bright OpenAI-emerald hexagon emblem
  ctx.strokeStyle = '#10a37f';
  ctx.lineWidth = 10;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3 - Math.PI / 6;
    const x = 128 + Math.cos(a) * 44;
    const y = 78 + Math.sin(a) * 44;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 32px "Inter", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SAM ALTMAN', 128, 168);

  ctx.fillStyle = '#10a37f';
  ctx.font = '800 22px "Inter", system-ui, sans-serif';
  ctx.fillText(roleLine, 128, 208);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSamFaceTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Warm skin tone
  ctx.fillStyle = '#f1c29b';
  ctx.fillRect(0, 0, 256, 256);

  // Dark swept hair at top
  ctx.fillStyle = '#2d241e';
  ctx.fillRect(0, 0, 256, 70);
  ctx.beginPath();
  ctx.moveTo(0, 70);
  ctx.quadraticCurveTo(128, 35, 256, 70);
  ctx.lineTo(256, 0);
  ctx.lineTo(0, 0);
  ctx.fill();

  // Determined eyebrows
  ctx.strokeStyle = '#261d17';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(54, 100);
  ctx.lineTo(106, 112);
  ctx.moveTo(202, 100);
  ctx.lineTo(150, 112);
  ctx.stroke();

  // Eyes
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(82, 132, 22, 14, 0, 0, Math.PI * 2);
  ctx.ellipse(174, 132, 22, 14, 0, 0, Math.PI * 2);
  ctx.fill();

  // Blue-grey pupils locked on RAM
  ctx.fillStyle = '#1e3a5f';
  ctx.beginPath();
  ctx.arc(82, 132, 9, 0, Math.PI * 2);
  ctx.arc(174, 132, 9, 0, Math.PI * 2);
  ctx.fill();

  // Subtle nose shadow
  ctx.strokeStyle = '#d19972';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(128, 134);
  ctx.lineTo(124, 166);
  ctx.lineTo(136, 168);
  ctx.stroke();

  // Smirk / open mouth shouting for compute
  ctx.fillStyle = '#4a1c1c';
  ctx.beginPath();
  ctx.ellipse(128, 202, 28, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(108, 192, 40, 8);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBubbleTexture(text: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 560;
  canvas.height = 168;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, 560, 168);

  // Bubble body
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.roundRect(14, 14, 532, 120, 24);
  ctx.fill();
  ctx.stroke();

  // Emerald SAM ALTMAN header strip
  ctx.fillStyle = '#10a37f';
  ctx.beginPath();
  ctx.roundRect(24, 24, 210, 34, 12);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 20px "Inter", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SAM ALTMAN', 129, 41);

  // Speech pointer
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(260, 132);
  ctx.lineTo(280, 160);
  ctx.lineTo(300, 132);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Quote text
  ctx.fillStyle = '#0f172a';
  ctx.font = '900 32px "Inter", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 280, 96);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class SamAltman {
  public readonly group = new THREE.Group();
  private readonly bodyGroup = new THREE.Group();
  private readonly leftArmPivot = new THREE.Group();
  private readonly rightArmPivot = new THREE.Group();
  private readonly leftLegPivot = new THREE.Group();
  private readonly rightLegPivot = new THREE.Group();
  private readonly computeOrb: THREE.Mesh;
  private readonly bubbleSprite: THREE.Sprite;
  private bubbleTextures: THREE.CanvasTexture[];

  public proximity = 0.25; // 0 = far back, 1.0 = right behind player, >= 1.2 = caught
  private currentX = 0;
  private runCycle = 0;
  private quoteTimer = 0;
  private quoteIdx = 0;

  constructor() {
    this.bodyGroup.scale.setScalar(1.05);
    this.group.add(this.bodyGroup);

    const hoodieMat = new THREE.MeshStandardMaterial({
      color: 0x262932,
      roughness: 0.78,
      metalness: 0.1,
    });
    const backHoodieMat = new THREE.MeshStandardMaterial({
      map: createHoodiePrintTexture('OPENAI CEO'),
      roughness: 0.72,
    });
    const frontHoodieMat = new THREE.MeshStandardMaterial({
      map: createHoodiePrintTexture('OPENAI'),
      roughness: 0.72,
    });
    const jeansMat = new THREE.MeshStandardMaterial({
      color: 0x1e2b42,
      roughness: 0.85,
    });
    const skinMat = new THREE.MeshStandardMaterial({
      color: 0xf1c29b,
      roughness: 0.6,
    });
    const hairMat = new THREE.MeshStandardMaterial({
      color: 0x2d241e,
      roughness: 0.8,
    });
    const sneakerMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.45,
    });

    // Torso (signature dark crewneck / hoodie with SAM ALTMAN print on back & front)
    const torso = new THREE.Mesh(
      new THREE.BoxGeometry(0.96, 1.05, 0.52),
      [hoodieMat, hoodieMat, hoodieMat, hoodieMat, backHoodieMat, frontHoodieMat]
    );
    torso.position.y = 1.48;
    torso.castShadow = true;
    this.bodyGroup.add(torso);

    // Head with real Sam Altman PNG face (canvas fallback while loading) facing -Z
    const faceTex = createSamFaceTexture();
    const faceMat = new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.45 });
    new THREE.TextureLoader().load('./sam-face.png', (loadedTex) => {
      loadedTex.colorSpace = THREE.SRGBColorSpace;
      faceMat.map = loadedTex;
      faceMat.needsUpdate = true;
    });
    const headMats = [
      skinMat, // +x
      skinMat, // -x
      hairMat, // +y
      skinMat, // -y
      hairMat, // +z (back of head facing camera)
      faceMat, // -z (facing forward toward RAM)
    ];
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.7, 0.68), headMats);
    head.position.y = 2.38;
    head.castShadow = true;
    this.bodyGroup.add(head);

    // Left arm reaching forward
    const armGeo = new THREE.CapsuleGeometry(0.12, 0.56, 4, 8);
    this.leftArmPivot.position.set(-0.62, 1.88, 0);
    const leftArm = new THREE.Mesh(armGeo, hoodieMat);
    leftArm.position.y = -0.3;
    const leftHand = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 8), skinMat);
    leftHand.position.y = -0.64;
    this.leftArmPivot.add(leftArm, leftHand);
    this.bodyGroup.add(this.leftArmPivot);

    // Right arm holding the glowing OpenAI-inspired "Compute Vacuum" orb
    this.rightArmPivot.position.set(0.62, 1.88, 0);
    const rightArm = new THREE.Mesh(armGeo, hoodieMat);
    rightArm.position.y = -0.3;
    const rightHand = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 8), skinMat);
    rightHand.position.y = -0.64;
    this.computeOrb = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.26, 0),
      new THREE.MeshStandardMaterial({
        color: 0x10a37f,
        emissive: 0x10a37f,
        emissiveIntensity: 2.2,
        wireframe: false,
        roughness: 0.2,
      })
    );
    this.computeOrb.position.set(0, -0.78, -0.25);
    const orbLight = new THREE.PointLight(0x10a37f, 2.2, 8);
    this.computeOrb.add(orbLight);
    this.rightArmPivot.add(rightArm, rightHand, this.computeOrb);
    this.bodyGroup.add(this.rightArmPivot);

    // Legs
    const legGeo = new THREE.CapsuleGeometry(0.15, 0.58, 4, 8);
    const shoeGeo = new THREE.BoxGeometry(0.28, 0.18, 0.48);

    this.leftLegPivot.position.set(-0.24, 0.96, 0);
    const leftLeg = new THREE.Mesh(legGeo, jeansMat);
    leftLeg.position.y = -0.38;
    const leftShoe = new THREE.Mesh(shoeGeo, sneakerMat);
    leftShoe.position.set(0, -0.78, -0.06);
    this.leftLegPivot.add(leftLeg, leftShoe);
    this.bodyGroup.add(this.leftLegPivot);

    this.rightLegPivot.position.set(0.24, 0.96, 0);
    const rightLeg = new THREE.Mesh(legGeo, jeansMat);
    rightLeg.position.y = -0.38;
    const rightShoe = new THREE.Mesh(shoeGeo, sneakerMat);
    rightShoe.position.set(0, -0.78, -0.06);
    this.rightLegPivot.add(rightLeg, rightShoe);
    this.bodyGroup.add(this.rightLegPivot);

    // Comic speech bubble above head
    this.bubbleTextures = buildSamQuotes('DDR3 2GB').map((q) => createBubbleTexture(q));
    const bubbleMat = new THREE.SpriteMaterial({
      map: this.bubbleTextures[0],
      transparent: true,
      depthTest: false,
    });
    this.bubbleSprite = new THREE.Sprite(bubbleMat);
    this.bubbleSprite.position.set(0, 3.55, 0);
    this.bubbleSprite.scale.set(3.4, 1.0, 1);
    this.group.add(this.bubbleSprite);
  }

  public setTargetLabel(label: string): void {
    this.bubbleTextures = buildSamQuotes(label).map((q) => createBubbleTexture(q));
    this.quoteIdx = this.quoteIdx % this.bubbleTextures.length;
    this.bubbleSprite.material.map = this.bubbleTextures[this.quoteIdx];
    this.bubbleSprite.material.needsUpdate = true;
  }

  public reset(): void {
    this.proximity = 0.9;
    this.currentX = 0;
    this.quoteTimer = 0;
    this.quoteIdx = 0;
    this.group.visible = true;
    this.bubbleSprite.material.map = this.bubbleTextures[0];
    this.bubbleSprite.material.needsUpdate = true;
    this.group.position.set(0, 0, 2.4);
    this.bodyGroup.rotation.set(0, 0, 0);
  }

  public surge(): boolean {
    this.group.visible = true;
    this.proximity = Math.max(0.85, this.proximity + 0.55);
    // Immediately shout a fresh quote when stumbling
    this.cycleQuote();
    return this.proximity >= 1.25;
  }

  private cycleQuote(): void {
    this.quoteIdx = (this.quoteIdx + 1) % this.bubbleTextures.length;
    this.bubbleSprite.material.map = this.bubbleTextures[this.quoteIdx];
    this.bubbleSprite.material.needsUpdate = true;
    this.quoteTimer = 0;
  }

  public update(dt: number, targetX: number, speed: number, isPlaying: boolean): void {
    this.computeOrb.rotation.y += dt * 3.5;
    this.computeOrb.rotation.x += dt * 2.1;

    if (!isPlaying) {
      // Stand prominently on the left of the title screen facing the viewer & DDR5 stick
      this.group.visible = true;
      this.runCycle += dt * 3;
      this.group.position.set(-2.0, Math.sin(this.runCycle) * 0.05, -0.5);
      this.bodyGroup.rotation.set(0, 2.55, 0);
      this.rightArmPivot.rotation.x = 1.05;
      this.leftArmPivot.rotation.x = 0.35;
      this.leftLegPivot.rotation.x = 0.2;
      this.rightLegPivot.rotation.x = -0.2;
      this.bubbleSprite.position.y = 3.55 + Math.sin(this.runCycle * 0.8) * 0.08;
      return;
    }

    this.bodyGroup.rotation.y = 0;

    // Exit behind the camera after ~3 seconds of clean running so obstacles are 100% clear
    this.proximity = Math.max(0, this.proximity - dt * 0.3);

    if (this.proximity <= 0.04) {
      this.group.visible = false;
      this.group.position.z = 11;
      return;
    }

    this.group.visible = true;
    const t = THREE.MathUtils.clamp((this.proximity - 0.04) / 1.21, 0, 1);
    const zDist = THREE.MathUtils.lerp(9.6, 1.8, t);
    this.group.position.z = THREE.MathUtils.lerp(this.group.position.z, zDist, dt * 8);

    // Follow player X with slight lag
    this.currentX = THREE.MathUtils.lerp(this.currentX, targetX, dt * 5.5);
    this.group.position.x = this.currentX;

    // Rotate speech bubble quotes every 4.2s
    this.quoteTimer += dt;
    if (this.quoteTimer > 4.2) {
      this.cycleQuote();
    }
    this.bubbleSprite.position.y = 3.55 + Math.sin(this.runCycle * 0.8) * 0.08;

    // Sprint animation
    const speedFactor = speed / 24;
    this.runCycle += dt * 12.5 * speedFactor;
    const swing = Math.sin(this.runCycle) * 1.05;

    this.leftLegPivot.rotation.x = swing;
    this.rightLegPivot.rotation.x = -swing;
    // Arms reach forward hungrily toward the DDR5 stick
    this.leftArmPivot.rotation.x = 1.15 + Math.sin(this.runCycle + 0.5) * 0.25;
    this.rightArmPivot.rotation.x = 1.25 - Math.sin(this.runCycle) * 0.2;
    this.bodyGroup.position.y = Math.abs(Math.sin(this.runCycle)) * 0.1;
    this.bodyGroup.rotation.x = -0.18;
  }
}
