import { useLayoutEffect, useRef, useState } from "react";

/**
 * Keeps its content inside the part of a wide table that is on screen: on a
 * phone the "no records" message would otherwise sit in the middle of the
 * whole table, half out of sight.
 */
export default function InView({ children }) {
  const ref = useRef(null);
  const [width, setWidth] = useState();

  useLayoutEffect(() => {
    let box = ref.current?.parentElement;
    while (box && !/(auto|scroll)/.test(window.getComputedStyle(box).overflowX)) box = box.parentElement;
    if (!box) return undefined;
    const observer = new ResizeObserver(() => setWidth(box.clientWidth));
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={ref} className="sticky start-0" style={width ? { maxWidth: width } : undefined}>
      {children}
    </div>
  );
}
