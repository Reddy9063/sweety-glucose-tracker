import { Canvas, useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { cn } from '@/lib/utils';
import { SceneErrorBoundary } from './SceneErrorBoundary';
import { StaticProgressFallback } from './StaticProgressFallback';
import { supportsWebGL, useInViewport, usePrefersReducedMotion } from './webgl';

function createSmallDropletGeometry(): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 22; i++) {
    const t = i / 22;
    const y = (t - 0.36) * 0.78;
    const r = t < 0.001 || t > 0.999 ? 0.002 : Math.sin(t * Math.PI) * Math.pow(1 - t, 0.56) * 0.36;
    pts.push(new THREE.Vector2(Math.max(r, 0.001), y));
  }
  const geo = new THREE.LatheGeometry(pts, 28);
  geo.computeVertexNormals();
  return geo;
}

// Tasteful ambient lighting temperature shift reflecting morning -> midday -> evening -> night
const TIME_MOOD_COLORS = ['#FFF6E6', '#F4FAF8', '#FCEFE3', '#E3ECEA'] as const;

interface DialProps {
  completedSlots: boolean[];
  pulseKey: number;
  reducedMotion: boolean;
}

function ProgressDial({ completedSlots, pulseKey, reducedMotion }: DialProps) {
  const groupRef = useRef<THREE.Group>(null);
  const dropletRef = useRef<THREE.Mesh>(null);
  const rippleRef = useRef<THREE.Mesh>(null);
  const rippleProgress = useRef(1); // 1 = idle/hidden
  const prevPulseKey = useRef(pulseKey);

  const dropletGeo = useMemo(() => createSmallDropletGeometry(), []);

  useEffect(() => {
    return () => {
      dropletGeo.dispose();
    };
  }, [dropletGeo]);

  useEffect(() => {
    if (pulseKey !== prevPulseKey.current) {
      prevPulseKey.current = pulseKey;
      rippleProgress.current = 0;
    }
  }, [pulseKey]);

  const completedCount = completedSlots.filter(Boolean).length;
  const activeMoodIndex = Math.max(
    0,
    completedSlots.lastIndexOf(true) !== -1 ? completedSlots.lastIndexOf(true) : 0,
  );
  const moodTint = TIME_MOOD_COLORS[activeMoodIndex] ?? '#F4FAF8';

  const nodePositions = useMemo(() => {
    // 4 slots arranged cleanly clockwise from top-left (Morning -> After breakfast -> After lunch -> After dinner)
    const angles = [135, 45, -45, -135];
    const radius = 0.92;
    return angles.map((deg) => {
      const rad = (deg * Math.PI) / 180;
      return [Math.cos(rad) * radius, Math.sin(rad) * radius, 0.08] as const;
    });
  }, []);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.getElapsedTime();

    if (reducedMotion) {
      if (rippleRef.current) rippleRef.current.visible = false;
      if (groupRef.current) groupRef.current.rotation.set(-0.08, 0.14, 0);
      return;
    }

    // Gentle idle tilt
    if (groupRef.current) {
      groupRef.current.rotation.y = Math.sin(t * 0.7) * 0.12;
      groupRef.current.rotation.x = -0.08 + Math.cos(t * 0.55) * 0.05;
    }

    // Brief subtle ripple + droplet settle when a reading is saved
    if (rippleProgress.current < 1) {
      rippleProgress.current = Math.min(1, rippleProgress.current + dt * 1.15);
      const p = rippleProgress.current;
      const ease = 1 - Math.pow(1 - p, 3);

      if (rippleRef.current) {
        rippleRef.current.visible = true;
        rippleRef.current.scale.setScalar(0.55 + ease * 1.45);
        const mat = rippleRef.current.material as THREE.MeshBasicMaterial;
        mat.opacity = (1 - p) * 0.55;
      }
      if (dropletRef.current) {
        const bounce = Math.sin(p * Math.PI) * 0.12;
        dropletRef.current.scale.setScalar(1 + bounce);
        dropletRef.current.position.y = Math.sin(t * 1.3) * 0.03 + bounce * 0.28;
      }
    } else {
      if (rippleRef.current) rippleRef.current.visible = false;
      if (dropletRef.current) {
        dropletRef.current.scale.setScalar(1);
        dropletRef.current.position.y = Math.sin(t * 1.3) * 0.032;
      }
    }
  });

  return (
    <>
      <ambientLight intensity={0.85} color={moodTint} />
      <directionalLight position={[2.8, 3.6, 4]} intensity={1.35} color="#FFFDF8" />
      <directionalLight position={[-2.5, -1.5, 2]} intensity={0.45} color="#BFD9D2" />

      <group ref={groupRef}>
        {/* Outer matte ceramic ring */}
        <mesh>
          <torusGeometry args={[0.92, 0.075, 20, 64]} />
          <meshStandardMaterial color="#E6E1D7" roughness={0.6} metalness={0.04} />
        </mesh>

        {/* Inner subtle sage halo backing */}
        <mesh position={[0, 0, -0.14]}>
          <circleGeometry args={[0.84, 48]} />
          <meshStandardMaterial color={moodTint} roughness={0.95} metalness={0} />
        </mesh>

        {/* Central tactile deep-teal droplet */}
        <mesh ref={dropletRef} geometry={dropletGeo} position={[0, 0.02, 0.1]}>
          <meshPhysicalMaterial
            color={completedCount === 0 ? '#7FA89F' : '#2D6A5F'}
            roughness={0.14}
            metalness={0.05}
            clearcoat={1}
            clearcoatRoughness={0.08}
          />
        </mesh>

        {/* Four daily slot nodes around the dial */}
        {nodePositions.map((pos, idx) => {
          const filled = completedSlots[idx];
          return (
            <mesh key={idx} position={[pos[0], pos[1], pos[2]]}>
              <sphereGeometry args={[filled ? 0.16 : 0.125, 24, 24]} />
              <meshStandardMaterial
                color={filled ? '#2D6A5F' : '#F2EFE9'}
                roughness={filled ? 0.28 : 0.72}
                metalness={filled ? 0.14 : 0.02}
              />
            </mesh>
          );
        })}

        {/* Expanding save confirmation ripple */}
        <mesh ref={rippleRef} visible={false} position={[0, 0, 0.12]}>
          <torusGeometry args={[0.72, 0.032, 12, 48]} />
          <meshBasicMaterial color="#2D6A5F" transparent opacity={0} />
        </mesh>
      </group>
    </>
  );
}

