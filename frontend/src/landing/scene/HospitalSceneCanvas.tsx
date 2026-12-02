import React, { Component, ErrorInfo, ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows } from '@react-three/drei';
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing';
import { createResourcePool } from './materials';
import { HospitalSurroundings } from './HospitalSurroundings';
import { HospitalBuilding } from './HospitalBuilding';
import { HospitalRooms } from './HospitalRooms';
import { HospitalLife } from './HospitalLife';
import { sampleWalkthroughRoute, scrollStore } from '../scrollStore';

declare global {
  interface Window {
    __SMARTER_3D_STATS__?: {
      calls: number;
      triangles: number;
      fps: number;
      lowDetail: boolean;
    };
  }
}

class SceneErrorBoundary extends Component<
  { children: ReactNode; onError: () => void },
  { hasError: boolean }
> {
  public state = { hasError: false };
  public static getDerivedStateFromError() {
    return { hasError: true };
  }
  public componentDidCatch(error: Error, info: ErrorInfo) {
    console.warn('3D scene fallback triggered:', error, info);
    this.props.onError();
  }
  public render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

interface RigProps {
  lowDetail: boolean;
  onLowFps: () => void;
}

const SceneRigAndTelemetry: React.FC<RigProps> = ({ lowDetail, onLowFps }) => {
  const { camera, scene, gl } = useThree();
  const keyLightRef = useRef<THREE.DirectionalLight>(null);
  const fillLightRef = useRef<THREE.DirectionalLight>(null);
  const hemiLightRef = useRef<THREE.HemisphereLight>(null);
  const pointerRef = useRef({ x: 0, y: 0 });
  const fpsWindowRef = useRef({ frames: 0, elapsed: 0, triggered: false });
  const lastRenderStatsRef = useRef({ calls: 0, triangles: 0 });
  const lookTargetRef = useRef(new THREE.Vector3(-0.8, 0.2, 0.2));
  const desiredPosRef = useRef(new THREE.Vector3(11.2, 14.4, 18.2));
  const desiredLookRef = useRef(new THREE.Vector3(-0.8, 0.2, 0.2));
  const nightPosVec = useMemo(() => new THREE.Vector3(), []);
  const nightLookVec = useMemo(() => new THREE.Vector3(0.6, 0.2, 0.0), []);

  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    pmrem.compileEquirectangularShader();

    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color('#E8E2D7');

    const planeGeo = new THREE.PlaneGeometry(1, 1);
    const makePanel = (
      colorHex: string,
      intensity: number,
      pos: [number, number, number],
      rot: [number, number, number],
      scale: [number, number, number]
    ) => {
      const mat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(colorHex).multiplyScalar(intensity),
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(planeGeo, mat);
      mesh.position.set(...pos);
      mesh.rotation.set(...rot);
      mesh.scale.set(...scale);
      envScene.add(mesh);
      return mat;
    };

    const mats = [
      makePanel('#FFF8EC', 1.6, [0, 10, 4], [Math.PI / 2, 0, 0], [20, 12, 1]),
      makePanel('#D9E6F2', 0.9, [-12, 6, -6], [0, Math.PI / 2, 0], [14, 8, 1]),
      makePanel('#E6D2AE', 0.8, [12, 5, 6], [0, -Math.PI / 2, 0], [12, 6, 1]),
    ];

    const envRT = pmrem.fromScene(envScene, 0.04);
    const prevEnv = scene.environment;
    scene.environment = envRT.texture;

    return () => {
      scene.environment = prevEnv;
      envRT.dispose();
      pmrem.dispose();
      planeGeo.dispose();
      mats.forEach((m) => m.dispose());
    };
  }, [gl, scene]);

  useEffect(() => {
    const prevOnAfterRender = scene.onAfterRender;
    scene.onAfterRender = (renderer, s, c, geo, mat, grp) => {
      prevOnAfterRender?.(renderer, s, c, geo, mat, grp);
      if (renderer.info.render.calls > 2) {
        lastRenderStatsRef.current = {
          calls: renderer.info.render.calls,
          triangles: renderer.info.render.triangles,
        };
      }
    };
    return () => {
      scene.onAfterRender = prevOnAfterRender;
    };
  }, [scene]);

  const dayBg = useMemo(() => new THREE.Color('#F6F4EF'), []);
  const nightBg = useMemo(() => new THREE.Color('#0C1015'), []);
  const dayKeyCol = useMemo(() => new THREE.Color('#FFF6E6'), []);
  const nightKeyCol = useMemo(() => new THREE.Color('#8BA9D0'), []);
  const workColor = useMemo(() => new THREE.Color(), []);

  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      pointerRef.current.x = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
      pointerRef.current.y = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    return () => window.removeEventListener('pointermove', onPointerMove);
  }, []);

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.1);
    const t = clock.getElapsedTime();
    const night = scrollStore.night;

    // Interpolate background, fog & lighting from warm alabaster day to deep obsidian night
    workColor.copy(dayBg).lerp(nightBg, night);
    if (scene.background && scene.background instanceof THREE.Color) {
      scene.background.copy(workColor);
    }
    if (scene.fog && scene.fog instanceof THREE.Fog) {
      scene.fog.color.copy(workColor);
    }
    if (keyLightRef.current) {
      keyLightRef.current.intensity = THREE.MathUtils.lerp(1.75, 0.42, night);
      keyLightRef.current.color.copy(dayKeyCol).lerp(nightKeyCol, night);
    }
    if (fillLightRef.current) {
      fillLightRef.current.intensity = THREE.MathUtils.lerp(0.65, 0.3, night);
    }
    if (hemiLightRef.current) {
      hemiLightRef.current.intensity = THREE.MathUtils.lerp(0.95, 0.25, night);
    }

    // Guided-tour camera keyframes: Hero -> Features (Reception/Triage/Waiting) -> Walkthrough -> Night
    const desiredPos = desiredPosRef.current;
    const desiredLook = desiredLookRef.current;

    if (scrollStore.walkthroughActive) {
      const route = sampleWalkthroughRoute(scrollStore.walkthroughProgress);
      const wx = route.x + 1.8;
      const wz = route.z + 0.4;
      desiredPos.set(wx + 2.6, 5.8, wz + 7.4);
      desiredLook.set(wx, 0.4, wz);
    } else if (scrollStore.featuresActive) {
      const f = Math.max(0, Math.min(1, scrollStore.featureFocus));
      if (f < 0.45) {
        const s = THREE.MathUtils.smoothstep(f / 0.45, 0, 1);
        desiredPos.set(
          THREE.MathUtils.lerp(4.2, -4.0, s),
          THREE.MathUtils.lerp(6.2, 5.8, s),
          THREE.MathUtils.lerp(10.8, 10.2, s)
        );
        desiredLook.set(
          THREE.MathUtils.lerp(2.2, -3.6, s),
          0.35,
          THREE.MathUtils.lerp(3.3, 3.1, s)
        );
      } else {
        const s = THREE.MathUtils.smoothstep((f - 0.45) / 0.55, 0, 1);
        desiredPos.set(
          THREE.MathUtils.lerp(-4.0, -0.6, s),
          THREE.MathUtils.lerp(5.8, 6.0, s),
          THREE.MathUtils.lerp(10.2, 10.8, s)
        );
        desiredLook.set(
          THREE.MathUtils.lerp(-3.6, -0.4, s),
          0.35,
          THREE.MathUtils.lerp(3.1, 3.3, s)
        );
      }
    } else {
      // Hero slow wide aerial view with gentle idle orbital motion
      desiredPos.set(
        11.2 + Math.sin(t * 0.2) * 0.65,
        14.4 + Math.cos(t * 0.15) * 0.35,
        18.2
      );
      desiredLook.set(-0.8, 0.2, 0.2);
    }

    // Night pull-up & pull-out blend
    if (night > 0.005) {
      const nightBlend = THREE.MathUtils.smoothstep(night, 0, 1);
      nightPosVec.set(-9.2 + Math.sin(t * 0.14) * 0.5, 16.5, 21.2);
      desiredPos.lerp(nightPosVec, nightBlend);
      desiredLook.lerp(nightLookVec, nightBlend);
    }

    // Gentle pointer parallax
    desiredPos.x += pointerRef.current.x * 0.55;
    desiredPos.y -= pointerRef.current.y * 0.32;

    // Frame-rate independent lerp so transitions are smooth and reversible
    const camLerp = 1 - Math.exp(-4.2 * dt);
    camera.position.lerp(desiredPos, camLerp);
    lookTargetRef.current.lerp(desiredLook, camLerp);
    camera.lookAt(lookTargetRef.current);

    // Performance monitor & telemetry
    const win = fpsWindowRef.current;
    win.frames += 1;
    win.elapsed += dt;
    if (win.elapsed >= 1.5) {
      const avgFps = Math.round(win.frames / win.elapsed);
      window.__SMARTER_3D_STATS__ = {
        calls: lastRenderStatsRef.current.calls || gl.info.render.calls,
        triangles: lastRenderStatsRef.current.triangles || gl.info.render.triangles,
        fps: avgFps,
        lowDetail,
      };
      if (!win.triggered && avgFps < 28 && !lowDetail) {
        win.triggered = true;
        onLowFps();
      }
      win.frames = 0;
      win.elapsed = 0;
    } else if (!window.__SMARTER_3D_STATS__) {
      window.__SMARTER_3D_STATS__ = {
        calls: lastRenderStatsRef.current.calls || gl.info.render.calls,
        triangles: lastRenderStatsRef.current.triangles || gl.info.render.triangles,
        fps: 60,
        lowDetail,
      };
    }
  });

  return (
    <>
      <color attach="background" args={['#F6F4EF']} />
      <fog attach="fog" args={['#F6F4EF', 24, 58]} />
      <hemisphereLight ref={hemiLightRef} args={['#FFFDF8', '#D7D0C3', 0.95]} />
      <directionalLight ref={keyLightRef} position={[14, 20, 12]} intensity={1.75} color="#FFF6E6" />
      <directionalLight ref={fillLightRef} position={[-14, 12, -10]} intensity={0.65} color="#D7E6F5" />

      <ContactShadows
        position={[0, -0.02, 0]}
        opacity={0.32}
        scale={32}
        blur={2.4}
        far={5}
        resolution={256}
        frames={1}
      />
    </>
  );
};

