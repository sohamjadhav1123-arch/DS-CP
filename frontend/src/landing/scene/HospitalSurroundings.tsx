import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import {
  PALETTE,
  SceneResourcePool,
  createHelipadTexture,
  createRoundedBox,
  createRoundedSlabGeometry,
} from './materials';
import { scrollStore } from '../scrollStore';

interface Props {
  pool: SceneResourcePool;
  lowDetail: boolean;
}

const TREE_POSITIONS: [number, number, number][] = [
  [-10.4, 0, -6.2],
  [-9.2, 0, -7.1],
  [-6.8, 0, -7.3],
  [-2.4, 0, -7.4],
  [2.5, 0, -7.4],
  [10.4, 0, -5.8],
  [10.6, 0, 1.2],
  [-10.5, 0, 3.8],
  [9.8, 0, 3.8],
];

const SHRUB_POSITIONS: [number, number, number][] = [
  [-7.9, 0, 4.7],
  [-6.8, 0, 4.7],
  [4.8, 0, 4.7],
  [6.0, 0, 4.7],
  [7.2, 0, 4.7],
  [10.2, 0, -2.5],
  [10.2, 0, -0.8],
  [-4.6, 0, -7.2],
  [0.2, 0, -7.2],
  [5.4, 0, -7.2],
];

