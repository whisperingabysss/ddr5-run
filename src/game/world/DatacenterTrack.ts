import * as THREE from 'three';
import { LANE_WIDTH } from '../types';

const SEGMENT_LENGTH = 20;
const SEGMENT_COUNT = 12;

const GANTRY_LABELS = [
  'STARGATE CLUSTER',
  'SECTOR H100',
  '$7T COMPUTE ZONE',
  'NO FREE RAM',
  'GPT-6 TRAINING BAY',
] as const;

function createFloorTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#070b14';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle server room tile grid
  ctx.strokeStyle = '#111c30';
  ctx.lineWidth = 3;
  for (let i = 0; i <= 512; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }

  // PCB micro-traces
  ctx.strokeStyle = 'rgba(0, 240, 255, 0.14)';
  ctx.lineWidth = 2;
  for (let x = 32; x < 512; x += 128) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 180);
    ctx.lineTo(x + 24, 210);
    ctx.lineTo(x + 24, 512);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 4);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createServerRackTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0b101b';
  ctx.fillRect(0, 0, 256, 512);

  // Server blade slots
  for (let y = 12; y < 500; y += 26) {
    ctx.fillStyle = '#141d2e';
    ctx.fillRect(14, y, 228, 20);

    // Ventilation slits
    ctx.fillStyle = '#070a10';
    for (let x = 24; x < 160; x += 12) {
      ctx.fillRect(x, y + 5, 7, 10);
    }

    // Status LEDs
    const colors = ['#10b981', '#00f0ff', '#f59e0b', '#10b981'];
    for (let l = 0; l < 4; l++) {
      if ((y + l * 7) % 3 !== 0) {
        ctx.fillStyle = colors[(y + l) % colors.length];
        ctx.fillRect(178 + l * 14, y + 6, 7, 7);
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createGantrySignTexture(text: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#090d16';
  ctx.fillRect(0, 0, 512, 96);
  ctx.strokeStyle = '#00f0ff';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 504, 88);

  ctx.fillStyle = '#00f0ff';
  ctx.font = '900 34px "Inter", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 48);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class DatacenterTrack {
  public readonly group = new THREE.Group();
  private readonly segments: THREE.Group[] = [];
  private readonly pulseMat: THREE.MeshBasicMaterial;
  private pulseTime = 0;

  constructor() {
    const floorTex = createFloorTexture();
    const rackTex = createServerRackTexture();
    const gantryTextures = GANTRY_LABELS.map((label) => createGantrySignTexture(label));

    const floorMat = new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: 0.28,
      metalness: 0.45,
    });

    const laneLineMat = new THREE.MeshBasicMaterial({
      color: 0x00f0ff,
      transparent: true,
      opacity: 0.55,
    });

    const curbMat = new THREE.MeshStandardMaterial({
      color: 0x0e1726,
      roughness: 0.5,
      metalness: 0.6,
    });

    const rackMat = new THREE.MeshStandardMaterial({
      map: rackTex,
      emissive: 0x08222a,
      emissiveMap: rackTex,
      emissiveIntensity: 0.9,
      roughness: 0.4,
      metalness: 0.5,
    });

    const steelMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      metalness: 0.75,
      roughness: 0.35,
    });

    this.pulseMat = new THREE.MeshBasicMaterial({
      color: 0x10a37f,
    });

    const trackWidth = LANE_WIDTH * 3 + 2.4;

    for (let i = 0; i < SEGMENT_COUNT; i++) {
      const seg = new THREE.Group();
      seg.position.z = 10 - i * SEGMENT_LENGTH;

      // Floor slab
      const floor = new THREE.Mesh(
        new THREE.BoxGeometry(trackWidth, 0.5, SEGMENT_LENGTH),
        floorMat
      );
      floor.position.y = -0.25;
      floor.receiveShadow = true;
      seg.add(floor);

      // Lane divider neon lines
      for (const lx of [-LANE_WIDTH * 0.5, LANE_WIDTH * 0.5]) {
        const line = new THREE.Mesh(
          new THREE.BoxGeometry(0.08, 0.02, SEGMENT_LENGTH),
          laneLineMat
        );
        line.position.set(lx, 0.015, 0);
        seg.add(line);
      }

      // Outer curbs & data-pulse edge strips
      for (const side of [-1, 1]) {
        const edgeX = side * (trackWidth * 0.5 + 0.35);
        const curb = new THREE.Mesh(
          new THREE.BoxGeometry(0.7, 0.45, SEGMENT_LENGTH),
          curbMat
        );
        curb.position.set(edgeX, 0.2, 0);
        seg.add(curb);

        const strip = new THREE.Mesh(
          new THREE.BoxGeometry(0.1, 0.08, SEGMENT_LENGTH),
          this.pulseMat
        );
        strip.position.set(side * (trackWidth * 0.5 - 0.15), 0.06, 0);
        seg.add(strip);

        // 2 towering server racks per side per segment
        for (const rz of [-5, 5]) {
          const rack = new THREE.Mesh(
            new THREE.BoxGeometry(2.4, 8.5, 7.6),
            rackMat
          );
          rack.position.set(side * (trackWidth * 0.5 + 2.1), 4.25, rz);
          seg.add(rack);
        }
      }

      // Overhead cable tray truss
      const beam = new THREE.Mesh(
        new THREE.BoxGeometry(trackWidth + 3.2, 0.35, 0.55),
        steelMat
      );
      beam.position.set(0, 8.1, 0);
      seg.add(beam);

      // Periodic neon gantry signs every 3 segments
      if (i % 3 === 0) {
        const signTex = gantryTextures[(i / 3) % gantryTextures.length];
        const sign = new THREE.Mesh(
          new THREE.PlaneGeometry(7.2, 1.35),
          new THREE.MeshBasicMaterial({ map: signTex })
        );
        sign.position.set(0, 6.9, 0.32);
        seg.add(sign);
      }

      this.group.add(seg);
      this.segments.push(seg);
    }
  }

  public reset(): void {
    for (let i = 0; i < this.segments.length; i++) {
      this.segments[i].position.z = 10 - i * SEGMENT_LENGTH;
    }
  }

  public update(dt: number, speed: number, xmpActive: boolean): void {
    this.pulseTime += dt * (xmpActive ? 10 : 3.5);
    const glow = 0.5 + 0.5 * Math.sin(this.pulseTime);
    if (xmpActive) {
      this.pulseMat.color.setHSL((this.pulseTime * 0.12) % 1, 1, 0.55);
    } else {
      this.pulseMat.color.setRGB(0.04, 0.55 + glow * 0.35, 0.45 + glow * 0.45);
    }

    const moveZ = speed * dt;
    const totalLength = SEGMENT_LENGTH * SEGMENT_COUNT;

    for (const seg of this.segments) {
      seg.position.z += moveZ;
      if (seg.position.z > 20) {
        seg.position.z -= totalLength;
      }
    }
  }
}
