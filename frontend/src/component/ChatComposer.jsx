import { useEffect, useRef } from 'react';
import {
  CloseIcon,
  FileTextIcon,
  PaperclipIcon,
  SendIcon,
  StopIcon,
} from './Icons';

export default function ChatComposer({
  input,
  onChange,
  attachments,
  onAddFiles,
  onRemoveFile,
  onSubmit,
  onStop,
  isGenerating,
}) {
  const textareaRef = useRef(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 128)}px`;
  }, [input]);

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (!isGenerating && (input.trim() || attachments.length > 0)) {
        onSubmit();
      }
    }
  };

  const handleFileChange = (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length > 0) {
      onAddFiles(
        files.map((file) => ({
          name: file.name,
          size: file.size,
          type: file.type,
          file,
        }))
      );
    }
    e.target.value = '';
  };

  const canSend = (input.trim().length > 0 || attachments.length > 0) && !isGenerating;

  return (
    <div className="shrink-0 border-t border-[#1d2739] bg-[#0e1523] px-5 py-4">
      {/* Attached Files Preview */}
      {attachments.length > 0 && (
        <div className="mb-2.5 flex flex-wrap gap-1.5 px-1">
          {attachments.map((file, idx) => (
            <span
              key={`${file.name}-${idx}`}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#303b4e] bg-[#1c2433] px-3 py-1 text-xs font-medium text-slate-200"
            >
              <FileTextIcon className="h-3.5 w-3.5 text-[#14b8a6]" />
              <span className="max-w-[160px] truncate">{file.name}</span>
              <button
                type="button"
                onClick={() => onRemoveFile(idx)}
                className="rounded-full p-0.5 text-slate-400 hover:bg-slate-700 hover:text-white"
                aria-label={`Remove ${file.name}`}
              >
                <CloseIcon className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      )}

      <div className="flex items-center gap-3">
        <div className="flex flex-1 items-center rounded-[24px] border border-[#2f3b4f] bg-[#252f3f] px-4 py-1.5 transition focus-within:border-[#009680]">
          <textarea
            ref={textareaRef}
            rows={1}
            value={input}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Type your message..."
            className="chat-scroll max-h-32 min-h-[24px] flex-1 resize-none bg-transparent py-1.5 text-[14px] leading-snug text-slate-100 placeholder-slate-400 focus:outline-none"
          />

          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".pdf,application/pdf"
            onChange={handleFileChange}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isGenerating}
            className="ml-2 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-700/60 hover:text-slate-200 disabled:opacity-40"
            title="Attach document"
            aria-label="Attach document"
          >
            <PaperclipIcon className="h-4 w-4" />
          </button>
        </div>

        {isGenerating ? (
          <button
            type="button"
            onClick={onStop}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-rose-600 text-white shadow-sm transition hover:bg-rose-500 active:scale-95"
            title="Stop generating"
            aria-label="Stop generating"
          >
            <StopIcon className="h-4 w-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onSubmit}
            disabled={!canSend}
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white transition ${
              canSend
                ? 'bg-[#008f7a] shadow-sm hover:bg-[#00a38b] active:scale-95'
                : 'cursor-default bg-[#006959] text-white/80'
            }`}
            title="Send message"
            aria-label="Send message"
          >
            <SendIcon className="h-4 w-4 -translate-x-0.5 translate-y-0.5" />
          </button>
        )}
      </div>
    </div>
  );
}
