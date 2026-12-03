import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { PALETTE, SceneResourcePool, createRoundedBox } from './materials';
import { sampleWalkthroughRoute, scrollStore } from '../scrollStore';

interface Props {
  pool: SceneResourcePool;
  lowDetail: boolean;
}

interface StaffSpec {
  basePos: [number, number];
  axis: 'x' | 'z' | 'idle';
  amp: number;
  speed: number;
  phase: number;
  color: string;
}

const STAFF: StaffSpec[] = [
  { basePos: [-2.0, -0.3], axis: 'x', amp: 2.8, speed: 0.55, phase: 0.2, color: '#2D5E4F' }, // Nurse corridor
  { basePos: [3.2, -0.3], axis: 'x', amp: 2.2, speed: 0.45, phase: 1.7, color: '#1E3A5F' }, // Doctor
  { basePos: [0.4, 2.2], axis: 'idle', amp: 0, speed: 0.8, phase: 0, color: '#FAF8F3' }, // Receptionist
  { basePos: [-5.2, 2.1], axis: 'idle', amp: 0, speed: 0.9, phase: 1.1, color: '#2D5E4F' }, // Triage nurse
  { basePos: [-4.5, -3.5], axis: 'x', amp: 0.9, speed: 0.5, phase: 2.4, color: '#1E3A5F' }, // Resus doctor
  { basePos: [6.4, -3.2], axis: 'x', amp: 1.8, speed: 0.4, phase: 0.9, color: '#2D5E4F' }, // ICU nurse
  { basePos: [0.8, -1.2], axis: 'idle', amp: 0, speed: 0.7, phase: 2.0, color: '#FAF8F3' }, // Central station
];

interface TokenSpec {
  triageIndex: number; // 0..4
  path: 'west-resus' | 'south-triage' | 'center-treatment';
  speed: number;
  offset: number;
}

const TOKENS: TokenSpec[] = [
  { triageIndex: 0, path: 'west-resus', speed: 0.22, offset: 0.1 },
  { triageIndex: 1, path: 'south-triage', speed: 0.18, offset: 0.45 },
  { triageIndex: 2, path: 'center-treatment', speed: 0.16, offset: 0.72 },
  { triageIndex: 3, path: 'center-treatment', speed: 0.14, offset: 0.25 },
];

// Waiting Area Min-Heap demo tokens: [triageIndex, initialSlot, sortedSlot]
const WAITING_QUEUE_SLOTS = [-3.15, -2.55, -1.95, -1.35];
const WAITING_TOKENS = [
  { triageIndex: 2, initialSlot: 0, sortedSlot: 2 }, // Vishal (Level 3)
  { triageIndex: 1, initialSlot: 1, sortedSlot: 1 }, // Meera (Level 2)
  { triageIndex: 3, initialSlot: 2, sortedSlot: 3 }, // Darsh (Level 4)
  { triageIndex: 0, initialSlot: 3, sortedSlot: 0 }, // Priya (Level 1 Critical -> heap root!)
];

