import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import {
  PALETTE,
  SceneResourcePool,
  createBrassSignTexture,
  createEcgMonitorTexture,
  createQueueBoardTexture,
  createRoundedBox,
} from './materials';
import { scrollStore } from '../scrollStore';

interface Props {
  pool: SceneResourcePool;
  lowDetail: boolean;
}

type RoomKey =
  | 'reception'
  | 'triage'
  | 'waiting'
  | 'resus'
  | 'treatment'
  | 'icu'
  | 'nurses'
  | 'pharmacy';

interface RoomMeta {
  key: RoomKey;
  label: string;
  detail: string;
  pos: [number, number, number];
}

const ROOMS: RoomMeta[] = [
  { key: 'reception', label: 'Reception', detail: 'O(1) Hash Registry Intake', pos: [0.4, 1.9, 2.9] },
  { key: 'triage', label: 'Triage Bay', detail: 'Acuity Assessment (Levels 1–5)', pos: [-5.4, 1.9, 2.7] },
  { key: 'waiting', label: 'Waiting Area', detail: 'Live Queue Display & Triage Lanes', pos: [-2.2, 1.9, 2.9] },
  { key: 'resus', label: 'Resus Room', detail: 'Critical Level-1 Priority Bays', pos: [-4.6, 1.9, -4.1] },
  { key: 'treatment', label: 'Treatment Rooms', detail: '4 Individual Care Suites', pos: [6.5, 1.9, 2.8] },
  { key: 'icu', label: 'Ward / ICU', detail: 'Continuous Telemetry Monitoring', pos: [6.5, 1.9, -4.1] },
  { key: 'nurses', label: "Nurses' Station", detail: 'Central Clinical Coordination', pos: [0.8, 1.9, -1.7] },
  { key: 'pharmacy', label: 'Pharmacy', detail: 'Rapid Clinical Dispensing', pos: [0.8, 1.9, -5.0] },
];

