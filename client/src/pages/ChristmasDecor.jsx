import { useEffect, useRef } from "react";

export function Snow({ count = 120 }) {
  const ref = useRef(null);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const canvas = ref.current;
    const ctx = canvas.getContext("2d");
    let frame;

    const flakes = Array.from({ length: count }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: Math.random() * 2.5 + 1,
    }));

    const draw = () => {
      if (canvas.width !== canvas.offsetWidth || canvas.height !== canvas.offsetHeight) {
        canvas.width = canvas.offsetWidth;
        canvas.height = canvas.offsetHeight;
      }
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = "rgba(255,255,255,0.8)";

      for (const f of flakes) {
        f.y = (f.y + f.r * 0.0004) % 1;
        ctx.beginPath();
        ctx.arc(f.x * canvas.width, f.y * canvas.height, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
      frame = requestAnimationFrame(draw);
    };
    draw();

    return () => cancelAnimationFrame(frame);
  }, [count]);

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      style={{
        position: "absolute",
        inset: 0,
        width: "100%",
        height: "100%",
        pointerEvents: "none",
        zIndex: 5,
      }}
    />
  );
}

export function SantaHat({ children }) {
  return (
    <span style={{ position: "relative", display: "inline-block", lineHeight: 0 }}>
      {children}
      <svg
        viewBox="0 0 100 80"
        aria-hidden="true"
        style={{
          position: "absolute",
          width: "48%",
          left: "-14%",
          top: "2%",
          transform: "rotate(-18deg)",
          pointerEvents: "none",
        }}
      >
        <path d="M18 62 C25 25 55 5 75 18 C85 26 90 38 90 50 C80 38 72 34 68 36 L78 62 Z" fill="#d7192a" />
        <rect x="10" y="56" width="76" height="18" rx="9" fill="#fff" />
        <circle cx="89" cy="53" r="10" fill="#fff" />
      </svg>
    </span>
  );
}