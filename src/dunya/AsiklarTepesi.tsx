// Aşıklar Tepesi (102.4, -285.9): dairesel seyir terası, kavisli banklar, aydınlatma direği ve çam ağaçları
import { useMemo } from 'react';
import * as THREE from 'three';
import { Yapici } from './geometri';
import { yerY, yuk } from '../arazi';
import { carpisma } from '../oyun/carpisma';

const CX = 102.4;
const CZ = -285.9;
const TERAS_R = 6.2;

let carpismaKuruldu = false;

interface BankTanimi {
  r: number;
  a0: number; // radyan (0 = +Z güney/kampüs yönü, PI = -Z kuzey/deniz yönü)
  a1: number;
  turuncu?: boolean;
}

// Fotoğraftaki yerleşim: güneyde (+Z) giriş boşluğu, iki kademeli kavisli bank halkası, kuzeyde (-Z) iki turuncu bank
const BANKLAR: BankTanimi[] = [
  // Ön (güney) iç kavisli banklar (giriş boşluğunun iki yanı)
  { r: 3.3, a0: 0.34, a1: 1.18 },
  { r: 3.3, a0: -1.18, a1: -0.34 },

  // Dış halka banklar (sol ön -> kuzey deniz cephesi -> sağ ön)
  { r: 5.25, a0: 0.32, a1: 0.92 },
  { r: 5.25, a0: 1.04, a1: 1.64 },
  { r: 5.25, a0: 1.76, a1: 2.34, turuncu: true }, // sol deniz cephesi turuncu bank
  { r: 5.25, a0: 2.46, a1: 3.04 },
  { r: 5.25, a0: 3.24, a1: 3.82 },
  { r: 5.25, a0: 3.94, a1: 4.52, turuncu: true }, // sağ deniz cephesi turuncu bank
  { r: 5.25, a0: 4.64, a1: 5.24 },
  { r: 5.25, a0: 5.36, a1: 5.96 },
];

// Teras çevresindeki çam ağaçları (yerel [dx, dz, ölçek])
const CAM_AGACLARI: [number, number, number][] = [
  [-12.6, -0.8, 1.15],
  [-9.1, -2.4, 1.2],
  [-4.6, -8.4, 0.72],
  [0.3, -9.1, 0.68],
  [4.8, -8.3, 0.78],
  [9.2, -5.6, 0.95],
  [13.5, -3.4, 0.85],
];
export interface BankOturma {
  x: number;
  z: number;
  cy: number;
  yon: number;
}

const terasY = () => Math.max(yuk(CX, CZ), yerY(CX, CZ)) + 0.05;

/** Oyuncunun 1.75 m yakınındaki en yakın bank oturma noktasını döndürür */
export function enYakinBank(x: number, z: number): BankOturma | null {
  if (Math.hypot(x - CX, z - CZ) > TERAS_R + 2.5) return null;
  let en: BankOturma | null = null;
  let enU = 1.75;
  const cy = terasY();
  for (const b of BANKLAR) {
    for (const f of [0.32, 0.68]) {
      const a = b.a0 + (b.a1 - b.a0) * f;
      const sx = CX + Math.sin(a) * (b.r - 0.08);
      const sz = CZ + Math.cos(a) * (b.r - 0.08);
      const u = Math.hypot(x - sx, z - sz);
      if (u < enU) {
        enU = u;
        en = { x: sx, z: sz, cy, yon: Math.atan2(CX - sx, CZ - sz) };
      }
    }
  }
  return en;
}
function kavisliBankEkle(y: Yapici, cy: number, b: BankTanimi, carp: boolean) {
  const beton = new THREE.Color('#dedad0');
  const ahsap = new THREE.Color(b.turuncu ? '#c85a28' : '#3a2c23');
  const ahsapUst = new THREE.Color(b.turuncu ? '#d96934' : '#4a382d');
  const seg = 5;

  for (let i = 0; i < seg; i++) {
    const t0 = b.a0 + ((b.a1 - b.a0) * i) / seg;
    const t1 = b.a0 + ((b.a1 - b.a0) * (i + 1)) / seg;
    const tm = (t0 + t1) / 2;

    const x0 = CX + Math.sin(t0) * b.r;
    const z0 = CZ + Math.cos(t0) * b.r;
    const x1 = CX + Math.sin(t1) * b.r;
    const z1 = CZ + Math.cos(t1) * b.r;
    const xm = (x0 + x1) / 2;
    const zm = (z0 + z1) / 2;
    const uz = Math.hypot(x1 - x0, z1 - z0) / 2 + 0.03;
    const aci = Math.atan2(x1 - x0, z1 - z0);

    // Oturma yüzeyi
    y.kutu(xm, zm, 0.24, uz, cy + 0.42, cy + 0.49, aci, ahsap, ahsapUst);

    // Dış sırtlık (merkezden dışa doğru)
    const sx = xm + Math.sin(tm) * 0.21;
    const sz = zm + Math.cos(tm) * 0.21;
    y.kutu(sx, sz, 0.045, uz, cy + 0.52, cy + 0.9, aci, ahsap, ahsapUst);

    if (carp) {
      carpisma.ekleParca(x0, z0, x1, z1, cy + 1.2);
    }
  }

  // Beyaz beton ayaklar (baş, orta, son)
  for (const f of [0.1, 0.5, 0.9]) {
    const a = b.a0 + (b.a1 - b.a0) * f;
    const px = CX + Math.sin(a) * b.r;
    const pz = CZ + Math.cos(a) * b.r;
    y.kutu(px, pz, 0.22, 0.14, cy - 0.25, cy + 0.42, a, beton);
  }
}

