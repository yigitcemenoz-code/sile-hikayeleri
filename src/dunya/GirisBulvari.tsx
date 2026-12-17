// Giriş bulvarı: DMF önü sarmaşıklı duvar, beyaz X korkuluklar, banklar, raket panolar, 30 tabelası, dubalar, yolu takip eden paralel park araçları ve SFL ayrım adası
import { Suspense, useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import {
  arabaBaslangic,
  baslangic,
  binadanUzak,
  nizamiye,
  nizamiyeNokta,
  nizamiyeYon,
  SERIT_V,
  yollar,
  type Nokta,
} from '../veri';
import { yuk } from '../arazi';
import { carpisma } from '../oyun/carpisma';
import { Yapici } from './geometri';
import { ARABA_OLCEK, arabaYolu } from '../oyun/Araba';
import { useArayuz } from '../durum';

const V_SOL_KALDIRIM = SERIT_V + 5.65;
const V_CIM_SERIT = V_SOL_KALDIRIM - 1.35;
const V_DUVAR = V_SOL_KALDIRIM + 1.85;

// Nizamiye yerel (u, v) koordinat dönüşümü (kampüs dışı ve otobüs içi araçları elemek için)
const NIZAMIYE_IC_U = Math.max(nizamiye.kutu?.u0 ?? 0, nizamiye.kutu?.u1 ?? 9) + 2.5;
const [n0x, n0z] = nizamiyeNokta(0, 0);
const [n1x, n1z] = nizamiyeNokta(1, 0);
const [nv1x, nv1z] = nizamiyeNokta(0, 1);
const nUx = n1x - n0x;
const nUz = n1z - n0z;
const nULen = Math.hypot(nUx, nUz) || 1;
const nVx = nv1x - n0x;
const nVz = nv1z - n0z;
const nVLen = Math.hypot(nVx, nVz) || 1;
const nizamiyeU = (x: number, z: number) => ((x - n0x) * nUx + (z - n0z) * nUz) / nULen;
const nizamiyeV = (x: number, z: number) => ((x - n0x) * nVx + (z - n0z) * nVz) / nVLen;

// Paralel park sırası başlangıç ve bitiş noktaları [x, z]
const PARK_BASLANGIC: Nokta = [-73.8, 94.3];
const PARK_BITIS: Nokta = [-165.7, 101.0];
const PARK_ARALIK = 6.6; // araç merkezleri arası hedef mesafe (metre)
const PARK_RENKLERI = [
  '#eef2f6', // beyaz
  '#2d3744', // antrasit
  '#9e2a2b', // bordo
  '#b8c0c9', // gümüş gri
  '#1f487e', // lacivert
  '#c8b89d', // şampanya
  '#1c2127', // siyah
  '#3e5c76', // metalik mavi
  '#c94a29', // kiremit turuncu
  '#7d8590', // füme
  '#2f5233', // koyu yeşil
  '#d8dde2', // inci beyazı
];

const YAYA_TURLERI = new Set(['kaldirim', 'yaya', 'yayaBeton', 'merdiven', 'basamak', 'patika', 'footway', 'path', 'steps']);

interface OtobusKonum {
  u: number;
  v: number;
  x: number;
  z: number;
  y: number;
  egim: number;
}

const dikdortgen = (u0: number, u1: number, v0: number, v1: number): Nokta[] => [
  nizamiyeNokta(u0, v0),
  nizamiyeNokta(u1, v0),
  nizamiyeNokta(u1, v1),
  nizamiyeNokta(u0, v1),
];

function arabaCokgeni(x: number, z: number, yon: number, yariBoy = 2.35, yariEn = 1.05): Nokta[] {
  const s = Math.sin(yon), c = Math.cos(yon);
  return [
    [x - s * yariBoy - c * yariEn, z - c * yariBoy + s * yariEn],
    [x + s * yariBoy - c * yariEn, z + c * yariBoy + s * yariEn],
    [x + s * yariBoy + c * yariEn, z + c * yariBoy - s * yariEn],
    [x - s * yariBoy + c * yariEn, z - c * yariBoy - s * yariEn],
  ];
}

function noktadanParcayaProj(px: number, pz: number, ax: number, az: number, bx: number, bz: number) {
  const dx = bx - ax, dz = bz - az;
  const l2 = dx * dx + dz * dz;
  if (l2 < 1e-8) return { t: 0, x: ax, z: az, dist: Math.hypot(px - ax, pz - az) };
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2));
  const x = ax + dx * t, z = az + dz * t;
  return { t, x, z, dist: Math.hypot(px - x, pz - z) };
}

function noktadanParcayaMesafe(px: number, pz: number, ax: number, az: number, bx: number, bz: number) {
  return noktadanParcayaProj(px, pz, ax, az, bx, bz).dist;
}

/** (x, z) noktasının yollarla ve Yiğit/DMF yan yoluyla çakışmadığını kontrol eder */
function yolAcikMi(x: number, z: number, aracBosluk: number, yayaBosluk = 0): boolean {
  if (noktadanParcayaMesafe(x, z, -128, 53.5, -116, 52.5) < 5.0) return false;
  for (const y of yollar) {
    const bosluk = YAYA_TURLERI.has(String(y.tur)) ? yayaBosluk : aracBosluk;
    if (bosluk <= 0) continue;
    for (let i = 0; i < y.pts.length - 1; i++) {
      const [ax, az] = y.pts[i], [bx, bz] = y.pts[i + 1];
      if (noktadanParcayaMesafe(x, z, ax, az, bx, bz) < bosluk) return false;
    }
  }
  return true;
}

