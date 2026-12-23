// Escudo 3D do veredito — o elemento de imersão do app (padrão WareTrack:
// 3D com significado, não enfeite). O escudo é o veredito em si: a cor é a
// do veredito, o símbolo dentro dele também (✓ / ! / ✕), e ele reage ao
// ponteiro e ao toque, como um objeto que a pessoa pode "segurar" na tela.
//
// Decisões de engenharia:
// - three.js puro (sem react-three-fiber/drei): um único objeto não
//   justifica o peso extra do fiber + drei no bundle do PWA.
// - Tudo local e offline: nenhuma textura externa, nenhuma rede.
// - Sem WebGL (aparelho antigo, jsdom, modo restrito) o componente não
//   renderiza nada e o pai usa o escudo 2D (SVG) — nunca quebra o app.
// - prefers-reduced-motion: quadro estático, sem rotação nem pulso.
// - O canvas é aria-hidden: o significado vem do texto do veredito.
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import type { Verdict } from '../lib/analyze';
import { prefersReducedMotion } from '../lib/motion';
import {
  MonitorQualidadeAdaptativa,
  classificaGpuTier,
  particulasDoTier,
  perfilQualidadeAdaptativa,
  pixelRatioDoTier,
  sondaSinaisGpu,
} from '../lib/gpu-quality';
import { Shield } from './Shield';

const VERDICT_COLOR: Record<Verdict, number> = {
  golpe: 0xb91c1c,
  suspeito: 0x92400e,
  seguro: 0x15803d,
};

function shieldShape(): THREE.Shape {
  // Contorno clássico de escudo, centrado na origem, ~2,2 de altura.
  const s = new THREE.Shape();
  s.moveTo(0, 1.15);
  s.bezierCurveTo(0.55, 1.05, 0.9, 0.95, 1.0, 0.85);
  s.lineTo(1.0, -0.05);
  s.bezierCurveTo(1.0, -0.65, 0.55, -1.0, 0, -1.15);
  s.bezierCurveTo(-0.55, -1.0, -1.0, -0.65, -1.0, -0.05);
  s.lineTo(-1.0, 0.85);
  s.bezierCurveTo(-0.9, 0.95, -0.55, 1.05, 0, 1.15);
  return s;
}

function buildMark(verdict: Verdict): THREE.Group {
  // Símbolo branco na frente do escudo, em relevo (z positivo).
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35, metalness: 0.1 });
  const bar = (w: number, h: number, x: number, y: number, rot: number): THREE.Mesh => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.12), mat);
    m.position.set(x, y, 0.22);
    m.rotation.z = rot;
    return m;
  };
  if (verdict === 'seguro') {
    // ✓ — duas barras formando o check.
    group.add(bar(0.16, 0.5, -0.22, -0.08, Math.PI / 4));
    group.add(bar(0.16, 0.85, 0.18, 0.08, -Math.PI / 4));
  } else if (verdict === 'golpe') {
    // ✕ — duas barras cruzadas.
    group.add(bar(0.18, 1.0, 0, 0, Math.PI / 4));
    group.add(bar(0.18, 1.0, 0, 0, -Math.PI / 4));
  } else {
    // ! — barra vertical + ponto.
    group.add(bar(0.18, 0.75, 0, 0.18, 0));
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.11, 20, 20), mat);
    dot.position.set(0, -0.48, 0.22);
    group.add(dot);
  }
  return group;
}

// Tier de GPU medido (A169): sonda de sinais + classificacao. Sem
// WebGL o tier e 'sem-webgl' e o escudo 2D assume como fallback.

