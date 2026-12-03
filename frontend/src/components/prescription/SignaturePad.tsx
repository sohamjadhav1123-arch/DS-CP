import React, { useCallback, useEffect, useRef, useState } from 'react';
import { RotateCcw, Eraser, Eye, Check } from 'lucide-react';

interface Point {
  x: number;
  y: number;
}

interface SignaturePadProps {
  value: string;
  onChange: (dataUrl: string) => void;
  disabled?: boolean;
  error?: string;
}

const MAX_SIGNATURE_CHARS = 210000;

export const SignaturePad: React.FC<SignaturePadProps> = ({
  value,
  onChange,
  disabled = false,
  error,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const strokesRef = useRef<Point[][]>([]);
  const activeStrokeRef = useRef<Point[] | null>(null);
  const activePointerIdRef = useRef<number | null>(null);

  const [isRedrawingSaved, setIsRedrawingSaved] = useState<boolean>(!value);
  const [showPreview, setShowPreview] = useState<boolean>(false);
  const [localHint, setLocalHint] = useState<string | null>(null);

  // Sync mode when a saved draft is loaded
  useEffect(() => {
    if (value && strokesRef.current.length === 0) {
      setIsRedrawingSaved(false);
    } else if (!value) {
      setIsRedrawingSaved(true);
    }
  }, [value]);

  const drawStroke = (ctx: CanvasRenderingContext2D, pts: Point[]) => {
    if (pts.length === 0) return;
    ctx.beginPath();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 2.4;

    if (pts.length === 1) {
      ctx.arc(pts[0].x, pts[0].y, 1.2, 0, Math.PI * 2);
      ctx.fillStyle = '#111827';
      ctx.fill();
      return;
    }

    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length - 1; i++) {
      const midX = (pts[i].x + pts[i + 1].x) / 2;
      const midY = (pts[i].y + pts[i + 1].y) / 2;
      ctx.quadraticCurveTo(pts[i].x, pts[i].y, midX, midY);
    }
    const last = pts[pts.length - 1];
    ctx.lineTo(last.x, last.y);
    ctx.stroke();
  };

  const redrawCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const width = canvas.width / dpr;
    const height = canvas.height / dpr;

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);

    for (const stroke of strokesRef.current) {
      drawStroke(ctx, stroke);
    }
    if (activeStrokeRef.current) {
      drawStroke(ctx, activeStrokeRef.current);
    }
    ctx.restore();
  }, []);

  // ResizeObserver keeps canvas sharp at devicePixelRatio and preserves strokes in memory
  useEffect(() => {
    if (!isRedrawingSaved) return;
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const updateSize = () => {
      const rect = container.getBoundingClientRect();
      const cssW = Math.max(240, Math.floor(rect.width));
      const cssH = 150;
      const dpr = window.devicePixelRatio || 1;
      canvas.style.width = `${cssW}px`;
      canvas.style.height = `${cssH}px`;
      canvas.width = Math.floor(cssW * dpr);
      canvas.height = Math.floor(cssH * dpr);
      redrawCanvas();
    };

    updateSize();
    const ro = new ResizeObserver(() => updateSize());
    ro.observe(container);
    return () => ro.disconnect();
  }, [isRedrawingSaved, redrawCanvas]);

  const computeStrokeMetrics = (strokes: Point[][]) => {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    let totalDist = 0;

    for (const s of strokes) {
      for (let i = 0; i < s.length; i++) {
        const p = s[i];
        if (p.x < minX) minX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.x > maxX) maxX = p.x;
        if (p.y > maxY) maxY = p.y;
        if (i > 0) {
          const prev = s[i - 1];
          totalDist += Math.hypot(p.x - prev.x, p.y - prev.y);
        }
      }
    }
    return {
      minX,
      minY,
      maxX,
      maxY,
      width: maxX - minX,
      height: maxY - minY,
      totalDist,
    };
  };

  const exportTrimmedPng = useCallback(() => {
    const strokes = strokesRef.current;
    if (strokes.length === 0) {
      onChange('');
      return;
    }

    const metrics = computeStrokeMetrics(strokes);
    // Reject tiny scribbles / single dots
    if (metrics.totalDist < 16 || (metrics.width < 10 && metrics.height < 10)) {
      setLocalHint('Signature is too small. Please draw your full signature.');
      onChange('');
      return;
    }

    setLocalHint(null);
    const pad = 14;
    const outW = Math.max(120, Math.ceil(metrics.width + pad * 2));
    const outH = Math.max(60, Math.ceil(metrics.height + pad * 2));

    const off = document.createElement('canvas');
    off.width = outW;
    off.height = outH;
    const ctx = off.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, outW, outH);
    ctx.save();
    ctx.translate(-metrics.minX + pad, -metrics.minY + pad);
    for (const s of strokes) {
      drawStroke(ctx, s);
    }
    ctx.restore();

    const dataUrl = off.toDataURL('image/png');
    if (dataUrl.length > MAX_SIGNATURE_CHARS) {
      setLocalHint('Signature image is too large. Please clear and draw a simpler stroke.');
      return;
    }
    onChange(dataUrl);
  }, [onChange]);

  const getPoint = (e: React.PointerEvent<HTMLCanvasElement>): Point => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(rect.width, e.clientX - rect.left)),
      y: Math.max(0, Math.min(rect.height, e.clientY - rect.top)),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (disabled) return;
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.setPointerCapture(e.pointerId);
    activePointerIdRef.current = e.pointerId;
    activeStrokeRef.current = [getPoint(e)];
    redrawCanvas();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (disabled) return;
    if (activePointerIdRef.current !== e.pointerId || !activeStrokeRef.current) return;
    e.preventDefault();
    activeStrokeRef.current.push(getPoint(e));
    redrawCanvas();
  };

  const finishStroke = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (activePointerIdRef.current !== e.pointerId || !activeStrokeRef.current) return;
    e.preventDefault();
    try {
      canvasRef.current?.releasePointerCapture(e.pointerId);
    } catch {
      // ignore if already released
    }
    strokesRef.current.push(activeStrokeRef.current);
    activeStrokeRef.current = null;
    activePointerIdRef.current = null;
    redrawCanvas();
    exportTrimmedPng();
  };

  const handleClear = () => {
    strokesRef.current = [];
    activeStrokeRef.current = null;
    setLocalHint(null);
    onChange('');
    setIsRedrawingSaved(true);
    setShowPreview(false);
    setTimeout(() => redrawCanvas(), 0);
  };

  const handleRedraw = () => {
    strokesRef.current = [];
    activeStrokeRef.current = null;
    setLocalHint(null);
    onChange('');
    setIsRedrawingSaved(true);
    setShowPreview(false);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
        <label className="form-label" style={{ margin: 0 }}>
          Electronic signature / acknowledgement *
        </label>
        {!disabled && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            {value && (
              <button
                type="button"
                className="btn-secondary"
                style={{ padding: '4px 10px', fontSize: '0.74rem' }}
                onClick={() => setShowPreview((p) => !p)}
              >
                <Eye size={12} />
                <span>{showPreview ? 'Hide Preview' : 'Preview'}</span>
              </button>
            )}
            <button
              type="button"
              className="btn-secondary"
              style={{ padding: '4px 10px', fontSize: '0.74rem' }}
              onClick={handleRedraw}
            >
              <RotateCcw size={12} />
              <span>Redraw</span>
            </button>
            <button
              type="button"
              className="btn-secondary"
              style={{ padding: '4px 10px', fontSize: '0.74rem' }}
              onClick={handleClear}
            >
              <Eraser size={12} />
              <span>Clear</span>
            </button>
          </div>
        )}
      </div>

      {!isRedrawingSaved && value ? (
        <div
          className="surface-inset"
          style={{
            padding: '12px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '8px',
            backgroundColor: '#FFFFFF',
            border: error ? '1px solid var(--danger)' : '1px solid var(--border-subtle)',
          }}
        >
          <img
            src={value}
            alt="Saved electronic signature"
            style={{ maxHeight: '110px', maxWidth: '100%', objectFit: 'contain' }}
          />
          <span style={{ fontSize: '0.72rem', color: '#475569', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
            <Check size={12} color="#16A34A" /> Saved signature attached
          </span>
        </div>
      ) : (
        <div
          ref={containerRef}
          style={{
            width: '100%',
            borderRadius: '10px',
            overflow: 'hidden',
            border: error || localHint ? '1.5px solid var(--danger)' : '1px solid var(--border-subtle)',
            backgroundColor: '#FFFFFF',
          }}
        >
          <canvas
            ref={canvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={finishStroke}
            onPointerCancel={finishStroke}
            style={{
              display: 'block',
              width: '100%',
              height: '150px',
              touchAction: 'none',
              cursor: disabled ? 'not-allowed' : 'crosshair',
              backgroundColor: '#FFFFFF',
            }}
          />
        </div>
      )}

      {showPreview && value && isRedrawingSaved && (
        <div
          className="surface-inset"
          style={{
            padding: '10px',
            backgroundColor: '#FFFFFF',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '4px',
          }}
        >
          <span style={{ fontSize: '0.7rem', color: '#64748B', fontWeight: 600 }}>
            Trimmed Signature Preview (PNG)
          </span>
          <img
            src={value}
            alt="Signature preview"
            style={{ maxHeight: '80px', maxWidth: '100%', objectFit: 'contain' }}
          />
        </div>
      )}

      {(localHint || error) && (
        <div style={{ fontSize: '0.76rem', color: 'var(--danger)', fontWeight: 500 }}>
          {localHint || error}
        </div>
      )}
    </div>
  );
};
