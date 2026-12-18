import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import {
  ARC,
  START,
  FIRST,
  LAST,
  LOOK_AHEAD,
  stationAngle,
  FAREWELL,
} from "./hall-layout.js";
import { useEffect, useRef } from "react";

const WIDTH = 4;
const HEIGHT = 5.1;
const point = (radius, angle, y = 0) =>
  new THREE.Vector3(radius * Math.sin(angle), y, -radius * Math.cos(angle));

function texture(w, h, paint) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  paint(canvas.getContext("2d"), w, h);
  const result = new THREE.CanvasTexture(canvas);
  result.colorSpace = THREE.SRGBColorSpace;
  return result;
}

function surface(scene, inner, outer, y1, y2, material, repeats = 1) {
  const vertices = [],
    uvs = [],
    indices = [];
  for (let i = 0; i <= 256; i++) {
    const a = (ARC * i) / 256;
    vertices.push(
      ...point(inner, a, y1).toArray(),
      ...point(outer, a, y2).toArray(),
    );
    uvs.push(0, (repeats * i) / 256, 1, (repeats * i) / 256);
    if (i < 256) {
      const n = i * 2;
      indices.push(n, n + 1, n + 2, n + 1, n + 3, n + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, material);
  scene.add(mesh);
  return mesh;
}

function piece(parent, geometry, material, x, y, z) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}
const box = (parent, mat, w, h, d, x, y, z) =>
  piece(parent, new THREE.BoxGeometry(w, h, d), mat, x, y, z);
const cylinder = (parent, mat, r, h, x, y, z, bottom = r) =>
  piece(parent, new THREE.CylinderGeometry(r, bottom, h, 24), mat, x, y, z);
const ring = (parent, mat, radius, thickness, x, y, z) =>
  piece(
    parent,
    new THREE.TorusGeometry(radius, thickness, 8, 48),
    mat,
    x,
    y,
    z,
  );

function decorate(group, index, materials) {
  const { charcoal, trim, gold } = materials;
  const plant = new THREE.MeshStandardMaterial({
    color: "#596c4d",
    roughness: 0.83,
  });
  const foliage = new THREE.MeshStandardMaterial({
    color: "#78866a",
    roughness: 0.85,
  });
  const clay = new THREE.MeshStandardMaterial({
    color: "#8b7a68",
    roughness: 0.86,
  });
  const cream = new THREE.MeshStandardMaterial({
    color: "#b3aa9b",
    roughness: 0.68,
  });
  const display = new THREE.Group();
  group.add(display);
  display.position.z = 1.0;
  if (index % 4 === 0) {
    cylinder(display, clay, 0.31, 0.44, 0, 0.22, 0, 0.23);
    cylinder(display, charcoal, 0.29, 0.025, 0, 0.448, 0);
    for (let i = 0; i < 11; i++) {
      const angle = i * 2.39996,
        height = 0.62 + (i % 4) * 0.12;
      const stem = piece(
        display,
        new THREE.CylinderGeometry(0.013, 0.017, height - 0.37, 8),
        plant,
        Math.cos(angle) * 0.07,
        (height + 0.37) / 2,
        Math.sin(angle) * 0.07,
      );
      stem.rotation.z = Math.sin(angle) * 0.21;
      stem.rotation.x = Math.cos(angle) * 0.21;
      const leaf = piece(
        display,
        new THREE.SphereGeometry(0.19, 12, 8),
        i % 2 ? plant : foliage,
        Math.cos(angle) * 0.21,
        height,
        Math.sin(angle) * 0.21,
      );
      leaf.scale.set(0.57, 0.21, 1.48);
      leaf.rotation.y = angle;
      leaf.rotation.z = (i % 2 ? 1 : -1) * 0.28;
    }
  } else if (index % 4 === 1) {
    const blocks = [
      [0.72, 0.34, 0.6, 0, 0.17, 0],
      [0.51, 0.25, 0.47, 0.08, 0.455, 0.01],
      [0.35, 0.18, 0.35, -0.08, 0.67, 0.02],
    ];
    blocks.forEach(([w, h, d, x, y, z], i) => {
      const block = piece(
        display,
        new RoundedBoxGeometry(w, h, d, 2, 0.025),
        [charcoal, clay, cream][i],
        x,
        y,
        z,
      );
      block.rotation.y = (i - 1) * 0.12;
    });
  } else if (index % 4 === 2) {
    const pedestal = cylinder(display, charcoal, 0.37, 0.37, 0, 0.185, 0, 0.43);
    cylinder(display, trim, 0.39, 0.026, 0, 0.38, 0);
    const vase = piece(
      display,
      new THREE.SphereGeometry(0.25, 24, 16),
      cream,
      0.08,
      0.63,
      0.02,
    );
    vase.scale.set(0.8, 1.24, 0.8);
    cylinder(display, cream, 0.08, 0.18, 0.08, 0.93, 0.02, 0.12);
    cylinder(display, charcoal, 0.06, 0.018, 0.08, 1.03, 0.02);
    const accent = piece(
      display,
      new THREE.SphereGeometry(0.12, 16, 12),
      gold,
      -0.19,
      0.53,
      0.05,
    );
    accent.scale.y = 1.9;
  } else {
    const bench = piece(
      display,
      new RoundedBoxGeometry(0.95, 0.18, 0.44, 3, 0.04),
      clay,
      0,
      0.42,
      0,
    );
    for (const x of [-0.35, 0.35])
      box(display, charcoal, 0.06, 0.36, 0.35, x, 0.2, 0);
    const vase = cylinder(display, cream, 0.13, 0.32, 0.26, 0.68, 0, 0.17);
    cylinder(display, charcoal, 0.11, 0.02, 0.26, 0.85, 0);
  }
}
export default function CircularHall({
  items,
  progress,
  quality,
  focusItem,
  onPresented,
  onHover,
  onOpen,
  onReady,
  onError,
}) {
  const host = useRef(null),
    live = useRef({
      progress,
      quality,
      focusItem,
      onPresented,
      onHover,
      onOpen,
      onReady,
      onError,
    });
  live.current = {
    progress,
    quality,
    focusItem,
    onPresented,
    onHover,
    onOpen,
    onReady,
    onError,
  };
  useEffect(() => {
    const container = host.current;
    const RADIUS = Math.max(14, (items.length * 3.55) / ARC);
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: "high-performance",
      });
    } catch {
      live.current.onError();
      return;
    }
    container.appendChild(renderer.domElement);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.13;
    renderer.domElement.setAttribute(
      "aria-label",
      "Circular 3D showroom with interactive product exhibits",
    );
    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#242527");
    scene.fog = new THREE.FogExp2("#252628", 0.018);
    const camera = new THREE.PerspectiveCamera(67, 1, 0.08, 100);
    scene.add(new THREE.HemisphereLight("#f0efeb", "#3b3432", 1.8));
    const key = new THREE.DirectionalLight("#f3e9dc", 1.7);
    key.position.set(-6, 8, 6);
    scene.add(key);
    const fill = new THREE.DirectionalLight("#d4e4ff", 0.65);
    fill.position.set(6, 2, -8);
    scene.add(fill);
    const material = (color, extra = {}) =>
      new THREE.MeshStandardMaterial({
        color,
        roughness: 0.72,
        side: THREE.DoubleSide,
        ...extra,
      });
    const charcoal = material("#292b2e"),
      trim = material("#515256"),
      gold = material("#c6a461", { metalness: 0.58, roughness: 0.31 }),
      black = material("#25252a");
    const lightMaterial = new THREE.MeshBasicMaterial({
      color: "#fff4e1",
      toneMapped: false,
    });
    const shadowMap = texture(128, 128, (ctx, w, h) => {
      const gradient = ctx.createRadialGradient(
        w / 2,
        h / 2,
        0,
        w / 2,
        h / 2,
        w / 2,
      );
      gradient.addColorStop(0, "#151313b0");
      gradient.addColorStop(0.6, "#15131370");
      gradient.addColorStop(1, "#15131300");
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, w, h);
    });
    const contact = new THREE.MeshBasicMaterial({
      map: shadowMap,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const washMap = texture(128, 256, (ctx, w, h) => {
      ctx.scale(w, h);
      const gradient = ctx.createRadialGradient(0.5, 0.39, 0, 0.5, 0.46, 0.49);
      gradient.addColorStop(0, "#fff4d8d0");
      gradient.addColorStop(0.18, "#fff1d2a0");
      gradient.addColorStop(0.46, "#fff1d23a");
      gradient.addColorStop(0.78, "#fff2cc09");
      gradient.addColorStop(1, "#fff2cc00");
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, 1, 1);
    });
    const wash = new THREE.MeshBasicMaterial({
      map: washMap,
      transparent: true,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const floorGlowMap = texture(256, 256, (ctx, w, h) => {
      const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      g.addColorStop(0, "#fff1cfb0");
      g.addColorStop(0.23, "#ffead66b");
      g.addColorStop(0.55, "#fff0d423");
      g.addColorStop(1, "#fff0d400");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    });
    const floorGlow = new THREE.MeshBasicMaterial({
      map: floorGlowMap,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      side: THREE.DoubleSide,
    });
    const plasterMap = texture(1024, 2048, (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, w, 0);
      g.addColorStop(0, "#656669");
      g.addColorStop(0.12, "#77787b");
      g.addColorStop(0.6, "#737578");
      g.addColorStop(1, "#646568");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      let seed = 457;
      for (let i = 0; i < 100000; i++) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        ctx.fillStyle = i % 2 ? "#ffffff08" : "#16161612";
        ctx.fillRect(seed % w, (seed >>> 10) % h, 1 + (i % 2), 2);
      }
    });
    plasterMap.wrapT = THREE.RepeatWrapping;
    const gray = material("#dddddd", { map: plasterMap, roughness: 0.9 });
    const beamMaterial = new THREE.MeshBasicMaterial({
      color: "#fff2d5",
      transparent: true,
      opacity: 0.018,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    const carpetMap = texture(1024, 4096, (ctx, w, h) => {
      ctx.fillStyle = "#49131e";
      ctx.fillRect(0, 0, w, h);
      let seed = 127;
      for (let i = 0; i < 60000; i++) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        ctx.fillStyle = i % 2 ? "#a23e4426" : "#10071135";
        ctx.fillRect(seed % w, (seed >>> 10) % h, 1 + (i % 3), 3);
      }
      for (const x of [44, 58, w - 58, w - 44]) {
        ctx.fillStyle = "#c4a05a";
        ctx.fillRect(x, 0, 5, h);
      }
      ctx.strokeStyle = "#b98b4050";
      ctx.lineWidth = 3;
      for (let y = 0; y < h; y += 256) {
        for (const x of [100, w - 100]) {
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + 18, y + 20);
          ctx.lineTo(x, y + 40);
          ctx.lineTo(x - 18, y + 20);
          ctx.closePath();
          ctx.stroke();
        }
      }
    });
    carpetMap.wrapT = THREE.RepeatWrapping;
    carpetMap.anisotropy = Math.min(
      8,
      renderer.capabilities.getMaxAnisotropy(),
    );
    const stoneMap = texture(1024, 1024, (ctx, w, h) => {
      ctx.fillStyle = "#55575b";
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 50000; i++) {
        ctx.fillStyle = i % 2 ? "#ffffff05" : "#11111107";
        ctx.fillRect((i * 131 + i * i) % w, (i * 277) % h, 2, 2);
      }
      ctx.strokeStyle = "#494b4d";
      ctx.lineWidth = 3;
      ctx.strokeRect(1, 1, w - 2, h - 2);
    });
    stoneMap.wrapT = THREE.RepeatWrapping;
    stoneMap.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    surface(
      scene,
      RADIUS - WIDTH,
      RADIUS + WIDTH,
      0,
      0,
      material("#9a9b9c", { map: stoneMap, roughness: 0.42 }),
      34,
    );
    surface(
      scene,
      RADIUS - 1.62,
      RADIUS + 1.62,
      0.021,
      0.021,
      material("#ffffff", { map: carpetMap }),
      8,
    );
    surface(
      scene,
      RADIUS - WIDTH,
      RADIUS + WIDTH,
      HEIGHT,
      HEIGHT,
      material("#616366", { emissive: "#2e3033", emissiveIntensity: 0.55 }),
    );
    for (const side of [-1, 1]) {
      const wall = RADIUS + side * WIDTH;
      surface(scene, wall, wall, 0, HEIGHT, gray, 16);
      surface(
        scene,
        wall - side * 0.025,
        wall - side * 0.025,
        0.015,
        0.115,
        charcoal,
      );
      surface(
        scene,
        RADIUS + side * 2.72,
        RADIUS + side * 2.8,
        HEIGHT - 0.1,
        HEIGHT - 0.1,
        black,
      );
      surface(
        scene,
        RADIUS + side * 2.78,
        RADIUS + side * 2.83,
        HEIGHT - 0.13,
        HEIGHT - 0.13,
        trim,
      );
      surface(
        scene,
        wall - side * 0.035,
        wall - side * 0.035,
        4.92,
        4.96,
        lightMaterial,
      );
      surface(
        scene,
        RADIUS + side * 1.67,
        RADIUS + side * 1.69,
        0.028,
        0.028,
        gold,
      );
    }
    const stations = items.map((_, i) => stationAngle(i, items.length));
    const targets = [],
      exhibits = new Map(),
      loader = new THREE.TextureLoader();
    let disposed = false,
      dirty = true;
    function placed(radius, angle, inward = true) {
      const g = new THREE.Group();
      g.position.copy(point(radius, angle));
      g.rotation.y = -angle + (inward ? 0 : Math.PI);
      scene.add(g);
      return g;
    }
    // Restrained suspended pendants keep the original warm lighting brief.
    function chandelier(angle) {
      const g = placed(RADIUS, angle);
      cylinder(g, black, 0.025, 0.67, 0, 4.73, 0);
      cylinder(g, charcoal, 0.22, 0.05, 0, 5.04, 0);
      const frame = ring(g, gold, 0.52, 0.026, 0, 4.35, 0);
      frame.rotation.x = Math.PI / 2;
      const luminous = ring(g, lightMaterial, 0.51, 0.016, 0, 4.32, 0);
      luminous.rotation.x = Math.PI / 2;
      for (const sign of [-1, 1]) {
        const halo = ring(g, lightMaterial, 0.31, 0.016, sign * 0.15, 4.12, 0);
        halo.rotation.x = Math.PI / 2;
        halo.rotation.y = sign * 0.3;
      }
      const pool = piece(
        g,
        new THREE.PlaneGeometry(2.7, 3.1),
        floorGlow,
        0,
        0.024,
        0,
      );
      pool.rotation.x = -Math.PI / 2;
    }
    for (let i = 0; i < Math.max(6, Math.ceil(items.length / 3)); i++)
      chandelier(0.35 + (i * ARC) / Math.max(6, Math.ceil(items.length / 3)));

    // A physical introductory placard sits on the inward curve.
    const welcome = placed(RADIUS - (WIDTH - 0.14), 0.22, false);
    const welcomeMap = texture(1536, 1536, (ctx, w, h) => {
      ctx.fillStyle = "#303236";
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "#77716a";
      ctx.lineWidth = 3;
      ctx.strokeRect(40, 40, w - 80, h - 80);
      ctx.fillStyle = "#d3b47b";
      ctx.font = "500 43px Bahnschrift, Arial";
      ctx.fillText("H E Y B U N N Y   /   E X H I B I T I O N", 110, 160);
      ctx.fillStyle = "#f0efed";
      ctx.font = "600 162px Bahnschrift, Arial";
      ctx.font = "600 125px Bahnschrift, Arial";
      ctx.fillText("HeyBunny", 110, 475);
      ctx.fillText("Exhibition.", 110, 665);
      ctx.fillStyle = "#c0bfbf";
      ctx.font = "44px Bahnschrift, Arial";
      ctx.fillText("A collection of considered objects.", 110, 900);
      ctx.fillText("Scroll to begin your visit.", 110, 985);
      ctx.strokeStyle = "#bf9c62";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(110, 1210);
      ctx.lineTo(1426, 1210);
      ctx.stroke();
      ctx.fillStyle = "#f7f3eb";
      ctx.font = "500 34px Bahnschrift, Arial";
      ctx.fillText("H E Y B U N N Y", 110, 1340);
    });
    box(welcome, charcoal, 2.3, 2.3, 0.045, 0, 2.5, 0.02);
    piece(
      welcome,
      new THREE.PlaneGeometry(2.22, 2.22),
      new THREE.MeshBasicMaterial({ map: welcomeMap }),
      0,
      2.5,
      0.052,
    );
    const entryPool = piece(
      welcome,
      new THREE.PlaneGeometry(2.8, 2.4),
      floorGlow,
      0,
      0.032,
      1.1,
    );
    entryPool.rotation.x = -Math.PI / 2;

    items.forEach((item, i) => {
      const a = stations[i],
        side = i % 2 === 0 ? 1 : -1;
      const group = placed(RADIUS + side * (WIDTH - 0.29), a, side === 1);
      const wallWash = piece(
        group,
        new THREE.PlaneGeometry(3.55, 4.45),
        wash,
        0,
        2.45,
        -0.13,
      );
      wallWash.renderOrder = 1;
      const pool = piece(
        group,
        new THREE.PlaneGeometry(3.0, 2.7),
        floorGlow,
        0,
        0.035,
        1.42,
      );
      pool.rotation.x = -Math.PI / 2;
      const shadow = piece(
        group,
        new THREE.PlaneGeometry(2.2, 1.8),
        contact,
        0,
        0.026,
        0.93,
      );
      shadow.rotation.x = -Math.PI / 2;
      const frame = box(group, black, 2.24, 2.38, 0.055, 0, 2.65, 0.03);
      const border = box(group, trim, 2.18, 2.32, 0.026, 0, 2.65, 0.069);
      box(
        group,
        material("#c4c3bf", { roughness: 0.95 }),
        2.13,
        2.27,
        0.018,
        0,
        2.65,
        0.09,
      );
      const mat = new THREE.MeshBasicMaterial({
        transparent: true,
        side: THREE.DoubleSide,
      });
      const artwork = piece(
        group,
        new THREE.PlaneGeometry(1.91, 1.91),
        mat,
        0,
        2.68,
        0.105,
      );
      loader.load(
        item.image,
        (tex) => {
          if (disposed) {
            tex.dispose();
            return;
          }
          tex.colorSpace = THREE.SRGBColorSpace;
          mat.map = tex;
          mat.needsUpdate = true;
          dirty = true;
        },
        undefined,
        () => {},
      );
      decorate(group, i, { charcoal, trim, gold });
      const fixture = piece(
        group,
        new THREE.CylinderGeometry(0.105, 0.12, 0.28, 16),
        black,
        0,
        4.74,
        1.0,
      );
      const direction = new THREE.Vector3(0, -1, -0.42).normalize();
      fixture.quaternion.setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        direction,
      );
      const lamp = piece(
        group,
        new THREE.CircleGeometry(0.095, 24),
        lightMaterial,
        0,
        4.59,
        0.94,
      );
      lamp.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), direction);
      const beam = piece(
        group,
        new THREE.CylinderGeometry(0.7, 0.09, 2.6, 32, 1, true),
        beamMaterial,
        0,
        3.35,
        0.43,
      );
      beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction);
      exhibits.set(item.id, { group, artwork });
      group.userData.item = item;
      targets.push(frame, border, artwork);
    });
    const farewellAngle = ARC - 0.18;
    const exit = placed(RADIUS + WIDTH - 0.15, farewellAngle, true);
    const exitMap = texture(2048, 1536, (ctx, w, h) => {
      const ground = ctx.createLinearGradient(0, 0, w, h);
      ground.addColorStop(0, "#191c21");
      ground.addColorStop(0.48, "#25292b");
      ground.addColorStop(1, "#59432d");
      ctx.fillStyle = ground;
      ctx.fillRect(0, 0, w, h);
      ctx.save();
      ctx.translate(w * 0.74, h * 0.48);
      ctx.rotate(-0.35);
      for (let i = 0; i < 12; i++) {
        ctx.strokeStyle = i % 2 ? "#d1ae7048" : "#b89a6054";
        ctx.lineWidth = 7 + i * 2;
        ctx.beginPath();
        ctx.ellipse(0, 0, 250 + i * 42, 530 + i * 12, 0, 0.5, 5.7);
        ctx.stroke();
      }
      ctx.restore();
      ctx.fillStyle = "#ccb98e";
      ctx.font = "500 33px Georgia";
      ctx.fillText("H E Y B U N N Y  /  E X H I B I T I O N", 120, 190);
      ctx.fillStyle = "#f1e3bd";
      ctx.font = "italic 145px Georgia";
      ctx.fillText("Thank you", 120, 635);
      ctx.font = "italic 110px Georgia";
      ctx.fillText("for visiting.", 120, 785);
      ctx.strokeStyle = "#c6a469";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(120, 920);
      ctx.lineTo(900, 920);
      ctx.stroke();
      ctx.fillStyle = "#c3b9a4";
      ctx.font = "38px Georgia";
      ctx.fillText("Until our next encounter.", 120, 1020);
      ctx.strokeStyle = "#b69b6570";
      ctx.lineWidth = 2;
      ctx.strokeRect(40, 40, w - 80, h - 80);
    });
    box(exit, black, 3.25, 2.6, 0.07, 0, 2.6, 0.035);
    box(exit, gold, 3.18, 2.53, 0.035, 0, 2.6, 0.084);
    piece(
      exit,
      new THREE.PlaneGeometry(3.1, 2.45),
      new THREE.MeshBasicMaterial({ map: exitMap }),
      0,
      2.6,
      0.11,
    );
    const exitWash = piece(
      exit,
      new THREE.PlaneGeometry(4, 4.6),
      wash,
      0,
      2.55,
      -0.02,
    );
    exitWash.renderOrder = 1;
    const exitLight = piece(
      exit,
      new THREE.PlaneGeometry(3.8, 2.8),
      floorGlow,
      0,
      0.035,
      1.7,
    );
    exitLight.rotation.x = -Math.PI / 2;
    decorate(exit, 0, { charcoal, trim, gold });
    const raycaster = new THREE.Raycaster(),
      cursor = new THREE.Vector2();
    const hit = (event) => {
      const rect = renderer.domElement.getBoundingClientRect();
      cursor.set(
        ((event.clientX - rect.left) / rect.width) * 2 - 1,
        (-(event.clientY - rect.top) / rect.height) * 2 + 1,
      );
      raycaster.setFromCamera(cursor, camera);
      const found = raycaster.intersectObjects(targets, true)[0];
      let o = found?.object;
      while (o && !o.userData.item) o = o.parent;
      return o?.userData.item;
    };
    const move = (event) => {
      const item = hit(event);
      renderer.domElement.style.cursor = item ? "pointer" : "default";
      if (!item || live.current.focusItem) {
        live.current.onHover(null);
        return;
      }
      const rect = renderer.domElement.getBoundingClientRect();
      live.current.onHover({
        item,
        x: event.clientX - rect.left,
        y: event.clientY - rect.top,
      });
    };
    const leave = () => {
      renderer.domElement.style.cursor = "default";
      live.current.onHover(null);
    };
    const click = (e) => {
      const item = hit(e);
      if (item && !live.current.focusItem) live.current.onOpen(item);
    };
    renderer.domElement.addEventListener("pointermove", move);
    renderer.domElement.addEventListener("pointerleave", leave);
    renderer.domElement.addEventListener("click", click);
    const contextLost = (e) => {
      e.preventDefault();
      live.current.onError();
    };
    renderer.domElement.addEventListener("webglcontextlost", contextLost);
    let frame = 0,
      lastQuality,
      progressValue = live.current.progress,
      lastTime = performance.now();
    const resize = () => {
      const w = container.clientWidth,
        h = container.clientHeight;
      if (!w || !h) return;
      const ratio = Math.min(
        live.current.quality ? 3840 / w : Math.min(devicePixelRatio, 1.4),
        live.current.quality ? 2160 / h : 2,
        renderer.capabilities.maxTextureSize / Math.max(w, h),
      );
      renderer.setPixelRatio(ratio);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      lastQuality = live.current.quality;
      dirty = true;
    };
    const observer = new ResizeObserver(resize);
    observer.observe(container);
    resize();
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let focus = null;
    const smoothstep = (t) => t * t * (3 - 2 * t);
    function render(time) {
      frame = requestAnimationFrame(render);
      if (lastQuality !== live.current.quality) resize();
      const delta = Math.min(0.08, (time - lastTime) / 1000);
      lastTime = time;
      const selected = live.current.focusItem;
      if (selected) {
        const exhibit = exhibits.get(selected.id);
        if (exhibit) {
          if (!focus || focus.id !== selected.id) {
            const targetPosition = exhibit.group.localToWorld(
              new THREE.Vector3(0.1, 2.3, 3.7),
            );
            const targetLook = exhibit.group.localToWorld(
              new THREE.Vector3(0, 2.62, 0.22),
            );
            const targetCamera = camera.clone();
            targetCamera.position.copy(targetPosition);
            targetCamera.lookAt(targetLook);
            focus = {
              id: selected.id,
              start: time,
              fromPosition: camera.position.clone(),
              fromRotation: camera.quaternion.clone(),
              targetPosition,
              targetRotation: targetCamera.quaternion.clone(),
              presented: false,
              artwork: exhibit.artwork,
              initialRotation: exhibit.artwork.rotation.y,
              initialPosition: exhibit.artwork.position.clone(),
              initialScale: exhibit.artwork.scale.x,
            };
          }
          const elapsed = (time - focus.start) / 1000;
          const t = smoothstep(Math.min(1, elapsed / 1.15));
          camera.position
            .copy(focus.fromPosition)
            .lerp(focus.targetPosition, t);
          camera.quaternion
            .copy(focus.fromRotation)
            .slerp(focus.targetRotation, t);
          const spin = smoothstep(Math.min(1, elapsed / 1.9));
          const lift = Math.sin(Math.PI * spin);
          focus.artwork.rotation.y =
            focus.initialRotation + Math.sin(Math.PI * 2 * spin) * 0.24;
          focus.artwork.position.z = focus.initialPosition.z + 0.2 * lift;
          focus.artwork.scale.setScalar(focus.initialScale * (1 + 0.08 * lift));
          renderer.render(scene, camera);
          if (elapsed >= 2.05 && !focus.presented) {
            focus.presented = true;
            live.current.onPresented(selected);
          }
          return;
        }
      } else if (focus) {
        focus.artwork.rotation.y = focus.initialRotation;
        focus.artwork.position.copy(focus.initialPosition);
        focus.artwork.scale.setScalar(focus.initialScale);
        focus = null;
        dirty = true;
      }
      const signedDelta = live.current.progress - progressValue;
      const difference = Math.abs(signedDelta);
      if (!dirty && difference < 0.0001) return;
      progressValue =
        difference < 0.0001
          ? live.current.progress
          : progressValue +
            signedDelta * (1 - Math.exp(-delta * (reduced ? 16 : 7)));
      dirty = false;
      const angle = START + ARC * progressValue;
      camera.position.copy(point(RADIUS, angle, 1.78));
      const exhibitPosition =
        ((angle + LOOK_AHEAD - FIRST) / (LAST - FIRST)) *
        Math.max(1, items.length - 1);
      const introBlend =
        1 - THREE.MathUtils.smoothstep(progressValue, 0, 0.016);
      const radialLook = THREE.MathUtils.lerp(
        1.65 * Math.cos(Math.PI * exhibitPosition),
        -2.15,
        introBlend,
      );
      const look = point(RADIUS + radialLook, angle + 0.22, 1.98);
      const exitWeight = THREE.MathUtils.smoothstep(
        progressValue,
        0.9,
        FAREWELL,
      );
      look.lerp(point(RADIUS + WIDTH - 0.12, farewellAngle, 2.6), exitWeight);
      camera.lookAt(look);
      renderer.render(scene, camera);
    }
    render(performance.now());
    live.current.onReady();
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      renderer.domElement.removeEventListener("pointermove", move);
      renderer.domElement.removeEventListener("pointerleave", leave);
      renderer.domElement.removeEventListener("click", click);
      renderer.domElement.removeEventListener("webglcontextlost", contextLost);
      const geometries = new Set(),
        mats = new Set(),
        textures = new Set();
      scene.traverse((o) => {
        if (o.geometry) geometries.add(o.geometry);
        if (o.material) {
          mats.add(o.material);
          if (o.material.map) textures.add(o.material.map);
        }
      });
      geometries.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [items]);
  return <div ref={host} className="hall-canvas" />;
}