export function Shield3D({ verdict, size = 260 }: { verdict: Verdict; size?: number }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const verdictRef = useRef(verdict);
  // Tier medido uma vez, no render: define antialias, pixelRatio,
  // particulas e rotacao automatica da cena (A169).
  const tierInicial = useMemo(() => classificaGpuTier(sondaSinaisGpu()), []);
  const [falhaWebgl, setFalhaWebgl] = useState(false);
  const webglOk = tierInicial !== 'sem-webgl' && !falhaWebgl;

  // Mantém a ref sincronizada com o veredito atual para o loop de animação
  // ler o valor mais recente sem recriar a cena. Atualizar ref durante o
  // render é proibido pela regra react-hooks/refs — por isso o efeito.
  useEffect(() => {
    verdictRef.current = verdict;
  }, [verdict]);

  useEffect(() => {
    if (!webglOk) return;
    const host = hostRef.current;
    if (!host) return;
    const reduced = prefersReducedMotion();

    const perfil = perfilQualidadeAdaptativa(tierInicial);
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: perfil.antialias, alpha: true });
    } catch {
      // Falha de criacao (ex.: limite de contextos): fallback visivel
      // com o escudo 2D, nunca tela vazia nem quebra do app.
      queueMicrotask(() => setFalhaWebgl(true));
      return;
    }
    renderer.setPixelRatio(pixelRatioDoTier(perfil, window.devicePixelRatio));
    renderer.shadowMap.enabled = perfil.sombras;
    const aoPerderContexto = () => setFalhaWebgl(true);
    renderer.domElement.addEventListener('webglcontextlost', aoPerderContexto);
    renderer.setSize(size, size);
    renderer.setClearColor(0x000000, 0);
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
    camera.position.set(0, 0, 4.6);

    scene.add(new THREE.AmbientLight(0xffffff, 0.85));
    const key = new THREE.DirectionalLight(0xffffff, 1.6);
    key.position.set(2.5, 3, 4);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0xffffff, 0.7);
    rim.position.set(-3, -1, -2);
    scene.add(rim);

    const group = new THREE.Group();
    scene.add(group);

    const shieldGeo = new THREE.ExtrudeGeometry(shieldShape(), {
      depth: 0.28,
      bevelEnabled: true,
      bevelThickness: 0.06,
      bevelSize: 0.05,
      bevelSegments: 2,
      curveSegments: 24,
    });
    shieldGeo.center();
    const shieldMat = new THREE.MeshStandardMaterial({
      color: VERDICT_COLOR[verdictRef.current],
      emissive: VERDICT_COLOR[verdictRef.current],
      emissiveIntensity: 0.25,
      roughness: 0.3,
      metalness: 0.35,
    });
    const shield = new THREE.Mesh(shieldGeo, shieldMat);
    group.add(shield);

    // Anel fino ao redor do escudo — o "radar" que gira devagar.
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.62, 0.02, 12, 80),
      new THREE.MeshStandardMaterial({
        color: VERDICT_COLOR[verdictRef.current],
        emissive: VERDICT_COLOR[verdictRef.current],
        emissiveIntensity: 0.6,
        roughness: 0.4,
        metalness: 0.2,
      }),
    );
    group.add(ring);

    let mark = buildMark(verdictRef.current);
    group.add(mark);

    // Partículas discretas subindo — poeira de luz, não distração.
    const particleGeo = new THREE.BufferGeometry();
    const particleCount = 40;
    const positions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const radius = 1.9 + Math.random() * 0.7;
      positions[i * 3] = Math.cos(angle) * radius;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 3.4;
      positions[i * 3 + 2] = Math.sin(angle) * radius * 0.4;
    }
    particleGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    particleGeo.setDrawRange(0, particulasDoTier(40, perfil));
    const particles = new THREE.Points(
      particleGeo,
      new THREE.PointsMaterial({ color: 0xffffff, size: 0.035, transparent: true, opacity: 0.55 }),
    );
    group.add(particles);

    // Parallax do ponteiro/toque: o escudo inclina levemente para quem olha.
    const pointer = { x: 0, y: 0 };
    const onPointer = (e: PointerEvent) => {
      const rect = host.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      pointer.y = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    };
    host.addEventListener('pointermove', onPointer);
    host.addEventListener('pointerdown', onPointer);

    let raf = 0;
    let lastVerdict = verdictRef.current;
    let pulse = 0; // 0 = sem pulso; 1 = início do pulso ao trocar de veredito.
    const clock = new THREE.Clock();
    const targetColor = new THREE.Color(VERDICT_COLOR[verdictRef.current]);

    // Benchmark de frame time (A169): degrada ou sobe um nivel
    // aplicando pixelRatio, sombra e particulas sem remontar a cena.
    const monitor = new MonitorQualidadeAdaptativa(tierInicial, (tier) => {
      const novoPerfil = perfilQualidadeAdaptativa(tier);
      renderer.setPixelRatio(pixelRatioDoTier(novoPerfil, window.devicePixelRatio));
      renderer.shadowMap.enabled = novoPerfil.sombras;
      particleGeo.setDrawRange(0, particulasDoTier(40, novoPerfil));
    });
    let ultimoFrame = performance.now();
    const renderFrame = () => {
      const agora = performance.now();
      monitor.registrarFrame(agora - ultimoFrame);
      ultimoFrame = agora;
      const t = clock.getElapsedTime();
      const v = verdictRef.current;
      if (v !== lastVerdict) {
        // Troca de veredito: novo símbolo + pulso de escala + cor nova.
        group.remove(mark);
        mark = buildMark(v);
        group.add(mark);
        targetColor.set(VERDICT_COLOR[v]);
        pulse = 1;
        lastVerdict = v;
      }
      shieldMat.color.lerp(targetColor, 0.12);
      shieldMat.emissive.lerp(targetColor, 0.12);
      (ring.material as THREE.MeshStandardMaterial).color.lerp(targetColor, 0.12);
      (ring.material as THREE.MeshStandardMaterial).emissive.lerp(targetColor, 0.12);

      if (!reduced && perfil.rotacaoAutomatica) {
        group.rotation.y = Math.sin(t * 0.6) * 0.28 + pointer.x * 0.35;
        group.rotation.x = pointer.y * -0.22 + Math.sin(t * 0.8) * 0.05;
        group.position.y = Math.sin(t * 1.1) * 0.06;
        ring.rotation.z = t * 0.25;
        particles.rotation.y = t * 0.08;
        particles.position.y = Math.sin(t * 0.5) * 0.08;
      }
      // Pulso: escala 1 → 1,12 → 1 com decaimento.
      if (pulse > 0) {
        const s = 1 + Math.sin(pulse * Math.PI) * 0.12;
        group.scale.setScalar(s);
        pulse = Math.max(0, pulse - 0.03);
        if (pulse === 0) group.scale.setScalar(1);
      }
      renderer.render(scene, camera);
    };

    if (reduced) {
      renderFrame();
    } else {
      const loop = () => {
        renderFrame();
        raf = requestAnimationFrame(loop);
      };
      loop();
    }

    return () => {
      cancelAnimationFrame(raf);
      renderer.domElement.removeEventListener('webglcontextlost', aoPerderContexto);
      host.removeEventListener('pointermove', onPointer);
      host.removeEventListener('pointerdown', onPointer);
      shieldGeo.dispose();
      shieldMat.dispose();
      ring.geometry.dispose();
      (ring.material as THREE.Material).dispose();
      particleGeo.dispose();
      (particles.material as THREE.Material).dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === host) host.removeChild(renderer.domElement);
    };
    // size e webglOk são fixos por montagem; verdict é lido via ref para
    // não recriar a cena.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sem WebGL (aparelho antigo, jsdom, modo restrito): o escudo 2D assume.
  if (!webglOk) {
    return (
      <div
        className="flex items-center justify-center"
        style={{ width: size, height: size }}
        aria-hidden="true"
        data-fallback-sem-webgl="true"
        data-gpu-tier={tierInicial}
      >
        <Shield verdict={verdict} size={Math.round(size / 2)} />
      </div>
    );
  }
  return (
    <div
      ref={hostRef}
      aria-hidden="true"
      className="shield-3d"
      data-gpu-tier={tierInicial}
      style={{ width: size, height: size, touchAction: 'manipulation' }}
    />
  );
}