/** Gerçek araç yolu ağında (yollar) iki nokta arasındaki en kısa yol orta hattını bulur */
function aracYoluHattiBul(bas: Nokta, bit: Nokta): Nokta[] {
  const aracYollari = yollar
    .filter((y) => !YAYA_TURLERI.has(String(y.tur)) && y.pts.length >= 2)
    .map((y) => y.pts.map((p): Nokta => [p[0], p[1]]));

  if (!aracYollari.length) return [bas, bit];

  const enYakinBul = (hedef: Nokta) => {
    let en = { yolIdx: -1, segIdx: -1, t: 0, x: hedef[0], z: hedef[1], dist: Infinity };
    for (let yi = 0; yi < aracYollari.length; yi++) {
      const pts = aracYollari[yi];
      for (let si = 0; si < pts.length - 1; si++) {
        const p = noktadanParcayaProj(hedef[0], hedef[1], pts[si][0], pts[si][1], pts[si + 1][0], pts[si + 1][1]);
        if (p.dist < en.dist) en = { yolIdx: yi, segIdx: si, ...p };
      }
    }
    return en;
  };

  const pBas = enYakinBul(bas);
  const pBit = enYakinBul(bit);
  if (pBas.yolIdx < 0 || pBit.yolIdx < 0) return [bas, bit];

  const ekler: { yolIdx: number; segIdx: number; t: number; pt: Nokta; rol: 'bas' | 'bit' }[] = [
    { yolIdx: pBas.yolIdx, segIdx: pBas.segIdx, t: pBas.t, pt: [pBas.x, pBas.z], rol: 'bas' },
    { yolIdx: pBit.yolIdx, segIdx: pBit.segIdx, t: pBit.t, pt: [pBit.x, pBit.z], rol: 'bit' },
  ];
  ekler.sort((a, b) => (b.yolIdx - a.yolIdx) || (b.segIdx - a.segIdx) || (b.t - a.t));

  let basYol = pBas.yolIdx, basIdx = 0;
  let bitYol = pBit.yolIdx, bitIdx = 0;
  for (const e of ekler) {
    const pts = aracYollari[e.yolIdx];
    let idx: number;
    if (e.t <= 1e-4) {
      idx = e.segIdx;
    } else if (e.t >= 1 - 1e-4) {
      idx = e.segIdx + 1;
    } else {
      pts.splice(e.segIdx + 1, 0, e.pt);
      idx = e.segIdx + 1;
      if (e.rol === 'bas' && bitYol === e.yolIdx && bitIdx >= idx) bitIdx++;
      if (e.rol === 'bit' && basYol === e.yolIdx && basIdx >= idx) basIdx++;
    }
    if (e.rol === 'bas') { basYol = e.yolIdx; basIdx = idx; }
    else { bitYol = e.yolIdx; bitIdx = idx; }
  }

  const dugumler: { x: number; z: number; yolIdx: number; ucMu: boolean }[] = [];
  const yolDugumleri: number[][] = [];
  let basDugum = -1, bitDugum = -1;

  for (let yi = 0; yi < aracYollari.length; yi++) {
    const pts = aracYollari[yi];
    const dler: number[] = [];
    for (let pi = 0; pi < pts.length; pi++) {
      const id = dugumler.length;
      dugumler.push({ x: pts[pi][0], z: pts[pi][1], yolIdx: yi, ucMu: pi === 0 || pi === pts.length - 1 });
      dler.push(id);
      if (yi === basYol && pi === basIdx) basDugum = id;
      if (yi === bitYol && pi === bitIdx) bitDugum = id;
    }
    yolDugumleri.push(dler);
  }

  if (basDugum < 0 || bitDugum < 0) return [bas, bit];

  const komsu: { to: number; w: number }[][] = Array.from({ length: dugumler.length }, () => []);
  const bagla = (a: number, b: number, w: number) => {
    komsu[a].push({ to: b, w });
    komsu[b].push({ to: a, w });
  };

  for (const dler of yolDugumleri) {
    for (let i = 0; i < dler.length - 1; i++) {
      const a = dler[i], b = dler[i + 1];
      bagla(a, b, Math.hypot(dugumler[b].x - dugumler[a].x, dugumler[b].z - dugumler[a].z));
    }
  }

  for (let i = 0; i < dugumler.length; i++) {
    const a = dugumler[i];
    for (let j = i + 1; j < dugumler.length; j++) {
      const b = dugumler[j];
      if (a.yolIdx === b.yolIdx) continue;
      const d = Math.hypot(b.x - a.x, b.z - a.z);
      if (d < 2.2) bagla(i, j, d);
    }
  }

  for (let i = 0; i < dugumler.length; i++) {
    const a = dugumler[i];
    if (!a.ucMu) continue;
    for (let yi = 0; yi < yolDugumleri.length; yi++) {
      if (yi === a.yolIdx) continue;
      const dler = yolDugumleri[yi];
      for (let k = 0; k < dler.length - 1; k++) {
        const u = dler[k], v = dler[k + 1];
        const p = noktadanParcayaProj(a.x, a.z, dugumler[u].x, dugumler[u].z, dugumler[v].x, dugumler[v].z);
        if (p.dist < 2.2) {
          bagla(i, u, Math.hypot(dugumler[u].x - a.x, dugumler[u].z - a.z));
          bagla(i, v, Math.hypot(dugumler[v].x - a.x, dugumler[v].z - a.z));
        }
      }
    }
  }

  const n = dugumler.length;
  const dist = new Float64Array(n).fill(Infinity);
  const onceki = new Int32Array(n).fill(-1);
  const ziyaret = new Uint8Array(n);
  dist[basDugum] = 0;

  for (let step = 0; step < n; step++) {
    let u = -1, enD = Infinity;
    for (let i = 0; i < n; i++) {
      if (!ziyaret[i] && dist[i] < enD) { enD = dist[i]; u = i; }
    }
    if (u < 0 || u === bitDugum) break;
    ziyaret[u] = 1;
    for (const e of komsu[u]) {
      const nd = enD + e.w;
      if (nd < dist[e.to]) { dist[e.to] = nd; onceki[e.to] = u; }
    }
  }

  if (!Number.isFinite(dist[bitDugum])) return [bas, bit];

  const hamYol: Nokta[] = [];
  for (let cur = bitDugum; cur !== -1; cur = onceki[cur]) {
    hamYol.push([dugumler[cur].x, dugumler[cur].z]);
  }
  hamYol.reverse();

  const temiz: Nokta[] = [];
  for (const pt of hamYol) {
    const son = temiz[temiz.length - 1];
    if (!son || Math.hypot(pt[0] - son[0], pt[1] - son[1]) > 0.08) temiz.push(pt);
  }
  return temiz.length >= 2 ? temiz : [bas, bit];
}

