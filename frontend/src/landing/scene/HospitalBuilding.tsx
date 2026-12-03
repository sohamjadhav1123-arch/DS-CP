import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { PALETTE, SceneResourcePool, createRoundedBox } from './materials';
import { scrollStore } from '../scrollStore';

interface Props {
  pool: SceneResourcePool;
}

export const HospitalBuilding: React.FC<Props> = ({ pool }) => {
  const stoneTilesRef = useRef<THREE.InstancedMesh>(null);
  const sageTilesRef = useRef<THREE.InstancedMesh>(null);
  const darkTilesRef = useRef<THREE.InstancedMesh>(null);
  const sconceMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const westDoorLeftRef = useRef<THREE.Mesh>(null);
  const westDoorRightRef = useRef<THREE.Mesh>(null);
  const southDoorLeftRef = useRef<THREE.Mesh>(null);
  const southDoorRightRef = useRef<THREE.Mesh>(null);

  const geometries = useMemo(() => {
    const tile = pool.trackGeo(createRoundedBox(0.95, 0.06, 0.95, 0.02, 1));
    const wallLong = pool.trackGeo(createRoundedBox(1, 2.2, 0.18, 0.04, 2));
    const glassPanel = pool.trackGeo(createRoundedBox(1, 1.9, 0.05, 0.01, 1));
    const brassFrame = pool.trackGeo(createRoundedBox(1, 0.05, 0.08, 0.01, 1));
    const doorLeaf = pool.trackGeo(createRoundedBox(0.8, 1.9, 0.06, 0.015, 1));
    const sconce = pool.trackGeo(createRoundedBox(0.35, 0.1, 0.12, 0.03, 2));
    const canopy = pool.trackGeo(createRoundedBox(2.4, 0.12, 2.6, 0.04, 2));
    return { tile, wallLong, glassPanel, brassFrame, doorLeaf, sconce, canopy };
  }, [pool]);

  const materials = useMemo(() => {
    const stoneMat = pool.trackMat(
      new THREE.MeshStandardMaterial({ color: '#EAE5DA', roughness: 0.72, metalness: 0.04 })
    );
    const sageMat = pool.trackMat(
      new THREE.MeshStandardMaterial({ color: '#D3E1DA', roughness: 0.65, metalness: 0.04 })
    );
    const darkMat = pool.trackMat(
      new THREE.MeshStandardMaterial({ color: '#1B2430', roughness: 0.35, metalness: 0.18 })
    );
    const wallMat = pool.trackMat(
      new THREE.MeshStandardMaterial({ color: '#F5F2EB', roughness: 0.7, metalness: 0.03 })
    );
    const brassMat = pool.trackMat(
      new THREE.MeshStandardMaterial({ color: PALETTE.champagne, roughness: 0.28, metalness: 0.85 })
    );
    const glassMat = pool.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: '#CFE0E8',
        transparent: true,
        opacity: 0.32,
        roughness: 0.08,
        metalness: 0.05,
        transmission: 0.2,
      })
    );
    const canopyMat = pool.trackMat(
      new THREE.MeshStandardMaterial({ color: '#F4F1EA', roughness: 0.55, metalness: 0.08 })
    );
    return { stoneMat, sageMat, darkMat, wallMat, brassMat, glassMat, canopyMat };
  }, [pool]);

  // Compute zoned floor tile positions
  const tileCoords = useMemo(() => {
    const stone: [number, number][] = [];
    const sage: [number, number][] = [];
    const dark: [number, number][] = [];

    for (let x = -7; x <= 9; x++) {
      for (let z = -6; z <= 4; z++) {
        // Resus Room (NW: x <= -2, z <= -2) & ICU Ward (NE: x >= 4, z <= -2) -> polished dark
        if ((x <= -2 && z <= -2) || (x >= 4 && z <= -2)) {
          dark.push([x, z]);
        }
        // Triage Bay (SW: x <= -2, z >= 1) & Treatment Rooms (SE/Center-South: x >= 4, z >= 0) -> sage
        else if ((x <= -2 && z >= 1) || (x >= 4 && z >= 0)) {
          sage.push([x, z]);
        }
        // Corridors, Reception, Waiting Area, Nurses' Station -> warm stone
        else {
          stone.push([x, z]);
        }
      }
    }
    return { stone, sage, dark };
  }, []);

  useEffect(() => {
    const dummy = new THREE.Object3D();
    const fill = (ref: React.RefObject<THREE.InstancedMesh>, coords: [number, number][]) => {
      if (!ref.current) return;
      coords.forEach(([x, z], i) => {
        dummy.position.set(x, 0.05, z);
        dummy.updateMatrix();
        ref.current!.setMatrixAt(i, dummy.matrix);
      });
      ref.current.instanceMatrix.needsUpdate = true;
    };
    fill(stoneTilesRef, tileCoords.stone);
    fill(sageTilesRef, tileCoords.sage);
    fill(darkTilesRef, tileCoords.dark);
  }, [tileCoords]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (sconceMatRef.current) {
      sconceMatRef.current.emissiveIntensity = 0.35 + scrollStore.night * 1.9;
    }

    // Periodic sliding door actuation synchronized with corridor token cycles
    const westOpen = Math.max(0, Math.sin(t * 0.85)) * 0.52;
    const southOpen = Math.max(0, Math.sin(t * 0.65 + 1.8)) * 0.52;

    if (westDoorLeftRef.current && westDoorRightRef.current) {
      westDoorLeftRef.current.position.z = 0.32 - westOpen;
      westDoorRightRef.current.position.z = 1.08 + westOpen;
    }
    if (southDoorLeftRef.current && southDoorRightRef.current) {
      southDoorLeftRef.current.position.x = 0.0 - southOpen;
      southDoorRightRef.current.position.x = 0.8 + southOpen;
    }
  });

  return (
    <group>
      {/* Zoned Instanced Floor Tiles */}
      <instancedMesh ref={stoneTilesRef} args={[geometries.tile, materials.stoneMat, tileCoords.stone.length]} />
      <instancedMesh ref={sageTilesRef} args={[geometries.tile, materials.sageMat, tileCoords.sage.length]} />
      <instancedMesh ref={darkTilesRef} args={[geometries.tile, materials.darkMat, tileCoords.dark.length]} />

      {/* Outer Perimeter Walls with Clean Door Openings */}
      {/* North Wall */}
      <mesh geometry={geometries.wallLong} material={materials.wallMat} position={[1, 1.15, -6.5]} scale={[17.2, 1, 1]} />

      {/* South Wall (with Main Reception Entrance gap at x = -0.4 to +1.2) */}
      <mesh geometry={geometries.wallLong} material={materials.wallMat} position={[-4.0, 1.15, 4.5]} scale={[7.2, 1, 1]} />
      <mesh geometry={geometries.wallLong} material={materials.wallMat} position={[5.4, 1.15, 4.5]} scale={[8.4, 1, 1]} />

      {/* West Wall (with Ambulance Bay Door gap at z = -0.1 to +1.5) */}
      <mesh geometry={geometries.wallLong} material={materials.wallMat} position={[-7.5, 1.15, -3.3]} scale={[0.18, 1, 6.4]} />
      <mesh geometry={geometries.wallLong} material={materials.wallMat} position={[-7.5, 1.15, 3.0]} scale={[0.18, 1, 3.0]} />

      {/* East Wall (with Discharge Exit gap at z = +1.2 to +2.8) */}
      <mesh geometry={geometries.wallLong} material={materials.wallMat} position={[9.5, 1.15, -2.65]} scale={[0.18, 1, 7.7]} />
      <mesh geometry={geometries.wallLong} material={materials.wallMat} position={[9.5, 1.15, 3.65]} scale={[0.18, 1, 1.7]} />

      {/* Discharge Exit Canopy (East Side) */}
      <group position={[10.65, 0, 2.0]}>
        <mesh geometry={geometries.canopy} material={materials.canopyMat} position={[0, 2.35, 0]} />
        <mesh geometry={geometries.brassFrame} material={materials.brassMat} position={[0, 2.41, 0]} scale={[2.42, 1, 2.62]} />
      </group>

      {/* Transparent Tinted Glass Partitions with Brass Frames */}
      {/* Resus Glass Partition */}
      <group position={[-4.5, 1.0, -1.5]}>
        <mesh geometry={geometries.glassPanel} material={materials.glassMat} scale={[5.6, 1, 1]} />
        <mesh geometry={geometries.brassFrame} material={materials.brassMat} position={[0, 0.96, 0]} scale={[5.6, 1, 1]} />
      </group>

      {/* ICU Glass Partition */}
      <group position={[6.5, 1.0, -1.5]}>
        <mesh geometry={geometries.glassPanel} material={materials.glassMat} scale={[5.4, 1, 1]} />
        <mesh geometry={geometries.brassFrame} material={materials.brassMat} position={[0, 0.96, 0]} scale={[5.4, 1, 1]} />
      </group>

      {/* Treatment Rooms Glass Corridor Wall */}
      <group position={[6.5, 1.0, 1.5]}>
        <mesh geometry={geometries.glassPanel} material={materials.glassMat} scale={[5.4, 1, 1]} />
        <mesh geometry={geometries.brassFrame} material={materials.brassMat} position={[0, 0.96, 0]} scale={[5.4, 1, 1]} />
      </group>

      {/* Sliding Glass Doors — West Ambulance Entrance */}
      <group position={[-7.5, 1.0, 0]}>
        <mesh ref={westDoorLeftRef} geometry={geometries.doorLeaf} material={materials.glassMat} rotation={[0, Math.PI / 2, 0]} position={[0, 0, 0.32]} />
        <mesh ref={westDoorRightRef} geometry={geometries.doorLeaf} material={materials.glassMat} rotation={[0, Math.PI / 2, 0]} position={[0, 0, 1.08]} />
      </group>

      {/* Sliding Glass Doors — South Main Entrance */}
      <group position={[0, 1.0, 4.5]}>
        <mesh ref={southDoorLeftRef} geometry={geometries.doorLeaf} material={materials.glassMat} position={[0.0, 0, 0]} />
        <mesh ref={southDoorRightRef} geometry={geometries.doorLeaf} material={materials.glassMat} position={[0.8, 0, 0]} />
      </group>

      {/* Warm Ceiling / Wall Sconce Light Strips (glow strongly at night) */}
      {[
        [-4.5, 2.25, -4.0],
        [1.0, 2.25, 0.0],
        [6.5, 2.25, -4.0],
        [6.5, 2.25, 2.5],
        [-4.5, 2.25, 2.5],
        [0.4, 2.25, 4.35],
      ].map(([x, y, z], idx) => (
        <mesh key={idx} geometry={geometries.sconce} position={[x, y, z]}>
          <meshStandardMaterial
            ref={idx === 0 ? sconceMatRef : undefined}
            color="#FFF2D6"
            emissive="#FFCF86"
            emissiveIntensity={0.6}
            toneMapped={false}
          />
        </mesh>
      ))}
    </group>
  );
};
