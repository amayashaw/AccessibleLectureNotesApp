let workerInstance: Worker | null = null

export interface TranscriptSegment {
  start: number
  end: number
  text: string
  flagged?: boolean
  flagReason?: string
}

export function formatTimestamp(seconds: number): string {
  const mins = Math.floor(seconds / 60)
  const secs = Math.floor(seconds % 60)
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
}

function normalizeAudioForWhisper(rawAudio: Float32Array): { audio: Float32Array; overallRms: number } {
  let sumSq = 0
  for (let i = 0; i < rawAudio.length; i++) {
    sumSq += rawAudio[i] * rawAudio[i]
  }
  const rms = Math.sqrt(sumSq / Math.max(1, rawAudio.length))
  if (rms < 0.0001) return { audio: rawAudio, overallRms: rms }

  const targetRms = 0.12
  const gain = Math.min(18, Math.max(1, targetRms / rms))
  const normalized = new Float32Array(rawAudio.length)
  for (let i = 0; i < rawAudio.length; i++) {
    normalized[i] = Math.max(-1, Math.min(1, rawAudio[i] * gain))
  }
  return { audio: normalized, overallRms: targetRms }
}

function getSegmentRms(audio: Float32Array, startSec: number, endSec: number, sampleRate = 16000): number {
  const startIdx = Math.max(0, Math.floor(startSec * sampleRate))
  const endIdx = Math.min(audio.length, Math.ceil(endSec * sampleRate))
  if (endIdx <= startIdx) return 0
  let sumSq = 0
  for (let i = startIdx; i < endIdx; i++) {
    sumSq += audio[i] * audio[i]
  }
  return Math.sqrt(sumSq / (endIdx - startIdx))
}

function analyzeSegmentConfidence(
  seg: { start: number; end: number; text: string },
  prevText: string,
  segmentRms: number,
  overallRms: number,
): { flagged: boolean; flagReason?: string } {
  const text = seg.text.trim()
  const duration = Math.max(0.5, seg.end - seg.start)
  const words = text.split(/\s+/).filter(Boolean)
  const wordsPerSec = words.length / duration

  if (/\[.*?\]|\(.*?\)/.test(text)) {
    return { flagged: true, flagReason: 'Unclear audio marker' }
  }
  if (prevText && text.toLowerCase() === prevText.toLowerCase()) {
    return { flagged: true, flagReason: 'Repeated phrase — verify audio' }
  }
  if (/\b(\w+)(?:\s+\1){1,}\b/i.test(text)) {
    return { flagged: true, flagReason: 'Repeated word — double-check' }
  }
  if (overallRms > 0 && segmentRms > 0 && segmentRms < overallRms * 0.45) {
    return { flagged: true, flagReason: 'Quiet / muffled audio' }
  }
  if (/\b(uh|um|er|ah|hmm)\b/i.test(text) || /\.\.\.|—|-/.test(text)) {
    return { flagged: true, flagReason: 'Hesitation or cut-off phrasing' }
  }
  if (duration >= 3.5 && words.length <= 3) {
    return { flagged: true, flagReason: 'Sparse speech / long pause' }
  }
  if (wordsPerSec > 4.2 && words.length > 5) {
    return { flagged: true, flagReason: 'Fast speech — double-check wording' }
  }
  const hasTechnicalOrProperTerm = words.some(
    (w, idx) => w.replace(/[^a-zA-Z]/g, '').length >= 11 || (idx > 0 && /^[A-Z][a-z]{3,}/.test(w)),
  )
  if (hasTechnicalOrProperTerm) {
    return { flagged: true, flagReason: 'Technical term or proper noun — verify spelling' }
  }

  return { flagged: false }
}

