import { useMemo, useState } from "react";
import { useOrbit } from "./useOrbit";
import type { OrbitRingMotion } from "./orbitEngine";

export interface OrbitGroup {
  label: string;
  skills: string[];
}

const RING_MOTION: OrbitRingMotion[] = [
  { speed: 14, offset: 0, wobble: 0 },
  { speed: -7, offset: 62, wobble: 0.5 },
  { speed: 5, offset: 97, wobble: 1 },
];

const RADIUS_VARS = ["--orbit-r-inner", "--orbit-r-middle", "--orbit-r-outer"];

function OrbitRing({
  group,
  ringIndex,
}: {
  group: OrbitGroup;
  ringIndex: number;
}) {
  const motion = RING_MOTION[ringIndex];
  return (
    <ul className="orbit-ring" data-orbit-ring={ringIndex}>
      {group.skills.map((skill, index) => {
        const angle = motion.offset + (index * 360) / group.skills.length;
        return (
          <li
            className="orbit-wrap"
            data-orbit-wrap=""
            key={skill}
            style={{ transform: `rotate(${angle}deg)` }}
          >
            <div
              className="orbit-position"
              style={{
                transform: `translate(-50%, -50%) translateY(calc(-1 * var(${RADIUS_VARS[ringIndex]})))`,
              }}
            >
              <div
                data-orbit-counter=""
                style={{ transform: `rotate(${-angle}deg)` }}
              >
                <span
                  className={`orbit-chip${ringIndex === 0 ? " orbit-chip--core" : ""}`}
                  data-orbit-label=""
                >
                  {skill}
                </span>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export default function MathOrbit({ groups }: { groups: OrbitGroup[] }) {
  const [paused, setPaused] = useState(false);
  const rings = useMemo(() => RING_MOTION, []);
  const { containerRef, handlers, reducedMotion } = useOrbit(rings, paused);
  const effectivelyPaused = paused || reducedMotion;

  return (
    <section className="orbit-demo" aria-labelledby="orbit-heading">
      <div className="orbit-copy">
        <p className="eyebrow">Layout-free animation</p>
        <h2 id="orbit-heading">Positions from mathematics, not layout reads</h2>
        <p>
          Move the pointer near the orbit: nearby chips glow and the rings
          briefly speed up. The animation loop computes every centre from
          angle and radius, so it never asks the browser to lay out the page
          again.
        </p>
      </div>

      <div
        className="orbit-stage"
        ref={containerRef}
        aria-hidden="true"
        {...handlers}
      >
        <div className="orbit-guide orbit-guide--inner" />
        <div className="orbit-guide orbit-guide--middle" />
        <div className="orbit-guide orbit-guide--outer" />
        <div className="orbit-centre" aria-hidden="true">
          <span />
        </div>
        {groups.map((group, index) => (
          <OrbitRing group={group} ringIndex={index} key={group.label} />
        ))}
      </div>

      <div className="orbit-controls">
        <button
          type="button"
          className="pause-button"
          aria-pressed={effectivelyPaused}
          disabled={reducedMotion}
          onClick={() => setPaused((value) => !value)}
        >
          <span aria-hidden="true">{effectivelyPaused ? "▶" : "Ⅱ"}</span>
          {reducedMotion
            ? "Motion reduced by your system"
            : paused
              ? "Resume orbit"
              : "Pause orbit"}
        </button>
        <p className="orbit-note">
          The moving stage is decorative. The complete, grouped list below is
          the accessible and printable version.
        </p>
      </div>

      <div className="skill-groups">
        {groups.map((group) => (
          <section key={group.label} aria-labelledby={`group-${group.label}`}>
            <h3 id={`group-${group.label}`}>{group.label}</h3>
            <ul>
              {group.skills.map((skill) => (
                <li key={skill}>{skill}</li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </section>
  );
}
