import { ContactShadows, Environment, Lightformer } from '@react-three/drei';
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react';
import * as THREE from 'three';
import { GlucoseMeterModel } from '@/components/three/GlucoseMeterModel';
import { SceneErrorBoundary } from '@/components/three/SceneErrorBoundary';
import { supportsWebGL, usePrefersReducedMotion } from '@/components/three/webgl';
import type { DailySlotEntry, DailyTrendPoint, TimeSlot } from '@/types';
import { LabFallback } from './LabFallback';

export interface SavePulseEvent {
  slot: TimeSlot;
  key: number;
}

interface LabWorldProps {
  scrollProgressRef: MutableRefObject<number>;
  slots: DailySlotEntry[];
  trendPoints: DailyTrendPoint[];
  pulseEvent: SavePulseEvent | null;
  hasAnyData: boolean;
  onSelectSlot: (slot: TimeSlot) => void;
  reducedMotion: boolean;
  pointerRef: MutableRefObject<{ x: number; y: number }>;
}

const SLOT_ORDER: TimeSlot[] = [
  'MORNING_FASTING',
  'AFTER_BREAKFAST',
  'AFTER_LUNCH',
  'AFTER_DINNER',
];

// Four sculptural coordinates arranged gently on a curved arc in front of the meter
const MARKER_POSITIONS: THREE.Vector3[] = [
  new THREE.Vector3(-2.1, -0.45, 1.35),
  new THREE.Vector3(-0.78, -0.78, 1.98),
  new THREE.Vector3(0.78, -0.78, 1.98),
  new THREE.Vector3(2.1, -0.45, 1.35),
];

function createDropletGeometry(): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 26; i++) {
    const t = i / 26;
    const y = (t - 0.36) * 0.92;
    const r =
      t < 0.001 || t > 0.999 ? 0.002 : Math.sin(t * Math.PI) * Math.pow(1 - t, 0.56) * 0.4;
    pts.push(new THREE.Vector2(Math.max(r, 0.001), y));
  }
  const geo = new THREE.LatheGeometry(pts, 32);
  geo.computeVertexNormals();
  return geo;
}

