import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { UploadedTemplateMarginInfo } from '../types/spil';

GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface PdfTextSpan {
  x: number;
  y: number;
  width: number;
  text: string;
}

interface MergedCellSpan {
  x: number;
  endX: number;
  text: string;
}

export interface ExtractedPdfStructure {
  pageCount: number;
  rows: string[][];
  rawLines: string[];
  margins: UploadedTemplateMarginInfo;
  paperSize?: 'a4' | 'a5' | 'letter' | 'f4';
  orientation?: 'portrait' | 'landscape';
}

function detectPdfPaperSize(
  widthPt: number,
  heightPt: number
): {
  paperSize?: 'a4' | 'a5' | 'letter' | 'f4';
  orientation: 'portrait' | 'landscape';
} {
  const orientation: 'portrait' | 'landscape' =
    widthPt > heightPt ? 'landscape' : 'portrait';
  const shortMm = (Math.min(widthPt, heightPt) * 25.4) / 72;
  const longMm = (Math.max(widthPt, heightPt) * 25.4) / 72;

  const candidates: {
    id: 'a4' | 'a5' | 'letter' | 'f4';
    w: number;
    h: number;
  }[] = [
    { id: 'a4', w: 210, h: 297 },
    { id: 'a5', w: 148, h: 210 },
    { id: 'letter', w: 215.9, h: 279.4 },
    { id: 'f4', w: 215, h: 330 },
  ];

  let bestId: 'a4' | 'a5' | 'letter' | 'f4' = 'a4';
  let bestDiff = Infinity;
  for (const c of candidates) {
    const diff = Math.abs(c.w - shortMm) + Math.abs(c.h - longMm);
    if (diff < bestDiff) {
      bestDiff = diff;
      bestId = c.id;
    }
  }

  return {
    paperSize: bestDiff <= 25 ? bestId : undefined,
    orientation,
  };
}

function clusterLines(spans: PdfTextSpan[]): MergedCellSpan[][] {
  if (spans.length === 0) return [];
  // Sort top-to-bottom (higher y first in PDF coordinate system), then left-to-right
  const sorted = [...spans].sort((a, b) => b.y - a.y || a.x - b.x);

  const lineGroups: { y: number; items: PdfTextSpan[] }[] = [];
  for (const span of sorted) {
    const existing = lineGroups.find((g) => Math.abs(g.y - span.y) <= 4.2);
    if (existing) {
      existing.items.push(span);
    } else {
      lineGroups.push({ y: span.y, items: [span] });
    }
  }

  return lineGroups.map((group) => {
    const rowItems = [...group.items].sort((a, b) => a.x - b.x);
    const merged: MergedCellSpan[] = [];
    for (const item of rowItems) {
      const prev = merged[merged.length - 1];
      const gap = prev ? item.x - prev.endX : Infinity;
      const itemEndX = item.x + Math.max(4, item.width);
      // Merge tightly adjacent text tokens on the same visual column cell
      if (prev && gap < 9.5) {
        prev.text = `${prev.text} ${item.text}`.replace(/\s+/g, ' ').trim();
        prev.endX = Math.max(prev.endX, itemEndX);
      } else {
        merged.push({
          x: item.x,
          endX: itemEndX,
          text: item.text,
        });
      }
    }
    return merged;
  });
}

function buildColumnAnchors(allPageLines: MergedCellSpan[][]): number[] {
  // Prefer dense data lines (>= 5 distinct cells) to discover stable column X positions
  const candidateLines = allPageLines.filter((line) => line.length >= 5);
  const sourceLines =
    candidateLines.length > 0
      ? candidateLines
      : allPageLines.filter((line) => line.length >= 2);

  if (sourceLines.length === 0) return [];

  const buckets: { center: number; count: number }[] = [];
  for (const line of sourceLines) {
    for (const cell of line) {
      const hit = buckets.find((b) => Math.abs(b.center - cell.x) <= 18);
      if (hit) {
        hit.center = (hit.center * hit.count + cell.x) / (hit.count + 1);
        hit.count += 1;
      } else {
        buckets.push({ center: cell.x, count: 1 });
      }
    }
  }

  const minSupport = candidateLines.length >= 4 ? 2 : 1;
  return buckets
    .filter((b) => b.count >= minSupport)
    .map((b) => b.center)
    .sort((a, b) => a - b);
}

