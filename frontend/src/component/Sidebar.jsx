import {
  BotIcon,
  CloseIcon,
  MessageSquareIcon,
  PlusIcon,
  TrashIcon,
} from './Icons';

export default function Sidebar({
  conversations,
  activeId,
  isOpen,
  onCloseMobile,
  onSelectChat,
  onNewChat,
  onDeleteChat,
}) {
  return (
    <>
      {/* Mobile backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-950/50 backdrop-blur-xs lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-72 shrink-0 flex-col border-r border-slate-200 bg-slate-50/95 backdrop-blur-md transition-all duration-200 ease-out dark:border-slate-800/80 dark:bg-slate-950/95 lg:static lg:z-auto ${
          isOpen
            ? 'translate-x-0 lg:w-72'
            : '-translate-x-full lg:w-0 lg:overflow-hidden lg:border-r-0'
        }`}
      >
        {/* Brand + New Chat */}
        <div className="flex items-center justify-between gap-2 px-4 pt-4 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-sm shadow-indigo-500/25">
              <BotIcon className="h-4.5 w-4.5" />
            </div>
            <div>
              <p className="text-sm font-semibold tracking-tight text-slate-900 dark:text-slate-100">
                Aura RAG
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Knowledge Assistant
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onCloseMobile}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200/70 hover:text-slate-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200 lg:hidden"
            aria-label="Close sidebar"
          >
            <CloseIcon className="h-4 w-4" />
          </button>
        </div>

        <div className="px-3 pb-3">
          <button
            type="button"
            onClick={onNewChat}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-3.5 py-2.5 text-sm font-medium text-white shadow-xs transition hover:bg-slate-800 active:scale-[0.99] dark:bg-indigo-600 dark:hover:bg-indigo-500"
          >
            <PlusIcon className="h-4 w-4" />
            <span>New chat</span>
          </button>
        </div>

        {/* Conversation List */}
        <div className="chat-scroll flex-1 overflow-y-auto px-2.5 py-1">
          <p className="px-2.5 pb-1.5 text-[11px] font-semibold tracking-wider text-slate-400 uppercase dark:text-slate-500">
            Recent Chats
          </p>

          <div className="space-y-1">
            {conversations.map((chat) => {
              const isActive = chat.id === activeId;
              return (
                <div
                  key={chat.id}
                  className={`group flex items-center gap-2 rounded-xl px-2.5 py-2 text-sm transition ${
                    isActive
                      ? 'bg-white text-slate-900 shadow-xs ring-1 ring-slate-200/80 dark:bg-slate-900 dark:text-slate-100 dark:ring-slate-800'
                      : 'text-slate-600 hover:bg-slate-200/60 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-900/70 dark:hover:text-slate-200'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectChat(chat.id)}
                    className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                  >
                    <MessageSquareIcon
                      className={`h-4 w-4 shrink-0 ${
                        isActive
                          ? 'text-indigo-600 dark:text-indigo-400'
                          : 'text-slate-400 dark:text-slate-500'
                      }`}
                    />
                    <span className="truncate font-medium">{chat.title}</span>
                  </button>

                  {conversations.length > 1 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteChat(chat.id);
                      }}
                      className="rounded-lg p-1 text-slate-400 opacity-0 transition group-hover:opacity-100 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10 dark:hover:text-rose-400"
                      title="Delete chat"
                      aria-label={`Delete ${chat.title}`}
                    >
                      <TrashIcon className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer Status Card */}
        <div className="border-t border-slate-200/80 p-3 dark:border-slate-800/80">
          <div className="rounded-xl border border-slate-200/80 bg-white/80 p-3 dark:border-slate-800 dark:bg-slate-900/60">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                RAG Pipeline
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                Preview
              </span>
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
              Simulated streaming active. Connect your API in{' '}
              <code className="rounded bg-slate-100 px-1 py-0.5 text-[10px] dark:bg-slate-800">
                chatService.js
              </code>
              .
            </p>
          </div>
        </div>
      </aside>
    </>
  );
}
