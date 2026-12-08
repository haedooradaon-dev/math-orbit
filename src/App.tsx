import MathOrbit, { type OrbitGroup } from "./MathOrbit";

const GROUPS: OrbitGroup[] = [
  { label: "Core", skills: ["TypeScript", "React", "CSS"] },
  { label: "Build", skills: ["Vite", "Testing", "Performance"] },
  { label: "Craft", skills: ["Accessibility", "Motion", "UX"] },
];

export default function App() {
  return (
    <main>
      <header className="hero">
        <p className="eyebrow">Haedara Daon · Salamiyah</p>
        <h1>Math Orbit</h1>
        <p className="lede">
          A production skills orbit rebuilt as a focused proof: smooth motion,
          proximity glow, and zero layout reads inside the animation loop.
        </p>
        <div className="metrics" aria-label="Measured production result">
          <div>
            <strong>1.458 ms</strong>
            <span>frame cost before</span>
          </div>
          <div>
            <strong>0.204 ms</strong>
            <span>frame cost after</span>
          </div>
          <div>
            <strong>4×</strong>
            <span>mobile CPU throttling</span>
          </div>
        </div>
      </header>

      <MathOrbit groups={GROUPS} />

      <section className="explanation" aria-labelledby="how-heading">
        <h2 id="how-heading">How it works</h2>
        <div className="cards">
          <article>
            <h3>The problem</h3>
            <p>
              Writing transforms and immediately reading chip rectangles makes
              the browser calculate layout synchronously, every frame.
            </p>
          </article>
          <article>
            <h3>The cache</h3>
            <p>
              Chip sizes and ring radii are measured only at start, on resize,
              and when web fonts finish loading.
            </p>
          </article>
          <article>
            <h3>The mathematics</h3>
            <p>
              Each centre is <code>x = r·sin(θ)</code> and{" "}
              <code>y = −r·cos(θ)</code>. Glow distance follows from cached
              half-sizes and those centres.
            </p>
          </article>
        </div>
      </section>

      <footer>
        <p>
          Extracted from the live portfolio at{" "}
          <a href="https://haedara-dev.vercel.app">haedara-dev.vercel.app</a>.
        </p>
      </footer>
    </main>
  );
}
