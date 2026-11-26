'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import Link from 'next/link'
import { transcribeAudioBuffer, formatTimestamp, type TranscriptSegment } from '../lib/local-transcriber'

type Section = 'Home' | 'Record' | 'Transcripts' | 'Notes' | 'Library' | 'Community' | 'Account'
type IconName = 'home' | 'mic' | 'note' | 'book' | 'users' | 'search' | 'plus' | 'upload' | 'grid' | 'list' | 'play' | 'folder' | 'chevron'

function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  const paths: Record<IconName, React.ReactNode> = {
    home: <><path d="m3 10 9-7 9 7" /><path d="M5 9v11h14V9M9 20v-6h6v6" /></>,
    mic: <><rect x="8" y="3" width="8" height="13" rx="4" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3M9 21h6" /></>,
    note: <><path d="M6 3h9l4 4v14H6z" /><path d="M14 3v5h5M9 12h6M9 16h6" /></>,
    book: <><path d="M4 4h6a3 3 0 0 1 3 3v13a3 3 0 0 0-3-3H4zM20 4h-4a3 3 0 0 0-3 3v13a3 3 0 0 1 3-3h4z" /></>,
    users: <><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></>,
    search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></>,
    plus: <><path d="M12 5v14M5 12h14" /></>,
    upload: <><path d="M12 16V4M7 9l5-5 5 5M4 20h16" /></>,
    grid: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></>,
    list: <><path d="M8 6h13M8 12h13M8 18h13" /><circle cx="4" cy="6" r="1" /><circle cx="4" cy="12" r="1" /><circle cx="4" cy="18" r="1" /></>,
    play: <><circle cx="12" cy="12" r="9" /><path d="m10 8 6 4-6 4z" /></>,
    folder: <><path d="M3 6h7l2 2h9v11H3z" /></>,
    chevron: <path d="m9 18 6-6-6-6" />,
  }
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>
}

const nav: { label: Section; icon: IconName }[] = [
  { label: 'Home', icon: 'home' }, { label: 'Record', icon: 'mic' }, { label: 'Transcripts', icon: 'note' }, { label: 'Notes', icon: 'book' },
  { label: 'Library', icon: 'book' }, { label: 'Community', icon: 'users' }, { label: 'Account', icon: 'users' },
]

type TranscriptSource = 'browser' | 'local-model' | 'demo' | 'manual'

type SavedLecture = {
  id: string
  title: string
  transcript: string
  source: TranscriptSource
  savedAt: string
  lectureDate?: string
  audioURL?: string
  segments?: TranscriptSegment[]
}

type WorkspaceID = string
type WorkspaceFolder = { id: WorkspaceID; name: string }
type WorkspaceNotebook = { id: WorkspaceID; title: string; folder?: WorkspaceID | null; color?: string | null }
type WorkspaceNote = {
  id: WorkspaceID
  title: string
  notebook: WorkspaceID
  plainText?: string | null
  source?: 'manual' | 'transcript' | null
}

type LibraryCategory = 'Slides' | 'Recordings' | 'Documents'
type LibraryDocument = {
  id: string
  name: string
  type: 'PDF' | 'AUD' | 'DOC'
  category: LibraryCategory
  location: string
  details: string
}

const INITIAL_LIBRARY_DOCUMENTS: LibraryDocument[] = [
  { id: 'slides-memory', name: 'Week 8 — Memory systems.pdf', type: 'PDF', category: 'Slides', location: 'PSY 241', details: '4.2 MB' },
  { id: 'recording-memory', name: 'Lecture 8 recording.webm', type: 'AUD', category: 'Recordings', location: 'PSY 241', details: '42 min' },
  { id: 'rubric-research', name: 'Research methods rubric.pdf', type: 'PDF', category: 'Documents', location: 'RES 201', details: '860 KB' },
  { id: 'study-guide', name: 'Midterm study guide.docx', type: 'DOC', category: 'Documents', location: 'Shared', details: '1.4 MB' },
]

type BrowserSpeechRecognition = {
  continuous: boolean
  interimResults: boolean
  lang: string
  start: () => void
  stop: () => void
  onresult: ((event: {
    results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>
  }) => void) | null
  onend: (() => void) | null
  onerror: (() => void) | null
}

type SpeechRecognitionWindow = Window & {
  SpeechRecognition?: new () => BrowserSpeechRecognition
  webkitSpeechRecognition?: new () => BrowserSpeechRecognition
}

const SAMPLE_TRANSCRIPT = `Today we are discussing universal design for learning and why accessibility should be planned from the beginning rather than added after a barrier appears. Universal design for learning includes multiple ways for students to engage with material, receive information, and demonstrate what they know.

For lecture access, a complete audio record can support students with motor disabilities, attention-related disabilities, hearing loss, and learning disabilities. However, recording does not remove the need for consent, accurate transcripts, and protection of student information.

The first assignment is to review the accessibility case study before Thursday and submit a one-page reflection. The midterm will include a short-answer question comparing accommodation-based design with universal design. Remember that an accommodation responds to an individual barrier, while universal design attempts to reduce the barrier for everyone from the start.`

type AppShellProps = {
  userEmail?: string
  userName?: string
  userOrganization?: string
  userUsername?: string
}

