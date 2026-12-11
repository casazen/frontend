import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { PDFDocumentProxy, PDFDocumentLoadingTask, RenderTask } from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { Button } from '@/components/ui/button';

export function PdfPages({ file }: { file: Blob }) {
  const { t } = useTranslation();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const [page, setPage] = useState(1);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    let task: PDFDocumentLoadingTask | undefined;
    async function open() {
      const [engine, data] = await Promise.all([import('pdfjs-dist'), file.arrayBuffer()]);
      if (!active) return;
      engine.GlobalWorkerOptions.workerSrc = workerUrl;
      task = engine.getDocument({ data, useWasm: false });
      const document = await task.promise;
      if (active) setPdf(document);
    }
    void open().catch(() => {
      if (active) setFailed(true);
    });
    return () => {
      active = false;
      void task?.destroy();
    };
  }, [file]);

  useEffect(() => {
    if (!pdf) return;
    let active = true;
    let task: RenderTask | undefined;
    async function draw(document: PDFDocumentProxy) {
      const sheet = await document.getPage(page);
      const element = canvas.current;
      if (!active || !element) return;
      const viewport = sheet.getViewport({ scale: 1 });
      const output = sheet.getViewport({ scale: Math.min(1600 / viewport.width, 2200 / viewport.height) });
      element.width = Math.ceil(output.width);
      element.height = Math.ceil(output.height);
      task = sheet.render({ canvas: element, viewport: output });
      await task.promise;
    }
    void draw(pdf).catch(() => {
      if (active) setFailed(true);
    });
    return () => {
      active = false;
      task?.cancel();
    };
  }, [pdf, page]);

  if (failed) return <p role="alert">{t('ownerDocumentDesk.previewUnavailable')}</p>;
  if (!pdf) return <p role="status">{t('ownerDocumentDesk.loading')}</p>;
  const pageLabel = t('ownerDocumentDesk.page', { page, total: pdf.numPages });
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {pageLabel}
        </p>
        {pdf.numPages > 1 && (
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="icon"
              aria-label={t('ownerDocumentDesk.previous')}
              disabled={page === 1}
              onClick={() => setPage(page - 1)}
            >
              <ChevronLeft />
            </Button>
            <Button
              variant="outline"
              size="icon"
              aria-label={t('ownerDocumentDesk.next')}
              disabled={page === pdf.numPages}
              onClick={() => setPage(page + 1)}
            >
              <ChevronRight />
            </Button>
          </div>
        )}
      </div>
      <div className="rounded-xl border bg-muted p-2 sm:p-4">
        <canvas ref={canvas} role="img" aria-label={pageLabel} className="mx-auto block h-auto w-full bg-white shadow-sm" />
      </div>
    </div>
  );
}
