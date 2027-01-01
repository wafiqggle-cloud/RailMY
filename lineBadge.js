import { color } from "./engine.js";

// Keep the operator colour. Pick the more legible text using WCAG relative luminance.
export function lineBadge(id) {
  const background = color(id);
  const [r, g, b] = background
    .slice(1)
    .match(/../g)
    .map((hex) => {
      const channel = parseInt(hex, 16) / 255;
      return channel <= 0.04045
        ? channel / 12.92
        : ((channel + 0.055) / 1.055) ** 2.4;
    });
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return { background, color: luminance > 0.179 ? "#000" : "#fff" };
}
