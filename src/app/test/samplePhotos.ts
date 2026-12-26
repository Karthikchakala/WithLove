/** Drawn on the spot, so nothing personal is needed to try a page. */
export const samplePhotos = (count: string) =>
  Array.from({ length: Math.min(12, Number(count) || 0) }, (_, i) => {
    const [width, height] = ([[1200, 800], [800, 1100], [1000, 1000]] as const)[i % 3]!;
    const hue = (i * 67 + 200) % 360;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="hsl(${hue} 65% 70%)"/><circle cx="70%" cy="28%" r="90" fill="#fff2b0"/><path d="M0 ${height}V${height * 0.75}L${width * 0.35} ${height * 0.45}L${width * 0.6} ${height * 0.72}L${width * 0.8} ${height * 0.55}L${width} ${height * 0.75}V${height}Z" fill="hsl(${hue} 45% 35%)"/></svg>`;
    return { src: `data:image/svg+xml,${encodeURIComponent(svg)}`, width, height };
  });
