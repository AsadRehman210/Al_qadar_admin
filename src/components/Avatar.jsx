import { useEffect, useState } from "react";
import { formatImageUrl } from "global/helper";

const TONES = [
  "bg-indigo-100 text-indigo-800 dark:bg-indigo-500/25 dark:text-indigo-200",
  "bg-green-100 text-green-800 dark:bg-green-500/25 dark:text-green-200",
  "bg-orange-100 text-orange-800 dark:bg-orange-500/25 dark:text-orange-200",
  "bg-pink-100 text-pink-800 dark:bg-pink-500/25 dark:text-pink-200",
  "bg-cyan-100 text-cyan-800 dark:bg-cyan-500/25 dark:text-cyan-200",
];

// Two letters from the first and last word; the zero-width non-joiner keeps
// Urdu / Arabic letters from joining into one shape.
const initialsOf = (name) => {
  const words = name.split(/\s+/).filter(Boolean);
  if (!words.length) return "?";
  const letters =
    words.length > 1
      ? [Array.from(words[0])[0], Array.from(words[words.length - 1])[0]]
      : Array.from(words[0]).slice(0, 2);
  return letters.join("\u200c").toUpperCase();
};

// The same name always gets the same colour.
const toneOf = (name) =>
  TONES[Array.from(name).reduce((sum, c) => sum + c.codePointAt(0), 0) % TONES.length];

/**
 * A person's round picture, or their initials when there is none (or it fails
 * to load). Built in the app: no name is sent to any other site.
 *   name       who it is (initials, colour and alt text)
 *   src        picture path or URL
 *   size       width and height in px
 *   subtitle   when given, the name and this line are shown beside the picture
 */
const Avatar = ({ name = "", src, size = 40, subtitle }) => {
  const url = formatImageUrl(src);
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [url]);

  const clean = name.trim();
  const style = { width: size, height: size, minWidth: size };
  const picture =
    url && !failed ? (
      <img
        src={url}
        alt={clean}
        style={{ ...style, maxWidth: "none" }}
        className="shrink-0 rounded-full object-cover ring-2 ring-teal-500/20 dark:ring-teal-500/40"
        onError={() => setFailed(true)}
      />
    ) : (
      <span
        aria-hidden="true"
        style={{ ...style, fontSize: Math.round(size * 0.33) }}
        className={`inline-flex shrink-0 items-center justify-center rounded-full font-bold leading-none ${toneOf(clean)}`}
      >
        {initialsOf(clean)}
      </span>
    );

  if (subtitle === undefined) return picture;

  return (
    <div className="flex items-center gap-3">
      {picture}
      <div className="leading-snug">
        <p className="whitespace-nowrap text-sm font-semibold text-slate-900 dark:text-white">{clean || "—"}</p>
        {subtitle && <p className="whitespace-nowrap text-xs font-normal text-slate-500 dark:text-white/60">{subtitle}</p>}
      </div>
    </div>
  );
};

export default Avatar;
