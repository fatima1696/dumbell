import React, {useEffect, useMemo} from 'react';
import {Easing, useCurrentFrame, useVideoConfig} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {useThree} from '@react-three/fiber';
import * as THREE from 'three';
import type {BeatTiming} from './timeline';

type V3 = [number, number, number];

type Numbers = {
  shake: number; // how hard the cable vibrates (1 = exaggerated, 0.5 = real scale)
  weights: number; // dumbbells visible (0 or 1)
  damper: number; // 0 = weights clamped rigid, 1 = weights on a flexible strand
  crack: number; // crack markers near the tower
  heat: number; // warm glow on the damper
  wind: number; // wind blowing
  vortex: number; // swirls shed behind the cable (diagram)
  push: number; // push arrow on the cable (diagram)
};

type Key = Numbers & {cam: V3; look: V3};
type State = Numbers & {cam: V3; look: V3};

const DEFAULTS: Numbers = {
  shake: 0,
  weights: 1,
  damper: 1,
  crack: 0,
  heat: 0,
  wind: 1,
  vortex: 0,
  push: 0,
};

const K = (cam: V3, look: V3, o: Partial<Numbers> = {}): Key => ({
  ...DEFAULTS,
  ...o,
  cam,
  look,
});

const SPAN = 5; // half the distance between towers
const DIO_Y = 20; // the wind diagram floats high above the main scene
const XD = (2 * SPAN) / 6; // dampers sit at an antinode, a sixth of the span in
const D_LEFT = -SPAN + XD;
const D_RIGHT = SPAN - XD;

// One key per beat in beats.json (18 beats). Values ease between keys.
const KEYS: Key[] = [
  K([0, 2, 32], [0, 1, 0], {wind: 0}), // 01 hook: dumbbells on the line
  K([-3.3, 3.5, 9], [-3.3, 3.0, 0], {wind: 0}), // 02 not decoration
  K([0, DIO_Y, 10], [0, DIO_Y, 0], {weights: 0}), // 03 wind
  K([0, DIO_Y, 10], [0, DIO_Y, 0], {weights: 0, vortex: 1}), // 04 swirls
  K([0, DIO_Y, 10], [0, DIO_Y, 0], {weights: 0, vortex: 1, push: 1}), // 05 push
  K([0, 2, 32], [0, 0.5, 0], {weights: 0, shake: 1}), // 06 shake
  K([0, 3.0, 5.5], [0, 3.0, 0], {weights: 0, shake: 0.5}), // 07 small
  K([0, 2, 22], [0, 1.5, 0], {weights: 0, shake: 0.5}), // 08 millions
  K([-3.3, 3.6, 8], [-4.6, 3.4, 0], {weights: 0, shake: 0.5, crack: 1}), // 09 cracks
  K([-1.5, 2.8, 14], [-2, 3, 0], {damper: 0, shake: 0.6}), // 10 clamped
  K([-1.5, 2.8, 14], [-2, 3, 0], {damper: 0, shake: 0.6}), // 11 almost nothing
  K([0, 2, 30], [0, 1, 0], {damper: 0, shake: 0.6}), // 12 question
  K([-3.3, 3.6, 8], [-3.3, 3.1, 0], {shake: 0.45}), // 13 flexible cable
  K([-3.3, 3.4, 6.5], [-3.3, 3.0, 0], {shake: 0.25}), // 14 out of step
  K([-3.3, 3.4, 6.5], [-3.3, 3.0, 0], {shake: 0.1}), // 15 pushes back
  K([-3.3, 3.0, 5], [-3.3, 2.8, 0], {shake: 0.08, heat: 1}), // 16 heat
  K([-2, 3.2, 12], [-2, 2.8, 0], {shake: 0.08, heat: 0.3}), // 17 the name
  K([0, 2, 34], [0, 0.5, 0], {shake: 0.05}), // 18 look for them
];

