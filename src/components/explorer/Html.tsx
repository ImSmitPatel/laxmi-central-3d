"use client";
import { useFrame, useThree } from "@react-three/fiber";
import { useLayoutEffect, useRef } from "react";
import { createRoot, type Root } from "react-dom/client";
import * as THREE from "three";

const v = new THREE.Vector3(), c = new THREE.Vector3(), dir = new THREE.Vector3();
/** HTML pinned to a point in the scene. Unlike drei's version it removes its React root after the current render, so React does not warn when views change. */
export function Html({ position, center, zIndexRange = [5, 0], style, children }: { position: [number, number, number] | THREE.Vector3; center?: boolean; zIndexRange?: [number, number]; style?: React.CSSProperties; children: React.ReactNode }) {
  const { gl, invalidate } = useThree(), group = useRef<THREE.Group>(null), box = useRef<{ el: HTMLDivElement; root: Root } | null>(null), [top, low] = zIndexRange;
  useLayoutEffect(() => {
    const el = document.createElement("div"), root = createRoot(el);
    el.style.cssText = "position:absolute;top:0;left:0;transform-origin:0 0;visibility:hidden";
    gl.domElement.parentNode!.appendChild(el); box.current = { el, root }; invalidate();
    return () => { el.remove(); box.current = null; setTimeout(() => root.unmount()); };
  }, [gl, invalidate]);
  useLayoutEffect(() => { box.current?.root.render(<div style={{ ...(center && { transform: "translate(-50%, -50%)" }), ...style }}>{children}</div>); });
  useFrame(({ camera, size }) => {
    const g = group.current, b = box.current; if (!g || !b) return;
    camera.updateMatrixWorld(); g.updateWorldMatrix(true, false);
    v.setFromMatrixPosition(g.matrixWorld); c.setFromMatrixPosition(camera.matrixWorld);
    const far = v.distanceTo(c), { near, far: end } = camera as THREE.PerspectiveCamera, behind = dir.copy(v).sub(c).dot(camera.getWorldDirection(new THREE.Vector3())) <= 0;
    v.project(camera);
    b.el.style.visibility = behind ? "hidden" : "";
    b.el.style.zIndex = String(Math.round(top + ((low - top) * (far - near)) / (end - near)));
    b.el.style.transform = `translate3d(${((v.x + 1) * size.width) / 2}px, ${((1 - v.y) * size.height) / 2}px, 0)`;
  });
  return <group ref={group} position={position} />;
}
