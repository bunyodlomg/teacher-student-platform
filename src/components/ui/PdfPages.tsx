"use client";

import { Loader2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";

/**
 * PDF'ni pdf.js orqali sahifama-sahifa <canvas> ga chizadi.
 *
 * NEGA: iPhone/iPad Safari'da (va Android Chrome'da) <iframe> ichidagi PDF
 * faqat birinchi sahifani rasm sifatida ko'rsatadi yoki umuman ko'rsatmaydi —
 * aylantirib bo'lmaydi. Shu sabab mobil qurilmalarda PDF'ni o'zimiz chizamiz.
 *
 * `legacy` build + v3 — eski iOS (14+) ham ishlashi uchun (v4 iOS 17.4+ talab qiladi).
 * Worker `public/pdfjs/pdf.worker.min.js` dan yuklanadi.
 */
export function PdfPages({ src, title }: { src: string; title: string }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [pages, setPages] = useState(0);

  useEffect(() => {
    let cancelled = false;
    let doc: { destroy: () => Promise<void> } | null = null;
    const wrap = wrapRef.current;
    if (!wrap) return;
    wrap.innerHTML = "";
    setState("loading");

    (async () => {
      try {
        const pdfjs = await import("pdfjs-dist/legacy/build/pdf");
        pdfjs.GlobalWorkerOptions.workerSrc = "/pdfjs/pdf.worker.min.js";
        const task = pdfjs.getDocument({ url: src, withCredentials: true });
        const pdf = await task.promise;
        doc = pdf;
        if (cancelled) return;
        setPages(pdf.numPages);
        setState("ready");

        // Retina ekranlarda tiniq bo'lsin, lekin xotira tejalsin (iOS canvas limiti).
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const width = Math.max(wrap.clientWidth - 16, 200);

        for (let i = 1; i <= pdf.numPages; i++) {
          if (cancelled) return;
          const page = await pdf.getPage(i);
          const base = page.getViewport({ scale: 1 });
          const scale = width / base.width;
          const viewport = page.getViewport({ scale: scale * dpr });

          const canvas = document.createElement("canvas");
          canvas.width = Math.floor(viewport.width);
          canvas.height = Math.floor(viewport.height);
          canvas.style.width = `${Math.floor(viewport.width / dpr)}px`;
          canvas.style.height = `${Math.floor(viewport.height / dpr)}px`;
          canvas.className = "mx-auto mb-3 block rounded-md bg-white shadow-soft";
          canvas.setAttribute("aria-label", `${title} — ${i}-sahifa`);
          canvas.oncontextmenu = (e) => e.preventDefault();
          wrap.appendChild(canvas);

          const ctx = canvas.getContext("2d");
          if (!ctx) continue;
          await page.render({ canvasContext: ctx, viewport }).promise;
          page.cleanup();
        }
      } catch {
        if (!cancelled) setState("error");
      }
    })();

    return () => {
      cancelled = true;
      void doc?.destroy();
    };
  }, [src, title]);

  return (
    <div
      className="h-full w-full overflow-y-auto overscroll-contain bg-bg/40 p-2"
      style={{ WebkitOverflowScrolling: "touch" }}
    >
      {state === "loading" && (
        <div className="grid h-full place-items-center p-6 text-center">
          <div>
            <Loader2 className="mx-auto h-7 w-7 animate-spin text-accent" />
            <p className="mt-3 text-[13px] text-muted">Hujjat ochilmoqda…</p>
          </div>
        </div>
      )}
      {state === "error" && (
        <div className="grid h-full place-items-center p-6 text-center">
          <p className="text-[13px] text-muted">
            Hujjatni ochib bo&apos;lmadi. Internet aloqasini tekshirib, qayta urinib ko&apos;ring.
          </p>
        </div>
      )}
      {state === "ready" && pages > 1 && (
        <p className="mb-2 text-center text-[11px] text-faint">{pages} sahifa</p>
      )}
      <div ref={wrapRef} />
    </div>
  );
}
