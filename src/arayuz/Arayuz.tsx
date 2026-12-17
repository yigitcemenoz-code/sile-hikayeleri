// Ekran üstü arayüz: başlık ekranı, radar, görev kutusu, afişler, yardım, büyük harita, foto modu
import { useEffect, useState } from 'react';
import { GRAFIK, grafikKaydet, oyun, useArayuz } from '../durum';
import { girdiTemizle, fareyiBirak } from '../oyun/girdi';
import { binalar, kenaraUzaklik, nizamiye, penguenNoktalari } from '../veri';
import { sesAcKapat, sesBaslat, sesGece } from '../oyun/ses';

// kendi-fotograflar/ klasöründe ne varsa (klasör yoksa boş): yakındaki binanın polaroid kartı olur
const fotoHam = import.meta.glob('/kendi-fotograflar/*.{jpg,jpeg,png,webp,JPG,JPEG,PNG}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
export const fotolar: Record<string, string> = {};
for (const [yol, url] of Object.entries(fotoHam)) fotolar[yol.split('/').pop()!.replace(/\.[^.]+$/, '').toLowerCase()] = url;
import { Radar } from './Radar';
import { buyukHarf, gorevAl } from '../oyun/Gorevler';
import { BuyukHarita } from './BuyukHarita';

const sureYaz = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${(s % 60).toFixed(1).padStart(4, '0')}`;

function Tuslar() {
  useEffect(() => {
    const bas = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      const A = useArayuz.getState();
      if (A.faz === 'baslik') {
        if (['Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'Tab', 'F5', 'F11', 'F12'].includes(e.key)) return;
        if (A.nasil || A.katkilar) { A.ayarla({ nasil: false, katkilar: false }); return; }
        girdiTemizle();
        sesBaslat();
        A.ayarla({ faz: 'gecis', yardim: true });
        setTimeout(() => { if (useArayuz.getState().yardim) useArayuz.getState().ayarla({ yardim: false }); }, 14000);
        return;
      }
      if (A.faz !== 'oyun') return;
      switch (e.code) {
        case 'KeyM': A.ayarla({ buyukHarita: !A.buyukHarita, foto: false }); if (!A.buyukHarita) fareyiBirak(); break;
        case 'KeyN': A.ayarla({ gece: !A.gece }); sesGece(!A.gece); break;
        case 'KeyK': { const acik = sesAcKapat(); A.afisGoster({ tur: 'bilgi', ust: 'SES', baslik: acik ? 'AÇIK' : 'KAPALI' }, 1200); break; }
        case 'KeyP': A.ayarla({ foto: !A.foto, buyukHarita: false, yardim: false }); break;
        case 'KeyH': A.ayarla({ yardim: !A.yardim }); break;
        case 'KeyG': { const g = GRAFIK[A.grafik].sonraki; A.ayarla({ grafik: g }); grafikKaydet(g); A.afisGoster({ tur: 'bilgi', ust: 'GRAFİK', baslik: GRAFIK[g].ad, alt: GRAFIK[g].aciklama }, 1800); break; }
        case 'Escape': A.ayarla({ buyukHarita: false, foto: false, yardim: false }); break;
      }
    };
    window.addEventListener('keydown', bas);
    return () => window.removeEventListener('keydown', bas);
  }, []);
  return null;
}

/** Katkılar: harita ve yükseklik verisinin istediği kaynak gösterimi, modeller, yazı tipi, kod */
function Katkilar() {
  const ayarla = useArayuz((s) => s.ayarla);
  return (
    <div className="nasil" onClick={() => ayarla({ katkilar: false })}>
      <div className="nasil-kart katki-kart">
        <h2>Katkılar</h2>
        <dl>
          <dt>Harita</dt>
          <dd>Binalar, yollar, kapılar ve alanlar: © OpenStreetMap katkıda bulunanlar. Veri ODbL 1.0 lisanslıdır: openstreetmap.org/copyright</dd>
          <dt>Yükseklik</dt>
          <dd>Mapzen Terrain Tiles (AWS Open Data). Kaynaklar: SRTM, GMTED2010 ve 3DEP, U.S. Geological Survey; ETOPO1, U.S. National Oceanic and Atmospheric Administration; EU-DEM, Copernicus verisiyle üretildi, Avrupa Birliği desteğiyle. Hizmetin istediği tam kaynak listesi CREDITS.md dosyasındadır.</dd>
          <dt>Modeller</dt>
          <dd>İnsanlar ve arabalar: Kenney, "Mini Characters" ve "Car Kit" (CC0). Binalar, ağaçlar, penguenler ve sesler kodla üretildi.</dd>
          <dt>Yazı tipi</dt>
          <dd>Barlow Condensed, Jeremy Tribby (SIL Open Font License 1.1)</dd>
          <dt>Kod</dt>
          <dd>three.js, React, react-three-fiber, drei, zustand, Vite (MIT). Oyunun kodu MIT lisanslıdır; ayrıntılar LICENSE ve CREDITS.md dosyalarında.</dd>
        </dl>
        <span>Kapatmak için bir tuşa basın</span>
      </div>
    </div>
  );
}

function Baslik() {
  const nasil = useArayuz((s) => s.nasil);
  const katkilar = useArayuz((s) => s.katkilar);
  const ayarla = useArayuz((s) => s.ayarla);
  return (
    <div className="baslik">
      <div className="baslik-golge" />
      <div className="baslik-blok">
        <div className="baslik-ust">ŞİLE · İSTANBUL · 41.169° K, 29.563° D</div>
        <h1>ŞİLE<br />HİKÂYELERİ</h1>
        <div className="baslik-cizgi" />
        <p className="baslik-alt">Işık Üniversitesi açık dünya demosu</p>
        <p className="baslik-bas">Başlamak için bir tuşa basın</p>
      </div>
      <button className="nasil-dugme katki-dugme" onClick={(e) => { e.stopPropagation(); (e.currentTarget as HTMLButtonElement).blur(); ayarla({ katkilar: true }); }}>Katkılar</button>
      <button className="nasil-dugme" onClick={(e) => { e.stopPropagation(); (e.currentTarget as HTMLButtonElement).blur(); ayarla({ nasil: true }); }}>Nasıl yapıldı?</button>
      {nasil && (
        <div className="nasil" onClick={() => ayarla({ nasil: false })}>
          <div className="nasil-kart">
            <h2>Nasıl yapıldı?</h2>
            <ol>
              <li>Bu oyun bir yapay zekâ ajanına yazılan istemlerle (prompt) yapıldı; elle modelleme yapılmadı.</li>
              <li>Kampüsün binaları, yolları ve kapıları OpenStreetMap verisinden kodla üretildi.</li>
              <li>Yamaçlar gerçek yükseklik verisinden (Mapzen Terrain Tiles; SRTM, EU-DEM) geliyor: merdivenler, istinat duvarları ve yollar bu araziye oturtuldu.</li>
              <li>İnsan ve araba modelleri ücretsiz CC0 modellerdir (Kenney); gerisi kodla çizildi.</li>
            </ol>
            {fotolar.genel && <img className="nasil-foto" src={fotolar.genel} alt="Kampüs" />}
            <span>Kapatmak için bir tuşa basın</span>
          </div>
        </div>
      )}
      {katkilar && <Katkilar />}
    </div>
  );
}

function Afis() {
  const afis = useArayuz((s) => s.afis);
  if (!afis) return null;
  return (
    <div key={afis.n} className={`afis afis-${afis.tur}`}>
      <div className="afis-ust">{afis.ust}</div>
      <div className="afis-baslik">{afis.baslik}</div>
      {afis.alt && <div className="afis-alt">{afis.alt}</div>}
    </div>
  );
}

function GorevKutusu() {
  const no = useArayuz((s) => s.gorevNo);
  const durum = useArayuz((s) => s.gorevDurum);
  const asama = useArayuz((s) => s.gorevAsama);
  const kalan = useArayuz((s) => s.kalan);
  // görevlerin yazıları src/icerik/gorevler.ts dosyasından gelir
  const h = gorevAl(no);
  let ust = '', metin = '';
  if (h) {
    ust = `GÖREV ${no} · ${buyukHarf(h.g.ad)}`;
    metin = durum === 'bekliyor' ? h.g.baslangicYazisi ?? 'Sarı halkaya yürü'
      : durum === 'basarisiz' ? 'Süre doldu. R: yeniden dene'
      : durum === 'tamam' ? 'Tamamlandı'
      : asama === 0 && h.g.ugrak ? h.g.ugrak.yazi
      : h.g.hedefYazisi ?? 'Işık huzmesine git';
  } else {
    ust = 'SERBEST DOLAŞIM';
    metin = 'Görevler bitti. Penguenleri ara, kampüsü gez';
  }
  return (
    <div className="gorev">
      <div className="gorev-ust">{ust}</div>
      <div className="gorev-metin">{metin}</div>
      {!!h?.g.sure && durum === 'suruyor' && <div className={`sayac ${kalan < 10 ? 'sayac-az' : ''}`}>{sureYaz(kalan)}</div>}
    </div>
  );
}

function Hiz() {
  const [hiz, setHiz] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setHiz(Math.round(Math.abs(oyun.araba.hiz) * 3.6)), 120);
    return () => clearInterval(id);
  }, []);
  return <div className="hiz"><b>{hiz}</b> km/sa</div>;
}

function Fps() {
  const [f, setF] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setF(Math.round(oyun.fps)), 500);
    return () => clearInterval(id);
  }, []);
  return <>{f}</>;
}

/** Oyuncunun yeri, x ve z (metre). src/icerik/ dosyalarına yer yazarken bu sayılar kullanılır. */
function Konum() {
  const oku = () => { const o = oyun.arabada ? oyun.araba : oyun.oyuncu; return `[${o.x.toFixed(1)}, ${o.z.toFixed(1)}]`; };
  const [k, setK] = useState(oku);
  useEffect(() => {
    const id = setInterval(() => setK(oku()), 250);
    return () => clearInterval(id);
  }, []);
  return <div className="yardim-konum">Konumunuz (x, z): <b>{k}</b></div>;
}

function Konusma() {
  const k = useArayuz((s) => s.konusma);
  if (!k) return null;
  return <div key={k.soz} className="konusma"><b>{k.ad}</b>{k.soz}</div>;
}

function Yardim() {
  const grafik = useArayuz((s) => s.grafik);
  return (
    <div className="yardim">
      <h3>TUŞLAR</h3>
      <dl>
        <dt>W A S D / oklar</dt><dd>yürü, sür</dd>
        <dt>Fare</dt><dd>kamera (önce ekrana tıkla)</dd>
        <dt>Shift</dt><dd>koş</dd>
        <dt>Boşluk</dt><dd>zıpla / el freni</dd>
        <dt>F</dt><dd>arabaya bin, in</dd>
              <dt>C</dt><dd>korna (arabadayken)</dd>
                  <dt>E</dt><dd>banka otur, top al/at</dd>

        <dt>M</dt><dd>büyük harita</dd>
        <dt>N</dt><dd>gündüz / gece</dd>
        <dt>P</dt><dd>fotoğraf modu (Enter: kaydet)</dd>
        <dt>G</dt><dd>grafik: düşük, normal, yüksek</dd>
        <dt>K</dt><dd>ses aç, kapat</dd>
        <dt>R</dt><dd>nizamiyeye dön</dd>
        <dt>H</dt><dd>bu kartı aç, kapat</dd>
      </dl>
      <Konum />
      <div className="yardim-fps"><Fps /> kare/sn · grafik: {GRAFIK[grafik].ad.toLocaleLowerCase('tr')}</div>
    </div>
  );
}

/** Yakındaki binanın adı; fotoğrafı varsa "polaroid" kart olarak */
function YerKarti() {
  const [yer, setYer] = useState<null | { ad: string; foto?: string }>(null);
  useEffect(() => {
    const yerler = binalar.filter((b) => b.ad && b.tur !== 'nizamiye');
    const id = setInterval(() => {
      const o = oyun.arabada ? oyun.araba : oyun.oyuncu;
      let bulunan: null | { ad: string; foto?: string } = null, en = Infinity;
      if (Math.hypot(o.x - nizamiye.x, o.z - nizamiye.z) < 34) { bulunan = { ad: 'Nizamiye', foto: fotolar.nizamiye }; en = 0; }
      for (const b of yerler) {
        if (Math.hypot(o.x - b.merkez[0], o.z - b.merkez[1]) > 120) continue;
        const buyuk = b.tur === 'akademik' || b.tur === 'dk';
        const u = kenaraUzaklik(o.x, o.z, b.poly);
        if (u < (buyuk ? 24 : 11) && u < en) { en = u; bulunan = { ad: b.ad, foto: fotolar[b.etiket.toLowerCase()] }; }
      }
      setYer((eski) => (eski?.ad === bulunan?.ad ? eski : bulunan));
    }, 350);
    return () => clearInterval(id);
  }, []);
  if (!yer) return null;
  return yer.foto ? (
    <div key={yer.ad} className="polaroid">
      <img src={yer.foto} alt={yer.ad} />
      <div className="polaroid-ad">{yer.ad}</div>
    </div>
  ) : (
    <div key={yer.ad} className="yer-adi">{yer.ad}</div>
  );
}

export function Arayuz() {
  const faz = useArayuz((s) => s.faz);
  const foto = useArayuz((s) => s.foto);
  const yardim = useArayuz((s) => s.yardim);
  const buyukHarita = useArayuz((s) => s.buyukHarita);
  const arabada = useArayuz((s) => s.arabada);
  const arabaYakin = useArayuz((s) => s.arabaYakin);
    const oturuyor = useArayuz((s) => s.oturuyor);
  const bankYakin = useArayuz((s) => s.bankYakin);
    const topYakin = useArayuz((s) => s.topYakin);
  const topElinde = useArayuz((s) => s.topElinde);

  const penguen = useArayuz((s) => s.penguen);
    const gol = useArayuz((s) => s.gol);
  const akts = useArayuz((s) => s.akts);
  const fpsGoster = typeof location !== 'undefined' && location.search.includes('fps');
  return (
    <div className="arayuz">
      <Tuslar />
      {faz === 'baslik' && <Baslik />}
      {faz === 'oyun' && !foto && (
        <>
          <Radar />
          {arabada && <Hiz />}
          <div className="sayilar">
            <div className="cip"><span>AKTS</span><b>{akts}</b></div>
            <div className="cip"><span>PENGUEN</span><b>{penguen}<i>/{penguenNoktalari.length}</i></b></div>
                   <div className="sayilar">
         <div className="cip"><span>AKTS</span><b>{akts}</b></div>
         <div className="cip"><span>PENGUEN</span><b>{penguen}<i>/{penguenNoktalari.length}</i></b></div>
         <div className="cip"><span>GOL</span><b>{gol}</b></div>
       </div>
          </div>
          <GorevKutusu />
          <Konusma />
                 {(arabaYakin || arabada) && !oturuyor && <div className="istem"><kbd>F</kbd>{arabada ? 'Arabadan in' : 'Arabaya bin'}</div>}
       {(bankYakin || oturuyor) && !arabada && <div className="istem"><kbd>E</kbd>{oturuyor ? 'Banktan kalk' : 'Banka otur'}</div>}
              {(topYakin || topElinde) && !arabada && !oturuyor && <div className="istem"><kbd>E</kbd>{topElinde ? 'Şut at' : 'Topu al'}</div>}
          {yardim && <Yardim />}
          {!yardim && <div className="yardim-ipucu"><kbd>H</kbd> tuşlar</div>}
          {!buyukHarita && <YerKarti />}
          {buyukHarita && <BuyukHarita />}
          {fpsGoster && <div className="fps-kose"><Fps /> kare/sn</div>}
        </>
      )}
      {faz === 'oyun' && foto && <div className="foto-ipucu"><kbd>P</kbd> fotoğraf modundan çık · <kbd>Enter</kbd> kaydet</div>}
      {faz !== 'baslik' && !foto && !buyukHarita && <Afis />}
      <div className="atif">© OpenStreetMap katkıda bulunanlar · Yükseklik: Mapzen Terrain Tiles</div>
    </div>
  );
}
