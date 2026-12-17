import type { Gorev } from './tipler';

export const gorevler: Gorev[] = [
  {
    ad: 'Derse yetiş',
    baslangic: [-146.3, 61.5], // nizamiyenin hemen içi
    baslangicYazisi: 'Nizamiyeden gir, sarı halkaya yürü',
    afis: '60 saniyede LMF binasına ulaş',
    hedef: [28.1, 55.5], // LMF'nin önü
    hedefYazisi: 'Işık huzmesine, LMF binasına koş',
    sure: 60,
    odul: 5,
  },
  {
    ad: 'Kahve molası',
    afis: 'Kafeden bir kahve al, DK binasına götür',
    ugrak: {
      yer: [171.8, 50.6], // doğudaki kafenin önü
      yazi: 'Kafeden bir kahve al',
      afis: 'KAHVE ALINDI',
      afisAlt: 'Soğumadan DK binasına götür',
      tasinan: 'kahve',
    },
    hedef: { bina: 'DK' },
    hedefYazisi: 'Kahveyi DK binasına götür',
    odul: 3,
  },

  // --- YENİ EKLENEN 3 GÖREV ---
    {
    ad: 'Laboratuvar mesaisi',
    baslangic: { bina: 'BORDO A' },
    baslangicYazisi: 'Bordo Yurt A önündeki sarı halkaya git',
    afis: 'DMF binasından deney dosyasını al ve 120 saniyede LMF laboratuvarına yetiştir',
    ugrak: {
      yer: { bina: 'DMF' },
      yazi: 'Önce DMF binasına uğrayıp laboratuvar dosyasını al',
      afis: 'DOSYA ALINDI',
      afisAlt: 'Vakit kaybetmeden LMF laboratuvarına koş',
      tasinan: 'dosya',
    },
    hedef: { bina: 'LMF' },
    hedefYazisi: 'Dosyayı LMF laboratuvar binasına götür',
    sure: 120,
    odul: 4,
  },
  {
    ad: 'Aşıklar Tepesi manzarası',
    // başlangıç yok: önceki görev bitince kendiliğinden başlar
    afis: '135 saniyede deniz manzaralı Aşıklar Tepesine ulaş',
    hedef: [102.4, -285.9],
    hedefYazisi: 'Kuzeydoğudaki Aşıklar Tepesindeki ışık huzmesine koş',
    sure: 135,
    odul: 5,
  },
  {
    ad: 'Sergi hazırlığı',
    baslangic: [102.4, -285.9],
    baslangicYazisi: 'Aşıklar Tepesindeki sarı halkaya gir',
    afis: 'Sosyal Merkeze uğra ve 150 saniyede SFL meydanına yetiş',
    ugrak: {
      yer: { bina: 'SOSYAL MERKEZ' },
      yazi: 'Sosyal Merkez önünden sergi notlarını al',
      afis: 'NOTLAR ALINDI',
      afisAlt: 'Şimdi üç havuzlu SFL meydanına git',
    },
    hedef: { bina: 'SFL' },
    hedefYazisi: 'SFL binasının önündeki ışık huzmesine ulaş',
    sure: 150,
    odul: 5,
  },
];
