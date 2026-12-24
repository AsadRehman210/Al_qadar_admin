import { useEffect, useState } from "react";
import "./LoginFlow.css";

const STEP_MS = 2600;

const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/**
 * Animated walk-through of the portal's real flows, shown beside the sign-in card.
 * tracks: [{ id, label, steps: [{ icon, title, text, effect }] }]
 */
const LoginFlow = ({ tracks }) => {
  const [[trackIndex, stepIndex], setPosition] = useState([0, 0]);
  const [paused, setPaused] = useState(false);
  const [still] = useState(prefersReducedMotion);
  const steps = tracks[trackIndex].steps;

  useEffect(() => {
    if (paused || still) return undefined;
    // After the last step of one flow, carry on with the next flow.
    const timer = setTimeout(() => {
      setPosition(([track, step]) =>
        step + 1 < tracks[track].steps.length ? [track, step + 1] : [(track + 1) % tracks.length, 0]
      );
    }, STEP_MS);
    return () => clearTimeout(timer);
  }, [trackIndex, stepIndex, paused, still, tracks]);

  return (
    <div
      className={`lf${still ? " lf-still" : ""}`}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      // keyboard focus only: a mouse click must not leave the animation stopped
      onFocus={(e) => setPaused(e.target.matches(":focus-visible"))}
      onBlur={() => setPaused(false)}
    >
      {tracks.length > 1 && (
        <div className="lf-tabs">
          {tracks.map((track, i) => (
            <button
              key={track.id}
              type="button"
              aria-pressed={i === trackIndex}
              className={`lf-tab${i === trackIndex ? " is-active" : ""}`}
              onClick={() => setPosition([i, 0])}
            >
              {track.label}
            </button>
          ))}
        </div>
      )}

      {/* keyed by track so the rows slide in again when the flow changes */}
      <ol className="lf-steps" key={tracks[trackIndex].id}>
        {steps.map(({ icon: Icon, title, text, effect }, i) => {
          const active = still || i === stepIndex;
          const done = !still && i < stepIndex;
          return (
            <li
              key={title}
              className={`lf-step${active ? " is-active" : ""}${done ? " is-done" : ""}`}
              style={{ "--lf-i": i }}
            >
              <button
                type="button"
                className="lf-row"
                aria-current={!still && active ? "step" : undefined}
                onClick={() => setPosition([trackIndex, i])}
              >
                <span className="lf-node">
                  <Icon size={18} aria-hidden="true" />
                </span>
                <span className="lf-body">
                  <span className="lf-title">{title}</span>
                  <span className="lf-text">{text}</span>
                  <span className="lf-effect">{effect}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
};

export default LoginFlow;
