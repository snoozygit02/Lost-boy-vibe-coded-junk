import React, { useEffect, useRef } from 'react';
import { loadLostBoySpritesheet, LostBoyTextureSet } from '../lib/cubeTextures';
import { MAZE_MAP } from '../lib/prankData';

export interface MazeControlRef {
  forward: boolean;
  back: boolean;
  strafeLeft: boolean;
  strafeRight: boolean;
  left: boolean;
  right: boolean;
  reset?: () => void;
}

interface LostBoyMazeGLProps {
  controlRef: React.MutableRefObject<MazeControlRef>;
  brightnessRef: React.MutableRefObject<number>;
  preloadedTextures?: LostBoyTextureSet | null;
  onReachExit: () => void;
  onStep?: (steps: number) => void;
}

// Per-vertex linear fog + classic Direct3D 8 half-pixel raster offset (Game Maker 7 style)
const VERT_SRC = `
attribute vec3 aPos;
attribute vec2 aUv;
uniform mat4 uMvp;
uniform mat4 uMv;
uniform float uFogStart;
uniform float uFogEnd;
uniform vec2 uHalfPixel;
varying vec2 vUv;
varying float vFog;
void main() {
  vec4 mvPos = uMv * vec4(aPos, 1.0);
  float dist = length(mvPos.xyz);
  vFog = clamp((dist - uFogStart) / (uFogEnd - uFogStart), 0.0, 1.0);
  vUv = aUv;
  vec4 clipPos = uMvp * vec4(aPos, 1.0);
  // Textbook D3D8 half-pixel offset: shifts screen mapping by (-0.5, +0.5) px
  clipPos.xy += uHalfPixel * clipPos.w;
  gl_Position = clipPos;
}
`;

const FRAG_SRC = `
precision mediump float;
uniform sampler2D uTex;
uniform float uShade;
uniform vec3 uFogColor;
uniform float uTexSize;
varying vec2 vUv;
varying float vFog;
void main() {
  // Subtle half-texel sampling offset (bilinear with no mipmapping)
  vec2 d3dUv = vUv + vec2(0.5 / uTexSize, 0.5 / uTexSize);
  vec4 texel = texture2D(uTex, d3dUv);
  vec3 lit = texel.rgb * uShade;
  vec3 col = mix(lit, uFogColor, vFog);
  // 16-bit RGB565 color limit with hard color banding and no dithering
  vec3 levels = vec3(31.0, 63.0, 31.0);
  col = floor(clamp(col, 0.0, 1.0) * levels + 0.5) / levels;
  gl_FragColor = vec4(col, 1.0);
}
`;

function compileShader(gl: WebGLRenderingContext, type: number, src: string): WebGLShader | null {
  const s = gl.createShader(type);
  if (!s) return null;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    gl.deleteShader(s);
    return null;
  }
  return s;
}

function mulMat4(a: Float32Array, b: Float32Array): Float32Array {
  const out = new Float32Array(16);
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) {
      out[c * 4 + r] =
        a[0 * 4 + r] * b[c * 4 + 0] +
        a[1 * 4 + r] * b[c * 4 + 1] +
        a[2 * 4 + r] * b[c * 4 + 2] +
        a[3 * 4 + r] * b[c * 4 + 3];
    }
  }
  return out;
}

function perspective(fovRad: number, aspect: number, near: number, far: number): Float32Array {
  const f = 1 / Math.tan(fovRad / 2);
  const nf = 1 / (near - far);
  return new Float32Array([
    f / aspect, 0, 0, 0,
    0, f, 0, 0,
    0, 0, (far + near) * nf, -1,
    0, 0, 2 * far * near * nf, 0,
  ]);
}

function buildViewMat(px: number, py: number, pz: number, yaw: number): Float32Array {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const rot = new Float32Array([
    c, 0, -s, 0,
    0, 1, 0, 0,
    s, 0, c, 0,
    0, 0, 0, 1,
  ]);
  const trans = new Float32Array([
    1, 0, 0, 0,
    0, 1, 0, 0,
    0, 0, 1, 0,
    -px, -py, -pz, 1,
  ]);
  return mulMat4(rot, trans);
}

