// Kampüs spor sahalarındaki etkileşimli 3B toplar, futbol kaleleri, basketbol potaları ve tenis fileleri
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { alanlar, SINIR, type Nokta } from '../veri';
import { DENIZ_Y, yerY, yuk } from '../arazi';
import { oyun, useArayuz } from '../durum';
import { carpisma } from '../oyun/carpisma';
import { Yapici } from './geometri';
import { basariSesi } from '../oyun/ses';

type TopTuru = 'futbol' | 'basketbol' | 'tenis';

interface TopDurum {
  tur: TopTuru;
  evX: number;
  evZ: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  r: number;
  sekme: number;
  bostaSure: number;
  skorBekle: number;
  golSifirla: number;
  oncekiY: number;
  elinde: boolean;
  q: THREE.Quaternion;
}

interface KaleTanimi {
  gx: number;
  gz: number;
  cy: number;
  nx: number;
  nz: number;
  yariGen: number;
  yukseklik: number;
  derinlik: number;
}

interface PotaTanimi {
  px: number;
  pz: number;
  cy: number;
  fx: number;
  fz: number;
  bx: number;
  bz: number;
  rx: number;
  rz: number;
  rimY: number;
  panyaYariGen: number;
  panyaAltY: number;
  panyaUstY: number;
}

interface TenisFileTanimi {
  cx: number;
  cz: number;
  cy: number;
  nx: number;
  nz: number;
  wx: number;
  wz: number;
  yariGen: number;
  yukseklik: number;
}

let sahaCarpismaKuruldu = false;
let aktifToplar: TopDurum[] = [];
let aktifPotalar: PotaTanimi[] = [];

const tmp = { x: 0, z: 0 };
const eksen = new THREE.Vector3();
const adimQ = new THREE.Quaternion();

/** E tuşuna basıldığında basketbol topunu ele alır veya potaya şut atar */
export function topGecis(): boolean {
  if (oyun.arabada || oyun.oturuyor) return false;
  const o = oyun.oyuncu;

  // Elinde top varsa şut at
  if (oyun.topElinde) {
    const b = aktifToplar.find((t) => t.elinde);
    if (!b) {
      oyun.topElinde = false;
      useArayuz.getState().ayarla({ topElinde: false });
      return false;
    }

    b.elinde = false;
    oyun.topElinde = false;
    useArayuz.getState().ayarla({ topElinde: false });

    const sx = Math.sin(o.yon);
    const cz = Math.cos(o.yon);

    // Oyuncunun baktığı yöndeki en yakın potayı bul (22 m içinde)
    let hedefPota: PotaTanimi | null = null;
    let enSkor = -Infinity;
    for (const p of aktifPotalar) {
      const dx = p.rx - o.x;
      const dz = p.rz - o.z;
      const d = Math.hypot(dx, dz);
      if (d < 1.2 || d > 22) continue;
      const yonUyumu = (dx / d) * sx + (dz / d) * cz;
      if (yonUyumu > 0.35) {
        const skor = yonUyumu * 2 - d * 0.04;
        if (skor > enSkor) {
          enSkor = skor;
          hedefPota = p;
        }
      }
    }

    if (hedefPota) {
      // Karakteri hafifçe potaya döndür ve çembere kavisli şut hesapla
      o.yon = Math.atan2(hedefPota.rx - o.x, hedefPota.rz - o.z);
      const dx = hedefPota.rx - b.x;
      const dz = hedefPota.rz - b.z;
      const mesafe = Math.hypot(dx, dz);
      const hedefY = hedefPota.rimY + 0.06;
      const dy = hedefY - b.y;
      const g = 19.5;

      let ucusSuresi = THREE.MathUtils.clamp(0.58 + mesafe * 0.062, 0.68, 1.48);
      let vy = (dy + 0.5 * g * ucusSuresi * ucusSuresi) / ucusSuresi;

      // Topun tepe noktasının çemberin en az 55 cm üstünden geçmesini sağla
      const tepeY = b.y + (vy * vy) / (2 * g);
      if (tepeY < hedefY + 0.55) {
        ucusSuresi += 0.22;
        vy = (dy + 0.5 * g * ucusSuresi * ucusSuresi) / ucusSuresi;
      }

      b.vx = dx / ucusSuresi;
      b.vz = dz / ucusSuresi;
      b.vy = vy;
    } else {
      // Yakında pota yoksa bakılan yöne doğru pas/atış yap
      b.vx = sx * 9.5;
      b.vz = cz * 9.5;
      b.vy = 6.2;
    }
    return true;
  }

  // Elinde top yoksa 2.3 m yakınındaki basketbol topunu al
  let enYakin: TopDurum | null = null;
  let enMesafe = 2.3;
  for (const b of aktifToplar) {
    if (b.tur !== 'basketbol') continue;
    const d = Math.hypot(b.x - o.x, b.z - o.z);
    if (d < enMesafe) {
      enMesafe = d;
      enYakin = b;
    }
  }

  if (enYakin) {
    enYakin.elinde = true;
    enYakin.vx = 0;
    enYakin.vy = 0;
    enYakin.vz = 0;
    oyun.topElinde = true;
    useArayuz.getState().ayarla({ topElinde: true, topYakin: false });
    return true;
  }

  return false;
}

