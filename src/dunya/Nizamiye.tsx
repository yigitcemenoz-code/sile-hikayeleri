// Nizamiye: referans fotoğraflara uygun kapı, dış orta refüj, baklava desenli kaldırım, sokak mobilyaları ve kampüs servis otobüsü
import { Component, Suspense, useMemo, useRef, useState, type ReactNode } from 'react';
import { useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { arabaBaslangic, baslangic, binadanUzak, kapilar, nizamiye, nizamiyeNokta, nizamiyeYon, SERIT_V, yollar, type Nokta } from '../veri';
import { yuk } from '../arazi';
import { carpisma } from '../oyun/carpisma';
import { Yapici, yaziDokusu } from './geometri';
import { oyun, useArayuz } from '../durum';
import { cepheAtlasi } from './cephe';
import { catiEkle, kiremitDokusu } from './cati';
import { rasgele, yuzYaz, type Kurulum } from './binaYap';

const K = nizamiye.kutu ?? { u0: 0, u1: 9, v0: -10, v1: 10 };
/** Nizamiyenin oturduğu (düzlenmiş) zemin; her şey bu yüksekliğe göre kurulur */
const NY = yuk(nizamiye.x, nizamiye.z) - 0.05;
const dikdortgen = (u0: number, u1: number, v0: number, v1: number): Nokta[] => [
  nizamiyeNokta(u0, v0),
  nizamiyeNokta(u1, v0),
  nizamiyeNokta(u1, v1),
  nizamiyeNokta(u0, v1),
];

/** Herhangi bir (u, v) noktasının NY'ye göre yerel zemin yüksekliği */
const zeminY = (u: number, v: number) => {
  const [x, z] = nizamiyeNokta(u, v);
  return yuk(x, z) - NY;
};

function noktadanParcayaMesafe(px: number, pz: number, ax: number, az: number, bx: number, bz: number) {
  const dx = bx - ax, dz = bz - az;
  const l2 = dx * dx + dz * dz;
  if (l2 < 1e-8) return Math.hypot(px - ax, pz - az);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2));
  return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
}

/** (x, z) noktasının araç yolları ve isteğe bağlı kaldırımlarla çakışmadığını kontrol eder */
function yolAcikMi(x: number, z: number, aracBosluk: number, yayaBosluk = 0): boolean {
  for (const y of yollar) {
    const bosluk = y.tur === 'kaldirim' ? yayaBosluk : aracBosluk;
    if (bosluk <= 0) continue;
    for (let i = 0; i < y.pts.length - 1; i++) {
      const [ax, az] = y.pts[i], [bx, bz] = y.pts[i + 1];
      if (noktadanParcayaMesafe(x, z, ax, az, bx, bz) < bosluk) return false;
    }
  }
  return true;
}

