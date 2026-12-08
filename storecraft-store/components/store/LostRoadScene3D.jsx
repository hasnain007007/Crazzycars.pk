"use client";

import { useEffect, useRef } from "react";

/**
 * Cinematic night-road WebGL scene for the miss landing.
 * Client-only; parent must load via next/dynamic ssr:false.
 */
export default function LostRoadScene3D({ className = "" }) {
  const hostRef = useRef(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host || typeof window === "undefined") return undefined;

    let disposed = false;
    let raf = 0;
    let renderer;
    let scene;
    let camera;
    let roadTex;
    let car;
    let wheels = [];
    let chips = [];
    let head;
    let resizeObs;

    const reduce =
      window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ||
      document.documentElement.getAttribute("data-lite") === "1";

    (async () => {
      const THREE = await import("three");
      if (disposed || !hostRef.current) return;

      const w0 = Math.max(1, host.clientWidth);
      const h0 = Math.max(1, host.clientHeight);

      renderer = new THREE.WebGLRenderer({
        antialias: !reduce,
        alpha: true,
        powerPreference: "high-performance",
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, reduce ? 1.25 : 1.75));
      renderer.setSize(w0, h0, false);
      renderer.setClearColor(0x000000, 0);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      host.appendChild(renderer.domElement);
      renderer.domElement.style.cssText = "display:block;width:100%;height:100%;";

      scene = new THREE.Scene();
      scene.fog = new THREE.FogExp2(0x07090e, 0.028);

      camera = new THREE.PerspectiveCamera(48, w0 / h0, 0.1, 120);
      camera.position.set(0.8, 2.6, 8.2);
      camera.lookAt(0, 0.8, -2);

      scene.add(new THREE.AmbientLight(0x9aa3b2, 0.85));
      const moon = new THREE.DirectionalLight(0xe2e8f0, 1.05);
      moon.position.set(-6, 10, 4);
      scene.add(moon);

      const redKey = new THREE.PointLight(0xc41e1e, 4.2, 32, 1.6);
      redKey.position.set(2.5, 2.4, 1);
      scene.add(redKey);

      head = new THREE.SpotLight(0xfff3c4, 6.5, 48, Math.PI / 6, 0.35, 1.05);
      head.position.set(0.35, 1.05, 1.1);
      const headlightTarget = new THREE.Object3D();
      headlightTarget.position.set(0.4, 0.2, -18);
      scene.add(headlightTarget);
      head.target = headlightTarget;
      scene.add(head);

      const canvas = document.createElement("canvas");
      canvas.width = 256;
      canvas.height = 512;
      const ctx = canvas.getContext("2d");
      const paintRoad = (offset) => {
        ctx.fillStyle = "#1a1f2a";
        ctx.fillRect(0, 0, 256, 512);
        ctx.fillStyle = "#11151c";
        ctx.fillRect(0, 0, 48, 512);
        ctx.fillRect(208, 0, 48, 512);
        ctx.strokeStyle = "rgba(255,255,255,0.75)";
        ctx.lineWidth = 8;
        ctx.setLineDash([28, 24]);
        ctx.lineDashOffset = -offset;
        ctx.beginPath();
        ctx.moveTo(128, 0);
        ctx.lineTo(128, 512);
        ctx.stroke();
        ctx.strokeStyle = "rgba(196,30,30,0.35)";
        ctx.setLineDash([]);
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(52, 0);
        ctx.lineTo(52, 512);
        ctx.moveTo(204, 0);
        ctx.lineTo(204, 512);
        ctx.stroke();
      };
      paintRoad(0);
      roadTex = new THREE.CanvasTexture(canvas);
      roadTex.wrapS = THREE.RepeatWrapping;
      roadTex.wrapT = THREE.RepeatWrapping;
      roadTex.repeat.set(1, 4);
      roadTex.colorSpace = THREE.SRGBColorSpace;

      const roadMat = new THREE.MeshStandardMaterial({
        map: roadTex,
        roughness: 0.92,
        metalness: 0.08,
      });
      const road = new THREE.Mesh(new THREE.PlaneGeometry(14, 60), roadMat);
      road.rotation.x = -Math.PI / 2;
      road.position.set(0, 0, -18);
      scene.add(road);

      const sky = new THREE.Mesh(
        new THREE.SphereGeometry(60, 24, 16),
        new THREE.MeshBasicMaterial({ color: 0x0b0e14, side: THREE.BackSide, fog: false })
      );
      scene.add(sky);

      car = new THREE.Group();
      const bodyMat = new THREE.MeshStandardMaterial({ color: 0x2a2a2e, metalness: 0.65, roughness: 0.28 });
      const accentMat = new THREE.MeshStandardMaterial({
        color: 0xc41e1e,
        metalness: 0.4,
        roughness: 0.4,
        emissive: 0xc41e1e,
        emissiveIntensity: 0.55,
      });
      const glassMat = new THREE.MeshStandardMaterial({
        color: 0x93c5fd,
        metalness: 0.2,
        roughness: 0.15,
        transparent: true,
        opacity: 0.55,
      });

      const body = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.45, 4.2), bodyMat);
      body.position.y = 0.55;
      car.add(body);
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.5, 2.1), glassMat);
      cabin.position.set(0, 0.95, -0.15);
      car.add(cabin);
      const skirt = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.12, 4.0), accentMat);
      skirt.position.y = 0.28;
      car.add(skirt);
      const spoiler = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 0.35), accentMat);
      spoiler.position.set(0, 1.05, -1.85);
      car.add(spoiler);

      const wheelGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.28, 18);
      const wheelMat = new THREE.MeshStandardMaterial({ color: 0x0a0a0a, roughness: 0.7 });
      const hubMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, metalness: 0.8, roughness: 0.3 });
      const places = [
        [-0.95, 0.38, 1.25],
        [0.95, 0.38, 1.25],
        [-0.95, 0.38, -1.25],
        [0.95, 0.38, -1.25],
      ];
      wheels = places.map(([x, y, z]) => {
        const g = new THREE.Group();
        const tire = new THREE.Mesh(wheelGeo, wheelMat);
        tire.rotation.z = Math.PI / 2;
        const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.3, 12), hubMat);
        hub.rotation.z = Math.PI / 2;
        g.add(tire, hub);
        g.position.set(x, y, z);
        car.add(g);
        return g;
      });

      const bulbMat = new THREE.MeshBasicMaterial({ color: 0xfff7cc });
      [
        [-0.55, 0.55, 2.05],
        [0.55, 0.55, 2.05],
      ].forEach(([x, y, z]) => {
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 10), bulbMat);
        b.position.set(x, y, z);
        car.add(b);
      });

      car.position.set(0, 0, 0.5);
      car.rotation.y = Math.PI + 0.35;
      scene.add(car);

      const chipGeo = new THREE.BoxGeometry(0.9, 0.28, 0.08);
      const chipLabels = [
        { c: 0xc41e1e, p: [-2.4, 1.8, -1.2] },
        { c: 0x111111, p: [2.6, 2.2, -2.4] },
        { c: 0xc41e1e, p: [-2.8, 2.6, -4.5] },
      ];
      chips = chipLabels.map(({ c, p }, i) => {
        const m = new THREE.MeshStandardMaterial({
          color: c,
          metalness: 0.3,
          roughness: 0.45,
          emissive: c,
          emissiveIntensity: 0.15,
        });
        const mesh = new THREE.Mesh(chipGeo, m);
        mesh.position.set(...p);
        mesh.userData.baseY = p[1];
        mesh.userData.phase = i * 1.3;
        scene.add(mesh);
        return mesh;
      });

      for (let i = 0; i < 8; i++) {
        const g = new THREE.Mesh(
          new THREE.PlaneGeometry(0.35 + Math.random() * 0.5, 1.2 + Math.random() * 2.2),
          new THREE.MeshBasicMaterial({
            color: i % 2 ? 0xc41e1e : 0x64748b,
            transparent: true,
            opacity: 0.25 + Math.random() * 0.25,
          })
        );
        g.position.set(-8 + i * 2.2, 0.8 + Math.random(), -28 - Math.random() * 6);
        scene.add(g);
      }

      let dash = 0;
      const clock = new THREE.Clock();
      const tick = () => {
        if (disposed) return;
        raf = requestAnimationFrame(tick);
        const t = clock.getElapsedTime();
        const dt = Math.min(clock.getDelta(), 0.05);

        if (!reduce) {
          dash = (dash + dt * 180) % 52;
          paintRoad(dash);
          roadTex.needsUpdate = true;
          roadTex.offset.y = (roadTex.offset.y + dt * 0.85) % 1;

          car.position.y = Math.sin(t * 2.2) * 0.04;
          car.rotation.z = Math.sin(t * 1.4) * 0.02;
          car.position.x = Math.sin(t * 0.7) * 0.15;
          wheels.forEach((w) => {
            w.rotation.x -= dt * 10;
          });
          chips.forEach((ch) => {
            ch.position.y = ch.userData.baseY + Math.sin(t * 1.6 + ch.userData.phase) * 0.22;
            ch.rotation.y = t * 0.4 + ch.userData.phase;
          });
          head.intensity = 3.1 + Math.sin(t * 3.5) * 0.35;
          camera.position.x = Math.sin(t * 0.25) * 0.35;
          camera.lookAt(car.position.x, 0.7, -3);
        }

        renderer.render(scene, camera);
      };
      tick();

      const onResize = () => {
        if (!host || !renderer || !camera) return;
        const w = Math.max(1, host.clientWidth);
        const h = Math.max(1, host.clientHeight);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
      };
      resizeObs = new ResizeObserver(onResize);
      resizeObs.observe(host);
    })().catch(() => {});

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      try {
        resizeObs?.disconnect();
      } catch {}
      try {
        if (renderer) {
          renderer.dispose();
          const el = renderer.domElement;
          el?.parentNode?.removeChild(el);
        }
        scene?.traverse((obj) => {
          if (obj.geometry) obj.geometry.dispose?.();
          const mat = obj.material;
          if (Array.isArray(mat)) mat.forEach((m) => m.dispose?.());
          else mat?.dispose?.();
        });
      } catch {}
    };
  }, []);

  return <div ref={hostRef} className={`lrx-canvas ${className}`.trim()} aria-hidden="true" />;
}