function LabWorld({
  scrollProgressRef,
  slots,
  trendPoints,
  pulseEvent,
  hasAnyData,
  onSelectSlot,
  reducedMotion,
  pointerRef,
}: LabWorldProps) {
  const { camera, scene } = useThree();
  const smoothScroll = useRef(reducedMotion ? 0 : scrollProgressRef.current);

  const meterRigRef = useRef<THREE.Group>(null);
  const pedestalRef = useRef<THREE.Group>(null);
  const momentsRef = useRef<THREE.Group>(null);
  const storyRef = useRef<THREE.Group>(null);
  const dropletRef = useRef<THREE.Mesh>(null);
  const pulseMeshRef = useRef<THREE.Mesh>(null);
  const ringBloomRef = useRef<THREE.Mesh>(null);
  const keyLightRef = useRef<THREE.DirectionalLight>(null);
  const rimLightRef = useRef<THREE.DirectionalLight>(null);
  const ambientRef = useRef<THREE.AmbientLight>(null);

  const [hoveredSlot, setHoveredSlot] = useState<TimeSlot | null>(null);
  const pulseAnim = useRef<{ progress: number; slotIdx: number }>({ progress: 1, slotIdx: 0 });
  const prevPulseKey = useRef<number>(pulseEvent?.key ?? 0);

  useEffect(() => {
    if (pulseEvent && pulseEvent.key !== prevPulseKey.current) {
      prevPulseKey.current = pulseEvent.key;
      const idx = Math.max(0, SLOT_ORDER.indexOf(pulseEvent.slot));
      pulseAnim.current = { progress: 0, slotIdx: idx };
    }
  }, [pulseEvent]);

  // Curved arc track connecting the four daily moments
  const trackGeometry = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-2.65, -0.22, 0.92),
      ...MARKER_POSITIONS,
      new THREE.Vector3(2.65, -0.22, 0.92),
    ]);
    return new THREE.TubeGeometry(curve, 64, 0.022, 10, false);
  }, []);

  // Droplet used for Chapter 3 morphing transition
  const dropletGeo = useMemo(() => createDropletGeometry(), []);

  // Real logged trend points converted to 3D timeline positions & observatory constellation
  const realNodes = useMemo(() => {
    const valid = trendPoints.filter((pt) => pt.average !== null);
    if (valid.length === 0) return [];
    const maxCount = Math.min(valid.length, 28);
    const sliced = valid.slice(valid.length - maxCount);
    const vals = sliced.map((p) => p.average as number);
    const minV = Math.min(...vals);
    const maxV = Math.max(...vals);
    const span = Math.max(maxV - minV, 12);

    return sliced.map((pt, idx) => {
      const u = sliced.length === 1 ? 0.5 : idx / (sliced.length - 1);
      const norm = ((pt.average as number) - minV) / span; // 0..1 relative to real data
      // Timeline curve coordinates (Chapter 3)
      const tx = (u - 0.5) * 6.4;
      const ty = -0.35 + norm * 1.45 + Math.sin(u * Math.PI) * 0.25;
      const tz = -0.9 + Math.cos((u - 0.5) * Math.PI) * 0.55;
      // Observatory constellation arc coordinates (Chapter 4)
      const angle = (u - 0.5) * Math.PI * 0.9;
      const ox = Math.sin(angle) * 3.8;
      const oy = -0.15 + norm * 1.9 + Math.cos(u * Math.PI * 2) * 0.14;
      const oz = -1.6 - Math.cos(angle) * 1.1;
      return {
        date: pt.date,
        timeline: new THREE.Vector3(tx, ty, tz),
        constellation: new THREE.Vector3(ox, oy, oz),
        norm,
      };
    });
  }, [trendPoints]);

  const timelineCurveGeo = useMemo(() => {
    if (realNodes.length < 2) return null;
    const curve = new THREE.CatmullRomCurve3(realNodes.map((n) => n.timeline));
    return new THREE.TubeGeometry(curve, 64, 0.014, 8, false);
  }, [realNodes]);

  const constellationCurveGeo = useMemo(() => {
    if (realNodes.length < 2) return null;
    const curve = new THREE.CatmullRomCurve3(realNodes.map((n) => n.constellation));
    return new THREE.TubeGeometry(curve, 64, 0.012, 8, false);
  }, [realNodes]);

  const nodeRefs = useRef<Array<THREE.Mesh | null>>([]);
  const tempCamPos = useMemo(() => new THREE.Vector3(), []);
  const tempTarget = useMemo(() => new THREE.Vector3(), []);
  const bgHero = useMemo(() => new THREE.Color('#092D32'), []);
  const bgObs = useMemo(() => new THREE.Color('#061F23'), []);
  const bgCurrent = useMemo(() => new THREE.Color('#092D32'), []);
  const pulseCurveStart = useMemo(() => new THREE.Vector3(), []);
  const pulseCurveMid = useMemo(() => new THREE.Vector3(), []);
  const pulseCurveEnd = useMemo(() => new THREE.Vector3(0, 0.1, 0.15), []);
  const pulsePos = useMemo(() => new THREE.Vector3(), []);

  useEffect(() => {
    return () => {
      trackGeometry.dispose();
      dropletGeo.dispose();
      timelineCurveGeo?.dispose();
      constellationCurveGeo?.dispose();
    };
  }, [trackGeometry, dropletGeo, timelineCurveGeo, constellationCurveGeo]);

  useEffect(() => {
    document.body.style.cursor = hoveredSlot ? 'pointer' : '';
    return () => {
      document.body.style.cursor = '';
    };
  }, [hoveredSlot]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.getElapsedTime();

    // Single smooth scroll driver (reverses naturally when scrolling up)
    smoothScroll.current = reducedMotion
      ? scrollProgressRef.current
      : THREE.MathUtils.lerp(smoothScroll.current, scrollProgressRef.current, dt * 6.5);
    const s = Math.max(0, Math.min(1, smoothScroll.current));

    // Segment blend factors across the 4 chapters
    const ch1to2 = THREE.MathUtils.smoothstep(s, 0.08, 0.34);
    const ch2to3 = THREE.MathUtils.smoothstep(s, 0.38, 0.64);
    const ch3to4 = THREE.MathUtils.smoothstep(s, 0.68, 0.94);

    // Subtle camera choreography interpolating across all 4 chapters
    if (s < 0.34) {
      tempCamPos.set(
        THREE.MathUtils.lerp(0.7, -1.55, ch1to2) + pointerRef.current.x * 0.25,
        THREE.MathUtils.lerp(0.55, 1.15, ch1to2) - pointerRef.current.y * 0.12,
        THREE.MathUtils.lerp(7.1, 7.2, ch1to2),
      );
      tempTarget.set(
        THREE.MathUtils.lerp(0.85, 0.0, ch1to2),
        THREE.MathUtils.lerp(-0.18, -0.35, ch1to2),
        0,
      );
    } else if (s < 0.66) {
      tempCamPos.set(
        THREE.MathUtils.lerp(-1.55, 1.85, ch2to3),
        THREE.MathUtils.lerp(1.15, 0.85, ch2to3),
        THREE.MathUtils.lerp(7.2, 6.8, ch2to3),
      );
      tempTarget.set(0, THREE.MathUtils.lerp(-0.35, 0.05, ch2to3), THREE.MathUtils.lerp(0, -0.6, ch2to3));
    } else {
      tempCamPos.set(
        THREE.MathUtils.lerp(1.85, 0.0, ch3to4),
        THREE.MathUtils.lerp(0.85, 1.5, ch3to4),
        THREE.MathUtils.lerp(6.8, 7.4, ch3to4),
      );
      tempTarget.set(0, THREE.MathUtils.lerp(0.05, 0.22, ch3to4), THREE.MathUtils.lerp(-0.6, -1.2, ch3to4));
    }

    camera.position.lerp(tempCamPos, reducedMotion ? 1 : dt * 5.0);
    camera.lookAt(tempTarget);

    // Subtle background deepening into the quiet Report Observatory
    bgCurrent.lerpColors(bgHero, bgObs, ch3to4);
    scene.background = bgCurrent;

    // Lighting temperature shift across chapters (studio -> warm moments -> quiet observatory)
    if (ambientRef.current) {
      ambientRef.current.intensity = THREE.MathUtils.lerp(0.72, 0.42, ch3to4);
    }
    if (keyLightRef.current) {
      keyLightRef.current.intensity = THREE.MathUtils.lerp(1.65, 0.85, ch3to4);
    }
    if (rimLightRef.current) {
      rimLightRef.current.intensity = THREE.MathUtils.lerp(0.95, 1.2, ch2to3 * (1 - ch3to4 * 0.4));
    }

    // Hero glucose meter & sculptural pedestal choreography
    if (meterRigRef.current) {
      const targetX = THREE.MathUtils.lerp(1.65, 0.0, ch1to2) + THREE.MathUtils.lerp(0, -4.6, ch2to3);
      const targetY = THREE.MathUtils.lerp(0.28, 0.45, ch1to2) + THREE.MathUtils.lerp(0, 0.75, ch2to3);
      const targetZ = THREE.MathUtils.lerp(0.15, -0.2, ch1to2) + THREE.MathUtils.lerp(0, -3.6, ch2to3);
      const scale = THREE.MathUtils.lerp(hasAnyData ? 0.88 : 0.8, 0.68, ch1to2) * Math.max(0.001, 1 - ch2to3 * 0.98);

      meterRigRef.current.position.set(targetX, targetY, targetZ);
      meterRigRef.current.rotation.y =
        THREE.MathUtils.lerp(-0.26, 0.14, ch1to2) + ch2to3 * 1.45;
      meterRigRef.current.scale.setScalar(scale);
      meterRigRef.current.visible = ch2to3 < 0.96;
    }

    if (pedestalRef.current) {
      pedestalRef.current.position.x = THREE.MathUtils.lerp(1.65, 0.0, ch1to2);
      pedestalRef.current.position.y = THREE.MathUtils.lerp(-1.92, -1.85, ch1to2) - ch2to3 * 1.6;
      pedestalRef.current.visible = ch2to3 < 0.92;
    }

    // Chapter 2 curved track & four clickable slot markers
    if (momentsRef.current) {
      const vis = THREE.MathUtils.smoothstep(s, 0.12, 0.28) * (1 - ch2to3 * 0.95);
      momentsRef.current.visible = vis > 0.02;
      momentsRef.current.position.y = THREE.MathUtils.lerp(-0.6, 0, vis);
      momentsRef.current.scale.setScalar(THREE.MathUtils.lerp(0.86, 1.0, vis));
    }

    // Chapter 3 droplet rising and dispersing into real-data timeline -> Chapter 4 constellation
    if (storyRef.current) {
      const appear = THREE.MathUtils.smoothstep(s, 0.44, 0.58);
      storyRef.current.visible = appear > 0.01;
    }

    if (dropletRef.current) {
      const rise = THREE.MathUtils.smoothstep(s, 0.44, 0.62);
      const breakApart = THREE.MathUtils.smoothstep(s, 0.58, 0.72);
      dropletRef.current.visible = rise > 0.02 && breakApart < 0.98;
      dropletRef.current.position.y = -1.2 + rise * 1.65 + (reducedMotion ? 0 : Math.sin(t * 1.4) * 0.06);
      dropletRef.current.scale.setScalar(Math.max(0.01, (0.4 + rise * 0.7) * (1 - breakApart)));
    }

    const nodeMorph = THREE.MathUtils.smoothstep(s, 0.56, 0.7);
    const toConstellation = ch3to4;
    realNodes.forEach((node, idx) => {
      const mesh = nodeRefs.current[idx];
      if (!mesh) return;
      const spreadX = THREE.MathUtils.lerp(0, node.timeline.x, nodeMorph);
      const spreadY = THREE.MathUtils.lerp(0.4, node.timeline.y, nodeMorph);
      const spreadZ = THREE.MathUtils.lerp(0, node.timeline.z, nodeMorph);

      mesh.position.set(
        THREE.MathUtils.lerp(spreadX, node.constellation.x, toConstellation),
        THREE.MathUtils.lerp(spreadY, node.constellation.y, toConstellation) +
          (reducedMotion ? 0 : Math.sin(t * 1.1 + idx * 0.6) * 0.03),
        THREE.MathUtils.lerp(spreadZ, node.constellation.z, toConstellation),
      );
      const baseScale = 0.045 + node.norm * 0.055;
      mesh.scale.setScalar(baseScale * Math.max(0.01, nodeMorph));
    });

    // Save confirmation pulse traveling from marker to glucose meter
    if (pulseAnim.current.progress < 1) {
      pulseAnim.current.progress = Math.min(1, pulseAnim.current.progress + dt * 1.25);
      const p = pulseAnim.current.progress;
      const ease = 1 - Math.pow(1 - p, 3);
      const start = MARKER_POSITIONS[pulseAnim.current.slotIdx]!;
      pulseCurveStart.copy(start);
      pulseCurveMid.set(start.x * 0.5, 0.45, start.z * 0.4 + 0.5);
      // Quadratic Bezier interpolation
      const inv = 1 - ease;
      pulsePos
        .set(0, 0, 0)
        .addScaledVector(pulseCurveStart, inv * inv)
        .addScaledVector(pulseCurveMid, 2 * inv * ease)
        .addScaledVector(pulseCurveEnd, ease * ease);

      if (pulseMeshRef.current) {
        pulseMeshRef.current.visible = true;
        pulseMeshRef.current.position.copy(pulsePos);
        pulseMeshRef.current.scale.setScalar(Math.sin(p * Math.PI) * 1.25 + 0.3);
      }
      if (ringBloomRef.current) {
        ringBloomRef.current.visible = p > 0.45;
        const bp = (p - 0.45) / 0.55;
        ringBloomRef.current.scale.setScalar(0.8 + bp * 1.7);
        const mat = ringBloomRef.current.material as THREE.MeshBasicMaterial;
        mat.opacity = (1 - bp) * 0.55;
      }
    } else {
      if (pulseMeshRef.current) pulseMeshRef.current.visible = false;
      if (ringBloomRef.current) ringBloomRef.current.visible = false;
    }
  });

  const loggedMap = useMemo(() => {
    const m = new Map<TimeSlot, boolean>();
    for (const s of slots) m.set(s.timeSlot, Boolean(s.reading));
    return m;
  }, [slots]);

  return (
    <>
      <ambientLight ref={ambientRef} intensity={0.72} color="#E9F2F0" />
      <directionalLight
        ref={keyLightRef}
        position={[4.5, 6, 4.5]}
        intensity={1.65}
        color="#FFFDF8"
        castShadow
        shadow-mapSize={[512, 512]}
      />
      <directionalLight
        ref={rimLightRef}
        position={[-4.5, 2.5, -2.5]}
        intensity={0.95}
        color="#69C6A9"
      />
      <pointLight position={[2.2, -0.6, 2.4]} intensity={0.45} color="#D39A6A" />

      <Environment resolution={64} frames={1}>
        <Lightformer
          form="rect"
          intensity={1.5}
          color="#FAF6EE"
          position={[0, 4.5, 3]}
          scale={[8, 4, 1]}
          rotation={[Math.PI / 4, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={1.1}
          color="#69C6A9"
          position={[-4, 1.5, 1]}
          scale={[4, 6, 1]}
          rotation={[0, Math.PI / 2, 0]}
        />
        <Lightformer
          form="circle"
          intensity={0.65}
          color="#D39A6A"
          position={[4, -1, 2]}
          scale={3.5}
        />
      </Environment>

      {/* Sculptural laboratory pedestal */}
      <group ref={pedestalRef} position={[1.25, -1.92, 0]}>
        <mesh receiveShadow castShadow>
          <cylinderGeometry args={[1.55, 1.68, 0.24, 48]} />
          <meshStandardMaterial color="#14292C" roughness={0.48} metalness={0.32} />
        </mesh>
        <mesh position={[0, 0.13, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[1.48, 0.025, 12, 64]} />
          <meshStandardMaterial color="#E6E0D3" roughness={0.42} metalness={0.25} />
        </mesh>
        <mesh position={[0, 0.132, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[1.18, 0.015, 10, 64]} />
          <meshStandardMaterial color="#D39A6A" roughness={0.28} metalness={0.78} />
        </mesh>
        <mesh
          ref={ringBloomRef}
          position={[0, 0.16, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          visible={false}
        >
          <torusGeometry args={[0.95, 0.032, 12, 48]} />
          <meshBasicMaterial color="#69C6A9" transparent opacity={0} />
        </mesh>
      </group>

      {/* Reused tactile 3D glucose meter */}
      <group ref={meterRigRef}>
        <GlucoseMeterModel reducedMotion={reducedMotion} pointerRef={pointerRef} />
      </group>

      {/* Chapter 2: Curved track + 4 interactive moment markers */}
      <group ref={momentsRef}>
        <mesh geometry={trackGeometry}>
          <meshStandardMaterial color="#69C6A9" roughness={0.38} metalness={0.4} transparent opacity={0.45} />
        </mesh>

        {SLOT_ORDER.map((slot, idx) => {
          const pos = MARKER_POSITIONS[idx]!;
          const logged = loggedMap.get(slot) ?? false;
          const isHovered = hoveredSlot === slot;
          const scale = isHovered ? 1.24 : 1.0;

          return (
            <group
              key={slot}
              position={[pos.x, pos.y, pos.z]}
              scale={scale}
              onPointerOver={(e: ThreeEvent<PointerEvent>) => {
                e.stopPropagation();
                setHoveredSlot(slot);
              }}
              onPointerOut={() => setHoveredSlot(null)}
              onClick={(e: ThreeEvent<MouseEvent>) => {
                e.stopPropagation();
                onSelectSlot(slot);
              }}
            >
              {/* Base plinth */}
              <mesh position={[0, -0.1, 0]}>
                <cylinderGeometry args={[0.24, 0.28, 0.08, 24]} />
                <meshStandardMaterial color="#152B2E" roughness={0.5} metalness={0.3} />
              </mesh>

              {/* Distinct abstract marker silhouette per slot */}
              {idx === 0 && (
                <mesh position={[0, 0.04, 0]}>
                  <sphereGeometry args={[0.17, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.65]} />
                  <meshStandardMaterial
                    color={logged ? '#69C6A9' : '#24474B'}
                    emissive={logged ? '#69C6A9' : '#000000'}
                    emissiveIntensity={logged ? (isHovered ? 0.8 : 0.45) : 0}
                    roughness={logged ? 0.26 : 0.65}
                    wireframe={!logged}
                  />
                </mesh>
              )}
              {idx === 1 && (
                <mesh position={[0, 0.06, 0]}>
                  <cylinderGeometry args={[0.15, 0.15, 0.16, 20]} />
                  <meshStandardMaterial
                    color={logged ? '#D39A6A' : '#24474B'}
                    emissive={logged ? '#D39A6A' : '#000000'}
                    emissiveIntensity={logged ? (isHovered ? 0.75 : 0.4) : 0}
                    roughness={logged ? 0.28 : 0.65}
                    wireframe={!logged}
                  />
                </mesh>
              )}
              {idx === 2 && (
                <mesh position={[0, 0.09, 0]} rotation={[Math.PI / 6, 0, 0]}>
                  <torusGeometry args={[0.15, 0.055, 16, 32]} />
                  <meshStandardMaterial
                    color={logged ? '#69C6A9' : '#24474B'}
                    emissive={logged ? '#69C6A9' : '#000000'}
                    emissiveIntensity={logged ? (isHovered ? 0.8 : 0.45) : 0}
                    roughness={logged ? 0.26 : 0.65}
                    wireframe={!logged}
                  />
                </mesh>
              )}
              {idx === 3 && (
                <mesh position={[0, 0.09, 0]} rotation={[0, 0.5, Math.PI / 3]}>
                  <torusGeometry args={[0.145, 0.048, 16, 28, Math.PI * 1.45]} />
                  <meshStandardMaterial
                    color={logged ? '#9AD7C3' : '#24474B'}
                    emissive={logged ? '#69C6A9' : '#000000'}
                    emissiveIntensity={logged ? (isHovered ? 0.8 : 0.45) : 0}
                    roughness={logged ? 0.26 : 0.65}
                    wireframe={!logged}
                  />
                </mesh>
              )}
            </group>
          );
        })}
      </group>

      {/* Traveling luminous save pulse */}
      <mesh ref={pulseMeshRef} visible={false}>
        <sphereGeometry args={[0.12, 16, 16]} />
        <meshBasicMaterial color="#7FE0C1" />
      </mesh>

      {/* Chapter 3 & 4: Abstract droplet -> real-data timeline -> observatory constellation */}
      <group ref={storyRef} visible={false}>
        <mesh ref={dropletRef} geometry={dropletGeo} position={[0, 0, 0]}>
          <meshPhysicalMaterial
            color="#69C6A9"
            roughness={0.12}
            metalness={0.05}
            clearcoat={1}
            transparent
            opacity={0.78}
          />
        </mesh>

        {timelineCurveGeo && (
          <mesh geometry={timelineCurveGeo} visible={smoothScroll.current > 0.55 && smoothScroll.current < 0.78}>
            <meshBasicMaterial color="#69C6A9" transparent opacity={0.32} />
          </mesh>
        )}

        {constellationCurveGeo && (
          <mesh geometry={constellationCurveGeo} visible={smoothScroll.current >= 0.72}>
            <meshBasicMaterial color="#D39A6A" transparent opacity={0.28} />
          </mesh>
        )}

        {realNodes.map((node, idx) => (
          <mesh
            key={node.date}
            ref={(el: THREE.Mesh | null) => {
              nodeRefs.current[idx] = el;
            }}
          >
            <sphereGeometry args={[1, 14, 14]} />
            <meshBasicMaterial color={idx % 3 === 0 ? '#D39A6A' : '#69C6A9'} />
          </mesh>
        ))}
      </group>

      <ContactShadows
        position={[0, -2.05, 0]}
        opacity={0.42}
        scale={7}
        blur={2.8}
        far={4.2}
        color="#041214"
        frames={reducedMotion ? 1 : 2}
      />
    </>
  );
}

interface LabScene3DProps {
  scrollProgressRef: MutableRefObject<number>;
  slots: DailySlotEntry[];
  trendPoints: DailyTrendPoint[];
  pulseEvent: SavePulseEvent | null;
  hasAnyData: boolean;
  onSelectSlot: (slot: TimeSlot) => void;
}

export default function LabScene3D(props: LabScene3DProps) {
  const reducedMotion = usePrefersReducedMotion();
  const pointerRef = useRef({ x: 0, y: 0 });
  const webglReady = supportsWebGL();

  const isMobile =
    typeof window !== 'undefined' ? window.matchMedia('(max-width: 767px)').matches : false;

  useEffect(() => {
    if (reducedMotion) return;
    const onMove = (e: PointerEvent) => {
      pointerRef.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointerRef.current.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, [reducedMotion]);

  if (!webglReady) {
    return <LabFallback className="fixed inset-0 z-0" />;
  }

  return (
    <SceneErrorBoundary fallback={<LabFallback className="fixed inset-0 z-0" />}>
      <div className="fixed inset-0 z-0" aria-hidden="true">
        <Canvas
          shadows={isMobile ? false : 'percentage'}
          dpr={isMobile ? [1, 1.25] : [1, 1.5]}
          frameloop={reducedMotion ? 'demand' : 'always'}
          camera={{ position: [0.7, 0.55, 7.1], fov: 38 }}
          gl={{
            antialias: !isMobile,
            alpha: false,
            powerPreference: isMobile ? 'low-power' : 'high-performance',
          }}
        >
          <LabWorld {...props} reducedMotion={reducedMotion} pointerRef={pointerRef} />
        </Canvas>
      </div>
    </SceneErrorBoundary>
  );
}
