import { useCallback, useEffect, useRef, useState } from 'react';
import AuthCard from './component/AuthCard';
import ChatComposer from './component/ChatComposer';
import ChatMessage from './component/ChatMessage';
import EmptyState from './component/EmptyState';
import {
  ArrowDownIcon,
  ChatBubbleDotsIcon,
  LogOutIcon,
  PlusIcon,
  TrashIcon,
} from './component/Icons';
import {
  clearStoredAuth,
  createConversation,
  deleteConversation,
  fetchCurrentUser,
  getConversation,
  getStoredAuth,
  listConversations,
  saveStoredAuth,
  streamBotReply,
  uploadPdfFile,
} from './services/chatService';

function createId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export default function App() {
  const [auth, setAuth] = useState(() => getStoredAuth());
  const [authChecking, setAuthChecking] = useState(() => Boolean(getStoredAuth()));
  const [conversations, setConversations] = useState([]);
  const [activeConversationId, setActiveConversationId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [attachments, setAttachments] = useState([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [showScrollButton, setShowScrollButton] = useState(false);

  const abortControllerRef = useRef(null);
  const scrollContainerRef = useRef(null);
  const bottomRef = useRef(null);

  const handleLogout = useCallback(() => {
    abortControllerRef.current?.abort();
    clearStoredAuth();
    setAuth(null);
    setConversations([]);
    setActiveConversationId(null);
    setMessages([]);
    setInput('');
    setAttachments([]);
  }, []);

  const loadUserWorkspace = useCallback(async () => {
    try {
      await fetchCurrentUser();
      const { conversations: list } = await listConversations();

      if (list && list.length > 0) {
        setConversations(list);
        const firstId = list[0].id;
        setActiveConversationId(firstId);
        const { conversation } = await getConversation(firstId);
        setMessages(conversation.messages || []);
      } else {
        const { conversation } = await createConversation('New conversation');
        setConversations([
          {
            id: conversation.id,
            title: conversation.title,
            updatedAt: conversation.updatedAt,
            messageCount: 0,
          },
        ]);
        setActiveConversationId(conversation.id);
        setMessages([]);
      }
    } catch (err) {
      if (err.status === 401) {
        handleLogout();
      }
    } finally {
      setAuthChecking(false);
    }
  }, [handleLogout]);

  useEffect(() => {
    if (auth?.token) {
      loadUserWorkspace();
    } else {
      setAuthChecking(false);
    }
  }, [auth?.token, loadUserWorkspace]);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const scrollToBottom = (behavior = 'smooth') => {
    bottomRef.current?.scrollIntoView({ behavior });
  };

  useEffect(() => {
    if (!showScrollButton) {
      scrollToBottom('auto');
    }
  }, [messages, showScrollButton]);

  const handleScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    setShowScrollButton(distanceFromBottom > 120);
  };

  const handleAuthenticated = (authPayload) => {
    saveStoredAuth(authPayload);
    setAuthChecking(true);
    setAuth(authPayload);
  };

  const syncConversationFromServer = (serverConversation) => {
    if (!serverConversation) return;
    setActiveConversationId(serverConversation.id);
    setMessages(serverConversation.messages || []);
    setConversations((prev) => {
      const summary = {
        id: serverConversation.id,
        title: serverConversation.title,
        updatedAt: serverConversation.updatedAt,
        messageCount: serverConversation.messages?.length || 0,
      };
      const exists = prev.some((c) => c.id === serverConversation.id);
      if (exists) {
        return [summary, ...prev.filter((c) => c.id !== serverConversation.id)];
      }
      return [summary, ...prev];
    });
  };

  const handleSelectConversation = async (id) => {
    if (!id || id === activeConversationId || isGenerating) return;
    setActiveConversationId(id);
    try {
      const { conversation } = await getConversation(id);
      setMessages(conversation.messages || []);
    } catch (err) {
      if (err.status === 401) handleLogout();
    }
  };

  const handleNewConversation = async () => {
    if (isGenerating) abortControllerRef.current?.abort();
    try {
      const { conversation } = await createConversation('New conversation');
      syncConversationFromServer(conversation);
    } catch (err) {
      if (err.status === 401) handleLogout();
    }
  };

  const handleDeleteConversation = async () => {
    if (!activeConversationId || isGenerating) return;
    try {
      await deleteConversation(activeConversationId);
      const remaining = conversations.filter((c) => c.id !== activeConversationId);
      if (remaining.length > 0) {
        setConversations(remaining);
        const nextId = remaining[0].id;
        setActiveConversationId(nextId);
        const { conversation } = await getConversation(nextId);
        setMessages(conversation.messages || []);
      } else {
        const { conversation } = await createConversation('New conversation');
        setConversations([
          {
            id: conversation.id,
            title: conversation.title,
            updatedAt: conversation.updatedAt,
            messageCount: 0,
          },
        ]);
        setActiveConversationId(conversation.id);
        setMessages([]);
      }
    } catch (err) {
      if (err.status === 401) handleLogout();
    }
  };

  const runBotGeneration = async (
    promptText,
    attachedFiles,
    { hasUserPrompt = true, skipUpload = false } = {}
  ) => {
    const botMsgId = createId();
    const botPlaceholder = {
      id: botMsgId,
      role: 'assistant',
      content: '',
      sources: [],
      isStreaming: true,
      createdAt: Date.now(),
      feedback: null,
    };

    setMessages((prev) => [...prev, botPlaceholder]);
    setIsGenerating(true);
    setShowScrollButton(false);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      let targetConversationId = activeConversationId;
      if (!targetConversationId) {
        const { conversation } = await createConversation('New conversation');
        targetConversationId = conversation.id;
        setActiveConversationId(targetConversationId);
      }

      const filesToUpload = skipUpload
        ? []
        : (attachedFiles || []).filter((item) => item?.file instanceof File);

      let uploadedFiles = [];
      if (filesToUpload.length > 0) {
        uploadedFiles = await Promise.all(
          filesToUpload.map((item) =>
            uploadPdfFile(item.file, {
              conversationId: !hasUserPrompt ? targetConversationId : undefined,
              signal: controller.signal,
            })
          )
        );
      }

      if (!hasUserPrompt && uploadedFiles.length > 0) {
        const lastWithConv = [...uploadedFiles].reverse().find((r) => r.conversation);
        if (lastWithConv?.conversation) {
          syncConversationFromServer(lastWithConv.conversation);
          return;
        }

        const summary = uploadedFiles
          .map((res) => {
            const chunksInfo = res.chunksStored ? `${res.chunksStored} chunks indexed` : res.message || 'Uploaded';
            return `**${res.file?.originalName || 'PDF'}** (${chunksInfo})`;
          })
          .join(', ');

        setMessages((prev) =>
          prev.map((m) =>
            m.id === botMsgId
              ? {
                  ...m,
                  content: `PDF uploaded and indexed in your private knowledge base: ${summary}. You can now ask questions about it!`,
                  sources: uploadedFiles.map((res) => ({
                    title: res.file?.originalName || res.file?.filename || 'Uploaded PDF',
                  })),
                  isStreaming: false,
                }
              : m
          )
        );
        return;
      }

      const result = await streamBotReply({
        prompt: promptText,
        conversationId: targetConversationId,
        attachments: attachedFiles,
        signal: controller.signal,
        onToken: (partial) => {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === botMsgId ? { ...m, content: partial } : m
            )
          );
        },
      });

      if (result.conversation) {
        syncConversationFromServer(result.conversation);
      } else {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === botMsgId
              ? {
                  ...m,
                  content: result.content,
                  sources: result.sources,
                  isStreaming: false,
                }
              : m
          )
        );
      }
    } catch (err) {
      if (err.status === 401) {
        handleLogout();
        return;
      }

      if (err.name === 'AbortError') {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === botMsgId
              ? {
                  ...m,
                  content: m.content || '_Generation stopped._',
                  isStreaming: false,
                }
              : m
          )
        );
      } else {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === botMsgId
              ? {
                  ...m,
                  content: `Sorry, could not get a response from the server (${err.message || 'unknown error'}).`,
                  isStreaming: false,
                }
              : m
          )
        );
      }
    } finally {
      abortControllerRef.current = null;
      setIsGenerating(false);
    }
  };

  const handleSend = async (overridePrompt) => {
    if (isGenerating) return;
    const text = (overridePrompt ?? input).trim();
    const files = overridePrompt ? [] : attachments;

    if (!text && files.length === 0) return;

    const userMessage = {
      id: createId(),
      role: 'user',
      content: text || 'Attached document(s) for analysis.',
      attachments: files,
      createdAt: Date.now(),
    };

    setMessages((prev) => [...prev, userMessage]);

    if (!overridePrompt) {
      setInput('');
      setAttachments([]);
    }

    await runBotGeneration(userMessage.content, files, {
      hasUserPrompt: Boolean(text),
    });
  };

  const handleStop = () => {
    abortControllerRef.current?.abort();
  };

  const handleRegenerate = async () => {
    if (isGenerating || messages.length === 0) return;

    const lastUserIndex = [...messages]
      .reverse()
      .findIndex((m) => m.role === 'user');
    if (lastUserIndex === -1) return;

    const userMsgIdx = messages.length - 1 - lastUserIndex;
    const lastUserMsg = messages[userMsgIdx];

    setMessages((prev) => prev.slice(0, userMsgIdx + 1));

    await runBotGeneration(
      lastUserMsg.content,
      lastUserMsg.attachments || [],
      { hasUserPrompt: true, skipUpload: true }
    );
  };

  const handleFeedback = (messageId, value) => {
    setMessages((prev) =>
      prev.map((m) =>
        m.id === messageId
          ? { ...m, feedback: m.feedback === value ? null : value }
          : m
      )
    );
  };

  if (authChecking) {
    return (
      <div className="flex min-h-dvh w-full items-center justify-center bg-[#060b16] text-sm text-slate-400">
        Loading workspace...
      </div>
    );
  }

  if (!auth?.token) {
    return <AuthCard onAuthenticated={handleAuthenticated} />;
  }

  const lastBotIndex = [...messages]
    .reverse()
    .findIndex((m) => m.role === 'assistant');
  const lastBotAbsoluteIdx =
    lastBotIndex === -1 ? -1 : messages.length - 1 - lastBotIndex;

  return (
    <div className="flex min-h-dvh w-full items-center justify-center bg-[#060b16] p-3 text-slate-100 sm:p-6">
      <div className="relative flex h-[min(820px,92dvh)] w-full max-w-[740px] flex-col overflow-hidden rounded-2xl border border-[#1d2739] bg-[#0e1523] shadow-2xl shadow-black/70">
        {/* Card Header */}
        <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-[#1d2739] px-5 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center text-[#00a389]">
              <ChatBubbleDotsIcon className="h-8 w-8" />
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight text-white sm:text-lg">
                RAG AI Chat
              </h1>
              <p className="text-[11px] text-slate-400">
                {auth.user?.name || auth.user?.email}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {conversations.length > 0 && (
              <select
                value={activeConversationId || ''}
                onChange={(e) => handleSelectConversation(e.target.value)}
                disabled={isGenerating}
                className="max-w-[155px] truncate rounded-full border border-[#2b374b] bg-[#161f30] px-3 py-1.5 text-xs text-slate-200 focus:border-[#009680] focus:outline-none sm:max-w-[190px]"
                title="Switch conversation"
                aria-label="Select conversation"
              >
                {conversations.map((conv) => (
                  <option key={conv.id} value={conv.id}>
                    {conv.title}
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={handleNewConversation}
              disabled={isGenerating}
              className="inline-flex items-center gap-1 rounded-full border border-[#2b374b] bg-[#161f30] px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:border-[#009680] hover:text-white disabled:opacity-50"
              title="New conversation"
            >
              <PlusIcon className="h-3.5 w-3.5 text-[#14b8a6]" />
              <span className="hidden sm:inline">New</span>
            </button>

            {activeConversationId && (
              <button
                type="button"
                onClick={handleDeleteConversation}
                disabled={isGenerating}
                className="flex h-8 w-8 items-center justify-center rounded-full text-slate-400 transition hover:bg-[#1a2334] hover:text-rose-400 disabled:opacity-50"
                title="Delete current conversation"
                aria-label="Delete conversation"
              >
                <TrashIcon className="h-3.5 w-3.5" />
              </button>
            )}

            <button
              type="button"
              onClick={handleLogout}
              className="flex h-8 w-8 items-center justify-center rounded-full text-slate-400 transition hover:bg-[#1a2334] hover:text-white"
              title="Sign out"
              aria-label="Sign out"
            >
              <LogOutIcon className="h-3.5 w-3.5" />
            </button>
          </div>
        </header>

        {/* Messages Viewport */}
        <div
          ref={scrollContainerRef}
          onScroll={handleScroll}
          className="chat-scroll relative flex-1 overflow-y-auto"
        >
          {messages.length === 0 ? (
            <EmptyState onSelectPrompt={(prompt) => handleSend(prompt)} />
          ) : (
            <div className="flex flex-col gap-4 px-6 py-5">
              {messages.map((msg, idx) => (
                <ChatMessage
                  key={msg.id}
                  message={msg}
                  isLastBot={idx === lastBotAbsoluteIdx}
                  isGenerating={isGenerating}
                  onRegenerate={handleRegenerate}
                  onFeedback={handleFeedback}
                />
              ))}
              <div ref={bottomRef} className="h-1" />
            </div>
          )}
        </div>

        {/* Scroll to bottom floating button */}
        {showScrollButton && messages.length > 0 && (
          <div className="pointer-events-none absolute right-0 bottom-22 left-0 z-10 flex justify-center">
            <button
              type="button"
              onClick={() => {
                setShowScrollButton(false);
                scrollToBottom('smooth');
              }}
              className="pointer-events-auto flex h-8 w-8 items-center justify-center rounded-full border border-[#2f3b4f] bg-[#1a2232] text-slate-300 shadow-md transition hover:border-[#009680] hover:text-white"
              title="Scroll to bottom"
              aria-label="Scroll to bottom"
            >
              <ArrowDownIcon className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Composer */}
        <ChatComposer
          input={input}
          onChange={setInput}
          attachments={attachments}
          onAddFiles={(newFiles) =>
            setAttachments((prev) => [...prev, ...newFiles])
          }
          onRemoveFile={(index) =>
            setAttachments((prev) => prev.filter((_, idx) => idx !== index))
          }
          onSubmit={() => handleSend()}
          onStop={handleStop}
          isGenerating={isGenerating}
        />
      </div>
    </div>
  );
}
