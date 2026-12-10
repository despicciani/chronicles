export function drawSupportImpact(ctx: CanvasRenderingContext2D, kind: 'heal' | 'blessing' | 'poison',
  x: number, y: number, size: number, angle: number, t: number, critical: boolean) {
  ctx.translate(x, y);
  ctx.rotate(kind === 'blessing' ? 0 : angle);
  const scale = size * (critical ? 1.18 : 1);
  ctx.scale(scale, scale);
  ctx.lineCap = 'round';
  ctx.globalAlpha = Math.min(1, (1 - t) * 4);
  if (kind === 'heal') {
    const radius = .55 * (1 - t) ** 1.5;
    for (let i = 0; i < 7; i++) {
      ctx.rotate(Math.PI * 2 / 7);
      ctx.strokeStyle = i % 2 ? '#99f6bd' : '#fff1bf';
      ctx.lineWidth = .025;
      ctx.beginPath();
      ctx.moveTo(radius + .32 * (1 - t), -.14 * (1 - t));
      ctx.quadraticCurveTo(radius, .22 * (1 - t), radius, 0);
      ctx.stroke();
    }
  } else if (kind === 'blessing') {
    const r = .46 + .22 * (1 - t) ** 4;
    ctx.strokeStyle = '#ffe7a4';
    ctx.lineWidth = .025;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, 2 * Math.PI);
    ctx.stroke();
    ctx.rotate((1 - t) ** 3 * .65);
    for (let i = 0; i < 8; i++) {
      ctx.rotate(Math.PI / 4);
      ctx.beginPath();
      ctx.moveTo(r - .09, 0);
      ctx.lineTo(r + .025, -.032);
      ctx.lineTo(r + .095, 0);
      ctx.lineTo(r + .025, .032);
      ctx.closePath();
      ctx.stroke();
    }
  } else {
    ctx.globalCompositeOperation = 'source-over';
    ctx.beginPath();
    ctx.arc(0, 0, .5, 0, 2 * Math.PI);
    ctx.clip();
    for (let i = 0; i < 15; i++) {
      const growth = Math.min(1, Math.max(0, t * 2 - i / 16));
      const px = -.48 + i * .064;
      const py = Math.sin(i * 7.3) * .27;
      ctx.fillStyle = i % 3 ? '#342c40cc' : '#777341d9';
      ctx.beginPath();
      ctx.ellipse(px, py, .12 * growth, .18 * growth, i, 0, 2 * Math.PI);
      ctx.fill();
    }
  }
}
