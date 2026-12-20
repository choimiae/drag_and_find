const paths = {
  attach: [
    'M5 3h14a2 2 0 0 1 2 2v9l-7 7H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z',
    'M14 21v-5a2 2 0 0 1 2-2h5M7 9h6M10 6v6',
  ],
  rotate: ['M20 12a8 8 0 1 1-2.4-5.7L20 8M20 3v5h-5'],
  done: ['M5 12l4.5 4.5L19 7'],
  remove: ['M6 6l12 12M18 6l-12 12'],
} as const;

export function createDecorationIcon(doc: Document, icon: keyof typeof paths): SVGSVGElement {
  const namespace = 'http://www.w3.org/2000/svg';
  const svg = doc.createElementNS(namespace, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.8');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  for (const path of paths[icon]) {
    const shape = doc.createElementNS(namespace, 'path');
    shape.setAttribute('d', path);
    svg.append(shape);
  }
  return svg;
}
