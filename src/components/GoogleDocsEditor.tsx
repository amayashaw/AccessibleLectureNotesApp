'use client'

import React, { useEffect, useRef, useState } from 'react'
import type { AestheticNote, FloatingImage } from '../lib/note-generator'
import { getPaperSurfaceStyles } from './AestheticNoteView'

function buildInitialDocHtml(note: AestheticNote): string {
  if (note.docHtml && note.docHtml.trim().length > 0) {
    return note.docHtml
  }

  const escapeHtml = (s: string) =>
    s
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')

  const renderBody = (s: string) =>
    /<(mark|span|b|strong|i|em|u|s|font|br|div|ul|ol|li|p)\b/i.test(s) ? s : escapeHtml(s)

  const parts: string[] = []

  parts.push(`
    <h1 style="text-align:center;font-size:26px;font-weight:800;letter-spacing:0.04em;margin:0 0 6px;color:#0f172a;">
      ✨ ${escapeHtml(note.title)} ✨
    </h1>
    <p style="text-align:center;font-style:italic;color:#475569;margin:0 0 20px;">
      ${renderBody(note.subtitleQuote)}
    </p>
  `)

  parts.push(`
    <h2 style="display:inline-block;background:#dcfce7;color:#14532d;padding:3px 10px;border-radius:6px;font-size:16px;margin:14px 0 8px;">
      ${escapeHtml(note.overview.heading)}
    </h2>
    <p style="margin:0 0 14px;line-height:1.6;">${renderBody(note.overview.body)}</p>
  `)

  parts.push(`
    <h2 style="display:inline-block;background:#dcfce7;color:#14532d;padding:3px 10px;border-radius:6px;font-size:16px;margin:14px 0 8px;">
      ${escapeHtml(note.goalsOrTakeaways.heading)} 🎯
    </h2>
    <ul style="margin:0 0 14px;padding-left:22px;line-height:1.6;">
      ${note.goalsOrTakeaways.bullets
        .map((b) => `<li><strong>${escapeHtml(b.lead)}</strong> ${renderBody(b.rest)}</li>`)
        .join('')}
    </ul>
  `)

  parts.push(`
    <div style="border:1.5px dashed #64748b;border-radius:12px;padding:12px 16px;background:rgba(255,255,255,0.9);margin:14px 0;">
      <div style="font-weight:700;font-size:13.5px;margin-bottom:8px;color:#334155;">💡 Memory Trick</div>
      <div style="margin-bottom:8px;">
        ${note.memoryTrick.letters
          .map(
            (l) =>
              `<span style="display:inline-block;min-width:28px;text-align:center;padding:3px 9px;margin-right:6px;border:1.5px solid #334155;border-radius:5px;font-weight:800;background:#fef9c3;">${escapeHtml(l)}</span>`,
          )
          .join('')}
      </div>
      <ul style="margin:0;padding-left:20px;color:#475569;font-size:13.5px;">
        ${note.memoryTrick.lines.map((line) => `<li>${renderBody(line)}</li>`).join('')}
      </ul>
    </div>
  `)

  parts.push(`
    <h2 style="display:inline-block;background:#dcfce7;color:#14532d;padding:3px 10px;border-radius:6px;font-size:16px;margin:14px 0 8px;">
      ${escapeHtml(note.categories.heading)}
    </h2>
    <table style="width:100%;border-collapse:collapse;margin:8px 0 16px;background:#ffffff;">
      <thead>
        <tr>
          ${note.categories.items
            .map(
              (c) =>
                `<th style="border:1.5px solid #94a3b8;padding:8px;background:#e0e7ff;text-align:left;">${escapeHtml(c.title)} <span style="font-weight:400;color:#475569;font-size:12px;">${escapeHtml(c.subtitle)}</span></th>`,
            )
            .join('')}
        </tr>
      </thead>
      <tbody>
        <tr>
          ${note.categories.items
            .map((c) => `<td style="border:1px solid #94a3b8;padding:8px;vertical-align:top;">${renderBody(c.detail)}</td>`)
            .join('')}
        </tr>
      </tbody>
    </table>
  `)

  parts.push(`
    <h2 style="display:inline-block;background:#dcfce7;color:#14532d;padding:3px 10px;border-radius:6px;font-size:16px;margin:14px 0 8px;">
      ${escapeHtml(note.coreConcepts.heading)} 🧠
    </h2>
    <ul style="margin:0 0 14px;padding-left:22px;line-height:1.6;">
      ${note.coreConcepts.items
        .map(
          (c) =>
            `<li><mark style="background:#fef08a;padding:1px 5px;border-radius:4px;font-weight:700;">${escapeHtml(c.term)}</mark>: ${renderBody(c.description)}</li>`,
        )
        .join('')}
    </ul>
  `)

  parts.push(`
    <h2 style="display:inline-block;background:#dcfce7;color:#14532d;padding:3px 10px;border-radius:6px;font-size:16px;margin:14px 0 8px;">
      ${escapeHtml(note.processFlow.heading)} ⚙️
    </h2>
    <table style="width:100%;border-collapse:collapse;margin:8px 0 14px;background:#ffffff;">
      <tbody>
        <tr>
          ${note.processFlow.steps
            .map(
              (st) =>
                `<td style="border:1.5px solid #475569;padding:8px;text-align:center;vertical-align:top;"><div style="font-weight:800;color:#4f46e5;font-size:13px;">${st.stepNumber}. ${escapeHtml(st.title)} →</div><div style="font-size:12.5px;margin-top:4px;">${renderBody(st.detail)}</div></td>`,
            )
            .join('')}
        </tr>
      </tbody>
    </table>
    <div style="border:1.5px solid #d97706;border-radius:10px;padding:10px 14px;background:#fffbeb;margin:10px 0 16px;">
      <strong style="color:#92400e;">Key Point ⭐:</strong> ${renderBody(note.processFlow.keyPoint)}
    </div>
  `)

  parts.push(`
    <h2 style="display:inline-block;background:#dcfce7;color:#14532d;padding:3px 10px;border-radius:6px;font-size:16px;margin:14px 0 8px;">
      Important Terms 📌
    </h2>
    <ul style="margin:0 0 14px;padding-left:22px;line-height:1.6;">
      ${note.importantTerms
        .map(
          (t) =>
            `<li><mark style="background:#fed7aa;padding:1px 5px;border-radius:4px;font-weight:700;">${escapeHtml(t.term)}</mark> – ${renderBody(t.definition)}</li>`,
        )
        .join('')}
    </ul>
  `)

  parts.push(`
    <h2 style="display:inline-block;background:#dcfce7;color:#14532d;padding:3px 10px;border-radius:6px;font-size:16px;margin:14px 0 8px;">
      ${escapeHtml(note.comparison.heading)} ⚖️
    </h2>
    <table style="width:100%;border-collapse:collapse;margin:8px 0 16px;background:#ffffff;">
      <thead>
        <tr>
          <th style="border:1.5px solid #475569;padding:7px 10px;background:#e0e7ff;">${escapeHtml(note.comparison.leftHeader)}</th>
          <th style="border:1.5px solid #475569;padding:7px 10px;background:#fce7f3;">${escapeHtml(note.comparison.rightHeader)}</th>
        </tr>
      </thead>
      <tbody>
        ${note.comparison.rows
          .map(
            (r) =>
              `<tr><td style="border:1px solid #94a3b8;padding:7px 10px;">${renderBody(r.left)}</td><td style="border:1px solid #94a3b8;padding:7px 10px;">${renderBody(r.right)}</td></tr>`,
          )
          .join('')}
      </tbody>
    </table>
  `)

  return parts.join('\n')
}

