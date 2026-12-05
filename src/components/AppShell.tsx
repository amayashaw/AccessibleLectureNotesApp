'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import Link from 'next/link'
import { transcribeAudioBuffer, formatTimestamp, type TranscriptSegment } from '../lib/local-transcriber'
import { AestheticNoteView } from './AestheticNoteView'
import { GoogleDocsEditor } from './GoogleDocsEditor'
import { generateAestheticNoteFromTranscript, sanitizeAestheticNote, type AestheticNote } from '../lib/note-generator'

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
  uploadedAt?: string
  previewUrl?: string
  mimeType?: string
  linkedTranscriptId?: string
  linkedNoteIds?: string[]
}

const INITIAL_LIBRARY_DOCUMENTS: LibraryDocument[] = []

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
  const [transcriptionError, setTranscriptionError] = useState<string | null>(null)
  const [studyMenuOpen, setStudyMenuOpen] = useState(true)
  const [sidebarHidden, setSidebarHidden] = useState(false)
  const [postTranscribeStep, setPostTranscribeStep] = useState<
    null | 'review-prompt' | 'generate-prompt' | 'slide-upload' | 'note-preview'
  >(null)
  const [isEditingFromWorkflow, setIsEditingFromWorkflow] = useState(false)
  const [workflowSlides, setWorkflowSlides] = useState<File[]>([])
  const [noteGenOverlay, setNoteGenOverlay] = useState<{ active: boolean; progress: number; phrase: string }>({
    active: false,
    progress: 0,
    phrase: 'Preparing study guide layout…',
  })
  const [generatedAestheticNote, setGeneratedAestheticNote] = useState<AestheticNote | null>(null)
  const [savedAestheticNotes, setSavedAestheticNotes] = useState<AestheticNote[]>([])
  const [saveTargetNotebookId, setSaveTargetNotebookId] = useState<string>('')
  const [newInlineNotebookName, setNewInlineNotebookName] = useState<string>('')
  const [showInlineNotebookForm, setShowInlineNotebookForm] = useState<boolean>(false)
  const [activeViewedNoteId, setActiveViewedNoteId] = useState<string | null>(null)
  const [editingAestheticNote, setEditingAestheticNote] = useState<AestheticNote | null>(null)
  const [undoStack, setUndoStack] = useState<AestheticNote[]>([])
  const [redoStack, setRedoStack] = useState<AestheticNote[]>([])
  const [activeHighlightInfo, setActiveHighlightInfo] = useState<{ label: string; hex: string }>({ label: "None", hex: "transparent" })
  const [showHighlightMenu, setShowHighlightMenu] = useState(false)
  const [modalDialog, setModalDialog] = useState<{
    title: string
    description?: string
    label?: string
    placeholder?: string
    initialValue?: string
    confirmLabel: string
    danger?: boolean
    selectOptions?: { value: string; label: string }[]
    onConfirm: (value: string) => void | Promise<void>
  } | null>(null)
  const [modalInputValue, setModalInputValue] = useState("")
  const [libraryDeleteTarget, setLibraryDeleteTarget] = useState<LibraryDocument | null>(null)
  const [referenceFiles, setReferenceFiles] = useState<Array<{ id: string; name: string; size: string; url: string; type: string }>>([])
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
  const [noteTypeFilters, setNoteTypeFilters] = useState<Array<'folders' | 'notebooks' | 'guides'>>([])
  const [selectedFolderIds, setSelectedFolderIds] = useState<string[]>([])
  const [folderParents, setFolderParents] = useState<Record<string, string>>({})
  const [itemStyles, setItemStyles] = useState<Record<string, { icon: string; color: string }>>({})
  const [notebookPaperStyle, setNotebookPaperStyle] = useState<'blank' | 'ruled' | 'dotted' | 'grid' | 'cream'>('ruled')
  const [notebookPageSize, setNotebookPageSize] = useState<'a4' | 'letter' | 'wide'>('wide')
  const [iconPickerTarget, setIconPickerTarget] = useState<{ key: string; title: string } | null>(null)
  const [selectedNotebook, setSelectedNotebook] = useState<WorkspaceID>()
  const [notebookPageIndex, setNotebookPageIndex] = useState(0)
  const swipeStartXRef = useRef<number | null>(null)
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
    const closeOpenMenus = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null
      if (!target) return
      const clickedInsideMenu = target.closest("details.transcript-menu")
      const clickedMenuButton = clickedInsideMenu && target.closest("button")
      document.querySelectorAll("details.transcript-menu[open]").forEach((el) => {
        if (el !== clickedInsideMenu || clickedMenuButton) {
          el.removeAttribute("open")
        }
      })
    }
    document.addEventListener("click", closeOpenMenus, true)
    return () => document.removeEventListener("click", closeOpenMenus, true)
  }, [])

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
    const audio = selected.find((file) => (file.type.startsWith('audio/') || file.type.startsWith('video/') || /\.(mp3|m4a|wav|ogg|aac|mp4|mov|webm)$/i.test(file.name)) || /\.(wav|mp3|m4a|ogg|webm)$/i.test(file.name))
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
    setTranscriptionError(null)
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
      if (audioFile) {
        registerFilesInLibrary([audioFile], {
          forceCategory: 'Recordings',
          linkedTranscriptId: newId,
          customTitle: cleanTitle,
        })
      }
      setWorkflowSlides([])
      setIsEditingFromWorkflow(false)
      setPostTranscribeStep('review-prompt')
    } catch (err) {
      setTranscriptionError(err instanceof Error ? err.message : 'Unable to transcribe this recording. Make sure the file contains audible voice audio.')
      setProcessing(false)
    
      setTranscriptionError(err instanceof Error ? err.message : 'Unable to transcribe this recording. Make sure the file contains audible voice audio.')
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
      setTranscriptionError(err instanceof Error ? err.message : 'Unable to save this recording.')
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

  useEffect(() => {
    try {
      let existingLib: LibraryDocument[] = [];
      try {
        const libRaw = window.localStorage.getItem("scribespace-library");
        if (libRaw) {
          const parsedLib = JSON.parse(libRaw);
          if (Array.isArray(parsedLib)) existingLib = parsedLib;
        }
      } catch {}

      let lecturesList: SavedLecture[] = [];
      try {
        const lecRaw = window.localStorage.getItem("scribespace.lectures.v1");
        if (lecRaw) {
          const parsedLec = JSON.parse(lecRaw);
          if (Array.isArray(parsedLec)) lecturesList = parsedLec;
        }
      } catch {}

      let notesList: AestheticNote[] = [];
      try {
        const stRaw = window.localStorage.getItem("scribespace.itemStyles.v1")
        if (stRaw) {
          const parsedSt = JSON.parse(stRaw)
          if (parsedSt && typeof parsedSt === "object") setItemStyles(parsedSt)
        }
        const fpRaw = window.localStorage.getItem("scribespace.folderParents.v1")
        if (fpRaw) {
          const parsedFp = JSON.parse(fpRaw)
          if (parsedFp && typeof parsedFp === "object") setFolderParents(parsedFp)
        }
      } catch {}
      const raw = window.localStorage.getItem('scribespace.aestheticNotes.v1')
      if (raw) {
        const parsed = JSON.parse(raw)
        if (Array.isArray(parsed)) {
          notesList = parsed.map((n) => sanitizeAestheticNote(n));
          setSavedAestheticNotes(notesList);
        }
      }
      // Backfill any saved recordings & attached slides into Library if not already present
      const backfilled = [...existingLib];
      for (const lec of lecturesList) {
        if (lec.source === "manual") continue;
        const alreadyInLib = backfilled.some(
          (d) => d.linkedTranscriptId === lec.id || d.name.toLowerCase() === (lec.title || "").toLowerCase()
        );
        const linkedNoteIds = notesList.filter((n) => n.sourceTranscriptId === lec.id).map((n) => n.id);
        if (!alreadyInLib) {
          backfilled.push({
            id: "rec-" + lec.id,
            name: lec.title || "Lecture recording",
            type: "AUD",
            category: "Recordings",
            location: "Recordings",
            details: "Audio recording",
            uploadedAt: lec.lectureDate || lec.savedAt?.slice(0, 10) || "Saved",
            previewUrl: lec.audioURL,
            linkedTranscriptId: lec.id,
            linkedNoteIds,
          });
        }
      }
      for (const note of notesList) {
        for (const slideName of note.attachedSlides || []) {
          const existingSlide = backfilled.find((d) => d.name.toLowerCase() === slideName.toLowerCase());
          if (existingSlide) {
            existingSlide.linkedNoteIds = Array.from(new Set([...(existingSlide.linkedNoteIds || []), note.id]));
            if (note.sourceTranscriptId && !existingSlide.linkedTranscriptId) {
              existingSlide.linkedTranscriptId = note.sourceTranscriptId;
            }
          } else {
            backfilled.push({
              id: "slide-" + crypto.randomUUID(),
              name: slideName,
              type: slideName.toLowerCase().endsWith(".pdf") ? "PDF" : "DOC",
              category: "Slides",
              location: "Slides",
              details: "Linked slide deck",
              uploadedAt: note.date || "Saved",
              linkedTranscriptId: note.sourceTranscriptId,
              linkedNoteIds: [note.id],
            });
          }
        }
      }
      if (backfilled.length > 0) {
        setLibraryDocuments(backfilled);
        try { window.localStorage.setItem("scribespace-library", JSON.stringify(backfilled)); } catch {}
      }
    } catch {}
  }, [])

  function formatFileSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  }

  function classifyLibraryFile(file: File): { category: LibraryCategory; type: 'PDF' | 'AUD' | 'DOC' } {
    const lower = file.name.toLowerCase()
    if (file.type.startsWith('audio/') || file.type.startsWith('video/') || /\.(mp3|wav|m4a|webm|ogg|mp4|mov)$/.test(lower)) {
      return { category: 'Recordings', type: 'AUD' }
    }
    if (/\.(ppt|pptx|key)$/.test(lower) || lower.includes('slide') || lower.includes('lecture')) {
      return { category: 'Slides', type: 'PDF' }
    }
    if (file.type === 'application/pdf' || lower.endsWith('.pdf')) {
      return { category: 'Documents', type: 'PDF' }
    }
    return { category: 'Documents', type: 'DOC' }
  }

  function registerFilesInLibrary(
    files: File[],
    options?: {
      forceCategory?: LibraryCategory
      linkedTranscriptId?: string
      linkedNoteId?: string
      customTitle?: string
    },
  ): LibraryDocument[] {
    const nowLabel = new Date().toLocaleString([], {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
    const created: LibraryDocument[] = files.map((file) => {
      const detected = classifyLibraryFile(file)
      const category = options?.forceCategory || detected.category
      const type: 'PDF' | 'AUD' | 'DOC' =
        category === 'Recordings' ? 'AUD' : file.name.toLowerCase().endsWith('.pdf') || category === 'Slides' ? 'PDF' : 'DOC'
      let previewUrl: string | undefined
      try {
        previewUrl = URL.createObjectURL(file)
      } catch {}
      return {
        id: crypto.randomUUID(),
        name: options?.customTitle?.trim() || file.name,
        type,
        category,
        location: category,
        details: formatFileSize(file.size),
        uploadedAt: nowLabel,
        previewUrl,
        mimeType: file.type,
        linkedTranscriptId: options?.linkedTranscriptId,
        linkedNoteIds: options?.linkedNoteId ? [options.linkedNoteId] : [],
      }
    })
    persistLibrary([...created, ...libraryDocuments])
    return created
  }

  function openSlideInLibrary(slideName: string) {
    const match = libraryDocuments.find(
      (doc) => doc.name.toLowerCase() === slideName.toLowerCase() && (doc.category === 'Slides' || doc.category === 'Documents'),
    )
    setPostTranscribeStep(null)
    setLibraryFilter(match?.category || 'Slides')
    setSection('Library')
    if (match) {
      setOpenLibraryDocument(match)
    }
  }

  function renameAestheticNote(noteId: string, rawNewTitle: string) {
    const trimmed = rawNewTitle.trim()
    if (!trimmed) return
    const upperTitle = trimmed.toUpperCase()
    const applyRename = (n: AestheticNote): AestheticNote =>
      n.id === noteId
        ? {
            ...n,
            title: upperTitle,
            overview: {
              ...n.overview,
              heading: `1. What is ${trimmed}?`,
            },
          }
        : n

    if (generatedAestheticNote?.id === noteId) {
      setGeneratedAestheticNote(applyRename(generatedAestheticNote))
    }
    persistAestheticNotes(savedAestheticNotes.map(applyRename))
  }

    function persistFolderParents(next: Record<string, string>) {
    setFolderParents(next)
    try { window.localStorage.setItem("scribespace.folderParents.v1", JSON.stringify(next)) } catch {}
  }

  function saveItemStyle(key: string, icon: string, color: string) {
    const next = { ...itemStyles, [key]: { icon, color } }
    setItemStyles(next)
    try { window.localStorage.setItem("scribespace.itemStyles.v1", JSON.stringify(next)) } catch {}
  }

  function renameWorkspaceFolder(folder: WorkspaceFolder) {
    setModalInputValue(folder.name)
    setModalDialog({
      title: "Rename folder",
      label: "Folder name",
      confirmLabel: "Save name",
      onConfirm: async (newName) => {
        if (!newName.trim()) return
        const updated = await workspaceRequest<WorkspaceFolder>("PATCH", {
          action: "renameFolder",
          id: folder.id,
          name: newName.trim(),
        })
        if (updated) {
          setWorkspaceFolders((curr) => curr.map((f) => (f.id === folder.id ? updated : f)))
        } else {
          setWorkspaceFolders((curr) => curr.map((f) => (f.id === folder.id ? { ...f, name: newName.trim() } : f)))
        }
      },
    })
  }

  function moveWorkspaceFolder(folder: WorkspaceFolder) {
    const options = [
      { value: "", label: "Top level (No parent folder)" },
      ...workspaceFolders
        .filter((f) => String(f.id) !== String(folder.id))
        .map((f) => ({ value: String(f.id), label: `📁 ${f.name}` })),
    ]
    setModalInputValue(folderParents[String(folder.id)] || "")
    setModalDialog({
      title: `Move "${folder.name}" into a folder`,
      label: "Parent folder",
      confirmLabel: "Move folder",
      selectOptions: options,
      onConfirm: (parentId) => {
        const next = { ...folderParents }
        if (!parentId) {
          delete next[String(folder.id)]
        } else {
          next[String(folder.id)] = parentId
        }
        persistFolderParents(next)
      },
    })
  }

  function deleteWorkspaceFolder(folder: WorkspaceFolder) {
    setModalDialog({
      title: `Delete "${folder.name}"?`,
      description: "Notebooks and sub-folders inside will be kept and moved back to the top level.",
      confirmLabel: "Delete folder",
      danger: true,
      onConfirm: async () => {
        await workspaceRequest<WorkspaceFolder>("PATCH", { action: "deleteFolder", id: folder.id })
        setWorkspaceFolders((curr) => curr.filter((f) => f.id !== folder.id))
        setWorkspaceNotebooks((curr) =>
          curr.map((nb) => (String(nb.folder ?? "") === String(folder.id) ? { ...nb, folder: null } : nb)),
        )
        const nextParents = { ...folderParents }
        delete nextParents[String(folder.id)]
        for (const [childId, pId] of Object.entries(nextParents)) {
          if (pId === String(folder.id)) delete nextParents[childId]
        }
        persistFolderParents(nextParents)
        setSelectedFolderIds((prev) => prev.filter((id) => id !== String(folder.id)))
      },
    })
  }

  function openSlideInLibrary(slideName: string) {
    const match = libraryDocuments.find((doc) => doc.name.toLowerCase() === slideName.toLowerCase())
    setPostTranscribeStep(null)
    setLibraryFilter(match?.category || "Slides")
    setSection("Library")
    if (match) setOpenLibraryDocument(match)
  }

  function renameAestheticNote(noteId: string, rawNewTitle?: string) {
    const target = savedAestheticNotes.find((n) => n.id === noteId) || generatedAestheticNote
    const applyRename = (n: AestheticNote, newTitle: string): AestheticNote =>
      n.id === noteId
        ? {
            ...n,
            title: newTitle.toUpperCase(),
            overview: { ...n.overview, heading: "1. What is " + newTitle + "?" },
          }
        : n

    if (rawNewTitle !== undefined) {
      const trimmed = rawNewTitle.trim()
      if (!trimmed) return
      if (generatedAestheticNote?.id === noteId) setGeneratedAestheticNote(applyRename(generatedAestheticNote, trimmed))
      persistAestheticNotes(savedAestheticNotes.map((n) => applyRename(n, trimmed)))
      return
    }

    setModalInputValue(target?.title || "")
    setModalDialog({
      title: "Rename study guide",
      label: "Study guide title",
      placeholder: "Enter a title",
      confirmLabel: "Save title",
      onConfirm: (val) => {
        const trimmed = val.trim()
        if (!trimmed) return
        if (generatedAestheticNote?.id === noteId) setGeneratedAestheticNote(applyRename(generatedAestheticNote, trimmed))
        persistAestheticNotes(savedAestheticNotes.map((n) => applyRename(n, trimmed)))
      },
    })
  }

  function moveAestheticNote(note: AestheticNote) {
    const options = [
      { value: "__unfiled__", label: "Unfiled (No notebook)" },
      ...workspaceNotebooks.map((nb) => ({ value: String(nb.id), label: `📓 ${nb.title}` })),
    ]
    setModalInputValue(note.notebookId ? String(note.notebookId) : "__unfiled__")
    setModalDialog({
      title: "Move study guide to notebook",
      label: "Destination notebook",
      confirmLabel: "Move study guide",
      selectOptions: options,
      onConfirm: (selectedVal) => {
        const nextNotebookId = selectedVal === "__unfiled__" ? undefined : selectedVal
        persistAestheticNotes(
          savedAestheticNotes.map((n) => (n.id === note.id ? { ...n, notebookId: nextNotebookId } : n)),
        )
      },
    })
  }

  function deleteAestheticNote(note: AestheticNote) {
    setModalDialog({
      title: `Delete "${note.title}"?`,
      description: "Your original recording, slides, and transcript in Library and Transcripts will stay untouched.",
      confirmLabel: "Delete study guide",
      danger: true,
      onConfirm: () => {
        persistAestheticNotes(savedAestheticNotes.filter((n) => n.id !== note.id))
        if (activeViewedNoteId === note.id) setActiveViewedNoteId(null)
      },
    })
  }

  function persistAestheticNotes(notes: AestheticNote[]) {
    setSavedAestheticNotes(notes)
    try {
      window.localStorage.setItem('scribespace.aestheticNotes.v1', JSON.stringify(notes))
    } catch {}
  }

  function startAestheticNoteGeneration(includeSlides: boolean) {
    setPostTranscribeStep(null)
    const phrases = [
      'Analyzing lecture structure and key concepts…',
      includeSlides && workflowSlides.length > 0
        ? `Uploading and aligning ${workflowSlides.length} slide deck(s)…`
        : 'Extracting core definitions and takeaways…',
      'Building visual concept flows & memory tricks…',
      'Applying pastel highlights & study-sheet layout…',
    ]
    setNoteGenOverlay({ active: true, progress: 12, phrase: phrases[0] })

    let stepIdx = 0
    const interval = window.setInterval(() => {
      stepIdx += 1
      const nextProgress = Math.min(92, 12 + stepIdx * 24)
      const nextPhrase = phrases[Math.min(phrases.length - 1, stepIdx)]
      setNoteGenOverlay({ active: true, progress: nextProgress, phrase: nextPhrase })
    }, 650)

    window.setTimeout(() => {
      window.clearInterval(interval)
      const created = generateAestheticNoteFromTranscript({
        title: lectureTitle || 'Lecture Notes',
        transcriptText: transcript,
        attachedSlideNames: includeSlides ? workflowSlides.map((f) => f.name) : [],
        sourceTranscriptId: currentLectureId || undefined,
      })
      let nextLib = [...libraryDocuments];
      if (includeSlides && workflowSlides.length > 0) {
        const nowLabel = new Date().toLocaleString([], { month: "short", day: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit" });
        for (const file of workflowSlides) {
          const idx = nextLib.findIndex((d) => d.name.toLowerCase() === file.name.toLowerCase());
          let previewUrl: string | undefined;
          try { previewUrl = URL.createObjectURL(file); } catch {}
          if (idx !== -1) {
            nextLib[idx] = {
              ...nextLib[idx],
              previewUrl: previewUrl || nextLib[idx].previewUrl,
              mimeType: file.type || nextLib[idx].mimeType,
              linkedTranscriptId: currentLectureId || nextLib[idx].linkedTranscriptId,
              linkedNoteIds: Array.from(new Set([...(nextLib[idx].linkedNoteIds || []), created.id])),
            };
          } else {
            nextLib.unshift({
              id: crypto.randomUUID(),
              name: file.name,
              type: file.name.toLowerCase().endsWith(".pdf") ? "PDF" : "DOC",
              category: "Slides",
              location: "Slides",
              details: formatFileSize(file.size),
              uploadedAt: nowLabel,
              previewUrl,
              mimeType: file.type,
              linkedTranscriptId: currentLectureId || undefined,
              linkedNoteIds: [created.id],
            });
          }
        }
      }
      if (currentLectureId) {
        nextLib = nextLib.map((doc) =>
          doc.linkedTranscriptId === currentLectureId
            ? { ...doc, linkedNoteIds: Array.from(new Set([...(doc.linkedNoteIds || []), created.id])) }
            : doc
        );
      }
      persistLibrary(nextLib);
      setGeneratedAestheticNote(created)
      setSaveTargetNotebookId(workspaceNotebooks[0]?.id ? String(workspaceNotebooks[0].id) : '')
      setShowInlineNotebookForm(workspaceNotebooks.length === 0)
      setNoteGenOverlay({ active: false, progress: 100, phrase: 'Complete!' })
      setPostTranscribeStep('note-preview')
    }, 2700)
  }

  function finalizeSaveAestheticNote(targetNotebookId?: string) {
    if (!generatedAestheticNote) return
    const finalNote: AestheticNote = {
      ...generatedAestheticNote,
      notebookId: targetNotebookId || undefined,
    }
    const updated = [finalNote, ...savedAestheticNotes.filter((n) => n.id !== finalNote.id)]
    persistAestheticNotes(updated)
    setActiveViewedNoteId(finalNote.id)
    setPostTranscribeStep(null)
    setWorkflowSlides([])
    setIsEditingFromWorkflow(false)
    setSaveSuccessBanner(
      targetNotebookId
        ? '✓ Aesthetic notes saved to your notebook!'
        : '✓ Aesthetic notes saved to Notes!',
    )
    setTimeout(() => setSaveSuccessBanner(null), 4500)
    setSection('Notes')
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
    if (!currentLectureId || !true) return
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

  function createWorkspaceFolder() {
    setModalInputValue("")
    setModalDialog({
      title: "Create a new folder",
      label: "Folder name",
      placeholder: "e.g., Fall 2026, IS451, Biology",
      confirmLabel: "Create folder",
      onConfirm: async (name) => {
        if (!name.trim()) return
        const folder = await workspaceRequest<WorkspaceFolder>("POST", { action: "createFolder", name: name.trim() })
        if (folder) {
          setWorkspaceFolders((current) => [...current, folder].sort((a, b) => a.name.localeCompare(b.name)))
          setSelectedFolder(folder.id)
        }
      },
    })
  }

  function createWorkspaceNotebook() {
    setModalInputValue("")
    setModalDialog({
      title: "Create a new notebook",
      label: "Notebook title",
      placeholder: "e.g., Lecture Notes, Exam Prep",
      confirmLabel: "Create notebook",
      onConfirm: async (title) => {
        if (!title.trim()) return
        const folder = selectedFolder === "all" ? undefined : selectedFolder
        const notebook = await workspaceRequest<WorkspaceNotebook>("POST", { action: "createNotebook", title: title.trim(), folder })
        if (notebook) {
          setWorkspaceNotebooks((current) => [notebook, ...current])
          setSelectedNotebook(notebook.id)
          setSelectedNote(undefined)
          setSection("Notes")
        }
      },
    })
  }

  function renameWorkspaceNotebook(notebook: WorkspaceNotebook) {
    setModalInputValue(notebook.title)
    setModalDialog({
      title: "Rename notebook",
      label: "Notebook title",
      confirmLabel: "Save title",
      onConfirm: async (title) => {
        if (!title.trim()) return
        const updated = await workspaceRequest<WorkspaceNotebook>("PATCH", {
          action: "renameNotebook",
          id: notebook.id,
          title: title.trim(),
        })
        if (updated) {
          setWorkspaceNotebooks((current) => current.map((nb) => (nb.id === notebook.id ? updated : nb)))
        } else {
          setWorkspaceNotebooks((current) =>
            current.map((nb) => (nb.id === notebook.id ? { ...nb, title: title.trim() } : nb)),
          )
        }
      },
    })
  }

  function promptMoveWorkspaceNotebook(notebook: WorkspaceNotebook) {
    const options = [
      { value: "", label: "No folder (Top level)" },
      ...workspaceFolders.map((f) => ({ value: String(f.id), label: `📁 ${f.name}` })),
    ]
    setModalInputValue(notebook.folder ? String(notebook.folder) : "")
    setModalDialog({
      title: `Move "${notebook.title}" to folder`,
      label: "Destination folder",
      confirmLabel: "Move notebook",
      selectOptions: options,
      onConfirm: async (folderId) => {
        await moveWorkspaceNotebook(notebook, folderId)
      },
    })
  }

  function deleteWorkspaceNotebook(notebook: WorkspaceNotebook) {
    setModalDialog({
      title: `Delete "${notebook.title}"?`,
      description: "Any study guides linked to this notebook will remain safe in Unfiled.",
      confirmLabel: "Delete notebook",
      danger: true,
      onConfirm: async () => {
        await workspaceRequest<WorkspaceNotebook>("PATCH", {
          action: "deleteNotebook",
          id: notebook.id,
        })
        setWorkspaceNotebooks((current) => current.filter((nb) => nb.id !== notebook.id))
        persistAestheticNotes(
          savedAestheticNotes.map((sn) =>
            String(sn.notebookId ?? "") === String(notebook.id) ? { ...sn, notebookId: undefined } : sn,
          ),
        )
        if (selectedNotebook === notebook.id) {
          setSelectedNotebook(undefined)
          setSelectedNote(undefined)
        }
      },
    })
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
    setModalInputValue(document.name)
    setModalDialog({
      title: "Rename file everywhere",
      label: "Updates this name in Library, Transcripts, and Notes",
      confirmLabel: "Rename file",
      onConfirm: (rawName) => {
        if (!rawName.trim()) return
        const newName = rawName.trim()
    const oldName = document.name

    // 1. Update in Library
    const updated = { ...document, name: newName }
    persistLibrary(libraryDocuments.map((item) => (item.id === document.id ? updated : item)))
    if (openLibraryDocument?.id === document.id) setOpenLibraryDocument(updated)

    // 2. If it's a recording linked to a transcript, rename the transcript too
    if (document.linkedTranscriptId) {
      persistLectures(
        savedLectures.map((lec) => (lec.id === document.linkedTranscriptId ? { ...lec, title: newName } : lec)),
      )
      if (currentLectureId === document.linkedTranscriptId) {
        setLectureTitle(newName)
      }
    }

    // 3. Update any attachedSlides references in Aesthetic Study Guides
    const updatedNotes = savedAestheticNotes.map((note) => ({
      ...note,
      attachedSlides: note.attachedSlides.map((s) => (s.toLowerCase() === oldName.toLowerCase() ? newName : s)),
    }))
    persistAestheticNotes(updatedNotes)
    if (generatedAestheticNote) {
      setGeneratedAestheticNote({
        ...generatedAestheticNote,
        attachedSlides: generatedAestheticNote.attachedSlides.map((s) =>
          s.toLowerCase() === oldName.toLowerCase() ? newName : s,
        ),
      })
    }
      },
    })
  }

  function moveLibraryDocument(document: LibraryDocument) {
    setModalInputValue(document.location || "")
    setModalDialog({
      title: `Move "${document.name}"`,
      label: "Class, folder, or notebook",
      placeholder: "e.g., IS451, Slides, Fall 2026",
      confirmLabel: "Move file",
      onConfirm: (location) => {
        if (!location.trim()) return
        const updated = { ...document, location: location.trim() }
        persistLibrary(libraryDocuments.map((item) => (item.id === document.id ? updated : item)))
        if (openLibraryDocument?.id === document.id) setOpenLibraryDocument(updated)
      },
    })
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
    setLibraryDeleteTarget(document)
  }

  function confirmDeleteLibraryDocument() {
    if (!libraryDeleteTarget) return
    const target = libraryDeleteTarget
    // Remove from Library
    persistLibrary(libraryDocuments.filter((item) => item.id !== target.id))
    // Remove slide link badge from notes while preserving all generated study guide content & transcripts
    const cleanedNotes = savedAestheticNotes.map((note) => ({
      ...note,
      attachedSlides: note.attachedSlides.filter((s) => s.toLowerCase() !== target.name.toLowerCase()),
    }))
    persistAestheticNotes(cleanedNotes)
    if (generatedAestheticNote) {
      setGeneratedAestheticNote({
        ...generatedAestheticNote,
        attachedSlides: generatedAestheticNote.attachedSlides.filter(
          (s) => s.toLowerCase() !== target.name.toLowerCase(),
        ),
      })
    }
    if (openLibraryDocument?.id === target.id) setOpenLibraryDocument(undefined)
    setLibraryDeleteTarget(null)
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
    <div className="app-frame" style={sidebarHidden ? { gridTemplateColumns: "1fr" } : undefined}>
      {!sidebarHidden && (
      <aside className="sidebar">
        <div>
          <Link className="brand" href="/">Scribe<span>Space</span></Link>
          <nav aria-label="Main navigation">
            {nav.map((item) => {
              if (item.label === 'Transcripts') {
                const isStudyActive = section === 'Transcripts' || section === 'Notes'
                return (
                  <div key="study-space-group" style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <button
                      type="button"
                      className={isStudyActive ? 'nav-item active' : 'nav-item'}
                      aria-expanded={studyMenuOpen}
                      onClick={() => setStudyMenuOpen((prev) => !prev)}
                      style={{ justifyContent: 'space-between' }}
                    >
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '10px' }}>
                        <Icon name="book" />
                        Study Space
                      </span>
                      <span style={{ fontSize: '11px', opacity: 0.75 }}>{studyMenuOpen ? '▾' : '▸'}</span>
                    </button>
                    {studyMenuOpen && (
                      <div style={{ paddingLeft: '22px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        <button
                          type="button"
                          className={section === 'Transcripts' ? 'nav-item active' : 'nav-item'}
                          onClick={() => {
                            setPostTranscribeStep(null)
                            setSection('Transcripts')
                          }}
                          style={{ fontSize: '13.5px', padding: '8px 12px' }}
                        >
                          <Icon name="note" size={16} />
                          Transcripts
                        </button>
                        <button
                          type="button"
                          className={section === 'Notes' ? 'nav-item active' : 'nav-item'}
                          onClick={() => {
                            setPostTranscribeStep(null)
                            setSection('Notes')
                          }}
                          style={{ fontSize: '13.5px', padding: '8px 12px' }}
                        >
                          <Icon name="book" size={16} />
                          Notes
                        </button>
                      </div>
                    )}
                  </div>
                )
              }
              if (item.label === 'Notes') return null
              return (
                <button
                  className={section === item.label && !postTranscribeStep ? 'nav-item active' : 'nav-item'}
                  key={item.label}
                  onClick={() => {
                    setPostTranscribeStep(null)
                    setSection(item.label)
                  }}
                >
                  <Icon name={item.icon} />
                  {item.label}
                </button>
              )
            })}
          </nav>
        </div>
        <div>
          <div className="storage-card"><div><span>Storage</span><strong>2.4 of 10 GB</strong></div><div className="storage-track"><i /></div><p>Plenty of room for this semester.</p></div>
          <button className="profile" onClick={() => setSection('Account')}><span className="avatar">{initials}</span><div><strong>{displayName}</strong><small>{profile.username ? `@${profile.username}` : 'Add a username'}</small></div><Icon name="chevron" size={16} /></button>
        </div>
      </aside>
      )}

      <main className="workspace">
        <header className="topbar">
          <button
            type="button"
            onClick={() => setSidebarHidden((prev) => !prev)}
            aria-label={sidebarHidden ? "Show navigation sidebar" : "Hide navigation sidebar"}
            title={sidebarHidden ? "Show sidebar" : "Hide sidebar"}
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              width: "34px",
              height: "34px",
              borderRadius: "8px",
              border: "1px solid #e2e8f0",
              background: "#ffffff",
              color: "#334155",
              cursor: "pointer",
              marginRight: "8px",
              flexShrink: 0,
            }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="3" width="18" height="18" rx="2" />
              <path d="M9 3v18" />
            </svg>
          </button>
          <div className="search"><Icon name="search" /><input aria-label="Search all notes and classes" placeholder="Search notes, classes, or people" /></div>
          <div className="top-actions"><span className={transcriptDirty ? 'sync-dot unsaved' : 'sync-dot'} /><span aria-live="polite">{transcriptDirty ? 'Unsaved transcript changes' : 'All changes saved'}</span><form action="/auth/logout" method="post"><button className="text-link" type="submit">Sign out</button></form></div>
        </header>

        {/* Translucent Dark Loading Overlay for Aesthetic Note Generation */}
        {noteGenOverlay.active && (
          <div
            role="status"
            aria-live="polite"
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 9999,
              background: 'rgba(13, 16, 26, 0.80)',
              backdropFilter: 'blur(6px)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '32px',
              color: '#ffffff',
            }}
          >
            <div style={{ width: 'min(820px, 90vw)', textAlign: 'center' }}>
              <div
                style={{
                  width: '100%',
                  height: '22px',
                  borderRadius: '999px',
                  background: 'rgba(255, 255, 255, 0.16)',
                  overflow: 'hidden',
                  border: '1px solid rgba(255, 255, 255, 0.25)',
                  boxShadow: '0 8px 30px rgba(0, 0, 0, 0.45)',
                }}
              >
                <div
                  style={{
                    width: `${noteGenOverlay.progress}%`,
                    height: '100%',
                    background: 'linear-gradient(90deg, #818cf8 0%, #c084fc 50%, #34d399 100%)',
                    transition: 'width 0.45s ease',
                  }}
                />
              </div>
              <p
                style={{
                  marginTop: '20px',
                  fontSize: '18px',
                  fontWeight: 600,
                  letterSpacing: '0.01em',
                  color: '#f8fafc',
                }}
              >
                {noteGenOverlay.phrase}
              </p>
              <p style={{ marginTop: '6px', fontSize: '13.5px', color: '#cbd5e1' }}>
                Organizing your lecture into an aesthetic study guide…
              </p>
            </div>
          </div>
        )}

        {/* Step 1: Review & Edit Prompt */}
        {postTranscribeStep === 'review-prompt' && (
          <div className="page-content focused-page" style={{ maxWidth: '640px', margin: '48px auto', textAlign: 'center' }}>
            <div style={{ background: '#ffffff', borderRadius: '20px', padding: '36px', border: '1px solid #e2e8f0', boxShadow: '0 12px 32px rgba(15,23,42,0.06)' }}>
              <p className="eyebrow">Transcript Saved</p>
              <h1 style={{ fontSize: '26px', marginBottom: '12px' }}>Would you like to review and edit your transcript?</h1>
              <div style={{ textAlign: 'left', margin: '18px auto 20px', maxWidth: '460px' }}>
                <label
                  htmlFor="workflow-rename-input"
                  style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#334155', marginBottom: '6px' }}
                >
                  Recording name
                </label>
                <input
                  id="workflow-rename-input"
                  type="text"
                  value={lectureTitle}
                  onChange={(e) => {
                    const nextTitle = e.target.value
                    setLectureTitle(nextTitle)
                    if (currentLectureId) {
                      persistLectures(
                        savedLectures.map((item) =>
                          item.id === currentLectureId ? { ...item, title: nextTitle.trim() || 'Untitled lecture' } : item
                        )
                      )
                    }
                  }}
                  placeholder="Rename this recording"
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: '10px',
                    border: '1px solid #cbd5e1',
                    fontSize: '14px',
                  }}
                />
              </div>
              <p style={{ color: '#475569', marginBottom: '26px' }}>
                We saved <strong>{lectureTitle || 'your transcript'}</strong>
                {transcriptSegments.filter((s) => s.flagged).length > 0
                  ? ` and flagged ${transcriptSegments.filter((s) => s.flagged).length} section(s) that may need a quick look.`
                  : '.'}
              </p>
              <div style={{ display: 'flex', justifyContent: 'center', gap: '14px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => {
                    setIsEditingFromWorkflow(true)
                    setPostTranscribeStep(null)
                    setSection('Transcripts')
                  }}
                >
                  Edit transcript
                </button>
                <button
                  type="button"
                  className="primary-button"
                  onClick={() => setPostTranscribeStep('generate-prompt')}
                >
                  Finish →
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Step 2: Ask to Generate Aesthetic Notes */}
        {postTranscribeStep === 'generate-prompt' && (
          <div className="page-content focused-page" style={{ maxWidth: '640px', margin: '48px auto', textAlign: 'center' }}>
            <div style={{ background: '#ffffff', borderRadius: '20px', padding: '36px', border: '1px solid #e2e8f0', boxShadow: '0 12px 32px rgba(15,23,42,0.06)' }}>
              <p className="eyebrow">Aesthetic Study Guide</p>
              <h1 style={{ fontSize: '26px', marginBottom: '12px' }}>Would you like to generate aesthetic notes?</h1>
              <p style={{ color: '#475569', marginBottom: '26px' }}>
                Turn your transcript into an organized study sheet with highlighted key concepts, memory tricks, flow diagrams, and comparison tables.
              </p>
              <div style={{ display: 'flex', justifyContent: 'center', gap: '14px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => {
                    setPostTranscribeStep(null)
                    setSection('Transcripts')
                  }}
                >
                  No, go to Transcripts
                </button>
                <button
                  type="button"
                  className="primary-button"
                  onClick={() => setPostTranscribeStep('slide-upload')}
                >
                  Yes, generate notes ✨
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Step 3: Encourage Uploading Class Slides */}
        {postTranscribeStep === 'slide-upload' && (
          <div className="page-content focused-page" style={{ maxWidth: '680px', margin: '40px auto' }}>
            <div style={{ background: '#ffffff', borderRadius: '20px', padding: '36px', border: '1px solid #e2e8f0', boxShadow: '0 12px 32px rgba(15,23,42,0.06)' }}>
              <p className="eyebrow">Optional Context</p>
              <h1 style={{ fontSize: '26px', marginBottom: '10px' }}>Upload class slides that connect to this lecture</h1>
              <p style={{ color: '#475569', marginBottom: '20px' }}>
                Adding your lecture slides helps connect diagrams, formulas, and key terminology to your generated study guide.
              </p>

              <label
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '28px',
                  borderRadius: '14px',
                  border: '2px dashed #a5b4fc',
                  background: '#f8fafc',
                  cursor: 'pointer',
                  marginBottom: '16px',
                  textAlign: 'center',
                }}
              >
                <Icon name="upload" size={24} />
                <strong style={{ marginTop: '8px' }}>Choose lecture slides (PDF, PPTX, PNG, JPG)</strong>
                <span style={{ fontSize: '13px', color: '#64748b', marginTop: '4px' }}>
                  Optional — you can also finish without uploading slides
                </span>
                <input
                  type="file"
                  multiple
                  accept=".pdf,.ppt,.pptx,.png,.jpg,.jpeg,.webp"
                  style={{ display: 'none' }}
                  onChange={(e) => {
                    const files = Array.from(e.target.files || [])
                    if (files.length > 0) setWorkflowSlides((prev) => [...prev, ...files])
                  }}
                />
              </label>

              {workflowSlides.length > 0 && (
                <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 20px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {workflowSlides.map((file, idx) => (
                    <li
                      key={`${file.name}-${idx}`}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '8px 12px',
                        borderRadius: '8px',
                        background: '#eef2ff',
                        fontSize: '13.5px',
                      }}
                    >
                      <span>📎 {file.name}</span>
                      <button
                        type="button"
                        className="text-link"
                        onClick={() => setWorkflowSlides((prev) => prev.filter((_, i) => i !== idx))}
                      >
                        Remove
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => startAestheticNoteGeneration(false)}
                >
                  Finish without uploading
                </button>
                <button
                  type="button"
                  className="primary-button"
                  onClick={() => startAestheticNoteGeneration(true)}
                >
                  {workflowSlides.length > 0 ? 'Generate notes with slides ✨' : 'Generate notes ✨'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Step 5: Generated Aesthetic Note Preview + Save to Notebook or Notes */}
        {postTranscribeStep === 'note-preview' && generatedAestheticNote && (
          <div className="page-content focused-page" style={{ maxWidth: '980px', margin: '0 auto' }}>
            <div
              style={{
                background: '#ffffff',
                borderRadius: '16px',
                padding: '20px 24px',
                border: '1px solid #cbd5e1',
                marginBottom: '24px',
                display: 'flex',
                flexDirection: 'column',
                gap: '14px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
                <div>
                  <p className="eyebrow" style={{ marginBottom: '2px' }}>Study Guide Ready</p>
                  <h2 style={{ margin: 0, fontSize: '20px' }}>Where would you like to save these notes?</h2>
                  <div style={{ marginTop: '10px', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <label htmlFor="preview-note-rename-input" style={{ fontSize: '13px', fontWeight: 600, color: '#334155' }}>
                      Note title:
                    </label>
                    <input
                      id="preview-note-rename-input"
                      type="text"
                      defaultValue={generatedAestheticNote.title}
                      onBlur={(e) => renameAestheticNote(generatedAestheticNote.id, e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') renameAestheticNote(generatedAestheticNote.id, (e.target as HTMLInputElement).value)
                      }}
                      placeholder="Rename this study guide"
                      style={{
                        padding: '6px 10px',
                        borderRadius: '8px',
                        border: '1px solid #cbd5e1',
                        fontSize: '13.5px',
                        minWidth: '280px',
                      }}
                    />
                  </div>
                </div>
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => finalizeSaveAestheticNote(undefined)}
                >
                  Save as Note (Unfiled)
                </button>
              </div>

              {workspaceNotebooks.length === 0 && !showInlineNotebookForm ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap', fontSize: '14px', color: '#475569' }}>
                  <span>No notebooks yet.</span>
                  <button
                    type="button"
                    className="primary-button compact-button"
                    onClick={() => setShowInlineNotebookForm(true)}
                  >
                    + Create notebook
                  </button>
                </div>
              ) : (
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                  {workspaceNotebooks.length > 0 && (
                    <>
                      <select
                        aria-label="Choose a notebook"
                        value={saveTargetNotebookId}
                        onChange={(e) => setSaveTargetNotebookId(e.target.value)}
                        style={{ padding: '8px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '14px' }}
                      >
                        <option value="">Select a notebook…</option>
                        {workspaceNotebooks.map((nb) => (
                          <option key={nb.id} value={String(nb.id)}>
                            {nb.title}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className="primary-button compact-button"
                        disabled={!saveTargetNotebookId}
                        onClick={() => finalizeSaveAestheticNote(saveTargetNotebookId)}
                      >
                        Save to Notebook
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    className="text-link"
                    onClick={() => setShowInlineNotebookForm((prev) => !prev)}
                  >
                    + Create notebook
                  </button>
                </div>
              )}

              {showInlineNotebookForm && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                  <input
                    type="text"
                    placeholder="New notebook name (e.g., CS 101)"
                    value={newInlineNotebookName}
                    onChange={(e) => setNewInlineNotebookName(e.target.value)}
                    style={{ padding: '8px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '14px', minWidth: '240px' }}
                  />
                  <button
                    type="button"
                    className="primary-button compact-button"
                    onClick={() => {
                      const trimmed = newInlineNotebookName.trim()
                      if (!trimmed) return
                      const newNbId = crypto.randomUUID()
                      setWorkspaceNotebooks((prev: any[]) => [
                        { id: newNbId, title: trimmed, folder: selectedFolder === 'all' ? undefined : selectedFolder },
                        ...prev,
                      ])
                      setSaveTargetNotebookId(newNbId)
                      setNewInlineNotebookName('')
                      setShowInlineNotebookForm(false)
                      finalizeSaveAestheticNote(newNbId)
                    }}
                  >
                    Create & Save
                  </button>
                </div>
              )}
            </div>

            <AestheticNoteView note={generatedAestheticNote} onOpenSlide={openSlideInLibrary} />
          </div>
        )}

        {!postTranscribeStep && section === 'Home' && <div className="page-content">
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

        {!postTranscribeStep && section === 'Record' && (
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
                  accept="audio/*,video/*,.mp4,.m4a,.mov,.webm,.wav,.mp3,.m4a,.ogg,.webm,.json"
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
                {transcriptionError && (
              <div
                role="alert"
                style={{
                  marginBottom: '12px',
                  padding: '12px 14px',
                  borderRadius: '10px',
                  background: '#fef2f2',
                  border: '1px solid #fecaca',
                  color: '#991b1b',
                  fontSize: '14px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                }}
              >
                <span>⚠️ {transcriptionError}</span>
                <button
                  type="button"
                  onClick={() => setTranscriptionError(null)}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: '#991b1b',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  ✕
                </button>
              </div>
            )}
            {audioFile && (
              <div style={{ marginBottom: '12px', width: '100%' }}>
                <label
                  htmlFor="record-title-input"
                  style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#334155', marginBottom: '6px' }}
                >
                  Recording name
                </label>
                <input
                  id="record-title-input"
                  type="text"
                  value={lectureTitle}
                  onChange={(e) => setLectureTitle(e.target.value)}
                  placeholder="Enter a name for this lecture or recording"
                  style={{
                    width: '100%',
                    padding: '9px 12px',
                    borderRadius: '10px',
                    border: '1px solid #cbd5e1',
                    fontSize: '14px',
                    background: '#ffffff',
                  }}
                />
              </div>
            )}
            <button className="primary-button compact-button" disabled={!audioFile || processing} onClick={transcribeImportedAudio}>
                  {processing ? 'Transcribing…' : 'Transcribe locally'}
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

            
            {referenceFiles.length > 0 && (
              <div style={{ marginTop: '12px', display: 'grid', gap: '8px' }}>
                <strong style={{ fontSize: '13px' }}>Attached lecture files ({referenceFiles.length})</strong>
                {referenceFiles.map((file) => (
                  <div
                    key={file.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '10px 14px',
                      borderRadius: '10px',
                      background: 'rgba(108, 92, 231, 0.06)',
                      border: '1px solid rgba(108, 92, 231, 0.2)',
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '14px' }}>{file.name}</div>
                      <div style={{ fontSize: '12px', opacity: 0.75 }}>{file.size}</div>
                    </div>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <a
                        href={file.url}
                        target="_blank"
                        rel="noreferrer"
                        className="secondary-button"
                        style={{ padding: '5px 10px', fontSize: '12px', textDecoration: 'none' }}
                      >
                        Open
                      </a>
                      <button
                        type="button"
                        onClick={() => setReferenceFiles((prev) => prev.filter((item) => item.id !== file.id))}
                        style={{
                          padding: '5px 10px',
                          fontSize: '12px',
                          borderRadius: '8px',
                          border: '1px solid rgba(0,0,0,0.15)',
                          background: '#fff',
                          cursor: 'pointer',
                        }}
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {!postTranscribeStep && section === 'Transcripts' && (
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
                    <button
                      type="button"
                      className="primary-button compact-button"
                      disabled={!transcript.trim()}
                      onClick={async () => {
                        await saveLecture()
                        setWorkflowSlides([])
                        setIsEditingFromWorkflow(false)
                        setPostTranscribeStep('slide-upload')
                      }}
                      style={{ padding: '5px 12px', fontSize: '12px' }}
                    >
                      Generate Notes ✨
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
                      Lecture Audio — click any timestamp to jump{transcriptSegments.filter((s) => s.flagged).length > 0 ? ` (${transcriptSegments.filter((s) => s.flagged).length} flagged for review)` : ''}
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
                            title={seg.flagged ? `Needs review: ${seg.flagReason}` : 'Jump to timestamp'}
                            style={{
                              fontSize: '12px',
                              padding: '3px 8px',
                              borderRadius: '6px',
                              border: seg.flagged ? '1px solid #d97706' : '1px solid rgba(108, 92, 231, 0.35)',
                              background: seg.flagged ? '#fef3c7' : '#fff',
                              color: seg.flagged ? '#92400e' : 'inherit',
                              fontWeight: seg.flagged ? 600 : 400,
                              cursor: 'pointer',
                            }}
                          >
                            {seg.flagged ? `⚠️ ${formatTimestamp(seg.start)}` : formatTimestamp(seg.start)}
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
                {isEditingFromWorkflow && (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '12px',
                      padding: '10px 14px',
                      marginBottom: '12px',
                      borderRadius: '10px',
                      background: '#eef2ff',
                      border: '1px solid #c7d2fe',
                    }}
                  >
                    <span style={{ fontSize: '13.5px', color: '#312e81', fontWeight: 500 }}>
                      Reviewing transcript — edit any flagged lines, then click Finish to continue.
                    </span>
                    <button
                      type="button"
                      className="primary-button compact-button"
                      onClick={() => {
                        saveTranscript()
                        setIsEditingFromWorkflow(false)
                        setPostTranscribeStep('generate-prompt')
                      }}
                    >
                      Finish & Continue →
                    </button>
                  </div>
                )}
                <input className="note-title-input" aria-label="Lecture title" value={lectureTitle} onChange={(event) => { setLectureTitle(event.target.value); setTranscriptDirty(true) }} />
                <textarea className="note-transcript-area" aria-label="Editable transcript" value={transcript} onChange={(event) => { setTranscript(event.target.value); setTranscriptDirty(true) }} placeholder="Import a device recording or paste a transcript here." />
              </article>
            </div>
          </div>
        )}

        {!postTranscribeStep && section === "Notes" && (() => {
          const toggleTypeFilter = (type: "folders" | "notebooks" | "guides") => {
            setNoteTypeFilters((prev) =>
              prev.includes(type) ? prev.filter((t) => t !== type) : [...prev, type],
            )
          }
          const toggleFolderFilter = (folderId: string) => {
            setSelectedFolderIds((prev) =>
              prev.includes(folderId) ? prev.filter((id) => id !== folderId) : [...prev, folderId],
            )
          }
          const clearAllNoteFilters = () => {
            setNoteTypeFilters([])
            setSelectedFolderIds([])
            setSelectedFolder("all")
          }

          const hasTypeFilter = noteTypeFilters.length > 0
          const hasFolderFilter = selectedFolderIds.length > 0
          const showFolders = !hasTypeFilter || noteTypeFilters.includes("folders")
          const showNotebooks = !hasTypeFilter || noteTypeFilters.includes("notebooks")
          const showGuides = !hasTypeFilter || noteTypeFilters.includes("guides")

          const visibleFolders = showFolders
            ? workspaceFolders.filter((f) =>
                !hasFolderFilter
                  ? !folderParents[String(f.id)]
                  : selectedFolderIds.includes(String(folderParents[String(f.id)] || "")),
              )
            : []
          const visibleNotebooks = showNotebooks
            ? workspaceNotebooks.filter((nb) =>
                !hasFolderFilter || selectedFolderIds.includes(String(nb.folder ?? "")),
              )
            : []
          const visibleGuides = showGuides
            ? savedAestheticNotes.filter((sn) => {
                if (!hasFolderFilter) return true
                const nb = workspaceNotebooks.find((n) => String(n.id) === String(sn.notebookId))
                return nb ? selectedFolderIds.includes(String(nb.folder ?? "")) : false
              })
            : []

          const pillStyle = (active: boolean): React.CSSProperties => ({
            display: "inline-flex",
            alignItems: "center",
            gap: "6px",
            padding: "7px 14px",
            borderRadius: "999px",
            fontSize: "13px",
            fontWeight: 600,
            cursor: "pointer",
            transition: "all 0.15s ease",
            border: active ? "1px solid #312e81" : "1px solid #cbd5e1",
            background: active ? "#312e81" : "#ffffff",
            color: active ? "#ffffff" : "#334155",
            boxShadow: active ? "0 2px 8px rgba(49, 46, 129, 0.25)" : "none",
          })

          return (
            <div className="page-content focused-page notes-library">
              {!editingAestheticNote && !activeViewedNoteId && !activeWorkspaceNotebook && (
                <div className="notes-page-heading">
                  <div>
                    <p className="eyebrow">Your writing space</p>
                    <h1>Notes</h1>
                    <p className="lead">All your folders, notebooks, and study guides in one place—toggle pills to filter.</p>
                  </div>
                  <div>
                    <button className="secondary-button" onClick={createWorkspaceFolder}>
                      <Icon name="folder" size={15} />New folder
                    </button>
                    <button className="primary-button compact-button" onClick={createWorkspaceNotebook}>
                      <Icon name="plus" size={15} />New notebook
                    </button>
                  </div>
                </div>
              )}

              {workspaceStatus && <p className="workspace-status" role="status">{workspaceStatus}</p>}

              {/* GoodNotes-style multi-select toggle filter bar */}
              {!editingAestheticNote && !activeViewedNoteId && !activeWorkspaceNotebook && (
                <div
                  role="group"
                  aria-label="Filter notes, notebooks, and folders"
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                    flexWrap: "wrap",
                    marginBottom: "22px",
                  }}
                >
                  <button
                    type="button"
                    aria-pressed={noteTypeFilters.includes("folders")}
                    onClick={() => toggleTypeFilter("folders")}
                    style={pillStyle(noteTypeFilters.includes("folders"))}
                  >
                    <Icon name="folder" size={14} />
                    Folders ({workspaceFolders.length})
                  </button>
                  <button
                    type="button"
                    aria-pressed={noteTypeFilters.includes("notebooks")}
                    onClick={() => toggleTypeFilter("notebooks")}
                    style={pillStyle(noteTypeFilters.includes("notebooks"))}
                  >
                    <Icon name="book" size={14} />
                    Notebooks ({workspaceNotebooks.length})
                  </button>
                  <button
                    type="button"
                    aria-pressed={noteTypeFilters.includes("guides")}
                    onClick={() => toggleTypeFilter("guides")}
                    style={pillStyle(noteTypeFilters.includes("guides"))}
                  >
                    ✨ Study Guides ({savedAestheticNotes.length})
                  </button>

                  {workspaceFolders.length > 0 && (
                    <span style={{ width: "1px", height: "20px", background: "#cbd5e1", margin: "0 4px" }} />
                  )}

                  {workspaceFolders.map((folder) => {
                    const active = selectedFolderIds.includes(String(folder.id))
                    return (
                      <button
                        key={folder.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => toggleFolderFilter(String(folder.id))}
                        style={pillStyle(active)}
                      >
                        📁 {folder.name}
                      </button>
                    )
                  })}

                  {(hasTypeFilter || hasFolderFilter) && (
                    <button
                      type="button"
                      className="text-link"
                      onClick={clearAllNoteFilters}
                      style={{ marginLeft: "6px", fontSize: "13px" }}
                    >
                      Clear filters
                    </button>
                  )}
                </div>
              )}

              {/* Dedicated Page 1A: Full Google Docs Editor */}
              {editingAestheticNote && (
                <GoogleDocsEditor
                  note={editingAestheticNote}
                  onSaveNote={(updated) => {
                    setEditingAestheticNote(updated)
                    persistAestheticNotes(savedAestheticNotes.map((n) => (n.id === updated.id ? updated : n)))
                  }}
                  onClose={() => {
                    if (!activeWorkspaceNotebook) setActiveViewedNoteId(editingAestheticNote.id)
                    setEditingAestheticNote(null)
                  }}
                />
              )}

              {/* Dedicated Page 1B: Read-Only Aesthetic Study Guide Viewer */}
              {!editingAestheticNote && activeViewedNoteId && (() => {
                const found = savedAestheticNotes.find((n) => n.id === activeViewedNoteId)
                if (!found) return null
                return (
                  <div style={{ marginBottom: "24px" }}>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        marginBottom: "10px",
                      }}
                    >
                      <button
                        type="button"
                        aria-label="Back to Notes"
                        title="Back to Notes"
                        onClick={() => {
                          setActiveViewedNoteId(null)
                          setEditingAestheticNote(null)
                        }}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          width: "34px",
                          height: "34px",
                          borderRadius: "999px",
                          border: "1px solid #cbd5e1",
                          background: "#ffffff",
                          color: "#334155",
                          fontSize: "16px",
                          fontWeight: 600,
                          cursor: "pointer",
                          boxShadow: "0 1px 2px rgba(15, 23, 42, 0.06)",
                        }}
                      >
                        ←
                      </button>
                      <details className="transcript-menu">
                        <summary aria-label="Study guide actions">•••</summary>
                        <div>
                          <button type="button" onClick={() => { setUndoStack([]); setRedoStack([]); setEditingAestheticNote(found); }}>Edit</button>
                          <button type="button" onClick={() => renameAestheticNote(found.id)}>Rename</button>
                          <button type="button" onClick={() => moveAestheticNote(found)}>Move to notebook</button>
                          <button type="button" className="delete-action" onClick={() => deleteAestheticNote(found)}>Delete</button>
                        </div>
                      </details>
                    </div>
                    <AestheticNoteView note={found} onOpenSlide={openSlideInLibrary} />
                  </div>
                )
              })()}

              {/* Unified GoodNotes Grid: Folders + Notebooks + Study Guides */}
              {!editingAestheticNote && !activeViewedNoteId && !activeWorkspaceNotebook && (
                <div className="workspace-notebook-grid">
                  {/* 1. Folder Cards (supports nested sub-folders + 3-dot menu) */}
                  {visibleFolders.map((folder) => {
                    const nbCount = workspaceNotebooks.filter((nb) => String(nb.folder ?? "") === String(folder.id)).length
                    const subFolderCount = Object.values(folderParents).filter((pId) => pId === String(folder.id)).length
                    const parentId = folderParents[String(folder.id)]
                    const parentFolder = parentId ? workspaceFolders.find((f) => String(f.id) === parentId) : undefined
                    return (
                      <div
                        className="workspace-notebook-card"
                        key={"folder-" + folder.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => setSelectedFolderIds([String(folder.id)])}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault()
                            setSelectedFolderIds([String(folder.id)])
                          }
                        }}
                        style={{ position: "relative", textAlign: "left", justifyContent: "space-between", background: "#f8fafc" }}
                      >
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", width: "100%" }}>
                          <span style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "42px", height: "42px", borderRadius: "12px", background: itemStyles[`folder:${folder.id}`]?.color || "#e0e7ff", color: "#3730a3", fontSize: "20px" }}>
                            {itemStyles[`folder:${folder.id}`]?.icon || <Icon name="folder" size={22} />}
                          </span>
                          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                            <span style={{ fontSize: "11px", fontWeight: 700, color: "#3730a3", background: "#e0e7ff", padding: "2px 8px", borderRadius: "999px" }}>
                              Folder
                            </span>
                            <details className="transcript-menu" onClick={(e) => e.stopPropagation()}>
                              <summary aria-label={`Actions for ${folder.name}`}>•••</summary>
                              <div>
                                <button type="button" onClick={() => setSelectedFolderIds([String(folder.id)])}>Open</button>
                                <button type="button" onClick={() => renameWorkspaceFolder(folder)}>Rename</button>
                                <button type="button" onClick={() => setIconPickerTarget({ key: `folder:${folder.id}`, title: folder.name })}>Icon & color</button>
                                <button type="button" onClick={() => moveWorkspaceFolder(folder)}>Move to folder</button>
                                <button type="button" className="delete-action" onClick={() => deleteWorkspaceFolder(folder)}>Delete</button>
                              </div>
                            </details>
                          </div>
                        </div>
                        <div>
                          <strong style={{ display: "block", fontSize: "15px", marginTop: "8px" }}>{folder.name}</strong>
                          <small style={{ color: "#64748b" }}>
                            {nbCount} {nbCount === 1 ? "notebook" : "notebooks"}
                            {subFolderCount > 0 ? ` · ${subFolderCount} ${subFolderCount === 1 ? "folder" : "folders"}` : ""}
                            {parentFolder ? ` · inside 📁 ${parentFolder.name}` : ""}
                          </small>
                        </div>
                      </div>
                    )
                  })}

                  {/* 2. Notebook Cards */}
                  {visibleNotebooks.map((notebook, index) => {
                    const parentFolder = workspaceFolders.find((f) => String(f.id) === String(notebook.folder ?? ""))
                    return (
                      <div
                        className="workspace-notebook-card"
                        key={"nb-" + notebook.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => { setSelectedNotebook(notebook.id); setSelectedNote(undefined) }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault()
                            setSelectedNotebook(notebook.id)
                            setSelectedNote(undefined)
                          }
                        }}
                        style={{ position: "relative" }}
                      >
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", width: "100%" }}>
                          <span className={`notebook-swatch swatch-${index % 4}`}><Icon name="book" size={24} /></span>
                          <details className="transcript-menu" onClick={(e) => e.stopPropagation()}>
                            <summary aria-label={`Actions for ${notebook.title}`}>•••</summary>
                            <div>
                              <button type="button" onClick={() => { setSelectedNotebook(notebook.id); setSelectedNote(undefined) }}>Open</button>
                              <button type="button" onClick={() => renameWorkspaceNotebook(notebook)}>Rename</button>
                              <button type="button" onClick={() => setIconPickerTarget({ key: `notebook:${notebook.id}`, title: notebook.title })}>Icon & color</button>
                              <button type="button" onClick={() => promptMoveWorkspaceNotebook(notebook)}>Move to folder</button>
                              <button type="button" className="delete-action" onClick={() => deleteWorkspaceNotebook(notebook)}>Delete</button>
                            </div>
                          </details>
                        </div>
                        <strong>{notebook.title}</strong>
                        <small>
                          {workspaceNotes.filter((note) => String(note.notebook) === String(notebook.id)).length + savedAestheticNotes.filter((sn) => String(sn.notebookId ?? "") === String(notebook.id)).length} items
                          {parentFolder ? ` · 📁 ${parentFolder.name}` : ""}
                        </small>
                      </div>
                    )
                  })}

                  {/* 3. Aesthetic Study Guide Cards */}
                  {visibleGuides.map((sn) => {
                    const nb = workspaceNotebooks.find((n) => String(n.id) === String(sn.notebookId))
                    return (
                      <div
                        key={"guide-" + sn.id}
                        className="workspace-notebook-card"
                        role="button"
                        tabIndex={0}
                        onClick={() => setActiveViewedNoteId(sn.id)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault()
                            setActiveViewedNoteId(sn.id)
                          }
                        }}
                        style={{ position: "relative", textAlign: "left", justifyContent: "space-between" }}
                      >
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "8px", width: "100%" }}>
                          <span style={{ fontSize: "11px", fontWeight: 700, color: "#4f46e5", background: "#eef2ff", padding: "2px 8px", borderRadius: "999px" }}>
                            ✨ Study Guide
                          </span>
                          <details className="transcript-menu" onClick={(e) => e.stopPropagation()}>
                            <summary aria-label={`Actions for ${sn.title}`}>•••</summary>
                            <div>
                              <button type="button" onClick={() => { setActiveViewedNoteId(sn.id); setEditingAestheticNote(sn) }}>Edit</button>
                              <button type="button" onClick={() => renameAestheticNote(sn.id)}>Rename</button>
                              <button type="button" onClick={() => moveAestheticNote(sn)}>Move</button>
                              <button type="button" className="delete-action" onClick={() => deleteAestheticNote(sn)}>Delete</button>
                            </div>
                          </details>
                        </div>
                        <div>
                          <strong style={{ display: "block", fontSize: "14px", lineHeight: 1.35, marginTop: "8px" }}>{sn.title}</strong>
                          <small style={{ color: "#64748b", display: "block", marginTop: "4px" }}>
                            {sn.date} · {nb ? nb.title : "Unfiled"}
                          </small>
                        </div>
                      </div>
                    )
                  })}

                  {/* Create Notebook Quick Card */}
                  <button className="workspace-notebook-card add-card" onClick={createWorkspaceNotebook}>
                    <Icon name="plus" size={22} />
                    <strong>Create notebook</strong>
                  </button>
                </div>
              )}

              {/* Dedicated Page 2: Horizontal Page-Turning Notebook (Swipe + Bottom Floating Bar) */}
              {!editingAestheticNote && !activeViewedNoteId && activeWorkspaceNotebook && (() => {
                const notebookGuides = savedAestheticNotes.filter(
                  (sn) => String(sn.notebookId ?? "") === String(activeWorkspaceNotebook.id),
                )
                type BookPageItem =
                  | { kind: "guide"; guide: AestheticNote }
                  | { kind: "note"; note: WorkspaceNote }

                const allBookPages: BookPageItem[] = [
                  ...notebookGuides.map((guide) => ({ kind: "guide" as const, guide })),
                  ...activeNotebookPages.map((note) => ({ kind: "note" as const, note })),
                ]

                const safeIdx = allBookPages.length === 0 ? 0 : Math.min(notebookPageIndex, allBookPages.length - 1)
                const currentBookPage = allBookPages[safeIdx]

                const goToPage = (nextIdx: number) => {
                  if (nextIdx < 0 || nextIdx >= allBookPages.length) return
                  setNotebookPageIndex(nextIdx)
                  const target = allBookPages[nextIdx]
                  if (target?.kind === "note") {
                    openWorkspaceNote(target.note)
                  }
                }

                return (
                  <div
                    className="notebook-detail"
                    onPointerDown={(e) => {
                      if ((e.target as HTMLElement).isContentEditable) return
                      swipeStartXRef.current = e.clientX
                    }}
                    onPointerUp={(e) => {
                      if (swipeStartXRef.current === null) return
                      const deltaX = e.clientX - swipeStartXRef.current
                      swipeStartXRef.current = null
                      if (Math.abs(deltaX) > 65) {
                        if (deltaX < 0 && safeIdx < allBookPages.length - 1) goToPage(safeIdx + 1)
                        if (deltaX > 0 && safeIdx > 0) goToPage(safeIdx - 1)
                      }
                    }}
                    style={{ position: "relative", paddingBottom: "76px", userSelect: "auto" }}
                  >
                    {/* Sleek Single-Row Notebook Toolbar */}
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: "12px",
                        padding: "8px 12px",
                        marginBottom: "16px",
                        borderRadius: "12px",
                        background: "#ffffff",
                        border: "1px solid #e2e8f0",
                        boxShadow: "0 1px 3px rgba(15, 23, 42, 0.04)",
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: "10px", minWidth: 0 }}>
                        <button
                          type="button"
                          aria-label="Back to all notes"
                          title="Back to all notes"
                          onClick={() => {
                            setSelectedNotebook(undefined)
                            setSelectedNote(undefined)
                            setEditingAestheticNote(null)
                            setNotebookPageIndex(0)
                          }}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            width: "32px",
                            height: "32px",
                            borderRadius: "8px",
                            border: "1px solid #e2e8f0",
                            background: "#f8fafc",
                            color: "#334155",
                            fontSize: "15px",
                            fontWeight: 600,
                            cursor: "pointer",
                            flexShrink: 0,
                          }}
                        >
                          ←
                        </button>
                        <div style={{ display: "flex", alignItems: "baseline", gap: "8px", minWidth: 0 }}>
                          <h2 style={{ margin: 0, fontSize: "16px", fontWeight: 700, color: "#0f172a", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                            {activeWorkspaceNotebook.title}
                          </h2>
                          <span style={{ fontSize: "12px", color: "#64748b", whiteSpace: "nowrap" }}>
                            {allBookPages.length} {allBookPages.length === 1 ? "page" : "pages"}
                          </span>
                        </div>
                      </div>

                      <div style={{ display: "flex", alignItems: "center", gap: "8px", flexShrink: 0 }}>
                        {currentBookPage?.kind === "guide" && (
                          <button
                            type="button"
                            onClick={() => { setUndoStack([]); setRedoStack([]); setEditingAestheticNote(currentBookPage.guide); }}
                            style={{
                              padding: "6px 11px",
                              borderRadius: "8px",
                              border: "1px solid #cbd5e1",
                              background: "#ffffff",
                              color: "#1e293b",
                              fontSize: "12.5px",
                              fontWeight: 600,
                              cursor: "pointer",
                            }}
                          >
                            ✏️ Edit Page
                          </button>
                        )}
                        
                        <button
                          type="button"
                          onClick={async () => {
                            await createWorkspaceNote()
                            setNotebookPageIndex(allBookPages.length)
                          }}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "5px",
                            padding: "6px 12px",
                            borderRadius: "8px",
                            border: "none",
                            background: "#4f46e5",
                            color: "#ffffff",
                            fontSize: "12.5px",
                            fontWeight: 600,
                            cursor: "pointer",
                          }}
                        >
                          <Icon name="plus" size={13} /> Page
                        </button>
                      </div>
                    </div>

                    {/* Active Page Canvas */}
                    {allBookPages.length === 0 ? (
                      <div
                        style={{
                          background: "#fdfcf8",
                          border: "1px dashed #cbd5e1",
                          borderRadius: "16px",
                          padding: "48px 24px",
                          textAlign: "center",
                        }}
                      >
                        <Icon name="book" size={32} />
                        <h3 style={{ marginTop: "10px" }}>This notebook is empty</h3>
                        <p style={{ color: "#64748b", maxWidth: "420px", margin: "6px auto 16px" }}>
                          Add a blank lined page or move any Study Guide into {activeWorkspaceNotebook.title} to flip through it here.
                        </p>
                        <button type="button" className="primary-button compact-button" onClick={createWorkspaceNote}>
                          <Icon name="plus" size={14} /> Create First Page
                        </button>
                      </div>
                    ) : currentBookPage?.kind === "guide" ? (
                      <div>

                        <AestheticNoteView
                          note={
                            editingAestheticNote?.id === currentBookPage.guide.id
                              ? editingAestheticNote
                              : currentBookPage.guide
                          }
                          onOpenSlide={openSlideInLibrary}
                          editable={editingAestheticNote?.id === currentBookPage.guide.id}
                          onChange={(updated) => {
                            setEditingAestheticNote(updated)
                            persistAestheticNotes(savedAestheticNotes.map((n) => (n.id === updated.id ? updated : n)))
                          }}
                          onDoneEditing={() => setEditingAestheticNote(null)}
                        />
                      </div>
                    ) : currentBookPage?.kind === "note" ? (
                      <article
                        style={{
                          backgroundColor: notebookPaperStyle === "cream" ? "#fdf8ee" : notebookPaperStyle === "ruled" ? "#fdfcf8" : "#ffffff",
                          backgroundImage:
                            notebookPaperStyle === "blank" || notebookPaperStyle === "cream"
                              ? "none"
                              : notebookPaperStyle === "dotted"
                                ? "radial-gradient(#cbd5e1 1.25px, transparent 1.25px)"
                                : notebookPaperStyle === "grid"
                                  ? "linear-gradient(to right, rgba(148, 163, 184, 0.2) 1px, transparent 1px), linear-gradient(to bottom, rgba(148, 163, 184, 0.2) 1px, transparent 1px)"
                                  : "repeating-linear-gradient(to bottom, transparent 0px, transparent 31px, rgba(148, 163, 184, 0.25) 32px)",
                          backgroundSize: notebookPaperStyle === "dotted" ? "20px 20px" : notebookPaperStyle === "grid" ? "22px 22px" : undefined,
                          border: "1px solid #cbd5e1",
                          borderRadius: "16px",
                          padding: "26px 30px",
                          boxShadow: "0 10px 28px rgba(15, 23, 42, 0.06)",
                          maxWidth: notebookPageSize === "a4" ? "794px" : notebookPageSize === "letter" ? "816px" : "920px",
                          margin: "0 auto",
                        }}
                      >
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px" }}>
                          <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                            <span style={{ fontSize: "12px", fontWeight: 700, color: "#4f46e5", background: "#eef2ff", padding: "3px 10px", borderRadius: "999px" }}>
                              Page {safeIdx + 1} · {workspaceStatus === "Saved" ? "Saved" : "Ready"}
                            </span>
                            <select
                              aria-label="Paper style"
                              value={notebookPaperStyle}
                              onChange={(e) => setNotebookPaperStyle(e.target.value as any)}
                              style={{ padding: "4px 8px", borderRadius: "8px", border: "1px solid #cbd5e1", fontSize: "12px", background: "#fff" }}
                            >
                              <option value="blank">Blank White</option>
                              <option value="ruled">College Ruled</option>
                              <option value="dotted">Dotted Grid</option>
                              <option value="grid">Square Grid</option>
                              <option value="cream">Warm Cream</option>
                            </select>
                            <select
                              aria-label="Page size"
                              value={notebookPageSize}
                              onChange={(e) => setNotebookPageSize(e.target.value as any)}
                              style={{ padding: "4px 8px", borderRadius: "8px", border: "1px solid #cbd5e1", fontSize: "12px", background: "#fff" }}
                            >
                              <option value="a4">A4</option>
                              <option value="letter">US Letter</option>
                              <option value="wide">Full Canvas</option>
                            </select>
                          </div>
                          <button type="button" className="primary-button compact-button" onClick={saveWorkspaceNote}>
                            Save Page
                          </button>
                        </div>
                        <input
                          aria-label="Page title"
                          value={selectedNote === currentBookPage.note.id ? noteTitle : currentBookPage.note.title}
                          onFocus={() => {
                            if (selectedNote !== currentBookPage.note.id) openWorkspaceNote(currentBookPage.note)
                          }}
                          onChange={(event) => {
                            if (selectedNote !== currentBookPage.note.id) openWorkspaceNote(currentBookPage.note)
                            setNoteTitle(event.target.value)
                          }}
                          placeholder="Page title"
                          style={{
                            width: "100%",
                            fontSize: "22px",
                            fontWeight: 800,
                            border: "none",
                            borderBottom: "2px solid #cbd5e1",
                            background: "transparent",
                            padding: "6px 0",
                            marginBottom: "14px",
                            color: "#0f172a",
                          }}
                        />
                        <textarea
                          aria-label="Page content"
                          rows={14}
                          value={selectedNote === currentBookPage.note.id ? noteContent : (currentBookPage.note.plainText || "")}
                          onFocus={() => {
                            if (selectedNote !== currentBookPage.note.id) openWorkspaceNote(currentBookPage.note)
                          }}
                          onChange={(event) => {
                            if (selectedNote !== currentBookPage.note.id) openWorkspaceNote(currentBookPage.note)
                            setNoteContent(event.target.value)
                          }}
                          placeholder="Write your class notes on this page…"
                          style={{
                            width: "100%",
                            border: "none",
                            background: "transparent",
                            fontSize: "15px",
                            lineHeight: "32px",
                            resize: "vertical",
                            color: "#1e293b",
                            outline: "none",
                          }}
                        />
                      </article>
                    ) : null}

                    {/* Bottom-Centered Floating Page-Turner Bar */}
                    {allBookPages.length > 0 && (
                      <div
                        style={{
                          position: "fixed",
                          bottom: "22px",
                          left: "50%",
                          transform: "translateX(-50%)",
                          zIndex: 30,
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "12px",
                          padding: "8px 16px",
                          borderRadius: "999px",
                          background: "rgba(15, 23, 42, 0.92)",
                          color: "#ffffff",
                          backdropFilter: "blur(8px)",
                          boxShadow: "0 10px 28px rgba(15, 23, 42, 0.28)",
                        }}
                      >
                        <button
                          type="button"
                          disabled={safeIdx === 0}
                          onClick={() => goToPage(safeIdx - 1)}
                          aria-label="Previous page"
                          style={{
                            padding: "5px 12px",
                            borderRadius: "999px",
                            border: "1px solid rgba(255,255,255,0.2)",
                            background: safeIdx === 0 ? "transparent" : "rgba(255,255,255,0.12)",
                            color: safeIdx === 0 ? "#64748b" : "#ffffff",
                            fontSize: "13px",
                            fontWeight: 600,
                            cursor: safeIdx === 0 ? "not-allowed" : "pointer",
                          }}
                        >
                          ← Prev
                        </button>

                        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                          {allBookPages.map((pg, idx) => (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => goToPage(idx)}
                              title={pg.kind === "guide" ? pg.guide.title : pg.note.title}
                              style={{
                                width: idx === safeIdx ? "20px" : "8px",
                                height: "8px",
                                borderRadius: "999px",
                                border: "none",
                                background: idx === safeIdx ? "#818cf8" : "rgba(255,255,255,0.35)",
                                transition: "all 0.15s ease",
                                cursor: "pointer",
                              }}
                            />
                          ))}
                        </div>

                        <span style={{ fontSize: "12.5px", fontWeight: 600, color: "#e2e8f0", minWidth: "74px", textAlign: "center" }}>
                          Page {safeIdx + 1} of {allBookPages.length}
                        </span>

                        <button
                          type="button"
                          disabled={safeIdx >= allBookPages.length - 1}
                          onClick={() => goToPage(safeIdx + 1)}
                          aria-label="Next page"
                          style={{
                            padding: "5px 12px",
                            borderRadius: "999px",
                            border: "1px solid rgba(255,255,255,0.2)",
                            background: safeIdx >= allBookPages.length - 1 ? "transparent" : "rgba(255,255,255,0.12)",
                            color: safeIdx >= allBookPages.length - 1 ? "#64748b" : "#ffffff",
                            fontSize: "13px",
                            fontWeight: 600,
                            cursor: safeIdx >= allBookPages.length - 1 ? "not-allowed" : "pointer",
                          }}
                        >
                          Next →
                        </button>
                      </div>
                    )}
                  </div>
                )
              })()}
            </div>
          )
        })()}

        {!postTranscribeStep && section === 'Library' && (
          <div className="page-content focused-page">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '16px', marginBottom: '18px' }}>
              <div>
                <p className="eyebrow">Your library</p>
                <h1 style={{ marginBottom: '4px' }}>Everything, in one place</h1>
                <p className="lead" style={{ margin: 0 }}>Recordings, slides, and documents linked across your transcripts and notes.</p>
              </div>
              <label className="primary-button compact-button" style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                <Icon name="upload" size={16} />
                Upload to Library
                <input
                  type="file"
                  multiple
                  accept=".pdf,.ppt,.pptx,.doc,.docx,.txt,.md,.mp3,.wav,.m4a,.webm,.mp4,image/*"
                  style={{ display: 'none' }}
                  onChange={(e) => {
                    const files = Array.from(e.target.files || [])
                    if (files.length === 0) return
                    const forced =
                      libraryFilter === 'Slides' || libraryFilter === 'Recordings' || libraryFilter === 'Documents'
                        ? libraryFilter
                        : undefined
                    registerFilesInLibrary(files, { forceCategory: forced })
                  }}
                />
              </label>
            </div>

            <div className="filter-row">
              {(['All files', 'Recordings', 'Slides', 'Documents'] as const).map((filter) => (
                <button className={libraryFilter === filter ? 'selected' : ''} key={filter} onClick={() => setLibraryFilter(filter)}>
                  {filter}
                </button>
              ))}
            </div>

            <div className="file-table">
              {filteredLibraryDocuments.map((document, index) => {
                const linkedTranscript = document.linkedTranscriptId
                  ? savedLectures.find((l) => l.id === document.linkedTranscriptId)
                  : undefined
                const linkedNotes = savedAestheticNotes.filter(
                  (n) =>
                    (document.linkedNoteIds || []).includes(n.id) ||
                    n.attachedSlides.some((s) => s.toLowerCase() === document.name.toLowerCase()),
                )

                return (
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
                    style={{ alignItems: 'center', gap: '14px' }}
                  >
                    <span className={`file-type type-${index % 4}`}>{document.type}</span>
                    <div style={{ flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <strong>{document.name}</strong>
                        <span
                          style={{
                            fontSize: '11px',
                            padding: '2px 8px',
                            borderRadius: '999px',
                            background: '#f1f5f9',
                            color: '#475569',
                            fontWeight: 600,
                          }}
                        >
                          {document.category}
                        </span>
                      </div>
                      <small style={{ display: 'block', marginTop: '2px' }}>
                        {document.uploadedAt ? `Uploaded ${document.uploadedAt}` : document.location} · {document.details}
                      </small>
                      {(linkedTranscript || linkedNotes.length > 0) && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', marginTop: '6px' }}
                        >
                          <span style={{ fontSize: '11.5px', color: '#64748b', fontWeight: 600 }}>Linked to:</span>
                          {linkedTranscript && (
                            <button
                              type="button"
                              onClick={() => {
                                loadLecture(linkedTranscript)
                                setSection('Transcripts')
                              }}
                              style={{
                                fontSize: '11.5px',
                                padding: '2px 8px',
                                borderRadius: '6px',
                                border: '1px solid #cbd5e1',
                                background: '#ffffff',
                                color: '#1e293b',
                                cursor: 'pointer',
                              }}
                            >
                              📝 Transcript: {linkedTranscript.title}
                            </button>
                          )}
                          {linkedNotes.map((ln) => (
                            <button
                              key={ln.id}
                              type="button"
                              onClick={() => {
                                setActiveViewedNoteId(ln.id)
                                setSection('Notes')
                              }}
                              style={{
                                fontSize: '11.5px',
                                padding: '2px 8px',
                                borderRadius: '6px',
                                border: '1px solid #c7d2fe',
                                background: '#eef2ff',
                                color: '#4338ca',
                                cursor: 'pointer',
                              }}
                            >
                              ✨ Study Guide: {ln.title}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                    <div onClick={(e) => e.stopPropagation()} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <button
                        type="button"
                        className="text-link"
                        onClick={() => editLibraryDocument(document)}
                        style={{ fontSize: '12.5px' }}
                      >
                        Rename
                      </button>
                      <button
                        type="button"
                        className="text-link"
                        onClick={() => deleteLibraryDocument(document)}
                        style={{ fontSize: '12.5px', color: '#dc2626' }}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                )
              })}
              {filteredLibraryDocuments.length === 0 && (
                <p className="library-empty">
                  No files in {libraryFilter === 'All files' ? 'your Library' : libraryFilter} yet. Recordings, slides, and uploaded documents appear here automatically.
                </p>
              )}
            </div>

            {/* Slide / Audio / Document Live Preview Modal */}
            {openLibraryDocument && (
              <div className="library-preview-overlay" role="presentation" onClick={() => setOpenLibraryDocument(undefined)}>
                <article
                  className="library-preview"
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="library-preview-title"
                  onClick={(event) => event.stopPropagation()}
                  style={{ width: 'min(860px, 92vw)', maxHeight: '88vh', display: 'flex', flexDirection: 'column' }}
                >
                  <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
                    <div>
                      <span className="file-type">{openLibraryDocument.type}</span>
                      <div>
                        <h2 id="library-preview-title">{openLibraryDocument.name}</h2>
                        <p>
                          {openLibraryDocument.category} ·{' '}
                          {openLibraryDocument.uploadedAt ? `Uploaded ${openLibraryDocument.uploadedAt}` : openLibraryDocument.location} ·{' '}
                          {openLibraryDocument.details}
                        </p>
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button type="button" className="secondary-button" onClick={() => editLibraryDocument(openLibraryDocument)}>
                        Rename
                      </button>
                      <button type="button" aria-label="Close document" onClick={() => setOpenLibraryDocument(undefined)}>
                        Close
                      </button>
                    </div>
                  </header>
                  <div className="library-preview-content" style={{ overflowY: 'auto', minHeight: '280px' }}>
                    {openLibraryDocument.type === 'AUD' && openLibraryDocument.previewUrl ? (
                      <div style={{ width: '100%', padding: '20px', textAlign: 'center' }}>
                        <Icon name="play" size={34} />
                        <strong style={{ display: 'block', margin: '8px 0 12px' }}>{openLibraryDocument.name}</strong>
                        <audio controls src={openLibraryDocument.previewUrl} style={{ width: '100%' }} />
                      </div>
                    ) : openLibraryDocument.previewUrl &&
                      (openLibraryDocument.mimeType?.startsWith('image/') ||
                        /\.(png|jpg|jpeg|webp|gif)$/i.test(openLibraryDocument.name)) ? (
                      <img
                        src={openLibraryDocument.previewUrl}
                        alt={openLibraryDocument.name}
                        style={{ maxWidth: '100%', maxHeight: '62vh', borderRadius: '10px', objectFit: 'contain' }}
                      />
                    ) : openLibraryDocument.previewUrl &&
                      (openLibraryDocument.mimeType === 'application/pdf' ||
                        openLibraryDocument.name.toLowerCase().endsWith('.pdf')) ? (
                      <iframe
                        src={openLibraryDocument.previewUrl}
                        title={openLibraryDocument.name}
                        style={{ width: '100%', height: '62vh', border: 'none', borderRadius: '10px' }}
                      />
                    ) : (
                      <>
                        <Icon name="note" size={34} />
                        <strong>{openLibraryDocument.name}</strong>
                        <span>
                          {openLibraryDocument.previewUrl
                            ? 'Preview ready — file linked to your study workspace.'
                            : 'Re-upload this file in Library or Step 3 to render a live inline slide preview.'}
                        </span>
                      </>
                    )}
                  </div>
                </article>
              </div>
            )}

            {/* Non-Destructive Delete Warning Modal */}
            {libraryDeleteTarget && (
              <div
                className="library-preview-overlay"
                role="presentation"
                onClick={() => setLibraryDeleteTarget(null)}
              >
                <article
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="library-delete-title"
                  onClick={(e) => e.stopPropagation()}
                  style={{
                    background: '#ffffff',
                    borderRadius: '16px',
                    padding: '28px',
                    maxWidth: '460px',
                    width: '90vw',
                    border: '1px solid #cbd5e1',
                    boxShadow: '0 20px 45px rgba(15, 23, 42, 0.25)',
                  }}
                >
                  <h2 id="library-delete-title" style={{ marginTop: 0, fontSize: '20px', color: '#0f172a' }}>
                    Delete “{libraryDeleteTarget.name}” from Library?
                  </h2>
                  <p style={{ color: '#475569', fontSize: '14.5px', lineHeight: 1.55, marginBottom: '22px' }}>
                    <strong>Warning:</strong> Deleting this item removes the file and unlinks it from your study materials,{' '}
                    <strong>but your generated transcripts and study notes will be kept</strong> wherever it was used.
                  </p>
                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                    <button type="button" className="secondary-button" onClick={() => setLibraryDeleteTarget(null)}>
                      Cancel
                    </button>
                    <button
                      type="button"
                      className="primary-button"
                      style={{ background: '#dc2626', borderColor: '#dc2626' }}
                      onClick={confirmDeleteLibraryDocument}
                    >
                      Delete & Unlink
                    </button>
                  </div>
                </article>
              </div>
            )}
          </div>
        )}

        {!postTranscribeStep && section === 'Account' && (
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

        {!postTranscribeStep && section === 'Community' && <div className="page-content focused-page"><p className="eyebrow">Learn together</p><h1>Community notes</h1><p className="lead">Find your organization and course to see notes and explanations students chose to share.</p><div className="class-search"><Icon name="search" /><input placeholder="Search your school, class code, or topic" /><button>Find class</button></div><div className="resource-grid">{[
          ['Visual guide to working memory','PSY 241','Jamie L.','18 saves','Guide'],
          ['Memory models in 6 minutes','PSY 241','Noah R.','Video · 6:24','Video'],
          ['Lecture 7 complete notes','PSY 241','Priya S.','32 saves','Notes'],
        ].map((r,i)=><article key={r[0]}><div className={`resource-art resource-${i}`}><span>{r[4]}</span>{i===1&&<Icon name="play" size={34}/>}</div><div><small>{r[1]}</small><h3>{r[0]}</h3><p>{r[2]} · {r[3]}</p><button>Open resource</button></div></article>)}</div></div>}
      </main>
      {iconPickerTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Choose icon and cover color"
          onClick={() => setIconPickerTarget(null)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 110,
            background: "rgba(15, 23, 42, 0.45)",
            backdropFilter: "blur(3px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: "420px",
              background: "#ffffff",
              borderRadius: "16px",
              padding: "22px",
              boxShadow: "0 20px 45px rgba(15, 23, 42, 0.22)",
              display: "flex",
              flexDirection: "column",
              gap: "16px",
            }}
          >
            <h2 style={{ margin: 0, fontSize: "18px", color: "#0f172a" }}>
              Customize “{iconPickerTarget.title}”
            </h2>
            <div>
              <div style={{ fontSize: "13px", fontWeight: 600, color: "#334155", marginBottom: "8px" }}>Choose Icon</div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: "8px" }}>
                {["📁", "📓", "📚", "💻", "🧬", "📐", "🎨", "⚖️", "🧠", "🌐", "🔬", "🏛️"].map((ico) => {
                  const current = itemStyles[iconPickerTarget.key] || { icon: iconPickerTarget.key.startsWith("folder:") ? "📁" : "📓", color: "#e0e7ff" }
                  const active = current.icon === ico
                  return (
                    <button
                      key={ico}
                      type="button"
                      onClick={() => saveItemStyle(iconPickerTarget.key, ico, current.color)}
                      style={{
                        height: "42px",
                        borderRadius: "10px",
                        border: active ? "2px solid #4f46e5" : "1px solid #cbd5e1",
                        background: active ? "#eef2ff" : "#f8fafc",
                        fontSize: "20px",
                        cursor: "pointer",
                      }}
                    >
                      {ico}
                    </button>
                  )
                })}
              </div>
            </div>
            <div>
              <div style={{ fontSize: "13px", fontWeight: 600, color: "#334155", marginBottom: "8px" }}>Cover Accent Color</div>
              <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                {["#e0e7ff", "#dcfce7", "#fef3c7", "#fce7f3", "#e0f2fe", "#f3e8ff", "#fee2e2"].map((clr) => {
                  const current = itemStyles[iconPickerTarget.key] || { icon: iconPickerTarget.key.startsWith("folder:") ? "📁" : "📓", color: "#e0e7ff" }
                  const active = current.color === clr
                  return (
                    <button
                      key={clr}
                      type="button"
                      onClick={() => saveItemStyle(iconPickerTarget.key, current.icon, clr)}
                      style={{
                        width: "34px",
                        height: "34px",
                        borderRadius: "999px",
                        border: active ? "2.5px solid #0f172a" : "1px solid #94a3b8",
                        background: clr,
                        cursor: "pointer",
                      }}
                    />
                  )
                })}
              </div>
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end" }}>
              <button type="button" className="primary-button compact-button" onClick={() => setIconPickerTarget(null)}>
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {modalDialog && (
        <div
          className="library-preview-overlay"
          role="presentation"
          onClick={() => setModalDialog(null)}
        >
          <form
            role="dialog"
            aria-modal="true"
            aria-labelledby="custom-modal-title"
            onClick={(e) => e.stopPropagation()}
            onSubmit={async (e) => {
              e.preventDefault();
              const action = modalDialog.onConfirm;
              const val = modalInputValue;
              setModalDialog(null);
              await action(val);
            }}
            style={{
              background: "#ffffff",
              borderRadius: "16px",
              padding: "24px",
              width: "min(420px, 92vw)",
              border: "1px solid #cbd5e1",
              boxShadow: "0 20px 45px rgba(15, 23, 42, 0.22)",
              display: "flex",
              flexDirection: "column",
              gap: "14px",
            }}
          >
            <h2 id="custom-modal-title" style={{ margin: 0, fontSize: "19px", color: "#0f172a" }}>
              {modalDialog.title}
            </h2>
            {modalDialog.description && (
              <p style={{ margin: 0, fontSize: "14px", lineHeight: 1.5, color: "#475569" }}>
                {modalDialog.description}
              </p>
            )}
            {modalDialog.label && (
              <label style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "13.5px", fontWeight: 600, color: "#334155" }}>
                {modalDialog.label}
                {modalDialog.selectOptions ? (
                  <select
                    autoFocus
                    value={modalInputValue}
                    onChange={(e) => setModalInputValue(e.target.value)}
                    style={{ padding: "10px 12px", borderRadius: "10px", border: "1px solid #cbd5e1", fontSize: "14px", background: "#ffffff" }}
                  >
                    {modalDialog.selectOptions.map((opt) => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                ) : (
                  <input
                    autoFocus
                    type="text"
                    value={modalInputValue}
                    onChange={(e) => setModalInputValue(e.target.value)}
                    placeholder={modalDialog.placeholder}
                    style={{ padding: "10px 12px", borderRadius: "10px", border: "1px solid #cbd5e1", fontSize: "14px" }}
                  />
                )}
              </label>
            )}
            <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "4px" }}>
              <button type="button" className="secondary-button" onClick={() => setModalDialog(null)}>
                Cancel
              </button>
              <button
                type="submit"
                autoFocus={!modalDialog.label}
                className="primary-button compact-button"
                style={modalDialog.danger ? { background: "#dc2626", borderColor: "#dc2626" } : undefined}
              >
                {modalDialog.confirmLabel}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
