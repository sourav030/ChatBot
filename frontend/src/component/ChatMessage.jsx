import { useState } from 'react';
import {
  CheckIcon,
  CopyIcon,
  FileTextIcon,
  RefreshIcon,
  ThumbDownIcon,
  ThumbUpIcon,
} from './Icons';
import MessageContent from './MessageContent';

export default function ChatMessage({
  message,
  isLastBot,
  isGenerating,
  onRegenerate,
  onFeedback,
}) {
  const [copied, setCopied] = useState(false);
  const isUser = message.role === 'user';
  const isThinking =
    !isUser && message.isStreaming && (!message.content || message.content.length === 0);

  const handleCopy = async () => {
    if (!message.content) return;
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  if (isUser) {
    return (
      <div className="animate-message-in group flex flex-col items-end">
        <span className="mb-1 mr-1 text-[11px] font-medium text-[#14b8a6]">
          You
        </span>

        {message.attachments && message.attachments.length > 0 && (
          <div className="mb-1.5 flex max-w-[80%] flex-wrap justify-end gap-1.5">
            {message.attachments.map((file, idx) => (
              <span
                key={`${file.name}-${idx}`}
                className="inline-flex items-center gap-1.5 rounded-full border border-teal-500/30 bg-teal-500/10 px-2.5 py-1 text-xs font-medium text-teal-300"
              >
                <FileTextIcon className="h-3.5 w-3.5" />
                <span className="max-w-[160px] truncate">{file.name}</span>
              </span>
            ))}
          </div>
        )}

        <div className="max-w-[80%] rounded-[22px] bg-[#008f7a] px-4 py-2 text-[14px] leading-relaxed text-white shadow-sm sm:max-w-[75%]">
          <p className="whitespace-pre-wrap break-words">{message.content}</p>
        </div>

        <div className="mt-1 flex items-center gap-2 px-1 opacity-0 transition-opacity group-hover:opacity-100">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-slate-300"
            title="Copy message"
          >
            {copied ? (
              <CheckIcon className="h-3 w-3 text-emerald-400" />
            ) : (
              <CopyIcon className="h-3 w-3" />
            )}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="animate-message-in group flex flex-col items-start">
      <span className="mb-1 ml-1 text-[11px] font-medium text-slate-400">
        RAG Assistant
      </span>

      <div className="max-w-[85%] rounded-[22px] bg-[#252f3f] px-4 py-2.5 text-slate-100 shadow-sm sm:max-w-[80%]">
        {isThinking ? (
          <div className="flex items-center gap-2 py-0.5 text-sm text-slate-300">
            <span className="inline-flex items-center gap-1">
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-teal-400 [animation-delay:-0.3s]" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-teal-400 [animation-delay:-0.15s]" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-teal-400" />
            </span>
            <span className="text-xs text-slate-400">Thinking...</span>
          </div>
        ) : (
          <div className="break-words">
            <MessageContent content={message.content} />
            {message.isStreaming && (
              <span className="ml-1 inline-block h-4 w-1.5 animate-pulse rounded-xs bg-teal-400 align-middle" />
            )}
          </div>
        )}

        {/* Sources / Citations */}
        {!message.isStreaming && message.sources && message.sources.length > 0 && (
          <div className="mt-3 border-t border-slate-700/60 pt-2">
            <p className="mb-1.5 text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
              Sources
            </p>
            <div className="flex flex-wrap gap-1.5">
              {message.sources.map((src, idx) => (
                <span
                  key={`${src.title}-${idx}`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-[#1a2230] px-2 py-1 text-[11px] text-slate-300"
                >
                  <FileTextIcon className="h-3 w-3 text-teal-400" />
                  <span className="font-medium">{src.title}</span>
                  {src.score && (
                    <span className="rounded bg-slate-700/70 px-1 py-0.2 text-[10px] text-slate-400">
                      {src.score}
                    </span>
                  )}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Subtle hover actions */}
      {!message.isStreaming && message.content && (
        <div className="mt-1 flex items-center gap-1 px-1 opacity-0 transition-opacity group-hover:opacity-100">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] text-slate-400 transition hover:bg-slate-800 hover:text-slate-200"
            title="Copy response"
          >
            {copied ? (
              <>
                <CheckIcon className="h-3 w-3 text-emerald-400" />
                <span className="text-emerald-400">Copied</span>
              </>
            ) : (
              <>
                <CopyIcon className="h-3 w-3" />
                <span>Copy</span>
              </>
            )}
          </button>

          {isLastBot && !isGenerating && (
            <button
              type="button"
              onClick={onRegenerate}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] text-slate-400 transition hover:bg-slate-800 hover:text-slate-200"
              title="Regenerate response"
            >
              <RefreshIcon className="h-3 w-3" />
              <span>Regenerate</span>
            </button>
          )}

          <div className="ml-0.5 flex items-center gap-0.5 border-l border-slate-800 pl-1">
            <button
              type="button"
              onClick={() => onFeedback(message.id, 'up')}
              className={`rounded-lg p-1 transition ${
                message.feedback === 'up'
                  ? 'bg-emerald-500/15 text-emerald-400'
                  : 'text-slate-500 hover:bg-slate-800 hover:text-slate-200'
              }`}
              title="Helpful"
              aria-label="Thumbs up"
            >
              <ThumbUpIcon className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={() => onFeedback(message.id, 'down')}
              className={`rounded-lg p-1 transition ${
                message.feedback === 'down'
                  ? 'bg-rose-500/15 text-rose-400'
                  : 'text-slate-500 hover:bg-slate-800 hover:text-slate-200'
              }`}
              title="Not helpful"
              aria-label="Thumbs down"
            >
              <ThumbDownIcon className="h-3 w-3" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