function pushQuad(
  arr: number[],
  x0: number, y0: number, z0: number,
  x1: number, y1: number, z1: number,
  x2: number, y2: number, z2: number,
  x3: number, y3: number, z3: number,
) {
  arr.push(
    x0, y0, z0, 0, 1,
    x1, y1, z1, 1, 1,
    x2, y2, z2, 1, 0,
    x0, y0, z0, 0, 1,
    x2, y2, z2, 1, 0,
    x3, y3, z3, 0, 0,
  );
}

function buildMazeGeometry() {
  const normalWalls: number[] = [];
  const deadEndWalls: number[][] = Array.from({ length: 10 }, () => []);
  const floors: number[] = [];
  const ceil: number[] = [];

  const rows = MAZE_MAP.length;
  const cols = MAZE_MAP[0].length;
  const S = 10.0; // Oversized wide/long corridors, walls, floors, and ceilings
  const H = 9.6; // Towering walls

  const isOpen = (r: number, c: number) =>
    r >= 0 && c >= 0 && r < rows && c < cols && MAZE_MAP[r][c] === 0;

  // Map every dead-end pocket's back face (facing the corridor entrance) to frames 3..12
  const deadEndFaceMap = new Map<string, number>();
  let deadEndIdx = 0;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (!isOpen(r, c)) continue;
      const openDirs: [number, number][] = [];
      if (isOpen(r - 1, c)) openDirs.push([-1, 0]);
      if (isOpen(r + 1, c)) openDirs.push([1, 0]);
      if (isOpen(r, c - 1)) openDirs.push([0, -1]);
      if (isOpen(r, c + 1)) openDirs.push([0, 1]);

      if (openDirs.length === 1) {
        const [dr, dc] = openDirs[0];
        // Wall directly opposite the open entrance is at (r - dr, c - dc),
        // with its visible face pointing into cell (r, c) along (+dr, +dc).
        const key = `${r},${c}:${dr},${dc}`;
        deadEndFaceMap.set(key, deadEndIdx % 10);
        deadEndIdx += 1;
      }
    }
  }

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x0 = c * S;
      const z0 = r * S;
      const x1 = x0 + S;
      const z1 = z0 + S;

      if (isOpen(r, c)) {
        // Floor (frame 1) & ceiling (frame 2)
        pushQuad(floors, x0, 0, z1, x1, 0, z1, x1, 0, z0, x0, 0, z0);
        pushQuad(ceil, x0, H, z0, x1, H, z0, x1, H, z1, x0, H, z1);

        // Emit wall faces adjacent to this open cell (for reliable dead-end targeting)
        // North wall (at z0, facing +Z into this cell)
        if (!isOpen(r - 1, c)) {
          const de = deadEndFaceMap.get(`${r},${c}:1,0`);
          const target = de !== undefined ? deadEndWalls[de] : normalWalls;
          pushQuad(target, x0, 0, z0, x1, 0, z0, x1, H, z0, x0, H, z0);
        }
        // South wall (at z1, facing -Z into this cell)
        if (!isOpen(r + 1, c)) {
          const de = deadEndFaceMap.get(`${r},${c}:-1,0`);
          const target = de !== undefined ? deadEndWalls[de] : normalWalls;
          pushQuad(target, x1, 0, z1, x0, 0, z1, x0, H, z1, x1, H, z1);
        }
        // West wall (at x0, facing +X into this cell)
        if (!isOpen(r, c - 1)) {
          const de = deadEndFaceMap.get(`${r},${c}:0,1`);
          const target = de !== undefined ? deadEndWalls[de] : normalWalls;
          pushQuad(target, x0, 0, z1, x0, 0, z0, x0, H, z0, x0, H, z1);
        }
        // East wall (at x1, facing -X into this cell)
        if (!isOpen(r, c + 1)) {
          const de = deadEndFaceMap.get(`${r},${c}:0,-1`);
          const target = de !== undefined ? deadEndWalls[de] : normalWalls;
          pushQuad(target, x1, 0, z0, x1, 0, z1, x1, H, z1, x1, H, z0);
        }
      }
    }
  }

  return {
    normalWalls: new Float32Array(normalWalls),
    deadEndWalls: deadEndWalls.map((a) => new Float32Array(a)),
    floors: new Float32Array(floors),
    ceil: new Float32Array(ceil),
    tileSize: S,
  };
}

