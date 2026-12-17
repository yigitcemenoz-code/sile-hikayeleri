// Tek oyun döngüsü: girdi -> oyuncu / araba -> kamera
import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { oyun, useArayuz } from '../durum';
import { carpisma } from './carpisma';
import { basildi, fare, girdiKur, tus } from './girdi';
import { arabaBaslangic, baslangic, SINIR } from '../veri';
import { adimSesi, kapiSesi, kornaSesi, motorGuncelle } from './ses';
import { DENIZ_Y, yerY, yuk } from '../arazi';
import { enYakinBank, type BankOturma } from '../dunya/AsiklarTepesi';
import { topGecis } from '../dunya/Toplar';

let adimMesafe = 0;
let aktifBank: BankOturma | null = null;
let manzaraKameraT = 0;

const YURU = 3.7, KOS = 7.8, ZIPLA = 7.2, YERCEKIMI = 21;
const R_OYUNCU = 0.42, R_YAYA = 0.42, R_ARABA = 1.15;
const tmp = { x: 0, z: 0 };
const aciFark = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const yaklas = (a: number, b: number, t: number) => a + (b - a) * Math.min(1, t);

function bankGecis(): boolean {
  const o = oyun.oyuncu;
  if (oyun.arabada) return false;
  if (!oyun.oturuyor) {
    const bank = enYakinBank(o.x, o.z);
    if (!bank || !o.yerde) return false;
    aktifBank = bank;
    oyun.oturuyor = true;
    manzaraKameraT = 1.2;
    o.x = bank.x;
    o.z = bank.z;
    o.zy = bank.cy;
    o.y = 0.22;
    o.vy = 0;
    o.hiz = 0;
    o.yerde = true;
    o.yon = bank.yon;
    o.anim = 'sit';
    o.animHiz = 1;
    o.gorunur = true;
    useArayuz.getState().ayarla({ oturuyor: true, bankYakin: false });
    return true;
  }
  if (aktifBank) {
    o.x = aktifBank.x + Math.sin(aktifBank.yon) * 0.85;
    o.z = aktifBank.z + Math.cos(aktifBank.yon) * 0.85;
  }
  o.y = 0;
  o.zy = yuk(o.x, o.z);
  o.vy = 0;
  o.yerde = true;
  o.anim = 'idle';
  oyun.oturuyor = false;
  aktifBank = null;
  manzaraKameraT = 0;
  useArayuz.getState().ayarla({ oturuyor: false });
  return true;
}

