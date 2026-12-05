import { useEffect, useRef, useState } from 'react';
import * as pdfjs from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

type EvidencePdfViewerProps = {
  data: Uint8Array;
};

export function EvidencePdfViewer({ data }: EvidencePdfViewerProps) {
  const viewerRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    const viewer = viewerRef.current;
    if (!viewer) return undefined;

    viewer.replaceChildren();
    setStatus('loading');
    setError('');

    const loadingTask = pdfjs.getDocument({ data: new Uint8Array(data) });

    void loadingTask.promise
      .then(async (pdf) => {
        if (cancelled) {
          await pdf.destroy();
          return;
        }

        for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
          const page = await pdf.getPage(pageNumber);
          if (cancelled) break;

          const viewport = page.getViewport({ scale: 1.25 });
          const canvas = document.createElement('canvas');
          const context = canvas.getContext('2d');
          if (!context) throw new Error('PDF preview canvas is unavailable.');

          const outputScale = window.devicePixelRatio || 1;
          canvas.width = Math.floor(viewport.width * outputScale);
          canvas.height = Math.floor(viewport.height * outputScale);
          canvas.style.width = `${viewport.width}px`;
          canvas.style.height = `${viewport.height}px`;
          canvas.setAttribute('aria-label', `Evidence pack page ${pageNumber}`);
          canvas.className = 'evidence-pdf-viewer__page';

          const pageFrame = document.createElement('div');
          pageFrame.className = 'evidence-pdf-viewer__page-frame';
          pageFrame.append(canvas);
          viewer.append(pageFrame);

          await page.render({
            canvas,
            canvasContext: context,
            viewport,
            transform: outputScale !== 1 ? [outputScale, 0, 0, outputScale, 0, 0] : undefined,
          }).promise;
        }

        await pdf.destroy();
        if (!cancelled) setStatus('ready');
      })
      .catch((viewerError: unknown) => {
        if (cancelled) return;
        setStatus('error');
        setError(viewerError instanceof Error ? viewerError.message : 'PDF preview failed.');
      });

    return () => {
      cancelled = true;
      void loadingTask.destroy();
      viewer.replaceChildren();
    };
  }, [data]);

  return (
    <section className="evidence-pdf-viewer" aria-labelledby="pdf-preview-title">
      <div className="evidence-subsection-heading">
        <h3 id="pdf-preview-title">PDF preview</h3>
        {status === 'ready' && <span>Rendered locally with PDF.js</span>}
      </div>
      {status === 'loading' && (
        <p className="evidence-upload-status evidence-upload-status--progress" role="status">
          Rendering the PDF in this browser…
        </p>
      )}
      {status === 'error' && (
        <p className="evidence-upload-status evidence-upload-status--error" role="alert">
          {error}
        </p>
      )}
      <div ref={viewerRef} className="evidence-pdf-viewer__pages" />
    </section>
  );
}