interface HospitalSceneCanvasProps {
  onFallback?: () => void;
}

const HospitalSceneCanvas: React.FC<HospitalSceneCanvasProps> = ({ onFallback }) => {
  const pool = useMemo(() => createResourcePool(), []);
  const glRef = useRef<THREE.WebGLRenderer | null>(null);
  const [paused, setPaused] = useState(false);
  const [lowDetail, setLowDetail] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth <= 768 : false
  );
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const onVisibility = () => {
      setPaused(document.hidden);
    };
    const onResize = () => {
      if (window.innerWidth <= 768) {
        setLowDetail(true);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('resize', onResize, { passive: true });

    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('resize', onResize);
      pool.disposeAll();
      if (glRef.current) {
        glRef.current.dispose();
        glRef.current = null;
      }
      delete window.__SMARTER_3D_STATS__;
    };
  }, [pool]);

  if (failed) return null;

  return (
    <div className="landing-canvas-layer" aria-hidden="true">
      <SceneErrorBoundary
        onError={() => {
          setFailed(true);
          onFallback?.();
        }}
      >
        <Canvas
          dpr={[1, 1.75]}
          frameloop={paused ? 'never' : 'always'}
          camera={{ position: [11.5, 14.5, 17.5], fov: 35, near: 0.5, far: 100 }}
          gl={{ antialias: true, powerPreference: 'high-performance', alpha: true }}
          onCreated={({ gl }) => {
            glRef.current = gl;
            gl.domElement.addEventListener(
              'webglcontextlost',
              (e) => {
                e.preventDefault();
                setFailed(true);
                onFallback?.();
              },
              false
            );
          }}
        >
          <SceneRigAndTelemetry lowDetail={lowDetail} onLowFps={() => setLowDetail(true)} />

          <group position={[1.8, -0.45, 0.4]}>
            <HospitalSurroundings pool={pool} lowDetail={lowDetail} />
            <HospitalBuilding pool={pool} />
            <HospitalRooms pool={pool} lowDetail={lowDetail} />
            <HospitalLife pool={pool} lowDetail={lowDetail} />
          </group>

          {!lowDetail && (
            <EffectComposer multisampling={0}>
              <Bloom intensity={0.28} luminanceThreshold={0.92} mipmapBlur />
              <Vignette eskil={false} offset={0.24} darkness={0.32} />
            </EffectComposer>
          )}
        </Canvas>
      </SceneErrorBoundary>
    </div>
  );
};

export default HospitalSceneCanvas;
