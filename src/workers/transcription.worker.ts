/// <reference lib="webworker" />

import { env, pipeline } from '@xenova/transformers'
import type {
  AutomaticSpeechRecognitionOutput,
  AutomaticSpeechRecognitionPipelineType,
} from '@xenova/transformers'

env.allowLocalModels = false

let transcriberPromise: Promise<AutomaticSpeechRecognitionPipelineType> | null = null

self.onmessage = async (event: MessageEvent<{ audio: Float32Array }>) => {
  try {
    self.postMessage({ type: 'status', message: 'Loading the free local speech model…', progress: 8 })

    transcriberPromise ??= pipeline(
      'automatic-speech-recognition',
      'Xenova/whisper-tiny.en',
      {
        quantized: true,
        progress_callback: (progress: { progress?: number; status?: string }) => {
          if (typeof progress.progress === 'number') {
            self.postMessage({
              type: 'status',
              message: progress.status === 'ready' ? 'Model ready' : 'Downloading model files…',
              progress: Math.max(8, Math.min(55, Math.round(progress.progress * 0.55))),
            })
          }
        },
      },
    ) as Promise<AutomaticSpeechRecognitionPipelineType>

    const transcriber = await transcriberPromise
    self.postMessage({ type: 'status', message: 'Transcribing locally on this device…', progress: 62 })

    const output = await transcriber(event.data.audio, {
      chunk_length_s: 30,
      stride_length_s: 5,
      return_timestamps: false,
    })

    const text = Array.isArray(output)
      ? output.map((item: AutomaticSpeechRecognitionOutput) => item.text).join(' ')
      : output.text

    self.postMessage({ type: 'complete', text: text.trim(), progress: 100 })
  } catch (error) {
    self.postMessage({
      type: 'error',
      message: error instanceof Error ? error.message : 'Local transcription could not be completed.',
    })
  }
}
