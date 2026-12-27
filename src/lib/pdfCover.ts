import { destroyPdfDocument, loadPdfDocument } from "./pdfDualEngine";

export interface ExtractedPdfCover {
  coverDataUrl?: string;
  coverAspect?: number;
  pdfTitle?: string;
  pdfAuthor?: string;
}

export async function extractPdfCoverAndMetadata(
  bytes: Uint8Array,
): Promise<ExtractedPdfCover> {
  const doc = await loadPdfDocument(new Uint8Array(bytes));
  try {
    let pdfTitle: string | undefined;
    let pdfAuthor: string | undefined;
    try {
      const meta = await doc.getMetadata();
      const info = meta?.info as Record<string, unknown> | undefined;
      if (info) {
        if (typeof info.Title === "string" && info.Title.trim()) {
          pdfTitle = info.Title.trim();
        }
        if (typeof info.Author === "string" && info.Author.trim()) {
          pdfAuthor = info.Author.trim();
        }
      }
    } catch {
      // Metadata is optional; continue with cover rendering.
    }

    if (doc.numPages < 1) {
      return { pdfTitle, pdfAuthor };
    }

    const page = await doc.getPage(1);
    const baseViewport = page.getViewport({ scale: 1 });
    const coverAspect =
      baseViewport.height > 0
        ? baseViewport.width / baseViewport.height
        : 2 / 3;
    const targetWidth = 260;
    const scale = Math.max(0.2, targetWidth / Math.max(1, baseViewport.width));
    const viewport = page.getViewport({ scale });

    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.floor(viewport.width));
    canvas.height = Math.max(1, Math.floor(viewport.height));
    const context = canvas.getContext("2d");
    if (!context) {
      return { coverAspect, pdfTitle, pdfAuthor };
    }

    await page.render({ canvas, canvasContext: context, viewport }).promise;
    const coverDataUrl = canvas.toDataURL("image/jpeg", 0.82);

    return {
      coverDataUrl,
      coverAspect,
      pdfTitle,
      pdfAuthor,
    };
  } finally {
    await destroyPdfDocument(doc).catch(() => undefined);
  }
}
