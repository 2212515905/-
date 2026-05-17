import { FlightResult, Motion, FLIGHT_PHASES } from '../models/types.js';
import { buildMotion } from '../models/FlightModel.js';

export class CanvasRenderer {
  private ctx: CanvasRenderingContext2D;
  private canvas: HTMLCanvasElement;
  private width: number;
  private height: number;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.width = canvas.width;
    this.height = canvas.height;
  }

  clear(): void {
    this.ctx.clearRect(0, 0, this.width, this.height);
  }

  drawBackground(): void {
    this.clear();

    const gradient = this.ctx.createLinearGradient(0, 0, 0, this.height);
    gradient.addColorStop(0, 'rgba(255,255,255,0.92)');
    gradient.addColorStop(1, 'rgba(236,228,214,0.94)');
    this.ctx.fillStyle = gradient;
    this.ctx.fillRect(0, 0, this.width, this.height);

    this.ctx.strokeStyle = 'rgba(139,119,100,0.18)';
    this.ctx.lineWidth = 1;
    for (let x = 0; x < this.width; x += 40) {
      this.ctx.beginPath();
      this.ctx.moveTo(x, 0);
      this.ctx.lineTo(x, this.height);
      this.ctx.stroke();
    }

    this.ctx.beginPath();
    this.ctx.moveTo(28, this.height - 66);
    this.ctx.lineTo(this.width - 28, this.height - 66);
    this.ctx.strokeStyle = 'rgba(92,77,61,0.7)';
    this.ctx.lineWidth = 2;
    this.ctx.stroke();
  }

  drawTrajectory(result: FlightResult, motion: Motion): void {
    const { samples } = motion;
    this.ctx.save();
    
    this.ctx.strokeStyle = 'rgba(124,92,49,0.95)';
    this.ctx.lineWidth = 3;
    this.ctx.beginPath();

    samples.forEach((point, index) => {
      const x = 40 + point.x * 5.8;
      const y = 300 - point.y * 2.1;
      if (index === 0) this.ctx.moveTo(x, y);
      else this.ctx.lineTo(x, y);
    });
    this.ctx.stroke();

    const last = samples[samples.length - 1];
    const lastX = 40 + last.x * 5.8;
    const lastY = 300 - last.y * 2.1;
    this.ctx.fillStyle = '#2a2a2a';
    this.ctx.beginPath();
    this.ctx.arc(lastX, lastY, 7, 0, Math.PI * 2);
    this.ctx.fill();
    this.ctx.restore();

    this.ctx.fillStyle = 'rgba(33,25,17,0.85)';
    this.ctx.font = 'bold 14px system-ui';
    this.ctx.fillText(`距离 ${result.distance} m`, 48, 28);
    this.ctx.fillText(`滞空 ${result.airtime} s`, 48, 48);
  }

  drawPhaseMarkers(motion: Motion): void {
    if (!motion || !motion.samples.length) return;
    
    const { samples } = motion;
    const phaseBoundaries = [
      { phase: FLIGHT_PHASES.TAKEOFF, t: 0.0 },
      { phase: FLIGHT_PHASES.CLIMB, t: 0.15 },
      { phase: FLIGHT_PHASES.GLIDE, t: 0.40 },
      { phase: FLIGHT_PHASES.DESCENT, t: 0.75 },
      { phase: FLIGHT_PHASES.LAND, t: 0.90 }
    ];
    
    this.ctx.save();
    
    phaseBoundaries.forEach(({ phase, t }) => {
      const index = Math.floor(t * (samples.length - 1));
      if (index >= 0 && index < samples.length) {
        const point = samples[index];
        const x = 40 + point.x * 5.8;
        const y = 300 - point.y * 2.1;
        
        this.ctx.fillStyle = phase.color;
        this.ctx.beginPath();
        this.ctx.arc(x, y, 6, 0, Math.PI * 2);
        this.ctx.fill();
        
        this.ctx.fillStyle = 'rgba(33,25,17,0.9)';
        this.ctx.font = 'bold 11px system-ui';
        this.ctx.fillText(phase.name, x + 10, y + 4);
      }
    });
    
    const landmarks = [
      { t: 0.0, label: '起飞' },
      { t: 0.40, label: '最高点' },
      { t: 1.0, label: '落点' }
    ];
    
    landmarks.forEach(({ t, label }) => {
      const index = Math.min(Math.floor(t * (samples.length - 1)), samples.length - 1);
      const point = samples[index];
      const x = 40 + point.x * 5.8;
      const y = 300 - point.y * 2.1;
      
      this.ctx.fillStyle = '#8b7355';
      this.ctx.font = '12px system-ui';
      this.ctx.fillText(label, x - 5, y - 12);
    });
    
    this.ctx.restore();
  }

  drawCompareTrajectory(compareResult: FlightResult, trialNumber: number): void {
    const { samples } = buildMotion(compareResult, compareResult.params);
    
    this.ctx.save();
    this.ctx.strokeStyle = 'rgba(78, 205, 196, 0.85)';
    this.ctx.lineWidth = 2;
    this.ctx.setLineDash([5, 5]);
    this.ctx.beginPath();
    
    samples.forEach((point, index) => {
      const x = 40 + point.x * 5.8;
      const y = 300 - point.y * 2.1;
      if (index === 0) this.ctx.moveTo(x, y);
      else this.ctx.lineTo(x, y);
    });
    this.ctx.stroke();
    
    const last = samples[samples.length - 1];
    const lastX = 40 + last.x * 5.8;
    const lastY = 300 - last.y * 2.1;
    this.ctx.fillStyle = '#4ecdc4';
    this.ctx.beginPath();
    this.ctx.arc(lastX, lastY, 6, 0, Math.PI * 2);
    this.ctx.fill();
    this.ctx.fillStyle = '#2a8a84';
    this.ctx.font = 'bold 12px system-ui';
    this.ctx.fillText(`#${trialNumber}`, lastX + 10, lastY + 4);
    
    this.ctx.restore();
  }
}
