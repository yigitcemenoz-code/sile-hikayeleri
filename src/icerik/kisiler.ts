import type { Kisi } from './tipler';
import { yerBul } from '../veri';

export const kisiler: Kisi[] = [
  {
    ad: 'Rehber',
    model: 'female-c',
    yol: [[-141.4, 68], [-126.7, 74.4]], // nizamiyeden içeri giden kaldırım
    soz: 'Hoş geldiniz! Kampüste on penguen saklı, hepsini bulabilecek misiniz?',
  },
  {
    ad: 'Yiğit',
    model: 'male-a',
    yol: [
      [-128, 53.5],
      [-116, 52.5],
    ],
    soz: 'LMF’deki laboratuvar dersi için DMF’den deney dosyasını almayı unutma!',
  },
  {
    ad: 'Aral',
    model: 'male-b',
    yol: [[60, 80], [78, 84]], // LMF - AMF avlusu
    soz: 'Kuzeydoğu yamacındaki Aşıklar Tepesinden Karadeniz manzarası harika görünüyor, mutlaka uğra!',
  },
  {
    ad: 'Ali Özgür',
    model: 'male-d',
    yol: [yerBul({ bina: 'SFL' })], // SFL giriş kapısı önü
    soz: 'Kampüs panolarındaki yeni sergi afişlerini gördün mü? Hepsi bu dönem tasarlandı.',
  },
];