function createInlineWhisperWorker(): Worker {
  const workerScript = `
    let transcriberPromise = null;
    let activeModelName = 'Xenova/whisper-base.en';

    async function loadWhisperPipeline(modelId) {
      if (!transcriberPromise || activeModelName !== modelId) {
        activeModelName = modelId;
        transcriberPromise = (async () => {
          const { env, pipeline } = await import(
            'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.4.0'
          );
          env.allowLocalModels = false;
          env.useBrowserCache = true;
          if (env.backends?.onnx) {
            env.backends.onnx.logLevel = 'error';
            if (env.backends.onnx.wasm) {
              env.backends.onnx.wasm.proxy = false;
            }
          }

          return pipeline('automatic-speech-recognition', modelId, {
            dtype: {
              encoder_model: 'fp16',
              decoder_model_merged: 'q8',
            },
            progress_callback: (info) => {
              if (typeof info?.progress === 'number') {
                const pct = Math.max(8, Math.min(45, Math.round(info.progress * 0.45)));
                self.postMessage({
                  type: 'progress',
                  progress: pct,
                  message:
                    info.status === 'ready'
                      ? 'Speech model ready'
                      : 'Downloading speech model (' + Math.round(info.progress) + '%)…',
                });
              }
            },
          });
        })().catch((err) => {
          transcriberPromise = null;
          throw err;
        });
      }
      return transcriberPromise;
    }

    self.onmessage = async (event) => {
      const { audio } = event.data;
      try {
        self.postMessage({ type: 'progress', progress: 8, message: 'Loading fast on-device Whisper model…' });
        let transcriber;
        try {
          transcriber = await loadWhisperPipeline('Xenova/whisper-base.en');
        } catch {
          transcriber = await loadWhisperPipeline('Xenova/whisper-tiny.en');
        }

        const sampleRate = 16000;
        const windowSec = 30;
        const windowSamples = sampleRate * windowSec;
        const totalWindows = Math.max(1, Math.ceil(audio.length / windowSamples));
        const allChunks = [];

        for (let w = 0; w < totalWindows; w++) {
          const startSample = w * windowSamples;
          const endSample = Math.min(audio.length, startSample + windowSamples);
          const slice = audio.slice(startSample, endSample);
          const offsetSec = w * windowSec;

          const pct = Math.min(96, 48 + Math.round((w / totalWindows) * 48));
          self.postMessage({
            type: 'progress',
            progress: pct,
            message: 'Transcribing section ' + (w + 1) + ' of ' + totalWindows + '…',
          });

          const res = await transcriber(slice, {
            return_timestamps: true,
            num_beams: 1,
            temperature: 0,
          });

          if (Array.isArray(res?.chunks) && res.chunks.length > 0) {
            for (const c of res.chunks) {
              const s = Array.isArray(c.timestamp) && typeof c.timestamp[0] === 'number' ? c.timestamp[0] + offsetSec : offsetSec;
              const e = Array.isArray(c.timestamp) && typeof c.timestamp[1] === 'number' ? c.timestamp[1] + offsetSec : s + 3;
              if (String(c.text || '').trim()) {
                allChunks.push({ timestamp: [s, e], text: c.text });
              }
            }
          } else if (String(res?.text || '').trim()) {
            allChunks.push({ timestamp: [offsetSec, offsetSec + (slice.length / sampleRate)], text: res.text });
          }
        }

        self.postMessage({
          type: 'result',
          output: {
            chunks: allChunks,
            text: allChunks.map((c) => c.text.trim()).join(' '),
          },
        });
      } catch (err) {
        self.postMessage({
          type: 'error',
          message: err instanceof Error ? err.message : String(err || 'Transcription failed in background worker.'),
        });
      }
    };
  `
  const blob = new Blob([workerScript], { type: 'application/javascript' })
  const blobUrl = URL.createObjectURL(blob)
  return new Worker(blobUrl, { type: 'module' })
}

function runWorkerTranscription(
  audio: Float32Array,
  onProgress?: (progress: number, message: string) => void,
): Promise<any> {
  return new Promise((resolve, reject) => {
    if (!workerInstance) {
      workerInstance = createInlineWhisperWorker()
    }
    const worker = workerInstance

    const handleMessage = (event: MessageEvent) => {
      const data = event.data
      if (data?.type === 'progress') {
        onProgress?.(data.progress, data.message)
      } else if (data?.type === 'result') {
        worker.removeEventListener('message', handleMessage)
        worker.removeEventListener('error', handleError)
        resolve(data.output)
      } else if (data?.type === 'error') {
        worker.removeEventListener('message', handleMessage)
        worker.removeEventListener('error', handleError)
        reject(new Error(data.message))
      }
    }

    const handleError = (err: ErrorEvent) => {
      worker.removeEventListener('message', handleMessage)
      worker.removeEventListener('error', handleError)
      workerInstance = null
      reject(new Error(err.message || 'Background transcription worker failed to start.'))
    }

    worker.addEventListener('message', handleMessage)
    worker.addEventListener('error', handleError)
    worker.postMessage({ audio })
  })
}

export async function transcribeAudioBuffer(
  rawAudio: Float32Array,
  onProgress?: (progress: number, message: string) => void,
): Promise<{ formattedText: string; segments: TranscriptSegment[]; flaggedCount: number }> {
  const { audio, overallRms } = normalizeAudioForWhisper(rawAudio)
  const output = await runWorkerTranscription(audio, onProgress)

  const chunks = Array.isArray(output?.chunks) ? output.chunks : []
  let prevText = ''
  const segments: TranscriptSegment[] = chunks
    .map((chunk: any) => {
      const start = Array.isArray(chunk.timestamp) && typeof chunk.timestamp[0] === 'number' ? chunk.timestamp[0] : 0
      const end = Array.isArray(chunk.timestamp) && typeof chunk.timestamp[1] === 'number' ? chunk.timestamp[1] : start + 2
      const text = String(chunk.text || '').trim()
      const segRms = getSegmentRms(audio, start, end)
      const check = analyzeSegmentConfidence({ start, end, text }, prevText, segRms, overallRms)
      prevText = text
      return {
        start,
        end,
        text,
        flagged: check.flagged,
        flagReason: check.flagReason,
      }
    })
    .filter((seg: TranscriptSegment) => seg.text.length > 0)

  const flaggedCount = segments.filter((s) => s.flagged).length
  const fallbackText = String(output?.text || '').trim()

  const formattedText =
    segments.length > 0
      ? segments
          .map((seg) => `[${formatTimestamp(seg.start)}] ${seg.flagged ? `⚠️ [Check: ${seg.flagReason}] ` : ''}${seg.text}`)
          .join('\n\n')
      : fallbackText

  if (!formattedText) {
    throw new Error('No spoken words detected in this recording. Make sure the file contains voice audio.')
  }

  onProgress?.(100, flaggedCount > 0 ? `Complete! Flagged ${flaggedCount} section(s) for review.` : 'Transcription complete!')
  return { formattedText, segments, flaggedCount }
}