export default function AppShell({
  userEmail,
  userName,
  userOrganization,
  userUsername,
}: AppShellProps) {
  const [section, setSection] = useState<Section>('Home')
  const [layout, setLayout] = useState<'grid' | 'list'>('grid')
  const [recording, setRecording] = useState(false)
  const [seconds, setSeconds] = useState(0)
  const [recordingName, setRecordingName] = useState<string>()
  const [lectureTitle, setLectureTitle] = useState('Untitled lecture')
  const [audioFile, setAudioFile] = useState<File | Blob>()
  const [audioURL, setAudioURL] = useState<string>()
  const [checksum, setChecksum] = useState<string>()
  const [integrityMessage, setIntegrityMessage] = useState<string>()
  const [transcript, setTranscript] = useState('')
  const [transcriptSegments, setTranscriptSegments] = useState<TranscriptSegment[]>([])
  const [lectureDate, setLectureDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [saveSuccessBanner, setSaveSuccessBanner] = useState<string | null>(null)
  const transcriptAudioRef = useRef<HTMLAudioElement | null>(null)
  const [transcriptSource, setTranscriptSource] = useState<TranscriptSource>('demo')
  const [processing, setProcessing] = useState(false)
  const [processingProgress, setProcessingProgress] = useState(0)
  const [processingMessage, setProcessingMessage] = useState('')
  const [savedLectures, setSavedLectures] = useState<SavedLecture[]>([])
  const [currentLectureId, setCurrentLectureId] = useState<string>()
  const [transcriptDirty, setTranscriptDirty] = useState(false)
  const [workspaceFolders, setWorkspaceFolders] = useState<WorkspaceFolder[]>([])
  const [workspaceNotebooks, setWorkspaceNotebooks] = useState<WorkspaceNotebook[]>([])
  const [workspaceNotes, setWorkspaceNotes] = useState<WorkspaceNote[]>([])
  const [selectedFolder, setSelectedFolder] = useState<WorkspaceID | 'all'>('all')
  const [selectedNotebook, setSelectedNotebook] = useState<WorkspaceID>()
  const [selectedNote, setSelectedNote] = useState<WorkspaceID>()
  const [noteTitle, setNoteTitle] = useState('')
  const [noteContent, setNoteContent] = useState('')
  const [workspaceStatus, setWorkspaceStatus] = useState('')
  const [showNotebookPicker, setShowNotebookPicker] = useState(false)
  const [transcriptNotebook, setTranscriptNotebook] = useState<WorkspaceID>()
  const [libraryDocuments, setLibraryDocuments] = useState<LibraryDocument[]>(INITIAL_LIBRARY_DOCUMENTS)
  const [libraryFilter, setLibraryFilter] = useState<'All files' | LibraryCategory>('All files')
  const [openLibraryDocument, setOpenLibraryDocument] = useState<LibraryDocument>()
  const [profile, setProfile] = useState({
    name: userName || 'Student',
    username: userUsername || '',
    organization: userOrganization || '',
  })
  const [accountStatus, setAccountStatus] = useState<{ type: 'error' | 'success'; message: string }>()
  const [passwordStatus, setPasswordStatus] = useState<{ type: 'error' | 'success'; message: string }>()
  const mediaRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null)
  const recognizedTextRef = useRef('')
  const recordingActiveRef = useRef(false)
  const workerRef = useRef<Worker | null>(null)

  useEffect(() => {
    if (!recording) return
    const timer = window.setInterval(() => setSeconds((value) => value + 1), 1000)
    return () => window.clearInterval(timer)
  }, [recording])

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem('scribespace-lectures')
      if (saved) setSavedLectures(JSON.parse(saved) as SavedLecture[])
      const savedLibrary = window.localStorage.getItem('scribespace-library')
      if (savedLibrary) setLibraryDocuments(JSON.parse(savedLibrary) as LibraryDocument[])
    } catch {
      // A private browsing policy may disable local storage; editing still works in memory.
    }
    return () => workerRef.current?.terminate()
  }, [])

  useEffect(() => {
    void fetch('/workspace')
      .then(async (response) => {
        const result = await response.json() as {
          success: boolean
          error?: string
          folders?: WorkspaceFolder[]
          notebooks?: WorkspaceNotebook[]
          notes?: WorkspaceNote[]
        }
        if (!response.ok || !result.success) throw new Error(result.error)
        setWorkspaceFolders(result.folders ?? [])
        setWorkspaceNotebooks(result.notebooks ?? [])
        setWorkspaceNotes(result.notes ?? [])
      })
      .catch(() => setWorkspaceStatus('Sign in to create notebooks and pages.'))
  }, [])

  function loadDemoTranscript(reason: string) {
    setTranscript(SAMPLE_TRANSCRIPT)
    setTranscriptSource('demo')
    setCurrentLectureId(undefined)
    setTranscriptDirty(true)
    setProcessing(false)
    setProcessingProgress(100)
    setProcessingMessage(`${reason} A clearly labeled demonstration transcript was loaded instead.`)
  }

  function startBrowserRecognition() {
    const browserWindow = window as SpeechRecognitionWindow
    const Recognition = browserWindow.SpeechRecognition ?? browserWindow.webkitSpeechRecognition
    if (!Recognition) return false

    const recognition = new Recognition()
    recognition.continuous = true
    recognition.interimResults = true
    recognition.lang = 'en-US'
    recognizedTextRef.current = ''
    recognition.onresult = (event) => {
      for (let index = 0; index < event.results.length; index += 1) {
        const result = event.results[index]
        if (result.isFinal) recognizedTextRef.current += `${result[0].transcript.trim()} `
      }
    }
    recognition.onend = () => {
      if (recordingActiveRef.current) {
        try { recognition.start() } catch { /* The browser may still be settling. */ }
      }
    }
    recognition.onerror = () => {
      // Audio recording remains independent and continues if recognition stops.
    }
    recognition.start()
    recognitionRef.current = recognition
    return true
  }

  async function toggleRecording() {
    if (recording) {
      recordingActiveRef.current = false
      recognitionRef.current?.stop()
      mediaRef.current?.stop()
      setRecording(false)
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const recorder = new MediaRecorder(stream)
      chunksRef.current = []
      recorder.ondataavailable = (event) => chunksRef.current.push(event.data)
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType })
        const url = URL.createObjectURL(blob)
        if (audioURL) URL.revokeObjectURL(audioURL)
        setAudioFile(blob)
        setAudioURL(url)
        setLectureTitle(firstAudio.name.replace(/\.[^/.]+$/, '') || 'Lecture recording')
      setLectureDate(new Date().toISOString().slice(0, 10))
        setRecordingName(`Lecture recording · ${(blob.size / 1024).toFixed(0)} KB`)
        const browserTranscript = recognizedTextRef.current.trim()
        if (browserTranscript) {
          setCurrentLectureId(undefined)
          setTranscript(browserTranscript)
          setTranscriptSource('browser')
          setTranscriptDirty(true)
          setProcessingMessage('Browser speech recognition created this transcript from the live microphone.')
        } else {
          loadDemoTranscript('Browser speech recognition was unavailable or did not return text.')
        }
        stream.getTracks().forEach((track) => track.stop())
      }
      mediaRef.current = recorder
      setSeconds(0)
      recordingActiveRef.current = true
      const recognitionAvailable = startBrowserRecognition()
      setProcessingMessage(recognitionAvailable
        ? 'Browser speech recognition is listening alongside the audio recorder.'
        : 'Speech recognition is unavailable; the audio will still be recorded.')
      recorder.start()
      setRecording(true)
    } catch {
      setRecordingName('Microphone access is needed to record a lecture.')
    }
  }

  async function hashFile(file: File) {
    const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer())
    return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
  }

  async function importDeviceFiles(files: FileList | null) {
    setCurrentLectureId(null)
    setTranscriptSegments([])
    if (!files?.length) return
    const selected = [...files]
    const audio = selected.find((file) => file.type.startsWith('audio/') || /\.(wav|mp3|m4a|ogg|webm)$/i.test(file.name))
    const manifest = selected.find((file) => file.name.toLowerCase().endsWith('.json'))
    if (!audio) {
      setIntegrityMessage('Choose an audio recording from the device. WAV, MP3, M4A, OGG, and WebM are supported.')
      return
    }

    if (audioURL) URL.revokeObjectURL(audioURL)
    setAudioFile(audio)
    setAudioURL(URL.createObjectURL(audio))
    setLectureTitle(audio.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '))
    setRecordingName(`${audio.name} · ${(audio.size / 1024 / 1024).toFixed(1)} MB`)
    setTranscript('')
    setCurrentLectureId(undefined)
    setTranscriptDirty(true)
    setProcessingMessage('Recording imported. It has not been transcribed yet.')
    setProcessingProgress(0)

    const fileHash = await hashFile(audio)
    setChecksum(fileHash)
    setIntegrityMessage(`SHA-256 verified locally: ${fileHash.slice(0, 12)}…`)

    if (manifest) {
      try {
        const data = JSON.parse(await manifest.text()) as { sha256?: string; checksum?: string }
        const expected = (data.sha256 ?? data.checksum ?? '').toLowerCase().replace(/^sha256:/, '')
        if (expected) {
          setIntegrityMessage(expected === fileHash
            ? 'Integrity check passed — the audio matches the device manifest.'
            : 'Integrity warning — the audio checksum does not match the device manifest.')
        } else {
          setIntegrityMessage('Manifest loaded. It did not contain a SHA-256 checksum, so a local checksum was created.')
        }
      } catch {
        setIntegrityMessage('The audio was imported, but the JSON manifest could not be read.')
      }
    }
  }

  async function decodeAudio(file: File | Blob) {
    const context = new AudioContext()
    const decoded = await context.decodeAudioData(await file.arrayBuffer())
    const channels = Array.from({ length: decoded.numberOfChannels }, (_, index) => decoded.getChannelData(index))
    const mono = new Float32Array(decoded.length)
    for (let index = 0; index < decoded.length; index += 1) {
      mono[index] = channels.reduce((sum, channel) => sum + channel[index], 0) / channels.length
    }
    const targetRate = 16000
    const ratio = decoded.sampleRate / targetRate
    const resampled = new Float32Array(Math.floor(mono.length / ratio))
    for (let index = 0; index < resampled.length; index += 1) {
      resampled[index] = mono[Math.min(mono.length - 1, Math.floor(index * ratio))]
    }
    await context.close()
    return resampled
  }

  async function transcribeImportedAudio() {
    if (!audioFile) return
    setProcessing(true)
    setProcessingProgress(3)
    setProcessingMessage('Preparing audio for private, on-device transcription…')
    try {
      const audio = await decodeAudio(audioFile)
      const result = await transcribeAudioBuffer(audio, (progress, message) => {
        setProcessingProgress(progress)
        setProcessingMessage(message)
      })
      const cleanTitle = (lectureTitle.trim() || audioFile.name.replace(/\.[^/.]+$/, '') || 'Untitled lecture')
        .replace(/\s+\d{1,2}\/\d{1,2}\/\d{4}$/, '')
      const todayISO = new Date().toISOString().slice(0, 10)
      setLectureTitle(cleanTitle)
      setLectureDate(todayISO)
      setTranscript(result.formattedText)
      setTranscriptSegments(result.segments)
      setTranscriptSource('local-model')
      setTranscriptDirty(false)
      setProcessing(false)
      setProcessingMessage('You did it! Transcription complete — opened in your Transcripts workspace.')
      setSaveSuccessBanner('✓ Transcribed & saved to your workspace!')
      setTimeout(() => setSaveSuccessBanner(null), 5000)

      const newId = crypto.randomUUID()
      const newLecture: SavedLecture = {
        id: newId,
        title: cleanTitle,
        transcript: result.formattedText,
        source: 'local-model',
        savedAt: new Date().toISOString(),
        lectureDate: todayISO,
        audioURL: audioURL || undefined,
        segments: result.segments,
      }
      persistLectures([newLecture, ...savedLectures])
      setCurrentLectureId(newId)
      setSection('Transcripts')
    } catch (err) {
      console.error('Transcription error:', err)
      setProcessing(false)
      loadDemoTranscript('Local transcription encountered an error—loaded demonstration transcript instead.')
    }
  }

  function persistLectures(lectures: SavedLecture[]) {
    const limited = lectures.slice(0, 20)
    setSavedLectures(limited)
    try { window.localStorage.setItem('scribespace-lectures', JSON.stringify(limited)) } catch { /* Memory state remains usable. */ }
  }

  async function saveLecture() {
    if (!transcript.trim()) return
    let id = currentLectureId ?? crypto.randomUUID()
    let persistedAudioURL = audioURL || savedLectures.find((item) => item.id === currentLectureId)?.audioURL
    const persistedSegments =
      transcriptSegments.length > 0
        ? transcriptSegments
        : savedLectures.find((item) => item.id === currentLectureId)?.segments

    try {
      if (audioFile) {
        const formData = new FormData()
        formData.append('file', audioFile, audioFile.name)
        formData.append(
          '_payload',
          JSON.stringify({
            title: lectureTitle.trim() || audioFile.name || 'Untitled lecture',
            transcript,
            segments: persistedSegments || [],
            transcriptionStatus: 'ready',
          }),
        )
        const res = await fetch('/api/recordings', {
          method: 'POST',
          credentials: 'include',
          body: formData,
        })
        if (res.ok) {
          const data = await res.json()
          if (data?.doc?.id) id = String(data.doc.id)
          if (data?.doc?.url) persistedAudioURL = data.doc.url
        }
      } else if (currentLectureId && !String(currentLectureId).includes('-')) {
        await fetch(`/api/recordings/${currentLectureId}`, {
          method: 'PATCH',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: lectureTitle.trim() || 'Untitled lecture',
            transcript,
            segments: persistedSegments || [],
          }),
        })
      }
    } catch (err) {
      console.error('Failed to sync recording to database:', err)
    }

    const lecture: SavedLecture = {
      id,
      title: lectureTitle.trim() || 'Untitled lecture',
      transcript,
      source: transcriptSource,
      savedAt: new Date().toISOString(),
      lectureDate,
      audioURL: persistedAudioURL,
      segments: persistedSegments,
    }
    const next = currentLectureId
      ? savedLectures.map((item) => (item.id === currentLectureId ? lecture : item))
      : [lecture, ...savedLectures]
    persistLectures(next)
    setCurrentLectureId(id)
    setTranscriptDirty(false)
    setSaveSuccessBanner(`✓ Saved "${lecture.title}" at ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`)
    setTimeout(() => setSaveSuccessBanner(null), 4500)
    setSection('Transcripts')
  }

  function loadLecture(lecture: SavedLecture) {
    setCurrentLectureId(lecture.id)
    setLectureTitle(lecture.title.replace(/\s+\d{1,2}\/\d{1,2}\/\d{4}$/, ''))
    setLectureDate(lecture.lectureDate || lecture.savedAt?.slice(0, 10) || new Date().toISOString().slice(0, 10))
    setTranscript(lecture.transcript)
    setTranscriptSegments(lecture.segments || [])
    if (lecture.audioURL) setAudioURL(lecture.audioURL)
    setTranscriptSource(lecture.source)
    setTranscriptDirty(false)
  }

  function createTranscript() {
    const lecture: SavedLecture = {
      id: crypto.randomUUID(),
      title: 'Untitled transcript',
      transcript: '',
      source: 'manual',
      savedAt: new Date().toISOString(),
      lectureDate: new Date().toISOString().slice(0, 10),
    }
    persistLectures([lecture, ...savedLectures])
    loadLecture(lecture)
    setSection('Transcripts')
  }

  function duplicateTranscript() {
    const duplicate: SavedLecture = {
      id: crypto.randomUUID(),
      title: `${lectureTitle.trim() || 'Untitled transcript'} copy`,
      transcript,
      source: transcriptSource,
      savedAt: new Date().toISOString(),
    }
    persistLectures([duplicate, ...savedLectures])
    loadLecture(duplicate)
  }

  function deleteTranscript() {
    if (!currentLectureId || !window.confirm('Delete this transcript? This cannot be undone.')) return
    const remaining = savedLectures.filter((lecture) => lecture.id !== currentLectureId)
    persistLectures(remaining)
    if (remaining[0]) {
      loadLecture(remaining[0])
      return
    }
    setCurrentLectureId(undefined)
    setLectureTitle('Untitled transcript')
    setTranscript('')
    setTranscriptSource('manual')
    setTranscriptDirty(false)
  }

  async function workspaceRequest<T>(
    method: 'POST' | 'PATCH',
    body: Record<string, unknown>,
  ): Promise<T | undefined> {
    setWorkspaceStatus('Saving…')
    try {
      const response = await fetch('/workspace', {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const result = await response.json() as { success: boolean; error?: string; document?: T }
      if (!response.ok || !result.success || !result.document) {
        setWorkspaceStatus(result.error || 'That change could not be saved.')
        return
      }
      setWorkspaceStatus('Saved')
      return result.document
    } catch {
      setWorkspaceStatus('That change could not be saved.')
    }
  }

  async function createWorkspaceFolder() {
    const name = window.prompt('Folder name')
    if (!name?.trim()) return
    const folder = await workspaceRequest<WorkspaceFolder>('POST', { action: 'createFolder', name })
    if (folder) {
      setWorkspaceFolders((current) => [...current, folder].sort((a, b) => a.name.localeCompare(b.name)))
      setSelectedFolder(folder.id)
    }
  }

  async function createWorkspaceNotebook() {
    const title = window.prompt('Notebook title')
    if (!title?.trim()) return
    const folder = selectedFolder === 'all' ? undefined : selectedFolder
    const notebook = await workspaceRequest<WorkspaceNotebook>('POST', { action: 'createNotebook', title, folder })
    if (notebook) {
      setWorkspaceNotebooks((current) => [notebook, ...current])
      setSelectedNotebook(notebook.id)
      setSelectedNote(undefined)
      setSection('Notes')
    }
  }

  async function moveWorkspaceNotebook(notebook: WorkspaceNotebook, folderValue: string) {
    const folder = folderValue
      ? workspaceFolders.find((item) => String(item.id) === folderValue)?.id
      : undefined
    const updated = await workspaceRequest<WorkspaceNotebook>('PATCH', {
      action: 'moveNotebook',
      id: notebook.id,
      folder,
    })
    if (updated) setWorkspaceNotebooks((current) => current.map((item) => item.id === updated.id ? updated : item))
  }

  function openWorkspaceNote(note: WorkspaceNote) {
    setSelectedNote(note.id)
    setNoteTitle(note.title)
    setNoteContent(note.plainText ?? '')
  }

  async function createWorkspaceNote() {
    if (!selectedNotebook) return
    const note = await workspaceRequest<WorkspaceNote>('POST', {
      action: 'createNote',
      notebook: selectedNotebook,
      title: 'Untitled page',
      content: '',
      source: 'manual',
    })
    if (note) {
      setWorkspaceNotes((current) => [note, ...current])
      openWorkspaceNote(note)
    }
  }

  async function saveWorkspaceNote() {
    if (!selectedNote) return
    const note = await workspaceRequest<WorkspaceNote>('PATCH', {
      action: 'saveNote',
      id: selectedNote,
      title: noteTitle,
      content: noteContent,
    })
    if (note) setWorkspaceNotes((current) => current.map((item) => item.id === note.id ? note : item))
  }

  async function addTranscriptToNotes() {
    const notebookID = transcriptNotebook ?? workspaceNotebooks[0]?.id
    if (!notebookID || !transcript.trim()) {
      setWorkspaceStatus('Create a notebook before adding this transcript to Notes.')
      setSection('Notes')
      return
    }
    const note = await workspaceRequest<WorkspaceNote>('POST', {
      action: 'createNote',
      notebook: notebookID,
      title: lectureTitle,
      content: transcript,
      source: 'transcript',
    })
    if (note) {
      setWorkspaceNotes((current) => [note, ...current])
      setSelectedNotebook(notebookID)
      openWorkspaceNote(note)
      setShowNotebookPicker(false)
      setSection('Notes')
    }
  }

  function persistLibrary(documents: LibraryDocument[]) {
    setLibraryDocuments(documents)
    try { window.localStorage.setItem('scribespace-library', JSON.stringify(documents)) } catch { /* Memory state remains usable. */ }
  }

  function editLibraryDocument(document: LibraryDocument) {
    const name = window.prompt('Document name', document.name)
    if (!name?.trim()) return
    const updated = { ...document, name: name.trim() }
    persistLibrary(libraryDocuments.map((item) => item.id === document.id ? updated : item))
    if (openLibraryDocument?.id === document.id) setOpenLibraryDocument(updated)
  }

  function moveLibraryDocument(document: LibraryDocument) {
    const location = window.prompt('Move to class, folder, or notebook', document.location)
    if (!location?.trim()) return
    const updated = { ...document, location: location.trim() }
    persistLibrary(libraryDocuments.map((item) => item.id === document.id ? updated : item))
    if (openLibraryDocument?.id === document.id) setOpenLibraryDocument(updated)
  }

  function duplicateLibraryDocument(document: LibraryDocument) {
    const duplicate = {
      ...document,
      id: crypto.randomUUID(),
      name: `${document.name.replace(/(\.[^.]+)$/, '')} copy${document.name.match(/(\.[^.]+)$/)?.[1] ?? ''}`,
    }
    persistLibrary([duplicate, ...libraryDocuments])
    setOpenLibraryDocument(duplicate)
  }

  function deleteLibraryDocument(document: LibraryDocument) {
    if (!window.confirm(`Delete “${document.name}”? This cannot be undone.`)) return
    persistLibrary(libraryDocuments.filter((item) => item.id !== document.id))
    if (openLibraryDocument?.id === document.id) setOpenLibraryDocument(undefined)
  }

  async function saveAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setAccountStatus(undefined)
    const form = new FormData(event.currentTarget)
    try {
      const response = await fetch('/account/profile', { method: 'POST', body: form })
      const result = await response.json() as {
        success: boolean
        error?: string
        profile?: { name: string; username?: string | null; organization?: string | null }
      }
      if (!response.ok || !result.success || !result.profile) {
        setAccountStatus({ type: 'error', message: result.error || 'Your account could not be updated.' })
        return
      }
      setProfile({
        name: result.profile.name,
        username: result.profile.username || '',
        organization: result.profile.organization || '',
      })
      setAccountStatus({ type: 'success', message: 'Account details saved.' })
    } catch {
      setAccountStatus({ type: 'error', message: 'Your account could not be updated.' })
    }
  }

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPasswordStatus(undefined)
    const formElement = event.currentTarget
    const form = new FormData(formElement)
    try {
      const response = await fetch('/account/password', { method: 'POST', body: form })
      const result = await response.json() as { success: boolean; error?: string }
      if (!response.ok || !result.success) {
        setPasswordStatus({ type: 'error', message: result.error || 'Your password could not be changed.' })
        return
      }
      formElement.reset()
      setPasswordStatus({ type: 'success', message: 'Password changed. Your secure session has been refreshed.' })
    } catch {
      setPasswordStatus({ type: 'error', message: 'Your password could not be changed.' })
    }
  }

  const displayName = profile.name
  const nameParts = displayName.trim().split(/\s+/)
  const firstName = nameParts[0]
  const initials = nameParts.slice(0, 2).map((part) => part[0]).join('').toUpperCase()
  const filteredWorkspaceNotebooks = workspaceNotebooks.filter((notebook) =>
    selectedFolder === 'all' || String(notebook.folder ?? '') === String(selectedFolder),
  )
  const activeWorkspaceNotebook = workspaceNotebooks.find((notebook) => String(notebook.id) === String(selectedNotebook))
  const activeNotebookPages = workspaceNotes.filter((note) => String(note.notebook) === String(selectedNotebook))
  const filteredLibraryDocuments = libraryFilter === 'All files'
    ? libraryDocuments
    : libraryDocuments.filter((document) => document.category === libraryFilter)

  return (
    <div className="app-frame">
      <aside className="sidebar">
        <div>
          <Link className="brand" href="/">Scribe<span>Space</span></Link>
          <nav aria-label="Main navigation">
            {nav.map((item) => <button className={section === item.label ? 'nav-item active' : 'nav-item'} key={item.label} onClick={() => setSection(item.label)}><Icon name={item.icon} />{item.label}</button>)}
          </nav>
        </div>
        <div>
          <div className="storage-card"><div><span>Storage</span><strong>2.4 of 10 GB</strong></div><div className="storage-track"><i /></div><p>Plenty of room for this semester.</p></div>
          <button className="profile" onClick={() => setSection('Account')}><span className="avatar">{initials}</span><div><strong>{displayName}</strong><small>{profile.username ? `@${profile.username}` : 'Add a username'}</small></div><Icon name="chevron" size={16} /></button>
        </div>
      </aside>

      <main className="workspace">
        <header className="topbar">
          <div className="search"><Icon name="search" /><input aria-label="Search all notes and classes" placeholder="Search notes, classes, or people" /></div>
          <div className="top-actions"><span className={transcriptDirty ? 'sync-dot unsaved' : 'sync-dot'} /><span aria-live="polite">{transcriptDirty ? 'Unsaved transcript changes' : 'All changes saved'}</span><form action="/auth/logout" method="post"><button className="text-link" type="submit">Sign out</button></form></div>
        </header>

        {section === 'Home' && <div className="page-content">
          <section className="welcome">
            <div>
              <p className="eyebrow">{new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</p>
              <h1>Good morning, {firstName}.</h1>
              <p>{savedLectures.length > 0 || workspaceNotes.length > 0 ? 'Ready to pick up where you left off?' : 'Your study space is ready whenever class begins.'}</p>
            </div>
            <button className="record-button" onClick={() => setSection('Record')}><span><Icon name="mic" size={22} /></span><div><strong>Start recording</strong><small>Capture your next lecture</small></div></button>
          </section>

          {savedLectures.length > 0 ? (
            <section className="continue-card">
              <div className="continue-main">
                <div className="class-pill">Latest transcript</div>
                <p className="eyebrow">Continue working</p>
                <h2>{savedLectures[0].title}</h2>
                <p>
                  {savedLectures[0].transcript
                    ? `${savedLectures[0].transcript.replace(/\[\d{2}:\d{2}\]\s*/g, '').slice(0, 135).trim()}...`
                    : 'Your transcript is ready to review.'}
                </p>
                <div className="continue-actions">
                  <button onClick={() => { loadLecture(savedLectures[0]); setSection('Transcripts') }}>
                    <Icon name="play" />Review transcript
                  </button>
                  <span>{savedLectures.length} {savedLectures.length === 1 ? 'transcript' : 'transcripts'} saved</span>
                </div>
              </div>
              <div className="wave-panel"><div className="wave">{[18,28,12,38,22,46,30,55,25,40,18,48,29,34,20,42,15,32,24,38,18,28,13,24].map((h,i)=><i key={i} style={{height:h}} />)}</div><span>{savedLectures[0].lectureDate || 'Ready'}</span></div>
            </section>
          ) : workspaceNotes.length > 0 ? (
            <section className="continue-card">
              <div className="continue-main">
                <div className="class-pill">Recent notes</div>
                <p className="eyebrow">Continue working</p>
                <h2>{workspaceNotes[0].title || 'Untitled note'}</h2>
                <p>Pick up where you left off in your class notebook.</p>
                <div className="continue-actions">
                  <button onClick={() => { setSelectedNote(workspaceNotes[0].id); setSection('Notes') }}>
                    <Icon name="play" />Review last notes
                  </button>
                  <span>{workspaceNotes.length} {workspaceNotes.length === 1 ? 'note' : 'notes'} saved</span>
                </div>
              </div>
              <div className="wave-panel"><div className="wave">{[18,28,12,38,22,46,30,55,25,40,18,48,29,34,20,42,15,32,24,38,18,28,13,24].map((h,i)=><i key={i} style={{height:h}} />)}</div><span>Notes</span></div>
            </section>
          ) : (
            <section className="continue-card">
              <div className="continue-main">
                <div className="class-pill">Getting started</div>
                <p className="eyebrow">Nothing here yet</p>
                <h2>Go start taking notes or record a lecture</h2>
                <p>Import a phone recording to generate a timestamped transcript, or open a notebook to start writing.</p>
                <div className="continue-actions">
                  <button onClick={() => setSection('Record')}>
                    <Icon name="mic" />Record or import audio
                  </button>
                  <button className="secondary-button" onClick={() => setSection('Notes')} style={{ marginLeft: '8px' }}>
                    Start taking notes
                  </button>
                </div>
              </div>
              <div className="wave-panel"><div className="wave">{[14,20,16,24,18,22,16,26,18,20,14,22,18,20,16,24,14,18,16,22,14,18,12,16].map((h,i)=><i key={i} style={{height:h}} />)}</div><span>00:00</span></div>
            </section>
          )}

          <section className="section-heading"><div><p className="eyebrow">Your workspace</p><h2>Recent notebooks</h2></div><div className="layout-toggle"><button aria-label="Grid layout" className={layout === 'grid' ? 'selected' : ''} onClick={() => setLayout('grid')}><Icon name="grid" /></button><button aria-label="List layout" className={layout === 'list' ? 'selected' : ''} onClick={() => setLayout('list')}><Icon name="list" /></button></div></section>
          <div className={layout === 'grid' ? 'notebook-grid' : 'notebook-list'}>
            {workspaceNotebooks.slice(0, 3).map((book, index) => <button className="notebook-card" key={book.id} onClick={() => { setSelectedNotebook(book.id); setSelectedNote(undefined); setSection('Notes') }}><div className={`notebook-cover ${['lavender','peach','mint'][index % 3]}`}><span>{book.title.slice(0, 3).toUpperCase()}</span><i /><i /><i /></div><div><h3>{book.title}</h3><p>{workspaceNotes.filter((note) => String(note.notebook) === String(book.id)).length} pages</p></div></button>)}
            <button className="new-notebook" onClick={createWorkspaceNotebook}><span><Icon name="plus" /></span><strong>New notebook</strong><small>Add pages and class notes</small></button>
          </div>

          <section className="bottom-grid">
            <div className="panel"><div className="panel-head"><div><p className="eyebrow">Organize</p><h2>Folders</h2></div><button onClick={createWorkspaceFolder}><Icon name="plus" />New folder</button></div><div className="folder-row">{workspaceFolders.slice(0, 3).map((folder,i)=><button className="folder-item" key={folder.id} onClick={() => { setSelectedFolder(folder.id); setSelectedNotebook(undefined); setSection('Notes') }}><span className={`folder-icon folder-${i}`}><Icon name="folder" /></span><div><strong>{folder.name}</strong><small>{workspaceNotebooks.filter((notebook) => String(notebook.folder ?? '') === String(folder.id)).length} notebooks</small></div><Icon name="chevron" size={16} /></button>)}</div></div>
            <div className="panel community-panel"><p className="eyebrow">From your class</p><h2>Students are sharing</h2><div className="peer-note"><span className="avatar avatar-coral">JL</span><div><strong>Visual guide to working memory</strong><small>Jamie L. · PSY 241 · 18 saves</small></div></div><button onClick={() => setSection('Community')}>Explore community notes <Icon name="chevron" size={16} /></button></div>
          </section>
        </div>}

        {section === 'Record' && (
          <div className="page-content focused-page">
            <p className="eyebrow">Device import</p>
            <h1>Bring your lecture home</h1>
            <p className="lead">Connect the recorder or insert its MicroSD card, then choose the audio file. Processing can stay entirely in this browser.</p>

            <section className="device-import-card">
              <div className="device-import-copy">
                <span className="step-number">1</span>
                <div>
                  <h2>Import from the physical recorder</h2>
                  <p>Select the lecture audio and, if available, its matching JSON manifest. The app calculates a SHA-256 checksum before transcription.</p>
                </div>
              </div>
              <label className="device-upload-button">
                <Icon name="upload" size={20} />
                Choose device files
                <input
                  type="file"
                  accept="audio/*,.wav,.mp3,.m4a,.ogg,.webm,.json"
                  multiple
                  onChange={(event) => importDeviceFiles(event.target.files)}
                />
              </label>
              {recordingName && (
                <div className="imported-file">
                  <span className="file-type type-1">AUD</span>
                  <div><strong>{recordingName}</strong><small>{integrityMessage}</small></div>
                  {audioURL && <audio controls src={audioURL}>Your browser does not support audio playback.</audio>}
                </div>
              )}
              {checksum && <code className="checksum">SHA-256 {checksum}</code>}
            </section>

            <section className="transcription-card">
              <div className="device-import-copy">
                <span className="step-number">2</span>
                <div>
                  <h2>Transcribe on this computer</h2>
                  <p>The free Whisper Tiny model runs locally. Its first use downloads the open-source model; the lecture is not sent to a paid transcription API.</p>
                </div>
              </div>
              <div className="transcription-actions">
                <button className="primary-button compact-button" disabled={!audioFile || processing} onClick={transcribeImportedAudio}>
                  {processing ? 'Transcribing…' : 'Transcribe locally'}
                </button>
                <button className="secondary-button" disabled={processing} onClick={() => loadDemoTranscript('Demonstration mode was selected.')}>
                  Use demonstration transcript
                </button>
              </div>
              {(processing || processingMessage) && (
                <div className="processing-status" aria-live="polite">
                  <div><span>{processingMessage}</span><strong>{processingProgress}%</strong></div>
                  <div className="processing-track"><i style={{ width: `${processingProgress}%` }} /></div>
                </div>
              )}
            </section>

            <details className="live-recorder-details">
              <summary>Use this computer&apos;s microphone instead</summary>
              <p>For testing only, you can record here. Browser speech recognition runs alongside the audio recorder when supported.</p>
              <div className={recording ? 'recorder active' : 'recorder'}>
                <div className="record-rings"><button aria-label={recording ? 'Stop recording' : 'Start recording'} onClick={toggleRecording}><Icon name={recording ? 'plus' : 'mic'} size={34} /></button></div>
                <strong>{recording ? 'Recording now' : 'Ready when you are'}</strong>
                <span>{String(Math.floor(seconds / 60)).padStart(2, '0')}:{String(seconds % 60).padStart(2, '0')}</span>
                <p>{recordingName || 'Audio recording continues even if browser recognition is unavailable.'}</p>
              </div>
            </details>

            {transcript && (
              <section className="transcript-preview">
                <div className="transcript-header">
                  <div>
                    <span className={`source-badge source-${transcriptSource}`}>
                      {transcriptSource === 'local-model' ? 'Local model transcript' : transcriptSource === 'browser' ? 'Browser transcript' : transcriptSource === 'manual' ? 'Manual transcript' : 'Demonstration transcript'}
                    </span>
                    <h2>{transcriptSource === 'local-model' ? 'You did it! Your transcript is ready' : 'Review before saving'}</h2>
                  </div>
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                    <button className="primary-button compact-button" onClick={saveLecture}>Save & View Transcript →</button>
                  </div>
                </div>
                {transcriptSource === 'demo' && <p className="demo-warning">This is realistic sample content. It was not generated from the selected recording.</p>}
                <label className="editor-label">Lecture title<input value={lectureTitle} onChange={(event) => { setLectureTitle(event.target.value); setTranscriptDirty(true) }} /></label>
                <label className="editor-label">Editable transcript<textarea value={transcript} onChange={(event) => { setTranscript(event.target.value); setTranscriptDirty(true) }} rows={12} /></label>
              </section>
            )}

            <div className="upload-zone">
              <Icon name="upload" size={28} />
              <strong>Add lecture slides or reference files</strong>
              <span>PDF, PowerPoint, images, or text files</span>
              <input aria-label="Upload lecture files" type="file" multiple />
            </div>
          </div>
        )}

        {section === 'Transcripts' && (
          <div className="page-content focused-page transcript-workspace">
            <h1>Transcription workspace</h1>
            <div className="editor-layout notes-workspace">
              <aside>
                <strong>Transcripts</strong>
                {savedLectures.length === 0 && <p className="empty-note">Create a transcript or import a recording to begin.</p>}
                {savedLectures.map((lecture) => (
                  <button className={currentLectureId === lecture.id ? 'lecture-list-button active' : 'lecture-list-button'} key={lecture.id} onClick={() => loadLecture(lecture)}>
                    <span>{lecture.title.slice(0, 1).toUpperCase()}</span>{lecture.title}
                  </button>
                ))}
              </aside>
              <article className="note-editor">
                <div className="editor-tools" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <span>{transcriptDirty ? 'Unsaved changes' : currentLectureId ? 'Current transcript saved' : 'New transcript'}</span>
                    {saveSuccessBanner && (
                      <span style={{
                        background: '#e6f7ed',
                        color: '#137333',
                        border: '1px solid #a8dab5',
                        borderRadius: '999px',
                        padding: '3px 10px',
                        fontSize: '12px',
                        fontWeight: 600,
                      }}>
                        {saveSuccessBanner}
                      </span>
                    )}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <label
                      title="Click to edit lecture date"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        padding: '4px 10px',
                        borderRadius: '999px',
                        background: 'rgba(108, 92, 231, 0.08)',
                        color: '#4c3db5',
                        fontSize: '12px',
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      <span>Date:</span>
                      <input
                        type="date"
                        aria-label="Lecture date"
                        value={lectureDate}
                        onChange={(e) => {
                          setLectureDate(e.target.value)
                          setTranscriptDirty(true)
                        }}
                        style={{
                          border: 'none',
                          background: 'transparent',
                          color: 'inherit',
                          font: 'inherit',
                          cursor: 'pointer',
                        }}
                      />
                    </label>
                    <button
                      type="button"
                      className="primary-button compact-button"
                      disabled={!transcript.trim()}
                      onClick={saveLecture}
                      style={{ padding: '5px 12px', fontSize: '12px' }}
                    >
                      Save
                    </button>
                    <button className="new-transcript-inline icon-only-button" aria-label="New transcript" title="New transcript" onClick={createTranscript}><Icon name="plus" size={15} /></button>
                    <details className="transcript-menu">
                      <summary aria-label="Transcript actions">•••</summary>
                      <div>
                        <button disabled={!transcript.trim()} onClick={saveLecture}>Save</button>
                        <button disabled={!transcript.trim()} onClick={duplicateTranscript}>Duplicate</button>
                        <button disabled={!transcript.trim()} onClick={() => setShowNotebookPicker(true)}>Add to Notes</button>
                        <button className="delete-action" disabled={!currentLectureId} onClick={deleteTranscript}>Delete</button>
                      </div>
                    </details>
                  </div>
                </div>
                {audioURL && (
                  <div style={{ margin: '12px 0', padding: '12px', borderRadius: '12px', background: 'rgba(108, 92, 231, 0.07)' }}>
                    <div style={{ fontSize: '12px', fontWeight: 600, marginBottom: '6px', color: '#3b2f8c' }}>
                      Lecture Audio — click any timestamp to jump
                    </div>
                    <audio ref={transcriptAudioRef} controls src={audioURL} style={{ width: '100%' }} />
                    {transcriptSegments.length > 0 && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '8px' }}>
                        {transcriptSegments.map((seg, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => {
                              if (transcriptAudioRef.current) {
                                transcriptAudioRef.current.currentTime = seg.start
                                transcriptAudioRef.current.play()
                              }
                            }}
                            style={{
                              fontSize: '12px',
                              padding: '3px 8px',
                              borderRadius: '6px',
                              border: '1px solid rgba(108, 92, 231, 0.35)',
                              background: '#fff',
                              cursor: 'pointer',
                            }}
                          >
                            {formatTimestamp(seg.start)}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
                {showNotebookPicker && (
                  <div className="add-to-notes-panel">
                    <div><strong>Add transcript to Notes</strong><span>Choose the notebook where this page belongs.</span></div>
                    <select value={transcriptNotebook ?? ''} onChange={(event) => {
                      const notebook = workspaceNotebooks.find((item) => String(item.id) === event.target.value)
                      setTranscriptNotebook(notebook?.id)
                    }}>
                      <option value="">Choose a notebook</option>
                      {workspaceNotebooks.map((notebook) => <option key={notebook.id} value={notebook.id}>{notebook.title}</option>)}
                    </select>
                    <button onClick={addTranscriptToNotes}>Add page</button>
                    <button className="text-link" onClick={() => setShowNotebookPicker(false)}>Cancel</button>
                  </div>
                )}
                <input className="note-title-input" aria-label="Lecture title" value={lectureTitle} onChange={(event) => { setLectureTitle(event.target.value); setTranscriptDirty(true) }} />
                <textarea className="note-transcript-area" aria-label="Editable transcript" value={transcript} onChange={(event) => { setTranscript(event.target.value); setTranscriptDirty(true) }} placeholder="Import a device recording or paste a transcript here." />
              </article>
            </div>
          </div>
        )}

        {section === 'Notes' && (
          <div className="page-content focused-page notes-library">
            <div className="notes-page-heading">
              <div><p className="eyebrow">Your writing space</p><h1>Notes</h1><p className="lead">Keep class notes and edited transcripts together in notebooks.</p></div>
              <div><button className="secondary-button" onClick={createWorkspaceFolder}><Icon name="folder" size={15} />New folder</button><button className="primary-button compact-button" onClick={createWorkspaceNotebook}><Icon name="plus" size={15} />New notebook</button></div>
            </div>
            {workspaceStatus && <p className="workspace-status" role="status">{workspaceStatus}</p>}
            <div className="folder-filter" aria-label="Notebook folders">
              <button className={selectedFolder === 'all' ? 'active' : ''} onClick={() => { setSelectedFolder('all'); setSelectedNotebook(undefined); setSelectedNote(undefined) }}>All notebooks</button>
              {workspaceFolders.map((folder) => <button className={selectedFolder === folder.id ? 'active' : ''} key={folder.id} onClick={() => { setSelectedFolder(folder.id); setSelectedNotebook(undefined); setSelectedNote(undefined) }}><Icon name="folder" size={14} />{folder.name}</button>)}
            </div>

            {!activeWorkspaceNotebook ? (
              <div className="workspace-notebook-grid">
                {filteredWorkspaceNotebooks.map((notebook, index) => (
                  <button className="workspace-notebook-card" key={notebook.id} onClick={() => { setSelectedNotebook(notebook.id); setSelectedNote(undefined) }}>
                    <span className={`notebook-swatch swatch-${index % 4}`}><Icon name="book" size={24} /></span>
                    <strong>{notebook.title}</strong>
                    <small>{workspaceNotes.filter((note) => String(note.notebook) === String(notebook.id)).length} pages</small>
                  </button>
                ))}
                <button className="workspace-notebook-card add-card" onClick={createWorkspaceNotebook}><Icon name="plus" size={22} /><strong>Create notebook</strong></button>
              </div>
            ) : (
              <div className="notebook-detail">
                <div className="notebook-detail-heading">
                  <button className="back-button" onClick={() => { setSelectedNotebook(undefined); setSelectedNote(undefined) }}>Back to notebooks</button>
                  <div><h2>{activeWorkspaceNotebook.title}</h2><span>{activeNotebookPages.length} pages</span></div>
                  <label>Folder<select value={activeWorkspaceNotebook.folder ?? ''} onChange={(event) => void moveWorkspaceNotebook(activeWorkspaceNotebook, event.target.value)}><option value="">No folder</option>{workspaceFolders.map((folder) => <option key={folder.id} value={folder.id}>{folder.name}</option>)}</select></label>
                </div>
                <div className="notebook-pages-layout">
                  <aside>
                    <button className="new-page-button" onClick={createWorkspaceNote}><Icon name="plus" size={14} />New page</button>
                    {activeNotebookPages.length === 0 && <p className="empty-note">This notebook has no pages yet.</p>}
                    {activeNotebookPages.map((note) => <button className={selectedNote === note.id ? 'active' : ''} key={note.id} onClick={() => openWorkspaceNote(note)}><strong>{note.title}</strong><small>{note.source === 'transcript' ? 'From transcript' : 'Written note'}</small></button>)}
                  </aside>
                  <article className="page-editor">
                    {selectedNote ? (
                      <>
                        <div className="page-editor-tools"><span>{workspaceStatus === 'Saved' ? 'Saved' : 'Notebook page'}</span><button onClick={saveWorkspaceNote}>Save page</button></div>
                        <input aria-label="Page title" value={noteTitle} onChange={(event) => setNoteTitle(event.target.value)} placeholder="Page title" />
                        <textarea aria-label="Page content" value={noteContent} onChange={(event) => setNoteContent(event.target.value)} placeholder="Start taking notes…" />
                      </>
                    ) : (
                      <div className="page-empty-state"><Icon name="note" size={28} /><h3>Select a page</h3><p>Choose a page from this notebook or create a new one.</p></div>
                    )}
                  </article>
                </div>
              </div>
            )}
          </div>
        )}

        {section === 'Library' && (
          <div className="page-content focused-page">
            <p className="eyebrow">Your library</p>
            <h1>Everything, in one place</h1>
            <div className="filter-row">
              {(['All files', 'Slides', 'Recordings', 'Documents'] as const).map((filter) => (
                <button className={libraryFilter === filter ? 'selected' : ''} key={filter} onClick={() => setLibraryFilter(filter)}>{filter}</button>
              ))}
            </div>
            <div className="file-table">
              {filteredLibraryDocuments.map((document, index) => (
                <div
                  className="library-row"
                  key={document.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => setOpenLibraryDocument(document)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault()
                      setOpenLibraryDocument(document)
                    }
                  }}
                >
                  <span className={`file-type type-${index % 4}`}>{document.type}</span>
                  <div><strong>{document.name}</strong><small>{document.location} · {document.details}</small></div>
                  <details className="library-menu" onClick={(event) => event.stopPropagation()}>
                    <summary aria-label={`Actions for ${document.name}`}>•••</summary>
                    <div>
                      <button onClick={() => editLibraryDocument(document)}>Edit</button>
                      <button onClick={() => moveLibraryDocument(document)}>Move</button>
                      <button onClick={() => duplicateLibraryDocument(document)}>Duplicate</button>
                      <button className="delete-action" onClick={() => deleteLibraryDocument(document)}>Delete</button>
                    </div>
                  </details>
                </div>
              ))}
              {filteredLibraryDocuments.length === 0 && <p className="library-empty">No documents match this filter.</p>}
            </div>
            {openLibraryDocument && (
              <div className="library-preview-overlay" role="presentation" onClick={() => setOpenLibraryDocument(undefined)}>
                <article className="library-preview" role="dialog" aria-modal="true" aria-labelledby="library-preview-title" onClick={(event) => event.stopPropagation()}>
                  <header>
                    <div><span className="file-type">{openLibraryDocument.type}</span><div><h2 id="library-preview-title">{openLibraryDocument.name}</h2><p>{openLibraryDocument.location} · {openLibraryDocument.details}</p></div></div>
                    <button aria-label="Close document" onClick={() => setOpenLibraryDocument(undefined)}>Close</button>
                  </header>
                  <div className="library-preview-content">
                    {openLibraryDocument.type === 'AUD' ? <><Icon name="play" size={34} /><strong>Audio recording</strong><span>Playback preview for {openLibraryDocument.name}</span></> : <><Icon name="note" size={34} /><strong>{openLibraryDocument.type} document</strong><span>Previewing {openLibraryDocument.name}</span></>}
                  </div>
                </article>
              </div>
            )}
          </div>
        )}

        {section === 'Account' && (
          <div className="page-content focused-page">
            <p className="eyebrow">Your profile</p>
            <h1>Account settings</h1>
            <p className="lead">Choose the username you want to use when signing in and around the student community.</p>
            <div className="account-layout">
              <aside className="account-summary">
                <span className="account-avatar">{initials}</span>
                <h2>{displayName}</h2>
                <p>{profile.username ? `@${profile.username}` : 'No username yet'}</p>
                <small>{profile.organization || 'No school added'}</small>
              </aside>
              <div className="account-settings-stack">
                <form className="account-form" onSubmit={saveAccount}>
                  <div className="account-form-heading"><p className="eyebrow">Profile details</p><h2>Personal information</h2></div>
                  {accountStatus && <p className={accountStatus.type === 'success' ? 'form-success' : 'form-error'} role="status">{accountStatus.message}</p>}
                  <label>Full name<input name="name" value={profile.name} onChange={(event) => setProfile((current) => ({ ...current, name: event.target.value }))} required minLength={2} maxLength={80} /></label>
                  <label>Username<input name="username" value={profile.username} onChange={(event) => setProfile((current) => ({ ...current, username: event.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '') }))} required minLength={3} maxLength={24} pattern="[a-z0-9_]+" placeholder="choose_a_username" /><small>3–24 letters, numbers, or underscores.</small></label>
                  <label>Email address<input value={userEmail || 'Hidden in Make preview'} disabled /></label>
                  <label>School or organization<input name="organization" value={profile.organization} onChange={(event) => setProfile((current) => ({ ...current, organization: event.target.value }))} maxLength={120} /></label>
                  <button className="primary-button" type="submit">Save account</button>
                </form>
                <form className="account-form" onSubmit={changePassword}>
                  <div className="account-form-heading"><p className="eyebrow">Security</p><h2>Change password</h2><span>Confirm your current password before choosing a new one.</span></div>
                  {passwordStatus && <p className={passwordStatus.type === 'success' ? 'form-success' : 'form-error'} role="status">{passwordStatus.message}</p>}
                  <label>Current password<input name="currentPassword" type="password" autoComplete="current-password" required minLength={8} maxLength={128} /></label>
                  <label>New password<input name="newPassword" type="password" autoComplete="new-password" required minLength={8} maxLength={128} /><small>Use at least 8 characters.</small></label>
                  <label>Confirm new password<input name="confirmPassword" type="password" autoComplete="new-password" required minLength={8} maxLength={128} /></label>
                  <button className="primary-button" type="submit">Change password</button>
                </form>
              </div>
            </div>
          </div>
        )}

        {section === 'Community' && <div className="page-content focused-page"><p className="eyebrow">Learn together</p><h1>Community notes</h1><p className="lead">Find your organization and course to see notes and explanations students chose to share.</p><div className="class-search"><Icon name="search" /><input placeholder="Search your school, class code, or topic" /><button>Find class</button></div><div className="resource-grid">{[
          ['Visual guide to working memory','PSY 241','Jamie L.','18 saves','Guide'],
          ['Memory models in 6 minutes','PSY 241','Noah R.','Video · 6:24','Video'],
          ['Lecture 7 complete notes','PSY 241','Priya S.','32 saves','Notes'],
        ].map((r,i)=><article key={r[0]}><div className={`resource-art resource-${i}`}><span>{r[4]}</span>{i===1&&<Icon name="play" size={34}/>}</div><div><small>{r[1]}</small><h3>{r[0]}</h3><p>{r[2]} · {r[3]}</p><button>Open resource</button></div></article>)}</div></div>}
      </main>
    </div>
  )
}
