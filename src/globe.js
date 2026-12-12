const canvas = document.querySelector('#globe');

function draw() {
  if (!canvas) return;
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (!w || !h) return;

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);

  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);

  const isLavender = Boolean(document.querySelector('#lavender')?.checked);
  const strokeMain = isLavender ? 'rgba(100, 72, 132, 0.34)' : 'rgba(238, 242, 246, 0.22)';
  const strokeSubtle = isLavender ? 'rgba(100, 72, 132, 0.14)' : 'rgba(150, 161, 178, 0.13)';
  const accentDot = isLavender ? '#644884' : '#eef2f6';

  const cx = w * 0.56;
  const cy = h * 0.5;
  const radius = Math.max(24, Math.min(w * 0.34, h * 0.38));

  ctx.lineCap = 'square';

  ctx.strokeStyle = strokeSubtle;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.52, 0, Math.PI * 2);
  ctx.stroke();

  const angles = [
    0,
    Math.PI / 4,
    Math.PI / 2,
    (3 * Math.PI) / 4,
    Math.PI,
    (5 * Math.PI) / 4,
    (3 * Math.PI) / 2,
    (7 * Math.PI) / 4,
  ];
  for (let i = 0; i < angles.length; i++) {
    const a = angles[i];
    const isCardinal = i % 2 === 0;
    const inner = isCardinal ? radius * 0.18 : radius * 0.52;
    const outer = isCardinal ? radius * 1.18 : radius * 0.92;

    ctx.strokeStyle = isCardinal ? strokeMain : strokeSubtle;
    ctx.lineWidth = isCardinal ? 1 : 0.75;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
    ctx.lineTo(cx + Math.cos(a) * outer, cy + Math.sin(a) * outer);
    ctx.stroke();
  }

  const dirAngle = -Math.PI / 6;
  const tipX = cx + Math.cos(dirAngle) * (radius * 1.12);
  const tipY = cy + Math.sin(dirAngle) * (radius * 1.12);

  ctx.strokeStyle = accentDot;
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(tipX, tipY);
  ctx.stroke();

  ctx.fillStyle = accentDot;
  ctx.beginPath();
  ctx.arc(cx, cy, 2.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(tipX, tipY, 3, 0, Math.PI * 2);
  ctx.fill();
}

if (canvas) {
  new ResizeObserver(draw).observe(canvas);
  document.querySelector('#lavender')?.addEventListener?.('change', draw);
  draw();
}