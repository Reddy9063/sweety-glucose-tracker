import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';

function createRoundedRectShape(width: number, height: number, radius: number): THREE.Shape {
  const s = new THREE.Shape();
  const x = -width / 2;
  const y = -height / 2;
  const r = Math.min(radius, width / 2, height / 2);

  s.moveTo(x + r, y);
  s.lineTo(x + width - r, y);
  s.quadraticCurveTo(x + width, y, x + width, y + r);
  s.lineTo(x + width, y + height - r);
  s.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  s.lineTo(x + r, y + height);
  s.quadraticCurveTo(x, y + height, x, y + height - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

/**
 * Generates an organic teardrop silhouette via LatheGeometry (no stretched spheres).
 */
function createDropletGeometry(): THREE.LatheGeometry {
  const points: THREE.Vector2[] = [];
  const steps = 28;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps; // 0 = bottom pole, 1 = top tip
    const y = (t - 0.36) * 0.72;
    let r: number;
    if (t < 0.001 || t > 0.999) {
      r = 0.002;
    } else {
      // Smooth full bottom belly tapering gently to a rounded natural apex
      const belly = Math.sin(t * Math.PI);
      const taper = Math.pow(1 - t, 0.58);
      r = belly * taper * 0.34;
    }
    points.push(new THREE.Vector2(Math.max(r, 0.001), y));
  }
  const geo = new THREE.LatheGeometry(points, 36);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a crisp, minimalist abstract OLED screen texture (icon + calm wave + 4 slot dots).
 * Intentionally avoids numeric readings or diagnostic labels inside the 3D canvas.
 */
function createScreenTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Deep charcoal-pine screen background with subtle radial sheen
  const bg = ctx.createRadialGradient(128, 92, 18, 128, 128, 185);
  bg.addColorStop(0, '#273834');
  bg.addColorStop(1, '#151D1B');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 256);

  // Abstract soft droplet emblem
  ctx.beginPath();
  ctx.moveTo(128, 44);
  ctx.bezierCurveTo(128, 44, 92, 88, 92, 114);
  ctx.arc(128, 114, 36, Math.PI, 0, true);
  ctx.bezierCurveTo(164, 88, 128, 44, 128, 44);
  ctx.closePath();
  const dropGrad = ctx.createLinearGradient(96, 52, 158, 148);
  dropGrad.addColorStop(0, '#66B2A3');
  dropGrad.addColorStop(1, '#2D6A5F');
  ctx.fillStyle = dropGrad;
  ctx.fill();

  // Inner specular arc inside droplet
  ctx.beginPath();
  ctx.arc(128, 114, 21, Math.PI * 0.62, Math.PI * 0.96);
  ctx.strokeStyle = 'rgba(232, 241, 238, 0.72)';
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.stroke();

  // Calm minimalist sine wave line (neutral aesthetic motif)
  ctx.beginPath();
  for (let x = 36; x <= 220; x += 2) {
    const norm = (x - 36) / (220 - 36);
    const env = Math.sin(norm * Math.PI);
    const y = 178 + Math.sin(norm * Math.PI * 3.2 - 0.5) * 11 * env;
    if (x === 36) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = '#8CC2B7';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.stroke();

  // Subtle 4-dot daily slot rhythm motif along bottom
  const dotXs = [86, 114, 142, 170];
  dotXs.forEach((cx, i) => {
    ctx.beginPath();
    ctx.arc(cx, 216, 6.5, 0, Math.PI * 2);
    ctx.fillStyle = i < 3 ? '#5DA697' : 'rgba(140, 194, 183, 0.28)';
    ctx.fill();
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

interface GlucoseMeterModelProps {
  reducedMotion: boolean;
  compact?: boolean;
  pointerRef: React.MutableRefObject<{ x: number; y: number }>;
}

export function GlucoseMeterModel({
  reducedMotion,
  compact = false,
  pointerRef,
}: GlucoseMeterModelProps) {
  const rootRef = useRef<THREE.Group>(null);
  const stripRef = useRef<THREE.Group>(null);
  const dropletRef = useRef<THREE.Group>(null);
  const introProgress = useRef(reducedMotion ? 1 : 0);

  const geometries = useMemo(() => {
    // Tactile matte ceramic outer meter body
    const bodyShape = createRoundedRectShape(1.52, 2.38, 0.36);
    const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
      depth: 0.34,
      bevelEnabled: true,
      bevelThickness: 0.09,
      bevelSize: 0.08,
      bevelSegments: 8,
      curveSegments: 24,
    });
    bodyGeo.center();

    // Soft sage-tinted rear backing accent plate
    const backShape = createRoundedRectShape(1.38, 2.22, 0.3);
    const backGeo = new THREE.ExtrudeGeometry(backShape, {
      depth: 0.06,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.03,
      bevelSegments: 5,
      curveSegments: 20,
    });
    backGeo.center();

    // Recessed screen bezel frame
    const bezelShape = createRoundedRectShape(1.16, 1.18, 0.2);
    const bezelGeo = new THREE.ExtrudeGeometry(bezelShape, {
      depth: 0.05,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.022,
      bevelSegments: 5,
      curveSegments: 16,
    });
    bezelGeo.center();

    // Flat screen face
    const screenGeo = new THREE.PlaneGeometry(1.04, 1.06);

    // Side tactile button
    const sideBtnShape = createRoundedRectShape(0.11, 0.42, 0.05);
    const sideBtnGeo = new THREE.ExtrudeGeometry(sideBtnShape, {
      depth: 0.14,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.02,
      bevelSegments: 4,
      curveSegments: 12,
    });
    sideBtnGeo.center();

    // Test strip card
    const stripShape = createRoundedRectShape(0.46, 0.94, 0.06);
    const stripGeo = new THREE.ExtrudeGeometry(stripShape, {
      depth: 0.032,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.008,
      bevelSegments: 3,
      curveSegments: 10,
    });
    stripGeo.center();

    // Sample tip collar on test strip
    const tipShape = createRoundedRectShape(0.47, 0.26, 0.05);
    const tipGeo = new THREE.ExtrudeGeometry(tipShape, {
      depth: 0.038,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.008,
      bevelSegments: 3,
      curveSegments: 8,
    });
    tipGeo.center();

    // Organic teardrop
    const dropletGeo = createDropletGeometry();

    return { bodyGeo, backGeo, bezelGeo, screenGeo, sideBtnGeo, stripGeo, tipGeo, dropletGeo };
  }, []);

  const screenTexture = useMemo(() => createScreenTexture(), []);

  useEffect(() => {
    return () => {
      Object.values(geometries).forEach((g) => g.dispose());
      screenTexture.dispose();
    };
  }, [geometries, screenTexture]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.getElapsedTime();

    if (reducedMotion) {
      if (rootRef.current) {
        rootRef.current.position.y = 0.28;
        rootRef.current.rotation.set(-0.08, -0.22, -0.06);
      }
      if (stripRef.current) {
        stripRef.current.position.y = -1.48;
      }
      if (dropletRef.current) {
        dropletRef.current.position.set(0.86, -1.24, 0.36);
      }
      return;
    }

    // Smooth cubic ease-out entrance assembly (~1.1s)
    introProgress.current = Math.min(1, introProgress.current + dt * 0.92);
    const p = 1 - Math.pow(1 - introProgress.current, 3);

    // Strip slides gracefully up into the port slightly after body settles
    const stripRaw = Math.max(0, Math.min(1, (introProgress.current - 0.18) / 0.72));
    const stripEase = 1 - Math.pow(1 - stripRaw, 3);

    // Droplet eases smoothly into hover position
    const dropRaw = Math.max(0, Math.min(1, (introProgress.current - 0.32) / 0.68));
    const dropEase = 1 - Math.pow(1 - dropRaw, 3);

    if (rootRef.current) {
      const floatY = Math.sin(t * 1.15) * 0.065;
      const targetRotY = -0.22 + pointerRef.current.x * 0.28 + Math.sin(t * 0.55) * 0.04;
      const targetRotX = -0.06 - pointerRef.current.y * 0.18 + Math.cos(t * 0.7) * 0.025;
      const targetRotZ = -0.06 + pointerRef.current.x * 0.04;

      rootRef.current.position.y = THREE.MathUtils.lerp(-0.18, 0.3 + floatY, p);
      rootRef.current.scale.setScalar(
        (compact ? 0.88 : 1.0) * THREE.MathUtils.lerp(0.92, 1.0, p),
      );
      rootRef.current.rotation.y = THREE.MathUtils.lerp(rootRef.current.rotation.y, targetRotY, dt * 4.2);
      rootRef.current.rotation.x = THREE.MathUtils.lerp(rootRef.current.rotation.x, targetRotX, dt * 4.2);
      rootRef.current.rotation.z = THREE.MathUtils.lerp(rootRef.current.rotation.z, targetRotZ, dt * 4.2);
    }

    if (stripRef.current) {
      stripRef.current.position.y = THREE.MathUtils.lerp(-2.15, -1.48, stripEase);
    }

    if (dropletRef.current) {
      const dropBob = Math.sin(t * 1.65 + 0.9) * 0.065;
      dropletRef.current.position.x = THREE.MathUtils.lerp(1.22, 0.88, dropEase);
      dropletRef.current.position.y = THREE.MathUtils.lerp(-1.62, -1.24 + dropBob, dropEase);
      dropletRef.current.position.z = 0.36;
      dropletRef.current.rotation.z = 0.14 + Math.sin(t * 1.1) * 0.05;
      dropletRef.current.scale.setScalar(THREE.MathUtils.lerp(0.2, 0.86, dropEase));
    }
  });

  return (
    <group
      ref={rootRef}
      position={[0, 0.28, 0]}
      rotation={[-0.08, -0.22, -0.06]}
      scale={compact ? 0.88 : 1}
    >
      {/* Main warm-ivory matte ceramic meter body */}
      <mesh geometry={geometries.bodyGeo} castShadow receiveShadow>
        <meshStandardMaterial
          color="#F7F4EE"
          roughness={0.56}
          metalness={0.04}
        />
      </mesh>

      {/* Soft sage-stone rear housing contour for side/back depth */}
      <mesh geometry={geometries.backGeo} position={[0, 0, -0.22]} castShadow receiveShadow>
        <meshStandardMaterial
          color="#E5E1D7"
          roughness={0.68}
          metalness={0.03}
        />
      </mesh>

      {/* Dark recessed OLED screen bezel */}
      <mesh geometry={geometries.bezelGeo} position={[0, 0.34, 0.24]} castShadow receiveShadow>
        <meshStandardMaterial
          color="#212B28"
          roughness={0.34}
          metalness={0.18}
        />
      </mesh>

      {/* Abstract OLED display face (no text/numbers inside canvas) */}
      <mesh geometry={geometries.screenGeo} position={[0, 0.34, 0.292]}>
        <meshBasicMaterial map={screenTexture} toneMapped={false} />
      </mesh>

      {/* Subtle anti-reflective glass lens over screen */}
      <mesh position={[0, 0.34, 0.296]}>
        <planeGeometry args={[1.04, 1.06]} />
        <meshPhysicalMaterial
          color="#FFFFFF"
          transparent
          opacity={0.08}
          roughness={0.08}
          metalness={0.1}
          clearcoat={1}
          clearcoatRoughness={0.06}
        />
      </mesh>

      {/* Tactile center pill button outer ring */}
      <mesh position={[0, -0.66, 0.24]} rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.25, 0.27, 0.06, 36]} />
        <meshStandardMaterial color="#E6E1D7" roughness={0.55} metalness={0.06} />
      </mesh>

      {/* Tactile center deep-teal dome button */}
      <mesh position={[0, -0.66, 0.278]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.145, 0.16, 0.055, 32]} />
        <meshStandardMaterial color="#2D6A5F" roughness={0.38} metalness={0.12} />
      </mesh>

      {/* Side anodized sage-teal power button */}
      <mesh geometry={geometries.sideBtnGeo} position={[0.84, 0.36, -0.02]} castShadow>
        <meshStandardMaterial color="#4B8277" roughness={0.34} metalness={0.45} />
      </mesh>

      {/* Recessed test-strip port collar on bottom edge */}
      <mesh position={[0, -1.24, 0.02]} castShadow>
        <boxGeometry args={[0.64, 0.1, 0.16]} />
        <meshStandardMaterial color="#1F2825" roughness={0.5} metalness={0.15} />
      </mesh>

      {/* Removable test strip assembly */}
      <group ref={stripRef} position={[0, -1.48, 0.02]}>
        {/* Matte ivory strip base */}
        <mesh geometry={geometries.stripGeo} castShadow receiveShadow>
          <meshStandardMaterial color="#FAF8F4" roughness={0.64} metalness={0.02} />
        </mesh>

        {/* Gold/brass conductive contact traces */}
        {[-0.12, 0, 0.12].map((x) => (
          <mesh key={x} position={[x, 0.22, 0.024]}>
            <boxGeometry args={[0.048, 0.3, 0.008]} />
            <meshStandardMaterial color="#C8A86B" roughness={0.28} metalness={0.78} />
          </mesh>
        ))}

        {/* Deep sage-teal sample intake pad */}
        <mesh geometry={geometries.tipGeo} position={[0, -0.34, 0]} castShadow>
          <meshStandardMaterial color="#2D6A5F" roughness={0.48} metalness={0.08} />
        </mesh>

        {/* Tiny white capillary notch */}
        <mesh position={[0, -0.45, 0.026]}>
          <boxGeometry args={[0.14, 0.06, 0.012]} />
          <meshStandardMaterial color="#E8F1EE" roughness={0.35} metalness={0.05} />
        </mesh>
      </group>

      {/* Floating organic deep-teal glossy droplet */}
      <group ref={dropletRef} position={[0.88, -1.24, 0.36]} scale={0.86}>
        <mesh geometry={geometries.dropletGeo} castShadow>
          <meshPhysicalMaterial
            color="#2A6D62"
            roughness={0.12}
            metalness={0.04}
            clearcoat={1}
            clearcoatRoughness={0.08}
            reflectivity={0.9}
          />
        </mesh>
      </group>
    </group>
  );
}
