let transcriberPromise: Promise<any> | null = null

export interface TranscriptSegment {
  start: number
  end: number
  text: string
}

export function formatTimestamp(seconds: number): string {
  const mins = Math.floor(seconds / 60)
  const secs = Math.floor(seconds % 60)
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
}

export async function transcribeAudioBuffer(
  audio: Float32Array,
  onProgress?: (progress: number, message: string) => void,
): Promise<{ formattedText: string; segments: TranscriptSegment[] }> {
  onProgress?.(8, 'Loading the free local speech model (downloads once)…')

  if (!transcriberPromise) {
    transcriberPromise = (async () => {
      // Bypass Next.js/Turbopack bundling which breaks @xenova/transformers Object.keys
      const dynamicImport = new Function('url', 'return import(url)')
      const { env, pipeline } = await dynamicImport(
        'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.4.0',
      )

      env.allowLocalModels = false
      env.useBrowserCache = true

      return pipeline('automatic-speech-recognition', 'onnx-community/whisper-tiny.en', {
        dtype: 'q8',
        device: 'wasm',
        progress_callback: (info: { progress?: number; status?: string }) => {
          if (typeof info?.progress === 'number') {
            const pct = Math.max(8, Math.min(60, Math.round(info.progress * 0.6)))
            onProgress?.(
              pct,
              info.status === 'ready' ? 'Model ready' : `Downloading model (${Math.round(info.progress)}%)…`,
            )
          }
        },
      })
    })().catch((err) => {
      transcriberPromise = null
      throw err
    })
  }

  const transcriber = await transcriberPromise
  onProgress?.(65, 'Transcribing lecture audio with timestamps…')

  const output = await transcriber(audio, {
    chunk_length_s: 30,
    stride_length_s: 5,
    return_timestamps: true,
  })

  const chunks = Array.isArray(output?.chunks) ? output.chunks : []
  const segments: TranscriptSegment[] = chunks.map((chunk: any) => ({
    start: Array.isArray(chunk.timestamp) && typeof chunk.timestamp[0] === 'number' ? chunk.timestamp[0] : 0,
    end: Array.isArray(chunk.timestamp) && typeof chunk.timestamp[1] === 'number' ? chunk.timestamp[1] : 0,
    text: String(chunk.text || '').trim(),
  }))

  const formattedText =
    segments.length > 0
      ? segments.map((seg) => `[${formatTimestamp(seg.start)}] ${seg.text}`).join('\n\n')
      : String(output?.text || '').trim()

  onProgress?.(100, 'Transcription complete!')
  return { formattedText, segments }
}
