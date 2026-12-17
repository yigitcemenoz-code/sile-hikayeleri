// Oyun durumu: arayüz için zustand, her karede değişenler için düz nesne
import { create } from 'zustand';
import { baslangic, arabaBaslangic } from './veri';
import { yuk } from './arazi';

export type Faz = 'baslik' | 'gecis' | 'oyun';
export type GorevDurum = 'bekliyor' | 'suruyor' | 'tamam' | 'basarisiz';

/** Grafik kalitesi. Laboratuvar bilgisayarları için oyun en hafif ayarla başlar; G tuşu bir üst ayara geçer. */
export type Grafik = 'dusuk' | 'normal' | 'yuksek';
export const GRAFIK: Record<Grafik, { ad: string; aciklama: string; dpr: number | [number, number]; golge: number; sonraki: Grafik }> = {
  dusuk: { ad: 'DÜŞÜK', aciklama: 'En hızlısı: düşük çözünürlük, yumuşak gölgeler', dpr: 0.75, golge: 1024, sonraki: 'normal' },
  normal: { ad: 'NORMAL', aciklama: 'Tam çözünürlük', dpr: 1, golge: 2048, sonraki: 'yuksek' },
  yuksek: { ad: 'YÜKSEK', aciklama: 'Keskin ekranlarda tam çözünürlük, keskin gölgeler', dpr: [1, 2], golge: 4096, sonraki: 'dusuk' },
};
const GRAFIK_ANAHTAR = 'sile-hikayeleri-grafik';
const ilkGrafik = (): Grafik => {
  try { const g = localStorage.getItem(GRAFIK_ANAHTAR); if (g === 'dusuk' || g === 'normal' || g === 'yuksek') return g; } catch { /* gizli pencere */ }
  return 'dusuk';
};
export const grafikKaydet = (g: Grafik) => { try { localStorage.setItem(GRAFIK_ANAHTAR, g); } catch { /* gizli pencere */ } };

interface Arayuz {
  faz: Faz;
  gece: boolean;
  foto: boolean;
  buyukHarita: boolean;
  yardim: boolean;
  nasil: boolean;
  katkilar: boolean;
  grafik: Grafik;
  arabada: boolean;
  arabaYakin: boolean;
    oturuyor: boolean;
  bankYakin: boolean;
    topYakin: boolean;
  topElinde: boolean;
  penguen: number;
    gol: number;
  akts: number;
  gorevNo: number; // 1: Derse yetiş, 2: Kahve molası, 3: bitti
  gorevDurum: GorevDurum;
  gorevAsama: number;
  kalan: number;
  afis: null | { ust: string; baslik: string; alt?: string; tur: 'basla' | 'tamam' | 'basarisiz' | 'bilgi'; n: number };
  ipucu: string;
  kart: null | { ad: string; foto?: string };
  /** yanına gelinen öğrencinin sözü (src/icerik/kisiler.ts) */
  konusma: null | { ad: string; soz: string };
  ayarla: (p: Partial<Arayuz>) => void;
  afisGoster: (a: Omit<NonNullable<Arayuz['afis']>, 'n'>, sure?: number) => void;
}

let afisSayac = 0;
let afisZaman: ReturnType<typeof setTimeout> | undefined;
export const useArayuz = create<Arayuz>((set) => ({
  faz: 'baslik', gece: false, foto: false, buyukHarita: false, yardim: false, nasil: false, katkilar: false, grafik: ilkGrafik(),
  arabada: false, arabaYakin: false,  oturuyor: false, bankYakin: false,   topYakin: false, topElinde: false,

 penguen: 0, akts: 0,   gol: 0,
  gorevNo: 1, gorevDurum: 'bekliyor', gorevAsama: 0, kalan: 0, afis: null, ipucu: '', kart: null, konusma: null,
  ayarla: (p) => set(p),
  afisGoster: (a, sure = 4200) => {
    const n = ++afisSayac;
    set({ afis: { ...a, n } });
    clearTimeout(afisZaman);
    afisZaman = setTimeout(() => set((s) => (s.afis?.n === n ? { afis: null } : {})), sure);
  },
}));

/** Her karede değişen, React'e bağlı olmayan durum */
export const oyun = {
  oyuncu: { x: baslangic.x, y: 0, zy: yuk(baslangic.x, baslangic.z), z: baslangic.z, vy: 0, yon: baslangic.yon, hiz: 0, yerde: true, anim: 'idle' as string, animHiz: 1, gorunur: true },
  araba: { x: arabaBaslangic.x, y: yuk(arabaBaslangic.x, arabaBaslangic.z), z: arabaBaslangic.z, yon: arabaBaslangic.yon, hiz: 0, direksiyon: 0, egim: 0, yatis: 0 },
  kamera: { yaw: baslangic.yon, pitch: 0.24, mesafe: 6 },
  arabada: false,
    oturuyor: false,
      topElinde: false,
        kornaT: 0,
  hedef: null as null | { x: number; z: number },
  fps: 0,
  kareMs: 0,
  zaman: 0,
  gecisT: 0,
};
export type Oyun = typeof oyun;
