import React, { useCallback, useEffect, useRef, useState } from 'react';

interface PayPalCubeAdProps {
  onCloseStart: () => void;
  onDismiss: () => void;
}

const VERT_SRC = `
attribute vec3 aPos;
attribute vec2 aUv;
uniform mat4 uMvp;
varying vec2 vUv;
void main() {
  vUv = aUv;
  gl_Position = uMvp * vec4(aPos, 1.0);
}
`;

const FRAG_SRC = `
precision mediump float;
uniform sampler2D uTex;
varying vec2 vUv;
void main() {
  gl_FragColor = texture2D(uTex, vUv);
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

const PAYPAL_IMAGE_URL = '/assets/aistudio/imakkges_4a6c8b6e.jpg';

function makeFallbackCanvas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0079c1';
    ctx.fillRect(0, 0, 256, 256);
  }
  return canvas;
}

const CUBE_VERTS = new Float32Array([
  // Front
  -1, -1,  1, 0, 1,   1, -1,  1, 1, 1,   1,  1,  1, 1, 0,
  -1, -1,  1, 0, 1,   1,  1,  1, 1, 0,  -1,  1,  1, 0, 0,
  // Back
   1, -1, -1, 0, 1,  -1, -1, -1, 1, 1,  -1,  1, -1, 1, 0,
   1, -1, -1, 0, 1,  -1,  1, -1, 1, 0,   1,  1, -1, 0, 0,
  // Right
   1, -1,  1, 0, 1,   1, -1, -1, 1, 1,   1,  1, -1, 1, 0,
   1, -1,  1, 0, 1,   1,  1, -1, 1, 0,   1,  1,  1, 0, 0,
  // Left
  -1, -1, -1, 0, 1,  -1, -1,  1, 1, 1,  -1,  1,  1, 1, 0,
  -1, -1, -1, 0, 1,  -1,  1,  1, 1, 0,  -1,  1, -1, 0, 0,
  // Top
  -1,  1,  1, 0, 1,   1,  1,  1, 1, 1,   1,  1, -1, 1, 0,
  -1,  1,  1, 0, 1,   1,  1, -1, 1, 0,  -1,  1, -1, 0, 0,
  // Bottom
  -1, -1, -1, 0, 1,   1, -1, -1, 1, 1,   1, -1,  1, 1, 0,
  -1, -1, -1, 0, 1,   1, -1,  1, 1, 0,  -1, -1,  1, 0, 0,
]);

export function PayPalCubeAd({ onCloseStart, onDismiss }: PayPalCubeAdProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [falling, setFalling] = useState(false);
  const dismissedRef = useRef(false);

  const finishDismiss = useCallback(() => {
    if (dismissedRef.current) return;
    dismissedRef.current = true;
    onDismiss();
  }, [onDismiss]);

  const handleClose = useCallback(() => {
    if (falling) return;
    setFalling(true);
    onCloseStart();
    // Safety fallback in case prefers-reduced-motion skips animationend
    window.setTimeout(finishDismiss, 1450);
  }, [falling, finishDismiss, onCloseStart]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleClose]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const gl = canvas.getContext('webgl', { antialias: true, alpha: false });
    if (!gl) return;

    const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
    if (!vs || !fs) return;
    const prog = gl.createProgram();
    if (!prog) return;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, CUBE_VERTS, gl.STATIC_DRAW);

    const aPos = gl.getAttribLocation(prog, 'aPos');
    const aUv = gl.getAttribLocation(prog, 'aUv');
    const uMvp = gl.getUniformLocation(prog, 'uMvp');
    const uTex = gl.getUniformLocation(prog, 'uTex');

    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 5 * 4, 0);
    gl.enableVertexAttribArray(aUv);
    gl.vertexAttribPointer(aUv, 2, gl.FLOAT, false, 5 * 4, 3 * 4);

    let disposed = false;
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, makeFallbackCanvas());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.uniform1i(uTex, 0);

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (disposed) return;
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 256;
      const ctx = c.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0, 256, 256);
      }
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    };
    img.src = PAYPAL_IMAGE_URL;

    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    // Solid retro green screen background
    gl.clearColor(0.0, 0.52, 0.0, 1.0);

    let rafId = 0;
    let last = performance.now();
    let rx = 0.4;
    let ry = 0.6;
    let px = 0;
    let py = 0;
    let vx = 1.9;
    let vy = 1.45;

    const render = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;

      const w = Math.max(160, canvas.clientWidth || 320);
      const h = Math.max(160, canvas.clientHeight || 480);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }

      const aspect = w / h;
      const dist = 7.2;
      const fov = (52 * Math.PI) / 180;
      const halfH = Math.tan(fov / 2) * dist - 1.35;
      const halfW = Math.tan(fov / 2) * dist * aspect - 1.35;

      px += vx * dt;
      py += vy * dt;
      if (px > Math.max(0.4, halfW)) {
        px = Math.max(0.4, halfW);
        vx = -Math.abs(vx);
      } else if (px < -Math.max(0.4, halfW)) {
        px = -Math.max(0.4, halfW);
        vx = Math.abs(vx);
      }
      if (py > Math.max(0.4, halfH)) {
        py = Math.max(0.4, halfH);
        vy = -Math.abs(vy);
      } else if (py < -Math.max(0.4, halfH)) {
        py = -Math.max(0.4, halfH);
        vy = Math.abs(vy);
      }

      rx += dt * 1.1;
      ry += dt * 1.45;

      gl.viewport(0, 0, w, h);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      const cx = Math.cos(rx);
      const sx = Math.sin(rx);
      const cy = Math.cos(ry);
      const sy = Math.sin(ry);

      const rotX = new Float32Array([
        1, 0, 0, 0,
        0, cx, sx, 0,
        0, -sx, cx, 0,
        0, 0, 0, 1,
      ]);
      const rotY = new Float32Array([
        cy, 0, -sy, 0,
        0, 1, 0, 0,
        sy, 0, cy, 0,
        0, 0, 0, 1,
      ]);
      const trans = new Float32Array([
        1, 0, 0, 0,
        0, 1, 0, 0,
        0, 0, 1, 0,
        px, py, -dist, 1,
      ]);

      const proj = perspective(fov, aspect, 0.1, 40);
      const mv = mulMat4(trans, mulMat4(rotY, rotX));
      const mvp = mulMat4(proj, mv);

      gl.uniformMatrix4fv(uMvp, false, mvp);
      gl.drawArrays(gl.TRIANGLES, 0, 36);

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      gl.deleteTexture(tex);
      gl.deleteBuffer(buf);
      gl.deleteProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }, []);

  return (
    <div
      onAnimationEnd={(e) => {
        if (falling && e.target === e.currentTarget) {
          finishDismiss();
        }
      }}
      className={`fixed inset-0 z-50 bg-[#008500] overflow-hidden ${
        falling ? 'ad-overlay-falling' : ''
      }`}
    >
      <canvas
        ref={canvasRef}
        aria-label="PayPal bouncing cube"
        className="w-full h-full block"
      />

      {/* Dark black transparent ad overlay falling with the green screen and cube */}
      <div
        role="dialog"
        aria-label="Advertisement"
        className="absolute inset-0 z-10 bg-black/65 flex flex-col items-center justify-center p-6"
      >
        <button
          type="button"
          aria-label="Close advertisement"
          onClick={handleClose}
          className="absolute top-4 right-4 w-10 h-10 flex items-center justify-center rounded-full text-white/65 hover:text-white text-[28px] leading-none cursor-pointer transition-colors"
        >
          ×
        </button>

        <div className="flex flex-col items-center gap-6 text-center max-w-[340px]">
          <h1 className="text-[28px] sm:text-[32px] font-bold text-white tracking-tight">
            Paypal free money generator!
          </h1>

          <button
            type="button"
            className="ad-shiny-btn px-8 py-2.5 text-[18px]"
          >
            Click Me
          </button>
        </div>
      </div>
    </div>
  );
}
