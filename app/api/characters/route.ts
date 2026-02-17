import { NextResponse } from 'next/server';
import path from 'path';
import { CharacterManager } from '@/core/character/CharacterManager';

const manager = new CharacterManager(path.join(process.cwd(), 'characters'));

export async function GET() {
  try {
    const characters = await manager.listCharacters();
    return NextResponse.json(characters);
  } catch (error) {
    return NextResponse.json(
      { error: 'Error al cargar personajes' },
      { status: 500 }
    );
  }
}