export function LostBoyMazeGL({
  controlRef,
  brightnessRef,
  preloadedTextures,
  onStep,
}: LostBoyMazeGLProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stepCbRef = useRef(onStep);
  stepCbRef.current = onStep;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const geo = buildMazeGeometry();
    const S = geo.tileSize;

    // Start in the central long horizontal corridor (row 5, col 6) facing West toward a dead end
    const player = {
      x: 6.5 * S,
      z: 5.5 * S,
      yaw: -Math.PI / 2,
      moveVel: 0,
      strafeVel: 0,
      turnVel: 0,
      stepAccum: 0,
      steps: 0,
    };

    const resetPlayer = () => {
      player.x = 6.5 * S;
      player.z = 5.5 * S;
      player.yaw = -Math.PI / 2;
      player.moveVel = 0;
      player.strafeVel = 0;
      player.turnVel = 0;
      player.stepAccum = 0;
    };
    controlRef.current.reset = resetPlayer;

    const canWalk = (nx: number, nz: number) => {
      const margin = 1.1;
      const checks = [
        [nx - margin, nz - margin],
        [nx + margin, nz - margin],
        [nx - margin, nz + margin],
        [nx + margin, nz + margin],
      ];
      for (const [cx, cz] of checks) {
        const c = Math.floor(cx / S);
        const r = Math.floor(cz / S);
        if (r < 0 || c < 0 || r >= MAZE_MAP.length || c >= MAZE_MAP[0].length) {
          return false;
        }
        if (MAZE_MAP[r][c] !== 0) return false;
      }
      return true;
    };

    const keys = { w: false, s: false, a: false, d: false };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'w' || e.key === 'W' || e.key === 'ArrowUp') keys.w = true;
      if (e.key === 's' || e.key === 'S' || e.key === 'ArrowDown') keys.s = true;
      if (e.key === 'a' || e.key === 'A' || e.key === 'ArrowLeft') keys.a = true;
      if (e.key === 'd' || e.key === 'D' || e.key === 'ArrowRight') keys.d = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'w' || e.key === 'W' || e.key === 'ArrowUp') keys.w = false;
      if (e.key === 's' || e.key === 'S' || e.key === 'ArrowDown') keys.s = false;
      if (e.key === 'a' || e.key === 'A' || e.key === 'ArrowLeft') keys.a = false;
      if (e.key === 'd' || e.key === 'D' || e.key === 'ArrowRight') keys.d = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    const approach = (current: number, target: number, maxDelta: number) => {
      if (Math.abs(target - current) <= maxDelta) return target;
      return current + Math.sign(target - current) * maxDelta;
    };

    const stepMovement = (dt: number) => {
      const turnSpeed = 2.15;

      const maxMoveSpeed = 10.5;
      const moveAccel = 44.0;
      const moveDecel = 26.0;

      const ctrl = controlRef.current;

      // Instant, crisp non-smooth turning
      if (keys.a || ctrl.left) player.yaw -= turnSpeed * dt;
      if (keys.d || ctrl.right) player.yaw += turnSpeed * dt;

      const targetMove = (keys.w || ctrl.forward ? 1 : 0) - (keys.s || ctrl.back ? 1 : 0);
      const mRate = targetMove !== 0 ? moveAccel : moveDecel;
      player.moveVel = approach(player.moveVel, targetMove * maxMoveSpeed, mRate * dt);

      const targetStrafe = (ctrl.strafeRight ? 1 : 0) - (ctrl.strafeLeft ? 1 : 0);
      const sRate = targetStrafe !== 0 ? moveAccel : moveDecel;
      player.strafeVel = approach(player.strafeVel, targetStrafe * maxMoveSpeed, sRate * dt);

      if (Math.abs(player.moveVel) > 0.005 || Math.abs(player.strafeVel) > 0.005) {
        const fwdX = Math.sin(player.yaw);
        const fwdZ = -Math.cos(player.yaw);
        const rightX = Math.cos(player.yaw);
        const rightZ = Math.sin(player.yaw);
        const dx = (fwdX * player.moveVel + rightX * player.strafeVel) * dt;
        const dz = (fwdZ * player.moveVel + rightZ * player.strafeVel) * dt;
        let moved = false;
        if (canWalk(player.x + dx, player.z)) {
          player.x += dx;
          moved = true;
        }
        if (canWalk(player.x, player.z + dz)) {
          player.z += dz;
          moved = true;
        }
        if (!moved) {
          player.moveVel *= 0.4;
          player.strafeVel *= 0.4;
        } else {
          player.stepAccum += Math.hypot(dx, dz);
          if (player.stepAccum >= 4.8) {
            player.stepAccum = 0;
            player.steps += 1;
            stepCbRef.current?.(player.steps);
          }
        }
      }
    };

    const gl = canvas.getContext('webgl', { antialias: false, alpha: false });
    let rafId = 0;
    let lastTime = performance.now();
    let disposed = false;

    const syncSize = () => {
      const w = Math.max(160, canvas.clientWidth || 320);
      const h = Math.max(140, canvas.clientHeight || 240);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      return { w, h };
    };

    if (gl) {
      const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
      const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
      if (!vs || !fs) return;
      const prog = gl.createProgram();
      if (!prog) return;
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      gl.useProgram(prog);

      const makeTex = (img?: HTMLCanvasElement, fallbackRgba?: [number, number, number, number]) => {
        const t = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, t);
        if (img) {
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        } else {
          const px = new Uint8Array(fallbackRgba ?? [48, 48, 48, 255]);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, px);
        }
        // GM7 / D3D8 style: basic bilinear filtering with no mipmaps generated or used
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        return t;
      };

      const makeBuf = (data: Float32Array) => {
        const b = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, b);
        gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
        return b;
      };

      const texWall = makeTex(preloadedTextures?.wall, [0, 0, 0, 255]);
      const texFloor = makeTex(preloadedTextures?.floor, [0, 0, 0, 255]);
      const texCeil = makeTex(preloadedTextures?.ceiling, [0, 0, 0, 255]);
      const texDeadEnds = Array.from({ length: 10 }, (_, i) =>
        makeTex(preloadedTextures?.deadEnds[i], [0, 0, 0, 255]),
      );

      // Fallback async load only if preloadedTextures was not supplied
      if (!preloadedTextures) {
        loadLostBoySpritesheet()
          .then((set) => {
            if (disposed) return;
            const upload = (tex: WebGLTexture | null, img: HTMLCanvasElement) => {
              if (!tex) return;
              gl.bindTexture(gl.TEXTURE_2D, tex);
              gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
              gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
              gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
              gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
              gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
            };
            upload(texWall, set.wall);
            upload(texFloor, set.floor);
            upload(texCeil, set.ceiling);
            set.deadEnds.forEach((canvasImg, i) => {
              if (texDeadEnds[i]) upload(texDeadEnds[i], canvasImg);
            });
          })
          .catch(() => {
            // Keep black fallback if image cannot load
          });
      }

      const bufNormalWalls = makeBuf(geo.normalWalls);
      const bufDeadEnds = geo.deadEndWalls.map(makeBuf);
      const bufFloor = makeBuf(geo.floors);
      const bufCeil = makeBuf(geo.ceil);

      const aPos = gl.getAttribLocation(prog, 'aPos');
      const aUv = gl.getAttribLocation(prog, 'aUv');
      const uMvp = gl.getUniformLocation(prog, 'uMvp');
      const uMv = gl.getUniformLocation(prog, 'uMv');
      const uTex = gl.getUniformLocation(prog, 'uTex');
      const uShade = gl.getUniformLocation(prog, 'uShade');
      const uFogStart = gl.getUniformLocation(prog, 'uFogStart');
      const uFogEnd = gl.getUniformLocation(prog, 'uFogEnd');
      const uFogColor = gl.getUniformLocation(prog, 'uFogColor');
      const uHalfPixel = gl.getUniformLocation(prog, 'uHalfPixel');
      const uTexSize = gl.getUniformLocation(prog, 'uTexSize');

      gl.uniform1i(uTex, 0);
      gl.uniform1f(uFogStart, 6.0);
      gl.uniform1f(uFogEnd, 40.0);
      gl.uniform3f(uFogColor, 0.0, 0.0, 0.0);
      gl.uniform1f(uTexSize, 256.0);

      gl.enable(gl.DEPTH_TEST);
      gl.clearColor(0.0, 0.0, 0.0, 1.0);

      const drawGroup = (
        buf: WebGLBuffer | null,
        vertCount: number,
        tex: WebGLTexture | null,
        shade: number,
      ) => {
        if (!buf || vertCount === 0) return;
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.enableVertexAttribArray(aPos);
        gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 5 * 4, 0);
        gl.enableVertexAttribArray(aUv);
        gl.vertexAttribPointer(aUv, 2, gl.FLOAT, false, 5 * 4, 3 * 4);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.uniform1f(uShade, shade);
        gl.drawArrays(gl.TRIANGLES, 0, vertCount);
      };

      const render = (now: number) => {
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;
        stepMovement(dt);

        const { w, h } = syncSize();
        gl.viewport(0, 0, w, h);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

        const proj = perspective((62 * Math.PI) / 180, w / h, 0.1, 140);
        const mv = buildViewMat(player.x, 3.4, player.z, player.yaw);
        const mvp = mulMat4(proj, mv);

        gl.uniformMatrix4fv(uMvp, false, mvp);
        gl.uniformMatrix4fv(uMv, false, mv);
        gl.uniform2f(uHalfPixel, -1.0 / w, 1.0 / h);

        const br = Math.max(0, Math.min(1, brightnessRef.current));
        drawGroup(bufFloor, geo.floors.length / 5, texFloor, 0.95 * br);
        drawGroup(bufCeil, geo.ceil.length / 5, texCeil, 0.82 * br);
        drawGroup(bufNormalWalls, geo.normalWalls.length / 5, texWall, 1.0 * br);
        bufDeadEnds.forEach((b, i) => {
          drawGroup(b, geo.deadEndWalls[i].length / 5, texDeadEnds[i], 1.05 * br);
        });

        rafId = requestAnimationFrame(render);
      };

      rafId = requestAnimationFrame(render);

      return () => {
        disposed = true;
        cancelAnimationFrame(rafId);
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
        [texWall, texFloor, texCeil, ...texDeadEnds].forEach((t) => gl.deleteTexture(t));
        [bufNormalWalls, ...bufDeadEnds, bufFloor, bufCeil].forEach((b) => gl.deleteBuffer(b));
        gl.deleteProgram(prog);
        gl.deleteShader(vs);
        gl.deleteShader(fs);
      };
    }

    // Minimal 2D fallback if WebGL is unavailable
    const ctx2d = canvas.getContext('2d');
    if (!ctx2d) return;
    const render2d = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      stepMovement(dt);
      const { w, h } = syncSize();
      ctx2d.fillStyle = '#000';
      ctx2d.fillRect(0, 0, w, h);
      const cellPx = Math.floor(Math.min(w, h) / MAZE_MAP.length);
      const ox = (w - cellPx * MAZE_MAP[0].length) / 2;
      const oy = (h - cellPx * MAZE_MAP.length) / 2;
      for (let r = 0; r < MAZE_MAP.length; r++) {
        for (let c = 0; c < MAZE_MAP[0].length; c++) {
          if (MAZE_MAP[r][c] === 0) continue;
          ctx2d.fillStyle = '#6f7862';
          ctx2d.fillRect(ox + c * cellPx, oy + r * cellPx, cellPx - 1, cellPx - 1);
        }
      }
      ctx2d.fillStyle = '#ffd24d';
      ctx2d.beginPath();
      ctx2d.arc(ox + (player.x / S) * cellPx, oy + (player.z / S) * cellPx, 5, 0, Math.PI * 2);
      ctx2d.fill();
      rafId = requestAnimationFrame(render2d);
    };
    rafId = requestAnimationFrame(render2d);
    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [controlRef, preloadedTextures]);

  return (
    <canvas
      ref={canvasRef}
      aria-label="Lost Boy 3D maze view"
      className="w-full h-full block bg-black"
    />
  );
}
