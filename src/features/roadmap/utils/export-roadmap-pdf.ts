import { toCanvas } from 'html-to-image';

const A4_LANDSCAPE = {
  width: 841.89,
  height: 595.28,
  margin: 18,
};

const sanitizeFileName = (value: string) => {
  const normalized = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/gi, '-')
    .replace(/^-+|-+$/g, '');

  return normalized || 'roadmap';
};

const toPdfNumber = (value: number) => value.toFixed(2).replace(/\.00$/, '');

const decodeBase64 = (value: string) => {
  const binary = window.atob(value);
  const bytes = new Uint8Array(binary.length);

  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }

  return bytes;
};

const triggerPdfDownload = (blob: Blob, fileName: string) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');

  link.href = url;
  link.download = fileName;
  link.style.display = 'none';

  document.body.appendChild(link);
  link.click();
  link.remove();

  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
};

type PdfPageImage = {
  bytes: Uint8Array;
  width: number;
  height: number;
};

const buildPdfFromPages = (pages: PdfPageImage[]) => {
  const encoder = new TextEncoder();
  const parts: BlobPart[] = [];
  const offsets: number[] = [0];
  let currentOffset = 0;

  const append = (part: string | Uint8Array) => {
    const bytes = typeof part === 'string' ? encoder.encode(part) : part;
    const exactBuffer = bytes.buffer.slice(
      bytes.byteOffset,
      bytes.byteOffset + bytes.byteLength,
    ) as ArrayBuffer;

    parts.push(exactBuffer);
    currentOffset += bytes.length;
  };

  const addObject = (objectNumber: number, body: string | Uint8Array) => {
    offsets[objectNumber] = currentOffset;
    append(`${objectNumber} 0 obj\n`);
    append(body);
    append('\nendobj\n');
  };

  append('%PDF-1.3\n');
  append('%\xFF\xFF\xFF\xFF\n');

  const pageRefs = pages.map((_, index) => `${3 + index * 3} 0 R`).join(' ');

  addObject(1, '<< /Type /Catalog /Pages 2 0 R >>');
  addObject(2, `<< /Type /Pages /Kids [${pageRefs}] /Count ${pages.length} >>`);

  pages.forEach((page, index) => {
    const pageObjectNumber = 3 + index * 3;
    const imageObjectNumber = pageObjectNumber + 1;
    const contentObjectNumber = pageObjectNumber + 2;

    const availableWidth = A4_LANDSCAPE.width - A4_LANDSCAPE.margin * 2;
    const availableHeight = A4_LANDSCAPE.height - A4_LANDSCAPE.margin * 2;
    const scale = Math.min(
      availableWidth / page.width,
      availableHeight / page.height,
    );

    const drawWidth = page.width * scale;
    const drawHeight = page.height * scale;
    const offsetX = (A4_LANDSCAPE.width - drawWidth) / 2;
    const offsetY = A4_LANDSCAPE.height - A4_LANDSCAPE.margin - drawHeight;

    const contentStream = encoder.encode(
      `q\n${toPdfNumber(drawWidth)} 0 0 ${toPdfNumber(drawHeight)} ${toPdfNumber(offsetX)} ${toPdfNumber(offsetY)} cm\n/Im0 Do\nQ\n`,
    );

    addObject(
      pageObjectNumber,
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${toPdfNumber(A4_LANDSCAPE.width)} ${toPdfNumber(A4_LANDSCAPE.height)}] /Resources << /XObject << /Im0 ${imageObjectNumber} 0 R >> >> /Contents ${contentObjectNumber} 0 R >>`,
    );

    offsets[imageObjectNumber] = currentOffset;
    append(
      `${imageObjectNumber} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${Math.round(page.width)} /Height ${Math.round(page.height)} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${page.bytes.length} >>\nstream\n`,
    );
    append(page.bytes);
    append('\nendstream\nendobj\n');

    offsets[contentObjectNumber] = currentOffset;
    append(
      `${contentObjectNumber} 0 obj\n<< /Length ${contentStream.length} >>\nstream\n`,
    );
    append(contentStream);
    append('endstream\nendobj\n');
  });

  const totalObjects = 2 + pages.length * 3;
  const xrefOffset = currentOffset;

  append(`xref\n0 ${totalObjects + 1}\n`);
  append('0000000000 65535 f \n');

  for (let index = 1; index <= totalObjects; index += 1) {
    append(`${offsets[index].toString().padStart(10, '0')} 00000 n \n`);
  }

  append('trailer\n');
  append(`<< /Size ${totalObjects + 1} /Root 1 0 R >>\n`);
  append('startxref\n');
  append(`${xrefOffset}\n`);
  append('%%EOF');

  return new Blob(parts, { type: 'application/pdf' });
};

export async function exportRoadmapElementToPdf(
  element: HTMLElement,
  roadmapName: string,
) {
  const exportWidth = Math.max(
    element.scrollWidth,
    element.clientWidth,
    Math.round(element.getBoundingClientRect().width),
  );
  const exportHeight = Math.max(
    element.scrollHeight,
    element.clientHeight,
    Math.round(element.getBoundingClientRect().height),
  );

  const fullCanvas = await toCanvas(element, {
    backgroundColor: '#ffffff',
    pixelRatio: 2,
    cacheBust: true,
    width: exportWidth,
    height: exportHeight,
    canvasWidth: exportWidth * 2,
    canvasHeight: exportHeight * 2,
    style: {
      width: `${exportWidth}px`,
      height: `${exportHeight}px`,
    },
    filter: (node) => !node.classList?.contains('react-flow__minimap'),
  });

  const availableWidth = A4_LANDSCAPE.width - A4_LANDSCAPE.margin * 2;
  const availableHeight = A4_LANDSCAPE.height - A4_LANDSCAPE.margin * 2;
  const scale = availableWidth / fullCanvas.width;
  const pageHeightInPixels = Math.max(1, Math.floor(availableHeight / scale));
  const pages: PdfPageImage[] = [];

  for (
    let offsetY = 0;
    offsetY < fullCanvas.height;
    offsetY += pageHeightInPixels
  ) {
    const sliceHeight = Math.min(
      pageHeightInPixels,
      fullCanvas.height - offsetY,
    );
    const pageCanvas = document.createElement('canvas');
    pageCanvas.width = fullCanvas.width;
    pageCanvas.height = sliceHeight;

    const context = pageCanvas.getContext('2d');

    if (!context) {
      throw new Error('Failed to prepare the roadmap PDF pages.');
    }

    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
    context.drawImage(
      fullCanvas,
      0,
      offsetY,
      fullCanvas.width,
      sliceHeight,
      0,
      0,
      pageCanvas.width,
      pageCanvas.height,
    );

    const jpegDataUrl = pageCanvas.toDataURL('image/jpeg', 0.95);
    const base64Content = jpegDataUrl.split(',')[1];

    if (!base64Content) {
      throw new Error('Failed to generate the roadmap PDF file.');
    }

    pages.push({
      bytes: decodeBase64(base64Content),
      width: pageCanvas.width,
      height: pageCanvas.height,
    });
  }

  const pdfBlob = buildPdfFromPages(pages);

  triggerPdfDownload(pdfBlob, `${sanitizeFileName(roadmapName)}.pdf`);
}
