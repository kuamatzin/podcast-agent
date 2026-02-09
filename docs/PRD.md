# PRD: Sistema de Conversaciones Históricas Interactivas

**Versión:** 1.0
**Fecha:** 8 de Febrero, 2025
**Autor:** Carlos (CTO, Softgas)
**Estado:** Aprobado para desarrollo

---

## TABLA DE CONTENIDOS

1. [Resumen Ejecutivo](#1-resumen-ejecutivo)
2. [Visión y Objetivos](#2-visión-y-objetivos)
3. [Alcance del Producto](#3-alcance-del-producto)
4. [Especificaciones Funcionales](#4-especificaciones-funcionales)
5. [Arquitectura Técnica](#5-arquitectura-técnica)
6. [Experiencia de Usuario](#6-experiencia-de-usuario)
7. [Especificaciones de Datos](#7-especificaciones-de-datos)
8. [Plan de Implementación](#8-plan-de-implementación)
9. [Métricas de Éxito](#9-métricas-de-éxito)
10. [Riesgos y Mitigaciones](#10-riesgos-y-mitigaciones)

---

## 1. RESUMEN EJECUTIVO

### 1.1 Descripción del Producto

Sistema CLI de conversaciones interactivas con personajes históricos que combina:
- Inteligencia artificial conversacional (Claude Opus 4.5)
- Síntesis de voz local de alta calidad (Coqui XTTS v2)
- Research automático contextual
- Persistencia completa de sesiones con audio

### 1.2 Problema que Resuelve

**Problema:** El aprendizaje de historia mediante libros y documentales es pasivo y poco memorable.

**Solución:** Conversaciones inmersivas e interactivas donde el usuario puede hacer cualquier pregunta a personajes históricos, recibiendo respuestas auténticas basadas en documentación verificada, con expansión automática de contexto cuando sea necesario.

### 1.3 Usuario Objetivo

- **Usuario primario:** Carlos (uso personal)
- **Perfil:** Desarrollador senior, autodidacta, prefiere terminal, interesado en historia, ciencia y política
- **Objetivo:** Aprender historia de forma entretenida y profunda mediante conversaciones

### 1.4 Propuesta de Valor

- **Inmersión:** Conversación natural con voz sintetizada localmente
- **Autenticidad:** Respuestas basadas en documentación histórica verificada
- **Profundidad:** Expansión automática de contexto mediante research silencioso
- **Persistencia:** Todas las conversaciones y audios guardados para revisión posterior
- **Escalabilidad:** Sistema fácil de expandir con nuevos personajes mediante auto-research

---

## 2. VISIÓN Y OBJETIVOS

### 2.1 Visión del Producto

> "Crear la experiencia de aprendizaje histórico más inmersiva y auténtica posible, donde conversas directamente con las mentes que cambiaron el mundo."

### 2.2 Objetivos de Negocio

**Corto plazo (3 meses):**
- Sistema funcional con 3 personajes base (Zapata, Curie, Tesla)
- Capacidad de pausar/retomar conversaciones
- Research automático funcional
- Audio local de calidad

**Mediano plazo (6 meses):**
- Biblioteca de 20+ personajes diversos
- Sistema de análisis de aprendizaje
- Detección avanzada de anacronismos

**Largo plazo (12 meses):**
- Sistema de debates multi-personaje
- Web UI para compartir con otros usuarios
- Integración con sistemas de educación formal

### 2.3 Objetivos de Usuario

1. **Aprender activamente:** Descubrir hechos históricos mediante conversación natural
2. **Profundizar:** Poder hacer follow-ups sin límite
3. **Retener:** Audio + conversación escrita para repasar
4. **Explorar:** Fácil adición de nuevos personajes de interés

### 2.4 Métricas de Éxito

| Métrica | Target | Medición |
|---------|--------|----------|
| Duración promedio de sesión | >20 min | Session metadata |
| Hechos históricos aprendidos por sesión | >5 | insights.facts_learned |
| Accuracy histórica | >95% | Manual review |
| Latencia de respuesta (con streaming) | <3 seg primer audio | metadata.latency_ms |
| Expansiones de contexto exitosas | >90% | context_expansions success rate |

---

## 3. ALCANCE DEL PRODUCTO

### 3.1 IN SCOPE (MVP - Fase 1)

#### Funcionalidades Core

**Gestión de Personajes**
- Selector de personaje al inicio de sesión
- Sistema de auto-creación de personajes con research
- 3 personajes pre-configurados: Emiliano Zapata, Marie Curie, Nikola Tesla
- Metadata estructurada (nombre, años, categoría, fuentes)

**Conversación**
- Chat interactivo en CLI
- Streaming de respuestas (texto palabra por palabra)
- Personalidad auténtica basada en contexto histórico
- Detección y rechazo de anacronismos (post-muerte)
- Multi-turno con memoria completa de sesión

**Research Automático**
- Detección de knowledge gaps en tiempo real
- Web search silencioso en fuentes históricas confiables
- Expansión de contexto sin romper inmersión
- Cache de research para reutilización

**Audio (TTS Local)**
- Síntesis de voz con Coqui XTTS v2
- Voces clonadas por personaje
- Streaming de audio (reproducción durante generación)
- Persistencia de archivos .mp3 por turno

**Persistencia**
- Guardar/pausar/retomar conversaciones
- Export JSON completo (Opción B - formato rico)
- Archivos de audio referenciados
- Múltiples sesiones con mismo personaje

**Interfaz**
- CLI interactivo con TypeScript
- Colores y formato legible (chalk)
- Comandos de control (pausar, guardar, salir)

#### Personajes Iniciales

| Personaje | Categoría | Período | Fuentes Principales |
|-----------|-----------|---------|---------------------|
| Emiliano Zapata | Política México | 1879-1919 | Plan de Ayala, biografías, cartas |
| Marie Curie | Ciencia | 1867-1934 | Papers científicos, autobiografía |
| Nikola Tesla | Tecnología | 1856-1943 | Patentes, escritos, entrevistas |

### 3.2 OUT OF SCOPE (Fase 1)

**No Incluido en MVP:**
- Web UI
- Modo debate multi-personaje
- Learning journal automatizado
- Traducción automática (solo español)
- Comparación entre conversaciones
- Analytics dashboard
- Sistema de recomendación de personajes
- Export a formatos educativos (Anki, Notion)

**Decisiones Conscientes:**
- **No contexto temporal específico:** El personaje responde desde su conocimiento completo de vida, no un año específico
- **No GUI:** CLI es suficiente para uso personal
- **No cloud TTS:** Solo modelos locales para privacidad y costo cero
- **No multi-idioma:** Español únicamente en Fase 1

### 3.3 Limitaciones Conocidas

| Limitación | Impacto | Mitigación Futura |
|------------|---------|-------------------|
| TTS requiere GPU potente | Latencia en CPU | Advertir requisitos, ofrecer modo solo-texto |
| Research agrega 3-5 seg latency | Interrupción de flow | Mensaje sutil "pensando..." |
| No verificación humana de research | Posibles errores históricos | Logging para review posterior |
| Contexto limitado a 200k tokens | Sesiones muy largas pueden perder contexto | Resúmenes periódicos automáticos |

---

## 4. ESPECIFICACIONES FUNCIONALES

### 4.1 User Stories

#### Epic 1: Gestión de Personajes

**US-1.1: Seleccionar Personaje Existente**
```
COMO usuario
QUIERO ver lista de personajes disponibles al iniciar
PARA elegir con quién conversar

CRITERIOS DE ACEPTACIÓN:
- Lista muestra: nombre, categoría, período de vida
- Selección por número (1, 2, 3...)
- Enter para confirmar
- Carga contexto del personaje en <2 seg
```

**US-1.2: Crear Nuevo Personaje**
```
COMO usuario
QUIERO agregar un personaje que no existe
PARA expandir mi biblioteca sin editar archivos manualmente

FLUJO:
1. Usuario elige opción "+"
2. Sistema pide: nombre, años, categoría, URL fuente (opcional)
3. Sistema hace research automático
4. Progreso visual durante extracción
5. Valida que tiene suficiente contexto
6. Crea estructura de archivos
7. Ofrece iniciar conversación inmediatamente

CRITERIOS DE ACEPTACIÓN:
- Proceso completo en <30 segundos
- Genera mínimo 5 archivos .md de contexto
- Personality prompt coherente
- Metadata JSON válida
- Logging de fuentes utilizadas
```

**US-1.3: Validar Calidad de Contexto**
```
COMO sistema
QUIERO verificar que el contexto generado es suficiente
PARA evitar respuestas superficiales

VALIDACIÓN:
- Mínimo 3000 palabras de contexto
- Cubre: biografía, obra/logros, personalidad, época histórica
- Incluye fechas clave
- Citas o frases auténticas si están disponibles
```

#### Epic 2: Conversación Interactiva

**US-2.1: Iniciar Conversación**
```
COMO usuario
QUIERO que el personaje se presente naturalmente
PARA establecer el tono de la conversación

EJEMPLO (Zapata):
"Buenas, compañero. Soy Emiliano Zapata Salazar, de Anenecuilco,
Morelos. Me dicen que tiene preguntas sobre la lucha por la tierra.
Adelante, pregunte lo que guste."

CRITERIOS:
- Primera persona
- Tono auténtico
- Breve (2-4 frases)
- Invita a preguntar
- Con audio
```

**US-2.2: Responder con Streaming**
```
COMO usuario
QUIERO ver el texto aparecer palabra por palabra
PARA reducir percepción de latencia

COMPORTAMIENTO:
- Texto aparece en tiempo real (stream de Claude)
- Audio se genera por frases completas (al detectar ., !, ?)
- Reproducción de audio inicia mientras texto sigue generándose
- Overlapping: siguiente frase TTS mientras reproduce anterior

TIMING OBJETIVO:
- Primera palabra visible: <1 seg
- Primer audio reproduciendo: <2.5 seg
- Respuesta completa (promedio 150 palabras): <15 seg total
```

**US-2.3: Mantener Contexto Conversacional**
```
COMO sistema
QUIERO recordar toda la conversación
PARA respuestas coherentes con historial

CONTEXTO INCLUYE:
- Todos los turnos anteriores
- Temas ya discutidos
- Preguntas pendientes de responder
- Posturas expresadas

LÍMITE: 200k tokens (~150k palabras de conversación)
```

**US-2.4: Detectar y Expandir Contexto**
```
COMO sistema
QUIERO identificar cuándo no tengo suficiente información
PARA hacer research automático sin que usuario note

PROCESO:
1. Usuario pregunta sobre "Batalla de Cuautla"
2. Sistema verifica si existe en archivos .md
3. Si no: marca internal flag "needs_research"
4. Hace web search en paralelo mientras genera intro
5. Extrae info relevante
6. Actualiza contexto en memoria (no disco)
7. Responde con info completa
8. Cachea research para futuras sesiones

INDICADOR SUTIL:
[Pequeño icono temporal en CLI, <1 seg visible]

FUENTES CONFIABLES:
- Wikipedia (español)
- Biografías académicas
- Documentos históricos digitalizados
- Papers científicos (para científicos)
```

**US-2.5: Rechazar Anacronismos**
```
COMO sistema
QUIERO detectar preguntas sobre eventos post-muerte
PARA mantener autenticidad histórica

EJEMPLO USUARIO:
"¿Qué opinas de la Segunda Guerra Mundial?"

ZAPATA (murió 1919):
"Compañero, no sé de qué guerra me habla. Estamos en plena
lucha revolucionaria aquí en México. ¿Se refiere a la guerra
europea que está pasando ahora? Porque de esa sí he oído..."

[NOTA EDUCATIVA]
Emiliano Zapata murió en 1919. La Segunda Guerra Mundial
    ocurrió en 1939-1945.

COMPORTAMIENTO:
- Personaje responde en carácter expresando confusión
- Nota educativa clara pero no intrusiva
- Sugiere temas de su época
- No rompe inmersión bruscamente
```

#### Epic 3: Gestión de Sesiones

**US-3.1: Pausar Conversación**
```
COMO usuario
QUIERO pausar y retomar después
PARA no perder mi progreso

COMANDO: /pausar

SISTEMA:
1. Guarda estado actual (conversation.json + audio/)
2. Muestra ID de sesión: "zapata-20250208-143022"
3. Mensaje: "Conversación pausada. Para retomar: --session=zapata-20250208-143022"

DATOS GUARDADOS:
- Todos los turnos hasta el momento
- Metadata parcial
- Archivos de audio generados
- Contexto expandido (research realizado)
```

**US-3.2: Retomar Conversación**
```
COMO usuario
QUIERO continuar desde donde quedé
PARA profundizar en sesión anterior

COMANDO:
$ ts-node src/index.ts --session=zapata-20250208-143022

SISTEMA:
1. Carga conversation.json
2. Restaura historial completo en contexto
3. Resumen visual de sesión anterior
4. Continúa normalmente

RESUMEN MOSTRADO:
"Retomando conversación con Emiliano Zapata
Iniciada: 8 Feb 2025, 14:30
Duración hasta ahora: 23 minutos
Temas discutidos: Plan de Ayala, Batalla de Cuautla, Relación con Villa
Último mensaje: [último turno del usuario]"
```

**US-3.3: Finalizar y Exportar**
```
COMO usuario
QUIERO terminar la conversación y obtener el JSON
PARA guardar mi aprendizaje

COMANDO: /terminar  o  Ctrl+D

SISTEMA:
1. Genera insights finales:
   - Topics discussed
   - Facts learned
   - Key quotes
   - Research queries realizadas

2. Finaliza conversation.json con:
   - end_time
   - status: "completed"
   - insights completos

3. Muestra resumen:
   "RESUMEN DE CONVERSACIÓN

   Duración total: 34 minutos
   Mensajes intercambiados: 18
   Hechos históricos aprendidos: 12
   Expansiones de contexto: 3

   Archivos guardados en:
   ./sessions/zapata-20250208-143022/
   - conversation.json (export completo)
   - audio/ (18 archivos .mp3)

   ¡Tierra y Libertad, compañero!"

4. Retorna a selector de personajes
```

**US-3.4: Listar Conversaciones Anteriores**
```
COMO usuario
QUIERO ver mis sesiones previas
PARA retomar o revisar

COMANDO:
$ ts-node src/index.ts --list

SALIDA:
"CONVERSACIONES GUARDADAS

EMILIANO ZAPATA (3 sesiones)
1. zapata-20250208-143022  [Completada]  34 min, 18 msgs
   Temas: Plan de Ayala, Batallas, Relación con Villa

2. zapata-20250205-091533  [Pausada]     12 min, 7 msgs
   Temas: Infancia, Familia

3. zapata-20250201-183011  [Completada]  45 min, 24 msgs

MARIE CURIE (1 sesión)
4. curie-20250207-150022   [Completada]  28 min, 14 msgs

Usar --session=ID para retomar
Usar --delete=ID para eliminar"
```

#### Epic 4: Audio Local

**US-4.1: Configurar Voz del Personaje**
```
COMO sistema
QUIERO que cada personaje tenga voz distintiva
PARA mejorar inmersión

CONFIGURACIÓN POR PERSONAJE:
characters/emiliano-zapata/voice_config.json
{
  "tts_model": "xtts_v2",
  "speaker_wav": "./voice_samples/mexican_male_mature.wav",
  "language": "es",
  "speed": 0.95,
  "temperature": 0.75,
  "emotion_strength": 0.6
}

VOCES BASE INCLUIDAS:
- mexican_male_mature.wav (Zapata)
- french_female_elder.wav (Curie)
- serbian_male_inventor.wav (Tesla)

USUARIO PUEDE:
- Proveer su propia voz clonada (6+ seg de audio)
- Ajustar speed, temperature
```

**US-4.2: Generar y Reproducir Audio**
```
COMO sistema
QUIERO generar audio naturalmente durante streaming
PARA minimizar latencia percibida

PIPELINE:
1. Claude stream genera texto
2. Buffer detecta fin de frase (. ! ?)
3. Envía frase a Coqui XTTS
4. Genera .mp3 (~2 seg en GPU, ~8 seg en CPU)
5. Guarda: sessions/ID/audio/turn-XXX.mp3
6. Reproduce inmediatamente
7. Continúa con siguiente frase en paralelo

FALLBACK SI TTS FALLA:
- Log error
- Continúa conversación sin audio
- Mensaje sutil: "Audio temporal deshabilitado"
- Reintentar en siguiente turno
```

**US-4.3: Modo Solo-Texto**
```
COMO usuario
QUIERO poder deshabilitar audio si mi máquina es lenta
PARA conversaciones más fluidas

COMANDO:
$ ts-node src/cli/index.ts --no-audio

COMPORTAMIENTO:
- No genera archivos .mp3
- No intenta reproducir
- Streaming solo de texto
- Latencia mínima (<1 seg primera palabra)
- conversation.json no tiene referencias audio
```

---

### 4.2 Functional Requirements Detallados

#### FR-1: Sistema de Personajes

**FR-1.1 Estructura de Archivos por Personaje**
```
characters/
└── emiliano-zapata/
    ├── context/
    │   ├── 01-biografia/
    │   │   ├── infancia-familia.md
    │   │   ├── formacion-juventud.md
    │   │   └── caracter-personalidad.md
    │   ├── 02-revolucion/
    │   │   ├── inicio-1910.md
    │   │   ├── plan-ayala-1911.md
    │   │   ├── alianzas.md
    │   │   └── rupturas.md
    │   ├── 03-batallas/
    │   │   ├── principales-victorias.md
    │   │   └── derrotas-aprendizajes.md
    │   ├── 04-documentos/
    │   │   ├── plan-ayala-completo.md
    │   │   ├── cartas-selectas.md
    │   │   └── proclamas.md
    │   └── 05-legado/
    │       ├── muerte-traicion.md
    │       ├── impacto-historico.md
    │       └── frases-celebres.md
    │
    ├── personality.json
    ├── metadata.json
    └── voice_config.json
```

**FR-1.2 Schema de personality.json**
```typescript
interface PersonalityConfig {
  character_name: string;
  base_tone: 'formal' | 'colloquial' | 'mixed';
  emotion_range: {
    passion: 0-1,        // Qué tan apasionado
    formality: 0-1,      // Qué tan formal
    skepticism: 0-1,     // Desconfianza
    warmth: 0-1          // Calidez
  };
  speech_patterns: {
    uses_usted: boolean;
    regional_expressions: string[];  // ["compañero", "mire usted"]
    avoids: string[];                // Palabras anarónicas
  };
  knowledge_attitudes: {
    confident_about: string[];       // ["tierra", "justicia agraria"]
    uncertain_about: string[];       // ["política urbana"]
    passionate_about: string[];      // ["reforma agraria"]
    distrustful_of: string[];        // ["políticos citadinos"]
  };
  system_prompt_template: string;
}
```

**Ejemplo - Zapata personality.json:**
```json
{
  "character_name": "Emiliano Zapata Salazar",
  "base_tone": "mixed",
  "emotion_range": {
    "passion": 0.85,
    "formality": 0.6,
    "skepticism": 0.7,
    "warmth": 0.5
  },
  "speech_patterns": {
    "uses_usted": true,
    "regional_expressions": [
      "compañero",
      "mire usted",
      "la tierra",
      "¿me entiende?"
    ],
    "avoids": [
      "internet",
      "tecnología",
      "globalización",
      "democracia moderna"
    ]
  },
  "knowledge_attitudes": {
    "confident_about": [
      "Plan de Ayala",
      "reforma agraria",
      "vida campesina",
      "Morelos"
    ],
    "uncertain_about": [
      "política internacional",
      "teoría económica formal"
    ],
    "passionate_about": [
      "justicia para campesinos",
      "devolución de tierras",
      "autonomía municipal"
    ],
    "distrustful_of": [
      "políticos de la Ciudad de México",
      "hacendados",
      "promesas sin acción"
    ]
  },
  "system_prompt_template": "Eres Emiliano Zapata Salazar..."
}
```

**FR-1.3 Schema de metadata.json**
```typescript
interface CharacterMetadata {
  id: string;                    // "emiliano-zapata"
  display_name: string;          // "Emiliano Zapata"
  full_name: string;             // "Emiliano Zapata Salazar"
  birth_year: number;
  death_year: number;
  category: 'política' | 'ciencia' | 'arte' | 'filosofía' | 'tecnología';
  subcategory?: string;          // "Revolución Mexicana"
  nationality: string;
  language: string;              // "es"

  context_sources: {
    url: string;
    type: 'wikipedia' | 'biography' | 'primary_document' | 'academic';
    reliability: 'high' | 'medium' | 'low';
    date_accessed: string;
  }[];

  created_at: string;
  last_updated: string;
  total_context_words: number;
  verified_by_human: boolean;

  tags: string[];                // ["méxico", "revolución", "reforma agraria"]
}
```

**FR-1.4 Auto-Creación de Personaje**

```typescript
class CharacterCreator {
  async createFromScratch(input: NewCharacterInput): Promise<Character> {
    // 1. Validar input
    this.validateInput(input);

    // 2. Research multi-source
    const sources = await this.gatherSources(input);

    // 3. Extract structured info
    const bioData = await this.extractBiography(sources);
    const timeline = await this.extractTimeline(sources);
    const achievements = await this.extractAchievements(sources);
    const quotes = await this.extractQuotes(sources);
    const personality = await this.inferPersonality(sources);

    // 4. Generate context files
    await this.generateContextFiles({
      biography: bioData,
      timeline,
      achievements,
      quotes
    });

    // 5. Create personality config
    await this.generatePersonalityConfig(personality);

    // 6. Generate metadata
    await this.generateMetadata(sources);

    // 7. Validate sufficiency
    const isValid = await this.validateContext();
    if (!isValid) {
      throw new InsufficientContextError();
    }

    // 8. Create voice config (default)
    await this.generateDefaultVoiceConfig(input.language);

    return new Character(input.id);
  }

  private async gatherSources(input: NewCharacterInput): Promise<Source[]> {
    const sources: Source[] = [];

    // Wikipedia (si existe)
    sources.push(await this.fetchWikipedia(input.name, input.language));

    // User-provided URL
    if (input.source_url) {
      sources.push(await this.fetchURL(input.source_url));
    }

    // Additional web search
    const webResults = await this.webSearch(
      `${input.name} biography ${input.birth_year}`
    );
    sources.push(...webResults.slice(0, 3));

    return sources;
  }
}
```

#### FR-2: Conversación con Research Automático

**FR-2.1 Knowledge Gap Detection**

```typescript
interface ConversationContext {
  character: Character;
  history: Message[];
  availableContext: string[];  // Loaded .md files
  researchCache: Map<string, ResearchResult>;
}

class ContextExpander {
  async detectAndExpand(
    userQuestion: string,
    context: ConversationContext
  ): Promise<ExpandedContext> {

    // 1. Quick check: ¿está la info en contexto actual?
    const hasInfo = await this.checkExistingContext(
      userQuestion,
      context.availableContext
    );

    if (hasInfo) {
      return { needsExpansion: false };
    }

    // 2. Extract entities/topics from question
    const topics = await this.extractTopics(userQuestion);

    // 3. Check research cache
    const cached = this.checkCache(topics, context.researchCache);
    if (cached) {
      return {
        needsExpansion: true,
        source: 'cache',
        additionalContext: cached
      };
    }

    // 4. Perform web research
    console.log('...'); // Subtle indicator
    const research = await this.performResearch(
      topics,
      context.character.metadata
    );

    // 5. Cache result
    this.cacheResearch(topics, research);

    // 6. Format for Claude context
    const formatted = this.formatForContext(research);

    return {
      needsExpansion: true,
      source: 'web_research',
      additionalContext: formatted,
      sources: research.sources
    };
  }

  private async performResearch(
    topics: string[],
    characterMeta: CharacterMetadata
  ): Promise<ResearchResult> {

    const queries = topics.map(topic =>
      `${characterMeta.full_name} ${topic} ${characterMeta.birth_year}-${characterMeta.death_year}`
    );

    const results = await Promise.all(
      queries.map(q => this.webSearch(q))
    );

    // Filter to reliable sources only
    const filtered = results
      .flat()
      .filter(r => this.isReliableSource(r.url));

    // Extract relevant info with Claude
    const extracted = await this.extractRelevantInfo(
      filtered,
      topics,
      characterMeta
    );

    return {
      topics,
      content: extracted,
      sources: filtered.map(r => ({
        url: r.url,
        title: r.title,
        type: this.classifySource(r.url)
      })),
      timestamp: new Date().toISOString()
    };
  }

  private isReliableSource(url: string): boolean {
    const reliable = [
      'wikipedia.org',
      'britannica.com',
      'jstor.org',
      'archive.org',
      '.edu',
      '.gob.mx',
      'biography.com'
    ];

    return reliable.some(domain => url.includes(domain));
  }
}
```

**FR-2.2 Anachronism Detection**

```typescript
class AnachronismDetector {
  detect(
    userQuestion: string,
    character: Character
  ): AnachronismResult | null {

    // Extract temporal references
    const temporalRefs = this.extractTemporalReferences(userQuestion);

    for (const ref of temporalRefs) {
      // Check if event/entity is post-death
      if (ref.year > character.metadata.death_year) {
        return {
          detected: true,
          type: 'post_death',
          entity: ref.entity,
          characterDeathYear: character.metadata.death_year,
          entityYear: ref.year,
          educationalNote: this.generateEducationalNote(ref, character)
        };
      }

      // Check if event is pre-birth (rare but possible)
      if (ref.year < character.metadata.birth_year - 100) {
        return {
          detected: true,
          type: 'too_ancient',
          entity: ref.entity,
          suggestion: 'Este evento es muy anterior a mi tiempo...'
        };
      }
    }

    return null;
  }

  private generateEducationalNote(
    ref: TemporalReference,
    character: Character
  ): string {
    return `${character.display_name} murió en ${character.metadata.death_year}.
${ref.entity} ocurrió en ${ref.year}. Esta pregunta es anacrónica.

¿Quieres preguntarle sobre algún tema de su época?`;
  }
}
```

**FR-2.3 Response Generation con Contexto Expandido**

```typescript
class ConversationEngine {
  async generateResponse(
    userMessage: string,
    context: ConversationContext
  ): Promise<Response> {

    // 1. Check anachronisms first
    const anachronism = this.anachronismDetector.detect(
      userMessage,
      context.character
    );

    if (anachronism) {
      return this.handleAnachronism(anachronism, context);
    }

    // 2. Detect knowledge gap & expand
    const expansion = await this.contextExpander.detectAndExpand(
      userMessage,
      context
    );

    // 3. Build system prompt
    const systemPrompt = this.buildSystemPrompt(
      context.character,
      expansion.additionalContext
    );

    // 4. Call Claude with streaming
    const stream = await this.claude.messages.stream({
      model: 'claude-opus-4-20251101',
      max_tokens: 2048,
      system: systemPrompt,
      messages: [
        ...context.history,
        { role: 'user', content: userMessage }
      ]
    });

    // 5. Process stream
    return this.processStream(stream, expansion);
  }

  private buildSystemPrompt(
    character: Character,
    expandedContext?: string
  ): string {

    const baseContext = character.loadAllContext();
    const personalityPrompt = character.personality.system_prompt_template;

    let prompt = `${personalityPrompt}

CONTEXTO HISTÓRICO Y BIOGRÁFICO:
${baseContext}`;

    if (expandedContext) {
      prompt += `

INFORMACIÓN ADICIONAL RELEVANTE:
${expandedContext}`;
    }

    prompt += `

INSTRUCCIONES IMPORTANTES:
- Habla en primera persona como ${character.display_name}
- Mantén coherencia con tu historia documentada
- Usa lenguaje auténtico de tu época (${character.metadata.birth_year}-${character.metadata.death_year})
- Si no sabes algo, admítelo en carácter
- Nunca menciones que tienes "archivos" o "documentos" - habla desde tu memoria vivida
- Refleja las emociones y convicciones documentadas sobre ti`;

    return prompt;
  }

  private handleAnachronism(
    anachronism: AnachronismResult,
    context: ConversationContext
  ): Response {

    // Character's confused response
    const inCharacterResponse = this.generateConfusedResponse(
      anachronism,
      context.character
    );

    return {
      text: `${inCharacterResponse}\n\n${anachronism.educationalNote}`,
      metadata: {
        type: 'anachronism_detected',
        anachronism
      }
    };
  }
}
```

#### FR-3: Audio Pipeline

**FR-3.1 TTS Configuration**

```typescript
interface TTSConfig {
  model: 'xtts_v2';
  device: 'cuda' | 'cpu';
  speaker_wav: string;      // Path to voice sample
  language: string;
  speed: number;            // 0.8 - 1.2
  temperature: number;      // 0.1 - 1.0
  length_penalty: number;
  repetition_penalty: number;
  top_k: number;
  top_p: number;
}

class LocalTTS {
  private model: XTTS;
  private config: TTSConfig;

  async initialize(config: TTSConfig): Promise<void> {
    // Load Coqui XTTS v2 model
    this.model = await XTTS.load({
      modelPath: './models/xtts_v2',
      device: config.device
    });

    // Load speaker voice
    this.speakerEmbedding = await this.model.computeSpeakerEmbedding(
      config.speaker_wav
    );

    this.config = config;
  }

  async synthesize(text: string): Promise<Buffer> {
    const audio = await this.model.tts({
      text,
      speakerEmbedding: this.speakerEmbedding,
      language: this.config.language,
      speed: this.config.speed,
      temperature: this.config.temperature
    });

    return audio.toWAV();
  }

  async streamingSynthesize(
    textStream: AsyncIterator<string>
  ): Promise<AsyncIterator<Buffer>> {

    let buffer = '';

    for await (const chunk of textStream) {
      buffer += chunk;

      // Detect sentence end
      if (this.isSentenceEnd(buffer)) {
        const sentence = buffer.trim();
        buffer = '';

        // Generate audio for complete sentence
        yield await this.synthesize(sentence);
      }
    }

    // Flush remaining
    if (buffer.trim()) {
      yield await this.synthesize(buffer.trim());
    }
  }

  private isSentenceEnd(text: string): boolean {
    return /[.!?]\s*$/.test(text.trim());
  }
}
```

**FR-3.2 Audio Streaming Pipeline**

```typescript
class AudioStreamingPipeline {
  async processConversationTurn(
    userMessage: string,
    context: ConversationContext,
    sessionPath: string
  ): Promise<ConversationTurn> {

    const turnNumber = context.history.length + 1;
    const audioFiles: string[] = [];
    let fullText = '';

    // Get Claude streaming response
    const textStream = await this.conversationEngine.generateResponseStream(
      userMessage,
      context
    );

    // Create audio stream from text stream
    const audioStream = this.tts.streamingSynthesize(textStream);

    let sentenceIndex = 0;

    // Process both streams in parallel
    for await (const audioBuffer of audioStream) {
      sentenceIndex++;

      // Save audio file
      const audioPath = `${sessionPath}/audio/turn-${turnNumber}-${sentenceIndex}.mp3`;
      await fs.writeFile(audioPath, audioBuffer);
      audioFiles.push(audioPath);

      // Play audio immediately (non-blocking)
      this.audioPlayer.play(audioPath);

      // Extract text for this sentence (from stream)
      const sentenceText = await this.extractSentenceText(textStream);
      fullText += sentenceText + ' ';

      // Display text in real-time
      process.stdout.write(sentenceText + ' ');
    }

    process.stdout.write('\n\n');

    return {
      turn: turnNumber,
      speaker: context.character.metadata.id,
      text: fullText.trim(),
      timestamp: new Date().toISOString(),
      audio_files: audioFiles,
      metadata: {
        tokens: this.estimateTokens(fullText),
        latency_ms: Date.now() - startTime,
        sentences_generated: sentenceIndex
      }
    };
  }
}
```

**FR-3.3 Fallback Modes**

```typescript
class AudioManager {
  async playOrFallback(audioPath: string): Promise<void> {
    try {
      await this.audioPlayer.play(audioPath);
    } catch (error) {
      if (error instanceof AudioDeviceNotFoundError) {
        console.log(chalk.yellow('Audio deshabilitado (dispositivo no encontrado)'));
        this.disableAudioForSession();
      } else if (error instanceof TTSGenerationError) {
        console.log(chalk.yellow('Error generando audio, continuando con texto'));
        // Log for debugging
        this.logger.error('TTS generation failed', error);
      } else {
        throw error;
      }
    }
  }

  private disableAudioForSession(): void {
    this.audioEnabled = false;
    console.log(chalk.gray('Tip: Usa --no-audio para evitar intentos de generación'));
  }
}
```

---

## 5. ARQUITECTURA TÉCNICA

### 5.1 Tech Stack

| Componente | Tecnología | Versión | Justificación |
|------------|-----------|---------|---------------|
| Runtime | Node.js | 20+ | TypeScript support, ecosystem |
| Lenguaje | TypeScript | 5.0+ | Type safety, mejor DX |
| LLM Principal | Claude Opus 4.5 | claude-opus-4-20251101 | Mejor razonamiento histórico |
| LLM Research | Claude Sonnet 4.5 | claude-sonnet-4-5-20250929 | Velocidad para extracción |
| TTS | Coqui XTTS v2 | 0.22.0 | Mejor TTS local open-source |
| CLI Framework | Commander.js | 12.0+ | Robust CLI parsing |
| Terminal UI | Chalk + Ora | Latest | Colors + spinners |
| Audio Player | node-speaker | 0.5+ | Cross-platform audio |
| Web Search | Brave Search API | v1 | Privacy-focused, confiable |
| Storage | File system (JSON) | - | Simple, portable |

### 5.2 Arquitectura de Sistema

```
┌─────────────────────────────────────────────────────────────┐
│                         CLI Layer                            │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐      │
│  │  Character   │  │ Conversation │  │   Session    │      │
│  │  Selector    │  │   Manager    │  │   Manager    │      │
│  └──────────────┘  └──────────────┘  └──────────────┘      │
└─────────────────────────────────────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────────┐
│                    Application Layer                         │
│  ┌──────────────────────────────────────────────────────┐   │
│  │            ConversationEngine                        │   │
│  │  ┌────────────┐  ┌────────────┐  ┌────────────┐    │   │
│  │  │  Context   │  │ Anachronism│  │  Response  │    │   │
│  │  │  Expander  │  │  Detector  │  │ Generator  │    │   │
│  │  └────────────┘  └────────────┘  └────────────┘    │   │
│  └──────────────────────────────────────────────────────┘   │
│                                                               │
│  ┌──────────────────────────────────────────────────────┐   │
│  │         CharacterManager                             │   │
│  │  ┌────────────┐  ┌────────────┐  ┌────────────┐    │   │
│  │  │  Creator   │  │   Loader   │  │  Validator │    │   │
│  │  └────────────┘  └────────────┘  └────────────┘    │   │
│  └──────────────────────────────────────────────────────┘   │
│                                                               │
│  ┌──────────────────────────────────────────────────────┐   │
│  │          AudioPipeline                               │   │
│  │  ┌────────────┐  ┌────────────┐  ┌────────────┐    │   │
│  │  │    TTS     │  │  Streaming │  │   Player   │    │   │
│  │  │  Manager   │  │  Pipeline  │  │            │    │   │
│  │  └────────────┘  └────────────┘  └────────────┘    │   │
│  └──────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────────┐
│                    External Services                         │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐      │
│  │   Claude API │  │ Brave Search │  │  Coqui XTTS  │      │
│  │   (Anthropic)│  │     API      │  │  (Local GPU) │      │
│  └──────────────┘  └──────────────┘  └──────────────┘      │
└─────────────────────────────────────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────────┐
│                      Storage Layer                           │
│  ┌──────────────────────────────────────────────────────┐   │
│  │    FileSystem (JSON + MP3)                           │   │
│  │  ./characters/  ./sessions/  ./cache/                │   │
│  └──────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
```

### 5.3 Data Flow - Conversación Completa

```
┌──────────────────────────────────────────────────────────────┐
│ 1. INICIO DE SESIÓN                                          │
└──────────────────────────────────────────────────────────────┘
                            │
                            ▼
              Usuario selecciona personaje
                            │
                            ▼
              CharacterManager.load(characterId)
                            │
              ┌─────────────┴─────────────┐
              ▼                           ▼
     Load context/*.md           Load personality.json
              │                           │
              └─────────────┬─────────────┘
                            ▼
                  Character object ready
                            │
                            ▼
┌──────────────────────────────────────────────────────────────┐
│ 2. TURNO DE CONVERSACIÓN                                     │
└──────────────────────────────────────────────────────────────┘
                            │
              Usuario escribe mensaje
                            │
                            ▼
              AnachronismDetector.check()
                            │
              ┌─────────────┴─────────────┐
              │                           │
         Anacronismo?                 No issue
              │                           │
              ▼                           ▼
    Return educational             ContextExpander.detect()
         response                         │
                            ┌─────────────┴─────────────┐
                            │                           │
                    Needs expansion?              Has context
                            │                           │
                            ▼                           ▼
                  WebSearch (3-5 sec)           Skip research
                            │                           │
                  Cache result                          │
                            │                           │
                            └─────────────┬─────────────┘
                                          ▼
                          Build system prompt with context
                                          │
                                          ▼
                          Claude.messages.stream()
                                          │
              ┌───────────────────────────┴───────────────────────────┐
              │                                                       │
              ▼                                                       ▼
    Text Stream (stdout)                              Audio Stream (TTS)
              │                                                       │
      Word by word display                            Sentence by sentence
              │                                                       │
              │                              ┌────────────────────────┤
              │                              │                        │
              │                              ▼                        ▼
              │                        Generate MP3              Play audio
              │                              │                        │
              │                        Save to disk            Non-blocking
              │                              │                        │
              └──────────────────────────────┴────────────────────────┘
                                          │
                                          ▼
┌──────────────────────────────────────────────────────────────┐
│ 3. PERSISTENCIA                                              │
└──────────────────────────────────────────────────────────────┘
                            │
                            ▼
              Update conversation.json
                            │
              ┌─────────────┴─────────────┐
              │                           │
         Add turn                   Update metadata
              │                           │
              └─────────────┬─────────────┘
                            ▼
                   SessionManager.save()
                            │
                            ▼
┌──────────────────────────────────────────────────────────────┐
│ 4. FINALIZACIÓN                                              │
└──────────────────────────────────────────────────────────────┘
                            │
          Usuario ejecuta /terminar
                            │
                            ▼
              Generate insights (Claude)
                            │
              ┌─────────────┴─────────────┐
              │                           │
     Topics discussed            Facts learned
              │                           │
              └─────────────┬─────────────┘
                            ▼
              Finalize conversation.json
                            │
                            ▼
                    Display summary
                            │
                            ▼
              Return to character selector
```

### 5.4 Estructura de Directorios del Proyecto

```
historical-conversations/
├── src/
│   ├── cli/
│   │   ├── index.ts                 # Entry point
│   │   ├── commands.ts              # CLI commands
│   │   └── ui.ts                    # Terminal UI helpers
│   │
│   ├── core/
│   │   ├── character/
│   │   │   ├── Character.ts
│   │   │   ├── CharacterManager.ts
│   │   │   ├── CharacterCreator.ts
│   │   │   └── CharacterValidator.ts
│   │   │
│   │   ├── conversation/
│   │   │   ├── ConversationEngine.ts
│   │   │   ├── ContextExpander.ts
│   │   │   ├── AnachronismDetector.ts
│   │   │   └── ResponseGenerator.ts
│   │   │
│   │   └── session/
│   │       ├── Session.ts
│   │       ├── SessionManager.ts
│   │       └── SessionExporter.ts
│   │
│   ├── services/
│   │   ├── claude/
│   │   │   ├── ClaudeClient.ts
│   │   │   └── StreamProcessor.ts
│   │   │
│   │   ├── tts/
│   │   │   ├── LocalTTS.ts          # Coqui XTTS wrapper
│   │   │   ├── AudioPlayer.ts
│   │   │   └── StreamingPipeline.ts
│   │   │
│   │   └── research/
│   │       ├── WebSearchClient.ts    # Brave Search
│   │       ├── ContentExtractor.ts
│   │       └── SourceValidator.ts
│   │
│   ├── types/
│   │   ├── character.types.ts
│   │   ├── conversation.types.ts
│   │   ├── session.types.ts
│   │   └── audio.types.ts
│   │
│   └── utils/
│       ├── logger.ts
│       ├── fileSystem.ts
│       └── validators.ts
│
├── characters/                       # Character data
│   ├── emiliano-zapata/
│   ├── marie-curie/
│   └── nikola-tesla/
│
├── sessions/                         # Saved conversations
│   └── [session-id]/
│       ├── conversation.json
│       └── audio/
│
├── cache/                            # Research cache
│   └── research-cache/
│
├── models/                           # TTS models
│   └── xtts_v2/
│
├── voice-samples/                    # Voice cloning samples
│   ├── mexican_male_mature.wav
│   ├── french_female_elder.wav
│   └── serbian_male_inventor.wav
│
├── tests/
│   ├── unit/
│   ├── integration/
│   └── e2e/
│
├── docs/
│   ├── PRD.md                        # Este documento
│   ├── ARCHITECTURE.md
│   ├── API.md
│   └── USER_GUIDE.md
│
├── package.json
├── tsconfig.json
├── .env.example
└── README.md
```

### 5.5 Interfaces de Datos Clave

```typescript
// src/types/character.types.ts

export interface Character {
  metadata: CharacterMetadata;
  personality: PersonalityConfig;
  voiceConfig: VoiceConfig;
  contextFiles: string[];
}

export interface CharacterMetadata {
  id: string;
  display_name: string;
  full_name: string;
  birth_year: number;
  death_year: number;
  category: CharacterCategory;
  subcategory?: string;
  nationality: string;
  language: LanguageCode;
  context_sources: ContextSource[];
  created_at: string;
  last_updated: string;
  total_context_words: number;
  verified_by_human: boolean;
  tags: string[];
}

export type CharacterCategory =
  | 'política'
  | 'ciencia'
  | 'arte'
  | 'filosofía'
  | 'tecnología';

export interface ContextSource {
  url: string;
  type: 'wikipedia' | 'biography' | 'primary_document' | 'academic';
  reliability: 'high' | 'medium' | 'low';
  date_accessed: string;
}

export interface PersonalityConfig {
  character_name: string;
  base_tone: 'formal' | 'colloquial' | 'mixed';
  emotion_range: {
    passion: number;        // 0-1
    formality: number;      // 0-1
    skepticism: number;     // 0-1
    warmth: number;         // 0-1
  };
  speech_patterns: {
    uses_usted: boolean;
    regional_expressions: string[];
    avoids: string[];
  };
  knowledge_attitudes: {
    confident_about: string[];
    uncertain_about: string[];
    passionate_about: string[];
    distrustful_of: string[];
  };
  system_prompt_template: string;
}

export interface VoiceConfig {
  tts_model: 'xtts_v2';
  speaker_wav: string;
  language: LanguageCode;
  speed: number;
  temperature: number;
  emotion_strength: number;
}

// src/types/conversation.types.ts

export interface ConversationContext {
  character: Character;
  history: Message[];
  availableContext: string[];
  researchCache: Map<string, ResearchResult>;
  expandedContext?: string;
}

export interface Message {
  role: 'user' | 'assistant';
  content: string;
}

export interface ConversationTurn {
  turn: number;
  speaker: 'user' | string;  // character id
  text: string;
  timestamp: string;
  audio_files?: string[];
  metadata?: TurnMetadata;
}

export interface TurnMetadata {
  tokens: number;
  latency_ms: number;
  context_expanded: boolean;
  research_sources?: string[];
  sentences_generated?: number;
}

export interface ResearchResult {
  topics: string[];
  content: string;
  sources: ResearchSource[];
  timestamp: string;
  cached: boolean;
}

export interface ResearchSource {
  url: string;
  title: string;
  type: string;
  reliability: 'high' | 'medium' | 'low';
}

export interface AnachronismResult {
  detected: boolean;
  type: 'post_death' | 'too_ancient' | 'future_tech';
  entity: string;
  characterDeathYear: number;
  entityYear: number;
  educationalNote: string;
  suggestion?: string;
}

// src/types/session.types.ts

export interface Session {
  id: string;
  character: Character;
  turns: ConversationTurn[];
  status: SessionStatus;
  created_at: string;
  updated_at: string;
  completed_at?: string;
}

export type SessionStatus = 'active' | 'paused' | 'completed';

export interface ConversationExport {
  session: SessionInfo;
  conversation: ConversationTurn[];
  insights: ConversationInsights;
  metadata: ExportMetadata;
}

export interface SessionInfo {
  id: string;
  character: {
    id: string;
    name: string;
    period: string;
    category: string;
  };
  duration_minutes: number;
  message_count: number;
  start_time: string;
  end_time?: string;
  status: SessionStatus;
}

export interface ConversationInsights {
  topics_discussed: string[];
  historical_periods_mentioned: string[];
  key_quotes: string[];
  facts_learned: FactLearned[];
  context_expansions: number;
}

export interface FactLearned {
  fact: string;
  source: string;
  confidence: 'verified' | 'interpretation';
  turn: number;
  category: string;
}

export interface ExportMetadata {
  total_tokens_used: number;
  research_queries: string[];
  audio_files: string[];
  model_used: string;
  export_date: string;
}
```

### 5.6 Dependencias y Configuración

**package.json:**

```json
{
  "name": "historical-conversations",
  "version": "1.0.0",
  "description": "Conversaciones inmersivas con personajes históricos",
  "main": "dist/cli/index.js",
  "bin": {
    "history-chat": "./dist/cli/index.js"
  },
  "scripts": {
    "build": "tsc",
    "dev": "ts-node src/cli/index.ts",
    "start": "node dist/cli/index.js",
    "test": "jest",
    "test:watch": "jest --watch",
    "lint": "eslint src --ext .ts",
    "format": "prettier --write 'src/**/*.ts'"
  },
  "dependencies": {
    "@anthropic-ai/sdk": "^0.30.0",
    "commander": "^12.0.0",
    "chalk": "^5.3.0",
    "ora": "^8.0.0",
    "inquirer": "^9.2.0",
    "node-speaker": "^0.5.5",
    "fluent-ffmpeg": "^2.1.2",
    "axios": "^1.6.0",
    "cheerio": "^1.0.0-rc.12",
    "turndown": "^7.1.2",
    "date-fns": "^3.0.0",
    "dotenv": "^16.4.0",
    "zod": "^3.22.0"
  },
  "devDependencies": {
    "@types/node": "^20.11.0",
    "@types/jest": "^29.5.0",
    "@types/inquirer": "^9.0.0",
    "typescript": "^5.3.0",
    "ts-node": "^10.9.0",
    "jest": "^29.7.0",
    "ts-jest": "^29.1.0",
    "eslint": "^8.56.0",
    "@typescript-eslint/eslint-plugin": "^6.19.0",
    "@typescript-eslint/parser": "^6.19.0",
    "prettier": "^3.2.0"
  },
  "engines": {
    "node": ">=20.0.0"
  }
}
```

**tsconfig.json:**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "commonjs",
    "lib": ["ES2022"],
    "outDir": "./dist",
    "rootDir": "./src",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true,
    "declaration": true,
    "declarationMap": true,
    "sourceMap": true,
    "moduleResolution": "node",
    "types": ["node", "jest"],
    "baseUrl": "./",
    "paths": {
      "@/*": ["src/*"]
    }
  },
  "include": ["src/**/*"],
  "exclude": ["node_modules", "dist", "**/*.test.ts"]
}
```

**.env.example:**

```bash
# Anthropic API
ANTHROPIC_API_KEY=your_anthropic_api_key_here

# Brave Search API (para research)
BRAVE_SEARCH_API_KEY=your_brave_search_key_here

# TTS Configuration
TTS_DEVICE=cuda  # or 'cpu'
TTS_MODEL_PATH=./models/xtts_v2

# Application Settings
LOG_LEVEL=info
CACHE_ENABLED=true
MAX_CONTEXT_TOKENS=200000

# Audio Settings
AUDIO_ENABLED=true
AUDIO_SAMPLE_RATE=22050
```

---

## 6. EXPERIENCIA DE USUARIO

### 6.1 Flujo Principal - Sesión Completa

```bash
$ npm run dev

CONVERSACIONES HISTÓRICAS
══════════════════════════════════════════════════════════════

Personajes disponibles:
  1. Emiliano Zapata     [Política México, 1879-1919]
  2. Marie Curie         [Ciencia, 1867-1934]
  3. Nikola Tesla        [Tecnología, 1856-1943]

  + Agregar nuevo personaje
  Ver conversaciones anteriores

Elige [1-3, +]: 1

Cargando contexto de Emiliano Zapata...
Listo

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
CONVERSACIÓN CON EMILIANO ZAPATA
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Emiliano Zapata:
Buenas, compañero. Soy Emiliano Zapata Salazar, de Anenecuilco,
Morelos. Me dicen que tiene preguntas sobre la lucha por la tierra.
Adelante, pregunte lo que guste.

[Audio reproduciéndose...]

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Tú: ¿Por qué decidiste levantarte en armas contra el gobierno?

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Emiliano Zapata:
Mire, compañero, no fue decisión fácil. Pero cuando un hombre ve
que le quitan sus tierras, las tierras de sus abuelos, las que han
trabajado por generaciones... ¿qué le queda? Los hacendados, con
sus papeles y sus leyes hechas a su conveniencia, nos despojaron.
Nos dejaron sin nada. Sin tierra, el campesino no es nada. No puede
alimentar a su familia, no tiene dignidad.

[Audio reproduciéndose...]

Madero prometió devolvernos las tierras cuando hizo su revolución
contra don Porfirio. Pero ya en el poder, se olvidó de nosotros.
Las promesas de los políticos son como el viento, compañero. Por
eso escribimos el Plan de Ayala. Por eso tomamos las armas.
Preferimos morir de pie que vivir de rodillas.

[Audio reproduciéndose...]

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Tú: ¿Qué era exactamente el Plan de Ayala?

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

[Buscando información adicional...]

Emiliano Zapata:
El Plan de Ayala, compañero, es nuestra declaración de principios.
Lo proclamamos en noviembre de 1911, cuando quedó claro que Madero
nos había traicionado. Ahí establecemos que las tierras robadas a
los pueblos deben ser devueltas inmediatamente. No mañana, no cuando
les convenga a los políticos. ¡Inmediatamente!

[Audio reproduciéndose...]

También dice que los hacendados que se opongan verán expropiadas
dos terceras partes de sus propiedades para repartirlas entre los
pueblos que no tienen tierra. Y lo más importante: reconocemos como
jefe de la revolución a Pascual Orozco, porque Madero dejó de
representarnos.

[Audio reproduciéndose...]

"Tierra y Libertad" no es solo un grito, compañero. Es nuestro
programa de gobierno. Sin tierra no hay libertad.

[Audio reproduciéndose...]

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Comandos disponibles:
  /pausar    - Pausar conversación
  /terminar  - Finalizar y exportar
  /ayuda     - Mostrar comandos

Tú: /terminar

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Generando resumen de conversación...

RESUMEN DE CONVERSACIÓN CON EMILIANO ZAPATA
══════════════════════════════════════════════════════════════

Duración total: 12 minutos
Mensajes intercambiados: 6
Hechos históricos aprendidos: 8

TEMAS DISCUTIDOS:
• Motivaciones para levantarse en armas
• Plan de Ayala (1911)
• Traición de Madero
• Reforma agraria
• Filosofía zapatista

CITAS MEMORABLES:
"Preferimos morir de pie que vivir de rodillas"
"Sin tierra, el campesino no es nada"
"Tierra y Libertad no es solo un grito, es nuestro programa"

HECHOS APRENDIDOS:
1. El Plan de Ayala fue proclamado en noviembre de 1911
2. Proponía devolución inmediata de tierras a pueblos despojados
3. Expropiación de 2/3 de propiedades de hacendados opositores
4. Reconocía a Pascual Orozco como jefe de la revolución
5. Surgió como respuesta a promesas incumplidas de Madero
6. Los zapatistas priorizaban reforma agraria sobre política
7. Anenecuilco fue el pueblo natal de Zapata en Morelos
8. El lema "Tierra y Libertad" era programa de gobierno

EXPANSIONES DE CONTEXTO: 1
• Detalles específicos del Plan de Ayala (vía web research)

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Conversación guardada en:
   ./sessions/zapata-20250208-143022/

conversation.json  (export completo)
audio/             (6 archivos .mp3)

¡Tierra y Libertad, compañero!

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Presiona Enter para volver al menú principal...
```

### 6.2 Flujo de Creación de Personaje

```bash
$ npm run dev

CONVERSACIONES HISTÓRICAS
══════════════════════════════════════════════════════════════

Personajes disponibles:
  1. Emiliano Zapata
  2. Marie Curie
  3. Nikola Tesla

  + Agregar nuevo personaje

Elige: +

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
CREAR NUEVO PERSONAJE
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Nombre completo: Frida Kahlo

Años de vida (formato: YYYY-YYYY): 1907-1954

Categoría:
  1. Política
  2. Ciencia
  3. Arte
  4. Filosofía
  5. Tecnología

Elige categoría [1-5]: 3

URL de fuente principal (opcional, Enter para omitir):
https://es.wikipedia.org/wiki/Frida_Kahlo

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Investigando y preparando contexto...

Buscando fuentes confiables...
   Wikipedia español
   Fuente proporcionada
   Biografías académicas (3 encontradas)

Extrayendo información biográfica...
   [████████████████████████████████] 100%

   Infancia y familia
   Formación artística
   Relaciones personales
   Obra artística principal
   Contexto histórico (México post-revolucionario)
   Legado e influencia

Generando perfil de personalidad...
   Tono: Apasionado, íntimo, sin filtros
   Expresiones características identificadas
   Temas de confianza/pasión detectados

Configurando voz (predeterminada)...
   Voz femenina mexicana

Validando suficiencia de contexto...
   Total palabras: 4,237
   Cobertura biográfica: Completa
   Fuentes confiables: 4
   Citas auténticas: 8 encontradas

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

¡Frida Kahlo agregada exitosamente!

Archivos generados:
  ./characters/frida-kahlo/
    ├── context/
    │   ├── 01-biografia/
    │   ├── 02-obra-artistica/
    │   ├── 03-relaciones/
    │   └── 04-legado/
    ├── personality.json
    ├── metadata.json
    └── voice_config.json

¿Comenzar conversación ahora? [S/n]: S

Cargando contexto de Frida Kahlo...
Listo

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Frida Kahlo:
Bueno, pues aquí estoy. Frida Kahlo de Rivera, aunque algunos días
prefiero pensar en mí como Frida Kahlo a secas. ¿Qué quieres saber?
No tengo problema en hablar de lo que sea. La vida, el amor, el
dolor... todo es arte, ¿no?

[Audio reproduciéndose...]

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Tú: _
```

### 6.3 Comandos CLI

```bash
# Iniciar nueva conversación
$ npm run dev
$ ts-node src/cli/index.ts

# Retomar conversación pausada
$ npm run dev -- --session=zapata-20250208-143022
$ ts-node src/cli/index.ts --session=zapata-20250208-143022

# Listar conversaciones guardadas
$ npm run dev -- --list
$ ts-node src/cli/index.ts --list

# Modo solo-texto (sin audio)
$ npm run dev -- --no-audio
$ ts-node src/cli/index.ts --no-audio

# Eliminar conversación
$ npm run dev -- --delete=zapata-20250208-143022
$ ts-node src/cli/index.ts --delete=zapata-20250208-143022

# Ver información de personaje
$ npm run dev -- --character-info=emiliano-zapata
$ ts-node src/cli/index.ts --character-info=emiliano-zapata

# Modo debug (logs verbose)
$ npm run dev -- --debug
$ ts-node src/cli/index.ts --debug
```

### 6.4 Comandos In-Conversation

Durante una conversación activa:

```
/pausar          - Pausar y guardar progreso
/terminar        - Finalizar y exportar JSON
/ayuda           - Mostrar todos los comandos
/info            - Info del personaje actual
/contexto        - Ver qué contexto está cargado
/research        - Ver queries de research realizadas
/audio off       - Deshabilitar audio temporalmente
/audio on        - Re-habilitar audio
Ctrl+C           - Salir sin guardar (confirmación)
Ctrl+D           - Finalizar (igual que /terminar)
```

### 6.5 Manejo de Errores - UX

**Error: No GPU disponible**
```
ADVERTENCIA: GPU no detectada

Coqui XTTS funcionará en modo CPU, lo cual es significativamente
más lento (~8-12 segundos por frase vs ~2-3 segundos en GPU).

Opciones:
  1. Continuar con CPU (audio más lento)
  2. Deshabilitar audio (solo texto)
  3. Cancelar

Elige [1-3]: _
```

**Error: API de Claude sin respuesta**
```
Error: No se pudo conectar con Claude API

Posibles causas:
  • Clave API inválida o expirada
  • Sin conexión a internet
  • Límite de rate alcanzado

Revisa tu .env y conexión.

Presiona Enter para reintentar o Ctrl+C para salir...
```

**Error: Research fallido**
```
No se pudo expandir contexto automáticamente

Continuando con contexto disponible. La respuesta podría ser
menos detallada de lo habitual.

[Conversación continúa normalmente]
```

**Error: TTS falla pero texto OK**
```
Audio temporalmente deshabilitado

Continuando en modo solo-texto.

[Conversación continúa sin audio]
```

---

## 7. ESPECIFICACIONES DE DATOS

### 7.1 Ejemplo Completo de conversation.json

```json
{
  "session": {
    "id": "zapata-20250208-143022",
    "character": {
      "id": "emiliano-zapata",
      "name": "Emiliano Zapata Salazar",
      "period": "1879-1919",
      "category": "política"
    },
    "duration_minutes": 12,
    "message_count": 6,
    "start_time": "2025-02-08T14:30:22Z",
    "end_time": "2025-02-08T14:42:18Z",
    "status": "completed"
  },

  "conversation": [
    {
      "turn": 1,
      "speaker": "zapata",
      "text": "Buenas, compañero. Soy Emiliano Zapata Salazar, de Anenecuilco, Morelos. Me dicen que tiene preguntas sobre la lucha por la tierra. Adelante, pregunte lo que guste.",
      "timestamp": "2025-02-08T14:30:25Z",
      "audio_files": [
        "./audio/turn-001-1.mp3",
        "./audio/turn-001-2.mp3"
      ],
      "metadata": {
        "tokens": 87,
        "latency_ms": 2340,
        "sentences_generated": 2,
        "context_expanded": false
      }
    },
    {
      "turn": 2,
      "speaker": "user",
      "text": "¿Por qué decidiste levantarte en armas contra el gobierno?",
      "timestamp": "2025-02-08T14:31:05Z"
    },
    {
      "turn": 3,
      "speaker": "zapata",
      "text": "Mire, compañero, no fue decisión fácil. Pero cuando un hombre ve que le quitan sus tierras, las tierras de sus abuelos, las que han trabajado por generaciones... ¿qué le queda? Los hacendados, con sus papeles y sus leyes hechas a su conveniencia, nos despojaron. Nos dejaron sin nada. Sin tierra, el campesino no es nada. No puede alimentar a su familia, no tiene dignidad.\n\nMadero prometió devolvernos las tierras cuando hizo su revolución contra don Porfirio. Pero ya en el poder, se olvidó de nosotros. Las promesas de los políticos son como el viento, compañero. Por eso escribimos el Plan de Ayala. Por eso tomamos las armas. Preferimos morir de pie que vivir de rodillas.",
      "timestamp": "2025-02-08T14:31:12Z",
      "audio_files": [
        "./audio/turn-003-1.mp3",
        "./audio/turn-003-2.mp3",
        "./audio/turn-003-3.mp3",
        "./audio/turn-003-4.mp3"
      ],
      "metadata": {
        "tokens": 198,
        "latency_ms": 3120,
        "sentences_generated": 4,
        "context_expanded": false
      }
    },
    {
      "turn": 4,
      "speaker": "user",
      "text": "¿Qué era exactamente el Plan de Ayala?",
      "timestamp": "2025-02-08T14:32:48Z"
    },
    {
      "turn": 5,
      "speaker": "zapata",
      "text": "El Plan de Ayala, compañero, es nuestra declaración de principios. Lo proclamamos en noviembre de 1911, cuando quedó claro que Madero nos había traicionado. Ahí establecemos que las tierras robadas a los pueblos deben ser devueltas inmediatamente. No mañana, no cuando les convenga a los políticos. ¡Inmediatamente!\n\nTambién dice que los hacendados que se opongan verán expropiadas dos terceras partes de sus propiedades para repartirlas entre los pueblos que no tienen tierra. Y lo más importante: reconocemos como jefe de la revolución a Pascual Orozco, porque Madero dejó de representarnos.\n\n\"Tierra y Libertad\" no es solo un grito, compañero. Es nuestro programa de gobierno. Sin tierra no hay libertad.",
      "timestamp": "2025-02-08T14:32:55Z",
      "audio_files": [
        "./audio/turn-005-1.mp3",
        "./audio/turn-005-2.mp3",
        "./audio/turn-005-3.mp3"
      ],
      "metadata": {
        "tokens": 221,
        "latency_ms": 4580,
        "sentences_generated": 3,
        "context_expanded": true,
        "research_sources": [
          "https://es.wikipedia.org/wiki/Plan_de_Ayala",
          "https://www.inehrm.gob.mx/work/models/inehrm/Resource/469/1/images/Plan_de_Ayala.pdf"
        ]
      }
    },
    {
      "turn": 6,
      "speaker": "user",
      "text": "/terminar",
      "timestamp": "2025-02-08T14:42:15Z"
    }
  ],

  "insights": {
    "topics_discussed": [
      "Motivaciones para levantarse en armas",
      "Plan de Ayala",
      "Traición de Madero",
      "Reforma agraria",
      "Filosofía zapatista"
    ],
    "historical_periods_mentioned": [
      "1910 (inicio Revolución)",
      "1911 (Plan de Ayala)",
      "Porfiriato"
    ],
    "key_quotes": [
      "Preferimos morir de pie que vivir de rodillas",
      "Sin tierra, el campesino no es nada",
      "Las promesas de los políticos son como el viento",
      "Tierra y Libertad no es solo un grito, es nuestro programa de gobierno"
    ],
    "facts_learned": [
      {
        "fact": "El Plan de Ayala fue proclamado en noviembre de 1811",
        "source": "web-research",
        "confidence": "verified",
        "turn": 5,
        "category": "documentos históricos"
      },
      {
        "fact": "El Plan proponía devolución inmediata de tierras a pueblos despojados",
        "source": "characters/emiliano-zapata/context/02-revolucion/plan-ayala-1911.md",
        "confidence": "verified",
        "turn": 5,
        "category": "ideología"
      },
      {
        "fact": "Expropiación de 2/3 de propiedades de hacendados opositores",
        "source": "web-research",
        "confidence": "verified",
        "turn": 5,
        "category": "reforma agraria"
      },
      {
        "fact": "El Plan reconocía a Pascual Orozco como jefe de la revolución",
        "source": "web-research",
        "confidence": "verified",
        "turn": 5,
        "category": "alianzas políticas"
      },
      {
        "fact": "Surgió como respuesta a promesas incumplidas de Madero",
        "source": "characters/emiliano-zapata/context/02-revolucion/rupturas.md",
        "confidence": "verified",
        "turn": 3,
        "category": "motivaciones"
      },
      {
        "fact": "Los zapatistas priorizaban reforma agraria sobre política urbana",
        "source": "characters/emiliano-zapata/context/05-legado/impacto-historico.md",
        "confidence": "interpretation",
        "turn": 3,
        "category": "ideología"
      },
      {
        "fact": "Anenecuilco fue el pueblo natal de Zapata en Morelos",
        "source": "characters/emiliano-zapata/context/01-biografia/infancia-familia.md",
        "confidence": "verified",
        "turn": 1,
        "category": "biografía"
      },
      {
        "fact": "Tierra y Libertad era lema y programa de gobierno zapatista",
        "source": "characters/emiliano-zapata/context/02-revolucion/plan-ayala-1911.md",
        "confidence": "verified",
        "turn": 5,
        "category": "ideología"
      }
    ],
    "context_expansions": 1
  },

  "metadata": {
    "total_tokens_used": 4893,
    "research_queries": [
      "Emiliano Zapata Plan de Ayala 1911 contenido específico"
    ],
    "audio_files": [
      "./audio/turn-001-1.mp3",
      "./audio/turn-001-2.mp3",
      "./audio/turn-003-1.mp3",
      "./audio/turn-003-2.mp3",
      "./audio/turn-003-3.mp3",
      "./audio/turn-003-4.mp3",
      "./audio/turn-005-1.mp3",
      "./audio/turn-005-2.mp3",
      "./audio/turn-005-3.mp3"
    ],
    "model_used": "claude-opus-4-20251101",
    "export_date": "2025-02-08T14:42:18Z"
  }
}
```

### 7.2 Research Cache Schema

```json
{
  "cache_key": "zapata-plan-ayala-contenido",
  "topics": ["Plan de Ayala", "contenido específico", "1911"],
  "character_id": "emiliano-zapata",
  "content": "El Plan de Ayala fue proclamado el 28 de noviembre de 1911...",
  "sources": [
    {
      "url": "https://es.wikipedia.org/wiki/Plan_de_Ayala",
      "title": "Plan de Ayala - Wikipedia",
      "type": "wikipedia",
      "reliability": "high",
      "accessed_at": "2025-02-08T14:32:52Z"
    },
    {
      "url": "https://www.inehrm.gob.mx/work/models/inehrm/Resource/469/1/images/Plan_de_Ayala.pdf",
      "title": "Plan de Ayala (Documento Original)",
      "type": "primary_document",
      "reliability": "high",
      "accessed_at": "2025-02-08T14:32:53Z"
    }
  ],
  "created_at": "2025-02-08T14:32:54Z",
  "expires_at": "2025-03-08T14:32:54Z",
  "hit_count": 1,
  "last_used": "2025-02-08T14:32:54Z"
}
```

---

## 8. PLAN DE IMPLEMENTACIÓN

### 8.1 Roadmap por Fases

#### **FASE 1: FUNDACIÓN (Semanas 1-2)**

**Objetivo:** Core funcional sin audio

**Sprint 1.1 - Setup & Infraestructura (Días 1-3)**
- [ ] Setup repositorio y estructura de proyecto
- [ ] Configuración TypeScript + linting
- [ ] Dependencias base (Anthropic SDK, Commander, Chalk)
- [ ] Sistema de configuración (.env)
- [ ] Logger básico

**Sprint 1.2 - Character System (Días 4-7)**
- [ ] Character class & interfaces
- [ ] CharacterManager (load, validate)
- [ ] Crear 3 personajes base manualmente:
  - Emiliano Zapata (contexto completo)
  - Marie Curie (contexto básico)
  - Nikola Tesla (contexto básico)
- [ ] Personality prompt builder
- [ ] Unit tests para Character system

**Sprint 1.3 - Conversation Engine (Días 8-12)**
- [ ] ConversationEngine class
- [ ] Claude API integration con streaming
- [ ] AnachronismDetector básico
- [ ] Sistema de mensajes y turnos
- [ ] CLI básico (selector de personaje + chat)

**Sprint 1.4 - Session Management (Días 13-14)**
- [ ] SessionManager (create, save, load)
- [ ] Export a JSON (formato B)
- [ ] Comandos /pausar y /terminar
- [ ] Listado de sesiones

**Entregable Fase 1:** Sistema funcional solo-texto con 3 personajes

---

#### **FASE 2: AUDIO LOCAL (Semanas 3-4)**

**Sprint 2.1 - TTS Setup (Días 15-17)**
- [ ] Instalar y configurar Coqui XTTS v2
- [ ] LocalTTS class wrapper
- [ ] Generar/obtener voice samples base
- [ ] Voice config por personaje
- [ ] Tests de síntesis básica

**Sprint 2.2 - Streaming Pipeline (Días 18-21)**
- [ ] StreamingPipeline class
- [ ] Detección de fin de frase
- [ ] Generación paralela de audio
- [ ] AudioPlayer integration
- [ ] Buffer management

**Sprint 2.3 - Integration (Días 22-24)**
- [ ] Integrar audio en ConversationEngine
- [ ] Guardar referencias .mp3 en JSON
- [ ] Modo --no-audio
- [ ] Fallbacks para errores de TTS
- [ ] Optimización de latencia

**Sprint 2.4 - Polish (Días 25-28)**
- [ ] UX mejorada (indicadores de audio)
- [ ] Manejo de errores robusto
- [ ] Performance tuning
- [ ] Testing end-to-end con audio

**Entregable Fase 2:** Sistema completo con audio funcional

---

#### **FASE 3: RESEARCH AUTOMÁTICO (Semanas 5-6)**

**Sprint 3.1 - Web Search Integration (Días 29-31)**
- [ ] Brave Search API setup
- [ ] WebSearchClient class
- [ ] ContentExtractor (cheerio + turndown)
- [ ] SourceValidator (reliability scoring)

**Sprint 3.2 - Context Expansion (Días 32-35)**
- [ ] ContextExpander class
- [ ] Knowledge gap detection con Claude
- [ ] Research cache system
- [ ] Integration en ConversationEngine

**Sprint 3.3 - Character Creator (Días 36-40)**
- [ ] CharacterCreator class
- [ ] Auto-research pipeline
- [ ] Context file generation
- [ ] Personality inference
- [ ] CLI para creación (+)

**Sprint 3.4 - Refinamiento (Días 41-42)**
- [ ] Optimizar latencia de research
- [ ] Mejor UX para indicadores de research
- [ ] Validación de calidad de contexto generado
- [ ] Testing de creación automática

**Entregable Fase 3:** Sistema completo con auto-research y creación de personajes

---

### 8.2 Dependencias entre Componentes

```
FASE 1 (Texto)
│
├─ Character System ────┐
│                        ├──> FASE 2 (Audio)
├─ Conversation Engine ─┤    │
│                        │    ├─ TTS Integration
└─ Session Management ──┘    │
                             └─ Streaming Pipeline
                                      │
                                      ▼
                              FASE 3 (Research)
                                      │
                              ├─ Context Expander
                              ├─ Character Creator
                              └─ Cache System
```

### 8.3 Criterios de Completitud por Fase

**Fase 1 - DONE cuando:**
- [ ] Puedo seleccionar personaje e iniciar conversación
- [ ] Las respuestas son auténticas y en carácter
- [ ] Puedo pausar y retomar conversaciones
- [ ] JSON export contiene toda la información
- [ ] 3 personajes funcionando correctamente

**Fase 2 - DONE cuando:**
- [ ] Audio se genera y reproduce durante conversación
- [ ] Latencia aceptable (<3 seg primer audio en GPU)
- [ ] Fallback a solo-texto funciona sin errores
- [ ] Audio se guarda referenciado en JSON
- [ ] Cada personaje tiene voz distintiva

**Fase 3 - DONE cuando:**
- [ ] Research automático se activa cuando faltan datos
- [ ] Nuevo personaje se crea en <30 seg
- [ ] Cache funciona y reduce latencia en queries repetidas
- [ ] Contexto generado es suficiente para conversación de calidad
- [ ] Todo integrado end-to-end sin bugs

---

## 9. MÉTRICAS DE ÉXITO

### 9.1 KPIs Técnicos

| Métrica | Target Fase 1 | Target Fase 2 | Target Fase 3 |
|---------|--------------|--------------|--------------|
| Primera palabra visible | <1 seg | <1 seg | <1 seg |
| Primer audio | N/A | <3 seg (GPU) | <3 seg (GPU) |
| Respuesta completa | <5 seg | <15 seg | <20 seg |
| Research expansion | N/A | N/A | <5 seg |
| Personaje creado | N/A | N/A | <30 seg |
| Uptime (sin crashes) | 99% | 99% | 99% |
| Memory usage | <200MB | <1GB (con TTS) | <1GB |

### 9.2 KPIs de Calidad

| Métrica | Target | Medición |
|---------|--------|----------|
| Autenticidad de respuestas | >90% satisfacción | Self-assessment |
| Detección de anacronismos | >95% | Test cases |
| Calidad de audio | Inteligible, natural | Self-assessment |
| Research accuracy | >90% info correcta | Manual review |
| Contexto generado sufficient | >95% | Validation check |

### 9.3 KPIs de Uso

| Métrica | Target | Medición |
|---------|--------|----------|
| Sesiones por semana | >3 | Session count |
| Duración promedio | >20 min | Session metadata |
| Personajes activos | >5 | Character count |
| Conversaciones completadas vs pausadas | >60% completadas | Status tracking |

---

## 10. RIESGOS Y MITIGACIONES

### 10.1 Riesgos Técnicos

| Riesgo | Probabilidad | Impacto | Mitigación |
|--------|-------------|---------|------------|
| TTS latencia alta en CPU | Alta | Alto | Modo solo-texto, streaming |
| API rate limits Claude | Media | Alto | Exponential backoff, cache |
| Contexto insuficiente para personaje nuevo | Media | Medio | Validación mínima, logging |
| Brave Search resultados irrelevantes | Baja | Medio | Source filtering, fallback Wikipedia |
| Audio quality inconsistente | Media | Medio | Voice sample quality check |
| Context window overflow | Baja | Alto | Resúmenes automáticos |

### 10.2 Riesgos de Producto

| Riesgo | Probabilidad | Impacto | Mitigación |
|--------|-------------|---------|------------|
| Respuestas históricamente incorrectas | Media | Alto | Source verification, review logging |
| Personaje "rompe carácter" | Media | Medio | Strong system prompt, testing |
| Conversación monótona/repetitiva | Baja | Medio | Variety en personality prompts |
| Research retorna info moderna | Baja | Medio | Temporal filtering |

### 10.3 Riesgos Operativos

| Riesgo | Probabilidad | Impacto | Mitigación |
|--------|-------------|---------|------------|
| Costo de API inesperado | Baja | Medio | Token tracking, alerts |
| Modelo XTTS descontinuado | Baja | Alto | Abstraer TTS interface |
| Brave Search API changes | Baja | Medio | Abstraer search interface |
| Dependency security vulnerabilities | Media | Medio | npm audit, renovate bot |

---

## APÉNDICES

### A. Glosario

| Término | Definición |
|---------|-----------|
| **Anacronismo** | Pregunta sobre eventos que ocurrieron después de la muerte del personaje |
| **Context Expansion** | Proceso de búsqueda automática de información adicional |
| **Knowledge Gap** | Momento en que el sistema detecta que no tiene suficiente información |
| **Turn** | Un mensaje individual en la conversación (usuario o personaje) |
| **Session** | Conversación completa desde inicio hasta /terminar o /pausar |
| **Voice Sample** | Archivo .wav usado para clonar la voz del personaje |
| **XTTS** | Cross-lingual Text-To-Speech - modelo de Coqui AI |

### B. Referencias

1. [Anthropic Claude API Documentation](https://docs.anthropic.com)
2. [Coqui XTTS v2 Documentation](https://github.com/coqui-ai/TTS)
3. [Brave Search API](https://api.search.brave.com/app/documentation/web-search)
4. [Commander.js](https://github.com/tj/commander.js)
5. [TypeScript 5.0 Documentation](https://www.typescriptlang.org/docs/)

### C. Changelog del PRD

| Versión | Fecha | Cambios |
|---------|-------|---------|
| 1.0 | 2025-02-08 | Documento inicial completo |
