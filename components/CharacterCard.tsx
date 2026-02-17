'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

interface CharacterSummary {
  id: string;
  display_name: string;
  full_name: string;
  category: string;
  nationality: string;
  language: string;
  total_context_words: number;
}

const categoryIcons: Record<string, string> = {
  política: '⚔',
  ciencia: '🔬',
  arte: '🎨',
  filosofía: '📜',
  tecnología: '⚡',
};

export default function CharacterCard({ character }: { character: CharacterSummary }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function handleClick() {
    if (loading) return;
    setLoading(true);
    try {
      const res = await fetch('/api/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ characterId: character.id }),
      });
      if (!res.ok) throw new Error('Failed to create session');
      const data = await res.json();
      router.push(`/chat/${data.id}`);
    } catch {
      setLoading(false);
    }
  }

  return (
    <button
      onClick={handleClick}
      disabled={loading}
      className="group relative w-full rounded-xl border border-border bg-surface p-6 text-left transition-all hover:border-accent/40 hover:bg-surface-hover disabled:opacity-60"
    >
      <div className="mb-3 text-3xl">{categoryIcons[character.category] || '📖'}</div>
      <h3 className="mb-1 text-lg font-semibold text-text-primary group-hover:text-accent transition-colors">
        {character.display_name}
      </h3>
      <p className="text-sm text-text-secondary">{character.full_name}</p>
      <div className="mt-3 flex items-center gap-2">
        <span className="rounded-md bg-accent/10 px-2 py-0.5 text-xs font-medium text-accent">
          {character.category}
        </span>
        <span className="text-xs text-text-muted">{character.nationality}</span>
      </div>
      {loading && (
        <div className="absolute inset-0 flex items-center justify-center rounded-xl bg-surface/80">
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-accent border-t-transparent" />
        </div>
      )}
    </button>
  );
}