export const HospitalSurroundings: React.FC<Props> = ({ pool, lowDetail }) => {
  const beaconRef = useRef<THREE.MeshStandardMaterial>(null);
  const treesTrunkRef = useRef<THREE.InstancedMesh>(null);
  const treesCrownRef = useRef<THREE.InstancedMesh>(null);
  const shrubsRef = useRef<THREE.InstancedMesh>(null);
  const roadDashRef = useRef<THREE.InstancedMesh>(null);

  const geometries = useMemo(() => {
    const baseSlab = pool.trackGeo(createRoundedSlabGeometry(24, 17, 1.05, 1.4, 0.12));
    const brassRim = pool.trackGeo(createRoundedSlabGeometry(24.16, 17.16, 0.08, 1.45, 0.02));
    const road = pool.trackGeo(createRoundedBox(22.4, 0.05, 2.2, 0.02, 1));
    const forecourt = pool.trackGeo(createRoundedBox(8.2, 0.06, 1.5, 0.03, 1));
    const lawn = pool.trackGeo(createRoundedBox(1, 0.05, 1, 0.02, 1));
    const dash = pool.trackGeo(createRoundedBox(0.85, 0.015, 0.12, 0.005, 1));
    const trunk = pool.trackGeo(new THREE.CylinderGeometry(0.11, 0.15, 0.9, 8));
    const crown = pool.trackGeo(new THREE.DodecahedronGeometry(0.62, 1));
    const shrub = pool.trackGeo(new THREE.DodecahedronGeometry(0.28, 1));
    const canopy = pool.trackGeo(createRoundedBox(3.4, 0.14, 4.6, 0.05, 2));
    const pillar = pool.trackGeo(new THREE.CylinderGeometry(0.08, 0.08, 2.5, 10));
    const ambBody = pool.trackGeo(createRoundedBox(1.9, 0.85, 1.05, 0.1, 3));
    const ambCab = pool.trackGeo(createRoundedBox(0.75, 0.65, 0.98, 0.1, 3));
    const ambStripe = pool.trackGeo(createRoundedBox(1.92, 0.14, 1.07, 0.02, 1));
    const wheel = pool.trackGeo(new THREE.CylinderGeometry(0.2, 0.2, 0.12, 12));
    wheel.rotateX(Math.PI / 2);
    const beacon = pool.trackGeo(new THREE.CapsuleGeometry(0.06, 0.1, 4, 8));
    const roofCutaway = pool.trackGeo(createRoundedBox(5.5, 0.16, 5.1, 0.06, 2));
    const helipad = pool.trackGeo(new THREE.PlaneGeometry(3.5, 3.5));
    helipad.rotateX(-Math.PI / 2);

    return {
      baseSlab,
      brassRim,
      road,
      forecourt,
      lawn,
      dash,
      trunk,
      crown,
      shrub,
      canopy,
      pillar,
      ambBody,
      ambCab,
      ambStripe,
      wheel,
      beacon,
      roofCutaway,
      helipad,
    };
  }, [pool]);

  const helipadTex = useMemo(() => pool.trackTex(createHelipadTexture()), [pool]);

  const materials = useMemo(() => {
    const slabMat = pool.trackMat(
      new THREE.MeshStandardMaterial({ color: '#EAE5DA', roughness: 0.85, metalness: 0.05 })
    );
    const brassMat = pool.trackMat(
      new THREE.MeshStandardMaterial({ color: PALETTE.champagne, roughness: 0.3, metalness: 0.82 })
    );
    const roadMat = pool.trackMat(
      new THREE.MeshStandardMaterial({ color: '#262E37', roughness: 0.9, metalness: 0.05 })
    );
    const forecourtMat = pool.trackMat(
      new THREE.MeshStandardMaterial({ color: '#D8D2C5', roughness: 0.8, metalness: 0.04 })
    );
    const lawnMat = pool.trackMat(
      new THREE.MeshStandardMaterial({ color: PALETTE.lawn, roughness: 0.92, metalness: 0.0 })
    );
    const dashMat = pool.trackMat(
      new THREE.MeshStandardMaterial({ color: '#E8DFCE', roughness: 0.6 })
    );
    const trunkMat = pool.trackMat(
      new THREE.MeshStandardMaterial({ color: PALETTE.wood, roughness: 0.9 })
    );
    const crownMat = pool.trackMat(
      new THREE.MeshStandardMaterial({ color: PALETTE.foliageA, roughness: 0.85, flatShading: true })
    );
    const shrubMat = pool.trackMat(
      new THREE.MeshStandardMaterial({ color: PALETTE.foliageB, roughness: 0.88, flatShading: true })
    );
    const canopyMat = pool.trackMat(
      new THREE.MeshStandardMaterial({ color: '#F3EFE6', roughness: 0.5, metalness: 0.1 })
    );
    const ambMat = pool.trackMat(
      new THREE.MeshStandardMaterial({ color: '#FAF8F4', roughness: 0.35, metalness: 0.1 })
    );
    const ambStripeMat = pool.trackMat(
      new THREE.MeshStandardMaterial({ color: '#9E2A2B', roughness: 0.4 })
    );
    const wheelMat = pool.trackMat(
      new THREE.MeshStandardMaterial({ color: '#14191F', roughness: 0.8 })
    );
    const roofMat = pool.trackMat(
      new THREE.MeshStandardMaterial({ color: '#DED9CE', roughness: 0.75, metalness: 0.08 })
    );
    const helipadMat = pool.trackMat(
      new THREE.MeshStandardMaterial({ map: helipadTex, roughness: 0.65, metalness: 0.1 })
    );

    return {
      slabMat,
      brassMat,
      roadMat,
      forecourtMat,
      lawnMat,
      dashMat,
      trunkMat,
      crownMat,
      shrubMat,
      canopyMat,
      ambMat,
      ambStripeMat,
      wheelMat,
      roofMat,
      helipadMat,
    };
  }, [pool, helipadTex]);

  useEffect(() => {
    const dummy = new THREE.Object3D();
    const activeTrees = lowDetail ? TREE_POSITIONS.slice(0, 5) : TREE_POSITIONS;
    if (treesTrunkRef.current && treesCrownRef.current) {
      activeTrees.forEach(([x, y, z], i) => {
        const s = 0.85 + (i % 3) * 0.18;
        dummy.position.set(x, y + 0.45 * s, z);
        dummy.scale.set(s, s, s);
        dummy.updateMatrix();
        treesTrunkRef.current!.setMatrixAt(i, dummy.matrix);

        dummy.position.set(x, y + 1.15 * s, z);
        dummy.scale.set(s * 1.05, s * 1.15, s * 1.05);
        dummy.updateMatrix();
        treesCrownRef.current!.setMatrixAt(i, dummy.matrix);
      });
      treesTrunkRef.current.instanceMatrix.needsUpdate = true;
      treesCrownRef.current.instanceMatrix.needsUpdate = true;
    }

    const activeShrubs = lowDetail ? SHRUB_POSITIONS.slice(0, 5) : SHRUB_POSITIONS;
    if (shrubsRef.current) {
      activeShrubs.forEach(([x, y, z], i) => {
        const s = 0.85 + (i % 2) * 0.25;
        dummy.position.set(x, y + 0.22 * s, z);
        dummy.scale.set(s * 1.2, s * 0.85, s);
        dummy.updateMatrix();
        shrubsRef.current!.setMatrixAt(i, dummy.matrix);
      });
      shrubsRef.current.instanceMatrix.needsUpdate = true;
    }

    if (roadDashRef.current) {
      for (let i = 0; i < 11; i++) {
        dummy.position.set(-9.5 + i * 1.9, 0.04, 6.45);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        roadDashRef.current.setMatrixAt(i, dummy.matrix);
      }
      roadDashRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [lowDetail]);

  useFrame(({ clock }) => {
    if (beaconRef.current) {
      const pulse = Math.sin(clock.getElapsedTime() * 6.5) > 0 ? 1 : 0.15;
      const nightBoost = 1 + scrollStore.night * 1.4;
      beaconRef.current.emissiveIntensity = pulse * 2.2 * nightBoost;
    }
  });

  const treeCount = lowDetail ? 5 : TREE_POSITIONS.length;
  const shrubCount = lowDetail ? 5 : SHRUB_POSITIONS.length;

  return (
    <group>
      {/* Thick rounded architectural presentation base slab + brass edge */}
      <mesh geometry={geometries.baseSlab} material={materials.slabMat} position={[0, -1.06, 0]} receiveShadow />
      <mesh geometry={geometries.brassRim} material={materials.brassMat} position={[0, -0.09, 0]} />

      {/* Short Road & Dashed Lane Markings */}
      <mesh geometry={geometries.road} material={materials.roadMat} position={[0, 0.01, 6.45]} />
      <instancedMesh
        ref={roadDashRef}
        args={[geometries.dash, materials.dashMat, 11]}
        frustumCulled={false}
      />

      {/* Paved Forecourt */}
      <mesh geometry={geometries.forecourt} material={materials.forecourtMat} position={[0.4, 0.015, 4.95]} />

      {/* Manicured Lawn Patches */}
      <mesh geometry={geometries.lawn} material={materials.lawnMat} position={[-9.3, 0.01, -4.8]} scale={[3.2, 1, 5.2]} />
      <mesh geometry={geometries.lawn} material={materials.lawnMat} position={[0.5, 0.01, -7.25]} scale={[15.5, 1, 1.3]} />
      <mesh geometry={geometries.lawn} material={materials.lawnMat} position={[7.4, 0.01, 4.85]} scale={[4.8, 1, 1.1]} />

      {/* Instanced Low-Poly Trees & Shrubs */}
      <instancedMesh ref={treesTrunkRef} args={[geometries.trunk, materials.trunkMat, treeCount]} />
      <instancedMesh ref={treesCrownRef} args={[geometries.crown, materials.crownMat, treeCount]} />
      <instancedMesh ref={shrubsRef} args={[geometries.shrub, materials.shrubMat, shrubCount]} />

      {/* Ambulance Bay Canopy & Pillars (West Forecourt) */}
      <group position={[-9.15, 0, 0.7]}>
        <mesh geometry={geometries.canopy} material={materials.canopyMat} position={[0, 2.55, 0]} />
        <mesh geometry={geometries.pillar} material={materials.brassMat} position={[-1.4, 1.25, -1.9]} />
        <mesh geometry={geometries.pillar} material={materials.brassMat} position={[-1.4, 1.25, 1.9]} />

        {/* Parked Procedural Ambulance */}
        <group position={[0.05, 0.22, 0.2]} rotation={[0, Math.PI / 2, 0]}>
          <mesh geometry={geometries.ambBody} material={materials.ambMat} position={[-0.3, 0.48, 0]} />
          <mesh geometry={geometries.ambCab} material={materials.ambMat} position={[0.92, 0.38, 0]} />
          <mesh geometry={geometries.ambStripe} material={materials.ambStripeMat} position={[-0.3, 0.44, 0]} />
          {/* Wheels */}
          <mesh geometry={geometries.wheel} material={materials.wheelMat} position={[-0.85, 0, 0.52]} />
          <mesh geometry={geometries.wheel} material={materials.wheelMat} position={[-0.85, 0, -0.52]} />
          <mesh geometry={geometries.wheel} material={materials.wheelMat} position={[0.85, 0, 0.52]} />
          <mesh geometry={geometries.wheel} material={materials.wheelMat} position={[0.85, 0, -0.52]} />
          {/* Blinking Emergency Beacon */}
          <mesh geometry={geometries.beacon} position={[0.75, 0.76, 0]}>
            <meshStandardMaterial
              ref={beaconRef}
              color="#D94848"
              emissive="#FF4444"
              emissiveIntensity={2}
              toneMapped={false}
            />
          </mesh>
        </group>
      </group>

      {/* Cutaway Partial Roof + Helipad "H" on North-East Corner */}
      <group position={[6.85, 2.48, -3.95]}>
        <mesh geometry={geometries.roofCutaway} material={materials.roofMat} />
        <mesh geometry={geometries.helipad} material={materials.helipadMat} position={[0, 0.095, 0]} />
      </group>
    </group>
  );
};