// modeller/nizamiye.glb varsa kodla kurulan kapının yerine kullanılır
const glbHam = import.meta.glob('/modeller/nizamiye.glb', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const GLB = Object.values(glbHam)[0] as string | undefined;

const TABELA_MAVI = '#1f4f95', TABELA_V = SERIT_V + 3.6, YUK = 6.6;
const DIREK_N = 6, DIREK_U = -13, DIREK_V = -(SERIT_V + 5.5);
const REFUG_LAMBA_U = -13.5;
const V_SOL_KALDIRIM = SERIT_V + 5.65;

/** Türk bayrağı dokusu (ölçüler bayrak kanunundaki oranlara göre) */
function bayrakDokusu() {
  const c = document.createElement('canvas');
  c.width = 300; c.height = 200;
  const g = c.getContext('2d')!;
  g.fillStyle = '#e30a17'; g.fillRect(0, 0, 300, 200);
  g.fillStyle = '#fff'; g.beginPath(); g.arc(106.25, 100, 50, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#e30a17'; g.beginPath(); g.arc(118.75, 100, 40, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#fff'; g.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 9.55 : 25, a = Math.PI + (i * Math.PI) / 5;
    g.lineTo(170.83 + Math.cos(a) * r, 100 + Math.sin(a) * r);
  }
  g.closePath(); g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Nizamiye tuğla duvarındaki yuvarlak FMV Işık Üniversitesi logosu */
function isikLogoDokusu() {
  const B = 256;
  const c = document.createElement('canvas');
  c.width = c.height = B;
  const g = c.getContext('2d')!;
  const m = B / 2;

  g.fillStyle = '#d9dde3';
  g.beginPath(); g.arc(m, m, 122, 0, Math.PI * 2); g.fill();

  g.fillStyle = '#1c3e7a';
  g.beginPath(); g.arc(m, m, 112, 0, Math.PI * 2); g.fill();

  g.strokeStyle = '#eef3f9';
  g.lineWidth = 6;
  g.beginPath(); g.arc(m, m, 84, 0, Math.PI * 2); g.stroke();

  g.fillStyle = '#eef3f9';
  g.beginPath(); g.arc(m, m, 74, 0, Math.PI * 2); g.fill();

  g.fillStyle = '#1c3e7a';
  g.beginPath();
  g.moveTo(m - 12, m + 46);
  g.lineTo(m + 12, m + 46);
  g.lineTo(m + 18, m - 4);
  g.lineTo(m - 18, m - 4);
  g.closePath();
  g.fill();

  g.fillStyle = '#d97724';
  g.beginPath();
  g.moveTo(m, m - 52);
  g.quadraticCurveTo(m + 26, m - 22, m + 12, m - 4);
  g.lineTo(m - 12, m - 4);
  g.quadraticCurveTo(m - 26, m - 22, m, m - 52);
  g.fill();

  g.fillStyle = '#ffffff';
  g.font = 'bold 20px sans-serif';
  g.textAlign = 'center';
  g.fillText('FMV · 1885', m, B - 22);

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Dış refüj ucundaki "Park Yasak" trafik levhası */
function parkYasakDokusu() {
  const B = 192;
  const c = document.createElement('canvas');
  c.width = c.height = B;
  const g = c.getContext('2d')!;
  const m = B / 2;

  g.fillStyle = '#ffffff';
  g.beginPath(); g.arc(m, m, 90, 0, Math.PI * 2); g.fill();

  g.fillStyle = '#184fa0';
  g.beginPath(); g.arc(m, m, 74, 0, Math.PI * 2); g.fill();

  g.strokeStyle = '#d62828';
  g.lineWidth = 18;
  g.beginPath(); g.arc(m, m, 76, 0, Math.PI * 2); g.stroke();

  g.fillStyle = '#ffffff';
  g.font = 'bold 78px sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('P', m, m + 4);

  g.strokeStyle = '#d62828';
  g.lineWidth = 15;
  g.beginPath();
  g.moveTo(42, 42);
  g.lineTo(B - 42, B - 42);
  g.stroke();

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Giriş kaldırımı: gri beton taş, kırmızı tuğla kenar şeritleri ve orta baklava tuğla desenleri */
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

/** Giriş çim şeridindeki koyu yeşil kampüs yönlendirme / harita panosu dokusu */
function kampusPanoDokusu() {
  const W = 256, H = 320;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d')!;

  g.fillStyle = '#1f4536';
  g.fillRect(0, 0, W, H);
  g.strokeStyle = '#d7e2db';
  g.lineWidth = 6;
  g.strokeRect(8, 8, W - 16, H - 16);

  g.fillStyle = '#ffffff';
  g.font = 'bold 18px sans-serif';
  g.textAlign = 'center';
  g.fillText('IŞIK ÜNİVERSİTESİ', W / 2, 42);
  g.font = '13px sans-serif';
  g.fillStyle = '#b9d6c8';
  g.fillText('ŞİLE KAMPÜSÜ REHBERİ', W / 2, 64);

  g.fillStyle = '#e8ece7';
  g.fillRect(24, 82, W - 48, 130);
  g.strokeStyle = '#5c7c6d';
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(40, 195); g.lineTo(120, 145); g.lineTo(215, 110);
  g.stroke();
  g.fillStyle = '#a4472f';
  for (const [rx, ry, rw, rh] of [[52, 112, 34, 22], [116, 102, 40, 24], [166, 148, 36, 26], [68, 162, 30, 20]]) {
    g.fillRect(rx, ry, rw, rh);
  }

  g.fillStyle = '#eef5f0';
  g.font = 'bold 12px sans-serif';
  g.textAlign = 'left';
  for (const [i, satir] of ['• LMF / DMF / AMF', '• SFL Yabancı Diller', '• Yurtlar & Spor Sahaları', '• Aşıklar Tepesi'].entries()) {
    g.fillText(satir, 28, 240 + i * 19);
  }

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Park halindeki Işık Üniversitesi servis otobüsü yan cephe dokusu */
function otobusYanDokusu() {
  const W = 1024, H = 340;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d')!;

  g.fillStyle = '#f2f4f7';
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#232c36';
  g.fillRect(16, 16, W - 32, 126);
  g.fillStyle = 'rgba(130, 165, 195, 0.22)';
  g.fillRect(22, 22, W - 44, 52);
  g.fillStyle = '#151a20';
  for (let x = 140; x < W - 40; x += 126) g.fillRect(x, 16, 8, 126);

  g.fillStyle = '#24292f';
  g.fillRect(0, 240, W, 8);
  g.strokeStyle = '#c5ccd4';
  g.lineWidth = 3;
  for (let x = 180; x < W - 180; x += 130) g.strokeRect(x, 152, 124, 155);

  g.fillStyle = '#183a73';
  g.font = 'bold 21px sans-serif';
  g.textAlign = 'right';
  g.fillText('Feyziye', 575, 178);
  g.fillText('Mektepleri', 575, 200);
  g.fillText('Vakfı · 1885', 575, 222);

  g.fillStyle = '#183a73';
  g.beginPath(); g.arc(612, 196, 26, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#ffffff';
  g.beginPath(); g.arc(612, 196, 17, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#183a73';
  g.fillRect(608, 188, 8, 18);
  g.fillStyle = '#d97724';
  g.beginPath(); g.arc(612, 184, 5, 0, Math.PI * 2); g.fill();

  g.fillStyle = '#183a73';
  g.font = 'bold 42px sans-serif';
  g.textAlign = 'left';
  g.fillText('IŞIK ÜNİVERSİTESİ', 648, 204);
  g.font = 'bold 17px sans-serif';
  g.fillStyle = '#2d4f8a';
  g.fillText('www.isikun.edu.tr', 835, 226);

  g.fillStyle = '#e58325';
  for (const x of [110, 380, 680, 910]) g.fillRect(x, 286, 18, 9);

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Giriş sol kaldırımı için arazi eğimini takip eden ve yan yollarda kesilen baklava desenli şerit */
function baklavaKaldirimGeometrisi(uBas: number, uBit: number, vMerkez: number, yariGen: number) {
  const adim = 2.0;
  const n = Math.max(1, Math.round((uBit - uBas) / adim));
  const pos: number[] = [], norm: number[] = [], uv: number[] = [], idx: number[] = [];

  for (let i = 0; i <= n; i++) {
    const u = uBas + ((uBit - uBas) * i) / n;
    const tV = (u - uBas) / 5.4;
    const [lx, lz] = nizamiyeNokta(u, vMerkez - yariGen);
    const [rx, rz] = nizamiyeNokta(u, vMerkez + yariGen);
    const ly = yuk(lx, lz) - NY + 0.045;
    const ry = yuk(rx, rz) - NY + 0.045;

    pos.push(lx, ly, lz, rx, ry, rz);
    norm.push(0, 1, 0, 0, 1, 0);
    uv.push(0, tV, 1, tV);

    if (i > 0) {
      const uOrta = (u + (uBas + ((uBit - uBas) * (i - 1)) / n)) / 2;
      const [mx, mz] = nizamiyeNokta(uOrta, vMerkez);
      if (yolAcikMi(mx, mz, 3.8, 0)) {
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

/** Servis otobüsü için oyuncu ve araba başlangıç noktasıyla çakışmayan güvenli park konumu seçer */
function otobusParkKonumu() {
  const v = -(SERIT_V + 1.55);
  for (const u of [23, 34, 15, 44]) {
    const [x, z] = nizamiyeNokta(u, v);
    const uzakBas = Math.hypot(x - baslangic.x, z - baslangic.z) > 8.5;
    const uzakAraba = Math.hypot(x - arabaBaslangic.x, z - arabaBaslangic.z) > 9.5;
    if (uzakBas && uzakAraba && binadanUzak(x, z, 2.2)) {
      const [ox, oz] = nizamiyeNokta(u + 4.5, v);
      const [ax, az] = nizamiyeNokta(u - 4.5, v);
      const yOn = yuk(ox, oz) - NY;
      const yArka = yuk(ax, az) - NY;
      return {
        u,
        v,
        x,
        z,
        y: (yOn + yArka) / 2,
        egim: Math.atan2(yArka - yOn, 9),
      };
    }
  }
  return null;
}

let carpismaKuruldu = false;
function yapi(kodlaKur: boolean, otobus: ReturnType<typeof otobusParkKonumu>) {
  const y = new Yapici(), D = new Yapici(), C = new Yapici();
  const Kur: Kurulum = { D, C, G: y, S: new Yapici(), atlas: cepheAtlasi(), tabelalar: [], engeller: [] };
  const rnd = rasgele(41), ak = new THREE.Color(1, 1, 1);

  const beton = new THREE.Color('#e4dfd3'), acik = new THREE.Color('#f3efe7'), bant = new THREE.Color('#e6e1d6');
  const cam = new THREE.Color('#2b3b49'), bordur = new THREE.Color('#b9b2a2'), sari = new THREE.Color('#e0a22b');
  const mavi = new THREE.Color(TABELA_MAVI), direkR = new THREE.Color('#d6d6d2');
  const cim = new THREE.Color('#4f7c3c'), cali = new THREE.Color('#3b6a30'), caliAcik = new THREE.Color('#5a8b42');
  const cicek = new THREE.Color('#e3e6dd'), metalKoyu = new THREE.Color('#5f676e'), turuncu = new THREE.Color('#df4d24');
  const beyazMetal = new THREE.Color('#f0f2f4'), panoYesil = new THREE.Color('#1f4536');

  const uO = (K.u0 + K.u1) / 2, uY = (K.u1 - K.u0) / 2, vO = (K.v0 + K.v1) / 2, vY = (K.v1 - K.v0) / 2;
  const kutu = (u: number, v: number, yv: number, yu: number, y0: number, y1: number, r: THREE.Color, ust?: THREE.Color) => {
    const [x, z] = nizamiyeNokta(u, v);
    y.kutu(x, z, yv, yu, y0, y1, nizamiyeYon, r, ust);
  };
  const H = YUK;
  let panoAcik = false;

  if (kodlaKur) {
    // Tek parça basık kırma kiremit çatı, geniş saçak, beyaz kiriş, payandalar ve paratoner direği
    kutu(uO, vO, vY + 0.6, uY + 0.6, H - 0.5, H, acik);
    catiEkle(C, y, dikdortgen(K.u0 - 0.6, K.u1 + 0.6, K.v0 - 0.6, K.v1 + 0.6), H, { bicim: 'kirma', egim: 13, sacak: 1.6, tavan: 2.6, renk: '#c2603b' }, 0.28);
    for (let v = K.v0 - 0.2; v <= K.v1 + 0.21; v += 1.55) {
      for (const u of [K.u0 - 1.35, K.u1 + 1.35]) kutu(u, v, 0.09, 0.8, H - 0.34, H - 0.02, acik);
    }
    kutu(uO, 0, 0.04, 0.04, H + 1.2, H + 7.4, metalKoyu);

    // Orta açıklıkta mavi tabela bandı (iki yüzde)
    kutu(K.u0 + 0.35, 0, TABELA_V, 0.18, H - 1.85, H - 0.5, mavi);
    kutu(K.u1 - 0.35, 0, TABELA_V, 0.18, H - 1.85, H - 0.5, mavi);

    // Yan kanatlar
    for (const [va, vb] of [[K.v0 + 0.4, -(SERIT_V + 4.6)], [SERIT_V + 4.6, K.v1 - 0.4]]) {
      const p = dikdortgen(K.u0 + 0.9, K.u1 - 0.9, va, vb);
      const cx = (p[0][0] + p[2][0]) / 2, cz = (p[0][1] + p[2][1]) / 2;
      for (let i = 0; i < 4; i++) {
        const pa = p[i], pb = p[(i + 1) % 4];
        const mx = (pa[0] + pb[0]) / 2 - cx, mz = (pa[1] + pb[1]) / 2 - cz, u = Math.hypot(mx, mz) || 1;
        yuzYaz(Kur, pa, pb, [mx / u, mz / u], 0, ['cam', 'tugla'], 3.0, ak, rnd);
      }
      kutu(uO, (va + vb) / 2, (vb - va) / 2 + 0.1, uY - 0.8, 3.12, 3.45, acik);
      kutu(uO, (va + vb) / 2, (vb - va) / 2 + 0.1, uY - 0.8, -0.6, 0.32, acik);
      if (!carpismaKuruldu) carpisma.ekleCokgen(p, NY + H);
    }

    // Dış sol kanattaki açık taş kitabe plakası
    const vSolKanat = (SERIT_V + 4.6 + K.v1 - 0.4) / 2;
    kutu(K.u0 + 0.84, vSolKanat, 0.65, 0.04, 4.35, 5.15, beton);

    // Kolonlar
    const kolonV = [K.v0 + 0.9, -(SERIT_V + 4.1), SERIT_V + 4.1, K.v1 - 0.9];
    const kolonlar: Nokta[] = [];
    for (const v of kolonV) {
      for (const u of [K.u0 + 0.6, K.u1 - 0.6]) {
        kutu(u, v, 0.42, 0.42, -0.6, H - 0.5, acik);
        kolonlar.push(nizamiyeNokta(u, v));
      }
    }

    // Orta ada + beyaz saçaklı güvenlik kulübesi ve çalılar
    kutu(uO, 0, 0.92, uY - 0.3, 0, 0.24, bordur);
    kutu(uO + 0.55, 0, 0.78, 1.55, 0.24, 2.95, acik, beton);
    kutu(uO + 0.55, 0, 0.81, 1.58, 1.25, 2.35, cam);
    kutu(uO + 0.55, 0, 0.8, 1.57, 0.24, 1.22, acik);
    kutu(uO + 0.55, 0, 1.12, 1.92, 2.95, 3.16, acik);
    kutu(uO + 0.55, 0, 1.05, 1.85, 3.16, 3.28, bant);
    for (const [cu, cv, r, h] of [[K.u1 - 0.7, 0.35, 0.48, 0.88], [K.u1 - 0.7, -0.35, 0.44, 0.78], [K.u0 + 2.2, 0, 0.46, 0.82]]) {
      kutu(cu, cv, r, r, 0.24, 0.24 + h, cali, caliAcik);
    }

    for (const sg of [-1, 1]) kutu(uO, sg * (SERIT_V + 4.1), 0.5, uY - 0.4, 0, 0.2, bordur);

    // Bayrak direkleri
    for (let i = 0; i < DIREK_N; i++) {
      const zy = zeminY(DIREK_U - i * 3.2, DIREK_V);
      kutu(DIREK_U - i * 3.2, DIREK_V, 0.07, 0.07, zy - 0.2, zy + 9.2, direkR);
      if (!carpismaKuruldu) {
        const [dx, dz] = nizamiyeNokta(DIREK_U - i * 3.2, DIREK_V);
        carpisma.ekleDaire(dx, dz, 0.25);
      }
    }

    // Bariyer direkleri
    for (const s of [-1, 1]) kutu(K.u0 + 1.4, s * 1.0, 0.2, 0.2, 0.24, 1.25, sari);

    // ===== DIŞ ORTA REFÜJ, ÇİFT KOLLU SOKAK LAMBASI VE ÇİT (u < 0) =====
    for (let u = -2.0; u >= -20.5; u -= 2.2) {
      const zy = zeminY(u, 0);
      kutu(u, 0, 1.05, 1.15, zy - 0.25, zy + 0.18, bordur, cim);
    }
    // Refüj üstündeki çalı kümeleri (fiziksel çarpışmalı)
    for (const [cu, cv, gen, yukC] of [
      [-3.5, 0.25, 0.58, 0.72],
      [-5.2, -0.25, 0.62, 0.78],
      [-8.8, 0.2, 0.55, 0.68],
      [-11.2, -0.28, 0.64, 0.82],
      [-16.4, 0.26, 0.56, 0.74],
      [-18.5, -0.22, 0.5, 0.64],
    ]) {
      const zy = zeminY(cu, cv);
      kutu(cu, cv, gen, gen, zy + 0.16, zy + 0.16 + yukC, cali, caliAcik);
      if (!carpismaKuruldu) {
        const [cx, cz] = nizamiyeNokta(cu, cv);
        carpisma.ekleDaire(cx, cz, gen + 0.12);
      }
    }

    // Orta refüjdeki çift kollu uzun sokak lambası direği
    const lambaZy = zeminY(REFUG_LAMBA_U, 0);
    kutu(REFUG_LAMBA_U, 0, 0.14, 0.14, lambaZy - 0.2, lambaZy + 0.55, beton);
    kutu(REFUG_LAMBA_U, 0, 0.08, 0.08, lambaZy + 0.55, lambaZy + 8.6, metalKoyu);
    kutu(REFUG_LAMBA_U, 0, 1.55, 0.07, lambaZy + 8.5, lambaZy + 8.68, metalKoyu);
    for (const yan of [-1, 1]) {
      kutu(REFUG_LAMBA_U, yan * 1.48, 0.28, 0.16, lambaZy + 8.42, lambaZy + 8.62, direkR);
    }
    if (!carpismaKuruldu) {
      const [lx, lz] = nizamiyeNokta(REFUG_LAMBA_U, 0);
      carpisma.ekleDaire(lx, lz, 0.24);
    }

    // Refüj ucundaki turuncu-beyaz trafik dubası ve Park Yasak levha ayağı
    const dubaZy = zeminY(-21.2, 0.15);
    kutu(-21.2, 0.15, 0.12, 0.12, dubaZy, dubaZy + 0.14, metalKoyu);
    kutu(-21.2, 0.15, 0.055, 0.055, dubaZy + 0.14, dubaZy + 1.15, turuncu);
    kutu(-21.2, 0.15, 0.06, 0.06, dubaZy + 0.45, dubaZy + 0.62, beyazMetal);
    kutu(-21.2, 0.15, 0.06, 0.06, dubaZy + 0.8, dubaZy + 0.96, beyazMetal);

    const koniZy = zeminY(-22.8, -0.18);
    kutu(-22.8, -0.18, 0.22, 0.22, koniZy, koniZy + 0.18, turuncu);
    kutu(-22.8, -0.18, 0.12, 0.12, koniZy + 0.18, koniZy + 0.56, turuncu);
    kutu(-22.8, -0.18, 0.035, 0.035, koniZy + 0.56, koniZy + 1.1, metalKoyu);

    // Dış sağ yol kenarındaki budanmış yeşil çit şeridi (fiziksel çarpışmalı)
    for (let u = -3.0; u >= -25.0; u -= 2.2) {
      const vCit = -(SERIT_V + 4.9);
      const [cx, cz] = nizamiyeNokta(u, vCit);
      if (!yolAcikMi(cx, cz, 4.0, 1.3)) continue;
      const zy = yuk(cx, cz) - NY;
      kutu(u, vCit, 0.48, 1.15, zy - 0.15, zy + 0.82, cali, caliAcik);
      if (!carpismaKuruldu) {
        carpisma.ekleCokgen(dikdortgen(u - 1.15, u + 1.15, vCit - 0.52, vCit + 0.52), NY + zy + 1.2);
      }
    }

    // ===== İÇ GİRİŞ BULVARI: ÇİÇEKLİ ÇALI ŞERİDİ, BİSİKLET PARKI VE KAMPÜS PANOSU (u > 9) =====
    for (let u = 11.5; u <= 24.5; u += 2.1) {
      const vCali = V_SOL_KALDIRIM + 1.85;
      const [cx, cz] = nizamiyeNokta(u, vCali);
      if (!binadanUzak(cx, cz, 0.9) || !yolAcikMi(cx, cz, 4.6, 1.65)) continue;
      const zy = yuk(cx, cz) - NY;
      kutu(u, vCali, 0.68, 1.1, zy - 0.15, zy + 0.95, cali, cicek);
      if (!carpismaKuruldu) {
        carpisma.ekleCokgen(dikdortgen(u - 1.12, u + 1.12, vCali - 0.72, vCali + 0.72), NY + zy + 1.4);
      }
    }

    // Beyaz metal bisiklet park demirleri (kaldırım kenarı, yol açık kontrolüyle)
    const bisU = 19.2, bisV = V_SOL_KALDIRIM - 0.85;
    const [bisX, bisZ] = nizamiyeNokta(bisU, bisV);
    if (binadanUzak(bisX, bisZ, 0.8) && yolAcikMi(bisX, bisZ, 4.2, 0.9)) {
      const bisZy = yuk(bisX, bisZ) - NY;
      kutu(bisU, bisV, 0.42, 2.2, bisZy, bisZy + 0.07, beyazMetal);
      for (let i = -3; i <= 3; i++) {
        const hu = bisU + i * 0.6;
        const hzy = zeminY(hu, bisV);
        kutu(hu, bisV - 0.26, 0.035, 0.035, hzy + 0.05, hzy + 0.72, beyazMetal);
        kutu(hu, bisV + 0.26, 0.035, 0.035, hzy + 0.05, hzy + 0.72, beyazMetal);
        kutu(hu, bisV, 0.29, 0.035, hzy + 0.68, hzy + 0.75, beyazMetal);
      }
      if (!carpismaKuruldu) {
        carpisma.ekleCokgen(dikdortgen(bisU - 2.25, bisU + 2.25, bisV - 0.48, bisV + 0.48), NY + bisZy + 1.2);
      }
    }

    // Koyu yeşil kampüs rehber / yönlendirme panosu (çim bordür üzerinde, yol açık kontrolüyle)
    const panoU = 23.2, panoV = V_SOL_KALDIRIM - 1.35;
    const [px, pz] = nizamiyeNokta(panoU, panoV);
    if (binadanUzak(px, pz, 0.8) && yolAcikMi(px, pz, 4.2, 0.9)) {
      panoAcik = true;
      const panoZy = yuk(px, pz) - NY;
      kutu(panoU, panoV - 0.46, 0.04, 0.04, panoZy - 0.15, panoZy + 2.15, metalKoyu);
      kutu(panoU, panoV + 0.46, 0.04, 0.04, panoZy - 0.15, panoZy + 2.15, metalKoyu);
      kutu(panoU, panoV, 0.52, 0.06, panoZy + 0.78, panoZy + 2.12, panoYesil);
      if (!carpismaKuruldu) {
        carpisma.ekleDaire(px, pz, 0.55);
      }
    }

    // Nizamiye çarpışmaları + servis otobüsü çarpışması
    if (!carpismaKuruldu) {
      carpismaKuruldu = true;
      carpisma.ekleCokgen(dikdortgen(K.u0 + 0.4, K.u1 - 0.4, -0.92, 0.92), NY + 3.3);
      for (const [x, z] of kolonlar) carpisma.ekleDaire(x, z, 0.62);
      if (otobus) {
        carpisma.ekleCokgen(dikdortgen(otobus.u - 5.3, otobus.u + 5.3, otobus.v - 1.32, otobus.v + 1.32), NY + otobus.y + 3.6);
      }
    }
  }

  // Diğer kapılar: iki direk + açık kanatlar
  const direk = new THREE.Color('#6f6a62'), kanat = new THREE.Color('#3f4a45');
  for (const g of kapilar) {
    if (g.no === nizamiye.no) continue;
    const aci = Math.atan2(g.ic[0], g.ic[1]);
    for (const s of [-1, 1]) {
      const px = g.x + g.ic[1] * s * 4.3, pz = g.z - g.ic[0] * s * 4.3;
      const gy = yuk(g.x, g.z) - NY;
      y.kutu(px, pz, 0.3, 0.3, gy - 1.5, gy + 2.7, aci, direk);
      y.kutu(px + g.ic[0] * 1.7 + g.ic[1] * s * 0.5, pz + g.ic[1] * 1.7 - g.ic[0] * s * 0.5, 0.06, 1.75, gy + 0.25, gy + 2.1, aci + s * 0.28, kanat);
      carpisma.ekleDaire(px, pz, 0.45);
    }
  }
  return { govde: y.bitir(), duvar: D.bitir(), cati: C.bitir(), panoAcik };
}

function Kol({ yan }: { yan: 1 | -1 }) {
  const kol = useRef<THREE.Group>(null);
  const [px, pz] = nizamiyeNokta(K.u0 + 1.4, yan * 1.0);
  const aci = useRef(0);
  useFrame((_, dt) => {
    const o = oyun.arabada ? oyun.araba : oyun.oyuncu;
    const yakin = Math.hypot(o.x - nizamiye.x, o.z - nizamiye.z) < 17;
    const hedef = yakin ? 1.38 : 0;
    aci.current += (hedef - aci.current) * Math.min(1, dt * 3.2);
    if (kol.current) kol.current.rotation.z = yan * aci.current;
  });
  const uz = SERIT_V + 3.2, N = 6;
  return (
    <group position={[px, 1.12, pz]} rotation={[0, nizamiyeYon, 0]}>
      <group ref={kol}>
        {Array.from({ length: N }, (_, i) => (
          <mesh key={i} position={[yan * ((i + 0.5) * (uz / N)), 0, 0]} castShadow>
            <boxGeometry args={[uz / N, 0.16, 0.1]} />
            <meshLambertMaterial color={i % 2 ? '#f1ece0' : '#cf3d2a'} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

/** Park halindeki 3B Işık Üniversitesi kampüs servis otobüsü */
function ServisOtobusu({
  konum,
  yanDoku,
  gece,
}: {
  konum: NonNullable<ReturnType<typeof otobusParkKonumu>>;
  yanDoku: THREE.CanvasTexture;
  gece: boolean;
}) {
  return (
    <group position={[konum.x, konum.y, konum.z]} rotation={[konum.egim, nizamiyeYon, 0, 'YXZ']}>
      <mesh position={[0, 1.92, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.52, 2.86, 10.4]} />
        <meshLambertMaterial color="#f1f3f6" />
      </mesh>
      <mesh position={[0, 3.44, 0.6]} castShadow>
        <boxGeometry args={[1.65, 0.24, 3.1]} />
        <meshLambertMaterial color="#dfe4ea" />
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
      <mesh position={[0, 0.72, 5.22]} castShadow>
        <boxGeometry args={[2.54, 0.42, 0.12]} />
        <meshLambertMaterial color="#d8dde3" />
      </mesh>
      <mesh position={[0, 0.72, -5.22]} castShadow>
        <boxGeometry args={[2.54, 0.42, 0.12]} />
        <meshLambertMaterial color="#d8dde3" />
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

/** Model yüklenemezse oyunu bozmadan kodla kurulan kapıya döner */
class HataSiniri extends Component<{ children: ReactNode; hata: () => void }, { hata: boolean }> {
  state = { hata: false };
  static getDerivedStateFromError() { return { hata: true }; }
  componentDidCatch() { this.props.hata(); }
  render() { return this.state.hata ? null : this.props.children; }
}

function NizamiyeModeli({ url }: { url: string }) {
  const gltf = useGLTF(url);
  const nesne = useMemo(() => {
    const s = gltf.scene.clone(true);
    s.traverse((o) => { o.castShadow = true; o.receiveShadow = true; });
    const kutu = new THREE.Box3().setFromObject(s);
    const boyut = kutu.getSize(new THREE.Vector3()), merkez = kutu.getCenter(new THREE.Vector3());
    s.position.set(-merkez.x, -kutu.min.y, -merkez.z);
    const sar = new THREE.Group();
    sar.add(s);
    sar.scale.setScalar(12 / Math.max(boyut.x, boyut.z, 0.001));
    if (boyut.z > boyut.x) sar.rotation.y = Math.PI / 2;
    return sar;
  }, [gltf]);
  const [x, z] = nizamiyeNokta((K.u0 + K.u1) / 2, 0);
  return (
    <group position={[x, 0, z]} rotation={[0, nizamiyeYon, 0]}>
      <primitive object={nesne} />
    </group>
  );
}

export function Nizamiye() {
  const [glbHata, setGlbHata] = useState(false);
  const model = GLB && !glbHata ? GLB : undefined;
  const otobus = useMemo(() => otobusParkKonumu(), []);
  const geo = useMemo(() => yapi(!model, otobus), [model, otobus]);

  const tabela = useMemo(() => yaziDokusu('I Ş I K   Ü N İ V E R S İ T E S İ', { renk: '#ffffff' }), []);
  const bayrak = useMemo(bayrakDokusu, []);
  const isikLogo = useMemo(isikLogoDokusu, []);
  const parkYasak = useMemo(parkYasakDokusu, []);
  const kaldirimDoku = useMemo(baklavaKaldirimDokusu, []);
  const panoDoku = useMemo(kampusPanoDokusu, []);
  const otobusDoku = useMemo(otobusYanDokusu, []);
  const kaldirimGeo = useMemo(() => baklavaKaldirimGeometrisi(10.5, 42, V_SOL_KALDIRIM, 1.25), []);

  const gece = useArayuz((st) => st.gece);
  const mat = useMemo(() => {
    const at = cepheAtlasi();
    return {
      duvar: new THREE.MeshLambertMaterial({ map: at.gunduz, vertexColors: true, emissiveMap: at.gece, emissive: new THREE.Color('#000') }),
      cati: new THREE.MeshLambertMaterial({ map: kiremitDokusu(), vertexColors: true }),
    };
  }, []);
  mat.duvar.emissive.set(gece ? '#ffd9a0' : '#000000');
  mat.duvar.emissiveIntensity = gece ? 1.6 : 0;

  const [ox, oz] = nizamiyeNokta(K.u0 + 0.15, 0);
  const [ax, az] = nizamiyeNokta(K.u1 - 0.15, 0);
  const yaziYuk = 0.92, tabelaY = YUK - 1.175, yaziGen = Math.min(yaziYuk * tabela.oran, TABELA_V * 2 - 1);
  const ic = [Math.sin(nizamiyeYon), Math.cos(nizamiyeYon)];

  const [bx, bz] = nizamiyeNokta(DIREK_U + 1.32, DIREK_V);
  const bayrakZy = zeminY(DIREK_U, DIREK_V);

  const vSagKanat = (K.v0 + 0.4 - (SERIT_V + 4.6)) / 2;
  const vSolKanat = (SERIT_V + 4.6 + K.v1 - 0.4) / 2;
  const [disLogoX, disLogoZ] = nizamiyeNokta(K.u0 + 0.84, vSagKanat);
  const [icLogoX, icLogoZ] = nizamiyeNokta(K.u1 - 0.84, vSolKanat);

  const [lambaX, lambaZ] = nizamiyeNokta(REFUG_LAMBA_U, 0);
  const lambaZy = zeminY(REFUG_LAMBA_U, 0);
  const [koniX, koniZ] = nizamiyeNokta(-22.8, -0.18);
  const koniZy = zeminY(-22.8, -0.18);

  const panoU = 23.2, panoV = V_SOL_KALDIRIM - 1.35;
  const [panoX, panoZ] = nizamiyeNokta(panoU, panoV);
  const panoZy = zeminY(panoU, panoV);

  const [kapiOrtaX, kapiOrtaZ] = nizamiyeNokta((K.u0 + K.u1) / 2, 0);

  return (
    <group position={[0, NY, 0]}>
      <mesh geometry={geo.govde} castShadow receiveShadow>
        <meshLambertMaterial vertexColors />
      </mesh>
      <mesh geometry={geo.duvar} material={mat.duvar} castShadow receiveShadow />
      <mesh geometry={geo.cati} material={mat.cati} castShadow receiveShadow />

      {model && (
        <HataSiniri hata={() => setGlbHata(true)}>
          <Suspense fallback={null}>
            <NizamiyeModeli url={model} />
          </Suspense>
        </HataSiniri>
      )}

      {!model && (
        <>
          {[0, 1, 2, 3, 4].map((i) => (
            <group key={i}>
              <mesh position={[ox - ic[0] * i * 0.016, tabelaY, oz - ic[1] * i * 0.016]} rotation={[0, nizamiyeYon + Math.PI, 0]}>
                <planeGeometry args={[yaziGen, yaziGen / tabela.oran]} />
                <meshBasicMaterial map={tabela.doku} transparent alphaTest={0.5} color={i === 4 ? '#ffffff' : '#aeb9c8'} toneMapped={false} />
              </mesh>
              <mesh position={[ax + ic[0] * i * 0.016, tabelaY, az + ic[1] * i * 0.016]} rotation={[0, nizamiyeYon, 0]}>
                <planeGeometry args={[yaziGen, yaziGen / tabela.oran]} />
                <meshBasicMaterial map={tabela.doku} transparent alphaTest={0.5} color={i === 4 ? '#ffffff' : '#aeb9c8'} toneMapped={false} />
              </mesh>
            </group>
          ))}

          <mesh position={[disLogoX, 4.75, disLogoZ]} rotation={[0, nizamiyeYon + Math.PI, 0]}>
            <circleGeometry args={[0.58, 24]} />
            <meshLambertMaterial map={isikLogo} />
          </mesh>
          <mesh position={[icLogoX, 4.75, icLogoZ]} rotation={[0, nizamiyeYon, 0]}>
            <circleGeometry args={[0.58, 24]} />
            <meshLambertMaterial map={isikLogo} />
          </mesh>

          <mesh position={[koniX, koniZy + 1.18, koniZ]} rotation={[0, nizamiyeYon + Math.PI, 0]}>
            <circleGeometry args={[0.25, 20]} />
            <meshLambertMaterial map={parkYasak} side={THREE.DoubleSide} />
          </mesh>

          <mesh geometry={kaldirimGeo} receiveShadow>
            <meshLambertMaterial map={kaldirimDoku} polygonOffset polygonOffsetFactor={-1} />
          </mesh>

          {geo.panoAcik && (
            <>
              <mesh position={[panoX - ic[0] * 0.07, panoZy + 1.45, panoZ - ic[1] * 0.07]} rotation={[0, nizamiyeYon + Math.PI, 0]}>
                <planeGeometry args={[0.96, 1.24]} />
                <meshLambertMaterial map={panoDoku} />
              </mesh>
              <mesh position={[panoX + ic[0] * 0.07, panoZy + 1.45, panoZ + ic[1] * 0.07]} rotation={[0, nizamiyeYon, 0]}>
                <planeGeometry args={[0.96, 1.24]} />
                <meshLambertMaterial map={panoDoku} />
              </mesh>
            </>
          )}

          {otobus && <ServisOtobusu konum={otobus} yanDoku={otobusDoku} gece={gece} />}

          {gece && (
            <>
              <pointLight position={[kapiOrtaX, YUK - 0.9, kapiOrtaZ]} color="#ffe6bd" intensity={26} distance={24} decay={1.5} />
              <pointLight position={[lambaX, lambaZy + 8.1, lambaZ]} color="#ffefc8" intensity={34} distance={34} decay={1.5} />
              {[-1, 1].map((yan) => {
                const [lx, lz] = nizamiyeNokta(REFUG_LAMBA_U, yan * 1.48);
                return (
                  <mesh key={yan} position={[lx, lambaZy + 8.38, lz]}>
                    <boxGeometry args={[0.42, 0.08, 0.22]} />
                    <meshBasicMaterial color="#fff6d8" toneMapped={false} />
                  </mesh>
                );
              })}
            </>
          )}

          <Kol yan={1} />
          <Kol yan={-1} />
        </>
      )}

      <group position={[bx, bayrakZy + 7.9, bz]} rotation={[0, nizamiyeYon, 0]}>
        <mesh rotation={[0, -Math.PI / 2, 0]}>
          <planeGeometry args={[2.5, 1.667]} />
          <meshBasicMaterial map={bayrak} side={THREE.DoubleSide} toneMapped={false} />
        </mesh>
      </group>
    </group>
  );
}
