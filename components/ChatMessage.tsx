import type { AudioState } from '@/hooks/useAudio';

interface ChatMessageProps {
  role: 'user' | 'assistant';
  content: string;
  characterName?: string;
  isStreaming?: boolean;
  audioUrls?: string[];
  isAudioLoading?: boolean;
  audioState?: AudioState;
  onAudioToggle?: () => void;
  anachronism?: {
    detected: boolean;
    type: string;
    entity: string;
    educationalNote: string;
  };
}

function AudioBars() {
  return (
    <span className="inline-flex items-end gap-0.5 h-3 ml-1.5">
      <span className="w-0.5 bg-accent animate-[audio-bar_0.8s_ease-in-out_infinite] h-1" />
      <span className="w-0.5 bg-accent animate-[audio-bar_0.8s_ease-in-out_infinite_0.2s] h-2" />
      <span className="w-0.5 bg-accent animate-[audio-bar_0.8s_ease-in-out_infinite_0.4s] h-3" />
      <span className="w-0.5 bg-accent animate-[audio-bar_0.8s_ease-in-out_infinite_0.1s] h-2" />
    </span>
  );
}

export default function ChatMessage({
  role,
  content,
  characterName,
  isStreaming,
  audioUrls,
  isAudioLoading,
  audioState,
  onAudioToggle,
  anachronism,
}: ChatMessageProps) {
  const isUser = role === 'user';
  const hasAudio = audioUrls && audioUrls.length > 0;

  return (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'} mb-4`}>
      <div
        className={`max-w-[80%] rounded-2xl px-4 py-3 ${
          isUser
            ? 'bg-user-bubble text-text-primary rounded-br-md'
            : 'bg-assistant-bubble text-text-primary rounded-bl-md border border-border'
        }`}
      >
        {!isUser && characterName && (
          <div className="mb-1 text-xs font-medium text-accent">
            {characterName}
          </div>
        )}
        {anachronism?.detected && (
          <div className="mb-2 rounded-lg bg-accent/10 border border-accent/20 px-3 py-2 text-xs text-accent">
            <span className="font-semibold">Nota histórica:</span>{' '}
            {anachronism.educationalNote}
          </div>
        )}
        <div className={`whitespace-pre-wrap ${!isUser ? 'font-serif' : ''} leading-relaxed`}>
          {content}
          {isStreaming && (
            <span className="inline-block w-1.5 h-4 ml-0.5 bg-accent/60 animate-pulse" />
          )}
        </div>
        {/* Audio indicator for assistant messages */}
        {!isUser && !isStreaming && (isAudioLoading || hasAudio) && (
          <div className="mt-2 flex items-center gap-2 text-xs text-text-muted">
            {isAudioLoading && (
              <>
                <span className="inline-block h-3 w-3 animate-spin rounded-full border border-accent border-t-transparent" />
                <span>Generando audio…</span>
              </>
            )}
            {!isAudioLoading && hasAudio && (
              <button
                type="button"
                onClick={onAudioToggle}
                className="flex items-center gap-1 rounded-md px-2 py-1 transition-colors hover:bg-accent/10 text-accent"
              >
                {audioState === 'playing' ? (
                  <>
                    <AudioBars />
                    <span>Reproduciendo</span>
                  </>
                ) : (
                  <>
                    <svg className="h-3.5 w-3.5" fill="currentColor" viewBox="0 0 20 20">
                      <path d="M6.3 2.84A1.5 1.5 0 004 4.11v11.78a1.5 1.5 0 002.3 1.27l9.344-5.891a1.5 1.5 0 000-2.538L6.3 2.84z" />
                    </svg>
                    <span>Audio disponible</span>
                  </>
                )}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