function oyuncuGuncelle(dt: number) {
  const o = oyun.oyuncu, k = oyun.kamera;
  if (oyun.oturuyor) {
    if (basildi('Space')) {
      bankGecis();
      return;
    }
    o.hiz = 0;
    o.anim = 'sit';
    o.animHiz = 1;
    return;
  }

  const ileri = (tus('KeyW', 'ArrowUp') ? 1 : 0) - (tus('KeyS', 'ArrowDown') ? 1 : 0);
  const yan = (tus('KeyD', 'ArrowRight') ? 1 : 0) - (tus('KeyA', 'ArrowLeft') ? 1 : 0);
  const s = Math.sin(k.yaw), c = Math.cos(k.yaw);
  let mx = s * ileri - c * yan, mz = c * ileri + s * yan;
  const mu = Math.hypot(mx, mz);
  const hedefHiz = mu > 0 ? (tus('ShiftLeft', 'ShiftRight') ? KOS : YURU) : 0;
  o.hiz = yaklas(o.hiz, hedefHiz, dt * (hedefHiz > o.hiz ? 9 : 12));
  if (mu > 0) {
    mx /= mu; mz /= mu;
    o.yon += aciFark(o.yon, Math.atan2(mx, mz)) * Math.min(1, dt * 13);
  } else { mx = Math.sin(o.yon); mz = Math.cos(o.yon); }
  const ex = o.x, ez = o.z;
  let nx = o.x + mx * o.hiz * dt, nz = o.z + mz * o.hiz * dt;
  carpisma.coz(nx, nz, R_OYUNCU, tmp);
  nx = tmp.x; nz = tmp.z;

  // Konuşan ve yürüyen öğrencilerin içinden geçmeyi engelle
  const yayalar = (oyun as unknown as { yayalar?: { x: number; y: number; zy?: number; z: number; gorunur: boolean }[] }).yayalar;
  if (yayalar) {
    const rr = R_OYUNCU + R_YAYA;
    for (const y of yayalar) {
      if (!y.gorunur) continue;
      if (Math.abs((y.zy ?? 0) + y.y - (o.zy + o.y)) > 1.5) continue;
      const dx = nx - y.x, dz = nz - y.z;
      const d = Math.hypot(dx, dz);
      if (d < rr) {
        if (d > 1e-5) { nx += (dx / d) * (rr - d); nz += (dz / d) * (rr - d); }
        else { nx += rr; }
      }
    }
  }

  // Yürürken park halindeki arabanın içinden geçmeyi engelle
  if (!oyun.arabada) {
    const a = oyun.araba, sa = Math.sin(a.yon), ca = Math.cos(a.yon);
    const rrA = R_OYUNCU + R_ARABA;
    for (const of of [1.35, 0, -1.35]) {
      const ax = a.x + sa * of, az = a.z + ca * of;
      const dx = nx - ax, dz = nz - az, d = Math.hypot(dx, dz);
      if (d < rrA && d > 1e-5) { nx += (dx / d) * (rrA - d); nz += (dz / d) * (rrA - d); }
    }
  }

  carpisma.coz(nx, nz, R_OYUNCU, tmp);
  nx = tmp.x; nz = tmp.z;

  if (carpisma.icindeMi(nx, nz) || yerY(nx, nz) < DENIZ_Y + 0.25 || yuk(nx, nz) - (o.zy + o.y) > 0.85) { nx = ex; nz = ez; }
  const L = SINIR - 15;
  o.x = Math.max(-L, Math.min(L, nx)); o.z = Math.max(-L, Math.min(L, nz));
  const zemin = yuk(o.x, o.z);
  if (zemin < o.zy - 0.3) { o.y += o.zy - zemin; if (o.yerde && o.zy - zemin > 0.45) { o.yerde = false; o.vy = Math.min(o.vy, 0); } }
  else if (zemin > o.zy && o.y > 0) o.y = Math.max(0, o.y - (zemin - o.zy));
  o.zy = zemin;
  if (o.yerde && basildi('Space')) { o.vy = ZIPLA; o.yerde = false; }
  if (!o.yerde) {
    o.vy -= YERCEKIMI * dt; o.y += o.vy * dt;
    if (o.y <= 0) { o.y = 0; o.vy = 0; o.yerde = true; }
  } else if (o.y > 0) o.y = Math.max(0, o.y - dt * 4);
  if (o.yerde && o.hiz > 0.5) {
    adimMesafe += o.hiz * dt;
    const adim = o.hiz > 5.2 ? 1.75 : 1.05;
    if (adimMesafe > adim) { adimMesafe = 0; adimSesi(o.hiz > 5.2); }
  }
  o.anim = !o.yerde ? (o.vy > 0 ? 'jump' : 'fall') : o.hiz > 5.2 ? 'sprint' : o.hiz > 0.4 ? 'walk' : 'idle';
  o.animHiz = o.anim === 'walk' ? 1.25 : o.anim === 'sprint' ? 1.2 : 1;
}