function mapLinesToGrid(
  lines: MergedCellSpan[][],
  anchors: number[]
): string[][] {
  if (anchors.length <= 1) {
    return lines.map((line) => line.map((cell) => cell.text));
  }

  return lines.map((line) => {
    // Single-span or 2-span banner/title rows: keep compact from col 0 unless near right edge
    if (line.length <= 2 && anchors.length >= 5) {
      const firstIdx = findNearestAnchorIndex(line[0].x, anchors);
      if (firstIdx <= 2) {
        return line.map((cell) => cell.text);
      }
    }

    const row = new Array<string>(anchors.length).fill('');
    for (const cell of line) {
      const colIdx = findNearestAnchorIndex(cell.x, anchors);
      row[colIdx] = row[colIdx]
        ? `${row[colIdx]} ${cell.text}`.replace(/\s+/g, ' ').trim()
        : cell.text;
    }
    return row;
  });
}

function findNearestAnchorIndex(x: number, anchors: number[]): number {
  let bestIdx = 0;
  let bestDist = Infinity;
  for (let i = 0; i < anchors.length; i++) {
    const dist = Math.abs(anchors[i] - x);
    if (dist < bestDist) {
      bestDist = dist;
      bestIdx = i;
    }
  }
  return bestIdx;
}

export async function extractPdfStructure(
  buffer: ArrayBuffer
): Promise<ExtractedPdfStructure> {
  const loadingTask = getDocument({ data: new Uint8Array(buffer) });
  const pdf = await loadingTask.promise;
  const pageCount = pdf.numPages;

  if (pageCount === 0) {
    throw new Error('File PDF tidak memiliki halaman yang dapat dibaca.');
  }

  const maxPages = Math.min(pageCount, 30);
  const pageLinesList: MergedCellSpan[][][] = [];
  let minX = Infinity;
  let maxX = 0;
  let minY = Infinity;
  let maxY = 0;
  let firstPageWidth = 842;
  let firstPageHeight = 595;

  for (let p = 1; p <= maxPages; p++) {
    const page = await pdf.getPage(p);
    const viewport = page.getViewport({ scale: 1 });
    if (p === 1) {
      firstPageWidth = viewport.width;
      firstPageHeight = viewport.height;
    }

    const textContent = await page.getTextContent();
    const spans: PdfTextSpan[] = [];
    for (const item of textContent.items) {
      if (!('str' in item)) continue;
      const text = item.str.replace(/\s+/g, ' ').trim();
      if (!text) continue;
      const x = Number(item.transform?.[4] ?? 0);
      const y = Number(item.transform?.[5] ?? 0);
      const width = Number(item.width ?? text.length * 4);
      spans.push({ x, y, width, text });

      if (p === 1) {
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x + width);
        minY = Math.min(minY, y);
        maxY = Math.max(maxY, y);
      }
    }

    pageLinesList.push(clusterLines(spans));
  }

  const allLines = pageLinesList.flat();
  const anchors = buildColumnAnchors(allLines);
  const rows: string[][] = [];

  pageLinesList.forEach((lines, pageIdx) => {
    const pageRows = mapLinesToGrid(lines, anchors);
    for (let rIdx = 0; rIdx < pageRows.length; rIdx++) {
      const r = pageRows[rIdx];
      // Skip repeated top title rows on pages 2..N if identical to page 1 top 2 lines
      if (pageIdx > 0 && rIdx < 3) {
        const joined = r.filter(Boolean).join(' ').toLowerCase();
        if (
          joined.includes('laporan pemakaian') ||
          joined.startsWith('periode ')
        ) {
          continue;
        }
      }
      if (r.some((cell) => cell.trim() !== '')) {
        rows.push(r);
      }
    }
  });

  const rawLines = allLines
    .map((line) => line.map((c) => c.text).join(' ').trim())
    .filter(Boolean);

  const clampInches = (pt: number, fallback: number): number => {
    if (!Number.isFinite(pt) || pt <= 0) return fallback;
    const inches = pt / 72;
    return Math.round(Math.min(1.8, Math.max(0.2, inches)) * 1000) / 1000;
  };

  const margins: UploadedTemplateMarginInfo = {
    left: clampInches(minX, 0.45),
    right: clampInches(firstPageWidth - maxX, 0.45),
    top: clampInches(firstPageHeight - maxY, 0.45),
    bottom: clampInches(minY, 0.45),
    header: 0.25,
    footer: 0.25,
  };

  const setup = detectPdfPaperSize(firstPageWidth, firstPageHeight);

  return {
    pageCount,
    rows,
    rawLines,
    margins,
    paperSize: setup.paperSize,
    orientation: setup.orientation,
  };
}
