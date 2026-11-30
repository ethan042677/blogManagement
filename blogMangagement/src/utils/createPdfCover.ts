import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'

GlobalWorkerOptions.workerSrc = workerUrl

export async function createPdfCover(file: File): Promise<Blob> {
    const assets = import.meta.env.DEV ? '/node_modules/pdfjs-dist/' : import.meta.env.BASE_URL + 'pdfjs/'
    const task = getDocument({
        data: new Uint8Array(await file.arrayBuffer()),
        cMapUrl: assets + 'cmaps/',
        standardFontDataUrl: assets + 'standard_fonts/',
        wasmUrl: assets + 'wasm/',
        iccUrl: assets + 'iccs/',
        stopAtErrors: true,
    })
    const canvas = document.createElement('canvas')
    try {
        const pdf = await task.promise
        const page = await pdf.getPage(1)
        const { width, height } = page.getViewport({ scale: 1 })
        const viewport = page.getViewport({ scale: 640 / Math.max(width, height) })
        canvas.width = Math.max(1, Math.round(viewport.width))
        canvas.height = Math.max(1, Math.round(viewport.height))
        await page.render({ canvas, viewport }).promise
        return await new Promise<Blob>((resolve, reject) => {
            canvas.toBlob(blob => blob?.type === 'image/webp'
                ? resolve(blob)
                : reject(new Error('浏览器无法生成 WebP 封面')), 'image/webp', 0.82)
        })
    } finally {
        canvas.width = canvas.height = 0
        await task.destroy()
    }
}
