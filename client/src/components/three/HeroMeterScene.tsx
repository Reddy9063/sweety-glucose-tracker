import { ContactShadows, Environment, Lightformer } from '@react-three/drei';
import { Canvas } from '@react-three/fiber';
import { useRef, type PointerEvent } from 'react';
import { cn } from '@/lib/utils';
import { GlucoseMeterModel } from './GlucoseMeterModel';
import { SceneErrorBoundary } from './SceneErrorBoundary';
import { StaticMeterFallback } from './StaticMeterFallback';
import { supportsWebGL, useInViewport, usePrefersReducedMotion } from './webgl';

interface HeroMeterSceneProps {
  className?: string;
  compact?: boolean;
}

export default function HeroMeterScene({ className, compact = false }: HeroMeterSceneProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const pointerRef = useRef({ x: 0, y: 0 });
  const inView = useInViewport(containerRef);
  const reducedMotion = usePrefersReducedMotion();
  const webglReady = supportsWebGL();

  const fallback = <StaticMeterFallback className={className} />;

  if (!webglReady) {
    return fallback;
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    if (reducedMotion || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const nx = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((event.clientY - rect.top) / rect.height) * 2 - 1;
    pointerRef.current.x = Math.max(-1, Math.min(1, nx));
    pointerRef.current.y = Math.max(-1, Math.min(1, ny));
  }

  function handlePointerLeave() {
    pointerRef.current.x = 0;
    pointerRef.current.y = 0;
  }

  const activeLoop = !reducedMotion && inView ? 'always' : 'demand';

  return (
    <SceneErrorBoundary fallback={fallback}>
      <div
        ref={containerRef}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        aria-hidden="true"
        className={cn('relative w-full select-none', className)}
      >
        <Canvas
          shadows="percentage"
          dpr={[1, 1.5]}
          frameloop={activeLoop}
          camera={{ position: [0.2, -0.18, compact ? 6.6 : 6.7], fov: 36 }}
          gl={{
            antialias: true,
            alpha: true,
            powerPreference: 'high-performance',
          }}
          style={{ width: '100%', height: '100%', background: 'transparent' }}
        >
          {/* Restrained warm studio lighting */}
          <ambientLight intensity={0.72} color="#FAF7F0" />
          <directionalLight
            position={[3.8, 5.2, 4.5]}
            intensity={1.35}
            color="#FFFDF8"
            castShadow
            shadow-mapSize={[512, 512]}
            shadow-bias={-0.0005}
          />
          <directionalLight position={[-4, 2.2, -2.5]} intensity={0.55} color="#CBE3DC" />
          <pointLight position={[1.8, -1.2, 2.4]} intensity={0.35} color="#9ACBC0" />

          {/* Procedural local environment — zero external HDR network fetches */}
          <Environment resolution={64} frames={1}>
            <Lightformer
              form="rect"
              intensity={1.6}
              color="#FFFDF7"
              position={[0, 4, 3]}
              scale={[8, 4, 1]}
              rotation={[Math.PI / 4, 0, 0]}
            />
            <Lightformer
              form="rect"
              intensity={0.9}
              color="#D4E8E2"
              position={[-4, 1, 1]}
              scale={[4, 6, 1]}
              rotation={[0, Math.PI / 2, 0]}
            />
            <Lightformer
              form="circle"
              intensity={0.7}
              color="#EFE9DD"
              position={[4, -1, 2]}
              scale={4}
            />
          </Environment>

          <GlucoseMeterModel
            reducedMotion={reducedMotion}
            compact={compact}
            pointerRef={pointerRef}
          />

          <ContactShadows
            position={[0.1, -1.96, 0]}
            opacity={0.24}
            scale={5.4}
            blur={2.6}
            far={4.4}
            color="#24302C"
            frames={reducedMotion ? 1 : Infinity}
          />
        </Canvas>
      </div>
    </SceneErrorBoundary>
  );
}
