import React, { useEffect, useRef } from 'react';

interface Props {
  grid: number[][];
  mode: 'sar_db' | 'mask';
  title: string;
  subtitle: string;
  size?: number;
}

export const SarCanvas: React.FC<Props> = ({ grid, mode, title, subtitle, size = 230 }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !grid.length) return;
    const rows = grid.length;
    const cols = grid[0].length;
    canvas.width = cols;
    canvas.height = rows;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const img = ctx.createImageData(cols, rows);

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const idx = (r * cols + c) * 4;
        const val = grid[r][c];
        if (mode === 'sar_db') {
          // Map [-24, -6] dB to crisp dark-radar grayscale/slate tint
          const norm = Math.max(0, Math.min(1, (val + 24) / 18));
          const shade = Math.round(norm * 225);
          img.data[idx] = Math.round(shade * 0.85);
          img.data[idx + 1] = Math.round(shade * 0.94);
          img.data[idx + 2] = Math.min(255, Math.round(shade * 1.05 + 14));
          img.data[idx + 3] = 255;
        } else {
          if (val === 1) {
            img.data[idx] = 14;
            img.data[idx + 1] = 165;
            img.data[idx + 2] = 233;
            img.data[idx + 3] = 255;
          } else {
            img.data[idx] = 15;
            img.data[idx + 1] = 25;
            img.data[idx + 2] = 43;
            img.data[idx + 3] = 255;
          }
        }
      }
    }
    ctx.putImageData(img, 0, 0);
  }, [grid, mode]);

  return (
    <div className="panel-elevated p-3 flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <div>
          <div className="text-xs font-semibold text-slate-100">{title}</div>
          <div className="text-[10px] text-slate-400">{subtitle}</div>
        </div>
        <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">
          SIM
        </span>
      </div>
      <div className="flex justify-center bg-[#070d18] rounded border border-[#1a2d4a] p-2 overflow-hidden">
        <canvas
          ref={canvasRef}
          style={{ width: '100%', maxWidth: size, aspectRatio: '1 / 1', imageRendering: 'pixelated' }}
          className="rounded-sm block"
        />
      </div>
    </div>
  );
};
