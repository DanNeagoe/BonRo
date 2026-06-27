import { useEffect, useRef } from "react";

function buildColorRamp() {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 1;
  const ctx = canvas.getContext("2d");
  const gradient = ctx.createLinearGradient(0, 0, 256, 0);
  gradient.addColorStop(0.0, "rgba(0, 255, 0, 0)");
  gradient.addColorStop(0.2, "rgba(34, 197, 94, 1)");
  gradient.addColorStop(0.4, "rgba(132, 204, 22, 1)");
  gradient.addColorStop(0.6, "rgba(234, 179, 8, 1)");
  gradient.addColorStop(0.8, "rgba(249, 115, 22, 1)");
  gradient.addColorStop(1.0, "rgba(239, 68, 68, 1)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 256, 1);
  return ctx.getImageData(0, 0, 256, 1).data;
}

export default function HeatmapCanvasLayer({
  map,
  data,
  radius = 40,
  opacity = 0.75,
}) {
  const overlayRef = useRef(null);
  const dataRef    = useRef(data);
  const radiusRef  = useRef(radius);
  const opacityRef = useRef(opacity);

  dataRef.current    = data;
  radiusRef.current  = radius;
  opacityRef.current = opacity;

  useEffect(() => {
    if (!map || !window.google?.maps) return;

    const colorRamp = buildColorRamp();

    class HeatmapOverlay extends window.google.maps.OverlayView {
      constructor() {
        super();
        this.canvas = document.createElement("canvas");
        this.canvas.style.position      = "absolute";
        this.canvas.style.pointerEvents = "none";
      }

      onAdd() {
        this.getPanes().overlayLayer.appendChild(this.canvas);
      }

      draw() {
        const projection = this.getProjection();
        if (!projection) return;
        const bounds = this.getMap().getBounds();
        if (!bounds) return;

        const sw = projection.fromLatLngToDivPixel(bounds.getSouthWest());
        const ne = projection.fromLatLngToDivPixel(bounds.getNorthEast());

        const width  = Math.max(1, Math.ceil(ne.x - sw.x));
        const height = Math.max(1, Math.ceil(sw.y - ne.y));

        this.canvas.width        = width;
        this.canvas.height       = height;
        this.canvas.style.left   = `${sw.x}px`;
        this.canvas.style.top    = `${ne.y}px`;
        this.canvas.style.width  = `${width}px`;
        this.canvas.style.height = `${height}px`;

        const ctx = this.canvas.getContext("2d", { willReadFrequently: true });
        ctx.clearRect(0, 0, width, height);

        const points = dataRef.current || [];
        if (points.length === 0) return;

        const r         = radiusRef.current;
        const maxWeight = Math.max(...points.map((p) => p.weight || 1), 1);

        ctx.globalCompositeOperation = "lighter";
        for (const point of points) {
          const latLng = new window.google.maps.LatLng(point.lat, point.lng);
          const px     = projection.fromLatLngToDivPixel(latLng);
          const x      = px.x - sw.x;
          const y      = px.y - ne.y;
          if (x < -r || y < -r || x > width + r || y > height + r) continue;

          const alpha = Math.min(
            0.25 + (0.75 * (point.weight || 1)) / maxWeight,
            1
          );
          const g = ctx.createRadialGradient(x, y, 0, x, y, r);
          g.addColorStop(0, `rgba(0, 0, 0, ${alpha})`);
          g.addColorStop(1, "rgba(0, 0, 0, 0)");
          ctx.fillStyle = g;
          ctx.fillRect(x - r, y - r, r * 2, r * 2);
        }

        ctx.globalCompositeOperation = "source-over";
        const imageData = ctx.getImageData(0, 0, width, height);
        const pixels    = imageData.data;
        const op        = opacityRef.current;
        for (let i = 0; i < pixels.length; i += 4) {
          const intensity = pixels[i + 3];
          if (intensity === 0) continue;
          const offset = intensity * 4;
          pixels[i]     = colorRamp[offset];
          pixels[i + 1] = colorRamp[offset + 1];
          pixels[i + 2] = colorRamp[offset + 2];
          pixels[i + 3] = Math.round(colorRamp[offset + 3] * op);
        }
        ctx.putImageData(imageData, 0, 0);
      }

      onRemove() {
        if (this.canvas.parentNode) {
          this.canvas.parentNode.removeChild(this.canvas);
        }
      }
    }

    const overlay = new HeatmapOverlay();
    overlay.setMap(map);
    overlayRef.current = overlay;

    return () => {
      overlay.setMap(null);
      overlayRef.current = null;
    };
  }, [map]);

  useEffect(() => {
    const overlay = overlayRef.current;
    if (overlay && overlay.getProjection()) overlay.draw();
  }, [data, radius, opacity]);

  return null;
}
