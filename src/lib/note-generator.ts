export type CustomBlock =
  | {
      id: string
      type: 'text'
      heading: string
      body: string
    }
  | {
      id: string
      type: 'table'
      heading: string
      headers: string[]
      rows: string[][]
    }
  | {
      id: string
      type: 'chart'
      heading: string
      chartType: 'bar' | 'line' | 'pie'
      data: Array<{ label: string; value: number }>
    }

export interface FloatingImage {
  id: string
  src: string
  caption?: string
  x: number
  y: number
  width: number
}

export interface AestheticNote {
  id: string
  title: string
  date: string
  notebookId?: string
  subtitleQuote: string
  overview: {
    heading: string
    body: string
    highlightedPhrases: string[]
  }
  goalsOrTakeaways: {
    heading: string
    bullets: Array<{ lead: string; rest: string; highlight?: string }>
  }
  memoryTrick: {
    letters: string[]
    lines: string[]
  }
  categories: {
    heading: string
    rootLabel: string
    items: Array<{ title: string; subtitle: string; detail: string }>
  }
  coreConcepts: {
    heading: string
    items: Array<{ term: string; description: string }>
  }
  processFlow: {
    heading: string
    steps: Array<{ stepNumber: number; title: string; detail: string }>
    keyPoint: string
  }
  comparison: {
    heading: string
    leftHeader: string
    rightHeader: string
    rows: Array<{ left: string; right: string }>
  }
  importantTerms: Array<{ term: string; definition: string }>
  attachedSlides: string[]
  sourceTranscriptId?: string
  customBlocks?: CustomBlock[]
  floatingImages?: FloatingImage[]
  sectionOrder?: string[]
  hiddenSections?: string[]
  blockStyles?: Record<string, { widthPct?: number; bgColor?: string; headerColor?: string }>
  docHtml?: string
  pageSetup?: {
    paperStyle: 'blank' | 'ruled' | 'dotted' | 'grid' | 'cream'
    pageSize: 'a4' | 'letter' | 'wide'
    margins: 'compact' | 'standard' | 'wide'
  }
}

export function stripNonSpeechTags(text: string): string {
  return text
    .replace(/\[(?:MUSIC|APPLAUSE|LAUGHTER|BLANK_AUDIO|INAUDIBLE|SILENCE|NOISE|CHEERING|COUGH|SIGH)[^\]]*\]/gi, ' ')
    .replace(/\((?:music|applause|laughter|inaudible|silence|noise)[^)]*\)/gi, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim()
}

export function sanitizeAestheticNote(note: AestheticNote): AestheticNote {
  return {
    ...note,
    subtitleQuote: stripNonSpeechTags(note.subtitleQuote),
    overview: {
      ...note.overview,
      body: stripNonSpeechTags(note.overview.body),
    },
    goalsOrTakeaways: {
      ...note.goalsOrTakeaways,
      bullets: note.goalsOrTakeaways.bullets
        .map((b) => ({
          ...b,
          lead: stripNonSpeechTags(b.lead),
          rest: stripNonSpeechTags(b.rest),
        }))
        .filter((b) => (b.lead + b.rest).trim().length > 0),
    },
    memoryTrick: {
      ...note.memoryTrick,
      lines: note.memoryTrick.lines.map(stripNonSpeechTags).filter(Boolean),
    },
    categories: {
      ...note.categories,
      items: note.categories.items.map((item) => ({
        ...item,
        title: stripNonSpeechTags(item.title),
        detail: stripNonSpeechTags(item.detail),
      })),
    },
    coreConcepts: {
      ...note.coreConcepts,
      items: note.coreConcepts.items.map((item) => ({
        ...item,
        term: stripNonSpeechTags(item.term),
        description: stripNonSpeechTags(item.description),
      })),
    },
    processFlow: {
      ...note.processFlow,
      keyPoint: stripNonSpeechTags(note.processFlow.keyPoint),
    },
    importantTerms: note.importantTerms.map((item) => ({
      ...item,
      term: stripNonSpeechTags(item.term),
      definition: stripNonSpeechTags(item.definition),
    })),
  }
}

function cleanTranscriptLines(rawTranscript: string): string[] {
  return rawTranscript
    .split('\n')
    .map((line) =>
      stripNonSpeechTags(
        line
          .replace(/^\[\d{2}:\d{2}\]\s*/, '')
          .replace(/⚠️\s*\[Check:[^\]]+\]\s*/g, ''),
      ),
    )
    .filter((line) => line.length > 0)
}

function extractKeywords(sentences: string[]): string[] {
  const stopWords = new Set([
    'the', 'and', 'for', 'that', 'this', 'with', 'from', 'your', 'have', 'are',
    'was', 'were', 'been', 'being', 'will', 'would', 'could', 'should', 'into',
    'about', 'just', 'like', 'when', 'what', 'which', 'their', 'there', 'they',
    'them', 'then', 'than', 'also', 'some', 'more', 'very', 'here', 'going', 'music',
  ])
  const freq = new Map<string, number>()
  for (const sentence of sentences) {
    const words = sentence.match(/\b[a-zA-Z]{4,}\b/g) || []
    for (const w of words) {
      const lower = w.toLowerCase()
      if (!stopWords.has(lower)) {
        freq.set(w, (freq.get(w) || 0) + 1)
      }
    }
  }
  return Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([word]) => word[0].toUpperCase() + word.slice(1))
}