const ease = Easing.inOut(Easing.cubic);

const stateAt = (frame: number, timeline: BeatTiming[]): State => {
  let i = 0;
  for (let j = 0; j < timeline.length; j++) {
    if (frame >= timeline[j].start) i = j;
  }
  const cur = KEYS[Math.min(i, KEYS.length - 1)];
  const prev = KEYS[Math.min(Math.max(i - 1, 0), KEYS.length - 1)];
  const blend = Math.max(15, Math.round(timeline[i].frames * 0.75));
  const p = Math.min(1, Math.max(0, (frame - timeline[i].start) / blend));
  const e = ease(p);
  const mix = (a: number, b: number) => a + (b - a) * e;
  const vec = (a: V3, b: V3): V3 => [mix(a[0], b[0]), mix(a[1], b[1]), mix(a[2], b[2])];
  return {
    shake: mix(prev.shake, cur.shake),
    weights: mix(prev.weights, cur.weights),
    damper: mix(prev.damper, cur.damper),
    crack: mix(prev.crack, cur.crack),
    heat: mix(prev.heat, cur.heat),
    wind: mix(prev.wind, cur.wind),
    vortex: mix(prev.vortex, cur.vortex),
    push: mix(prev.push, cur.push),
    cam: vec(prev.cam, cur.cam),
    look: vec(prev.look, cur.look),
  };
};

// ---------- cable shape ----------

const baseY = (x: number) => 3.6 - 0.6 * (1 - (x / SPAN) ** 2);

// Standing wave (3 half-waves) plus a small second harmonic.
const disp = (x: number, amp: number, t: number) => {
  const u = (x + SPAN) / (2 * SPAN);
  return (
    amp *
    0.2 *
    (Math.sin(3 * Math.PI * u) * Math.sin(t) +
      0.2 * Math.sin(5 * Math.PI * u) * Math.sin(1.9 * t + 1))
  );
};

// ---------- parts ----------

const Tower: React.FC<{x: number}> = ({x}) => (
  <group position={[x, 0, 0]}>
    <mesh position={[0, -0.8, 0]} rotation={[0, Math.PI / 4, 0]}>
      <cylinderGeometry args={[0.35, 1.3, 10.4, 4, 1, true]} />
      <meshStandardMaterial color="#9fb0c2" wireframe />
    </mesh>
    <mesh position={[0, 4.4, 0]}>
      <boxGeometry args={[0.2, 0.2, 2.6]} />
      <meshStandardMaterial color="#9fb0c2" metalness={0.5} roughness={0.5} />
    </mesh>
    <mesh position={[0, 4.05, 0]}>
      <cylinderGeometry args={[0.07, 0.07, 0.7, 12]} />
      <meshStandardMaterial color="#d9e2ec" />
    </mesh>
  </group>
);

const Cable: React.FC<{amp: number; t: number}> = ({amp, t}) => {
  const geo = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 60; i++) {
      const x = -SPAN + (i / 60) * 2 * SPAN;
      pts.push(new THREE.Vector3(x, baseY(x) + disp(x, amp, t), 0));
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 90, 0.1, 8, false);
  }, [amp, t]);
  useEffect(() => () => geo.dispose(), [geo]);
  return (
    <mesh geometry={geo}>
      <meshStandardMaterial color="#cfd6de" metalness={0.6} roughness={0.35} />
    </mesh>
  );
};

const Strand: React.FC<{points: V3[]; radius: number; color: THREE.Color; glow: number}> = ({
  points,
  radius,
  color,
  glow,
}) => {
  const key = points.flat().map((n) => n.toFixed(3)).join(',');
  const geo = useMemo(
    () =>
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))),
        24,
        radius,
        6,
        false,
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key, radius],
  );
  useEffect(() => () => geo.dispose(), [geo]);
  return (
    <mesh geometry={geo}>
      <meshStandardMaterial
        color={color}
        emissive={color}
        emissiveIntensity={glow}
        metalness={0.5}
        roughness={0.4}
      />
    </mesh>
  );
};