export function AsiklarTepesi() {
  const geo = useMemo(() => {
    const y = new Yapici();
    const cy = terasY();
    const carp = !carpismaKuruldu;

    // 1. Dairesel seyir terası zemini (çakıl/taş kaplama + çevre beton bordür)
    const cakil = new THREE.Color('#8e8a80');
    const bordur = new THREE.Color('#cfcac0');
    const N = 32;
    let enAlt = cy - 0.8;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;
      enAlt = Math.min(enAlt, yerY(CX + Math.sin(a) * (TERAS_R + 0.4), CZ + Math.cos(a) * (TERAS_R + 0.4)) - 0.5);
    }
    for (let i = 0; i < N; i++) {
      const a0 = (i / N) * Math.PI * 2;
      const a1 = ((i + 1) / N) * Math.PI * 2;
      const am = (a0 + a1) / 2;
      const p0 = [CX + Math.sin(a0) * TERAS_R, CZ + Math.cos(a0) * TERAS_R];
      const p1 = [CX + Math.sin(a1) * TERAS_R, CZ + Math.cos(a1) * TERAS_R];
      const q0 = [CX + Math.sin(a0) * (TERAS_R + 0.28), CZ + Math.cos(a0) * (TERAS_R + 0.28)];
      const q1 = [CX + Math.sin(a1) * (TERAS_R + 0.28), CZ + Math.cos(a1) * (TERAS_R + 0.28)];
      const nx = Math.sin(am);
      const nz = Math.cos(am);

      // İç çakıl dairesi
      y.ucgen([CX, cy, CZ], [p0[0], cy, p0[1]], [p1[0], cy, p1[1]], [0, 1, 0], [0, 0], [0, 0], [0, 0], cakil);
      // Çevre beton bordür üstü ve yamaç eteği
      y.dortgen([p0[0], cy + 0.08, p0[1]], [q0[0], cy + 0.08, q0[1]], [q1[0], cy + 0.08, q1[1]], [p1[0], cy + 0.08, p1[1]], [0, 1, 0], 0, 0, 0, 0, bordur);
      y.dortgen([q0[0], enAlt, q0[1]], [q1[0], enAlt, q1[1]], [q1[0], cy + 0.08, q1[1]], [q0[0], cy + 0.08, q0[1]], [nx, 0, nz], 0, 0, 0, 0, bordur);
      y.dortgen([p1[0], cy, p1[1]], [p0[0], cy, p0[1]], [p0[0], cy + 0.08, p0[1]], [p1[0], cy + 0.08, p1[1]], [-nx, 0, -nz], 0, 0, 0, 0, bordur);
    }

    // 2. Kavisli banklar
    for (const b of BANKLAR) {
      kavisliBankEkle(y, cy, b, carp);
    }

    // 3. Sol taraftaki çift projektörlü aydınlatma direği
    const dx = CX - 6.9;
    const dz = CZ - 1.2;
    const dy = yerY(dx, dz);
    const direkRenk = new THREE.Color('#b8bcc0');
    const kaideRenk = new THREE.Color('#d4d0c6');
    const siyah = new THREE.Color('#23272b');
    const isik = new THREE.Color('#fff2cc');
    y.kutu(dx, dz, 0.24, 0.24, dy - 0.4, dy + 0.45, 0.2, kaideRenk);
    y.kutu(dx, dz, 0.08, 0.08, dy + 0.45, dy + 7.2, 0.2, direkRenk);
    y.kutu(dx, dz, 0.42, 0.06, dy + 7.05, dy + 7.18, 0.5, direkRenk);
    for (const yan of [-0.32, 0.32]) {
      const px = dx + Math.cos(0.5) * yan;
      const pz = dz - Math.sin(0.5) * yan;
      y.kutu(px, pz, 0.16, 0.12, dy + 7.18, dy + 7.42, 0.5, siyah);
      y.kutu(px + 0.06, pz + 0.04, 0.12, 0.03, dy + 7.21, dy + 7.39, 0.5, isik);
    }
    if (carp) carpisma.ekleDaire(dx, dz, 0.36);

    // 4. Teras çevresindeki çam ağaçları
    const govde = new THREE.Color('#6b4a2f');
    const cam1 = new THREE.Color('#356d32');
    const cam2 = new THREE.Color('#44823b');
    const cam3 = new THREE.Color('#529446');
    for (const [ox, oz, olcek] of CAM_AGACLARI) {
      const tx = CX + ox;
      const tz = CZ + oz;
      const ty = yerY(tx, tz) - 0.15;
      const aci = (ox * 1.3 + oz * 0.7) % Math.PI;
      y.kutu(tx, tz, 0.18 * olcek, 0.18 * olcek, ty, ty + 2.3 * olcek, aci, govde);
      y.kutu(tx, tz, 1.35 * olcek, 1.35 * olcek, ty + 1.8 * olcek, ty + 3.4 * olcek, aci + 0.3, cam1);
      y.kutu(tx, tz, 1.0 * olcek, 1.0 * olcek, ty + 3.2 * olcek, ty + 4.7 * olcek, aci + 0.8, cam2);
      y.kutu(tx, tz, 0.62 * olcek, 0.62 * olcek, ty + 4.5 * olcek, ty + 5.9 * olcek, aci + 1.2, cam3);
      if (carp) carpisma.ekleDaire(tx, tz, 0.35 * olcek);
    }

    if (carp) carpismaKuruldu = true;
    return y.bitir();
  }, []);

  return (
    <mesh geometry={geo} castShadow receiveShadow>
      <meshLambertMaterial vertexColors />
    </mesh>
  );
}