export function generateAestheticNoteFromTranscript(params: {
  title: string
  transcriptText: string
  attachedSlideNames?: string[]
  sourceTranscriptId?: string
  notebookId?: string
}): AestheticNote {
  const cleanTitle = (params.title || 'Lecture Study Guide').trim()
  const lines = cleanTranscriptLines(params.transcriptText)
  const fullText = lines.join(' ')
  const sentences = fullText
    .split(/(?<=[.!?])\s+/)
    .map((s) => stripNonSpeechTags(s))
    .filter((s) => s.length > 10)

  const usableSentences =
    sentences.length > 0
      ? sentences
      : lines.length > 0
        ? lines
        : ['Core lecture concepts synthesized from your recorded session and reference materials.']

  const keywords = extractKeywords(usableSentences)
  const primaryTopic = keywords[0] || cleanTitle

  const overviewBody = usableSentences.slice(0, 2).join(' ')
  const highlights = keywords.slice(0, 3)

  const takeawaySentences = usableSentences.slice(1, 6)
  const bullets = (takeawaySentences.length > 0 ? takeawaySentences : usableSentences.slice(0, 3)).map((s, idx) => {
    const words = s.split(/\s+/)
    const lead = words.slice(0, 2).join(' ')
    const rest = words.slice(2).join(' ')
    return {
      lead,
      rest: rest || s,
      highlight: keywords[idx + 1] || words[1],
    }
  })

  const acronymLetters = bullets
    .slice(0, 5)
    .map((b) => (b.lead.replace(/[^a-zA-Z]/g, '')[0] || 'K').toUpperCase())
  const acronymLines = bullets.slice(0, 5).map((b) => `${b.lead} ${b.rest}`.slice(0, 44))

  const categoryItems = [0, 1, 2].map((idx) => {
    const kw = keywords[idx] || `Concept ${idx + 1}`
    const snippet = usableSentences[idx % usableSentences.length] || 'Core pillar covered in lecture.'
    return {
      title: `${idx + 1}. ${kw}`,
      subtitle: idx === 0 ? '(Foundational)' : idx === 1 ? '(Applied)' : '(Advanced)',
      detail: snippet.slice(0, 95) + (snippet.length > 95 ? '…' : ''),
    }
  })

  const conceptItems = (keywords.slice(0, 5).length > 0 ? keywords.slice(0, 5) : ['Core Principle', 'Methodology', 'Application']).map(
    (kw, idx) => ({
      term: kw,
      description:
        usableSentences[(idx + 1) % usableSentences.length]?.slice(0, 110) ||
        `Key mechanism and role of ${kw} discussed during the lecture.`,
    }),
  )

  const flowSteps = [
    { stepNumber: 1, title: 'Capture', detail: 'Gather raw lecture & slide inputs' },
    { stepNumber: 2, title: 'Analyze', detail: `Identify ${primaryTopic} patterns` },
    { stepNumber: 3, title: 'Structure', detail: 'Connect definitions & examples' },
    { stepNumber: 4, title: 'Synthesize', detail: 'Compare core rules & edge cases' },
    { stepNumber: 5, title: 'Review', detail: 'Test recall with memory cues' },
  ]

  return {
    id: crypto.randomUUID(),
    title: cleanTitle.toUpperCase(),
    date: new Date().toISOString().slice(0, 10),
    notebookId: params.notebookId,
    subtitleQuote: `"${(usableSentences[0] || `Understanding the core principles of ${cleanTitle}`).slice(0, 130)}"`,
    overview: {
      heading: `1. What is ${cleanTitle}?`,
      body: overviewBody,
      highlightedPhrases: highlights,
    },
    goalsOrTakeaways: {
      heading: `2. Key Takeaways & Objectives`,
      bullets,
    },
    memoryTrick: {
      letters: acronymLetters.length > 0 ? acronymLetters : ['S', 'T', 'U', 'D', 'Y'],
      lines: acronymLines.length > 0 ? acronymLines : ['Summarize key ideas', 'Test definitions'],
    },
    categories: {
      heading: `3. Core Breakdown of ${primaryTopic}`,
      rootLabel: primaryTopic,
      items: categoryItems,
    },
    coreConcepts: {
      heading: `4. Essential Concepts`,
      items: conceptItems,
    },
    processFlow: {
      heading: `5. How It Works (Concept Flow)`,
      steps: flowSteps,
      keyPoint:
        usableSentences[usableSentences.length - 1]?.slice(0, 130) ||
        'Connecting definitions to real-world examples improves long-term exam retention.',
    },
    comparison: {
      heading: `6. Core Theory vs. Practical Application`,
      leftHeader: 'Core Concept',
      rightHeader: 'Applied Context',
      rows: [
        {
          left: `${keywords[0] || 'Foundational rule'} defines the structure`,
          right: 'Guides step-by-step problem solving',
        },
        {
          left: `${keywords[1] || 'Key mechanism'} explains why it works`,
          right: 'Used to evaluate real-world scenarios',
        },
        {
          left: 'Structured definitions & models',
          right: 'Adapts across edge cases and examples',
        },
      ],
    },
    importantTerms: conceptItems.slice(0, 4).map((c) => ({
      term: c.term,
      definition: c.description,
    })),
    attachedSlides: params.attachedSlideNames || [],
    sourceTranscriptId: params.sourceTranscriptId,
    customBlocks: [],
    sectionOrder: ['top', 'middle', 'flow', 'bottom'],
  }
}
