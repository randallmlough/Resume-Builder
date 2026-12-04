import { describe, expect, it, vi } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import type { RecommendationLetterRecord } from '@shared/schema';
import { mergePdfsWithAttachments } from './mergePdf';

async function createSamplePdf(pageSizes: Array<[number, number]>): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  for (const [w, h] of pageSizes) {
    doc.addPage([w, h]);
  }
  return doc.save();
}

describe('mergePdfsWithAttachments', () => {
  it('returns the single PDF unchanged when there are no attachments', async () => {
    const resumePdf = await createSamplePdf([
      [612, 792],
      [612, 792],
    ]);
    const merged = await mergePdfsWithAttachments([resumePdf], []);
    expect(merged).toBe(resumePdf);
  });

  it('merges cover letter and resume PDFs in order followed by PDF attachments', async () => {
    const coverLetterPdf = await createSamplePdf([[600, 780]]);
    const resumePdf = await createSamplePdf([
      [612, 792],
      [612, 792],
    ]);
    const recPdf = await createSamplePdf([[595, 842]]);

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      arrayBuffer: async () => recPdf.buffer.slice(recPdf.byteOffset, recPdf.byteOffset + recPdf.byteLength),
    });
    vi.stubGlobal('fetch', fetchMock);

    try {
      const attachment: RecommendationLetterRecord = {
        id: 'rec-1',
        title: 'Manager Recommendation',
        authorName: 'Jane Doe',
        authorTitle: 'VP Engineering',
        originalFilename: 'rec.pdf',
        mimeType: 'application/pdf',
        sizeBytes: recPdf.byteLength,
        pageCount: 1,
        fileUrl: '/api/recommendations/rec-1/file',
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-01T00:00:00Z',
      };

      const mergedBytes = await mergePdfsWithAttachments([coverLetterPdf, resumePdf], [attachment]);
      const mergedDoc = await PDFDocument.load(mergedBytes);

      expect(mergedDoc.getPageCount()).toBe(4);
      expect(mergedDoc.getPage(0).getSize()).toEqual({ width: 600, height: 780 });
      expect(mergedDoc.getPage(1).getSize()).toEqual({ width: 612, height: 792 });
      expect(mergedDoc.getPage(2).getSize()).toEqual({ width: 612, height: 792 });
      expect(mergedDoc.getPage(3).getSize()).toEqual({ width: 595, height: 842 });
      expect(fetchMock).toHaveBeenCalledWith('/api/recommendations/rec-1/file');
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
