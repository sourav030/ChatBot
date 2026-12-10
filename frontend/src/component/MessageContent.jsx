import React, { useState } from 'react';
import { CheckIcon, CopyIcon } from './Icons';

function CodeBlock({ language, code }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API may be unavailable in insecure contexts
    }
  };

  return (
    <div className="my-3 overflow-hidden rounded-xl border border-[#2c384b] bg-[#0b111d] text-slate-100">
      <div className="flex items-center justify-between border-b border-[#1e293b] bg-[#131b2b] px-3.5 py-1.5 text-xs text-slate-400">
        <span className="font-mono text-[11px] uppercase tracking-wide">
          {language || 'code'}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[11px] text-slate-300 transition hover:bg-slate-800 hover:text-white"
        >
          {copied ? (
            <>
              <CheckIcon className="h-3 w-3 text-emerald-400" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <CopyIcon className="h-3 w-3" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="overflow-x-auto p-3.5 font-mono text-xs leading-relaxed text-slate-200">
        <code>{code}</code>
      </pre>
    </div>
  );
}

function renderInlineFormatting(text) {
  // Split by inline code, bold, and italic tokens
  const parts = text.split(/(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*)/g);

  return parts.map((part, index) => {
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={index}
          className="rounded-md bg-[#161f2e] px-1.5 py-0.5 font-mono text-[0.85em] text-teal-300"
        >
          {part.slice(1, -1)}
        </code>
      );
    }

    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={index} className="font-semibold text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }

    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={index} className="italic">
          {part.slice(1, -1)}
        </em>
      );
    }

    return <React.Fragment key={index}>{part}</React.Fragment>;
  });
}

function renderTextBlocks(text) {
  const lines = text.split('\n');
  const blocks = [];
  let listItems = [];

  const flushList = (keyPrefix) => {
    if (listItems.length > 0) {
      blocks.push(
        <ul
          key={`${keyPrefix}-list`}
          className="my-2 space-y-1.5 pl-4 text-slate-200"
        >
          {listItems.map((item, idx) => (
            <li key={idx} className="relative pl-3 leading-relaxed">
              <span className="absolute top-2.5 left-0 h-1.5 w-1.5 rounded-full bg-teal-400" />
              {renderInlineFormatting(item)}
            </li>
          ))}
        </ul>
      );
      listItems = [];
    }
  };

  lines.forEach((line, idx) => {
    const trimmed = line.trim();
    if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
      listItems.push(trimmed.slice(2));
    } else {
      flushList(`line-${idx}`);
      if (trimmed.length > 0) {
        blocks.push(
          <p key={`p-${idx}`} className="leading-relaxed [&:not(:first-child)]:mt-2.5">
            {renderInlineFormatting(line)}
          </p>
        );
      }
    }
  });

  flushList('end');
  return blocks;
}

export default function MessageContent({ content }) {
  if (!content) return null;

  const segments = content.split(/(```[\w-]*\n[\s\S]*?```)/g);

  return (
    <div className="text-[14px] leading-relaxed text-slate-100">
      {segments.map((segment, index) => {
        if (segment.startsWith('```') && segment.endsWith('```')) {
          const firstNewline = segment.indexOf('\n');
          const language =
            firstNewline !== -1 ? segment.slice(3, firstNewline).trim() : '';
          const code =
            firstNewline !== -1
              ? segment.slice(firstNewline + 1, -3).trimEnd()
              : segment.slice(3, -3);

          return <CodeBlock key={index} language={language} code={code} />;
        }

        return <React.Fragment key={index}>{renderTextBlocks(segment)}</React.Fragment>;
      })}
    </div>
  );
}
