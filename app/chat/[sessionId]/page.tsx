'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { useParams } from 'next/navigation';
import { useChat } from '@/hooks/useChat';
import { useAudio } from '@/hooks/useAudio';
import ChatMessage from '@/components/ChatMessage';
import ChatInput from '@/components/ChatInput';

interface SessionData {
  id: string;
  character: {
    id: string;
    display_name: string;
    birth_year: number;
    death_year: number;
    category: string;
  };
  turns: Array<{
    turn: number;
    speaker: string;
    text: string;
    timestamp: string;
  }>;
  status: string;
}

export default function ChatPage() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const audio = useAudio();
  const [activeAudioMsgId, setActiveAudioMsgId] = useState<string | null>(null);
  const latestAssistantIdRef = useRef<string | null>(null);

  const onAudioUrl = useCallback((url: string) => {
    audio.enqueue(url);
  }, [audio.enqueue]);

  const { messages, isStreaming, error, sendMessage, setMessages } = useChat({
    sessionId,
    audioEnabled: audio.enabled,
    onAudioUrl,
  });

  const [session, setSession] = useState<SessionData | null>(null);
  const [loading, setLoading] = useState(true);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const introSentRef = useRef(false);

  // Track the latest assistant message id for audio state
  useEffect(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].role === 'assistant') {
        latestAssistantIdRef.current = messages[i].id;
        break;
      }
    }
  }, [messages]);

  // Reset audio when a new message starts streaming
  const prevStreamingRef = useRef(false);
  useEffect(() => {
    if (isStreaming && !prevStreamingRef.current) {
      audio.reset();
      setActiveAudioMsgId(null);
    }
    prevStreamingRef.current = isStreaming;
  }, [isStreaming, audio.reset]);

  // Auto-set active audio msg when audio urls arrive
  useEffect(() => {
    if (latestAssistantIdRef.current && !activeAudioMsgId) {
      const latestMsg = messages.find((m) => m.id === latestAssistantIdRef.current);
      if (latestMsg?.audioUrls && latestMsg.audioUrls.length > 0) {
        setActiveAudioMsgId(latestMsg.id);
      }
    }
  }, [messages, activeAudioMsgId]);

  // Load session data
  useEffect(() => {
    fetch(`/api/sessions/${sessionId}`)
      .then((res) => res.json())
      .then((data) => {
        setSession(data);
        // Load existing turns as messages
        if (data.turns && data.turns.length > 0) {
          const existingMessages = data.turns.map((t: SessionData['turns'][0], i: number) => ({
            id: `existing-${i}`,
            role: t.speaker === 'user' ? 'user' as const : 'assistant' as const,
            content: t.text,
          }));
          setMessages(existingMessages);
        }
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [sessionId, setMessages]);

  // Start conversation (generate intro) when session loads with no turns
  useEffect(() => {
    if (session && !loading && messages.length === 0 && !introSentRef.current) {
      introSentRef.current = true;
      sendMessage(null);
    }
  }, [session, loading, messages.length, sendMessage]);

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  if (loading) {
    return (
      <div className="flex h-[70vh] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-accent border-t-transparent" />
      </div>
    );
  }

  if (!session) {
    return (
      <div className="py-16 text-center text-text-muted">
        Sesión no encontrada.
      </div>
    );
  }

  const characterName = session.character.display_name;
  const period = `${session.character.birth_year}–${session.character.death_year}`;

  return (
    <div className="flex h-[calc(100vh-8rem)] flex-col">
      {/* Header */}
      <div className="mb-4 flex items-center justify-between border-b border-border pb-4">
        <div>
          <h1 className="text-lg font-semibold text-text-primary">{characterName}</h1>
          <p className="text-xs text-text-muted">{period}</p>
        </div>
        <button
          type="button"
          onClick={audio.toggleEnabled}
          className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs transition-colors ${
            audio.enabled
              ? 'bg-accent/15 text-accent hover:bg-accent/25'
              : 'bg-surface text-text-muted hover:bg-surface-hover'
          }`}
          title={audio.enabled ? 'Desactivar audio' : 'Activar audio'}
        >
          {audio.enabled ? (
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M19.114 5.636a9 9 0 010 12.728M16.463 8.288a5.25 5.25 0 010 7.424M6.75 8.25l4.72-4.72a.75.75 0 011.28.53v15.88a.75.75 0 01-1.28.53l-4.72-4.72H4.51c-.88 0-1.704-.507-1.938-1.354A9.01 9.01 0 012.25 12c0-.83.112-1.633.322-2.396C2.806 8.756 3.63 8.25 4.51 8.25H6.75z" />
            </svg>
          ) : (
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M17.25 9.75L19.5 12m0 0l2.25 2.25M19.5 12l2.25-2.25M19.5 12l-2.25 2.25m-10.5-6l4.72-4.72a.75.75 0 011.28.531V19.94a.75.75 0 01-1.28.53l-4.72-4.72H4.51c-.88 0-1.704-.507-1.938-1.354A9.01 9.01 0 012.25 12c0-.83.112-1.633.322-2.396C2.806 8.756 3.63 8.25 4.51 8.25H6.75z" />
            </svg>
          )}
          <span>{audio.enabled ? 'Audio' : 'Silencio'}</span>
        </button>
      </div>

      {/* Messages area */}
      <div className="flex-1 overflow-y-auto px-1">
        {messages.map((msg) => (
          <ChatMessage
            key={msg.id}
            role={msg.role}
            content={msg.content}
            characterName={msg.role === 'assistant' ? characterName : undefined}
            isStreaming={msg.isStreaming}
            audioUrls={msg.audioUrls}
            isAudioLoading={msg.isAudioLoading}
            audioState={activeAudioMsgId === msg.id ? audio.state : undefined}
            onAudioToggle={() => {
              setActiveAudioMsgId(msg.id);
              audio.toggle();
            }}
            anachronism={msg.anachronism}
          />
        ))}
        <div ref={messagesEndRef} />
      </div>

      {/* Error banner */}
      {error && (
        <div className="mb-3 rounded-lg border border-danger/30 bg-danger/10 px-4 py-2 text-sm text-danger">
          {error}
        </div>
      )}

      {/* Input */}
      <div className="mt-3 border-t border-border pt-3">
        <ChatInput onSend={sendMessage} disabled={isStreaming} />
      </div>
    </div>
  );
}
