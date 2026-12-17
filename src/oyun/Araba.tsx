// CC0 araba (Kenney Car Kit): tekerlekler döner, ön tekerlekler direksiyonla kırılır, farlar ve stop lambaları çalışır
import { useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { oyun, useArayuz } from '../durum';
import { lambertYap, TABAN } from './Karakter';
import { tus } from './girdi';

export const ARABA_OLCEK = 1.7;
export const arabaYolu = `${TABAN}varliklar/araba/sedan.glb`;

export function Araba() {
  const gltf = useGLTF(arabaYolu);
  const { sahne, tekerler, onler, farHedef } = useMemo(() => {
    const s = gltf.scene.clone(true);
    lambertYap(s);
    const tekerler: THREE.Object3D[] = [], onler: THREE.Object3D[] = [];
    s.traverse((o) => {
      if (o.name.startsWith('wheel')) { o.rotation.order = 'YXZ'; tekerler.push(o); if (o.name.includes('front')) onler.push(o); }
    });
    return { sahne: s, tekerler, onler, farHedef: new THREE.Object3D() };
  }, [gltf]);

  const grup = useRef<THREE.Group>(null);
  const govde = useRef<THREE.Group>(null);
  const donus = useRef(0);

  const gece = useArayuz((s) => s.gece);
  const arabada = useArayuz((s) => s.arabada);
  const [frenAktif, setFrenAktif] = useState(false);
  const [geriAktif, setGeriAktif] = useState(false);
  const [kornaAktif, setKornaAktif] = useState(false);

  useFrame((_, dt) => {
    const a = oyun.araba, g = grup.current;
    if (!g) return;
    g.position.set(a.x, a.y, a.z);
    g.rotation.set(a.egim, a.yon, a.yatis, 'YXZ');
    donus.current += (a.hiz * dt) / (0.3 * ARABA_OLCEK);
    for (const t of tekerler) t.rotation.x = donus.current;
    for (const t of onler) t.rotation.y = -a.direksiyon * 0.9;
    if (govde.current) {
      govde.current.rotation.z = THREE.MathUtils.lerp(
        govde.current.rotation.z,
        a.direksiyon * Math.min(1, Math.abs(a.hiz) / 14) * 0.09,
        Math.min(1, dt * 6)
      );
    }

    const yeniFren = oyun.arabada && (tus('Space') || (tus('KeyS', 'ArrowDown') && a.hiz > 0.2));
    const yeniGeri = oyun.arabada && a.hiz < -0.25;
    const yeniKorna = oyun.kornaT > 0;
    setFrenAktif((eski) => (eski === yeniFren ? eski : yeniFren));
    setGeriAktif((eski) => (eski === yeniGeri ? eski : yeniGeri));
    setKornaAktif((eski) => (eski === yeniKorna ? eski : yeniKorna));
  });

  const farAcik = gece || kornaAktif;
  const arkaAcik = gece || frenAktif;

  return (
    <group ref={grup}>
      <group ref={govde} scale={ARABA_OLCEK}>
        <primitive object={sahne} />
      </group>

      {/* Ön far hedefi ve yolu aydınlatan spot ışık */}
      <primitive object={farHedef} position={[0, 0.25, 18]} />
      {farAcik && (
        <>
          <spotLight
            position={[0, 1.15, 2.15]}
            target={farHedef}
            angle={0.56}
            penumbra={0.55}
            distance={52}
            decay={1.35}
            intensity={arabada || kornaAktif ? 42 : 14}
            color="#fff3cf"
          />
          <mesh position={[0.72, 0.95, 2.2]}>
            <sphereGeometry args={[0.16, 8, 6]} />
            <meshBasicMaterial color="#fff6d6" toneMapped={false} />
          </mesh>
          <mesh position={[-0.72, 0.95, 2.2]}>
            <sphereGeometry args={[0.16, 8, 6]} />
            <meshBasicMaterial color="#fff6d6" toneMapped={false} />
          </mesh>
          {/* Gece havasında görünen hafif far ışık huzmeleri */}
          {gece && (
            <>
              <mesh position={[0.72, 0.72, 4.9]} rotation={[Math.PI / 2 - 0.06, 0, 0]}>
                <coneGeometry args={[1.15, 5.4, 14, 1, true]} />
                <meshBasicMaterial color="#fff3c4" transparent opacity={0.07} side={THREE.DoubleSide} depthWrite={false} />
              </mesh>
              <mesh position={[-0.72, 0.72, 4.9]} rotation={[Math.PI / 2 - 0.06, 0, 0]}>
                <coneGeometry args={[1.15, 5.4, 14, 1, true]} />
                <meshBasicMaterial color="#fff3c4" transparent opacity={0.07} side={THREE.DoubleSide} depthWrite={false} />
              </mesh>
            </>
          )}
        </>
      )}

      {/* Arka park / fren (stop) lambaları */}
      {arkaAcik && (
        <>
          <mesh position={[0.7, 0.95, -2.18]}>
            <boxGeometry args={[0.3, 0.14, 0.06]} />
            <meshBasicMaterial color={frenAktif ? '#ff2414' : '#8a1108'} toneMapped={false} />
          </mesh>
          <mesh position={[-0.7, 0.95, -2.18]}>
            <boxGeometry args={[0.3, 0.14, 0.06]} />
            <meshBasicMaterial color={frenAktif ? '#ff2414' : '#8a1108'} toneMapped={false} />
          </mesh>
          {frenAktif && <pointLight position={[0, 0.95, -2.5]} color="#ff2414" distance={6.5} intensity={4} />}
        </>
      )}

      {/* Geri vites beyaz lambaları */}
      {geriAktif && (
        <>
          <mesh position={[0.52, 0.91, -2.18]}>
            <boxGeometry args={[0.16, 0.1, 0.06]} />
            <meshBasicMaterial color="#f7fbff" toneMapped={false} />
          </mesh>
          <mesh position={[-0.52, 0.91, -2.18]}>
            <boxGeometry args={[0.16, 0.1, 0.06]} />
            <meshBasicMaterial color="#f7fbff" toneMapped={false} />
          </mesh>
        </>
      )}
    </group>
  );
}
