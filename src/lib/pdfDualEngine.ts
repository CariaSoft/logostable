import {
  getDocument,
  GlobalWorkerOptions,
  type PDFDocumentLoadingTask,
  type PDFDocumentProxy,
} from "pdfjs-dist";
import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { PDFArray, PDFDocument, PDFHexString, PDFName } from "pdf-lib";

GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

const loadingTasks = new WeakMap<PDFDocumentProxy, PDFDocumentLoadingTask>();

export interface PdfNoteInput {
  pageNumber: number;
  text: string;
  author?: string;
}

export async function loadPdfDocument(
  bytes: Uint8Array,
): Promise<PDFDocumentProxy> {
  const loadingTask = getDocument({ data: new Uint8Array(bytes) });
  const document = await loadingTask.promise;
  loadingTasks.set(document, loadingTask);
  return document;
}

export async function destroyPdfDocument(
  document: PDFDocumentProxy,
): Promise<void> {
  const loadingTask = loadingTasks.get(document);
  if (!loadingTask) return;

  loadingTasks.delete(document);
  await loadingTask.destroy();
}

/**
 * Adds a standard text annotation. The caller must snapshot the original PDF
 * before calling this function.
 */
export async function appendPdfTextAnnotation(
  originalBytes: Uint8Array,
  note: PdfNoteInput,
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.load(new Uint8Array(originalBytes));
  const pageCount = pdfDoc.getPageCount();
  if (
    !Number.isInteger(note.pageNumber) ||
    note.pageNumber < 1 ||
    note.pageNumber > pageCount
  ) {
    throw new RangeError(`Invalid page number: ${note.pageNumber}`);
  }

  const page = pdfDoc.getPage(note.pageNumber - 1);
  const { width, height } = page.getSize();
  const rectWidth = Math.min(20, width);
  const rectHeight = Math.min(20, height);
  const right = Math.max(0, width - 16);
  const top = Math.max(0, height - 28);
  const rect = [
    Math.max(0, right - rectWidth),
    Math.max(0, top - rectHeight),
    right,
    top,
  ];
  const context = pdfDoc.context;
  const annotDict = context.obj({
    Type: "Annot",
    Subtype: "Text",
    Rect: rect,
    Contents: PDFHexString.fromText(note.text),
    T: PDFHexString.fromText(note.author ?? "Logos Table"),
    Name: PDFName.of("Note"),
  });
  const annotRef = context.register(annotDict);
  const existingAnnots = page.node.lookupMaybe(PDFName.of("Annots"), PDFArray);

  if (existingAnnots) {
    existingAnnots.push(annotRef);
  } else {
    page.node.set(PDFName.of("Annots"), context.obj([annotRef]));
  }

  return pdfDoc.save();
}