export const HospitalLife: React.FC<Props> = ({ pool, lowDetail }) => {
  const staffBodiesRef = useRef<THREE.InstancedMesh>(null);
  const staffHeadsRef = useRef<THREE.InstancedMesh>(null);
  const pulseBeadsRef = useRef<THREE.InstancedMesh>(null);
  const tokenRefs = useRef<(THREE.Mesh | null)[]>([]);
  const waitingTokenRefs = useRef<(THREE.Mesh | null)[]>([]);
  const waitingXRef = useRef<number[]>(WAITING_TOKENS.map((t) => WAITING_QUEUE_SLOTS[t.initialSlot]));
  const journeyGroupRef = useRef<THREE.Group>(null);
  const journeyTokenMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const journeyPosRef = useRef({ x: 0.4, z: 5.8 });
  const guideMatRefs = useRef<(THREE.MeshStandardMaterial | null)[]>([]);
  const pointsRef = useRef<THREE.Points>(null);

  const neutralCol = useMemo(() => new THREE.Color('#FAF8F3'), []);
  const criticalCol = useMemo(() => new THREE.Color(PALETTE.triage[0]), []);
  const workJourneyCol = useMemo(() => new THREE.Color(), []);

  const geometries = useMemo(() => {
    const body = pool.trackGeo(new THREE.CapsuleGeometry(0.14, 0.36, 4, 10));
    const head = pool.trackGeo(new THREE.SphereGeometry(0.12, 10, 10));
    const token = pool.trackGeo(new THREE.CapsuleGeometry(0.15, 0.28, 6, 12));
    const journeyRing = pool.trackGeo(new THREE.RingGeometry(0.24, 0.33, 24));
    journeyRing.rotateX(-Math.PI / 2);
    const guideLineEW = pool.trackGeo(createRoundedBox(14.5, 0.014, 0.06, 0.005, 1));
    const guideLineNS = pool.trackGeo(createRoundedBox(0.06, 0.014, 6.2, 0.005, 1));
    const pulseBead = pool.trackGeo(new THREE.SphereGeometry(0.065, 8, 8));

    // Subtle dust / light particles
    const count = 48;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 20;
      positions[i * 3 + 1] = 0.6 + Math.random() * 2.8;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 14;
    }
    const dustGeo = pool.trackGeo(new THREE.BufferGeometry());
    dustGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    return { body, head, token, journeyRing, guideLineEW, guideLineNS, pulseBead, dustGeo };
  }, [pool]);

  const materials = useMemo(() => {
    const bodyMat = pool.trackMat(new THREE.MeshStandardMaterial({ roughness: 0.65, metalness: 0.05 }));
    const headMat = pool.trackMat(new THREE.MeshStandardMaterial({ color: '#E8D5C4', roughness: 0.7 }));
    const beadMat = pool.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#FFF4DC',
        emissive: '#DFC496',
        emissiveIntensity: 1.8,
        toneMapped: false,
      })
    );
    const dustMat = pool.trackMat(
      new THREE.PointsMaterial({
        color: '#DFC496',
        size: 0.055,
        transparent: true,
        opacity: 0.38,
        depthWrite: false,
      })
    );
    return { bodyMat, headMat, beadMat, dustMat };
  }, [pool]);

  useEffect(() => {
    if (staffBodiesRef.current) {
      const col = new THREE.Color();
      STAFF.forEach((s, i) => {
        col.set(s.color);
        staffBodiesRef.current!.setColorAt(i, col);
      });
      if (staffBodiesRef.current.instanceColor) {
        staffBodiesRef.current.instanceColor.needsUpdate = true;
      }
    }
  }, []);

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.1);
    const t = clock.getElapsedTime();
    const dummy = new THREE.Object3D();

    // Update stylized doctors & nurses
    if (staffBodiesRef.current && staffHeadsRef.current) {
      STAFF.forEach((s, i) => {
        let x = s.basePos[0];
        let z = s.basePos[1];
        if (s.axis === 'x') x += Math.sin(t * s.speed + s.phase) * s.amp;
        else if (s.axis === 'z') z += Math.sin(t * s.speed + s.phase) * s.amp;

        const bob = Math.abs(Math.sin(t * (s.axis === 'idle' ? 1.8 : 4.2) + s.phase)) * 0.03;

        dummy.position.set(x, 0.42 + bob, z);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        staffBodiesRef.current!.setMatrixAt(i, dummy.matrix);

        dummy.position.set(x, 0.85 + bob, z);
        dummy.updateMatrix();
        staffHeadsRef.current!.setMatrixAt(i, dummy.matrix);
      });
      staffBodiesRef.current.instanceMatrix.needsUpdate = true;
      staffHeadsRef.current.instanceMatrix.needsUpdate = true;
    }

    // Update glowing patient tokens along triage paths
    TOKENS.forEach((tok, i) => {
      const mesh = tokenRefs.current[i];
      if (!mesh) return;
      const p = (t * tok.speed + tok.offset) % 1;
      let x = 0;
      let z = 0;
      if (tok.path === 'west-resus') {
        x = -8.2 + p * 4.5;
        z = p < 0.4 ? 0.7 : 0.7 - (p - 0.4) * 7.5;
      } else if (tok.path === 'south-triage') {
        x = 0.4 - p * 5.8;
        z = 4.9 - p * 2.2;
      } else {
        x = -2.0 + p * 8.2;
        z = -0.3 + Math.sin(p * Math.PI) * 1.6;
      }
      mesh.position.set(x, 0.36 + Math.sin(t * 3 + i) * 0.03, z);
    });

    // Waiting Area Min-Heap queue tokens: line up & re-sort when queue feature is on screen or simulated
    const shouldSortQueue =
      scrollStore.queueCritical || (scrollStore.featuresActive && scrollStore.featureFocus > 0.25);
    const queueLerp = 1 - Math.exp(-5.5 * dt);
    WAITING_TOKENS.forEach((wt, i) => {
      const mesh = waitingTokenRefs.current[i];
      if (!mesh) return;
      const slotIdx = shouldSortQueue ? wt.sortedSlot : wt.initialSlot;
      const targetX = WAITING_QUEUE_SLOTS[slotIdx];
      waitingXRef.current[i] += (targetX - waitingXRef.current[i]) * queueLerp;
      const arcZ = shouldSortQueue && wt.triageIndex === 0
        ? 3.15 + Math.sin(Math.min(1, Math.abs(targetX - waitingXRef.current[i])) * Math.PI) * 0.45
        : 3.15;
      mesh.position.set(waitingXRef.current[i], 0.36 + Math.sin(t * 2.5 + i) * 0.02, arcZ);
    });

    // Walkthrough Journey Patient Token
    if (journeyGroupRef.current) {
      const route = sampleWalkthroughRoute(scrollStore.walkthroughProgress);
      const jLerp = 1 - Math.exp(-8.0 * dt);
      journeyPosRef.current.x += (route.x - journeyPosRef.current.x) * jLerp;
      journeyPosRef.current.z += (route.z - journeyPosRef.current.z) * jLerp;
      journeyGroupRef.current.position.set(
        journeyPosRef.current.x,
        0.38 + Math.sin(t * 3.2) * 0.025,
        journeyPosRef.current.z
      );
      if (journeyTokenMatRef.current) {
        workJourneyCol.copy(neutralCol).lerp(criticalCol, route.triageAssigned);
        journeyTokenMatRef.current.color.copy(workJourneyCol);
        journeyTokenMatRef.current.emissive.copy(workJourneyCol);
        journeyTokenMatRef.current.emissiveIntensity = 0.55 + route.triageAssigned * 0.75;
      }
    }

    // Travelling pulse beads along East-West corridor guide lines
    if (pulseBeadsRef.current) {
      for (let i = 0; i < 6; i++) {
        const laneZ = -0.5 + (i % 3) * 0.16;
        const p = ((t * 0.25 + i * 0.17) % 1);
        dummy.position.set(-6.5 + p * 14.5, 0.11, laneZ);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        pulseBeadsRef.current.setMatrixAt(i, dummy.matrix);
      }
      pulseBeadsRef.current.instanceMatrix.needsUpdate = true;
    }

    // Boost floor guide line glow at night
    guideMatRefs.current.forEach((mat) => {
      if (mat) {
        mat.emissiveIntensity = 0.65 + scrollStore.night * 1.45;
      }
    });

    if (pointsRef.current && !lowDetail) {
      pointsRef.current.rotation.y = t * 0.015;
    }
  });

  return (
    <group>
      {/* Stylized Doctors & Nurses */}
      <instancedMesh ref={staffBodiesRef} args={[geometries.body, materials.bodyMat, STAFF.length]} />
      <instancedMesh ref={staffHeadsRef} args={[geometries.head, materials.headMat, STAFF.length]} />

      {/* Patient Tokens colored by Triage Levels */}
      {TOKENS.map((tok, i) => {
        const color = PALETTE.triage[tok.triageIndex];
        return (
          <mesh
            key={i}
            ref={(el) => {
              tokenRefs.current[i] = el;
            }}
            geometry={geometries.token}
          >
            <meshStandardMaterial
              color={color}
              emissive={color}
              emissiveIntensity={0.85}
              roughness={0.3}
              toneMapped={false}
            />
          </mesh>
        );
      })}

      {/* Waiting Area Min-Heap Demo Queue Tokens */}
      {WAITING_TOKENS.map((wt, i) => {
        const color = PALETTE.triage[wt.triageIndex];
        return (
          <mesh
            key={`wait-q-${i}`}
            ref={(el) => {
              waitingTokenRefs.current[i] = el;
            }}
            geometry={geometries.token}
            position={[WAITING_QUEUE_SLOTS[wt.initialSlot], 0.36, 3.15]}
          >
            <meshStandardMaterial
              color={color}
              emissive={color}
              emissiveIntensity={0.8}
              roughness={0.3}
              toneMapped={false}
            />
          </mesh>
        );
      })}

      {/* Guided Walkthrough Patient Token with Brass Halo */}
      <group ref={journeyGroupRef} position={[0.4, 0.38, 5.8]}>
        <mesh geometry={geometries.token} scale={[1.15, 1.15, 1.15]}>
          <meshStandardMaterial
            ref={journeyTokenMatRef}
            color="#FAF8F3"
            emissive="#FAF8F3"
            emissiveIntensity={0.55}
            roughness={0.25}
            toneMapped={false}
          />
        </mesh>
        <mesh geometry={geometries.journeyRing} position={[0, -0.26, 0]}>
          <meshStandardMaterial
            color={PALETTE.champagne}
            emissive={PALETTE.champagne}
            emissiveIntensity={1.1}
            toneMapped={false}
          />
        </mesh>
      </group>

      {/* Glowing Corridor Floor Guide Lines in Triage Colors */}
      {[0, 1, 2].map((idx) => {
        const col = PALETTE.triage[idx];
        return (
          <mesh
            key={`ew-${idx}`}
            geometry={geometries.guideLineEW}
            position={[0.7, 0.09, -0.5 + idx * 0.16]}
          >
            <meshStandardMaterial
              ref={(el) => {
                guideMatRefs.current[idx] = el;
              }}
              color={col}
              emissive={col}
              emissiveIntensity={0.75}
              toneMapped={false}
            />
          </mesh>
        );
      })}

      <mesh geometry={geometries.guideLineNS} position={[0.4, 0.09, 1.3]}>
        <meshStandardMaterial
          ref={(el) => {
            guideMatRefs.current[3] = el;
          }}
          color={PALETTE.triage[3]}
          emissive={PALETTE.triage[3]}
          emissiveIntensity={0.7}
          toneMapped={false}
        />
      </mesh>

      {/* Travelling Soft Light Pulses */}
      <instancedMesh ref={pulseBeadsRef} args={[geometries.pulseBead, materials.beadMat, 6]} />

      {/* Subtle Floating Dust / Light Particles (disabled on lowDetail) */}
      {!lowDetail && <points ref={pointsRef} geometry={geometries.dustGeo} material={materials.dustMat} />}
    </group>
  );
};