// Stockbridge damper: a clamp on the cable, a short flexible strand, a weight on each end.
const Damper: React.FC<{xd: number; s: State; t: number}> = ({xd, s, t}) => {
  const cableY = baseY(xd) + disp(xd, s.shake, t);
  // Flexible mode: the weights swing against the cable (opposite phase).
  const wb = -Math.sin(t) * 0.26 * s.damper * s.wind;
  const hang = 0.4;
  const half = 0.75;
  const L: V3 = [-half, -hang + wb, 0];
  const R: V3 = [half, -hang + wb, 0];
  const pts: V3[] = [
    L,
    [-half / 2, -hang * 0.55 + wb * 0.4, 0],
    [0, -0.12, 0],
    [half / 2, -hang * 0.55 + wb * 0.4, 0],
    R,
  ];
  const sc = Math.max(0.001, s.weights);
  const metal = new THREE.Color('#f2b441').lerp(new THREE.Color('#ff5a1f'), s.heat);
  const glow = s.heat * 0.9;
  return (
    <group position={[xd, cableY, 0]} scale={[sc, sc, sc]} visible={s.weights > 0.01}>
      <mesh>
        <boxGeometry args={[0.22, 0.24, 0.24]} />
        <meshStandardMaterial color="#59636e" metalness={0.7} roughness={0.4} />
      </mesh>
      <Strand points={pts} radius={0.04} color={metal} glow={glow} />
      {[L, R].map((p, i) => (
        <mesh key={i} position={p} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.15, 0.15, 0.34, 24]} />
          <meshStandardMaterial
            color={metal}
            emissive={metal}
            emissiveIntensity={glow}
            metalness={0.5}
            roughness={0.35}
          />
        </mesh>
      ))}
    </group>
  );
};

const Cracks: React.FC<{s: State; t: number; frame: number}> = ({s, t, frame}) => {
  const x = -4.4;
  const y = baseY(x) + disp(x, s.shake, t);
  const k = Math.max(0.001, s.crack) * (1 + 0.18 * Math.sin(frame / 3));
  return (
    <group position={[x, y, 0]} scale={[k, k, k]} visible={s.crack > 0.01}>
      <mesh rotation={[0, Math.PI / 2, 0]}>
        <torusGeometry args={[0.2, 0.03, 10, 32]} />
        <meshStandardMaterial color="#ff6a3d" emissive="#ff3d1a" emissiveIntensity={1.4} />
      </mesh>
      {[-0.12, 0, 0.12].map((dx, i) => (
        <mesh key={i} position={[dx, 0, 0]} rotation={[0, 0, 0.9 * (i - 1)]}>
          <boxGeometry args={[0.02, 0.34, 0.02]} />
          <meshBasicMaterial color="#ffd9b0" />
        </mesh>
      ))}
    </group>
  );
};

// Cross-section diagram of wind past a cable (Karman vortex street).
const STREAKS = Array.from({length: 16}, (_, i) => ({
  y: (i % 2 ? 1 : -1) * (0.7 + ((i * 0.37) % 1.2)),
  speed: 1.2 + (i % 4) * 0.35,
  off: i * 0.61,
}));