/** Kaldırım baklava tuğla dokusu */
function baklavaKaldirimDokusu() {
  const W = 256, H = 512;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d')!;

  g.fillStyle = '#9b9fa4';
  g.fillRect(0, 0, W, H);
  for (let y = 0; y < H; y += 8) {
    for (let x = 0; x < W; x += 8) {
      const v = 148 + ((x * 13 + y * 7) % 18) - 9;
      g.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
      g.fillRect(x, y, 7, 7);
    }
  }
  g.strokeStyle = 'rgba(60, 64, 70, 0.35)';
  g.lineWidth = 2;
  for (let y = 0; y < H; y += 64) {
    g.beginPath(); g.moveTo(22, y); g.lineTo(W - 22, y); g.stroke();
  }
  g.fillStyle = '#9c4c3a';
  g.fillRect(0, 0, 22, H);
  g.fillRect(W - 22, 0, 22, H);
  g.strokeStyle = '#6c3125';
  g.lineWidth = 2;
  for (let y = 0; y < H; y += 24) {
    g.beginPath();
    g.moveTo(0, y); g.lineTo(22, y);
    g.moveTo(W - 22, y); g.lineTo(W, y);
    g.stroke();
  }
  for (const cy of [128, 384]) {
    g.save();
    g.translate(W / 2, cy);
    g.rotate(Math.PI / 4);
    g.fillStyle = '#9d4d3b';
    g.fillRect(-38, -38, 76, 76);
    g.strokeStyle = '#6f3528';
    g.lineWidth = 3;
    g.strokeRect(-38, -38, 76, 76);
    g.strokeStyle = 'rgba(230,220,210,0.35)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(-38, 0); g.lineTo(38, 0);
    g.moveTo(0, -38); g.lineTo(0, 38);
    g.stroke();
    g.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.ClampToEdgeWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

/** Yol ortasındaki kırmızı tuğla şerit dokusu */
function kirmiziSeritDokusu() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#a3574a';
  g.fillRect(0, 0, 64, 256);
  g.strokeStyle = 'rgba(72, 34, 28, 0.45)';
  g.lineWidth = 2;
  for (let y = 0; y < 256; y += 24) {
    g.beginPath(); g.moveTo(0, y); g.lineTo(64, y); g.stroke();
    const of = (y / 24) % 2 ? 32 : 16;
    g.beginPath(); g.moveTo(of, y); g.lineTo(of, y + 24); g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.ClampToEdgeWrapping;
  t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Sağ yol kenarındaki "30" hız sınırı levhası */
function hiz30Dokusu() {
  const B = 192;
  const c = document.createElement('canvas');
  c.width = c.height = B;
  const g = c.getContext('2d')!;
  const m = B / 2;

  g.fillStyle = '#f5f6f7';
  g.beginPath(); g.arc(m, m, 90, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#cf2424';
  g.lineWidth = 18;
  g.beginPath(); g.arc(m, m, 76, 0, Math.PI * 2); g.stroke();
  g.fillStyle = '#1b1d20';
  g.font = 'bold 84px sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('30', m, m + 5);

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Çim şerit kenarındaki dikey raket duyuru / reklam panosu dokusu */
function raketPanoDokusu(baslik: string, alt: string, vurgu: string) {
  const W = 256, H = 384;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d')!;

  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#121820');
  grad.addColorStop(0.6, '#1a2736');
  grad.addColorStop(1, '#0d131a');
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);

  g.fillStyle = vurgu;
  g.globalAlpha = 0.25;
  g.beginPath(); g.arc(W * 0.5, H * 0.48, 86, 0, Math.PI * 2); g.fill();
  g.globalAlpha = 1;

  g.strokeStyle = vurgu;
  g.lineWidth = 4;
  g.strokeRect(14, 14, W - 28, H - 28);

  g.fillStyle = '#d4e2ef';
  g.font = 'bold 15px sans-serif';
  g.textAlign = 'center';
  g.fillText('FMV IŞIK ÜNİVERSİTESİ', W / 2, 48);

  g.fillStyle = vurgu;
  g.font = 'bold 28px sans-serif';
  g.fillText(baslik, W / 2, 165);

  g.fillStyle = '#ffffff';
  g.font = 'bold 17px sans-serif';
  g.fillText(alt, W / 2, 206);

  g.fillStyle = 'rgba(255,255,255,0.12)';
  g.fillRect(36, 244, W - 72, 74);
  g.fillStyle = '#e7f0f8';
  g.font = '14px sans-serif';
  g.fillText('Şile Kampüsü · 2026', W / 2, 286);

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** SFL yol ayrımı adasındaki koyu yeşil kampüs harita panosu */
function kavsakHaritaDokusu() {
  const W = 256, H = 320;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d')!;

  g.fillStyle = '#1b4738';
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#ecefe9';
  g.fillRect(16, 18, W - 32, 210);

  g.strokeStyle = '#5e7369';
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(32, 198); g.lineTo(128, 125); g.lineTo(222, 62);
  g.moveTo(128, 125); g.lineTo(212, 182);
  g.stroke();
  g.fillStyle = '#9c4c3a';
  for (const [x, y, w, h] of [[42, 82, 46, 28], [110, 52, 48, 26], [154, 134, 42, 26], [62, 152, 34, 24]]) {
    g.fillRect(x, y, w, h);
  }
  g.fillStyle = '#d93829';
  g.beginPath(); g.arc(128, 125, 7, 0, Math.PI * 2); g.fill();

  g.fillStyle = '#ffffff';
  g.font = 'bold 16px sans-serif';
  g.textAlign = 'center';
  g.fillText('← DMF · LMF · AMF', W / 2, 260);
  g.fillStyle = '#c2ddd0';
  g.font = 'bold 15px sans-serif';
  g.fillText('SFL · YURTLAR →', W / 2, 288);

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** İkinci kampüs servis otobüsü yan cephe dokusu */
function otobusYanDokusu() {
  const W = 1024, H = 340;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d')!;

  g.fillStyle = '#eef2f6';
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#222b35';
  g.fillRect(16, 16, W - 32, 126);
  g.fillStyle = 'rgba(130, 165, 195, 0.22)';
  g.fillRect(22, 22, W - 44, 52);
  g.fillStyle = '#151a20';
  for (let x = 140; x < W - 40; x += 126) g.fillRect(x, 16, 8, 126);

  g.fillStyle = '#1d4b8f';
  g.fillRect(0, 218, W, 56);
  g.fillStyle = '#ffffff';
  g.font = 'bold 34px sans-serif';
  g.textAlign = 'center';
  g.fillText('FMV IŞIK ÜNİVERSİTESİ · KAMPÜS SERVİSİ', W / 2, 258);

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Arazi eğimini takip eden ve gerekirse yan yol geçişlerinde kesilen şerit geometrisi */
function seritGeometrisi(
  uBas: number,
  uBit: number,
  vMerkez: number,
  yariGen: number,
  uvBasU: number,
  uvOlcek: number,
  ofY: number,
  aracYolunuAtla: boolean
) {
  const adim = 2.0;
  const n = Math.max(1, Math.round((uBit - uBas) / adim));
  const pos: number[] = [], norm: number[] = [], uv: number[] = [], idx: number[] = [];

  for (let i = 0; i <= n; i++) {
    const u = uBas + ((uBit - uBas) * i) / n;
    const tV = (u - uvBasU) / uvOlcek;
    const [lx, lz] = nizamiyeNokta(u, vMerkez - yariGen);
    const [rx, rz] = nizamiyeNokta(u, vMerkez + yariGen);
    const ly = yuk(lx, lz) + ofY;
    const ry = yuk(rx, rz) + ofY;

    pos.push(lx, ly, lz, rx, ry, rz);
    norm.push(0, 1, 0, 0, 1, 0);
    uv.push(0, tV, 1, tV);
    if (i > 0) {
      const uOrta = (u + (uBas + ((uBit - uBas) * (i - 1)) / n)) / 2;
      const [mx, mz] = nizamiyeNokta(uOrta, vMerkez);
      if (!aracYolunuAtla || yolAcikMi(mx, mz, 3.8, 0)) {
        const b = (i - 1) * 2;
        idx.push(b, b + 1, b + 3, b, b + 3, b + 2);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/** İlk (Nizamiye.tsx) ve ikinci (GirisBulvari.tsx) servis otobüslerinin konumlarını döndürür */
function otobusKonumlari(): { ilk: OtobusKonum | null; ikinci: OtobusKonum | null } {
  const v = -(SERIT_V + 1.55);
  let ilk: OtobusKonum | null = null;
  let ikinci: OtobusKonum | null = null;

  const olustur = (u: number): OtobusKonum => {
    const [x, z] = nizamiyeNokta(u, v);
    const [ox, oz] = nizamiyeNokta(u + 4.5, v);
    const [ax, az] = nizamiyeNokta(u - 4.5, v);
    const yOn = yuk(ox, oz), yArka = yuk(ax, az);
    return { u, v, x, z, y: (yOn + yArka) / 2, egim: Math.atan2(yArka - yOn, 9) };
  };

  for (const u of [23, 34, 15, 44]) {
    const [x, z] = nizamiyeNokta(u, v);
    if (
      Math.hypot(x - baslangic.x, z - baslangic.z) > 8.5 &&
      Math.hypot(x - arabaBaslangic.x, z - arabaBaslangic.z) > 9.5 &&
      binadanUzak(x, z, 2.2)
    ) {
      ilk = olustur(u);
      break;
    }
  }

  for (const u of [35.5, 46, 22, 13]) {
    if (ilk && Math.abs(u - ilk.u) < 12.2) continue;
    const [x, z] = nizamiyeNokta(u, v);
    if (
      Math.hypot(x - baslangic.x, z - baslangic.z) > 8.5 &&
      Math.hypot(x - arabaBaslangic.x, z - arabaBaslangic.z) > 9.5 &&
      binadanUzak(x, z, 2.2)
    ) {
      ikinci = olustur(u);
      break;
    }
  }

  return { ilk, ikinci };
}

interface ParkArabaVeri {
  x: number;
  z: number;
  y: number;
  egim: number;
  yatis: number;
  yon: number;
  renk: string;
}

/** PARK_BASLANGIC ile PARK_BITIS arasındaki gerçek araç yolunu takip ederek aynı şerit hizasında paralel park araçları dizer */
function parkArabalariSec(otobusler: OtobusKonum[]): ParkArabaVeri[] {
  const hat = aracYoluHattiBul(PARK_BASLANGIC, PARK_BITIS);
  if (hat.length < 2) return [];

  const kum: number[] = [0];
  for (let i = 1; i < hat.length; i++) {
    kum.push(kum[i - 1] + Math.hypot(hat[i][0] - hat[i - 1][0], hat[i][1] - hat[i - 1][1]));
  }
  const toplam = kum[kum.length - 1];
  if (toplam < 5) return [];

  const hattaNokta = (sHedef: number): Nokta => {
    const s = Math.max(0, Math.min(toplam, sHedef));
    for (let i = 1; i < kum.length; i++) {
      if (s <= kum[i] || i === kum.length - 1) {
        const d = kum[i] - kum[i - 1];
        const t = d > 1e-6 ? (s - kum[i - 1]) / d : 0;
        return [
          hat[i - 1][0] + (hat[i][0] - hat[i - 1][0]) * t,
          hat[i - 1][1] + (hat[i][1] - hat[i - 1][1]) * t,
        ];
      }
    }
    return hat[hat.length - 1];
  };

  const tegetBul = (s: number): [number, number] => {
    const a = hattaNokta(Math.max(0, s - 2.2));
    const b = hattaNokta(Math.min(toplam, s + 2.2));
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const l = Math.hypot(dx, dz) || 1;
    return [dx / l, dz / l];
  };

  const [tx0, tz0] = tegetBul(0);
  const nx0 = -tz0, nz0 = tx0;
  const ofsetBas = (PARK_BASLANGIC[0] - hat[0][0]) * nx0 + (PARK_BASLANGIC[1] - hat[0][1]) * nz0;

  const [tx1, tz1] = tegetBul(toplam);
  const nx1 = -tz1, nz1 = tx1;
  const son = hat[hat.length - 1];
  const ofsetBit = (PARK_BITIS[0] - son[0]) * nx1 + (PARK_BITIS[1] - son[1]) * nz1;

  const seciliOfset =
    Math.sign(ofsetBas) === Math.sign(ofsetBit) && Math.abs(ofsetBit) > 0.35
      ? (ofsetBas + ofsetBit) / 2
      : Math.abs(ofsetBas) > 0.35
        ? ofsetBas
        : 1.75;
  const yanOfset = THREE.MathUtils.clamp(seciliOfset, -2.1, 2.1);

  const basS = 2.4;
  const bitS = toplam - 2.4;
  const adet = Math.max(2, Math.floor((bitS - basS) / PARK_ARALIK) + 1);
  const adim = (bitS - basS) / (adet - 1);

  const sonuc: ParkArabaVeri[] = [];
  for (let i = 0; i < adet; i++) {
    const s = basS + i * adim;
    const [cx, cz] = hattaNokta(s);
    const [tx, tz] = tegetBul(s);
    const nx = -tz, nz = tx;

    const x = cx + nx * yanOfset;
    const z = cz + nz * yanOfset;

    if (
      Math.hypot(x - baslangic.x, z - baslangic.z) < 3.6 ||
      Math.hypot(x - arabaBaslangic.x, z - arabaBaslangic.z) < 4.8 ||
      !binadanUzak(x, z, 1.3)
    ) {
      continue;
    }

    const yon = Math.atan2(tx, tz);
    const sinY = Math.sin(yon), cosY = Math.cos(yon);

    // Nizamiye hizası ve kampüs dışında kalan arabaları atla
    const uMin = Math.min(
      nizamiyeU(x, z),
      nizamiyeU(x + sinY * 2.4, z + cosY * 2.4),
      nizamiyeU(x - sinY * 2.4, z - cosY * 2.4)
    );
    if (uMin < NIZAMIYE_IC_U) continue;

    // İki servis otobüsünün içine veya hemen yakınına denk gelen arabaları atla
    const otobusleCakisiyor = otobusler.some((o) => {
      const cu = nizamiyeU(x, z);
      const cv = nizamiyeV(x, z);
      if (Math.abs(cu - o.u) < 8.2 && Math.abs(cv - o.v) < 3.4) return true;
      for (const [kx, kz] of arabaCokgeni(x, z, yon, 2.5, 1.15)) {
        if (Math.abs(nizamiyeU(kx, kz) - o.u) < 5.8 && Math.abs(nizamiyeV(kx, kz) - o.v) < 2.2) {
          return true;
        }
      }
      return false;
    });
    if (otobusleCakisiyor) continue;

    const on = yuk(x + sinY * 1.6, z + cosY * 1.6);
    const arka = yuk(x - sinY * 1.6, z - cosY * 1.6);
    const sol = yuk(x + cosY * 0.9, z - sinY * 0.9);
    const sag = yuk(x - cosY * 0.9, z + sinY * 0.9);

    sonuc.push({
      x,
      z,
      y: (on + arka + sol + sag) / 4,
      egim: Math.atan2(arka - on, 3.2),
      yatis: Math.atan2(sol - sag, 1.8),
      yon,
      renk: PARK_RENKLERI[(i * 5 + 3) % PARK_RENKLERI.length],
    });
  }
  return sonuc;
}

/** sedan.glb dokusundaki turuncu-kırmızı gövde piksellerini hedef araç rengine çevirir (cam, lastik, far korunur) */
const boyaliDokuOnbellek = new Map<string, THREE.CanvasTexture>();

function arabaDokusuBoya(kaynak: THREE.Texture, hedefHex: string): THREE.Texture {
  const anahtar = `${kaynak.uuid}_${hedefHex}`;
  const hazir = boyaliDokuOnbellek.get(anahtar);
  if (hazir) return hazir;

  const img = kaynak.image as (HTMLImageElement | HTMLCanvasElement | ImageBitmap) & { width?: number; height?: number };
  if (!img || !img.width || !img.height) return kaynak;

  const c = document.createElement('canvas');
  c.width = img.width;
  c.height = img.height;
  const g = c.getContext('2d');
  if (!g) return kaynak;

  g.drawImage(img as CanvasImageSource, 0, 0);
  const veri = g.getImageData(0, 0, c.width, c.height);
  const d = veri.data;

  const hedef = new THREE.Color(hedefHex);
  const tr = hedef.r * 255;
  const tg = hedef.g * 255;
  const tb = hedef.b * 255;

  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], gr = d[i + 1], b = d[i + 2];
    if (r > 120 && r - b > 45 && gr < r * 0.72) {
      const parlaklik = (0.299 * r + 0.587 * gr + 0.114 * b) / 145;
      const k = Math.max(0.58, Math.min(1.22, parlaklik));
      d[i] = Math.min(255, Math.round(tr * k));
      d[i + 1] = Math.min(255, Math.round(tg * k));
      d[i + 2] = Math.min(255, Math.round(tb * k));
    }
  }
  g.putImageData(veri, 0, 0);

  const yeni = new THREE.CanvasTexture(c);
  yeni.colorSpace = THREE.SRGBColorSpace;
  yeni.flipY = kaynak.flipY;
  yeni.wrapS = kaynak.wrapS;
  yeni.wrapT = kaynak.wrapT;
  yeni.needsUpdate = true;
  boyaliDokuOnbellek.set(anahtar, yeni);
  return yeni;
}

let bulvarCarpismaKuruldu = false;

function bulvarGeometrisi(
  otobus2: OtobusKonum | null,
  parkArabalar: ParkArabaVeri[]
) {
  const y = new Yapici();

  const sarmasik = new THREE.Color('#356a2b');
  const sarmasikAcik = new THREE.Color('#4a8336');
  const maziKoyu = new THREE.Color('#5f8a28');
  const maziAcik = new THREE.Color('#80a835');
  const cicek = new THREE.Color('#e3e6dc');
  const cim = new THREE.Color('#4c7b38');
  const bordur = new THREE.Color('#b6b1a5');
  const metalKoyu = new THREE.Color('#2c3238');
  const metalGri = new THREE.Color('#778089');
  const ahsap = new THREE.Color('#7c5233');
  const beyaz = new THREE.Color('#f1f3f5');
  const turuncu = new THREE.Color('#e44f22');
  const panoYesil = new THREE.Color('#1b4738');
  const copYesil = new THREE.Color('#275943');
  const saksi = new THREE.Color('#b47b54');

  const kutu = (u: number, v: number, yv: number, yu: number, y0: number, y1: number, r: THREE.Color, ust?: THREE.Color) => {
    const [x, z] = nizamiyeNokta(u, v);
    y.kutu(x, z, yv, yu, y0, y1, nizamiyeYon, r, ust);
  };

  const carp = !bulvarCarpismaKuruldu;
  const gorunur = { p1: false, p2: false, t30: false, kavsak: false };

  // 1. Kaldırım ile yol arasındaki yeşil çim şerit (yan yol geçişlerinde kesilir)
  for (let u = 27; u <= 75; u += 2.4) {
    const [x, z] = nizamiyeNokta(u, V_CIM_SERIT);
    if (!binadanUzak(x, z, 0.8) || !yolAcikMi(x, z, 3.8, 0)) continue;
    const zy = yuk(x, z);
    kutu(u, V_CIM_SERIT, 0.55, 1.25, zy - 0.16, zy + 0.08, bordur, cim);
  }

  // 2. DMF önü sarmaşıklı istinat duvarı ve çiçekli çalı şeridi
  for (let u = 27.5; u <= 73.5; u += 2.2) {
    const [x, z] = nizamiyeNokta(u, V_DUVAR);
    if (!binadanUzak(x, z, 0.9) || !yolAcikMi(x, z, 4.6, 1.65)) continue;
    const zy = yuk(x, z);
    kutu(u, V_DUVAR - 0.35, 0.46, 1.15, zy - 0.1, zy + 0.72, sarmasik, cicek);
    kutu(u, V_DUVAR + 0.45, 0.48, 1.15, zy - 0.2, zy + 2.55, sarmasik, sarmasikAcik);
    if (carp) {
      carpisma.ekleCokgen(dikdortgen(u - 1.15, u + 1.15, V_DUVAR - 0.86, V_DUVAR + 0.96), zy + 3.0);
    }
  }

  // 3. Sarmaşık duvarı önündeki konik açık yeşil mazı/servi ağaçları
  for (const u of [28.2, 41.2, 51.5, 60.8, 70.5]) {
    const vMazi = V_DUVAR - 0.25;
    const [x, z] = nizamiyeNokta(u, vMazi);
    if (!binadanUzak(x, z, 0.9) || !yolAcikMi(x, z, 4.8, 1.75)) continue;
    const zy = yuk(x, z);
    kutu(u, vMazi, 0.78, 0.78, zy, zy + 1.2, maziKoyu, maziAcik);
    kutu(u, vMazi, 0.62, 0.62, zy + 1.2, zy + 2.35, maziAcik, maziAcik);
    kutu(u, vMazi, 0.44, 0.44, zy + 2.35, zy + 3.25, maziAcik);
    kutu(u, vMazi, 0.24, 0.24, zy + 3.25, zy + 3.9, maziAcik);
    if (carp) {
      carpisma.ekleCokgen(dikdortgen(u - 0.84, u + 0.84, vMazi - 0.84, vMazi + 0.84), zy + 4.0);
      carpisma.ekleDaire(x, z, 0.92);
    }
  }

  // 4. Üst kotta DMF boyunca uzanan beyaz X desenli korkuluklar
  const vKorkuluk = V_DUVAR + 0.75;
  for (let u = 43.5; u <= 73.5; u += 2.0) {
    const [x, z] = nizamiyeNokta(u, vKorkuluk);
    if (!binadanUzak(x, z, 0.8) || !yolAcikMi(x, z, 4.6, 1.65)) continue;
    const zy = yuk(x, z) + 2.55;
    kutu(u - 1.0, vKorkuluk, 0.04, 0.04, zy, zy + 1.05, beyaz);
    kutu(u, vKorkuluk, 0.04, 1.02, zy + 0.98, zy + 1.05, beyaz);
    kutu(u, vKorkuluk, 0.035, 1.02, zy + 0.08, zy + 0.14, beyaz);
    for (let k = -2; k <= 2; k++) {
      const du = k * 0.36;
      const dy1 = 0.56 + k * 0.16;
      const dy2 = 0.56 - k * 0.16;
      kutu(u + du, vKorkuluk, 0.03, 0.14, zy + dy1 - 0.04, zy + dy1 + 0.04, beyaz);
      kutu(u + du, vKorkuluk, 0.03, 0.14, zy + dy2 - 0.04, zy + dy2 + 0.04, beyaz);
    }
  }

  // 5. Kaldırım kenarındaki ferforje banklar ve koyu yeşil çöp kutuları
  const vBank = V_SOL_KALDIRIM + 0.92;
  for (const [u, copVar] of [[33.6, true], [55.2, true], [63.4, false]] as [number, boolean][]) {
    const [x, z] = nizamiyeNokta(u, vBank);
    if (!binadanUzak(x, z, 0.8) || !yolAcikMi(x, z, 4.4, 1.15)) continue;
    const zy = yuk(x, z);
    kutu(u - 0.72, vBank, 0.24, 0.05, zy, zy + 0.44, metalKoyu);
    kutu(u + 0.72, vBank, 0.24, 0.05, zy, zy + 0.44, metalKoyu);
    kutu(u, vBank, 0.26, 0.92, zy + 0.42, zy + 0.5, ahsap);
    kutu(u, vBank + 0.22, 0.05, 0.92, zy + 0.5, zy + 0.92, ahsap);
    if (carp) carpisma.ekleCokgen(dikdortgen(u - 0.95, u + 0.95, vBank - 0.3, vBank + 0.3), zy + 1.0);

    if (copVar) {
      const uCop = u - 2.1;
      const [cx, cz] = nizamiyeNokta(uCop, vBank);
      if (binadanUzak(cx, cz, 0.7) && yolAcikMi(cx, cz, 4.4, 1.15)) {
        const czy = yuk(cx, cz);
        kutu(uCop, vBank, 0.22, 0.22, czy, czy + 0.78, copYesil, metalKoyu);
        if (carp) carpisma.ekleDaire(cx, cz, 0.28);
      }
    }
  }

  // 6. Dikey metal çerçeveli raket duyuru panoları
  for (const [uPano, anahtar] of [[36.2, 'p1'], [68.5, 'p2']] as const) {
    const [x, z] = nizamiyeNokta(uPano, V_CIM_SERIT);
    if (!binadanUzak(x, z, 0.8) || !yolAcikMi(x, z, 4.0, 0.9)) continue;
    gorunur[anahtar] = true;
    const zy = yuk(x, z);
    kutu(uPano, V_CIM_SERIT - 0.58, 0.05, 0.05, zy, zy + 2.55, metalGri);
    kutu(uPano, V_CIM_SERIT + 0.58, 0.05, 0.05, zy, zy + 2.55, metalGri);
    kutu(uPano, V_CIM_SERIT, 0.62, 0.07, zy + 0.58, zy + 2.52, metalKoyu, metalGri);
    if (carp) carpisma.ekleDaire(x, z, 0.65);
  }

  // 7. Yol kenarındaki turuncu esnek dubalar
  const dubaEkle = (u: number, v: number, kontrol = true) => {
    const [x, z] = nizamiyeNokta(u, v);
    if (!binadanUzak(x, z, 0.5)) return;
    if (kontrol && !yolAcikMi(x, z, 3.6, 0.7)) return;
    const zy = yuk(x, z);
    kutu(u, v, 0.09, 0.09, zy, zy + 0.08, metalKoyu);
    kutu(u, v, 0.045, 0.045, zy + 0.08, zy + 0.72, turuncu);
    kutu(u, v, 0.048, 0.048, zy + 0.38, zy + 0.5, beyaz);
    kutu(u, v, 0.048, 0.048, zy + 0.58, zy + 0.66, beyaz);
  };
  for (let u = 15; u <= 38; u += 4.6) dubaEkle(u, -(SERIT_V - 0.15), false);
  for (let u = 45; u <= 76; u += 4.5) dubaEkle(u, V_CIM_SERIT - 0.65, true);

  // 8. Sağ yol kenarındaki "30" hız sınırı tabelası direği ve çiçeklik
  const vSagKenar = -(SERIT_V + 2.85);
  const [tx, tz] = nizamiyeNokta(48.0, vSagKenar);
  if (binadanUzak(tx, tz, 0.6)) {
    gorunur.t30 = true;
    const tzy = yuk(tx, tz);
    kutu(48.0, vSagKenar, 0.04, 0.04, tzy, tzy + 1.65, metalGri);
    const [sx, sz] = nizamiyeNokta(49.5, vSagKenar + 0.35);
    const szy = yuk(sx, sz);
    kutu(49.5, vSagKenar + 0.35, 0.34, 0.52, szy, szy + 0.42, saksi);
    kutu(49.5, vSagKenar + 0.35, 0.38, 0.56, szy + 0.42, szy + 0.68, sarmasikAcik, cicek);
    if (carp) {
      carpisma.ekleDaire(tx, tz, 0.25);
      carpisma.ekleDaire(sx, sz, 0.58);
    }
  }

  // 9. SFL yol ayrımı adası başındaki koyu yeşil kampüs harita panosu
  const kavsakU = 79.2, kavsakV = V_SOL_KALDIRIM - 1.3;
  const [kx, kz] = nizamiyeNokta(kavsakU, kavsakV);
  if (binadanUzak(kx, kz, 1.0) && yolAcikMi(kx, kz, 4.0, 0.9)) {
    gorunur.kavsak = true;
    const kzy = yuk(kx, kz);
    kutu(kavsakU, kavsakV, 0.56, 0.14, kzy, kzy + 2.05, panoYesil);
    dubaEkle(kavsakU - 1.3, kavsakV - 0.65, true);
    dubaEkle(kavsakU - 1.3, kavsakV + 2.4, true);
    if (carp) carpisma.ekleDaire(kx, kz, 0.58);
  }

  // 10. İkinci otobüs ve paralel park araçlarının çarpışmaları
  if (carp) {
    bulvarCarpismaKuruldu = true;
    if (otobus2) {
      carpisma.ekleCokgen(
        dikdortgen(otobus2.u - 5.3, otobus2.u + 5.3, otobus2.v - 1.32, otobus2.v + 1.32),
        otobus2.y + 3.6
      );
    }
    for (const a of parkArabalar) {
      carpisma.ekleCokgen(arabaCokgeni(a.x, a.z, a.yon), a.y + 2.0);
    }
  }

  return { geo: y.bitir(), gorunur };
}

/** Kenney sedan modelini hem dokulu hem düz materyallerde hedef renge boyayarak klonlar */
function ParkArabasi({ veri }: { veri: ParkArabaVeri }) {
  const gltf = useGLTF(arabaYolu);
  const sahne = useMemo(() => {
    const s = gltf.scene.clone(true);
    const hedef = new THREE.Color(veri.renk);
    const donustur = (mat: THREE.Material) => {
      const eski = mat as THREE.MeshStandardMaterial;
      if (eski.map) {
        return new THREE.MeshLambertMaterial({
          map: arabaDokusuBoya(eski.map, veri.renk),
          color: '#ffffff',
        });
      }
      let renk = eski.color ? eski.color.clone() : new THREE.Color('#ffffff');
      const ad = (eski.name || '').toLowerCase();
      const boyaMi =
        ad.includes('paint') ||
        (!(ad.includes('light') || ad.includes('window') || ad.includes('glass') || ad.includes('wheel') || ad.includes('tire')) &&
          renk.r > 0.45 &&
          renk.r - renk.b > 0.18 &&
          renk.g < renk.r * 0.72);
      if (boyaMi) renk = hedef;
      return new THREE.MeshLambertMaterial({ color: renk });
    };

    s.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.castShadow = true;
      m.receiveShadow = true;
      m.material = Array.isArray(m.material) ? m.material.map(donustur) : donustur(m.material);
    });
    return s;
  }, [gltf, veri.renk]);

  return (
    <group position={[veri.x, veri.y, veri.z]} rotation={[veri.egim, veri.yon, veri.yatis, 'YXZ']} scale={ARABA_OLCEK}>
      <primitive object={sahne} />
    </group>
  );
}

/** Otobüs cebindeki ikinci servis otobüsü */
function IkinciServisOtobusu({
  konum,
  yanDoku,
  gece,
}: {
  konum: OtobusKonum;
  yanDoku: THREE.CanvasTexture;
  gece: boolean;
}) {
  return (
    <group position={[konum.x, konum.y, konum.z]} rotation={[konum.egim, nizamiyeYon, 0, 'YXZ']}>
      <mesh position={[0, 1.92, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.52, 2.86, 10.4]} />
        <meshLambertMaterial color="#eef2f6" />
      </mesh>
      <mesh position={[0, 3.44, 0.6]} castShadow>
        <boxGeometry args={[1.65, 0.24, 3.1]} />
        <meshLambertMaterial color="#dce2e8" />
      </mesh>
      <mesh position={[1.27, 1.96, 0]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[10.2, 2.68]} />
        <meshLambertMaterial map={yanDoku} />
      </mesh>
      <mesh position={[-1.27, 1.96, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[10.2, 2.68]} />
        <meshLambertMaterial map={yanDoku} />
      </mesh>
      <mesh position={[0, 2.28, 5.21]}>
        <planeGeometry args={[2.28, 1.48]} />
        <meshLambertMaterial color="#1f2833" />
      </mesh>
      <mesh position={[0, 2.42, -5.21]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[2.16, 1.15]} />
        <meshLambertMaterial color="#1f2833" />
      </mesh>
      {[[-1.22, 3.25], [1.22, 3.25], [-1.22, -3.05], [1.22, -3.05]].map(([tx, tz], i) => (
        <group key={i} position={[tx, 0.52, tz]} rotation={[0, 0, Math.PI / 2]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.52, 0.52, 0.34, 16]} />
            <meshLambertMaterial color="#1f2226" />
          </mesh>
          <mesh>
            <cylinderGeometry args={[0.28, 0.28, 0.36, 12]} />
            <meshLambertMaterial color="#bcc4ce" />
          </mesh>
        </group>
      ))}
      {[-0.92, 0.92].map((lx, i) => (
        <group key={i}>
          <mesh position={[lx, 1.05, 5.22]}>
            <boxGeometry args={[0.32, 0.16, 0.05]} />
            <meshBasicMaterial color={gece ? '#fff3c4' : '#e6ebf0'} toneMapped={!gece} />
          </mesh>
          <mesh position={[lx, 1.08, -5.22]}>
            <boxGeometry args={[0.3, 0.18, 0.05]} />
            <meshBasicMaterial color={gece ? '#d9261c' : '#85221c'} toneMapped={!gece} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

export function GirisBulvari() {
  const gece = useArayuz((s) => s.gece);
  const otobusler = useMemo(() => otobusKonumlari(), []);
  const otobus2 = otobusler.ikinci;
  const parkArabalar = useMemo(
    () => parkArabalariSec([otobusler.ilk, otobusler.ikinci].filter((o): o is OtobusKonum => o !== null)),
    [otobusler]
  );

  const {
    geo,
    gorunur,
    kaldirimGeo,
    seritGeo,
    kaldirimDoku,
    seritDoku,
    hiz30,
    pano1,
    pano2,
    kavsakDoku,
    otobusDoku,
    rogarlar,
  } = useMemo(() => {
    const rogarU = [16, 31, 47, 63];
    const rogarKonum = rogarU.map((u) => {
      const [x, z] = nizamiyeNokta(u, 0.7);
      return [x, yuk(x, z) + 0.035, z] as [number, number, number];
    });
    const kurulu = bulvarGeometrisi(otobus2, parkArabalar);
    return {
      geo: kurulu.geo,
      gorunur: kurulu.gorunur,
      kaldirimGeo: seritGeometrisi(42, 78, V_SOL_KALDIRIM, 1.25, 10.5, 5.4, 0.045, true),
      seritGeo: seritGeometrisi(10, 78, -0.35, 0.24, 10, 2.2, 0.03, false),
      kaldirimDoku: baklavaKaldirimDokusu(),
      seritDoku: kirmiziSeritDokusu(),
      hiz30: hiz30Dokusu(),
      pano1: raketPanoDokusu('KAMPÜS FEST', 'ŞİLE BAHAR ETKİNLİKLERİ', '#38d36b'),
      pano2: raketPanoDokusu('TASARIM 26', 'YIL SONU SERGİSİ · DMF', '#f2994a'),
      kavsakDoku: kavsakHaritaDokusu(),
      otobusDoku: otobusYanDokusu(),
      rogarlar: rogarKonum,
    };
  }, [otobus2, parkArabalar]);

  const ic = [Math.sin(nizamiyeYon), Math.cos(nizamiyeYon)];

  const [p1x, p1z] = nizamiyeNokta(36.2, V_CIM_SERIT);
  const p1y = yuk(p1x, p1z);
  const [p2x, p2z] = nizamiyeNokta(68.5, V_CIM_SERIT);
  const p2y = yuk(p2x, p2z);

  const [t30x, t30z] = nizamiyeNokta(48.0, -(SERIT_V + 2.85));
  const t30y = yuk(t30x, t30z);

  const [kx, kz] = nizamiyeNokta(79.2, V_SOL_KALDIRIM - 1.3);
  const ky = yuk(kx, kz);

  return (
    <group>
      <mesh geometry={geo} castShadow receiveShadow>
        <meshLambertMaterial vertexColors />
      </mesh>

      <mesh geometry={kaldirimGeo} receiveShadow>
        <meshLambertMaterial map={kaldirimDoku} polygonOffset polygonOffsetFactor={-1} />
      </mesh>

      <mesh geometry={seritGeo} receiveShadow>
        <meshLambertMaterial map={seritDoku} polygonOffset polygonOffsetFactor={-2} />
      </mesh>

      {rogarlar.map(([rx, ry, rz], i) => (
        <mesh key={i} position={[rx, ry, rz]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <circleGeometry args={[0.38, 16]} />
          <meshLambertMaterial color="#4e5257" polygonOffset polygonOffsetFactor={-3} />
        </mesh>
      ))}

      {[
        { aktif: gorunur.p1, x: p1x, y: p1y, z: p1z, doku: pano1 },
        { aktif: gorunur.p2, x: p2x, y: p2y, z: p2z, doku: pano2 },
      ].map((p, i) =>
        p.aktif ? (
          <group key={i}>
            <mesh position={[p.x - ic[0] * 0.08, p.y + 1.55, p.z - ic[1] * 0.08]} rotation={[0, nizamiyeYon + Math.PI, 0]}>
              <planeGeometry args={[1.14, 1.82]} />
              {gece ? <meshBasicMaterial map={p.doku} toneMapped={false} /> : <meshLambertMaterial map={p.doku} />}
            </mesh>
            <mesh position={[p.x + ic[0] * 0.08, p.y + 1.55, p.z + ic[1] * 0.08]} rotation={[0, nizamiyeYon, 0]}>
              <planeGeometry args={[1.14, 1.82]} />
              {gece ? <meshBasicMaterial map={p.doku} toneMapped={false} /> : <meshLambertMaterial map={p.doku} />}
            </mesh>
          </group>
        ) : null
      )}

      {gorunur.t30 && (
        <mesh position={[t30x - ic[0] * 0.05, t30y + 1.58, t30z - ic[1] * 0.05]} rotation={[0, nizamiyeYon + Math.PI, 0]}>
          <circleGeometry args={[0.32, 20]} />
          <meshLambertMaterial map={hiz30} side={THREE.DoubleSide} />
        </mesh>
      )}

      {gorunur.kavsak && (
        <>
          <mesh position={[kx - ic[0] * 0.15, ky + 1.18, kz - ic[1] * 0.15]} rotation={[0, nizamiyeYon + Math.PI, 0]}>
            <planeGeometry args={[1.02, 1.38]} />
            <meshLambertMaterial map={kavsakDoku} />
          </mesh>
          <mesh position={[kx + ic[0] * 0.15, ky + 1.18, kz + ic[1] * 0.15]} rotation={[0, nizamiyeYon, 0]}>
            <planeGeometry args={[1.02, 1.38]} />
            <meshLambertMaterial map={kavsakDoku} />
          </mesh>
        </>
      )}

      {otobus2 && <IkinciServisOtobusu konum={otobus2} yanDoku={otobusDoku} gece={gece} />}

      <Suspense fallback={null}>
        {parkArabalar.map((veri, i) => (
          <ParkArabasi key={i} veri={veri} />
        ))}
      </Suspense>
    </group>
  );
}
