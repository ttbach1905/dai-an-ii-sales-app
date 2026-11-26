'use client';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { LotPublic, UserProfile } from '@/lib/types';

interface Props {
  lots: LotPublic[];
  profile: UserProfile;
  onSelectLot: (lotKey: string) => void;
}

function statusHex(lot: LotPublic | undefined, profile: UserProfile): number {
  if (!lot) return 0x94a3b8; // Not visible to this role (RLS hidden or HOLD_DEV)
  if (lot.status === 'DEPOSITED' || lot.status === 'CONTRACTED') return 0xdc2626;
  if (lot.status === 'PENDING_DEPOSIT') return 0x9333ea;
  if (lot.status === 'LOCKED') return 0xf59e0b;
  if (lot.pool === 'HOLD_DEV') return 0x94a3b8;
  if (lot.pool === 'EXCLUSIVE') return 0x2563eb;
  return 0x10b981;
}

export default function Scene3D({ lots, profile, onSelectLot }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const meshMapRef = useRef<Map<string, THREE.Mesh>>(new Map());
  const onSelectRef = useRef(onSelectLot);
  onSelectRef.current = onSelectLot;

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xcfe0ef);

    const camera = new THREE.PerspectiveCamera(42, el.clientWidth / el.clientHeight, 1.5, 5000);
    camera.position.set(430, 420, 940);

    const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(el.clientWidth, el.clientHeight);
    el.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(430, 0, 430);
    controls.maxPolarAngle = Math.PI / 2 - 0.02;
    controls.enableDamping = true;

    scene.add(new THREE.HemisphereLight(0xffffff, 0x94a3b8, 0.72));
    const sun = new THREE.DirectionalLight(0xffffff, 0.78);
    sun.position.set(600, 820, 480);
    scene.add(sun);

    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(5000, 5000).rotateX(-Math.PI / 2),
      new THREE.MeshLambertMaterial({ color: 0xe6ecf2 })
    );
    ground.position.set(430, -0.1, 430);
    scene.add(ground);

    const pickables: THREE.Mesh[] = [];
    fetch('/data/dai-an-ii-cad.json')
      .then(r => r.json())
      .then((D) => {
        const shapeOf = (pts: [number, number][]) => new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1])));
        (D.blocks || []).forEach((b: any) => {
          if (b.flat && b.poly) {
            const g = new THREE.ShapeGeometry(shapeOf(b.poly));
            g.rotateX(-Math.PI / 2);
            const col = b.c === 'CX' ? 0x86c87e : (b.c === 'BX' ? 0x94a3b8 : 0xcbd5e1);
            const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: col, side: THREE.DoubleSide }));
            m.position.y = 0.08;
            scene.add(m);
            return;
          }
          (b.items || []).forEach((it: any, i: number) => {
            const h = it.h || b.h || 14;
            const g = new THREE.ExtrudeGeometry(shapeOf(it.b), { depth: h, bevelEnabled: false });
            g.rotateX(-Math.PI / 2);
            const mat = new THREE.MeshLambertMaterial({ color: 0xe2e8f0 });
            const m = new THREE.Mesh(g, mat);
            const key = `${b.k}_${i}`;
            m.userData = { key, cls: b.c };
            scene.add(m);
            if (['OLK', 'OTM', 'NV'].includes(b.c)) {
              meshMapRef.current.set(key, m);
              pickables.push(m);
            }
          });
        });
        // Trigger initial paint
        const byKey = new Map(lots.map(l => [l.lot_key, l]));
        meshMapRef.current.forEach((m, k) => {
          (m.material as THREE.MeshLambertMaterial).color.setHex(statusHex(byKey.get(k), profile));
        });
      });

    const ray = new THREE.Raycaster();
    const mouse = new THREE.Vector2();
    let down: [number, number] | null = null;
    const onDown = (e: PointerEvent) => { down = [e.clientX, e.clientY]; };
    const onUp = (e: PointerEvent) => {
      if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return;
      const rect = renderer.domElement.getBoundingClientRect();
      mouse.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
      ray.setFromCamera(mouse, camera);
      const hit = ray.intersectObjects(pickables, false)[0];
      if (hit?.object?.userData?.key) onSelectRef.current(hit.object.userData.key);
    };
    renderer.domElement.addEventListener('pointerdown', onDown);
    renderer.domElement.addEventListener('pointerup', onUp);

    let raf = 0;
    const tick = () => { raf = requestAnimationFrame(tick); controls.update(); renderer.render(scene, camera); };
    tick();

    const onResize = () => {
      if (!el) return;
      camera.aspect = el.clientWidth / el.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(el.clientWidth, el.clientHeight);
    };
    window.addEventListener('resize', onResize);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointerdown', onDown);
      renderer.domElement.removeEventListener('pointerup', onUp);
      renderer.dispose();
      el.innerHTML = '';
    };
  }, []);

  // Re-paint 3D meshes whenever Realtime `lots` state updates
  useEffect(() => {
    const byKey = new Map(lots.map(l => [l.lot_key, l]));
    meshMapRef.current.forEach((m, k) => {
      (m.material as THREE.MeshLambertMaterial).color.setHex(statusHex(byKey.get(k), profile));
    });
  }, [lots, profile]);

  return <div ref={hostRef} className="w-full h-full" />;
}