export const HospitalRooms: React.FC<Props> = ({ pool, lowDetail }) => {
  const [hoveredRoom, setHoveredRoom] = useState<RoomKey | null>(null);

  const chairsRef = useRef<THREE.InstancedMesh>(null);
  const bedsFrameRef = useRef<THREE.InstancedMesh>(null);
  const bedsMattressRef = useRef<THREE.InstancedMesh>(null);
  const monitorsRef = useRef<THREE.InstancedMesh>(null);
  const curtainsRef = useRef<THREE.InstancedMesh>(null);
  const resusGlowRef = useRef<THREE.MeshStandardMaterial>(null);
  const icuGlowRef = useRef<THREE.MeshStandardMaterial>(null);
  const monitorEmissiveRef = useRef<THREE.MeshStandardMaterial>(null);

  const roomGroupRefs = useRef<Record<string, THREE.Group | null>>({});

  const geometries = useMemo(() => {
    const chair = pool.trackGeo(createRoundedBox(0.42, 0.44, 0.42, 0.05, 2));
    const bedFrame = pool.trackGeo(createRoundedBox(0.86, 0.28, 1.65, 0.04, 2));
    const mattress = pool.trackGeo(createRoundedBox(0.78, 0.16, 1.54, 0.05, 2));
    const monitor = pool.trackGeo(createRoundedBox(0.32, 0.24, 0.06, 0.015, 1));
    const curtain = pool.trackGeo(createRoundedBox(0.05, 1.35, 1.5, 0.01, 1));
    const desk = pool.trackGeo(createRoundedBox(1.8, 0.72, 0.65, 0.08, 2));
    const curvedCounter = pool.trackGeo(new THREE.CylinderGeometry(1.15, 1.15, 0.74, 24, 1, false, -0.9, 1.8));
    const surgicalLamp = pool.trackGeo(new THREE.TorusGeometry(0.32, 0.05, 8, 20));
    surgicalLamp.rotateX(Math.PI / 2);
    const cart = pool.trackGeo(createRoundedBox(0.55, 0.68, 0.42, 0.04, 2));
    const scalePad = pool.trackGeo(createRoundedBox(0.45, 0.06, 0.45, 0.02, 1));
    const pot = pool.trackGeo(new THREE.CylinderGeometry(0.18, 0.14, 0.28, 10));
    const plant = pool.trackGeo(new THREE.DodecahedronGeometry(0.24, 1));
    const wallBoard = pool.trackGeo(createRoundedBox(1.75, 0.85, 0.08, 0.02, 1));
    const signPlate = pool.trackGeo(new THREE.PlaneGeometry(1.15, 0.28));
    const queueStrip = pool.trackGeo(createRoundedBox(0.22, 0.02, 1.9, 0.005, 1));
    const glowPad = pool.trackGeo(new THREE.PlaneGeometry(4.4, 3.4));
    glowPad.rotateX(-Math.PI / 2);

    return {
      chair,
      bedFrame,
      mattress,
      monitor,
      curtain,
      desk,
      curvedCounter,
      surgicalLamp,
      cart,
      scalePad,
      pot,
      plant,
      wallBoard,
      signPlate,
      queueStrip,
      glowPad,
    };
  }, [pool]);

  const textures = useMemo(() => {
    const queueBoard = pool.trackTex(createQueueBoardTexture());
    const ecg = pool.trackTex(createEcgMonitorTexture());
    const signs: Record<RoomKey, THREE.CanvasTexture> = {
      reception: pool.trackTex(createBrassSignTexture('Reception')),
      triage: pool.trackTex(createBrassSignTexture('Triage Bay')),
      waiting: pool.trackTex(createBrassSignTexture('Waiting')),
      resus: pool.trackTex(createBrassSignTexture('Resus Room')),
      treatment: pool.trackTex(createBrassSignTexture('Treatment')),
      icu: pool.trackTex(createBrassSignTexture('Ward / ICU')),
      nurses: pool.trackTex(createBrassSignTexture("Nurses' Stn")),
      pharmacy: pool.trackTex(createBrassSignTexture('Pharmacy')),
    };
    return { queueBoard, ecg, signs };
  }, [pool]);

  const materials = useMemo(() => {
    const chairMat = pool.trackMat(new THREE.MeshStandardMaterial({ color: '#C8A870', roughness: 0.55 }));
    const frameMat = pool.trackMat(new THREE.MeshStandardMaterial({ color: '#2B3542', roughness: 0.45, metalness: 0.35 }));
    const mattressMat = pool.trackMat(new THREE.MeshStandardMaterial({ color: '#FAF8F3', roughness: 0.8 }));
    const curtainMat = pool.trackMat(
      new THREE.MeshStandardMaterial({ color: '#DCE8E2', roughness: 0.9, transparent: true, opacity: 0.78 })
    );
    const deskMat = pool.trackMat(new THREE.MeshStandardMaterial({ color: '#EDE9DF', roughness: 0.45, metalness: 0.08 }));
    const brassMat = pool.trackMat(new THREE.MeshStandardMaterial({ color: PALETTE.champagne, roughness: 0.28, metalness: 0.82 }));
    const cartRedMat = pool.trackMat(new THREE.MeshStandardMaterial({ color: '#9E2A2B', roughness: 0.45 }));
    const plantMat = pool.trackMat(new THREE.MeshStandardMaterial({ color: PALETTE.sage, roughness: 0.85, flatShading: true }));
    const potMat = pool.trackMat(new THREE.MeshStandardMaterial({ color: '#6E5540', roughness: 0.8 }));
    const queueBoardMat = pool.trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.queueBoard,
        emissive: '#FFFFFF',
        emissiveMap: textures.queueBoard,
        emissiveIntensity: 0.7,
      })
    );
    return { chairMat, frameMat, mattressMat, curtainMat, deskMat, brassMat, cartRedMat, plantMat, potMat, queueBoardMat };
  }, [pool, textures]);

  // Positions for instanced chairs, beds, monitors, curtains
  const chairPositions = useMemo<[number, number, number][]>(() => {
    const arr: [number, number, number][] = [];
    // Waiting area: 3 rows x 3 chairs
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        arr.push([-3.1 + c * 0.65, 0.28, 2.0 + r * 0.75]);
      }
    }
    // Reception waiting chairs
    arr.push([1.8, 0.28, 3.6], [2.45, 0.28, 3.6]);
    return arr;
  }, []);

  const bedSpecs = useMemo<{ pos: [number, number, number]; curtainOffset?: number }[]>(() => {
    return [
      // Resus Room (2 beds)
      { pos: [-5.6, 0.22, -4.3] },
      { pos: [-3.5, 0.22, -4.3] },
      // 4 Treatment Rooms (South-East)
      { pos: [4.5, 0.22, 3.1], curtainOffset: 0.62 },
      { pos: [5.8, 0.22, 3.1], curtainOffset: 0.62 },
      { pos: [7.1, 0.22, 3.1], curtainOffset: 0.62 },
      { pos: [8.4, 0.22, 3.1], curtainOffset: 0.62 },
      // Ward / ICU (4 beds)
      { pos: [4.5, 0.22, -4.3], curtainOffset: 0.62 },
      { pos: [5.8, 0.22, -4.3], curtainOffset: 0.62 },
      { pos: [7.1, 0.22, -4.3], curtainOffset: 0.62 },
      { pos: [8.4, 0.22, -4.3], curtainOffset: 0.62 },
    ];
  }, []);

  useEffect(() => {
    const dummy = new THREE.Object3D();
    if (chairsRef.current) {
      chairPositions.forEach(([x, y, z], i) => {
        dummy.position.set(x, y, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        chairsRef.current!.setMatrixAt(i, dummy.matrix);
      });
      chairsRef.current.instanceMatrix.needsUpdate = true;
    }

    if (bedsFrameRef.current && bedsMattressRef.current && monitorsRef.current && curtainsRef.current) {
      let cIdx = 0;
      bedSpecs.forEach((b, i) => {
        const [x, y, z] = b.pos;
        dummy.position.set(x, y, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        bedsFrameRef.current!.setMatrixAt(i, dummy.matrix);

        dummy.position.set(x, y + 0.18, z);
        dummy.updateMatrix();
        bedsMattressRef.current!.setMatrixAt(i, dummy.matrix);

        dummy.position.set(x + 0.45, y + 0.72, z - 0.55);
        dummy.rotation.set(0, -0.35, 0);
        dummy.updateMatrix();
        monitorsRef.current!.setMatrixAt(i, dummy.matrix);

        if (b.curtainOffset !== undefined) {
          dummy.position.set(x + b.curtainOffset, 0.8, z);
          dummy.rotation.set(0, 0, 0);
          dummy.updateMatrix();
          curtainsRef.current!.setMatrixAt(cIdx++, dummy.matrix);
        }
      });
      bedsFrameRef.current.instanceMatrix.needsUpdate = true;
      bedsMattressRef.current.instanceMatrix.needsUpdate = true;
      monitorsRef.current.instanceMatrix.needsUpdate = true;
      curtainsRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [chairPositions, bedSpecs]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const nightBoost = 1 + scrollStore.night * 1.5;

    if (resusGlowRef.current) {
      const breathe = 0.22 + (Math.sin(t * 2.1) * 0.5 + 0.5) * 0.38;
      resusGlowRef.current.opacity = breathe * (0.45 + scrollStore.night * 0.55);
    }
    if (icuGlowRef.current) {
      icuGlowRef.current.opacity = 0.25 + scrollStore.night * 0.35;
    }
    if (monitorEmissiveRef.current) {
      monitorEmissiveRef.current.emissiveIntensity = (0.9 + Math.sin(t * 4) * 0.25) * nightBoost;
    }

    // Subtle lift on hovered room
    ROOMS.forEach((room) => {
      const grp = roomGroupRefs.current[room.key];
      if (!grp) return;
      const targetY = hoveredRoom === room.key ? 0.09 : 0;
      grp.position.y += (targetY - grp.position.y) * 0.16;
    });
  });

  const curtainCount = bedSpecs.filter((b) => b.curtainOffset !== undefined).length;

  return (
    <group>
      {/* Instanced Chairs (Waiting + Reception) */}
      <instancedMesh ref={chairsRef} args={[geometries.chair, materials.chairMat, chairPositions.length]} />

      {/* Instanced Beds, Mattresses, Monitors, Curtains */}
      <instancedMesh ref={bedsFrameRef} args={[geometries.bedFrame, materials.frameMat, bedSpecs.length]} />
      <instancedMesh ref={bedsMattressRef} args={[geometries.mattress, materials.mattressMat, bedSpecs.length]} />
      <instancedMesh ref={monitorsRef} args={[geometries.monitor, undefined, bedSpecs.length]}>
        <meshStandardMaterial
          ref={monitorEmissiveRef}
          map={textures.ecg}
          emissive="#2CE0A4"
          emissiveMap={textures.ecg}
          emissiveIntensity={1.1}
          toneMapped={false}
        />
      </instancedMesh>
      <instancedMesh ref={curtainsRef} args={[geometries.curtain, materials.curtainMat, curtainCount]} />

      {/* Interactive Room Zones with Furniture + Brass Name Plates + Hover Tooltip */}
      {ROOMS.map((room) => (
        <group
          key={room.key}
          ref={(el) => {
            roomGroupRefs.current[room.key] = el;
          }}
          onPointerOver={(e) => {
            e.stopPropagation();
            setHoveredRoom(room.key);
          }}
          onPointerOut={(e) => {
            e.stopPropagation();
            setHoveredRoom((curr) => (curr === room.key ? null : curr));
          }}
        >
          {/* Brass Room Nameplate */}
          <mesh geometry={geometries.signPlate} position={room.pos}>
            <meshBasicMaterial map={textures.signs[room.key]} side={THREE.DoubleSide} />
          </mesh>

          {/* Hovered floating label */}
          {hoveredRoom === room.key && (
            <Html position={[room.pos[0], room.pos[1] + 0.55, room.pos[2]]} center distanceFactor={14}>
              <div
                style={{
                  backgroundColor: 'rgba(17, 24, 32, 0.92)',
                  color: '#FAF8F3',
                  border: '1px solid #C8A870',
                  borderRadius: '8px',
                  padding: '6px 10px',
                  fontSize: '11px',
                  fontFamily: "'Plus Jakarta Sans', sans-serif",
                  whiteSpace: 'nowrap',
                  pointerEvents: 'none',
                  boxShadow: '0 8px 20px rgba(0,0,0,0.28)',
                }}
              >
                <div style={{ fontWeight: 700, color: '#DFC496' }}>{room.label}</div>
                <div style={{ fontSize: '10px', color: '#CBD5E1' }}>{room.detail}</div>
              </div>
            </Html>
          )}

          {/* Room-specific bespoke furniture */}
          {room.key === 'reception' && (
            <group position={[0.4, 0, 2.9]}>
              <mesh geometry={geometries.curvedCounter} material={materials.deskMat} position={[0, 0.42, 0]} rotation={[0, Math.PI, 0]} />
              <mesh geometry={geometries.monitor} position={[-0.35, 0.95, 0.25]}>
                <meshStandardMaterial color="#18202A" emissive="#7DA5D4" emissiveIntensity={0.8} />
              </mesh>
              <mesh geometry={geometries.monitor} position={[0.35, 0.95, 0.25]}>
                <meshStandardMaterial color="#18202A" emissive="#7DA5D4" emissiveIntensity={0.8} />
              </mesh>
              <mesh geometry={geometries.pot} material={materials.potMat} position={[1.45, 0.22, 0.4]} />
              <mesh geometry={geometries.plant} material={materials.plantMat} position={[1.45, 0.52, 0.4]} />
            </group>
          )}

          {room.key === 'triage' && (
            <group position={[-5.4, 0, 2.7]}>
              <mesh geometry={geometries.desk} material={materials.deskMat} position={[0.7, 0.42, 0.6]} scale={[0.65, 1, 0.8]} />
              <mesh geometry={geometries.cart} material={materials.brassMat} position={[-0.7, 0.4, -0.4]} />
              <mesh geometry={geometries.scalePad} material={materials.frameMat} position={[0.7, 0.1, -0.5]} />
              <mesh geometry={geometries.monitor} position={[0.7, 0.92, 0.6]}>
                <meshStandardMaterial color="#18202A" emissive="#3FE0A8" emissiveIntensity={0.9} />
              </mesh>
            </group>
          )}

          {room.key === 'waiting' && (
            <group position={[-2.2, 0, 2.9]}>
              {/* Wall Queue Display Screen */}
              <mesh geometry={geometries.wallBoard} material={materials.queueBoardMat} position={[0, 1.35, 1.45]} />
              {/* Glowing Triage Queue Lane Strips */}
              {PALETTE.triage.slice(0, 4).map((col, idx) => (
                <mesh
                  key={col}
                  geometry={geometries.queueStrip}
                  position={[-1.05 + idx * 0.55, 0.09, -1.25]}
                >
                  <meshStandardMaterial color={col} emissive={col} emissiveIntensity={0.85} toneMapped={false} />
                </mesh>
              ))}
              <mesh geometry={geometries.pot} material={materials.potMat} position={[-1.4, 0.22, 1.1]} />
              <mesh geometry={geometries.plant} material={materials.plantMat} position={[-1.4, 0.52, 1.1]} />
            </group>
          )}

          {room.key === 'resus' && (
            <group position={[-4.55, 0, -4.1]}>
              {/* Overhead Surgical Ring Lamps */}
              <mesh geometry={geometries.surgicalLamp} position={[-1.05, 1.75, -0.1]}>
                <meshStandardMaterial color="#FFFFFF" emissive="#FFF4DC" emissiveIntensity={1.5} toneMapped={false} />
              </mesh>
              <mesh geometry={geometries.surgicalLamp} position={[1.05, 1.75, -0.1]}>
                <meshStandardMaterial color="#FFFFFF" emissive="#FFF4DC" emissiveIntensity={1.5} toneMapped={false} />
              </mesh>
              {/* Crash Cart */}
              <mesh geometry={geometries.cart} material={materials.cartRedMat} position={[0, 0.4, -0.45]} />
              {/* Gentle Breathing Glow on Active Resus Room */}
              <mesh geometry={geometries.glowPad} position={[0, 0.095, 0]}>
                <meshStandardMaterial
                  ref={resusGlowRef}
                  color="#9E2A2B"
                  emissive="#E05555"
                  emissiveIntensity={1.1}
                  transparent
                  opacity={0.3}
                  depthWrite={false}
                />
              </mesh>
            </group>
          )}

          {room.key === 'icu' && !lowDetail && (
            <mesh geometry={geometries.glowPad} position={[6.5, 0.095, -4.1]} scale={[1.15, 1, 1]}>
              <meshStandardMaterial
                ref={icuGlowRef}
                color="#3A7CA5"
                emissive="#4CA6E0"
                emissiveIntensity={0.85}
                transparent
                opacity={0.28}
                depthWrite={false}
              />
            </mesh>
          )}

          {room.key === 'nurses' && (
            <group position={[0.8, 0, -1.7]}>
              <mesh geometry={geometries.curvedCounter} material={materials.deskMat} position={[0, 0.42, 0]} />
              <mesh geometry={geometries.monitor} position={[-0.35, 0.95, 0.45]}>
                <meshStandardMaterial color="#18202A" emissive="#C8A870" emissiveIntensity={0.8} />
              </mesh>
              <mesh geometry={geometries.monitor} position={[0.35, 0.95, 0.45]}>
                <meshStandardMaterial color="#18202A" emissive="#7DA5D4" emissiveIntensity={0.8} />
              </mesh>
            </group>
          )}

          {room.key === 'pharmacy' && (
            <group position={[0.8, 0, -5.0]}>
              <mesh geometry={geometries.desk} material={materials.deskMat} position={[0, 0.42, 0.35]} />
              <mesh geometry={geometries.desk} material={materials.brassMat} position={[0, 0.9, -0.65]} scale={[1.1, 1.4, 0.4]} />
            </group>
          )}
        </group>
      ))}
    </group>
  );
};
