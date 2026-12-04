"use client";

import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";
import { bandOf } from "@/lib/data/aqi";
import type { LiveStation } from "@/lib/data/liveValues";
import { STATIONS } from "@/lib/data/readings";
import { MAP } from "@/story/copy";
import styles from "./map.module.css";

const CENTER: [number, number] = [36.695, -119.782];
const BASE_URL = "https://services.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}";
const REFERENCE_URL =
  "https://services.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}";
const PARTICLE_COUNT = 140;

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

function markerHtml(code: string, value: number | undefined, offline: boolean, underReview: boolean): string {
  if (offline) {
    return `<div class="${styles.marker}"><span class="${styles.offline}"></span><span class="${styles.label}">${MAP.s7Label}</span></div>`;
  }
  const color = bandOf(value ?? 0).color;
  const text = underReview ? MAP.underReviewLabel : `${code} · ${value}`;
  return `<div class="${styles.marker}" style="--c:${color}" data-aqi-color="${color}"><span class="${styles.ring}"></span><span class="${styles.orb}"></span><span class="${styles.label}">${text}</span></div>`;
}

function makeIcon(html: string): L.DivIcon {
  return L.divIcon({ className: "", html, iconSize: [14, 14], iconAnchor: [7, 7] });
}

/**
 * The live network map: dark base tiles, one marker per station and a layer of drifting
 * particles for the wind. Markers, labels and chips stay when tiles fail to load.
 */
export default function LiveMap({
  liveValues,
  parentInquiryStarted,
  size,
}: {
  liveValues: Record<LiveStation, number>;
  parentInquiryStarted: boolean;
  size: "overview" | "stations";
}) {
  const mapNode = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const markers = useRef(new Map<string, L.Marker>());
  const mapRef = useRef<L.Map | null>(null);

  // Create the map once.
  useEffect(() => {
    const node = mapNode.current;
    if (!node) return;
    const map = L.map(node, { center: CENTER, zoom: 12, scrollWheelZoom: false, attributionControl: true });
    mapRef.current = map;
    L.tileLayer(BASE_URL, { maxZoom: 16, attribution: "Esri" }).addTo(map);
    L.tileLayer(REFERENCE_URL, { maxZoom: 16, opacity: 0.7 }).addTo(map);
    for (const station of STATIONS) {
      const marker = L.marker(station.coordinates, {
        icon: makeIcon(""),
        interactive: false,
        keyboard: false,
        zIndexOffset: station.code === "S7" ? 0 : 100,
      }).addTo(map);
      markers.current.set(station.code, marker);
    }
    const observer = new ResizeObserver(() => map.invalidateSize());
    observer.observe(node);
    const markerMap = markers.current;
    return () => {
      observer.disconnect();
      map.remove();
      mapRef.current = null;
      markerMap.clear();
    };
  }, []);

  // Update the marker labels when the values change.
  useEffect(() => {
    for (const station of STATIONS) {
      const marker = markers.current.get(station.code);
      if (!marker) continue;
      const offline = station.code === "S7";
      const value = offline ? undefined : liveValues[station.code as LiveStation];
      const underReview = station.code === "S6" && parentInquiryStarted;
      marker.setIcon(makeIcon(markerHtml(station.code, value, offline, underReview)));
    }
  }, [liveValues, parentInquiryStarted]);

  // Wind particles on a canvas.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let width = 0;
    let height = 0;
    const particles: Particle[] = [];
    const spawn = (): Particle => ({
      x: Math.random() * width,
      y: Math.random() * height,
      // Wind from the northwest drifts toward the southeast.
      vx: 0.35 + Math.random() * 0.45,
      vy: 0.12 + Math.random() * 0.25,
    });
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, Math.round(rect.width));
      height = Math.max(1, Math.round(rect.height));
      canvas.width = width;
      canvas.height = height;
      if (particles.length === 0) for (let i = 0; i < PARTICLE_COUNT; i += 1) particles.push(spawn());
    };
    const draw = () => {
      ctx.clearRect(0, 0, width, height);
      ctx.strokeStyle = "rgba(226, 232, 240, 0.4)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (const p of particles) {
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 5, p.y - p.vy * 5);
      }
      ctx.stroke();
    };
    resize();
    draw();
    const observer = new ResizeObserver(() => {
      resize();
      draw();
    });
    observer.observe(canvas);
    let frame = 0;
    if (!reduced) {
      const tick = () => {
        for (const p of particles) {
          p.x += p.vx;
          p.y += p.vy;
          if (p.x > width + 6 || p.y > height + 6) {
            // Re-enter from the top or the left edge.
            if (Math.random() < 0.5) {
              p.x = -4;
              p.y = Math.random() * height;
            } else {
              p.x = Math.random() * width;
              p.y = -4;
            }
          }
        }
        draw();
        frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    }
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div className={`${styles.frame} ${styles[`height_${size}`]}`} role="region" aria-label="Live network map" data-map-size={size}>
      <div ref={mapNode} className={styles.map} />
      <canvas ref={canvasRef} className={styles.particles} aria-hidden="true" data-particles={PARTICLE_COUNT} />
      <div className={styles.hud}>
        <span className={styles.chip}>{MAP.hudLive}</span>
        <span className={styles.chip}>{MAP.hudWind}</span>
      </div>
      <div className={styles.legend}>
        {MAP.legend.map((entry, i) => (
          <span key={entry} className={styles.legendItem}>
            <span className={styles.legendDot} style={{ background: ["#22c55e", "#eab308", "#f97316", "#ef4444"][i] }} />
            {entry}
          </span>
        ))}
      </div>
    </div>
  );
}
