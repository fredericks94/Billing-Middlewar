interface ConfettiOptions {
  particleCount?: number;
  spread?: number;
  startVelocity?: number;
  decay?: number;
  gravity?: number;
  ticks?: number;
  colors?: string[];
  origin?: { x: number; y: number };
}

const defaultColors = [
  "#00D9A5", // Teal
  "#FF6B6B", // Coral
  "#FF8C42", // Orange
  "#06B6D4", // Cyan
  "#A855F7", // Purple
  "#FBBF24", // Yellow
];

function randomInRange(min: number, max: number) {
  return Math.random() * (max - min) + min;
}

export function fireConfetti(options: ConfettiOptions = {}) {
  const {
    particleCount = 50,
    spread = 70,
    startVelocity = 30,
    decay = 0.94,
    gravity = 1,
    ticks = 200,
    colors = defaultColors,
    origin = { x: 0.5, y: 0.5 },
  } = options;

  const canvas = document.createElement("canvas");
  canvas.style.cssText = `
    position: fixed;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
    z-index: 99999;
  `;
  document.body.appendChild(canvas);

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;

  interface Particle {
    x: number;
    y: number;
    vx: number;
    vy: number;
    color: string;
    size: number;
    rotation: number;
    rotationSpeed: number;
    opacity: number;
    tick: number;
  }

  const particles: Particle[] = [];

  for (let i = 0; i < particleCount; i++) {
    const angle = randomInRange(
      (90 - spread / 2) * (Math.PI / 180),
      (90 + spread / 2) * (Math.PI / 180)
    );
    const velocity = randomInRange(startVelocity * 0.5, startVelocity);

    particles.push({
      x: origin.x * canvas.width,
      y: origin.y * canvas.height,
      vx: Math.cos(angle) * velocity * (Math.random() > 0.5 ? 1 : -1),
      vy: -Math.sin(angle) * velocity,
      color: colors[Math.floor(Math.random() * colors.length)],
      size: randomInRange(8, 14),
      rotation: randomInRange(0, 360),
      rotationSpeed: randomInRange(-10, 10),
      opacity: 1,
      tick: 0,
    });
  }

  function animate() {
    if (!ctx) return;
    
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    let activeParticles = 0;

    for (const p of particles) {
      if (p.tick >= ticks) continue;
      activeParticles++;

      p.tick++;
      p.x += p.vx;
      p.y += p.vy;
      p.vy += gravity;
      p.vx *= decay;
      p.vy *= decay;
      p.rotation += p.rotationSpeed;
      p.opacity = 1 - p.tick / ticks;

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate((p.rotation * Math.PI) / 180);
      ctx.globalAlpha = p.opacity;
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      ctx.restore();
    }

    if (activeParticles > 0) {
      requestAnimationFrame(animate);
    } else {
      canvas.remove();
    }
  }

  animate();
}

export function fireSuccessConfetti() {
  fireConfetti({
    particleCount: 80,
    spread: 100,
    origin: { x: 0.5, y: 0.6 },
  });
}

export function fireCelebration() {
  const duration = 3000;
  const animationEnd = Date.now() + duration;
  const defaults = { startVelocity: 25, spread: 360, ticks: 100, gravity: 0.8 };

  function randomInRange(min: number, max: number) {
    return Math.random() * (max - min) + min;
  }

  const interval = setInterval(function () {
    const timeLeft = animationEnd - Date.now();

    if (timeLeft <= 0) {
      return clearInterval(interval);
    }

    const particleCount = 30 * (timeLeft / duration);
    
    fireConfetti({
      ...defaults,
      particleCount,
      origin: { x: randomInRange(0.1, 0.3), y: Math.random() - 0.2 },
    });
    fireConfetti({
      ...defaults,
      particleCount,
      origin: { x: randomInRange(0.7, 0.9), y: Math.random() - 0.2 },
    });
  }, 250);
}