interface EditorSnapshot {
  html: string
  images: FloatingImage[]
  title: string
  pageSetup?: AestheticNote['pageSetup']
}

const HIGHLIGHT_PALETTE = [
  { label: 'Yellow', hex: '#fef08a' },
  { label: 'Green', hex: '#bbf7d0' },
  { label: 'Pink', hex: '#fbcfe8' },
  { label: 'Blue', hex: '#bae6fd' },
  { label: 'Orange', hex: '#fed7aa' },
  { label: 'Purple', hex: '#e9d5ff' },
]

const TEXT_COLOR_PALETTE = [
  '#0f172a',
  '#475569',
  '#dc2626',
  '#d97706',
  '#16a34a',
  '#2563eb',
  '#4f46e5',
  '#9333ea',
]

export function GoogleDocsEditor({
  note,
  onSaveNote,
  onClose,
}: {
  note: AestheticNote
  onSaveNote: (updated: AestheticNote) => void
  onClose: () => void
}) {
  const editorRef = useRef<HTMLDivElement | null>(null)
  const savedRangeRef = useRef<Range | null>(null)

  const initialHtml = buildInitialDocHtml(note)
  const [title, setTitle] = useState(note.title)
  const [pageSetup, setPageSetup] = useState<NonNullable<AestheticNote['pageSetup']>>(
    note.pageSetup || { paperStyle: 'blank', pageSize: 'letter', margins: 'standard' },
  )
  const [images, setImages] = useState<FloatingImage[]>(note.floatingImages || [])
  const [zoom, setZoom] = useState(100)

  // Deterministic Undo / Redo History Stack
  const [undoHistory, setUndoHistory] = useState<EditorSnapshot[]>([])
  const [redoHistory, setRedoHistory] = useState<EditorSnapshot[]>([])
  const lastCommittedRef = useRef<EditorSnapshot>({
    html: initialHtml,
    images: note.floatingImages || [],
    title: note.title,
    pageSetup: note.pageSetup || { paperStyle: 'blank', pageSize: 'letter', margins: 'standard' },
  })

  // Active Selection Formatting State (just like Google Docs toolbar)
  const [fmtState, setFmtState] = useState({
    bold: false,
    italic: false,
    underline: false,
    strike: false,
    fontSizePx: 15,
    fontFamily: 'Inter, sans-serif',
    textColor: '#0f172a',
    highlightLabel: 'None',
    highlightHex: 'transparent',
  })

  const [openPopover, setOpenPopover] = useState<'highlight' | 'textColor' | 'insert' | null>(null)
  const [activeImageDrag, setActiveImageDrag] = useState<{
    id: string
    mode: 'move' | 'resize'
    startX: number
    startY: number
    origX: number
    origY: number
    origWidth: number
  } | null>(null)

  useEffect(() => {
    if (editorRef.current && editorRef.current.innerHTML !== initialHtml) {
      editorRef.current.innerHTML = initialHtml
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [note.id])

  const persistSnapshot = (snap: EditorSnapshot) => {
    onSaveNote({
      ...note,
      title: snap.title,
      docHtml: snap.html,
      floatingImages: snap.images,
      pageSetup: snap.pageSetup,
    })
  }

  const commitChange = (override?: Partial<EditorSnapshot>) => {
    const currentHtml = editorRef.current?.innerHTML ?? lastCommittedRef.current.html
    const nextSnap: EditorSnapshot = {
      html: override?.html ?? currentHtml,
      images: override?.images ?? images,
      title: override?.title ?? title,
      pageSetup: override?.pageSetup ?? pageSetup,
    }
    const prev = lastCommittedRef.current
    if (
      prev.html === nextSnap.html &&
      prev.title === nextSnap.title &&
      JSON.stringify(prev.images) === JSON.stringify(nextSnap.images) &&
      JSON.stringify(prev.pageSetup) === JSON.stringify(nextSnap.pageSetup)
    ) {
      return
    }
    setUndoHistory((h) => [...h.slice(-49), prev])
    setRedoHistory([])
    lastCommittedRef.current = nextSnap
    persistSnapshot(nextSnap)
  }

  const performUndo = () => {
    if (undoHistory.length === 0) return
    const target = undoHistory[undoHistory.length - 1]
    const current = lastCommittedRef.current
    setUndoHistory((h) => h.slice(0, -1))
    setRedoHistory((h) => [...h, current])
    lastCommittedRef.current = target
    if (editorRef.current) editorRef.current.innerHTML = target.html
    setTitle(target.title)
    setImages(target.images)
    if (target.pageSetup) setPageSetup(target.pageSetup)
    persistSnapshot(target)
    inspectSelection()
  }

  const performRedo = () => {
    if (redoHistory.length === 0) return
    const target = redoHistory[redoHistory.length - 1]
    const current = lastCommittedRef.current
    setRedoHistory((h) => h.slice(0, -1))
    setUndoHistory((h) => [...h, current])
    lastCommittedRef.current = target
    if (editorRef.current) editorRef.current.innerHTML = target.html
    setTitle(target.title)
    setImages(target.images)
    if (target.pageSetup) setPageSetup(target.pageSetup)
    persistSnapshot(target)
    inspectSelection()
  }

  const saveSelection = () => {
    const sel = window.getSelection()
    if (sel && sel.rangeCount > 0 && editorRef.current?.contains(sel.anchorNode)) {
      savedRangeRef.current = sel.getRangeAt(0).cloneRange()
    }
  }

  const restoreSelection = () => {
    const sel = window.getSelection()
    if (sel && savedRangeRef.current) {
      sel.removeAllRanges()
      sel.addRange(savedRangeRef.current)
    }
  }

  const inspectSelection = () => {
    saveSelection()
    const sel = window.getSelection()
    if (!sel || sel.rangeCount === 0) return
    let node: Node | null = sel.anchorNode
    if (node && node.nodeType === Node.TEXT_NODE) node = node.parentElement
    const el = node as HTMLElement | null
    if (!el || !editorRef.current?.contains(el)) return

    const computed = window.getComputedStyle(el)
    const bold = document.queryCommandState('bold')
    const italic = document.queryCommandState('italic')
    const underline = document.queryCommandState('underline')
    const strike = document.queryCommandState('strikeThrough')
    const fontSizePx = Math.round(parseFloat(computed.fontSize) || 15)

    // Walk up to detect active highlight (<mark> or non-transparent backgroundColor)
    let cursor: HTMLElement | null = el
    let detectedHex = 'transparent'
    let detectedLabel = 'None'
    while (cursor && cursor !== editorRef.current) {
      if (cursor.tagName === 'MARK' || (cursor.style && cursor.style.backgroundColor && cursor.style.backgroundColor !== 'transparent')) {
        const bg = window.getComputedStyle(cursor).backgroundColor
        if (bg && bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent') {
          detectedHex = bg
          if (bg.includes('254, 240, 138') || bg.includes('254, 249, 195')) detectedLabel = 'Yellow'
          else if (bg.includes('187, 247, 208') || bg.includes('220, 252, 231')) detectedLabel = 'Green'
          else if (bg.includes('251, 207, 232') || bg.includes('252, 231, 243')) detectedLabel = 'Pink'
          else if (bg.includes('186, 230, 253') || bg.includes('224, 242, 254')) detectedLabel = 'Blue'
          else if (bg.includes('254, 215, 170')) detectedLabel = 'Orange'
          else if (bg.includes('233, 213, 255')) detectedLabel = 'Purple'
          else detectedLabel = 'Custom'
          break
        }
      }
      cursor = cursor.parentElement
    }

    setFmtState({
      bold,
      italic,
      underline,
      strike,
      fontSizePx,
      fontFamily: computed.fontFamily || 'Inter, sans-serif',
      textColor: computed.color || '#0f172a',
      highlightLabel: detectedLabel,
      highlightHex: detectedHex,
    })
  }

  // Google-Docs-accurate highlight application: replaces/strips existing highlight instead of stacking spans
  const applyHighlightColor = (hex: string, label: string) => {
    editorRef.current?.focus()
    restoreSelection()
    const sel = window.getSelection()
    if (!sel || sel.rangeCount === 0) return
    const range = sel.getRangeAt(0)

    // If collapsed cursor inside an existing <mark> or highlighted <span>, update or unwrap that whole highlight node cleanly
    if (range.collapsed) {
      let node: Node | null = range.startContainer
      if (node.nodeType === Node.TEXT_NODE) node = node.parentElement
      let targetMark: HTMLElement | null = null
      let cur = node as HTMLElement | null
      while (cur && cur !== editorRef.current) {
        if (cur.tagName === 'MARK' || cur.dataset?.docHighlight === 'true') {
          targetMark = cur
          break
        }
        cur = cur.parentElement
      }
      if (targetMark) {
        if (hex === 'transparent') {
          const textNode = document.createTextNode(targetMark.textContent || '')
          targetMark.replaceWith(textNode)
        } else {
          targetMark.style.backgroundColor = hex
          targetMark.style.background = hex
        }
        setFmtState((s) => ({ ...s, highlightHex: hex, highlightLabel: label }))
        commitChange()
      }
      return
    }

    // Non-collapsed selection: extract fragment, strip any nested <mark> or highlight spans, and wrap in a single clean <mark>
    const fragment = range.extractContents()
    const stripNestedHighlights = (root: ParentNode) => {
      root.querySelectorAll('mark, span[data-doc-highlight="true"], span[style*="background"]').forEach((el) => {
        const parent = el.parentNode
        if (!parent) return
        while (el.firstChild) parent.insertBefore(el.firstChild, el)
        parent.removeChild(el)
      })
    }
    stripNestedHighlights(fragment)

    if (hex === 'transparent') {
      range.insertNode(fragment)
    } else {
      const mark = document.createElement('mark')
      mark.dataset.docHighlight = 'true'
      mark.style.backgroundColor = hex
      mark.style.padding = '0 3px'
      mark.style.borderRadius = '3px'
      mark.appendChild(fragment)
      range.insertNode(mark)
      const newRange = document.createRange()
      newRange.selectNodeContents(mark)
      sel.removeAllRanges()
      sel.addRange(newRange)
      savedRangeRef.current = newRange.cloneRange()
    }

    setFmtState((s) => ({ ...s, highlightHex: hex, highlightLabel: label }))
    commitChange()
  }

  const runExecCommand = (cmd: string, value?: string) => {
    editorRef.current?.focus()
    restoreSelection()
    document.execCommand(cmd, false, value)
    inspectSelection()
    commitChange()
  }

  const changeFontSizeBy = (delta: number) => {
    const nextPx = Math.max(10, Math.min(36, fmtState.fontSizePx + delta))
    editorRef.current?.focus()
    restoreSelection()
    const sel = window.getSelection()
    if (sel && sel.rangeCount > 0 && !sel.isCollapsed) {
      const range = sel.getRangeAt(0)
      const span = document.createElement('span')
      span.style.fontSize = `${nextPx}px`
      span.appendChild(range.extractContents())
      range.insertNode(span)
      const nr = document.createRange()
      nr.selectNodeContents(span)
      sel.removeAllRanges()
      sel.addRange(nr)
      savedRangeRef.current = nr.cloneRange()
    }
    setFmtState((s) => ({ ...s, fontSizePx: nextPx }))
    commitChange()
  }

  const insertHtmlAtCursor = (htmlSnippet: string) => {
    editorRef.current?.focus()
    restoreSelection()
    const sel = window.getSelection()
    if (sel && sel.rangeCount > 0 && editorRef.current?.contains(sel.anchorNode)) {
      const range = sel.getRangeAt(0)
      range.deleteContents()
      const temp = document.createElement('div')
      temp.innerHTML = htmlSnippet
      const frag = document.createDocumentFragment()
      let lastNode: Node | null = null
      while (temp.firstChild) {
        lastNode = temp.firstChild
        frag.appendChild(lastNode)
      }
      range.insertNode(frag)
      if (lastNode) {
        range.setStartAfter(lastNode)
        range.collapse(true)
        sel.removeAllRanges()
        sel.addRange(range)
      }
    } else if (editorRef.current) {
      editorRef.current.insertAdjacentHTML('beforeend', htmlSnippet)
    }
    commitChange()
  }

  const paperStyles = getPaperSurfaceStyles(pageSetup)

  const iconBtnStyle = (active?: boolean): React.CSSProperties => ({
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: '28px',
    height: '28px',
    padding: '0 6px',
    borderRadius: '6px',
    border: active ? '1px solid #c7d2fe' : '1px solid transparent',
    background: active ? '#e0e7ff' : 'transparent',
    color: active ? '#3730a3' : '#1e293b',
    fontSize: '12.5px',
    fontWeight: 600,
    cursor: 'pointer',
  })

  return (
    <div
      onClick={() => setOpenPopover(null)}
      onKeyDown={(e) => {
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
          e.preventDefault()
          if (e.shiftKey) performRedo()
          else performUndo()
        } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
          e.preventDefault()
          performRedo()
        }
      }}
      style={{ display: 'flex', flexDirection: 'column', gap: '0', paddingBottom: '60px' }}
    >
      {/* Google Docs Top Header + Menu Bar + Single-Row Formatting Ribbon */}
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          position: 'sticky',
          top: '0',
          zIndex: 30,
          background: '#f8fafc',
          borderBottom: '1px solid #cbd5e1',
          padding: '8px 14px 10px',
          marginBottom: '14px',
          borderRadius: '12px',
          boxShadow: '0 4px 14px rgba(15, 23, 42, 0.06)',
        }}
      >
        {/* Row 1: Back Arrow, Editable Doc Title, Paper Setup, and Done */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', marginBottom: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flex: 1, minWidth: 0 }}>
            <button
              type="button"
              onClick={onClose}
              title="Back"
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                background: '#ffffff',
                color: '#1e293b',
                fontSize: '16px',
                fontWeight: 700,
                cursor: 'pointer',
                flexShrink: 0,
              }}
            >
              ←
            </button>
            <input
              type="text"
              aria-label="Document title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onBlur={() => commitChange({ title })}
              style={{
                fontSize: '16px',
                fontWeight: 700,
                color: '#0f172a',
                border: '1px solid transparent',
                borderRadius: '6px',
                padding: '3px 8px',
                background: 'transparent',
                minWidth: '180px',
                maxWidth: '420px',
              }}
            />
            <span style={{ fontSize: '11.5px', color: '#64748b', whiteSpace: 'nowrap' }}>
              ✓ Saved to study space
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <select
              aria-label="Paper style"
              value={pageSetup.paperStyle}
              onChange={(e) => {
                const next = { ...pageSetup, paperStyle: e.target.value as any }
                setPageSetup(next)
                commitChange({ pageSetup: next })
              }}
              style={{ height: '30px', padding: '0 8px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#ffffff', fontSize: '12px' }}
            >
              <option value="blank">Blank White</option>
              <option value="ruled">College Ruled</option>
              <option value="dotted">Dotted Grid</option>
              <option value="grid">Square Grid</option>
              <option value="cream">Warm Cream</option>
            </select>
            <select
              aria-label="Page size"
              value={pageSetup.pageSize}
              onChange={(e) => {
                const next = { ...pageSetup, pageSize: e.target.value as any }
                setPageSetup(next)
                commitChange({ pageSetup: next })
              }}
              style={{ height: '30px', padding: '0 8px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#ffffff', fontSize: '12px' }}
            >
              <option value="letter">US Letter</option>
              <option value="a4">A4</option>
              <option value="wide">Full Canvas</option>
            </select>
            <button
              type="button"
              onClick={() => {
                commitChange()
                onClose()
              }}
              style={{
                height: '30px',
                padding: '0 16px',
                borderRadius: '999px',
                border: 'none',
                background: '#1a73e8',
                color: '#ffffff',
                fontSize: '13px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Done
            </button>
          </div>
        </div>

        {/* Row 2: Authentic Google Docs Pill Toolbar */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '3px',
            flexWrap: 'wrap',
            padding: '4px 10px',
            borderRadius: '999px',
            background: '#edf2fa',
            border: '1px solid #dbe4f0',
          }}
        >
          {/* Undo / Redo */}
          <button
            type="button"
            disabled={undoHistory.length === 0}
            onMouseDown={(e) => { e.preventDefault(); performUndo() }}
            title="Undo (Cmd+Z)"
            style={{ ...iconBtnStyle(), opacity: undoHistory.length === 0 ? 0.4 : 1 }}
          >
            ↶
          </button>
          <button
            type="button"
            disabled={redoHistory.length === 0}
            onMouseDown={(e) => { e.preventDefault(); performRedo() }}
            title="Redo (Cmd+Shift+Z)"
            style={{ ...iconBtnStyle(), opacity: redoHistory.length === 0 ? 0.4 : 1 }}
          >
            ↷
          </button>

          <span style={{ width: '1px', height: '18px', background: '#cbd5e1', margin: '0 3px' }} />

          {/* Zoom */}
          <select
            aria-label="Zoom"
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
            style={{ height: '26px', border: 'none', background: 'transparent', fontSize: '12px', fontWeight: 600, color: '#1e293b', cursor: 'pointer' }}
          >
            <option value={85}>85%</option>
            <option value={100}>100%</option>
            <option value={115}>115%</option>
            <option value={125}>125%</option>
          </select>

          <span style={{ width: '1px', height: '18px', background: '#cbd5e1', margin: '0 3px' }} />

          {/* Heading Styles */}
          <select
            aria-label="Text styles"
            defaultValue="P"
            onChange={(e) => runExecCommand('formatBlock', e.target.value)}
            style={{ height: '26px', border: 'none', background: 'transparent', fontSize: '12px', fontWeight: 600, color: '#1e293b', cursor: 'pointer' }}
          >
            <option value="P">Normal text</option>
            <option value="H1">Title</option>
            <option value="H2">Heading 1</option>
            <option value="H3">Heading 2</option>
          </select>

          <span style={{ width: '1px', height: '18px', background: '#cbd5e1', margin: '0 3px' }} />

          {/* Font Family */}
          <select
            aria-label="Font"
            defaultValue="Inter, sans-serif"
            onChange={(e) => runExecCommand('fontName', e.target.value)}
            style={{ height: '26px', border: 'none', background: 'transparent', fontSize: '12px', fontWeight: 600, color: '#1e293b', cursor: 'pointer' }}
          >
            <option value="Inter, sans-serif">Arial / Sans</option>
            <option value="Georgia, serif">Georgia</option>
            <option value="'Times New Roman', serif">Times New Roman</option>
            <option value="Menlo, monospace">Courier Mono</option>
          </select>

          <span style={{ width: '1px', height: '18px', background: '#cbd5e1', margin: '0 3px' }} />

          {/* Font Size Stepper (- 15 +) */}
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '2px' }}>
            <button type="button" onMouseDown={(e) => { e.preventDefault(); changeFontSizeBy(-1) }} title="Decrease font size" style={iconBtnStyle()}>
              −
            </button>
            <span style={{ minWidth: '24px', textAlign: 'center', fontSize: '12px', fontWeight: 700, padding: '2px 4px', borderRadius: '4px', background: '#ffffff', border: '1px solid #cbd5e1' }}>
              {fmtState.fontSizePx}
            </span>
            <button type="button" onMouseDown={(e) => { e.preventDefault(); changeFontSizeBy(1) }} title="Increase font size" style={iconBtnStyle()}>
              +
            </button>
          </div>

          <span style={{ width: '1px', height: '18px', background: '#cbd5e1', margin: '0 3px' }} />

          {/* B I U S */}
          <button type="button" onMouseDown={(e) => { e.preventDefault(); runExecCommand('bold') }} title="Bold (Cmd+B)" style={{ ...iconBtnStyle(fmtState.bold), fontWeight: 800 }}>
            B
          </button>
          <button type="button" onMouseDown={(e) => { e.preventDefault(); runExecCommand('italic') }} title="Italic (Cmd+I)" style={{ ...iconBtnStyle(fmtState.italic), fontStyle: 'italic' }}>
            I
          </button>
          <button type="button" onMouseDown={(e) => { e.preventDefault(); runExecCommand('underline') }} title="Underline (Cmd+U)" style={{ ...iconBtnStyle(fmtState.underline), textDecoration: 'underline' }}>
            U
          </button>
          <button type="button" onMouseDown={(e) => { e.preventDefault(); runExecCommand('strikeThrough') }} title="Strikethrough" style={{ ...iconBtnStyle(fmtState.strike), textDecoration: 'line-through' }}>
            S
          </button>

          {/* Text Color Popover */}
          <div style={{ position: 'relative', display: 'inline-flex' }}>
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault()
                saveSelection()
                setOpenPopover(openPopover === 'textColor' ? null : 'textColor')
              }}
              title="Text color"
              style={{ ...iconBtnStyle(), flexDirection: 'column', gap: '1px' }}
            >
              <span style={{ fontWeight: 800, fontSize: '12px', lineHeight: 1 }}>A</span>
              <span style={{ width: '14px', height: '3px', background: fmtState.textColor, borderRadius: '1px' }} />
            </button>
            {openPopover === 'textColor' && (
              <div
                onMouseDown={(e) => e.preventDefault()}
                style={{
                  position: 'absolute',
                  top: '34px',
                  left: 0,
                  zIndex: 40,
                  display: 'flex',
                  gap: '6px',
                  padding: '8px 10px',
                  borderRadius: '10px',
                  background: '#ffffff',
                  border: '1px solid #cbd5e1',
                  boxShadow: '0 10px 24px rgba(15,23,42,0.14)',
                }}
              >
                {TEXT_COLOR_PALETTE.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault()
                      runExecCommand('foreColor', c)
                      setOpenPopover(null)
                    }}
                    style={{ width: '20px', height: '20px', borderRadius: '999px', border: '1px solid #cbd5e1', background: c, cursor: 'pointer' }}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Highlight Color Detector + Non-Stacking Swatch Picker */}
          <div style={{ position: 'relative', display: 'inline-flex' }}>
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault()
                inspectSelection()
                setOpenPopover(openPopover === 'highlight' ? null : 'highlight')
              }}
              title={`Highlight color: ${fmtState.highlightLabel}`}
              style={{
                ...iconBtnStyle(fmtState.highlightLabel !== 'None'),
                gap: '5px',
                padding: '0 8px',
              }}
            >
              <span
                style={{
                  width: '12px',
                  height: '12px',
                  borderRadius: '3px',
                  border: '1px solid #64748b',
                  background: fmtState.highlightHex === 'transparent' ? '#ffffff' : fmtState.highlightHex,
                }}
              />
              <span style={{ fontSize: '11.5px' }}>{fmtState.highlightLabel} ▾</span>
            </button>
            {openPopover === 'highlight' && (
              <div
                onMouseDown={(e) => e.preventDefault()}
                style={{
                  position: 'absolute',
                  top: '34px',
                  left: 0,
                  zIndex: 40,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '8px 10px',
                  borderRadius: '10px',
                  background: '#ffffff',
                  border: '1px solid #cbd5e1',
                  boxShadow: '0 10px 24px rgba(15,23,42,0.14)',
                }}
              >
                {HIGHLIGHT_PALETTE.map((sw) => (
                  <button
                    key={sw.hex}
                    type="button"
                    title={sw.label}
                    onMouseDown={(e) => {
                      e.preventDefault()
                      applyHighlightColor(sw.hex, sw.label)
                      setOpenPopover(null)
                    }}
                    style={{
                      width: '22px',
                      height: '22px',
                      borderRadius: '999px',
                      border: fmtState.highlightLabel === sw.label ? '2px solid #1a73e8' : '1px solid #94a3b8',
                      background: sw.hex,
                      cursor: 'pointer',
                    }}
                  />
                ))}
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault()
                    applyHighlightColor('transparent', 'None')
                    setOpenPopover(null)
                  }}
                  style={{
                    padding: '2px 8px',
                    borderRadius: '6px',
                    border: '1px solid #cbd5e1',
                    background: '#f8fafc',
                    fontSize: '11px',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  None
                </button>
              </div>
            )}
          </div>

          <span style={{ width: '1px', height: '18px', background: '#cbd5e1', margin: '0 3px' }} />

          {/* Alignment, Lists, Indent, Clear Formatting */}
          <button type="button" onMouseDown={(e) => { e.preventDefault(); runExecCommand('justifyLeft') }} title="Align left" style={iconBtnStyle()}>
            ⫷
          </button>
          <button type="button" onMouseDown={(e) => { e.preventDefault(); runExecCommand('justifyCenter') }} title="Align center" style={iconBtnStyle()}>
            ⫶
          </button>
          <button type="button" onMouseDown={(e) => { e.preventDefault(); runExecCommand('justifyRight') }} title="Align right" style={iconBtnStyle()}>
            ⫸
          </button>
          <button type="button" onMouseDown={(e) => { e.preventDefault(); runExecCommand('insertUnorderedList') }} title="Bulleted list" style={iconBtnStyle()}>
            •≡
          </button>
          <button type="button" onMouseDown={(e) => { e.preventDefault(); runExecCommand('insertOrderedList') }} title="Numbered list" style={iconBtnStyle()}>
            1≡
          </button>
          <button type="button" onMouseDown={(e) => { e.preventDefault(); runExecCommand('outdent') }} title="Decrease indent" style={iconBtnStyle()}>
            ⇤
          </button>
          <button type="button" onMouseDown={(e) => { e.preventDefault(); runExecCommand('indent') }} title="Increase indent" style={iconBtnStyle()}>
            ⇥
          </button>
          <button type="button" onMouseDown={(e) => { e.preventDefault(); runExecCommand('removeFormat') }} title="Clear formatting" style={iconBtnStyle()}>
            Tx
          </button>

          <span style={{ width: '1px', height: '18px', background: '#cbd5e1', margin: '0 3px' }} />

          {/* Insert Menu: Table, Callout, Checklist, Image */}
          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault()
              insertHtmlAtCursor(
                `<table style="width:100%;border-collapse:collapse;margin:12px 0;background:#ffffff;"><thead><tr><th style="border:1.5px solid #475569;padding:7px 10px;background:#e0e7ff;">Column 1</th><th style="border:1.5px solid #475569;padding:7px 10px;background:#e0e7ff;">Column 2</th></tr></thead><tbody><tr><td style="border:1px solid #94a3b8;padding:7px 10px;">Click to edit</td><td style="border:1px solid #94a3b8;padding:7px 10px;">Click to edit</td></tr></tbody></table><p><br/></p>`,
              )
            }}
            style={iconBtnStyle()}
          >
            + Table
          </button>
          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault()
              insertHtmlAtCursor(
                `<div style="border-left:4px solid #d97706;background:#fffbeb;padding:10px 14px;border-radius:8px;margin:12px 0;"><strong>⭐ Exam Tip:</strong> Click here to edit callout note...</div><p><br/></p>`,
              )
            }}
            style={iconBtnStyle()}
          >
            + Callout
          </button>
          <label style={{ ...iconBtnStyle(), cursor: 'pointer' }} title="Insert draggable image">
            + Image
            <input
              type="file"
              accept="image/*"
              style={{ display: 'none' }}
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (!file) return
                const reader = new FileReader()
                reader.onload = () => {
                  const src = typeof reader.result === 'string' ? reader.result : ''
                  if (!src) return
                  const nextImages = [
                    ...images,
                    { id: 'img-' + Date.now(), src, x: 90, y: 160, width: 260 },
                  ]
                  setImages(nextImages)
                  commitChange({ images: nextImages })
                }
                reader.readAsDataURL(file)
                e.target.value = ''
              }}
            />
          </label>
        </div>
      </div>

      {/* Google Docs Ruler + Centered Paper Sheet */}
      <div
        style={{
          transform: `scale(${zoom / 100})`,
          transformOrigin: 'top center',
          width: '100%',
        }}
      >
        {/* Horizontal Inch Ruler */}
        <div
          aria-hidden="true"
          style={{
            maxWidth: paperStyles.maxWidth,
            margin: '0 auto 6px',
            height: '20px',
            background: '#f1f5f9',
            border: '1px solid #cbd5e1',
            borderRadius: '4px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '0 24px',
            fontSize: '10px',
            color: '#64748b',
            userSelect: 'none',
          }}
        >
          {[1, 2, 3, 4, 5, 6, 7, 8].map((inch) => (
            <span key={inch}>· · {inch} · ·</span>
          ))}
        </div>

        {/* Continuous Single-Surface Google Docs Canvas */}
        <div
          onPointerMove={(e) => {
            if (!activeImageDrag) return
            const dx = e.clientX - activeImageDrag.startX
            const dy = e.clientY - activeImageDrag.startY
            setImages((prev) =>
              prev.map((img) => {
                if (img.id !== activeImageDrag.id) return img
                if (activeImageDrag.mode === 'move') {
                  return {
                    ...img,
                    x: Math.max(0, Math.round(activeImageDrag.origX + dx)),
                    y: Math.max(0, Math.round(activeImageDrag.origY + dy)),
                  }
                }
                return {
                  ...img,
                  width: Math.max(80, Math.min(760, Math.round(activeImageDrag.origWidth + dx))),
                }
              }),
            )
          }}
          onPointerUp={() => {
            if (activeImageDrag) {
              setActiveImageDrag(null)
              commitChange({ images })
            }
          }}
          style={{
            ...paperStyles,
            position: 'relative',
            minHeight: '1056px',
            margin: '0 auto',
            border: '1px solid #cbd5e1',
            borderRadius: '4px',
            boxShadow: '0 4px 18px rgba(15, 23, 42, 0.08)',
            color: '#1e293b',
          }}
        >
          <div
            ref={editorRef}
            contentEditable
            suppressContentEditableWarning
            onInput={() => commitChange()}
            onMouseUp={inspectSelection}
            onKeyUp={inspectSelection}
            onPaste={(e) => {
              const items = e.clipboardData?.items
              if (!items) return
              for (let i = 0; i < items.length; i++) {
                if (items[i].type.startsWith('image/')) {
                  const file = items[i].getAsFile()
                  if (!file) continue
                  e.preventDefault()
                  const reader = new FileReader()
                  reader.onload = () => {
                    const src = typeof reader.result === 'string' ? reader.result : ''
                    if (!src) return
                    const nextImages = [...images, { id: 'img-' + Date.now(), src, x: 90, y: 160, width: 260 }]
                    setImages(nextImages)
                    commitChange({ images: nextImages })
                  }
                  reader.readAsDataURL(file)
                  break
                }
              }
            }}
            style={{
              outline: 'none',
              minHeight: '960px',
              lineHeight: 1.6,
              fontSize: '15px',
            }}
          />

          {/* Draggable & Resizable Floating Images */}
          {images.map((img) => (
            <div
              key={img.id}
              onPointerDown={(e) => {
                e.stopPropagation()
                setActiveImageDrag({
                  id: img.id,
                  mode: 'move',
                  startX: e.clientX,
                  startY: e.clientY,
                  origX: img.x,
                  origY: img.y,
                  origWidth: img.width,
                })
              }}
              style={{
                position: 'absolute',
                left: `${img.x}px`,
                top: `${img.y}px`,
                width: `${img.width}px`,
                zIndex: 20,
                border: '2px solid #1a73e8',
                borderRadius: '6px',
                background: '#ffffff',
                boxShadow: '0 6px 18px rgba(26, 115, 232, 0.2)',
                cursor: 'grab',
                userSelect: 'none',
              }}
            >
              <img
                src={img.src}
                alt={img.caption || 'Inserted image'}
                draggable={false}
                style={{ display: 'block', width: '100%', height: 'auto', pointerEvents: 'none', borderRadius: '4px' }}
              />
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => {
                  const nextImages = images.filter((i) => i.id !== img.id)
                  setImages(nextImages)
                  commitChange({ images: nextImages })
                }}
                style={{
                  position: 'absolute',
                  top: '-10px',
                  right: '-10px',
                  width: '22px',
                  height: '22px',
                  borderRadius: '999px',
                  border: 'none',
                  background: '#dc2626',
                  color: '#ffffff',
                  fontSize: '12px',
                  fontWeight: 800,
                  cursor: 'pointer',
                }}
              >
                ×
              </button>
              <div
                onPointerDown={(e) => {
                  e.stopPropagation()
                  setActiveImageDrag({
                    id: img.id,
                    mode: 'resize',
                    startX: e.clientX,
                    startY: e.clientY,
                    origX: img.x,
                    origY: img.y,
                    origWidth: img.width,
                  })
                }}
                style={{
                  position: 'absolute',
                  bottom: '-6px',
                  right: '-6px',
                  width: '13px',
                  height: '13px',
                  borderRadius: '3px',
                  background: '#1a73e8',
                  border: '2px solid #ffffff',
                  cursor: 'nwse-resize',
                }}
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
