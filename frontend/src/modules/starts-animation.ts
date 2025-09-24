// Copyright (c) 2025 Didead/AdrienForbice. Tous droits réservés.
// Licence : MIT

// Animation du ciel étoilé avec étoiles fixes, animées et étoile filante
// Utilisation : import { initStarBackground } from './animation'; puis initStarBackground(canvas)

/**
 * Initialise et anime un fond de ciel étoilé sur un canvas donné.
 * Gère les étoiles principales, les petites étoiles et une étoile filante périodique.
 * @param canvas Canvas HTML sur lequel dessiner l'animation
 */
export function initStarBackground(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d")!;

  /**
   * Redimensionne le canvas pour qu'il occupe toute la fenêtre.
   */
  function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }
  resizeCanvas();
  window.addEventListener("resize", resizeCanvas);

  /**
   * Efface le fond du canvas.
   */
  function drawBackground() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }

  // --- Étoiles principales (grosses, brillantes, animées) ---
  const mainStars = Array.from({ length: 6 }, () => ({
    x: Math.random() * window.innerWidth,
    y: Math.random() * window.innerHeight,
    radius: 1 + Math.random() * 5,
    angle: Math.random() * Math.PI * 2,
    speed: 2 + Math.random() * 0.15,
    baseAlpha: 0.8 + Math.random() * 0.2,
  }));

  // --- Petites étoiles (fixes, dispersées) ---
  const smallStars = Array.from({ length: 60 }, () => ({
    x: Math.random() * window.innerWidth,
    y: Math.random() * window.innerHeight,
    radius: 0.5 + Math.random() * 1.5,
    alpha: 0.3 + Math.random() * 0.5,
  }));

  /**
   * Dessine une étoile principale avec branches lumineuses et halo.
   * @param star Objet étoile principale
   * @param alpha Opacité
   */
  function drawMainStar(star: any, alpha = 1) {
    ctx.save();
    ctx.globalAlpha = alpha;
    // Halo
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.radius * 2.2, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(180,120,255,0.18)";
    ctx.shadowColor = "#b478ff";
    ctx.shadowBlur = 32;
    ctx.fill();
    ctx.shadowBlur = 0;
    // Branches lumineuses (croix)
    for (let i = 0; i < 2; i++) {
      ctx.save();
      ctx.translate(star.x, star.y);
      ctx.rotate((i * Math.PI) / 2);
      const grad = ctx.createLinearGradient(
        0,
        -star.radius * 3,
        0,
        star.radius * 3
      );
      grad.addColorStop(0, "rgba(180,120,255,0)");
      grad.addColorStop(0.5, "rgba(180,120,255,0.7)");
      grad.addColorStop(1, "rgba(180,120,255,0)");
      ctx.beginPath();
      ctx.rect(-1.2, -star.radius * 3, 2.4, star.radius * 6);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.restore();
    }
    // Cœur de l'étoile
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
    ctx.fillStyle = "#b477ffff";
    ctx.shadowColor = "#b478ff";
    ctx.shadowBlur = 12;
    ctx.fill();

    // Pointe de blanc au centre de l'étoile (petit cercle très lumineux)
    ctx.beginPath();
    ctx.arc(star.x, star.y, Math.max(1, star.radius * 0.35), 0, Math.PI * 2);
    ctx.fillStyle = "white";
    ctx.shadowColor = "#fff";
    ctx.shadowBlur = 18;
    ctx.globalAlpha = alpha * 0.85;
    ctx.fill();

    ctx.restore();
  }

  /**
   * Dessine une petite étoile simple.
   * @param star Objet étoile
   * @param alpha Opacité
   */
  function drawStar(star: any, alpha = 1) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
    ctx.fillStyle = "#b478ff";
    ctx.shadowColor = "#954febff";
    ctx.shadowBlur = 6;
    ctx.fill();
    ctx.restore();
  }

  // --- ÉTOILE FILANTE ---
  let shootingStar: any = null;
  let shootingStarTrail: any = null;
  let lastShootingStar = 0;
  const SHOOTING_STAR_INTERVAL = 10 * 1000; // 10 secondes pour test

  /**
   * Lance une étoile filante dans une direction aléatoire.
   */
  function launchShootingStar() {
    const directions = [
      "leftToRight",
      "rightToLeft",
      "topToBottom",
      "bottomToTop",
    ];
    const dir = directions[Math.floor(Math.random() * directions.length)];
    let x = 0,
      y = 0,
      dx = 0,
      dy = 0,
      endX = 0,
      endY = 0;
    const speed = (canvas.width / 900) * (4 + Math.random() * 2); // pixels/frame (lent)
    switch (dir) {
      case "leftToRight":
        x = -40;
        y = Math.random() * canvas.height;
        endX = canvas.width + 40;
        endY = y;
        dx = speed;
        dy = 0;
        break;
      case "rightToLeft":
        x = canvas.width + 40;
        y = Math.random() * canvas.height;
        endX = -40;
        endY = y;
        dx = -speed;
        dy = 0;
        break;
      case "topToBottom":
        x = Math.random() * canvas.width;
        y = -40;
        endX = x;
        endY = canvas.height + 40;
        dx = 0;
        dy = speed;
        break;
      case "bottomToTop":
        x = Math.random() * canvas.width;
        y = canvas.height + 40;
        endX = x;
        endY = -40;
        dx = 0;
        dy = -speed;
        break;
    }
    const dist = Math.sqrt((endX - x) ** 2 + (endY - y) ** 2);
    const duration = (dist / Math.abs(dx || dy)) * 16;
    shootingStar = {
      x,
      y,
      dx,
      dy,
      endX,
      endY,
      trail: [],
      start: performance.now(),
      duration,
    };
    lastShootingStar = performance.now();
  }

  /**
   * Dessine la traînée de l'étoile filante.
   * @param star Objet étoile filante (ou traînée)
   * @param _now Timestamp courant
   */
  function drawShootingStar(star: any, _now: number) {
    if (star.trail.length > 80) star.trail.shift();
    for (let i = 0; i < star.trail.length - 1; i++) {
      const p1 = star.trail[i];
      const p2 = star.trail[i + 1];
      const alpha =
        ((i + 1) / star.trail.length) *
        0.5 *
        (star.fade !== undefined ? star.fade : 1);
      ctx.save();
      ctx.strokeStyle = `rgba(200,180,255,${alpha})`;
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.shadowColor = "#b478ff";
      ctx.shadowBlur = 12;
      ctx.stroke();
      ctx.restore();
    }
  }

  /**
   * Boucle d'animation principale : dessine le fond, les étoiles, l'étoile filante et gère les animations.
   * @param now Timestamp courant (performance.now)
   */
  function animate(now: number) {
    drawBackground();
    smallStars.forEach((star) => {
      drawStar(star, star.alpha);
    });
    mainStars.forEach((star) => {
      star.x += Math.cos(star.angle) * star.speed;
      star.y += Math.sin(star.angle) * star.speed;
      if (
        star.x < 0 ||
        star.x > canvas.width ||
        star.y < 0 ||
        star.y > canvas.height
      ) {
        star.x = Math.random() * canvas.width;
        star.y = Math.random() * canvas.height;
      }
      const flicker =
        star.baseAlpha + Math.sin(Date.now() / 2200 + star.x) * 0.07;
      drawMainStar(star, flicker);
    });
    if (shootingStar) {
      // Ajoute la position à la traînée
      shootingStar.trail.push({ x: shootingStar.x, y: shootingStar.y, t: now });
      drawShootingStar(shootingStar, now);
      shootingStar.x += shootingStar.dx;
      shootingStar.y += shootingStar.dy;
      if (
        (shootingStar.dx > 0 && shootingStar.x > canvas.width + 40) ||
        (shootingStar.dx < 0 && shootingStar.x < -40) ||
        (shootingStar.dy > 0 && shootingStar.y > canvas.height + 40) ||
        (shootingStar.dy < 0 && shootingStar.y < -40)
      ) {
        shootingStarTrail = {
          trail: [...shootingStar.trail],
          fade: 1,
        };
        shootingStar = null;
      }
    } else if (shootingStarTrail) {
      shootingStarTrail.fade -= 0.012;
      if (shootingStarTrail.fade > 0) {
        drawShootingStar(shootingStarTrail, now);
      } else {
        shootingStarTrail = null;
      }
    } else if (now - lastShootingStar > SHOOTING_STAR_INTERVAL) {
      launchShootingStar();
    }
    requestAnimationFrame(animate);
  }
  animate(performance.now());
}
