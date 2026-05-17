import React, { useRef, useEffect } from 'react';

export function FlightWorkbench() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;

    ctx.clearRect(0, 0, width, height);

    const gradient = ctx.createLinearGradient(0, 0, 0, height);
    gradient.addColorStop(0, 'rgba(255, 253, 248, 0.95)');
    gradient.addColorStop(1, 'rgba(245, 240, 230, 0.98)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = 'rgba(200, 190, 175, 0.3)';
    ctx.lineWidth = 1;
    for (let i = 0; i < width; i += 20) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, height);
      ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(180, 170, 155, 0.5)';
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 5]);
    ctx.strokeRect(30, 30, width - 60, height - 60);
    ctx.setLineDash([]);
  }, []);

  return (
    <section className="panel workbench-panel">
      <h2>A4 工作台</h2>
      <div className="workbench-hint">
        <strong>操作方式：</strong>按住 <kbd>Shift</kbd> 键 + 鼠标左键在工作台上绘制折痕<br />
        <strong>拖动折痕：</strong>直接拖动已绘制的折痕线进行调整
      </div>
      <div className="canvas-container">
        <canvas ref={canvasRef} id="foldCanvas" width="800" height="450" />
        <div className="canvas-instructions">
          <div className="instruction">
            <kbd>Shift</kbd>+<kbd>左键</kbd>
            <span>绘制折痕</span>
          </div>
          <div className="instruction">
            <kbd>直接拖动</kbd>
            <span>调整折痕</span>
          </div>
        </div>
      </div>
    </section>
  );
}

export default FlightWorkbench;
