import { SUGGESTED_PROMPTS } from '../services/chatService';
import { ChatBubbleDotsIcon } from './Icons';

export default function EmptyState({ onSelectPrompt }) {
  return (
    <div className="flex h-full flex-col items-center justify-center px-6 py-10 text-center">
      <div className="mb-3 text-[#00a389]">
        <ChatBubbleDotsIcon className="h-10 w-10" />
      </div>

      <h2 className="text-lg font-semibold text-white">
        Start a conversation
      </h2>
      <p className="mt-1 max-w-sm text-xs leading-relaxed text-slate-400">
        Ask a question or pick a suggestion below to query your RAG assistant.
      </p>

      <div className="mt-6 flex max-w-lg flex-wrap justify-center gap-2">
        {SUGGESTED_PROMPTS.map((item) => (
          <button
            key={item.title}
            type="button"
            onClick={() => onSelectPrompt(item.prompt)}
            className="rounded-full border border-[#2b374b] bg-[#192233] px-3.5 py-1.5 text-xs font-medium text-slate-300 transition hover:border-[#009680] hover:bg-[#1f2b3f] hover:text-white"
          >
            {item.title}
          </button>
        ))}
      </div>
    </div>
  );
}
