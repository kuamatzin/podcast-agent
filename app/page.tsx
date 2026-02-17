import CharacterGrid from '@/components/CharacterGrid';

export default function Home() {
  return (
    <div>
      <h1 className="text-3xl font-bold mb-2">Elige un personaje</h1>
      <p className="text-text-secondary mb-8">
        Selecciona una figura histórica para iniciar una conversación.
      </p>
      <CharacterGrid />
    </div>
  );
}