function poligonMerkez(poly: Nokta[]): [number, number] {
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const [x, z] of poly) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }
  return [(minX + maxX) / 2, (minZ + maxZ) / 2];
}

function sahaEkseni(poly: Nokta[]) {
  let ux = 1, uz = 0, enUzun = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const l = Math.hypot(dx, dz);
    if (l > enUzun) {
      enUzun = l;
      ux = dx / l;
      uz = dz / l;
    }
  }
  const wx = -uz, wz = ux;
  let minL = Infinity, maxL = -Infinity, minW = Infinity, maxW = -Infinity;
  for (const [x, z] of poly) {
    const l = x * ux + z * uz;
    const w = x * wx + z * wz;
    if (l < minL) minL = l;
    if (l > maxL) maxL = l;
    if (w < minW) minW = w;
    if (w > maxW) maxW = w;
  }
  const midL = (minL + maxL) / 2;
  const midW = (minW + maxW) / 2;
  return {
    cx: ux * midL + wx * midW,
    cz: uz * midL + wz * midW,
    ux,
    uz,
    wx,
    wz,
    yariBoy: (maxL - minL) / 2,
    sahaGen: maxW - minW,
  };
}

function sahadanKaleler(poly: Nokta[]): KaleTanimi[] {
  const e = sahaEkseni(poly);
  const yariBoy = Math.max(4, e.yariBoy - 1.4);
  const yariGen = Math.max(2.8, Math.min(3.75, e.sahaGen * 0.16));
  return [1, -1].map((yon) => {
    const gx = e.cx + e.ux * yariBoy * yon;
    const gz = e.cz + e.uz * yariBoy * yon;
    return {
      gx,
      gz,
      cy: yuk(gx, gz),
      nx: e.ux * yon,
      nz: e.uz * yon,
      yariGen,
      yukseklik: 2.55,
      derinlik: 2.1,
    };
  });
}

function sahadanPotalar(poly: Nokta[]): PotaTanimi[] {
  const e = sahaEkseni(poly);
  const direkMesafe = Math.max(4, e.yariBoy - 0.55);
  return [1, -1].map((yon) => {
    const px = e.cx + e.ux * direkMesafe * yon;
    const pz = e.cz + e.uz * direkMesafe * yon;
    const cy = yuk(px, pz);
    const fx = -e.ux * yon;
    const fz = -e.uz * yon;
    const bx = px + fx * 1.1;
    const bz = pz + fz * 1.1;
    const rx = bx + fx * 0.42;
    const rz = bz + fz * 0.42;
    return {
      px,
      pz,
      cy,
      fx,
      fz,
      bx,
      bz,
      rx,
      rz,
      rimY: cy + 3.25,
      panyaYariGen: 0.92,
      panyaAltY: cy + 3.12,
      panyaUstY: cy + 4.22,
    };
  });
}

function sahadanTenisFilesi(poly: Nokta[]): TenisFileTanimi {
  const e = sahaEkseni(poly);
  return {
    cx: e.cx,
    cz: e.cz,
    cy: yuk(e.cx, e.cz),
    nx: e.ux,
    nz: e.uz,
    wx: e.wx,
    wz: e.wz,
    yariGen: Math.max(4.6, Math.min(6.1, e.sahaGen * 0.42)),
    yukseklik: 0.96,
  };
}

