import { useLayoutEffect, useState } from "react";

// Measure on mount before paint, then ignore fractional Safari resize noise.
// Keep the last valid dimensions while a panel is temporarily hidden.
export function useMapSize(ref) {
  const [size, setSize] = useState([0, 0]);
  useLayoutEffect(() => {
    const target = ref.current;
    function measure() {
      const w = target.clientWidth;
      const h = target.clientHeight;
      if (w && h)
        setSize((old) => (old[0] === w && old[1] === h ? old : [w, h]));
    }
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(target);
    return () => observer.disconnect();
  }, [ref]);
  return size;
}
