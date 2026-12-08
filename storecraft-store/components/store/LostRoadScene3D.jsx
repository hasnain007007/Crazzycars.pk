"use client";

import { useEffect, useRef } from "react";

/**
 * Full cinematic night-drive WebGL for the miss landing.
 * Client-only — parent loads via next/dynamic ssr:false.
 */
export default function LostRoadScene3D({ className = "", onReady }) {
  const hostRef = useRef(null);
  const onReadyRef = useRef(onReady);
  onReadyRef.current = onReady;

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
    let floaters = [];
    let sparks = [];
    let neonRings = [];
    let head;
    let fill;
    let resizeObs;
    let pointer = { x: 0, y: 0, tx: 0, ty: 0 };

    const reduce =
      window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ||
      document.documentElement.getAttribute("data-lite") === "1";

    const onPointer = (e) => {
      const r = host.getBoundingClientRect();
      pointer.tx = ((e.clientX - r.left) / r.width - 0.5) * 2;
      pointer.ty = ((e.clientY - r.top) / r.height - 0.5) * 2;
    };

    (async () => {
      const mod = await import("three");
      const THREE = mod.WebGLRenderer ? mod : mod.default || mod;
      if (!THREE?.WebGLRenderer) throw new Error("three missing WebGLRenderer");
      if (disposed || !hostRef.current) return;

      const w0 = Math.max(1, host.clientWidth);
      const h0 = Math.max(1, host.clientHeight);

      renderer = new THREE.WebGLRenderer({
        antialias: !reduce,
        alpha: false,
        powerPreference: "high-performance",
        preserveDrawingBuffer: true,
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, reduce ? 1.25 : 1.85));
      renderer.setSize(w0, h0, false);
      renderer.setClearColor(0x05070c, 1);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.35;
      host.appendChild(renderer.domElement);
      renderer.domElement.style.cssText = "display:block;width:100%;height:100%;";

      scene = new THREE.Scene();
      scene.fog = new THREE.FogExp2(0x05070c, 0.016);

      camera = new THREE.PerspectiveCamera(42, w0 / h0, 0.1, 160);
      camera.position.set(0.15, 2.15, 7.4);
      camera.lookAt(0, 0.85, -1.5);

      scene.add(new THREE.AmbientLight(0xb8c0d0, 0.55));

      const moon = new THREE.DirectionalLight(0xe8eef8, 1.35);
      moon.position.set(-5, 12, 3);
      scene.add(moon);

      const rim = new THREE.DirectionalLight(0xff4d4d, 1.8);
      rim.position.set(6, 3, -4);
      scene.add(rim);

      fill = new THREE.PointLight(0xff2a2a, 5.5, 28, 1.4);
      fill.position.set(-1.2, 2.2, 2.5);
      scene.add(fill);

      const frontFill = new THREE.PointLight(0xfff0d0, 3.2, 18, 1.5);
      frontFill.position.set(0.6, 1.6, 4.2);
      scene.add(frontFill);

      head = new THREE.SpotLight(0xfff6d8, 9, 55, Math.PI / 7, 0.4, 1);
      head.position.set(0.2, 1.0, 2.0);
      const headTarget = new THREE.Object3D();
      headTarget.position.set(0.3, 0.1, -22);
      scene.add(headTarget);
      head.target = headTarget;
      scene.add(head);

      // Horizon glow disc
      const glow = new THREE.Mesh(
        new THREE.CircleGeometry(18, 48),
        new THREE.MeshBasicMaterial({
          color: 0xc41e1e,
          transparent: true,
          opacity: 0.18,
          depthWrite: false,
        })
      );
      glow.position.set(0, 1.2, -48);
      scene.add(glow);

      const sky = new THREE.Mesh(
        new THREE.SphereGeometry(70, 28, 18),
        new THREE.MeshBasicMaterial({ color: 0x05070c, side: THREE.BackSide, fog: false })
      );
      scene.add(sky);

      // Stars
      {
        const count = reduce ? 80 : 220;
        const pos = new Float32Array(count * 3);
        for (let i = 0; i < count; i++) {
          pos[i * 3] = (Math.random() - 0.5) * 90;
          pos[i * 3 + 1] = 4 + Math.random() * 28;
          pos[i * 3 + 2] = -10 - Math.random() * 55;
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
        const stars = new THREE.Points(
          geo,
          new THREE.PointsMaterial({
            color: 0xffffff,
            size: 0.08,
            transparent: true,
            opacity: 0.85,
            depthWrite: false,
            sizeAttenuation: true,
          })
        );
        scene.add(stars);
      }

      // Road texture
      const canvas = document.createElement("canvas");
      canvas.width = 256;
      canvas.height = 512;
      const ctx = canvas.getContext("2d");
      const paintRoad = (offset) => {
        ctx.fillStyle = "#151a24";
        ctx.fillRect(0, 0, 256, 512);
        const g = ctx.createLinearGradient(0, 0, 256, 0);
        g.addColorStop(0, "#0c1018");
        g.addColorStop(0.18, "#1a2030");
        g.addColorStop(0.5, "#222938");
        g.addColorStop(0.82, "#1a2030");
        g.addColorStop(1, "#0c1018");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 256, 512);

        ctx.fillStyle = "#c41e1e";
        ctx.fillRect(18, 0, 5, 512);
        ctx.fillRect(233, 0, 5, 512);

        ctx.strokeStyle = "rgba(255,255,255,0.92)";
        ctx.lineWidth = 10;
        ctx.setLineDash([36, 28]);
        ctx.lineDashOffset = -offset;
        ctx.beginPath();
        ctx.moveTo(128, 0);
        ctx.lineTo(128, 512);
        ctx.stroke();
      };
      paintRoad(0);
      roadTex = new THREE.CanvasTexture(canvas);
      roadTex.wrapS = THREE.RepeatWrapping;
      roadTex.wrapT = THREE.RepeatWrapping;
      roadTex.repeat.set(1, 5);
      roadTex.colorSpace = THREE.SRGBColorSpace;

      const road = new THREE.Mesh(
        new THREE.PlaneGeometry(16, 80),
        new THREE.MeshStandardMaterial({
          map: roadTex,
          roughness: 0.88,
          metalness: 0.12,
          emissive: 0x1a0508,
          emissiveIntensity: 0.25,
        })
      );
      road.rotation.x = -Math.PI / 2;
      road.position.set(0, 0, -22);
      scene.add(road);

      // Neon center stripe (always readable)
      const stripe = new THREE.Mesh(
        new THREE.PlaneGeometry(0.18, 70),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 })
      );
      stripe.rotation.x = -Math.PI / 2;
      stripe.position.set(0, 0.03, -18);
      scene.add(stripe);

      // Roadside pylons
      for (let i = 0; i < 14; i++) {
        const h = 1.4 + (i % 3) * 0.7;
        const mat = new THREE.MeshStandardMaterial({
          color: i % 2 ? 0xc41e1e : 0x2a3344,
          emissive: i % 2 ? 0xc41e1e : 0x111827,
          emissiveIntensity: i % 2 ? 0.65 : 0.2,
          metalness: 0.35,
          roughness: 0.45,
        });
        const left = new THREE.Mesh(new THREE.BoxGeometry(0.35, h, 0.35), mat);
        left.position.set(-7.2, h / 2, -4 - i * 4.2);
        const right = left.clone();
        right.position.x = 7.2;
        scene.add(left, right);
      }

      // Floating neon rings in the distance
      for (let i = 0; i < 4; i++) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(2.2 + i * 0.35, 0.05, 8, 48),
          new THREE.MeshBasicMaterial({
            color: i % 2 ? 0xff3b3b : 0xffffff,
            transparent: true,
            opacity: 0.35 - i * 0.05,
          })
        );
        ring.position.set(0, 1.4, -18 - i * 7);
        ring.rotation.x = Math.PI / 2;
        scene.add(ring);
        neonRings.push(ring);
      }

      // —— Hero car (bright Crazzy red) ——
      car = new THREE.Group();
      const paint = new THREE.MeshStandardMaterial({
        color: 0xe11d2e,
        metalness: 0.62,
        roughness: 0.22,
        emissive: 0x7a0a14,
        emissiveIntensity: 0.55,
      });
      const dark = new THREE.MeshStandardMaterial({
        color: 0x111318,
        metalness: 0.7,
        roughness: 0.35,
      });
      const glass = new THREE.MeshStandardMaterial({
        color: 0xa8d4ff,
        metalness: 0.15,
        roughness: 0.12,
        transparent: true,
        opacity: 0.72,
        emissive: 0x1e3a5f,
        emissiveIntensity: 0.35,
      });

      const body = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.48, 4.4), paint);
      body.position.y = 0.62;
      car.add(body);

      const hood = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.12, 1.35), paint);
      hood.position.set(0, 0.9, 1.15);
      hood.rotation.x = 0.08;
      car.add(hood);

      const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.55, 2.15), glass);
      cabin.position.set(0, 1.08, -0.2);
      car.add(cabin);

      const roof = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 1.6), dark);
      roof.position.set(0, 1.38, -0.35);
      car.add(roof);

      const skirt = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.14, 4.15), dark);
      skirt.position.y = 0.34;
      car.add(skirt);

      const spoiler = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.1, 0.4), paint);
      spoiler.position.set(0, 1.22, -2.05);
      car.add(spoiler);
      const spoilerStemL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.28, 0.08), dark);
      spoilerStemL.position.set(-0.55, 1.05, -1.95);
      const spoilerStemR = spoilerStemL.clone();
      spoilerStemR.position.x = 0.55;
      car.add(spoilerStemL, spoilerStemR);

      const grille = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.28, 0.12), dark);
      grille.position.set(0, 0.55, 2.18);
      car.add(grille);

      const bulbMat = new THREE.MeshBasicMaterial({ color: 0xfff4c8 });
      [
        [-0.62, 0.58, 2.22],
        [0.62, 0.58, 2.22],
      ].forEach(([x, y, z]) => {
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 12), bulbMat);
        bulb.position.set(x, y, z);
        car.add(bulb);
        const halo = new THREE.PointLight(0xfff0c0, 1.4, 6, 2);
        halo.position.set(x, y, z + 0.15);
        car.add(halo);
      });

      // Tail lights
      const tailMat = new THREE.MeshBasicMaterial({ color: 0xff1a1a });
      [-0.7, 0.7].forEach((x) => {
        const t = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.14, 0.06), tailMat);
        t.position.set(x, 0.7, -2.18);
        car.add(t);
      });

      const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.32, 20);
      const tireMat = new THREE.MeshStandardMaterial({ color: 0x0a0a0a, roughness: 0.65 });
      const hubMat = new THREE.MeshStandardMaterial({
        color: 0xd1d5db,
        metalness: 0.9,
        roughness: 0.25,
        emissive: 0x334155,
        emissiveIntensity: 0.15,
      });
      const places = [
        [-1.05, 0.42, 1.35],
        [1.05, 0.42, 1.35],
        [-1.05, 0.42, -1.35],
        [1.05, 0.42, -1.35],
      ];
      wheels = places.map(([x, y, z]) => {
        const g = new THREE.Group();
        const tire = new THREE.Mesh(wheelGeo, tireMat);
        tire.rotation.z = Math.PI / 2;
        const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.34, 14), hubMat);
        hub.rotation.z = Math.PI / 2;
        g.add(tire, hub);
        g.position.set(x, y, z);
        car.add(g);
        return g;
      });

      // Brand plate under car nose (readable in frame)
      const plate = new THREE.Mesh(
        new THREE.PlaneGeometry(1.6, 0.22),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 })
      );
      plate.position.set(0, 0.48, 2.28);
      car.add(plate);

      car.position.set(0, 0.02, 1.1);
      car.rotation.y = Math.PI + 0.28;
      car.scale.setScalar(1.35);
      scene.add(car);

      // Floating accessory chips
      const chipGeo = new THREE.BoxGeometry(1.05, 0.32, 0.1);
      const chipDefs = [
        { c: 0xc41e1e, p: [-3.1, 2.0, -0.8] },
        { c: 0xf8fafc, p: [3.2, 2.4, -2.0] },
        { c: 0xc41e1e, p: [-2.6, 2.9, -3.8] },
        { c: 0x64748b, p: [2.8, 1.7, -5.0] },
      ];
      floaters = chipDefs.map(({ c, p }, i) => {
        const m = new THREE.MeshStandardMaterial({
          color: c,
          metalness: 0.4,
          roughness: 0.35,
          emissive: c,
          emissiveIntensity: 0.45,
        });
        const mesh = new THREE.Mesh(chipGeo, m);
        mesh.position.set(...p);
        mesh.userData.baseY = p[1];
        mesh.userData.phase = i * 1.15;
        scene.add(mesh);
        return mesh;
      });

      // Sparks / dust particles near road
      {
        const n = reduce ? 40 : 120;
        const pos = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) {
          pos[i * 3] = (Math.random() - 0.5) * 10;
          pos[i * 3 + 1] = 0.1 + Math.random() * 2.5;
          pos[i * 3 + 2] = -2 - Math.random() * 40;
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
        const pts = new THREE.Points(
          geo,
          new THREE.PointsMaterial({
            color: 0xff6b6b,
            size: 0.06,
            transparent: true,
            opacity: 0.7,
            depthWrite: false,
          })
        );
        scene.add(pts);
        sparks.push(pts);
      }

      host.addEventListener("pointermove", onPointer, { passive: true });

      let dash = 0;
      let readyFired = false;
      const clock = new THREE.Clock();
      const tick = () => {
        if (disposed) return;
        raf = requestAnimationFrame(tick);
        const t = clock.getElapsedTime();
        const dt = Math.min(clock.getDelta(), 0.05);

        pointer.x += (pointer.tx - pointer.x) * 0.06;
        pointer.y += (pointer.ty - pointer.y) * 0.06;

        if (!reduce) {
          dash = (dash + dt * 220) % 64;
          paintRoad(dash);
          roadTex.needsUpdate = true;
          roadTex.offset.y = (roadTex.offset.y + dt * 1.05) % 1;

          car.position.y = 0.02 + Math.sin(t * 2.4) * 0.045;
          car.position.x = Math.sin(t * 0.55) * 0.22;
          car.rotation.z = Math.sin(t * 1.5) * 0.025;
          car.rotation.y = Math.PI + 0.28 + Math.sin(t * 0.4) * 0.04;
          wheels.forEach((w) => {
            w.rotation.x -= dt * 12;
          });

          floaters.forEach((ch) => {
            ch.position.y = ch.userData.baseY + Math.sin(t * 1.5 + ch.userData.phase) * 0.28;
            ch.rotation.y = t * 0.55 + ch.userData.phase;
            ch.rotation.z = Math.sin(t + ch.userData.phase) * 0.12;
          });

          neonRings.forEach((r, i) => {
            r.rotation.z = t * (0.2 + i * 0.05);
            r.position.z = -18 - i * 7 + Math.sin(t * 0.3 + i) * 0.4;
          });

          sparks.forEach((pts) => {
            const arr = pts.geometry.attributes.position.array;
            for (let i = 0; i < arr.length; i += 3) {
              arr[i + 2] += dt * (8 + (i % 5));
              if (arr[i + 2] > 4) arr[i + 2] = -42;
            }
            pts.geometry.attributes.position.needsUpdate = true;
          });

          head.intensity = 7.5 + Math.sin(t * 4) * 0.8;
          fill.intensity = 5 + Math.sin(t * 1.8) * 0.6;
        }

        camera.position.x = 0.15 + pointer.x * 0.55 + Math.sin(t * 0.22) * 0.12;
        camera.position.y = 2.15 - pointer.y * 0.25;
        camera.lookAt(car.position.x * 0.4, 0.9, -1.2);

        renderer.render(scene, camera);

        if (!readyFired) {
          readyFired = true;
          host.classList.add("lrx-canvas--ready");
          try {
            onReadyRef.current?.();
          } catch {}
        }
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
    })().catch(() => {
      try {
        onReadyRef.current?.();
      } catch {}
    });

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      host.removeEventListener("pointermove", onPointer);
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
        roadTex?.dispose?.();
      } catch {}
    };
  }, []);

  return <div ref={hostRef} className={`lrx-canvas ${className}`.trim()} aria-hidden="true" />;
}
