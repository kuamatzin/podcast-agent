'use client';

import { useState, useCallback, useRef } from 'react';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  isStreaming?: boolean;
  audioUrls?: string[];
  isAudioLoading?: boolean;
  anachronism?: {
    detected: boolean;
    type: string;
    entity: string;
    educationalNote: string;
  };
}

interface UseChatOptions {
  sessionId: string;
  audioEnabled?: boolean;
  onAudioUrl?: (url: string) => void;
}

export function useChat({ sessionId, audioEnabled, onAudioUrl }: UseChatOptions) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const messageIdRef = useRef(0);

  const nextId = () => `msg-${++messageIdRef.current}`;

  const sendMessage = useCallback(
    async (content: string | null) => {
      setError(null);
      setIsStreaming(true);

      // Add user message to the list (if not intro)
      if (content !== null) {
        setMessages((prev) => [
          ...prev,
          { id: nextId(), role: 'user', content },
        ]);
      }

      // Add placeholder for assistant response
      const assistantId = nextId();
      setMessages((prev) => [
        ...prev,
        { id: assistantId, role: 'assistant', content: '', isStreaming: true },
      ]);

      try {
        abortControllerRef.current = new AbortController();
        const res = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sessionId, message: content, audioEnabled }),
          signal: abortControllerRef.current.signal,
        });

        if (!res.ok) {
          const err = await res.json();
          throw new Error(err.error || 'Error en la respuesta');
        }

        const reader = res.body!.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() || '';

          let currentEvent = '';
          for (const line of lines) {
            if (line.startsWith('event: ')) {
              currentEvent = line.slice(7);
            } else if (line.startsWith('data: ') && currentEvent) {
              const data = JSON.parse(line.slice(6));

              switch (currentEvent) {
                case 'text':
                  setMessages((prev) =>
                    prev.map((m) =>
                      m.id === assistantId
                        ? { ...m, content: m.content + data.content }
                        : m
                    )
                  );
                  break;
                case 'anachronism':
                  setMessages((prev) =>
                    prev.map((m) =>
                      m.id === assistantId
                        ? { ...m, anachronism: data }
                        : m
                    )
                  );
                  break;
                case 'done':
                  setMessages((prev) =>
                    prev.map((m) =>
                      m.id === assistantId
                        ? { ...m, isStreaming: false, isAudioLoading: audioEnabled }
                        : m
                    )
                  );
                  break;
                case 'audio':
                  setMessages((prev) =>
                    prev.map((m) =>
                      m.id === assistantId
                        ? { ...m, audioUrls: [...(m.audioUrls || []), data.url] }
                        : m
                    )
                  );
                  onAudioUrl?.(data.url);
                  break;
                case 'stream_end':
                  setMessages((prev) =>
                    prev.map((m) =>
                      m.id === assistantId
                        ? { ...m, isAudioLoading: false }
                        : m
                    )
                  );
                  break;
                case 'error':
                  setError(data.message);
                  break;
              }
              currentEvent = '';
            }
          }
        }
      } catch (err) {
        if (err instanceof Error && err.name !== 'AbortError') {
          setError(err.message);
        }
      } finally {
        setIsStreaming(false);
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId ? { ...m, isStreaming: false } : m
          )
        );
      }
    },
    [sessionId, audioEnabled, onAudioUrl]
  );

  const stopStreaming = useCallback(() => {
    abortControllerRef.current?.abort();
  }, []);

  return { messages, isStreaming, error, sendMessage, stopStreaming, setMessages };
}