function sahaYapilariGeometrisi(kaleler: KaleTanimi[], potalar: PotaTanimi[], fileler: TenisFileTanimi[]) {
  const kati = new Yapici();
  const ag = new Yapici();

  const beyaz = new THREE.Color('#f5f6f8');
  const agRenk = new THREE.Color('#e8edf2');
  const direkKoyu = new THREE.Color('#27313d');
  const turuncu = new THREE.Color('#e35d25');
  const tenisDirek = new THREE.Color('#1f3b2c');
  const tenisAg = new THREE.Color('#1c2226');

  const carp = !sahaCarpismaKuruldu;

  // 1. Futbol kaleleri
  for (const k of kaleler) {
    const { gx, gz, cy, nx, nz, yariGen: yg, yukseklik: h, derinlik: d } = k;
    const aci = Math.atan2(-nz, nx);
    const nokta = (lx: number, lz: number): Nokta => [gx + lx * nx - lz * nz, gz + lx * nz + lz * nx];

    const solOn = nokta(0, -yg);
    const sagOn = nokta(0, yg);
    const solArka = nokta(d, -yg);
    const sagArka = nokta(d, yg);
    const ustArkaY = cy + h * 0.72;

    kati.kutu(solOn[0], solOn[1], 0.08, 0.08, cy - 0.1, cy + h, aci, beyaz);
    kati.kutu(sagOn[0], sagOn[1], 0.08, 0.08, cy - 0.1, cy + h, aci, beyaz);
    kati.kutu(gx, gz, 0.08, yg + 0.08, cy + h - 0.15, cy + h, aci, beyaz);

    kati.kutu(solArka[0], solArka[1], 0.05, 0.05, cy - 0.1, ustArkaY, aci, beyaz);
    kati.kutu(sagArka[0], sagArka[1], 0.05, 0.05, cy - 0.1, ustArkaY, aci, beyaz);
    const arkaOrta = nokta(d, 0);
    kati.kutu(arkaOrta[0], arkaOrta[1], 0.05, yg, cy, cy + 0.08, aci, beyaz);
    kati.kutu(arkaOrta[0], arkaOrta[1], 0.05, yg, ustArkaY - 0.08, ustArkaY, aci, beyaz);

    for (const yan of [-1, 1]) {
      const yanOrta = nokta(d / 2, yg * yan);
      kati.kutu(yanOrta[0], yanOrta[1], d / 2, 0.05, cy, cy + 0.08, aci, beyaz);
      kati.kutu(yanOrta[0], yanOrta[1], d / 2, 0.05, ustArkaY - 0.06, ustArkaY, aci, beyaz);
    }

    ag.dortgen([solOn[0], cy, solOn[1]], [solArka[0], cy, solArka[1]], [solArka[0], ustArkaY, solArka[1]], [solOn[0], cy + h, solOn[1]], [nz, 0, -nx], 0, 0, 1, 1, agRenk);
    ag.dortgen([sagArka[0], cy, sagArka[1]], [sagOn[0], cy, sagOn[1]], [sagOn[0], cy + h, sagOn[1]], [sagArka[0], ustArkaY, sagArka[1]], [-nz, 0, nx], 0, 0, 1, 1, agRenk);
    ag.dortgen([solArka[0], cy, solArka[1]], [sagArka[0], cy, sagArka[1]], [sagArka[0], ustArkaY, sagArka[1]], [solArka[0], ustArkaY, solArka[1]], [nx, 0, nz], 0, 0, 1, 1, agRenk);
    ag.dortgen([solOn[0], cy + h, solOn[1]], [sagOn[0], cy + h, sagOn[1]], [sagArka[0], ustArkaY, sagArka[1]], [solArka[0], ustArkaY, solArka[1]], [0, 1, 0], 0, 0, 1, 1, agRenk);

    if (carp) {
      carpisma.ekleDaire(solOn[0], solOn[1], 0.12);
      carpisma.ekleDaire(sagOn[0], sagOn[1], 0.12);
      carpisma.ekleParca(solOn[0], solOn[1], solArka[0], solArka[1], cy + h + 0.5);
      carpisma.ekleParca(sagOn[0], sagOn[1], sagArka[0], sagArka[1], cy + h + 0.5);
      carpisma.ekleParca(solArka[0], solArka[1], sagArka[0], sagArka[1], cy + h + 0.5);
    }
  }

  // 2. Basketbol potaları
  for (const p of potalar) {
    const aci = Math.atan2(-p.fz, p.fx);
    const nokta = (lx: number, lz: number): Nokta => [p.px + lx * p.fx - lz * p.fz, p.pz + lx * p.fz + lz * p.fx];

    kati.kutu(p.px, p.pz, 0.22, 0.22, p.cy - 0.05, p.cy + 0.14, aci, direkKoyu);
    kati.kutu(p.px, p.pz, 0.09, 0.09, p.cy - 0.1, p.cy + 3.72, aci, direkKoyu);

    const kolOrta = nokta(0.55, 0);
    kati.kutu(kolOrta[0], kolOrta[1], 0.56, 0.07, p.cy + 3.55, p.cy + 3.69, aci, direkKoyu);

    kati.kutu(p.bx, p.bz, 0.035, p.panyaYariGen, p.panyaAltY, p.panyaUstY, aci, beyaz);

    const onYuz = nokta(1.138, 0);
    kati.kutu(onYuz[0], onYuz[1], 0.008, p.panyaYariGen, p.panyaUstY - 0.05, p.panyaUstY, aci, turuncu);
    kati.kutu(onYuz[0], onYuz[1], 0.008, p.panyaYariGen, p.panyaAltY, p.panyaAltY + 0.05, aci, turuncu);
    for (const yan of [-1, 1]) {
      const kenar = nokta(1.138, (p.panyaYariGen - 0.025) * yan);
      kati.kutu(kenar[0], kenar[1], 0.008, 0.025, p.panyaAltY, p.panyaUstY, aci, turuncu);
    }

    kati.kutu(onYuz[0], onYuz[1], 0.008, 0.3, p.rimY + 0.44, p.rimY + 0.48, aci, turuncu);
    kati.kutu(onYuz[0], onYuz[1], 0.008, 0.3, p.rimY + 0.04, p.rimY + 0.08, aci, turuncu);
    for (const yan of [-1, 1]) {
      const icKenar = nokta(1.138, 0.28 * yan);
      kati.kutu(icKenar[0], icKenar[1], 0.008, 0.02, p.rimY + 0.04, p.rimY + 0.48, aci, turuncu);
    }

    const boyun = nokta(1.18, 0);
    kati.kutu(boyun[0], boyun[1], 0.08, 0.05, p.rimY - 0.03, p.rimY + 0.03, aci, turuncu);

    if (carp) {
      carpisma.ekleDaire(p.px, p.pz, 0.24);
    }
  }

  // 3. Tenis kortu fileleri
  for (const f of fileler) {
    const aci = Math.atan2(-f.nz, f.nx);
    const sol: Nokta = [f.cx - f.wx * f.yariGen, f.cz - f.wz * f.yariGen];
    const sag: Nokta = [f.cx + f.wx * f.yariGen, f.cz + f.wz * f.yariGen];

    kati.kutu(sol[0], sol[1], 0.06, 0.06, f.cy - 0.1, f.cy + f.yukseklik + 0.06, aci, tenisDirek);
    kati.kutu(sag[0], sag[1], 0.06, 0.06, f.cy - 0.1, f.cy + f.yukseklik + 0.06, aci, tenisDirek);

    kati.kutu(f.cx, f.cz, 0.025, f.yariGen, f.cy + f.yukseklik - 0.07, f.cy + f.yukseklik, aci, beyaz);
    kati.kutu(f.cx, f.cz, 0.03, 0.03, f.cy, f.cy + f.yukseklik, aci, beyaz);

    ag.dortgen(
      [sol[0], f.cy + 0.06, sol[1]],
      [sag[0], f.cy + 0.06, sag[1]],
      [sag[0], f.cy + f.yukseklik - 0.07, sag[1]],
      [sol[0], f.cy + f.yukseklik - 0.07, sol[1]],
      [f.nx, 0, f.nz],
      0, 0, 1, 1,
      tenisAg
    );

    if (carp) {
      carpisma.ekleDaire(sol[0], sol[1], 0.12);
      carpisma.ekleDaire(sag[0], sag[1], 0.12);
      carpisma.ekleParca(sol[0], sol[1], sag[0], sag[1], f.cy + f.yukseklik);
    }
  }

  if (carp && (kaleler.length || potalar.length || fileler.length)) {
    sahaCarpismaKuruldu = true;
  }

  return { katiGeo: kati.bitir(), agGeo: ag.bitir() };
}