interface ProgressOrbSceneProps {
  completedSlots: boolean[];
  pulseKey: number;
  className?: string;
}

export default function ProgressOrbScene({
  completedSlots,
  pulseKey,
  className,
}: ProgressOrbSceneProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const inView = useInViewport(containerRef);
  const reducedMotion = usePrefersReducedMotion();
  const webglReady = supportsWebGL();

  const fallback = (
    <StaticProgressFallback completedSlots={completedSlots} className={className} />
  );

  if (!webglReady) {
    return fallback;
  }

  return (
    <SceneErrorBoundary fallback={fallback}>
      <div
        ref={containerRef}
        aria-hidden="true"
        className={cn('relative shrink-0 select-none', className)}
      >
        <Canvas
          dpr={[1, 1.5]}
          frameloop={!reducedMotion && inView ? 'always' : 'demand'}
          camera={{ position: [0, 0, 3.3], fov: 40 }}
          gl={{ antialias: true, alpha: true, powerPreference: 'low-power' }}
          style={{ width: '100%', height: '100%', background: 'transparent' }}
        >
          <ProgressDial
            completedSlots={completedSlots}
            pulseKey={pulseKey}
            reducedMotion={reducedMotion}
          />
        </Canvas>
      </div>
    </SceneErrorBoundary>
  );
}