function arabaGuncelle(dt: number) {
  const a = oyun.araba;
  const gaz = (tus('KeyW', 'ArrowUp') ? 1 : 0) - (tus('KeyS', 'ArrowDown') ? 1 : 0);
  const yan = (tus('KeyD', 'ArrowRight') ? 1 : 0) - (tus('KeyA', 'ArrowLeft') ? 1 : 0);
  const MAKS = 23, GERI = -7;
  if (gaz > 0) a.hiz += (a.hiz < 0 ? 22 : 10 * (1 - a.hiz / (MAKS * 1.15))) * dt;
  else if (gaz < 0) a.hiz -= (a.hiz > 0.3 ? 24 : 7) * dt;
  else a.hiz -= Math.sign(a.hiz) * Math.min(Math.abs(a.hiz), 3.2 * dt);
  if (tus('Space')) a.hiz -= Math.sign(a.hiz) * Math.min(Math.abs(a.hiz), 26 * dt);
  a.hiz = Math.max(GERI, Math.min(MAKS, a.hiz));
  const maksDir = THREE.MathUtils.lerp(0.62, 0.16, Math.min(1, Math.abs(a.hiz) / MAKS));
  a.direksiyon = yaklas(a.direksiyon, yan * maksDir, dt * 7);
  const ADIM = 3;
  for (let i = 0; i < ADIM; i++) {
    const h = dt / ADIM;
    a.yon -= ((a.direksiyon * a.hiz) / 2.9) * h;
    const ex = a.x, ez = a.z;
    const s = Math.sin(a.yon), c = Math.cos(a.yon);
    a.x += s * a.hiz * h; a.z += c * a.hiz * h;
    let carpti = false;
    for (const of of [1.35, 0, -1.35]) {
      const px = a.x + s * of, pz = a.z + c * of;
      if (carpisma.coz(px, pz, R_ARABA, tmp)) { a.x += tmp.x - px; a.z += tmp.z - pz; carpti = true; }
    }
    if (carpisma.icindeMi(a.x, a.z) || yerY(a.x, a.z) < DENIZ_Y + 0.25) { a.x = ex; a.z = ez; a.hiz *= -0.2; }
    if (carpti) a.hiz *= Math.abs(a.hiz) > 5 ? 0.9 : 0.97;
  }
  const L = SINIR - 15;
  a.x = Math.max(-L, Math.min(L, a.x)); a.z = Math.max(-L, Math.min(L, a.z));
  arabaZemin(dt);
}

function arabaZemin(dt: number) {
  const a = oyun.araba, s = Math.sin(a.yon), c = Math.cos(a.yon);
  const on = yuk(a.x + s * 1.5, a.z + c * 1.5), arka = yuk(a.x - s * 1.5, a.z - c * 1.5);
  const sol = yuk(a.x + c * 0.9, a.z - s * 0.9), sag = yuk(a.x - c * 0.9, a.z + s * 0.9);
  const k = Math.min(1, dt * 14);
  a.y = yaklas(a.y, (on + arka + sol + sag) / 4, dt * 20);
  a.egim += (Math.atan2(arka - on, 3) - a.egim) * k;
  a.yatis += (Math.atan2(sol - sag, 1.8) - a.yatis) * k;
}

export function arabaGecis(): boolean {
  if (oyun.oturuyor) return false;
  const o = oyun.oyuncu, a = oyun.araba;
  if (!oyun.arabada) {
    if (Math.hypot(o.x - a.x, o.z - a.z) > 4.6 || !o.yerde) return false;
    oyun.arabada = true; o.gorunur = false; o.hiz = 0;
    useArayuz.getState().ayarla({ arabada: true });
    return true;
  }
  if (Math.abs(a.hiz) > 4) return false;
  const s = Math.sin(a.yon), c = Math.cos(a.yon);
  for (const [yanU, ileriU] of [[2.5, 0], [-2.5, 0], [0, -3.8], [0, 3.8], [3.4, 1.5], [-3.4, 1.5]]) {
    const x = a.x + c * yanU + s * ileriU, z = a.z - s * yanU + c * ileriU;
    if (!carpisma.icindeMi(x, z) && !carpisma.coz(x, z, R_OYUNCU, tmp)) {
      o.x = x; o.z = z; o.y = 0; o.zy = yuk(x, z); o.vy = 0; o.yerde = true; o.yon = a.yon; o.gorunur = true;
      oyun.arabada = false; a.hiz = 0;
      useArayuz.getState().ayarla({ arabada: false });
      return true;
    }
  }
  return false;
}

