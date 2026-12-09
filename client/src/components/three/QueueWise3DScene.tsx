import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

interface QueueWise3DSceneProps {
  onScrollProgress?: (progress: number) => void;
}

export function QueueWise3DScene({ onScrollProgress }: QueueWise3DSceneProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [webglReady, setWebglReady] = useState(true);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglReady(false);
      return;
    }

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    renderer.domElement.className = 'block h-full w-full';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    container.replaceChildren(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#F5F8FD');
    scene.fog = new THREE.Fog('#F5F8FD', 14, 34);

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 100);
    camera.position.set(3.2, 1.4, 9.2);

    // Bright Light-Studio Illumination
    const hemiLight = new THREE.HemisphereLight('#ffffff', '#dbeafe', 1.6);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#ffffff', 2.0);
    keyLight.position.set(8, 12, 10);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#93c5fd', 1.25);
    rimLight.position.set(-10, 4, -6);
    scene.add(rimLight);

    const accentPoint = new THREE.PointLight('#3b82f6', 3.5, 22);
    accentPoint.position.set(2.5, 2.2, 3.5);
    scene.add(accentPoint);

    // Subtle architectural floor grid plane (very crisp light slate)
    const gridHelper = new THREE.GridHelper(36, 36, 0xcbd5e1, 0xe2e8f0);
    gridHelper.position.y = -2.8;
    const gridMat = gridHelper.material as THREE.Material;
    gridMat.transparent = true;
    gridMat.opacity = 0.45;
    scene.add(gridHelper);

    // 1. Focal Queue Core Assembly (Right-biased in Hero, rotates & expands on scroll)
    const coreGroup = new THREE.Group();
    coreGroup.position.set(2.2, 0.2, 0);
    scene.add(coreGroup);

    const glassBlueMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#3b82f6'),
      roughness: 0.12,
      metalness: 0.08,
      transmission: 0.48,
      thickness: 0.9,
      transparent: true,
      opacity: 0.88,
      clearcoat: 1,
      clearcoatRoughness: 0.1,
    });

    const satinWhiteMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#ffffff'),
      roughness: 0.22,
      metalness: 0.04,
      clearcoat: 0.85,
    });

    const skyMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#60a5fa'),
      roughness: 0.18,
      metalness: 0.1,
      transparent: true,
      opacity: 0.72,
      clearcoat: 0.9,
    });

    const emeraldMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#10b981'),
      roughness: 0.2,
      metalness: 0.1,
      transparent: true,
      opacity: 0.84,
      clearcoat: 0.9,
    });

    const indigoMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#6366f1'),
      roughness: 0.2,
      metalness: 0.1,
      transparent: true,
      opacity: 0.8,
      clearcoat: 0.9,
    });

    // Outer architectural orbital rings
    const ring1 = new THREE.Mesh(new THREE.TorusGeometry(2.35, 0.065, 24, 96), skyMat);
    ring1.rotation.x = Math.PI * 0.35;
    ring1.rotation.y = Math.PI * 0.14;
    coreGroup.add(ring1);

    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.055, 24, 96), indigoMat);
    ring2.rotation.x = -Math.PI * 0.28;
    ring2.rotation.z = Math.PI * 0.22;
    coreGroup.add(ring2);

    const ring3 = new THREE.Mesh(new THREE.TorusGeometry(1.22, 0.045, 24, 84), emeraldMat);
    ring3.rotation.y = Math.PI * 0.42;
    coreGroup.add(ring3);

    // Center crystal octahedron + satin halo sphere
    const centerCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.68, 1), glassBlueMat);
    coreGroup.add(centerCrystal);

    const wireCore = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.92, 1),
      new THREE.MeshBasicMaterial({
        color: '#2563eb',
        wireframe: true,
        transparent: true,
        opacity: 0.22,
      })
    );
    coreGroup.add(wireCore);

    // 2. Kinetic Queue Flow Spline & Floating Token Cubes (tokens traveling neatly in queue order)
    const flowCurve = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(-4.6, -1.3, 2.2),
        new THREE.Vector3(-2.1, -0.4, 1.4),
        new THREE.Vector3(0.4, 0.35, 0.5),
        new THREE.Vector3(2.2, 0.2, 0.0),
        new THREE.Vector3(4.1, 0.85, -1.2),
        new THREE.Vector3(5.6, 1.6, -3.4),
        new THREE.Vector3(2.8, 2.4, -5.2),
        new THREE.Vector3(-2.2, 1.2, -4.6),
      ],
      true
    );

    const tubeGeo = new THREE.TubeGeometry(flowCurve, 120, 0.032, 12, true);
    const tubeMat = new THREE.MeshBasicMaterial({
      color: '#3b82f6',
      transparent: true,
      opacity: 0.26,
    });
    const splineTube = new THREE.Mesh(tubeGeo, tubeMat);
    scene.add(splineTube);

    const tokenCount = 14;
    const tokenMeshes: Array<{ mesh: THREE.Mesh; offset: number; speed: number }> = [];
    const tokenGeometries = [
      new THREE.BoxGeometry(0.28, 0.28, 0.28),
      new THREE.SphereGeometry(0.18, 20, 20),
      new THREE.CylinderGeometry(0.16, 0.16, 0.26, 20),
    ];
    const tokenMaterials = [satinWhiteMat, glassBlueMat, emeraldMat, indigoMat];

    for (let i = 0; i < tokenCount; i++) {
      const mesh = new THREE.Mesh(
        tokenGeometries[i % tokenGeometries.length],
        tokenMaterials[i % tokenMaterials.length]
      );
      scene.add(mesh);
      tokenMeshes.push({
        mesh,
        offset: i / tokenCount,
        speed: 0.045,
      });
    }

    // 3. Isometric Service Counter Monoliths (visited during mid-scroll)
    const monolithGroup = new THREE.Group();
    monolithGroup.position.set(-1.5, -2.8, -3.5);
    scene.add(monolithGroup);

    const monolithSpecs = [
      { x: -3.4, z: 1.6, h: 2.1, mat: satinWhiteMat, ring: '#2563eb' },
      { x: -1.7, z: 0.4, h: 2.8, mat: glassBlueMat, ring: '#3b82f6' },
      { x: 0.1, z: -0.6, h: 3.3, mat: satinWhiteMat, ring: '#10b981' },
      { x: 1.9, z: 0.2, h: 2.5, mat: indigoMat, ring: '#6366f1' },
      { x: 3.5, z: 1.4, h: 1.9, mat: satinWhiteMat, ring: '#0ea5e9' },
    ];

    const monolithPillars: THREE.Mesh[] = [];
    monolithSpecs.forEach((spec, idx) => {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.95, spec.h, 0.95), spec.mat);
      pillar.position.set(spec.x, spec.h / 2, spec.z);
      monolithGroup.add(pillar);
      monolithPillars.push(pillar);

      const capRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.56, 0.03, 16, 48),
        new THREE.MeshBasicMaterial({ color: spec.ring, transparent: true, opacity: 0.65 })
      );
      capRing.rotation.x = Math.PI / 2;
      capRing.position.set(spec.x, spec.h + 0.25 + idx * 0.05, spec.z);
      monolithGroup.add(capRing);
    });

    // 4. Analytics Cluster Bars (animate upward during lower-scroll stage)
    const chartGroup = new THREE.Group();
    chartGroup.position.set(-3.4, -2.8, 1.5);
    scene.add(chartGroup);

    const chartBars: Array<{ mesh: THREE.Mesh; targetHeight: number }> = [];
    const barHeights = [1.0, 1.65, 2.2, 1.8, 2.75, 2.35, 3.1];
    barHeights.forEach((h, i) => {
      const mat = i % 2 === 0 ? glassBlueMat : emeraldMat;
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.36, 1, 0.36), mat);
      bar.position.set((i - 3) * 0.56, 0.5, 0);
      chartGroup.add(bar);
      chartBars.push({ mesh: bar, targetHeight: h });
    });

    // 5. Light Atmospheric Micro-Particles
    const particleCount = 180;
    const particlePos = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      particlePos[i * 3] = (Math.random() - 0.5) * 24;
      particlePos[i * 3 + 1] = (Math.random() - 0.35) * 12;
      particlePos[i * 3 + 2] = (Math.random() - 0.5) * 20;
    }
    const particleGeo = new THREE.BufferGeometry();
    particleGeo.setAttribute('position', new THREE.BufferAttribute(particlePos, 3));
    const particles = new THREE.Points(
      particleGeo,
      new THREE.PointsMaterial({
        color: '#3b82f6',
        size: 0.075,
        transparent: true,
        opacity: 0.35,
      })
    );
    scene.add(particles);

    // Camera Flight Spline keyed to scroll progress [0..1]
    const camPosCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.35, 1.15, 8.8),   // 0.00 Hero: Core sits nicely on right side
      new THREE.Vector3(-3.8, 1.9, 6.2),     // 0.25 Flow Spline orbit
      new THREE.Vector3(1.6, 2.9, 4.4),      // 0.50 Service Counter Monoliths
      new THREE.Vector3(-1.4, 3.8, 6.8),     // 0.75 Analytics Forecast Bars
      new THREE.Vector3(0.2, 2.3, 9.8),      // 1.00 Serene Finale
    ]);

    const camLookCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(1.3, 0.2, 0),
      new THREE.Vector3(0.4, 0.3, -0.8),
      new THREE.Vector3(-1.2, -0.4, -3.0),
      new THREE.Vector3(-2.6, -0.7, 0.8),
      new THREE.Vector3(0.8, 0.2, -1.0),
    ]);

    // Scroll & Pointer state
    let targetScroll = 0;
    let currentScroll = 0;
    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };

    const updateTargetScroll = () => {
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      targetScroll = Math.min(1, Math.max(0, window.scrollY / maxScroll));
    };
    updateTargetScroll();

    const onScroll = () => {
      updateTargetScroll();
    };

    const onPointerMove = (e: PointerEvent) => {
      pointer.tx = (e.clientX / window.innerWidth - 0.5) * 2;
      pointer.ty = (e.clientY / window.innerHeight - 0.5) * 2;
    };

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('resize', onResize);

    const clock = new THREE.Clock();
    const tmpPos = new THREE.Vector3();
    const tmpLook = new THREE.Vector3();
    const tokenPos = new THREE.Vector3();
    let frameId = 0;
    let lastReportedScroll = -1;

    const animate = () => {
      frameId = requestAnimationFrame(animate);
      const elapsed = clock.getElapsedTime();

      currentScroll += (targetScroll - currentScroll) * 0.065;
      pointer.x += (pointer.tx - pointer.x) * 0.06;
      pointer.y += (pointer.ty - pointer.y) * 0.06;

      if (onScrollProgress && Math.abs(currentScroll - lastReportedScroll) >= 0.004) {
        lastReportedScroll = currentScroll;
        onScrollProgress(currentScroll);
      }

      // Smoothly move camera along 3D scroll path + gentle mouse parallax
      camPosCurve.getPointAt(currentScroll, tmpPos);
      camLookCurve.getPointAt(currentScroll, tmpLook);

      camera.position.set(
        tmpPos.x + pointer.x * 0.55,
        tmpPos.y - pointer.y * 0.35,
        tmpPos.z
      );
      camera.lookAt(tmpLook);

      // Animate focal orbital sculpture with scroll rotation boost
      coreGroup.rotation.y = elapsed * 0.22 + currentScroll * Math.PI * 1.4;
      coreGroup.position.y = 0.2 + Math.sin(elapsed * 1.1) * 0.14;
      ring1.rotation.z = elapsed * 0.25 + currentScroll * 1.8;
      ring2.rotation.y = -elapsed * 0.32 - currentScroll * 2.1;
      ring3.rotation.x = elapsed * 0.4 + currentScroll * 2.6;
      centerCrystal.rotation.x = elapsed * 0.35;
      centerCrystal.rotation.y = elapsed * 0.45;
      wireCore.rotation.y = -elapsed * 0.2;

      // Animate token nodes flowing along the 3D queue spline
      tokenMeshes.forEach((item, idx) => {
        const t = (item.offset + elapsed * item.speed + currentScroll * 0.35) % 1;
        flowCurve.getPointAt(t, tokenPos);
        item.mesh.position.copy(tokenPos);
        item.mesh.rotation.x = elapsed * 0.8 + idx;
        item.mesh.rotation.y = elapsed * 0.9 + idx;
      });

      // Animate Analytics bars rising as user approaches lower half
      const barGrowth = THREE.MathUtils.clamp((currentScroll - 0.35) / 0.45, 0.25, 1);
      chartBars.forEach((bar, i) => {
        const pulse = 1 + Math.sin(elapsed * 1.8 + i * 0.7) * 0.06;
        const h = bar.targetHeight * barGrowth * pulse;
        bar.mesh.scale.y = h;
        bar.mesh.position.y = h / 2;
      });

      // Subtle monolith breath
      monolithPillars.forEach((pillar, idx) => {
        pillar.rotation.y = Math.sin(elapsed * 0.5 + idx) * 0.05 + currentScroll * 0.4;
      });

      particles.rotation.y = elapsed * 0.02 + currentScroll * 0.25;

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('resize', onResize);
      renderer.domElement.remove();
      renderer.dispose();
    };
  }, [onScrollProgress]);

  if (!webglReady) {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 bg-gradient-to-br from-[#F6F9FC] via-[#EEF4FC] to-[#E6EFFB]"
      />
    );
  }

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 h-full w-full"
    />
  );
}
