"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { formatPKR } from "@/lib/brand";

export interface PanoramaViewpoint {
  id: string;
  label: string;
  src: string;
  description: string;
}

interface PanoramaViewer360Props {
  roomTypeId: number;
  roomName: string;
  basePrice: number;
  viewpoints: PanoramaViewpoint[];
}

/**
 * Genuine WebGL Equirectangular 360° Panorama Viewer.
 * Supports pointer/touch drag (yaw & pitch), scroll-wheel FOV zoom,
 * keyboard arrow navigation, viewpoint switching, and Fullscreen API.
 * Never fakes a static photograph as a 360° tour: when equirectangular
 * assets are missing on disk, renders an explicit asset-pending state.
 */
export function PanoramaViewer360({
  roomTypeId,
  roomName,
  basePrice,
  viewpoints,
}: PanoramaViewer360Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [activeIndex, setActiveIndex] = useState(0);
  const [status, setStatus] = useState<"loading" | "ready" | "missing" | "no-webgl">("loading");
  const [isFullscreen, setIsFullscreen] = useState(false);

  const yawRef = useRef(0);
  const pitchRef = useRef(0);
  const fovRef = useRef(75);
  const draggingRef = useRef(false);
  const lastPosRef = useRef({ x: 0, y: 0 });

  const activeView = viewpoints[activeIndex] || viewpoints[0];

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !activeView) return;

    setStatus("loading");
    let animId = 0;
    let disposed = false;

    const gl = canvas.getContext("webgl", { antialias: true });
    if (!gl) {
      setStatus("no-webgl");
      return;
    }

    const vsSource = `
      attribute vec2 a_pos;
      varying vec2 v_uv;
      void main() {
        v_uv = a_pos;
        gl_Position = vec4(a_pos, 0.0, 1.0);
      }
    `;

    const fsSource = `
      precision highp float;
      varying vec2 v_uv;
      uniform sampler2D u_tex;
      uniform float u_yaw;
      uniform float u_pitch;
      uniform float u_fov;
      uniform float u_aspect;
      const float PI = 3.141592653589793;

      void main() {
        float halfFov = radians(u_fov * 0.5);
        float tanHalf = tan(halfFov);
        vec3 dir = normalize(vec3(
          v_uv.x * u_aspect * tanHalf,
          v_uv.y * tanHalf,
          -1.0
        ));

        float cp = cos(u_pitch);
        float sp = sin(u_pitch);
        vec3 dirPitch = vec3(
          dir.x,
          dir.y * cp - dir.z * sp,
          dir.y * sp + dir.z * cp
        );

        float cy = cos(u_yaw);
        float sy = sin(u_yaw);
        vec3 world = vec3(
          dirPitch.x * cy + dirPitch.z * sy,
          dirPitch.y,
          -dirPitch.x * sy + dirPitch.z * cy
        );

        float u = atan(world.x, -world.z) / (2.0 * PI) + 0.5;
        float v = acos(clamp(world.y, -1.0, 1.0)) / PI;
        gl_FragColor = texture2D(u_tex, vec2(u, v));
      }
    `;

    const compile = (type: number, src: string) => {
      const sh = gl.createShader(type);
      if (!sh) return null;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      return sh;
    };

    const vs = compile(gl.VERTEX_SHADER, vsSource);
    const fs = compile(gl.FRAGMENT_SHADER, fsSource);
    if (!vs || !fs) {
      setStatus("no-webgl");
      return;
    }

    const program = gl.createProgram();
    if (!program) {
      setStatus("no-webgl");
      return;
    }
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    gl.useProgram(program);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );

    const posLoc = gl.getAttribLocation(program, "a_pos");
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    const uYaw = gl.getUniformLocation(program, "u_yaw");
    const uPitch = gl.getUniformLocation(program, "u_pitch");
    const uFov = gl.getUniformLocation(program, "u_fov");
    const uAspect = gl.getUniformLocation(program, "u_aspect");

    const texture = gl.createTexture();
    const img = new Image();
    img.crossOrigin = "anonymous";

    const render = () => {
      if (disposed) return;
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.floor(rect.width * dpr));
      const h = Math.max(1, Math.floor(rect.height * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        gl.viewport(0, 0, w, h);
      }

      gl.uniform1f(uYaw, yawRef.current);
      gl.uniform1f(uPitch, pitchRef.current);
      gl.uniform1f(uFov, fovRef.current);
      gl.uniform1f(uAspect, w / h);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      animId = requestAnimationFrame(render);
    };

    img.onload = () => {
      if (disposed) return;
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      setStatus("ready");
      render();
    };

    img.onerror = () => {
      if (!disposed) setStatus("missing");
    };

    img.src = activeView.src;

    return () => {
      disposed = true;
      cancelAnimationFrame(animId);
    };
  }, [activeView]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    draggingRef.current = true;
    lastPosRef.current = { x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!draggingRef.current) return;
    const dx = e.clientX - lastPosRef.current.x;
    const dy = e.clientY - lastPosRef.current.y;
    lastPosRef.current = { x: e.clientX, y: e.clientY };
    yawRef.current -= dx * 0.0045;
    pitchRef.current = Math.max(
      -1.2,
      Math.min(1.2, pitchRef.current + dy * 0.0045)
    );
  };

  const handlePointerUp = () => {
    draggingRef.current = false;
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    fovRef.current = Math.max(40, Math.min(100, fovRef.current + e.deltaY * 0.04));
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowLeft") yawRef.current -= 0.12;
    if (e.key === "ArrowRight") yawRef.current += 0.12;
    if (e.key === "ArrowUp") pitchRef.current = Math.min(1.2, pitchRef.current + 0.08);
    if (e.key === "ArrowDown") pitchRef.current = Math.max(-1.2, pitchRef.current - 0.08);
  };

  const toggleFullscreen = async () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      await containerRef.current.requestFullscreen?.();
    } else {
      await document.exitFullscreen?.();
    }
  };

  return (
    <div
      ref={containerRef}
      tabIndex={0}
      onKeyDown={handleKeyDown}
      aria-label={`Interactive 360 degree panoramic viewer for ${roomName}`}
      className="bg-[#14213D] border border-[#D6CEC0] rounded-[4px] overflow-hidden focus:outline-none focus:ring-2 focus:ring-[#9A7B4F]"
    >
      {/* Top Bar */}
      <div className="px-5 py-4 bg-[#14213D] border-b border-[#9A7B4F]/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-[#F7F4EE]">
        <div>
          <p className="text-[10px] uppercase tracking-[0.18em] text-[#9A7B4F]">
            Atelier Aurelmont · 360° Spatial Tour
          </p>
          <h1 className="font-serif text-xl sm:text-2xl">
            {roomName} — {activeView?.label}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={toggleFullscreen}
            className="px-3.5 py-2 text-xs uppercase tracking-[0.1em] border border-[#D6CEC0]/50 text-[#F7F4EE] hover:bg-[#F7F4EE]/10 rounded-[4px] cursor-pointer"
          >
            {isFullscreen ? "Exit Fullscreen" : "Fullscreen"}
          </button>
          <Link
            href={`/rooms/${roomTypeId}`}
            className="px-3.5 py-2 text-xs uppercase tracking-[0.1em] border border-[#D6CEC0]/50 text-[#F7F4EE] hover:bg-[#F7F4EE]/10 rounded-[4px]"
          >
            Suite Details
          </Link>
          <Link
            href={`/book?type=${roomTypeId}`}
            className="px-4 py-2 text-xs uppercase tracking-[0.1em] bg-[#9A7B4F] text-[#F7F4EE] hover:bg-[#866A42] rounded-[4px]"
          >
            Reserve ({formatPKR(basePrice)} / night)
          </Link>
        </div>
      </div>

      {/* Viewport */}
      <div className="relative w-full h-[460px] sm:h-[560px] bg-[#1E1D1B]">
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onWheel={handleWheel}
          className={`w-full h-full block cursor-grab active:cursor-grabbing ${
            status === "ready" ? "opacity-100" : "opacity-0"
          }`}
        />

        {status === "loading" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-[#F7F4EE] p-6 text-center">
            <p className="font-serif text-xl">Initializing 360° Panorama</p>
            <p className="text-xs text-[#D6CEC0] mt-1">
              Loading equirectangular projection for {activeView?.label}...
            </p>
          </div>
        )}

        {status === "missing" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#EFEAE0] text-[#1E1D1B] p-8 text-center">
            <div className="max-w-lg space-y-3 border border-[#D6CEC0] bg-[#F7F4EE] p-6 rounded-[4px]">
              <p className="text-[11px] uppercase tracking-[0.16em] text-[#9A7B4F] font-medium">
                Equirectangular Panorama Asset Required
              </p>
              <h2 className="font-serif text-2xl text-[#1E1D1B]">
                {activeView?.label} — 360° Capture Pending
              </h2>
              <p className="text-xs text-[#5C574F] leading-relaxed">
                AURELMONT HOUSE does not substitute flat still photographs for
                panoramic tours. Upload a 2:1 equirectangular panorama
                (4096×2048 or 8192×4096 JPG) at:
              </p>
              <code className="block px-3 py-2 bg-[#EFEAE0] border border-[#D6CEC0] rounded-[2px] text-xs text-[#14213D] break-all">
                public{activeView?.src}
              </code>
              <div className="pt-2 flex flex-wrap justify-center gap-3">
                <Link
                  href={`/rooms/${roomTypeId}`}
                  className="px-4 py-2 text-xs uppercase tracking-[0.1em] border border-[#D6CEC0] bg-[#EFEAE0] text-[#1E1D1B] rounded-[4px]"
                >
                  Return to Suite Details
                </Link>
                <Link
                  href={`/book?type=${roomTypeId}`}
                  className="px-4 py-2 text-xs uppercase tracking-[0.1em] bg-[#14213D] text-[#F7F4EE] rounded-[4px]"
                >
                  Proceed to Booking
                </Link>
              </div>
            </div>
          </div>
        )}

        {status === "no-webgl" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#EFEAE0] text-[#1E1D1B] p-6 text-center">
            <p className="font-serif text-xl">WebGL Unavailable</p>
            <p className="text-xs text-[#5C574F] mt-1">
              Your browser does not support WebGL equirectangular rendering.
            </p>
          </div>
        )}

        {status === "ready" && (
          <div className="absolute bottom-4 left-4 px-3 py-1.5 bg-[#14213D] border border-[#D6CEC0]/40 rounded-[4px] text-[11px] text-[#F7F4EE]">
            Drag to look around · Scroll to zoom · Arrow keys supported
          </div>
        )}
      </div>

      {/* Viewpoint Switcher */}
      <div className="px-5 py-4 bg-[#EFEAE0] border-t border-[#D6CEC0] flex flex-wrap items-center justify-between gap-4">
        <div
          role="tablist"
          aria-label="Room viewpoints"
          className="flex flex-wrap items-center gap-2"
        >
          {viewpoints.map((vp, idx) => {
            const active = idx === activeIndex;
            return (
              <button
                key={vp.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  yawRef.current = 0;
                  pitchRef.current = 0;
                  setActiveIndex(idx);
                }}
                className={`px-3.5 py-2 text-xs uppercase tracking-[0.1em] rounded-[4px] border transition-colors cursor-pointer ${
                  active
                    ? "bg-[#14213D] text-[#F7F4EE] border-[#14213D]"
                    : "bg-[#F7F4EE] text-[#1E1D1B] border-[#D6CEC0] hover:bg-[#E6DFD1]"
                }`}
              >
                {vp.label}
              </button>
            );
          })}
        </div>

        <p className="text-xs text-[#5C574F]">{activeView?.description}</p>
      </div>
    </div>
  );
}