export function basaDon() {
  const o = oyun.oyuncu, a = oyun.araba;
  Object.assign(o, { x: baslangic.x, y: 0, zy: yuk(baslangic.x, baslangic.z), z: baslangic.z, vy: 0, yon: baslangic.yon, hiz: 0, yerde: true, gorunur: true, anim: 'idle' });
  Object.assign(a, { x: arabaBaslangic.x, y: yuk(arabaBaslangic.x, arabaBaslangic.z), z: arabaBaslangic.z, yon: arabaBaslangic.yon, hiz: 0, direksiyon: 0 });
  oyun.arabada = false;
  oyun.oturuyor = false;
  oyun.topElinde = false;
  oyun.kornaT = 0;
  aktifBank = null;
  manzaraKameraT = 0;
  oyun.kamera.yaw = baslangic.yon; oyun.kamera.pitch = 0.24;
  useArayuz.getState().ayarla({ arabada: false, oturuyor: false, bankYakin: false, topElinde: false, topYakin: false });
}

export function Denetim() {
  const { camera, gl } = useThree();
  const kam = camera as THREE.PerspectiveCamera;
  const d = useRef({ baslikT: 0, mesafe: 6, kareler: 0, sure: 0, gecisBas: new THREE.Vector3(), gecisQ: new THREE.Quaternion(), gecisKuruldu: false });
  const v = useRef({ pos: new THREE.Vector3(), bak: new THREE.Vector3(), q: new THREE.Quaternion(), m: new THREE.Matrix4() });
  useEffect(() => { girdiKur(gl.domElement); }, [gl]);

  useFrame((durum, dtHam) => {
    const dt = Math.min(dtHam, 0.05);
    { const w = window as unknown as { __oyun?: Record<string, unknown> }; if (w.__oyun && !w.__oyun.three) w.__oyun.three = durum; }
    const A = useArayuz.getState();
    const D = d.current, V = v.current;
    D.kareler++; D.sure += dtHam;
    if (D.sure >= 0.5) { oyun.fps = D.kareler / D.sure; oyun.kareMs = (D.sure / D.kareler) * 1000; D.kareler = 0; D.sure = 0; }
    oyun.zaman += dt;
    if (oyun.kornaT > 0) oyun.kornaT = Math.max(0, oyun.kornaT - dt);

    if (A.faz === 'baslik') {
      D.baslikT += dtHam;
      const q = Math.min(1, D.baslikT / 24), e = q * q * (3 - 2 * q), sal = Math.sin(D.baslikT * 0.16) * 0.025;
      const aci = 3.25 + (1.72 - 3.25) * e + sal, yari = 330 + (480 - 330) * e, yuks = 120 + (225 - 120) * e;
      kam.position.set(20 + Math.cos(aci) * yari, yuks, 30 + Math.sin(aci) * yari);
      kam.lookAt(-60 + 100 * e, 36 - 16 * e, 40 - 80 * e);
      D.gecisKuruldu = false;
      fare.dx = fare.dy = 0;
      return;
    }

    if (A.faz === 'oyun' && !A.buyukHarita) {
      if (basildi('KeyE')) {
        if (!bankGecis()) topGecis();
      }
      if (basildi('KeyF') && arabaGecis()) kapiSesi();
      if (oyun.arabada && basildi('KeyC')) {
        kornaSesi();
        oyun.kornaT = 0.45;
      }
      if (oyun.arabada) arabaGuncelle(dt); else oyuncuGuncelle(dt);

      const arabaYakin = !oyun.arabada && !oyun.oturuyor && Math.hypot(oyun.oyuncu.x - oyun.araba.x, oyun.oyuncu.z - oyun.araba.z) < 4.6;
      if (arabaYakin !== A.arabaYakin) A.ayarla({ arabaYakin });

      const bankYakin = !oyun.arabada && !oyun.oturuyor && enYakinBank(oyun.oyuncu.x, oyun.oyuncu.z) !== null;
      if (bankYakin !== A.bankYakin) A.ayarla({ bankYakin });
    }

    motorGuncelle(oyun.arabada && A.faz === 'oyun', oyun.araba.hiz);

    // ----- kamera -----
    const k = oyun.kamera;
    k.yaw -= fare.dx * 0.0026; k.pitch += fare.dy * 0.0021;
    fare.dx = fare.dy = 0;
    k.pitch = Math.max(-0.12, Math.min(1.25, k.pitch));
    if (fare.teker) { k.mesafe = Math.max(3, Math.min(14, k.mesafe + fare.teker * 0.8)); fare.teker = 0; }

    // Banka oturunca kamerayı yumuşakça Karadeniz manzarasına çevir
    if (oyun.oturuyor && manzaraKameraT > 0) {
      manzaraKameraT = Math.max(0, manzaraKameraT - dt);
      k.yaw += aciFark(k.yaw, Math.PI) * Math.min(1, dt * 3.5);
      k.pitch = yaklas(k.pitch, 0.14, dt * 3.5);
      k.mesafe = yaklas(k.mesafe, 4.6, dt * 3.5);
    }

    const arabada = oyun.arabada;
    const simdi = performance.now() / 1000;
    if (arabada && simdi - fare.sonHareket > 1.3 && Math.abs(oyun.araba.hiz) > 1.5) {
      k.yaw += aciFark(k.yaw, oyun.araba.yon) * Math.min(1, dt * 2.6);
      k.pitch = yaklas(k.pitch, 0.27, dt * 1.5);
    }
    const odak = arabada ? oyun.araba : oyun.oyuncu;
    const ty = arabada ? oyun.araba.y + 1.7 : oyun.oyuncu.zy + oyun.oyuncu.y * 0.6 + (oyun.oturuyor ? 1.25 : 1.55);
    const istenen = k.mesafe + (arabada ? 4.8 + Math.abs(oyun.araba.hiz) * 0.12 : 0);
    const cp = Math.cos(k.pitch), sp = Math.sin(k.pitch);
    const hx = -Math.sin(k.yaw), hz = -Math.cos(k.yaw);
    const tan = sp / Math.max(0.05, cp);
    const serbest = carpisma.isin(odak.x, odak.z, hx, hz, istenen * cp + 0.5, (t) => ty + t * tan);
    let araziSinir = istenen;
    for (let i = 1; i <= 8; i++) {
      const m = (istenen * i) / 8;
      if (yerY(odak.x + hx * cp * m, odak.z + hz * cp * m) + 0.35 > ty + sp * m) { araziSinir = Math.max(1.1, m - istenen / 8); break; }
    }
    const izinli = Math.max(1.1, Math.min(istenen, araziSinir, (serbest - 0.45) / Math.max(0.05, cp)));
    D.mesafe = izinli < D.mesafe ? yaklas(D.mesafe, izinli, dt * 22) : yaklas(D.mesafe, izinli, dt * 3.5);
    V.pos.set(odak.x + hx * cp * D.mesafe, ty + sp * D.mesafe, odak.z + hz * cp * D.mesafe);
    V.pos.y = Math.max(V.pos.y, yuk(V.pos.x, V.pos.z) + 0.45);
    V.bak.set(odak.x, ty, odak.z);
    if (!arabada) oyun.oyuncu.gorunur = D.mesafe > 1.7;

    if (A.faz === 'gecis') {
      if (!D.gecisKuruldu) { D.gecisKuruldu = true; D.baslikT = 0; D.gecisBas.copy(kam.position); D.gecisQ.copy(kam.quaternion); oyun.gecisT = 0; }
      oyun.gecisT = Math.min(1, oyun.gecisT + dt / 3.2);
      const e = oyun.gecisT * oyun.gecisT * (3 - 2 * oyun.gecisT);
      V.m.lookAt(V.pos, V.bak, kam.up);
      V.q.setFromRotationMatrix(V.m);
      kam.position.lerpVectors(D.gecisBas, V.pos, e);
      kam.position.y += Math.sin(e * Math.PI) * 18;
      kam.quaternion.slerpQuaternions(D.gecisQ, V.q, e);
      if (oyun.gecisT >= 1) A.ayarla({ faz: 'oyun' });
      return;
    }
    kam.position.copy(V.pos);
    kam.lookAt(V.bak);
    const hedefFov = arabada ? 60 + Math.min(14, Math.abs(oyun.araba.hiz) * 0.6) : oyun.oturuyor ? 64 : 58;
    if (Math.abs(kam.fov - hedefFov) > 0.05) { kam.fov = yaklas(kam.fov, hedefFov, dt * 3); kam.updateProjectionMatrix(); }
  });
  return null;
}
