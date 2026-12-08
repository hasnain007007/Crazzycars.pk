"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Interactive WebGL night-drive scene for miss/404 landings.
 * Loads three.js only in the browser; falls back to null if WebGL is unavailable.
 * Pointer drag orbits the car; click/tap does a hop + headlight flash.
 */
export default function LostRoadScene3D({ className = "", onReady, onError }) {
  const mountRef = useRef(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return undefined;

    const fail = (reason) => {
      setFailed(true);
      try {
        onError?.(reason);
      } catch {
        /* ignore */
      }
    };

    const reduce =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const lite =
      typeof document !== "undefined" &&
      document.documentElement.getAttribute("data-lite") === "1";
    if (reduce || lite) {
      fail(reduce ? "reduced-motion" : "lite");
      return undefined;
    }

    let disposed = false;
    let raf = 0;
    let renderer;
    let scene;
    let camera;
    let car;
    let wheels = [];
    let roadMat;
    let laneMat;
    let sparks = [];
    let floaters = [];
    let headlights = [];
    let hop = 0;
    let flash = 0;
    const pointer = { x: 0, y: 0, down: false, sx: 0, sy: 0, orbitX: 0.35, orbitY: 0.55 };
    const clock = { t: 0 };

    const onResize = () => {
      if (!renderer || !camera || !mount) return;
      const w = mount.clientWidth || 1;
      const h = mount.clientHeight || 1;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };

    const onPointerDown = (e) => {
      pointer.down = true;
      pointer.sx = e.clientX;
      pointer.sy = e.clientY;
    };
    const onPointerUp = (e) => {
      const dx = Math.abs(e.clientX - pointer.sx);
      const dy = Math.abs(e.clientY - pointer.sy);
      pointer.down = false;
      if (dx < 8 && dy < 8) {
        hop = 1;
        flash = 1;
      }
    };
    const onPointerMove = (e) => {
      const rect = mount.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
      pointer.x = nx;
      pointer.y = ny;
      if (pointer.down) {
        pointer.orbitY += (e.movementX || 0) * 0.005;
        pointer.orbitX += (e.movementY || 0) * 0.004;
        pointer.orbitX = Math.max(0.18, Math.min(0.85, pointer.orbitX));
      }
    };
    const onVisibility = () => {
      if (document.hidden) {
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
      } else if (!disposed && !raf) {
        raf = requestAnimationFrame(tick);
      }
    };

    function makeCar(THREE) {
      const group = new THREE.Group();
      const bodyMat = new THREE.MeshStandardMaterial({
        color: 0x141414,
        metalness: 0.85,
        roughness: 0.28,
      });
      const accentMat = new THREE.MeshStandardMaterial({
        color: 0xc41e1e,
        metalness: 0.55,
        roughness: 0.35,
        emissive: 0xc41e1e,
        emissiveIntensity: 0.15,
      });
      const glassMat = new THREE.MeshStandardMaterial({
        color: 0x7dd3fc,
        metalness: 0.2,
        roughness: 0.05,
        transparent: true,
        opacity: 0.55,
      });
      const chrome = new THREE.MeshStandardMaterial({
        color: 0xd4d4d8,
        metalness: 1,
        roughness: 0.18,
      });

      const lower = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.42, 1.1), bodyMat);
      lower.position.y = 0.42;
      lower.castShadow = true;
      group.add(lower);

      const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.38, 1.0), bodyMat);
      cabin.position.set(-0.12, 0.78, 0);
      cabin.castShadow = true;
      group.add(cabin);

      const roof = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.08, 0.95), bodyMat);
      roof.position.set(-0.18, 1.0, 0);
      group.add(roof);

      const glass = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.28, 0.92), glassMat);
      glass.position.set(-0.05, 0.8, 0);
      group.add(glass);

      const skirt = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.08, 1.14), accentMat);
      skirt.position.y = 0.22;
      group.add(skirt);

      const spoiler = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 1.05), accentMat);
      spoiler.position.set(-1.15, 0.72, 0);
      group.add(spoiler);
      const spoilerStem = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.18, 0.08), chrome);
      spoilerStem.position.set(-1.1, 0.62, 0.35);
      group.add(spoilerStem);
      const spoilerStem2 = spoilerStem.clone();
      spoilerStem2.position.z = -0.35;
      group.add(spoilerStem2);

      const hlGeo = new THREE.SphereGeometry(0.09, 12, 12);
      const hlMat = new THREE.MeshStandardMaterial({
        color: 0xfff7cc,
        emissive: 0xfff1a8,
        emissiveIntensity: 1.4,
        roughness: 0.2,
      });
      const hlL = new THREE.Mesh(hlGeo, hlMat);
      hlL.position.set(1.18, 0.42, 0.38);
      const hlR = hlL.clone();
      hlR.position.z = -0.38;
      group.add(hlL, hlR);
      headlights.push(hlL, hlR);

      const tlMat = new THREE.MeshStandardMaterial({
        color: 0xff1f1f,
        emissive: 0xc41e1e,
        emissiveIntensity: 0.9,
      });
      const tlL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, 0.22), tlMat);
      tlL.position.set(-1.2, 0.48, 0.38);
      const tlR = tlL.clone();
      tlR.position.z = -0.38;
      group.add(tlL, tlR);

      const wheelGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.22, 18);
      const tireMat = new THREE.MeshStandardMaterial({ color: 0x0a0a0a, roughness: 0.9 });
      const rimMat = new THREE.MeshStandardMaterial({
        color: 0xe5e7eb,
        metalness: 0.95,
        roughness: 0.2,
      });
      const positions = [
        [0.75, 0.28, 0.58],
        [0.75, 0.28, -0.58],
        [-0.75, 0.28, 0.58],
        [-0.75, 0.28, -0.58],
      ];
      for (const [x, y, z] of positions) {
        const w = new THREE.Group();
        const tire = new THREE.Mesh(wheelGeo, tireMat);
        tire.rotation.z = Math.PI / 2;
        const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.24, 12), rimMat);
        rim.rotation.z = Math.PI / 2;
        w.add(tire, rim);
        w.position.set(x, y, z);
        group.add(w);
        wheels.push(w);
      }

      group.position.set(0, 0, 0);
      return group;
    }

    function makeRoad(THREE) {
      const g = new THREE.Group();
      const road = new THREE.Mesh(
        new THREE.PlaneGeometry(18, 60),
        new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.95, metalness: 0.05 })
      );
      road.rotation.x = -Math.PI / 2;
      road.receiveShadow = true;
      roadMat = road.material;
      g.add(road);

      const shoulderL = new THREE.Mesh(
        new THREE.PlaneGeometry(2.2, 60),
        new THREE.MeshStandardMaterial({ color: 0x374151, roughness: 1 })
      );
      shoulderL.rotation.x = -Math.PI / 2;
      shoulderL.position.set(-5.2, 0.01, 0);
      g.add(shoulderL);
      const shoulderR = shoulderL.clone();
      shoulderR.position.x = 5.2;
      g.add(shoulderR);

      const laneCanvas = document.createElement("canvas");
      laneCanvas.width = 64;
      laneCanvas.height = 256;
      const ctx = laneCanvas.getContext("2d");
      ctx.fillStyle = "#1f2937";
      ctx.fillRect(0, 0, 64, 256);
      ctx.fillStyle = "#f8fafc";
      for (let y = 0; y < 256; y += 48) ctx.fillRect(28, y, 8, 26);
      const tex = new THREE.CanvasTexture(laneCanvas);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(1, 8);
      laneMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.9 });
      const lanes = new THREE.Mesh(new THREE.PlaneGeometry(0.35, 60), laneMat);
      lanes.rotation.x = -Math.PI / 2;
      lanes.position.y = 0.02;
      g.add(lanes);

      return g;
    }

    async function boot() {
      try {
        const THREE = await import("three");
        if (disposed || !mount) return;

        const w = mount.clientWidth || 640;
        const h = mount.clientHeight || 420;
        scene = new THREE.Scene();
        scene.background = new THREE.Color(0x07090e);
        scene.fog = new THREE.FogExp2(0x07090e, 0.045);

        camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 120);
        camera.position.set(4.2, 2.4, 5.4);

        renderer = new THREE.WebGLRenderer({
          antialias: w > 700,
          alpha: false,
          powerPreference: "high-performance",
        });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
        renderer.setSize(w, h, false);
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        renderer.domElement.style.width = "100%";
        renderer.domElement.style.height = "100%";
        renderer.domElement.style.display = "block";
        renderer.domElement.style.touchAction = "none";
        mount.appendChild(renderer.domElement);

        const hemi = new THREE.HemisphereLight(0x9ec9ff, 0x1a1a1a, 0.55);
        scene.add(hemi);
        const key = new THREE.DirectionalLight(0xffffff, 1.15);
        key.position.set(4, 8, 2);
        key.castShadow = true;
        key.shadow.mapSize.set(1024, 1024);
        key.shadow.camera.near = 1;
        key.shadow.camera.far = 30;
        scene.add(key);
        const rim = new THREE.DirectionalLight(0xc41e1e, 0.55);
        rim.position.set(-6, 3, -4);
        scene.add(rim);
        const fill = new THREE.PointLight(0xfff1c1, 0.6, 18);
        fill.position.set(2.5, 1.4, 2);
        scene.add(fill);

        // Stars
        const starGeo = new THREE.BufferGeometry();
        const starCount = 280;
        const starPos = new Float32Array(starCount * 3);
        for (let i = 0; i < starCount; i++) {
          starPos[i * 3] = (Math.random() - 0.5) * 60;
          starPos[i * 3 + 1] = 4 + Math.random() * 22;
          starPos[i * 3 + 2] = (Math.random() - 0.5) * 60;
        }
        starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
        scene.add(
          new THREE.Points(
            starGeo,
            new THREE.PointsMaterial({ color: 0xffffff, size: 0.06, sizeAttenuation: true })
          )
        );

        // City blocks along horizon
        const buildingMat = new THREE.MeshStandardMaterial({
          color: 0x111827,
          emissive: 0xc41e1e,
          emissiveIntensity: 0.08,
          roughness: 0.9,
        });
        for (let i = 0; i < 18; i++) {
          const bw = 0.8 + Math.random() * 1.6;
          const bh = 1.2 + Math.random() * 4.5;
          const bd = 0.8 + Math.random() * 1.2;
          const b = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), buildingMat.clone());
          b.material.emissiveIntensity = 0.04 + Math.random() * 0.12;
          const side = i % 2 === 0 ? -1 : 1;
          b.position.set(side * (7 + Math.random() * 5), bh / 2, -20 + i * 2.4 + Math.random());
          scene.add(b);
        }

        const road = makeRoad(THREE);
        scene.add(road);

        car = makeCar(THREE);
        scene.add(car);

        // Floating accessory orbs
        const labels = [0xc41e1e, 0xfbbf24, 0x38bdf8, 0xa78bfa];
        for (let i = 0; i < 4; i++) {
          const m = new THREE.Mesh(
            new THREE.IcosahedronGeometry(0.18, 0),
            new THREE.MeshStandardMaterial({
              color: labels[i],
              emissive: labels[i],
              emissiveIntensity: 0.45,
              metalness: 0.4,
              roughness: 0.3,
            })
          );
          m.userData = { phase: i * 1.4, radius: 2.1 + i * 0.25, y: 1.1 + (i % 2) * 0.35 };
          floaters.push(m);
          scene.add(m);
        }

        // Ground sparks trail
        for (let i = 0; i < 16; i++) {
          const s = new THREE.Mesh(
            new THREE.SphereGeometry(0.03, 6, 6),
            new THREE.MeshBasicMaterial({ color: 0xff6b4a })
          );
          s.userData = { life: Math.random() };
          sparks.push(s);
          scene.add(s);
        }

        mount.addEventListener("pointerdown", onPointerDown);
        window.addEventListener("pointerup", onPointerUp);
        mount.addEventListener("pointermove", onPointerMove);
        window.addEventListener("resize", onResize);
        document.addEventListener("visibilitychange", onVisibility);

        onReady?.();
        raf = requestAnimationFrame(tick);
      } catch (err) {
        console.warn("[LostRoadScene3D] WebGL unavailable:", err?.message || err);
        fail(err);
      }
    }

    function tick(now) {
      if (disposed || !renderer || !scene || !camera) return;
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - (clock.prev || now)) / 1000 || 0.016);
      clock.prev = now;
      clock.t += dt;

      if (laneMat?.map) {
        laneMat.map.offset.y = (laneMat.map.offset.y - dt * 1.8) % 1;
      }

      if (car) {
        for (const w of wheels) w.rotation.x -= dt * 14;
        if (hop > 0) {
          hop = Math.max(0, hop - dt * 1.8);
          const k = Math.sin((1 - hop) * Math.PI);
          car.position.y = k * 0.55;
          car.rotation.x = -k * 0.12;
        } else {
          car.position.y = Math.sin(clock.t * 5.5) * 0.02;
          car.rotation.x = 0;
          car.rotation.z = Math.sin(clock.t * 2.2) * 0.015;
        }
        if (flash > 0) {
          flash = Math.max(0, flash - dt * 2.2);
          for (const hl of headlights) {
            if (hl.material) hl.material.emissiveIntensity = 1.4 + flash * 3.5;
          }
        }
      }

      for (const f of floaters) {
        const a = clock.t * 0.7 + f.userData.phase;
        f.position.set(
          Math.cos(a) * f.userData.radius,
          f.userData.y + Math.sin(a * 1.6) * 0.15,
          Math.sin(a) * f.userData.radius * 0.55
        );
        f.rotation.x += dt * 1.2;
        f.rotation.y += dt * 1.6;
      }

      for (const s of sparks) {
        s.userData.life -= dt * 0.9;
        if (s.userData.life <= 0) {
          s.userData.life = 1;
          s.position.set(-1.1 - Math.random() * 0.4, 0.05, (Math.random() - 0.5) * 0.7);
          s.scale.setScalar(0.6 + Math.random());
        }
        s.position.x -= dt * 4.5;
        s.position.y += dt * 0.4;
        s.material.opacity = Math.max(0, s.userData.life);
        s.material.transparent = true;
      }

      const targetX = 3.6 + pointer.orbitY * 0.2 + pointer.x * 0.35;
      const targetY = 1.6 + pointer.orbitX * 1.8 - pointer.y * 0.25;
      const targetZ = 4.8 + Math.cos(pointer.orbitY) * 0.4;
      camera.position.x += (targetX - camera.position.x) * 0.06;
      camera.position.y += (targetY - camera.position.y) * 0.06;
      camera.position.z += (targetZ - camera.position.z) * 0.06;
      camera.lookAt(0, 0.55, 0);

      renderer.render(scene, camera);
    }

    boot();

    return () => {
      disposed = true;
      if (raf) cancelAnimationFrame(raf);
      mount.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointerup", onPointerUp);
      mount.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onVisibility);
      if (renderer) {
        renderer.dispose();
        if (renderer.domElement?.parentNode === mount) mount.removeChild(renderer.domElement);
      }
      // Dispose geometries/materials lightly
      scene?.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose?.();
        if (obj.material) {
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose?.());
          else obj.material.dispose?.();
        }
      });
    };
  }, [onReady, onError]);

  if (failed) return null;

  return (
    <div
      ref={mountRef}
      className={`lrs3d ${className}`.trim()}
      role="img"
      aria-label="Interactive 3D car driving on a night road — drag to look around, tap the car to hop"
    />
  );
}