const Diorama: React.FC<{time: number; s: State}> = ({time, s}) => {
  const phase = time * 1.1 * Math.PI * 2;
  const cableY = DIO_Y + 0.1 * s.push * Math.sin(phase);
  const dir = Math.sin(phase) >= 0 ? 1 : -1;
  const arrow = Math.max(0.001, s.push);
  return (
    <group>
      <mesh position={[0, DIO_Y, -0.6]}>
        <planeGeometry args={[4.6, 9]} />
        <meshBasicMaterial color="#0f2236" />
      </mesh>
      <mesh position={[-1.0, cableY, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.3, 0.3, 0.6, 40]} />
        <meshStandardMaterial color="#cfd6de" metalness={0.6} roughness={0.35} />
      </mesh>
      {STREAKS.map((st, i) => {
        const x = ((time * st.speed + st.off) % 4.4) - 2.2;
        return (
          <mesh key={i} position={[x, DIO_Y + st.y, 0]}>
            <boxGeometry args={[0.45, 0.014, 0.014]} />
            <meshBasicMaterial color="#7fd1e8" transparent opacity={0.8 * s.wind} />
          </mesh>
        );
      })}
      {Array.from({length: 6}).map((_, k) => {
        const p = ((time * 0.9 + k * 0.5) % 3) / 3;
        const x = -0.55 + p * 2.3;
        const y = DIO_Y + (k % 2 === 0 ? 0.38 : -0.38);
        const spin = (k % 2 === 0 ? 1 : -1) * time * 3;
        const sc = 0.6 + 0.8 * p;
        return (
          <group key={k} position={[x, y, 0]} scale={[sc, sc, sc]} rotation={[0, 0, spin]}>
            <mesh>
              <torusGeometry args={[0.2, 0.035, 12, 32]} />
              <meshBasicMaterial color="#7fd1e8" transparent opacity={s.vortex * (1 - p)} />
            </mesh>
            <mesh position={[0.2, 0, 0]}>
              <sphereGeometry args={[0.05, 12, 12]} />
              <meshBasicMaterial color="#ffffff" transparent opacity={s.vortex * (1 - p)} />
            </mesh>
          </group>
        );
      })}
      <mesh
        position={[-1.0, cableY + dir * 0.62, 0]}
        rotation={[0, 0, dir > 0 ? 0 : Math.PI]}
        scale={[arrow, arrow, arrow]}
        visible={s.push > 0.05}
      >
        <coneGeometry args={[0.1, 0.3, 16]} />
        <meshStandardMaterial color="#f2b441" emissive="#f2b441" emissiveIntensity={0.5} />
      </mesh>
    </group>
  );
};

// ---------- world ----------

const World: React.FC<{timeline: BeatTiming[]}> = ({timeline}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const {camera} = useThree();
  const s = stateAt(frame, timeline);
  const time = frame / fps;
  const t = time * Math.PI * 2 * 1.8; // cable vibrates at a readable 1.8 Hz

  camera.position.set(s.cam[0] + Math.sin(frame / 80) * 0.12, s.cam[1], s.cam[2]);
  camera.lookAt(s.look[0], s.look[1], s.look[2]);

  return (
    <>
      <color attach="background" args={['#0b1626']} />
      <fog attach="fog" args={['#0b1626', 45, 130]} />
      <ambientLight intensity={0.8} />
      <hemisphereLight args={['#bcd4ff', '#16253a', 0.6]} />
      <directionalLight position={[8, 14, 10]} intensity={1.4} />

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -6, 0]}>
        <planeGeometry args={[400, 400]} />
        <meshStandardMaterial color="#10202f" />
      </mesh>
      <gridHelper args={[200, 100, '#2b4a6b', '#1a2e45']} position={[0, -5.98, 0]} />

      <Tower x={-SPAN} />
      <Tower x={SPAN} />
      <Cable amp={s.shake} t={t} />
      <Damper xd={D_LEFT} s={s} t={t} />
      <Damper xd={D_RIGHT} s={s} t={t} />
      <Cracks s={s} t={t} frame={frame} />
      <Diorama time={time} s={s} />
    </>
  );
};

export const Scene3D: React.FC<{timeline: BeatTiming[]}> = ({timeline}) => {
  const {width, height} = useVideoConfig();
  return (
    <ThreeCanvas
      width={width}
      height={height}
      camera={{fov: 40, near: 0.1, far: 400, position: [0, 2, 32]}}
    >
      <World timeline={timeline} />
    </ThreeCanvas>
  );
};
