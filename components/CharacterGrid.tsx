'use client';

import { useEffect, useState } from 'react';
import CharacterCard from './CharacterCard';

interface CharacterSummary {
  id: string;
  display_name: string;
  full_name: string;
  category: string;
  nationality: string;
  language: string;
  total_context_words: number;
}

export default function CharacterGrid() {
  const [characters, setCharacters] = useState<CharacterSummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/characters')
      .then((res) => res.json())
      .then((data) => setCharacters(data))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-accent border-t-transparent" />
      </div>
    );
  }

  if (characters.length === 0) {
    return (
      <div className="py-16 text-center text-text-muted">
        No se encontraron personajes.
      </div>
    );
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {characters.map((c) => (
        <CharacterCard key={c.id} character={c} />
      ))}
    </div>
  );
}