function topDokusu(tur: TopTuru): THREE.CanvasTexture {
  const B = 256;
  const c = document.createElement('canvas');
  c.width = c.height = B;
  const g = c.getContext('2d')!;

  if (tur === 'basketbol') {
    g.fillStyle = '#d96226';
    g.fillRect(0, 0, B, B);
    g.fillStyle = 'rgba(70, 25, 5, 0.16)';
    for (let y = 0; y < B; y += 6) {
      for (let x = (y / 6) % 2 ? 3 : 0; x < B; x += 6) {
        g.fillRect(x, y, 2, 2);
      }
    }
    g.strokeStyle = '#1f1b18';
    g.lineWidth = 7;
    g.beginPath();
    g.moveTo(0, B / 2);
    g.lineTo(B, B / 2);
    g.moveTo(B / 2, 0);
    g.lineTo(B / 2, B);
    g.stroke();
    g.beginPath();
    g.arc(B * 0.25, B / 2, B * 0.34, -Math.PI * 0.45, Math.PI * 0.45);
    g.stroke();
    g.beginPath();
    g.arc(B * 0.75, B / 2, B * 0.34, Math.PI * 0.55, Math.PI * 1.45);
    g.stroke();
  } else if (tur === 'tenis') {
    g.fillStyle = '#c8e636';
    g.fillRect(0, 0, B, B);
    g.strokeStyle = '#f7f7f2';
    g.lineWidth = 10;
    g.beginPath();
    g.arc(B * 0.25, B / 2, B * 0.36, -Math.PI * 0.46, Math.PI * 0.46);
    g.stroke();
    g.beginPath();
    g.arc(B * 0.75, B / 2, B * 0.36, Math.PI * 0.54, Math.PI * 1.46);
    g.stroke();
  } else {
    g.fillStyle = '#f4f3ee';
    g.fillRect(0, 0, B, B);
    g.fillStyle = '#222428';
    const yamalar: [number, number][] = [
      [B * 0.25, B * 0.28],
      [B * 0.75, B * 0.28],
      [B * 0.5, B * 0.5],
      [B * 0.25, B * 0.74],
      [B * 0.75, B * 0.74],
    ];
    for (const [cx, cy] of yamalar) {
      g.beginPath();
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
        const px = cx + Math.cos(a) * 26;
        const py = cy + Math.sin(a) * 26;
        if (i === 0) g.moveTo(px, py);
        else g.lineTo(px, py);
      }
      g.closePath();
      g.fill();
    }
  }

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export function Toplar() {
  const meshRef = useRef<(THREE.Mesh | null)[]>([]);

  const { toplar, dokular, kaleler, potalar, fileler, katiGeo, agGeo } = useMemo(() => {
    const liste: TopDurum[] = [];
    const kaleListesi: KaleTanimi[] = [];
    const potaListesi: PotaTanimi[] = [];
    const fileListesi: TenisFileTanimi[] = [];

    for (const a of alanlar) {
      if (a.tur !== 'saha' || a.poly.length < 3) continue;
      const [cx, cz] = poligonMerkez(a.poly);
      const tur: TopTuru =
        a.spor === 'basketball' ? 'basketbol' : a.spor === 'tennis' ? 'tenis' : 'futbol';
      const r = tur === 'tenis' ? 0.17 : tur === 'basketbol' ? 0.24 : 0.28;
      const sekme = tur === 'basketbol' ? 0.78 : tur === 'tenis' ? 0.82 : 0.68;

      if (tur === 'futbol') {
        kaleListesi.push(...sahadanKaleler(a.poly));
      } else if (tur === 'basketbol') {
        potaListesi.push(...sahadanPotalar(a.poly));
      } else if (tur === 'tenis') {
        fileListesi.push(sahadanTenisFilesi(a.poly));
      }

      const basY = yuk(cx, cz) + r;
      liste.push({
        tur,
        evX: cx,
        evZ: cz,
        x: cx,
        y: basY,
        z: cz,
        vx: 0,
        vy: 0,
        vz: 0,
        r,
        sekme,
        bostaSure: 0,
        skorBekle: 0,
        golSifirla: 0,
        oncekiY: basY,
        elinde: false,
        q: new THREE.Quaternion(),
      });
    }

    const { katiGeo, agGeo } = sahaYapilariGeometrisi(kaleListesi, potaListesi, fileListesi);
    aktifToplar = liste;
    aktifPotalar = potaListesi;

    return {
      toplar: liste,
      dokular: {
        futbol: topDokusu('futbol'),
        basketbol: topDokusu('basketbol'),
        tenis: topDokusu('tenis'),
      },
      kaleler: kaleListesi,
      potalar: potaListesi,
      fileler: fileListesi,
      katiGeo,
      agGeo,
    };
  }, []);

  useFrame((_, dtHam) => {
    const A = useArayuz.getState();
    if (A.faz !== 'oyun') return;
    const dt = Math.min(dtHam, 0.05);
    const L = SINIR - 20;
    const o = oyun.oyuncu;

    // Yakında alınabilir basketbol topu var mı kontrol et
    let topYakin = false;
    if (!oyun.arabada && !oyun.oturuyor && !oyun.topElinde) {
      for (const b of toplar) {
        if (b.tur === 'basketbol' && Math.hypot(b.x - o.x, b.z - o.z) < 2.3) {
          topYakin = true;
          break;
        }
      }
    }
    if (topYakin !== A.topYakin) A.ayarla({ topYakin });

    for (let idx = 0; idx < toplar.length; idx++) {
      const b = toplar[idx];

      // Elinde tutulan basketbol topu: yürürken sektirme (dribling), dururken/zıplarken elde tutma
      if (b.elinde) {
        if (oyun.arabada || oyun.oturuyor || !oyun.topElinde) {
          b.elinde = false;
          oyun.topElinde = false;
          A.ayarla({ topElinde: false });
        } else {
          const sx = Math.sin(o.yon);
          const cz = Math.cos(o.yon);
          b.x = o.x + sx * 0.55 + cz * 0.22;
          b.z = o.z + cz * 0.55 - sx * 0.22;

          if (o.yerde && o.hiz > 0.35) {
            const hizCarpan = o.hiz > 5.2 ? 11 : 7.5;
            const sekmeYukseklik = Math.abs(Math.sin(oyun.zaman * hizCarpan));
            b.y = o.zy + b.r + sekmeYukseklik * 0.85;
            eksen.set(cz, 0, -sx);
            adimQ.setFromAxisAngle(eksen, dt * 8);
            b.q.premultiply(adimQ);
          } else {
            b.y = o.zy + o.y + (o.yerde ? 1.18 : 1.62);
          }

          b.oncekiY = b.y;
          b.bostaSure = 0;
          const m = meshRef.current[idx];
          if (m) {
            m.position.set(b.x, b.y, b.z);
            m.quaternion.copy(b.q);
          }
          continue;
        }
      }

      if (b.skorBekle > 0) b.skorBekle = Math.max(0, b.skorBekle - dt);
      if (b.golSifirla > 0) {
        b.golSifirla -= dt;
        if (b.golSifirla <= 0) {
          b.x = b.evX;
          b.z = b.evZ;
          b.y = yuk(b.evX, b.evZ) + b.r;
          b.oncekiY = b.y;
          b.vx = b.vy = b.vz = 0;
          b.bostaSure = 0;
        }
      }

      // 1. Oyuncu ile çarpışma (ayakla vurma / koşarken sürme)
      if (!oyun.arabada && !oyun.oturuyor) {
        const oyuncuY = o.zy + o.y;
        if (Math.abs(b.y - b.r - oyuncuY) < 1.35) {
          const dx = b.x - o.x;
          const dz = b.z - o.z;
          const d = Math.hypot(dx, dz);
          const minD = b.r + 0.46;
          if (d < minD) {
            const nx = d > 1e-5 ? dx / d : Math.sin(o.yon);
            const nz = d > 1e-5 ? dz / d : Math.cos(o.yon);
            b.x = o.x + nx * (minD + 0.02);
            b.z = o.z + nz * (minD + 0.02);

            const kosuyor = o.hiz > 5.2;
            const vurusHizi = kosuyor ? 13.5 : o.hiz > 0.4 ? 6.5 : 3.6;
            b.vx = nx * vurusHizi + Math.sin(o.yon) * o.hiz * 0.35;
            b.vz = nz * vurusHizi + Math.cos(o.yon) * o.hiz * 0.35;
            const dikeyGuc = !o.yerde ? 5.4 : kosuyor ? 3.8 : 1.6;
            b.vy = Math.max(b.vy, dikeyGuc);
          }
        }
      }

      // 2. Araba ile çarpışma
      if (oyun.arabada) {
        const a = oyun.araba;
        const sa = Math.sin(a.yon);
        const ca = Math.cos(a.yon);
        for (const of of [1.4, 0, -1.4]) {
          const ax = a.x + sa * of;
          const az = a.z + ca * of;
          const dx = b.x - ax;
          const dz = b.z - az;
          const d = Math.hypot(dx, dz);
          const minD = b.r + 1.15;
          if (d < minD && Math.abs(b.y - a.y) < 1.8) {
            const nx = d > 1e-5 ? dx / d : sa;
            const nz = d > 1e-5 ? dz / d : ca;
            b.x = ax + nx * (minD + 0.05);
            b.z = az + nz * (minD + 0.05);
            const carpismaHizi = Math.max(6, Math.abs(a.hiz) * 1.35);
            b.vx = nx * carpismaHizi;
            b.vz = nz * carpismaHizi;
            b.vy = Math.max(b.vy, 4.2);
          }
        }
      }

      // 3. Yerçekimi ve hareket
      const ex = b.x;
      const ez = b.z;
      b.oncekiY = b.y;
      b.vy -= 19.5 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;

      // Tenis kortu filesi yükseklik bazlı sekme
      if (b.tur === 'tenis') {
        for (const f of fileler) {
          if (b.y - b.r < f.cy + f.yukseklik) {
            const dx = b.x - f.cx;
            const dz = b.z - f.cz;
            const lx = dx * f.nx + dz * f.nz;
            const lz = dx * f.wx + dz * f.wz;
            if (Math.abs(lx) < b.r + 0.05 && Math.abs(lz) < f.yariGen) {
              const sgn = lx >= 0 ? 1 : -1;
              b.x = f.cx + f.nx * sgn * (b.r + 0.06) + f.wx * lz;
              b.z = f.cz + f.nz * sgn * (b.r + 0.06) + f.wz * lz;
              const vn = b.vx * f.nx + b.vz * f.nz;
              if (vn * sgn < 0) {
                b.vx -= 1.45 * vn * f.nx;
                b.vz -= 1.45 * vn * f.nz;
              }
            }
          }
        }
      }

      // Basketbol panyası çarpışması ve çemberden basket kontrolü
      if (b.tur === 'basketbol') {
        for (const p of potalar) {
          if (b.y + b.r > p.panyaAltY && b.y - b.r < p.panyaUstY) {
            const dx = b.x - p.bx;
            const dz = b.z - p.bz;
            const lx = dx * p.fx + dz * p.fz;
            const lz = -dx * p.fz + dz * p.fx;
            if (Math.abs(lx) < b.r + 0.05 && Math.abs(lz) < p.panyaYariGen) {
              const sgn = lx >= 0 ? 1 : -1;
              b.x = p.bx + p.fx * sgn * (b.r + 0.06) - p.fz * lz;
              b.z = p.bz + p.fz * sgn * (b.r + 0.06) + p.fx * lz;
              const vn = b.vx * p.fx + b.vz * p.fz;
              if (vn * sgn < 0) {
                b.vx -= 1.65 * vn * p.fx;
                b.vz -= 1.65 * vn * p.fz;
              }
            }
          }

          if (b.skorBekle <= 0 && b.oncekiY >= p.rimY && b.y < p.rimY) {
            if (Math.hypot(b.x - p.rx, b.z - p.rz) < 0.36) {
              b.skorBekle = 2.8;
              b.vx *= 0.22;
              b.vz *= 0.22;
              const guncel = useArayuz.getState();
              guncel.ayarla({ akts: guncel.akts + 2 });
              guncel.afisGoster(
                {
                  tur: 'tamam',
                  ust: 'BASKETBOL SAHASI',
                  baslik: 'BASKET!',
                  alt: '+2 AKTS',
                },
                2800
              );
              basariSesi();
              break;
            }
          }
        }
      }

      // Duvar / direk / kale filesi çarpışması
      if (carpisma.coz(b.x, b.z, b.r, tmp)) {
        const nx = tmp.x - b.x;
        const nz = tmp.z - b.z;
        const nu = Math.hypot(nx, nz) || 1;
        const ux = nx / nu;
        const uz = nz / nu;
        b.x = tmp.x;
        b.z = tmp.z;
        const vn = b.vx * ux + b.vz * uz;
        if (vn < 0) {
          b.vx -= (1 + 0.65) * vn * ux;
          b.vz -= (1 + 0.65) * vn * uz;
        }
      }

      // 4. Futbol kalesi gol kontrolü
      if (b.tur === 'futbol' && b.skorBekle <= 0) {
        for (const k of kaleler) {
          const dx = b.x - k.gx;
          const dz = b.z - k.gz;
          const lx = dx * k.nx + dz * k.nz;
          const lz = -dx * k.nz + dz * k.nx;
                 if (
         lx > b.r * 0.3 &&
         lx < k.derinlik + b.r &&
         Math.abs(lz) < k.yariGen - b.r * 0.3 &&
         b.y - b.r < k.cy + k.yukseklik
       ) {

            b.skorBekle = 2.8;
            b.golSifirla = 2.1;
            b.vx *= 0.25;
            b.vz *= 0.25;
            const guncel = useArayuz.getState();
            const yeniGol = guncel.gol + 1;
            guncel.ayarla({ gol: yeniGol, akts: guncel.akts + 2 });
            guncel.afisGoster(
              {
                tur: 'tamam',
                ust: 'FUTBOL SAHASI',
                baslik: 'GOL!',
                alt: `Toplam Gol: ${yeniGol} · +2 AKTS`,
              },
              3200
            );
            basariSesi();
            break;
          }
        }
      }

      // Zemin teması ve sürtünme
      const zemin = yuk(b.x, b.z) + b.r;
      if (b.y <= zemin) {
        b.y = zemin;
        if (b.vy < -1.1) {
          b.vy = -b.vy * b.sekme;
        } else {
          b.vy = 0;
        }
        const surtunme = Math.exp(-2.1 * dt);
        b.vx *= surtunme;
        b.vz *= surtunme;
      } else {
        const havaDirenc = Math.exp(-0.25 * dt);
        b.vx *= havaDirenc;
        b.vz *= havaDirenc;
      }

      const yatayHiz = Math.hypot(b.vx, b.vz);
      if (yatayHiz < 0.04 && b.vy === 0) {
        b.vx = 0;
        b.vz = 0;
      }

      // Yuvarlanma rotasyonu
      const dx = b.x - ex;
      const dz = b.z - ez;
      const yol = Math.hypot(dx, dz);
      if (yol > 1e-5) {
        eksen.set(dz / yol, 0, -dx / yol);
        adimQ.setFromAxisAngle(eksen, yol / b.r);
        b.q.premultiply(adimQ);
      }

      // Denize düşerse veya saha dışında uzun süre hareketsiz kalırsa merkeze döner
      const sahadanUzak = Math.hypot(b.x - b.evX, b.z - b.evZ) > 35;
      if (yatayHiz === 0 && sahadanUzak) b.bostaSure += dt;
      else b.bostaSure = 0;

      if (
        yerY(b.x, b.z) < DENIZ_Y + 0.1 ||
        Math.abs(b.x) > L ||
        Math.abs(b.z) > L ||
        b.bostaSure > 35
      ) {
        b.x = b.evX;
        b.z = b.evZ;
        b.y = yuk(b.evX, b.evZ) + b.r;
        b.oncekiY = b.y;
        b.vx = b.vy = b.vz = 0;
        b.bostaSure = 0;
      }

      const m = meshRef.current[idx];
      if (m) {
        m.position.set(b.x, b.y, b.z);
        m.quaternion.copy(b.q);
      }
    }
  });

  return (
    <>
      {(kaleler.length > 0 || potalar.length > 0 || fileler.length > 0) && (
        <>
          <mesh geometry={katiGeo} castShadow receiveShadow>
            <meshLambertMaterial vertexColors />
          </mesh>
          <mesh geometry={agGeo}>
            <meshLambertMaterial vertexColors transparent opacity={0.38} side={THREE.DoubleSide} depthWrite={false} />
          </mesh>
        </>
      )}

      {/* Basketbol potası turuncu çemberleri ve pota fileleri */}
      {potalar.map((p, i) => (
        <group key={`pota-${i}`} position={[p.rx, p.rimY, p.rz]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} castShadow>
            <torusGeometry args={[0.32, 0.024, 8, 20]} />
            <meshLambertMaterial color="#e35d25" />
          </mesh>
          <mesh position={[0, -0.21, 0]}>
            <cylinderGeometry args={[0.3, 0.2, 0.42, 12, 1, true]} />
            <meshLambertMaterial color="#f2f4f7" transparent opacity={0.5} side={THREE.DoubleSide} depthWrite={false} />
          </mesh>
        </group>
      ))}

      {toplar.map((b, i) => (
        <mesh
          key={i}
          ref={(el) => {
            meshRef.current[i] = el;
          }}
          position={[b.x, b.y, b.z]}
          castShadow
          receiveShadow
        >
          <sphereGeometry args={[b.r, 20, 16]} />
          <meshLambertMaterial map={dokular[b.tur]} />
        </mesh>
      ))}
    </>
  );
}
