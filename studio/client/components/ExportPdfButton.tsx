import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Download, FileText, Loader2, Mail, Paperclip } from 'lucide-react';

export type PdfExportVariant =
  | 'full'
  | 'resume-with-attachments'
  | 'resume-only'
  | 'cover-letter-only';

interface ExportPdfButtonProps {
  disabled: boolean;
  exporting: boolean;
  hasCoverLetter: boolean;
  resumeAttachmentCount: number;
  fullAttachmentCount: number;
  onExport: (variant: PdfExportVariant) => void;
}

export function ExportPdfButton({
  disabled,
  exporting,
  hasCoverLetter,
  resumeAttachmentCount,
  fullAttachmentCount,
  onExport,
}: ExportPdfButtonProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const isDisabled = disabled || exporting;

  useEffect(() => {
    if (!menuOpen) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  useEffect(() => {
    if (isDisabled) setMenuOpen(false);
  }, [isDisabled]);

  const handleSelect = (variant: PdfExportVariant) => {
    setMenuOpen(false);
    onExport(variant);
  };

  const fullParts: string[] = [];
  if (hasCoverLetter) fullParts.push('Cover letter');
  fullParts.push('Resume');
  if (fullAttachmentCount > 0) {
    fullParts.push(
      `${fullAttachmentCount} ${fullAttachmentCount === 1 ? 'attachment' : 'attachments'}`
    );
  }
  const fullSummary = fullParts.join(' + ');

  return (
    <div ref={containerRef} className="relative inline-flex">
      <div className="inline-flex items-stretch rounded-md shadow-xs">
        <button
          type="button"
          onClick={() => handleSelect('full')}
          disabled={isDisabled}
          title={`Export full PDF (${fullSummary})`}
          className="h-8 pl-3 pr-2.5 inline-flex items-center gap-1.5 rounded-l-md bg-sky-700 hover:bg-sky-800 active:bg-sky-900 text-white text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
        >
          {exporting ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Download className="w-3.5 h-3.5" />
          )}
          <span>Export PDF</span>
        </button>

        <button
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          disabled={isDisabled}
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          aria-label="More PDF export options"
          title="More PDF export options"
          className="h-8 px-2 inline-flex items-center justify-center rounded-r-md border-l border-sky-600/80 bg-sky-700 hover:bg-sky-800 active:bg-sky-900 text-white transition-colors disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
        >
          <ChevronDown
            className={`w-3.5 h-3.5 transition-transform duration-150 ${
              menuOpen ? 'rotate-180' : ''
            }`}
          />
        </button>
      </div>

      {menuOpen && (
        <div
          role="menu"
          aria-label="PDF export options"
          className="absolute right-0 top-full mt-1.5 w-64 rounded-lg border border-stone-200 bg-white py-1 shadow-lg z-50"
        >
          <div className="px-3 py-1.5 border-b border-stone-100">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-stone-400">
              Export individually
            </div>
            <div className="text-[11px] text-stone-500 mt-0.5 truncate" title={fullSummary}>
              Main button: {fullSummary}
            </div>
          </div>

          <div className="py-1">
            <button
              type="button"
              role="menuitem"
              onClick={() => handleSelect('resume-with-attachments')}
              className="w-full px-3 py-2 text-left flex items-start gap-2.5 hover:bg-stone-50 active:bg-stone-100 transition-colors cursor-pointer"
            >
              <Paperclip className="w-3.5 h-3.5 text-sky-700 mt-0.5 shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-medium text-stone-800">
                  Resume (with attachments)
                </div>
                <div className="text-[11px] text-stone-500">
                  {resumeAttachmentCount > 0
                    ? `Resume + ${resumeAttachmentCount} attached ${
                        resumeAttachmentCount === 1 ? 'letter' : 'letters'
                      }`
                    : 'No recommendation letters attached'}
                </div>
              </div>
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => handleSelect('resume-only')}
              className="w-full px-3 py-2 text-left flex items-start gap-2.5 hover:bg-stone-50 active:bg-stone-100 transition-colors cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5 text-stone-500 mt-0.5 shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-medium text-stone-800">
                  Resume (without attachments)
                </div>
                <div className="text-[11px] text-stone-500">Resume pages only</div>
              </div>
            </button>

            <div className="my-1 border-t border-stone-100" />

            <button
              type="button"
              role="menuitem"
              disabled={!hasCoverLetter}
              onClick={() => handleSelect('cover-letter-only')}
              className="w-full px-3 py-2 text-left flex items-start gap-2.5 hover:bg-stone-50 active:bg-stone-100 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed disabled:hover:bg-transparent"
            >
              <Mail className="w-3.5 h-3.5 text-stone-500 mt-0.5 shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-medium text-stone-800">Cover Letter</div>
                <div className="text-[11px] text-stone-500">
                  {hasCoverLetter ? 'Cover letter only' : 'No cover letter content'}
                </div>
              </div>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
