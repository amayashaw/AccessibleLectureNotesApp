'use client'

import React, { useState } from 'react'
import type { AestheticNote, CustomBlock, FloatingImage } from '../lib/note-generator'

function highlightText(text: string, phrases: string[]) {
  if (!phrases || phrases.length === 0) return text
  const escaped = phrases.map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).filter(Boolean)
  if (escaped.length === 0) return text
  const regex = new RegExp(`\\b(${escaped.join('|')})\\b`, 'gi')
  const parts = text.split(regex)
  return parts.map((part, i) => {
    const isMatch = phrases.some((p) => p.toLowerCase() === part.toLowerCase())
    if (!isMatch) return <React.Fragment key={i}>{part}</React.Fragment>
    return (
      <mark
        key={i}
        style={{
          background: '#fef08a',
          color: '#1e293b',
          padding: '0 4px',
          borderRadius: '4px',
          fontWeight: 600,
        }}
      >
        {part}
      </mark>
    )
  })
}

const CHART_COLORS = ['#4f46e5', '#0ea5e9', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6']

function InteractiveChartVisual({
  chartType,
  data,
}: {
  chartType: 'bar' | 'line' | 'pie'
  data: Array<{ label: string; value: number }>
}) {
  const safeData = data.length > 0 ? data : [{ label: 'Item A', value: 10 }]
  const maxVal = Math.max(...safeData.map((d) => Number(d.value) || 0), 1)

  if (chartType === 'pie') {
    const total = safeData.reduce((acc, d) => acc + Math.max(0, Number(d.value) || 0), 0) || 1
    let currentAngle = 0
    const stops = safeData.map((d, idx) => {
      const pct = (Math.max(0, Number(d.value) || 0) / total) * 100
      const start = currentAngle
      currentAngle += pct
      return `${CHART_COLORS[idx % CHART_COLORS.length]} ${start.toFixed(1)}% ${currentAngle.toFixed(1)}%`
    })

    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '24px', flexWrap: 'wrap', padding: '12px 0' }}>
        <div
          style={{
            width: '148px',
            height: '148px',
            borderRadius: '50%',
            background: `conic-gradient(${stops.join(', ')})`,
            boxShadow: '0 4px 14px rgba(15, 23, 42, 0.12)',
          }}
        />
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '13px' }}>
          {safeData.map((d, idx) => {
            const pct = Math.round(((Math.max(0, Number(d.value) || 0) / total) * 100))
            return (
              <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ width: '12px', height: '12px', borderRadius: '3px', background: CHART_COLORS[idx % CHART_COLORS.length] }} />
                <strong>{d.label}:</strong>
                <span>{d.value} ({pct}%)</span>
              </div>
            )
          })}
        </div>
      </div>
    )
  }

  if (chartType === 'line') {
    const width = 460
    const height = 160
    const padX = 36
    const padY = 24
    const points = safeData.map((d, idx) => {
      const x =
        safeData.length === 1
          ? width / 2
          : padX + (idx / (safeData.length - 1)) * (width - padX * 2)
      const y = height - padY - ((Math.max(0, Number(d.value) || 0) / maxVal) * (height - padY * 2))
      return { x, y, label: d.label, value: d.value }
    })
    const polyline = points.map((p) => `${p.x},${p.y}`).join(' ')

    return (
      <svg viewBox={`0 0 ${width} ${height}`} style={{ width: '100%', maxWidth: '520px', height: 'auto', display: 'block', margin: '0 auto' }}>
        <line x1={padX} y1={height - padY} x2={width - padX} y2={height - padY} stroke="#cbd5e1" strokeWidth="1.5" />
        <polyline fill="none" stroke="#4f46e5" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" points={polyline} />
        {points.map((p, idx) => (
          <g key={idx}>
            <circle cx={p.x} cy={p.y} r="5" fill="#4f46e5" stroke="#ffffff" strokeWidth="2" />
            <text x={p.x} y={p.y - 9} textAnchor="middle" fontSize="11" fontWeight="700" fill="#1e293b">
              {p.value}
            </text>
            <text x={p.x} y={height - 6} textAnchor="middle" fontSize="11" fill="#475569">
              {p.label.slice(0, 12)}
            </text>
          </g>
        ))}
      </svg>
    )
  }

  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-around', gap: '12px', height: '165px', padding: '18px 12px 6px', borderBottom: '1.5px solid #cbd5e1' }}>
      {safeData.map((d, idx) => {
        const pct = Math.max(8, Math.round(((Math.max(0, Number(d.value) || 0) / maxVal) * 100)))
        return (
          <div key={idx} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flex: 1, height: '100%', justifyContent: 'flex-end', gap: '4px' }}>
            <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#1e293b' }}>{d.value}</span>
            <div
              style={{
                width: '100%',
                maxWidth: '48px',
                height: `${pct}%`,
                borderRadius: '6px 6px 0 0',
                background: CHART_COLORS[idx % CHART_COLORS.length],
                transition: 'height 0.2s ease',
              }}
            />
            <span style={{ fontSize: '11px', color: '#475569', textAlign: 'center', maxWidth: '72px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {d.label}
            </span>
          </div>
        )
      })}
    </div>
  )
}

export function getPaperSurfaceStyles(pageSetup?: AestheticNote['pageSetup']): React.CSSProperties {
  const paper = pageSetup?.paperStyle || 'ruled'
  const size = pageSetup?.pageSize || 'wide'
  const margins = pageSetup?.margins || 'standard'

  const maxWidth = size === 'a4' ? '794px' : size === 'letter' ? '816px' : '940px'
  const padding = margins === 'compact' ? '20px 22px' : margins === 'wide' ? '40px 48px' : '28px 34px'

  if (paper === 'blank') {
    return {
      backgroundColor: '#ffffff',
      backgroundImage: 'none',
      maxWidth,
      padding,
    }
  }
  if (paper === 'dotted') {
    return {
      backgroundColor: '#ffffff',
      backgroundImage: 'radial-gradient(#cbd5e1 1.25px, transparent 1.25px)',
      backgroundSize: '20px 20px',
      maxWidth,
      padding,
    }
  }
  if (paper === 'grid') {
    return {
      backgroundColor: '#ffffff',
      backgroundImage:
        'linear-gradient(to right, rgba(148, 163, 184, 0.2) 1px, transparent 1px), linear-gradient(to bottom, rgba(148, 163, 184, 0.2) 1px, transparent 1px)',
      backgroundSize: '22px 22px',
      maxWidth,
      padding,
    }
  }
  if (paper === 'cream') {
    return {
      backgroundColor: '#fdf8ee',
      backgroundImage: 'none',
      maxWidth,
      padding,
    }
  }
  // Default: ruled
  return {
    backgroundColor: '#fdfcf8',
    backgroundImage: 'repeating-linear-gradient(to bottom, transparent 0px, transparent 27px, rgba(148, 163, 184, 0.22) 28px)',
    maxWidth,
    padding,
  }
}

function renderRichOrHighlighted(text: string, phrases?: string[]) {
  if (/<(mark|span|b|strong|i|em|u|s|font|br|div|ul|ol|li)/i.test(text)) {
    return <span dangerouslySetInnerHTML={{ __html: text }} />
  }
  return phrases && phrases.length > 0 ? highlightText(text, phrases) : text
}

export function AestheticNoteView({
  note,
  onOpenSlide,
  editable = false,
  onChange,
}: {
  note: AestheticNote
  onOpenSlide?: (slideName: string) => void
  editable?: boolean
  onChange?: (updated: AestheticNote) => void
}) {
  const [draggedKey, setDraggedKey] = useState<string | null>(null)
  const [activeImageAction, setActiveImageAction] = useState<{
    id: string
    mode: "move" | "resize"
    startX: number
    startY: number
    origX: number
    origY: number
    origWidth: number
  } | null>(null)
  const customBlocks = note.customBlocks || []

  // Individual movable AI-generated blocks + custom user blocks (works on both old and newly generated guides)
  const allBuiltInKeys = [
    'overview',
    'takeaways',
    'memory',
    'categories',
    'concepts',
    'flow',
    'keypoint',
    'terms',
    'comparison',
  ]
  const expandLegacyOrder = (keys: string[]) => {
    const out: string[] = []
    for (const k of keys) {
      if (k === 'top') out.push('overview', 'takeaways', 'memory')
      else if (k === 'middle') out.push('categories', 'concepts')
      else if (k === 'bottom') out.push('terms', 'comparison')
      else out.push(k)
    }
    return out
  }
  const hiddenSections = note.hiddenSections || []
  const rawOrder = expandLegacyOrder(
    note.sectionOrder && note.sectionOrder.length > 0 ? note.sectionOrder : allBuiltInKeys,
  )
  const customKeys = customBlocks.map((b) => `block:${b.id}`)
  const unifiedOrder = [
    ...rawOrder.filter((k) => (allBuiltInKeys.includes(k) && !hiddenSections.includes(k)) || customKeys.includes(k)),
    ...allBuiltInKeys.filter((bk) => !rawOrder.includes(bk) && !hiddenSections.includes(bk)),
    ...customKeys.filter((ck) => !rawOrder.includes(ck)),
  ]

  const updateNote = (patch: Partial<AestheticNote>) => {
    if (!onChange) return
    onChange({ ...note, ...patch })
  }

  const moveItem = (index: number, direction: -1 | 1) => {
    const target = index + direction
    if (target < 0 || target >= unifiedOrder.length) return
    const next = [...unifiedOrder]
    const [removed] = next.splice(index, 1)
    next.splice(target, 0, removed)
    updateNote({ sectionOrder: next })
  }

  const handleDropOn = (targetKey: string) => {
    if (!draggedKey || draggedKey === targetKey) return
    const fromIdx = unifiedOrder.indexOf(draggedKey)
    const toIdx = unifiedOrder.indexOf(targetKey)
    if (fromIdx === -1 || toIdx === -1) return
    const next = [...unifiedOrder]
    const [moved] = next.splice(fromIdx, 1)
    next.splice(toIdx, 0, moved)
    updateNote({ sectionOrder: next })
    setDraggedKey(null)
  }

  const updateCustomBlock = (blockId: string, updatedBlock: CustomBlock) => {
    updateNote({
      customBlocks: customBlocks.map((b) => (b.id === blockId ? updatedBlock : b)),
    })
  }

  const removeCustomBlock = (blockId: string) => {
    updateNote({
      customBlocks: customBlocks.filter((b) => b.id !== blockId),
      sectionOrder: unifiedOrder.filter((k) => k !== `block:${blockId}`),
    })
  }

  const editableOutline: React.CSSProperties = editable
    ? {
        borderRadius: '4px',
        cursor: 'text',
      }
    : {}

  const blockStyles = note.blockStyles || {}

  const updateBlockStyle = (
    itemKey: string,
    patch: { widthPct?: number; bgColor?: string; headerColor?: string },
  ) => {
    updateNote({
      blockStyles: {
        ...blockStyles,
        [itemKey]: {
          ...(blockStyles[itemKey] || {}),
          ...patch,
        },
      },
    })
  }

  const hideBuiltInSection = (secKey: string) => {
    updateNote({
      hiddenSections: [...hiddenSections, secKey],
    })
  }

  const renderSectionToolbar = (itemKey: string, idx: number, onDelete?: () => void) => {
    if (!editable) return null
    const handleRemove = onDelete || (() => hideBuiltInSection(itemKey))
    const curStyle = blockStyles[itemKey] || {}
    const curWidth = curStyle.widthPct || 100
    const boxColors = [
      { label: "Default", value: "" },
      { label: "Mint", value: "#ecfdf5" },
      { label: "Sky", value: "#eff6ff" },
      { label: "Lavender", value: "#f5f3ff" },
      { label: "Amber", value: "#fffbeb" },
      { label: "Rose", value: "#fff1f2" },
    ]

    return (
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: "6px",
          padding: "4px 8px",
          marginBottom: "6px",
          borderRadius: "7px",
          background: "rgba(238, 242, 255, 0.92)",
          border: "1px solid #c7d2fe",
          fontSize: "11px",
          color: "#3730a3",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
          <span
            draggable
            onDragStart={() => setDraggedKey(itemKey)}
            onDragEnd={() => setDraggedKey(null)}
            style={{ display: "inline-flex", alignItems: "center", gap: "4px", fontWeight: 700, cursor: "grab", userSelect: "none" }}
            title="Drag to reorder anywhere on page"
          >
            ⋮⋮ Move
          </span>

          {/* Resize Box Width */}
          <div style={{ display: "inline-flex", alignItems: "center", gap: "2px" }} title="Resize box width">
            <span style={{ fontSize: "10px", color: "#64748b", marginRight: "2px" }}>Width:</span>
            {[50, 75, 100].map((pct) => (
              <button
                key={pct}
                type="button"
                onClick={() => updateBlockStyle(itemKey, { widthPct: pct })}
                style={{
                  padding: "1px 5px",
                  borderRadius: "4px",
                  border: curWidth === pct ? "1px solid #4f46e5" : "1px solid #cbd5e1",
                  background: curWidth === pct ? "#4f46e5" : "#ffffff",
                  color: curWidth === pct ? "#ffffff" : "#475569",
                  fontSize: "10px",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                {pct}%
              </button>
            ))}
          </div>

          {/* Box Fill & Header Color Swatches */}
          <div style={{ display: "inline-flex", alignItems: "center", gap: "3px" }} title="Change box color">
            <span style={{ fontSize: "10px", color: "#64748b", marginRight: "1px" }}>Color:</span>
            {boxColors.map((c) => (
              <button
                key={c.label}
                type="button"
                title={c.label}
                onClick={() => updateBlockStyle(itemKey, { bgColor: c.value, headerColor: c.value })}
                style={{
                  width: "14px",
                  height: "14px",
                  borderRadius: "999px",
                  border: curStyle.bgColor === c.value ? "2px solid #4f46e5" : "1px solid #94a3b8",
                  background: c.value || "#ffffff",
                  cursor: "pointer",
                  padding: 0,
                }}
              />
            ))}
          </div>
        </div>

        <div style={{ display: "flex", gap: "4px" }}>
          <button
            type="button"
            disabled={idx === 0}
            onClick={() => moveItem(idx, -1)}
            title="Move up"
            style={{ padding: "1px 7px", borderRadius: "5px", border: "1px solid #cbd5e1", background: "#fff", fontSize: "11px", cursor: idx === 0 ? "not-allowed" : "pointer" }}
          >
            ↑
          </button>
          <button
            type="button"
            disabled={idx === unifiedOrder.length - 1}
            onClick={() => moveItem(idx, 1)}
            title="Move down"
            style={{ padding: "1px 7px", borderRadius: "5px", border: "1px solid #cbd5e1", background: "#fff", fontSize: "11px", cursor: idx === unifiedOrder.length - 1 ? "not-allowed" : "pointer" }}
          >
            ↓
          </button>
          <button
            type="button"
            onClick={handleRemove}
            title="Delete box"
            style={{ padding: "1px 7px", borderRadius: "5px", border: "1px solid #fecaca", background: "#fef2f2", color: "#dc2626", fontSize: "11px", fontWeight: 600, cursor: "pointer" }}
          >
            ×
          </button>
        </div>
      </div>
    )
  }
    const _unusedOldBlock = (itemKey: string, idx: number, onDelete?: () => void) => {
    if (!editable) return null
    return (
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '4px 8px',
          marginBottom: '6px',
          borderRadius: '8px',
          background: 'rgba(238, 242, 255, 0.9)',
          border: '1px solid #c7d2fe',
          fontSize: '11.5px',
          color: '#3730a3',
        }}
      >
        <span
          draggable
          onDragStart={() => setDraggedKey(itemKey)}
          onDragEnd={() => setDraggedKey(null)}
          style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontWeight: 700, cursor: 'grab', userSelect: 'none' }}
          title="Drag to reorder block"
        >
          ⋮⋮ Drag to move
        </span>
        <div style={{ display: 'flex', gap: '4px' }}>
          <button
            type="button"
            disabled={idx === 0}
            onClick={() => moveItem(idx, -1)}
            style={{ padding: '2px 7px', borderRadius: '5px', border: '1px solid #cbd5e1', background: '#fff', fontSize: '11px', cursor: idx === 0 ? 'not-allowed' : 'pointer' }}
          >
            ↑
          </button>
          <button
            type="button"
            disabled={idx === unifiedOrder.length - 1}
            onClick={() => moveItem(idx, 1)}
            style={{ padding: '2px 7px', borderRadius: '5px', border: '1px solid #cbd5e1', background: '#fff', fontSize: '11px', cursor: idx === unifiedOrder.length - 1 ? 'not-allowed' : 'pointer' }}
          >
            ↓
          </button>
          {onDelete && (
            <button
              type="button"
              onClick={onDelete}
              style={{ padding: '2px 7px', borderRadius: '5px', border: '1px solid #fecaca', background: '#fef2f2', color: '#dc2626', fontSize: '11px', fontWeight: 600, cursor: 'pointer' }}
            >
              Remove
            </button>
          )}
        </div>
      </div>
    )
  }

  const renderUnifiedItem = (itemKey: string, idx: number) => {
    const wrapperProps = editable
      ? {
          onDragOver: (e: React.DragEvent) => e.preventDefault(),
          onDrop: () => handleDropOn(itemKey),
          style: {
            marginBottom: '22px',
            borderRadius: '12px',
            border: 'none',
            transition: 'all 0.15s ease',
          },
        }
      : { style: { marginBottom: '22px' } }

    if (itemKey.startsWith('block:')) {
      const blockId = itemKey.slice(6)
      const block = customBlocks.find((b) => b.id === blockId)
      if (!block) return null

      return (
        <section key={itemKey} {...wrapperProps}>
          {renderSectionToolbar(itemKey, idx, () => removeCustomBlock(block.id))}
          <div
            style={{
              padding: '16px 18px',
              borderRadius: '14px',
              border: '1.5px solid #c7d2fe',
              background: 'rgba(255, 255, 255, 0.96)',
            }}
          >
            <h3
              contentEditable={editable}
              suppressContentEditableWarning
              onBlur={(e) =>
                updateCustomBlock(block.id, { ...block, heading: e.currentTarget.textContent || block.heading })
              }
              style={{
                display: 'inline-block',
                background: '#e0e7ff',
                padding: '3px 10px',
                borderRadius: '6px',
                fontSize: '15px',
                fontWeight: 700,
                margin: '0 0 10px',
                color: '#312e81',
              }}
            >
              {block.heading}
            </h3>

            {block.type === 'text' && (
              <p
                contentEditable={editable}
                suppressContentEditableWarning
                onBlur={(e) =>
                  updateCustomBlock(block.id, { ...block, body: e.currentTarget.innerHTML || '' })
                }
                style={{ margin: 0, fontSize: '14.5px', whiteSpace: 'pre-wrap', ...(editable ? editableOutline : {}) }}
                dangerouslySetInnerHTML={{ __html: block.body }}
              />
            )}

            {block.type === 'table' && (
              <div>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13.5px', background: '#fff' }}>
                  <thead>
                    <tr>
                      {block.headers.map((h, hIdx) => (
                        <th
                          key={hIdx}
                          contentEditable={editable}
                          suppressContentEditableWarning
                          onBlur={(e) => {
                            const nextHeaders = [...block.headers]
                            nextHeaders[hIdx] = e.currentTarget.textContent || h
                            updateCustomBlock(block.id, { ...block, headers: nextHeaders })
                          }}
                          style={{ border: '1.5px solid #475569', padding: '7px 10px', background: '#eef2ff', textAlign: 'left' }}
                        >
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {block.rows.map((r, rIdx) => (
                      <tr key={rIdx}>
                        {r.map((cell, cIdx) => (
                          <td
                            key={cIdx}
                            contentEditable={editable}
                            suppressContentEditableWarning
                            onBlur={(e) => {
                              const nextRows = block.rows.map((row) => [...row])
                              nextRows[rIdx][cIdx] = e.currentTarget.textContent || ''
                              updateCustomBlock(block.id, { ...block, rows: nextRows })
                            }}
                            style={{ border: '1px solid #94a3b8', padding: '7px 10px' }}
                          >
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
                {editable && (
                  <div style={{ display: 'flex', gap: '8px', marginTop: '8px' }}>
                    <button
                      type="button"
                      onClick={() =>
                        updateCustomBlock(block.id, {
                          ...block,
                          rows: [...block.rows, block.headers.map(() => 'New cell')],
                        })
                      }
                      style={{ padding: '4px 10px', borderRadius: '6px', border: '1px solid #cbd5e1', background: '#f8fafc', fontSize: '12px', cursor: 'pointer' }}
                    >
                      + Add Row
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateCustomBlock(block.id, {
                          ...block,
                          headers: [...block.headers, `Column ${block.headers.length + 1}`],
                          rows: block.rows.map((r) => [...r, 'Value']),
                        })
                      }
                      style={{ padding: '4px 10px', borderRadius: '6px', border: '1px solid #cbd5e1', background: '#f8fafc', fontSize: '12px', cursor: 'pointer' }}
                    >
                      + Add Column
                    </button>
                  </div>
                )}
              </div>
            )}

            {block.type === 'chart' && (
              <div>
                <InteractiveChartVisual chartType={block.chartType} data={block.data} />
                {editable && (
                  <div style={{ marginTop: '12px', paddingTop: '10px', borderTop: '1px dashed #cbd5e1' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px', flexWrap: 'wrap' }}>
                      <span style={{ fontSize: '12px', fontWeight: 700, color: '#334155' }}>Chart Type:</span>
                      {(['bar', 'line', 'pie'] as const).map((ct) => (
                        <button
                          key={ct}
                          type="button"
                          onClick={() => updateCustomBlock(block.id, { ...block, chartType: ct })}
                          style={{
                            padding: '3px 10px',
                            borderRadius: '999px',
                            border: block.chartType === ct ? '1px solid #4f46e5' : '1px solid #cbd5e1',
                            background: block.chartType === ct ? '#4f46e5' : '#fff',
                            color: block.chartType === ct ? '#fff' : '#334155',
                            fontSize: '12px',
                            fontWeight: 600,
                            textTransform: 'capitalize',
                            cursor: 'pointer',
                          }}
                        >
                          {ct}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() =>
                          updateCustomBlock(block.id, {
                            ...block,
                            data: [...block.data, { label: `Item ${block.data.length + 1}`, value: 50 }],
                          })
                        }
                        style={{ marginLeft: 'auto', padding: '3px 10px', borderRadius: '6px', border: '1px solid #cbd5e1', background: '#f8fafc', fontSize: '12px', cursor: 'pointer' }}
                      >
                        + Add Data Row
                      </button>
                    </div>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px' }}>
                      <thead>
                        <tr style={{ background: '#f1f5f9' }}>
                          <th style={{ border: '1px solid #cbd5e1', padding: '4px 8px', textAlign: 'left' }}>Label</th>
                          <th style={{ border: '1px solid #cbd5e1', padding: '4px 8px', textAlign: 'left' }}>Numeric Value</th>
                          <th style={{ border: '1px solid #cbd5e1', padding: '4px 8px', width: '40px' }} />
                        </tr>
                      </thead>
                      <tbody>
                        {block.data.map((pt, ptIdx) => (
                          <tr key={ptIdx}>
                            <td style={{ border: '1px solid #cbd5e1', padding: '4px 8px' }}>
                              <input
                                type="text"
                                value={pt.label}
                                onChange={(e) => {
                                  const nextData = [...block.data]
                                  nextData[ptIdx] = { ...pt, label: e.target.value }
                                  updateCustomBlock(block.id, { ...block, data: nextData })
                                }}
                                style={{ width: '100%', border: 'none', background: 'transparent', fontSize: '12.5px' }}
                              />
                            </td>
                            <td style={{ border: '1px solid #cbd5e1', padding: '4px 8px' }}>
                              <input
                                type="number"
                                value={pt.value}
                                onChange={(e) => {
                                  const nextData = [...block.data]
                                  nextData[ptIdx] = { ...pt, value: Number(e.target.value) }
                                  updateCustomBlock(block.id, { ...block, data: nextData })
                                }}
                                style={{ width: '100%', border: 'none', background: 'transparent', fontSize: '12.5px' }}
                              />
                            </td>
                            <td style={{ border: '1px solid #cbd5e1', padding: '4px 8px', textAlign: 'center' }}>
                              <button
                                type="button"
                                onClick={() =>
                                  updateCustomBlock(block.id, {
                                    ...block,
                                    data: block.data.filter((_, i) => i !== ptIdx),
                                  })
                                }
                                style={{ border: 'none', background: 'transparent', color: '#dc2626', cursor: 'pointer', fontWeight: 700 }}
                              >
                                ×
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      )
    }

    if (itemKey === 'overview') {
      return (
        <section key="sec-overview" {...wrapperProps}>
          {renderSectionToolbar(itemKey, idx)}
          <h3
            contentEditable={editable}
            suppressContentEditableWarning
            onBlur={(e) =>
              updateNote({ overview: { ...note.overview, heading: e.currentTarget.textContent || note.overview.heading } })
            }
            style={{
              display: 'inline-block',
              background: '#dcfce7',
              padding: '3px 10px',
              borderRadius: '6px',
              fontSize: '16px',
              fontWeight: 700,
              margin: '0 0 10px',
              color: '#14532d',
            }}
          >
            {note.overview.heading}
          </h3>
          {editable ? (
            <p
              contentEditable
              suppressContentEditableWarning
              onBlur={(e) =>
                updateNote({ overview: { ...note.overview, body: e.currentTarget.innerHTML || '' } })
              }
              style={{ margin: 0, fontSize: '14.5px', ...editableOutline }}
              dangerouslySetInnerHTML={{ __html: note.overview.body }}
            />
          ) : (
            <p style={{ margin: 0, fontSize: '14.5px' }}>
              {renderRichOrHighlighted(note.overview.body, note.overview.highlightedPhrases)}
            </p>
          )}
        </section>
      )
    }

    const moveArrayItem = <T,>(arr: T[], index: number, dir: -1 | 1): T[] => {
      const target = index + dir
      if (target < 0 || target >= arr.length) return arr
      const next = [...arr]
      const [moved] = next.splice(index, 1)
      next.splice(target, 0, moved)
      return next
    }

    const miniActionBtn = (label: string, onClick: () => void, opts?: { danger?: boolean; disabled?: boolean; title?: string }) => (
      <button
        type="button"
        title={opts?.title || label}
        disabled={opts?.disabled}
        onClick={onClick}
        style={{
          padding: '1px 6px',
          borderRadius: '4px',
          border: opts?.danger ? '1px solid #fecaca' : '1px solid #cbd5e1',
          background: opts?.danger ? '#fef2f2' : '#ffffff',
          color: opts?.danger ? '#dc2626' : '#475569',
          fontSize: '10.5px',
          fontWeight: 700,
          lineHeight: 1.3,
          cursor: opts?.disabled ? 'not-allowed' : 'pointer',
          opacity: opts?.disabled ? 0.45 : 1,
        }}
      >
        {label}
      </button>
    )

    if (itemKey === 'takeaways') {
      return (
        <section key="sec-takeaways" {...wrapperProps}>
          {renderSectionToolbar(itemKey, idx)}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
            <h3
              contentEditable={editable}
              suppressContentEditableWarning
              onBlur={(e) =>
                updateNote({ goalsOrTakeaways: { ...note.goalsOrTakeaways, heading: e.currentTarget.textContent || note.goalsOrTakeaways.heading } })
              }
              style={{
                display: 'inline-block',
                background: '#dcfce7',
                padding: '3px 10px',
                borderRadius: '6px',
                fontSize: '16px',
                fontWeight: 700,
                margin: 0,
                color: '#14532d',
              }}
            >
              {note.goalsOrTakeaways.heading} 🎯
            </h3>
            {editable &&
              miniActionBtn('+ Bullet', () =>
                updateNote({
                  goalsOrTakeaways: {
                    ...note.goalsOrTakeaways,
                    bullets: [...note.goalsOrTakeaways.bullets, { lead: 'Key point:', rest: 'Click to edit takeaway' }],
                  },
                }),
              )}
          </div>
          <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '14px' }}>
            {note.goalsOrTakeaways.bullets.map((b, i) => (
              <li key={i} style={{ marginBottom: '6px' }}>
                {editable ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span
                      contentEditable
                      suppressContentEditableWarning
                      onBlur={(e) => {
                        const text = e.currentTarget.textContent || ''
                        const words = text.split(/\s+/)
                        const nextBullets = [...note.goalsOrTakeaways.bullets]
                        nextBullets[i] = { ...b, lead: words.slice(0, 2).join(' '), rest: words.slice(2).join(' ') }
                        updateNote({ goalsOrTakeaways: { ...note.goalsOrTakeaways, bullets: nextBullets } })
                      }}
                      style={{ flex: 1, ...editableOutline }}
                    >
                      {b.lead} {b.rest}
                    </span>
                    <div style={{ display: 'inline-flex', gap: '3px', flexShrink: 0 }}>
                      {miniActionBtn('↑', () =>
                        updateNote({ goalsOrTakeaways: { ...note.goalsOrTakeaways, bullets: moveArrayItem(note.goalsOrTakeaways.bullets, i, -1) } }),
                        { disabled: i === 0, title: 'Move bullet up' },
                      )}
                      {miniActionBtn('↓', () =>
                        updateNote({ goalsOrTakeaways: { ...note.goalsOrTakeaways, bullets: moveArrayItem(note.goalsOrTakeaways.bullets, i, 1) } }),
                        { disabled: i === note.goalsOrTakeaways.bullets.length - 1, title: 'Move bullet down' },
                      )}
                      {miniActionBtn('×', () =>
                        updateNote({
                          goalsOrTakeaways: {
                            ...note.goalsOrTakeaways,
                            bullets: note.goalsOrTakeaways.bullets.filter((_, bIdx) => bIdx !== i),
                          },
                        }),
                        { danger: true, title: 'Delete bullet' },
                      )}
                    </div>
                  </div>
                ) : (
                  <>
                    <strong>{b.lead}</strong>{' '}
                    {b.highlight ? highlightText(b.rest, [b.highlight]) : b.rest}
                  </>
                )}
              </li>
            ))}
          </ul>
        </section>
      )
    }

    if (itemKey === 'memory') {
      return (
        <section key="sec-memory" {...wrapperProps}>
          {renderSectionToolbar(itemKey, idx)}
          <div
            style={{
              border: '1.5px dashed #64748b',
              borderRadius: '12px',
              padding: '12px 16px',
              background: 'rgba(255, 255, 255, 0.9)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
              <span style={{ fontWeight: 700, fontSize: '13.5px', color: '#334155' }}>💡 Memory Trick</span>
              {editable && (
                <div style={{ display: 'flex', gap: '4px' }}>
                  {miniActionBtn('+ Letter', () =>
                    updateNote({ memoryTrick: { ...note.memoryTrick, letters: [...note.memoryTrick.letters, 'A'] } }),
                  )}
                  {miniActionBtn('+ Cue', () =>
                    updateNote({ memoryTrick: { ...note.memoryTrick, lines: [...note.memoryTrick.lines, 'New memory cue'] } }),
                  )}
                </div>
              )}
            </div>
            <div style={{ display: 'flex', gap: '6px', marginBottom: '8px', flexWrap: 'wrap' }}>
              {note.memoryTrick.letters.map((letter, lIdx) => (
                <div key={lIdx} style={{ position: 'relative', display: 'inline-flex' }}>
                  <span
                    contentEditable={editable}
                    suppressContentEditableWarning
                    onBlur={(e) => {
                      const nextLetters = [...note.memoryTrick.letters]
                      nextLetters[lIdx] = (e.currentTarget.textContent || letter).trim().slice(0, 16).toUpperCase()
                      updateNote({ memoryTrick: { ...note.memoryTrick, letters: nextLetters } })
                    }}
                    style={{
                      minWidth: '32px',
                      height: '30px',
                      padding: '0 9px',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      border: '1.5px solid #334155',
                      borderRadius: '5px',
                      fontWeight: 800,
                      fontSize: '13px',
                      background: '#fef9c3',
                    }}
                  >
                    {letter}
                  </span>
                  {editable && (
                    <button
                      type="button"
                      onClick={() =>
                        updateNote({
                          memoryTrick: {
                            ...note.memoryTrick,
                            letters: note.memoryTrick.letters.filter((_, i) => i !== lIdx),
                          },
                        })
                      }
                      title="Remove letter"
                      style={{
                        position: 'absolute',
                        top: '-6px',
                        right: '-6px',
                        width: '14px',
                        height: '14px',
                        borderRadius: '999px',
                        border: 'none',
                        background: '#dc2626',
                        color: '#fff',
                        fontSize: '9px',
                        fontWeight: 800,
                        cursor: 'pointer',
                        padding: 0,
                      }}
                    >
                      ×
                    </button>
                  )}
                </div>
              ))}
            </div>
            <div style={{ fontSize: '13px', color: '#475569', display: 'flex', flexDirection: 'column', gap: '4px' }}>
              {note.memoryTrick.lines.map((line, lIdx) => (
                <div key={lIdx} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
                  <div
                    contentEditable={editable}
                    suppressContentEditableWarning
                    onBlur={(e) => {
                      const nextLines = [...note.memoryTrick.lines]
                      nextLines[lIdx] = (e.currentTarget.textContent || line).replace(/^•\s*/, '')
                      updateNote({ memoryTrick: { ...note.memoryTrick, lines: nextLines } })
                    }}
                    style={{ flex: 1 }}
                  >
                    • {line}
                  </div>
                  {editable &&
                    miniActionBtn(
                      '×',
                      () =>
                        updateNote({
                          memoryTrick: {
                            ...note.memoryTrick,
                            lines: note.memoryTrick.lines.filter((_, i) => i !== lIdx),
                          },
                        }),
                      { danger: true, title: 'Remove cue' },
                    )}
                </div>
              ))}
            </div>
          </div>
        </section>
      )
    }

    if (itemKey === 'categories') {
      return (
        <section key="sec-categories" {...wrapperProps}>
          {renderSectionToolbar(itemKey, idx)}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
            <h3
              contentEditable={editable}
              suppressContentEditableWarning
              onBlur={(e) =>
                updateNote({ categories: { ...note.categories, heading: e.currentTarget.textContent || note.categories.heading } })
              }
              style={{
                display: 'inline-block',
                background: '#dcfce7',
                padding: '3px 10px',
                borderRadius: '6px',
                fontSize: '16px',
                fontWeight: 700,
                margin: 0,
                color: '#14532d',
              }}
            >
              {note.categories.heading}
            </h3>
            {editable &&
              miniActionBtn('+ Card', () =>
                updateNote({
                  categories: {
                    ...note.categories,
                    items: [
                      ...note.categories.items,
                      { title: `${note.categories.items.length + 1}. New Topic`, subtitle: '(Subtopic)', detail: 'Click to edit details.' },
                    ],
                  },
                }),
              )}
          </div>
          <div style={{ textAlign: 'center', marginBottom: '10px' }}>
            <span
              contentEditable={editable}
              suppressContentEditableWarning
              onBlur={(e) =>
                updateNote({
                  categories: { ...note.categories, rootLabel: e.currentTarget.textContent || note.categories.rootLabel },
                })
              }
              style={{
                display: 'inline-block',
                padding: '4px 14px',
                border: '1.5px solid #334155',
                borderRadius: '999px',
                fontWeight: 700,
                fontSize: '13px',
                background: '#e0e7ff',
              }}
            >
              {note.categories.rootLabel}
            </span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '10px' }}>
            {note.categories.items.map((item, cIdx) => (
              <div
                key={cIdx}
                style={{
                  border: '1.5px solid #94a3b8',
                  borderRadius: '10px',
                  padding: '10px',
                  background: 'rgba(255,255,255,0.92)',
                  fontSize: '13px',
                }}
              >
                {editable && (
                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '3px', marginBottom: '4px' }}>
                    {miniActionBtn('←', () =>
                      updateNote({ categories: { ...note.categories, items: moveArrayItem(note.categories.items, cIdx, -1) } }),
                      { disabled: cIdx === 0, title: 'Move card left' },
                    )}
                    {miniActionBtn('→', () =>
                      updateNote({ categories: { ...note.categories, items: moveArrayItem(note.categories.items, cIdx, 1) } }),
                      { disabled: cIdx === note.categories.items.length - 1, title: 'Move card right' },
                    )}
                    {miniActionBtn('×', () =>
                      updateNote({
                        categories: {
                          ...note.categories,
                          items: note.categories.items.filter((_, i) => i !== cIdx),
                        },
                      }),
                      { danger: true, title: 'Delete card' },
                    )}
                  </div>
                )}
                <div
                  contentEditable={editable}
                  suppressContentEditableWarning
                  onBlur={(e) => {
                    const nextItems = [...note.categories.items]
                    nextItems[cIdx] = { ...item, title: e.currentTarget.textContent || item.title }
                    updateNote({ categories: { ...note.categories, items: nextItems } })
                  }}
                  style={{ fontWeight: 700, color: '#0f172a' }}
                >
                  {item.title}
                </div>
                <div
                  contentEditable={editable}
                  suppressContentEditableWarning
                  onBlur={(e) => {
                    const nextItems = [...note.categories.items]
                    nextItems[cIdx] = { ...item, subtitle: e.currentTarget.textContent || item.subtitle }
                    updateNote({ categories: { ...note.categories, items: nextItems } })
                  }}
                  style={{ fontSize: '11px', color: '#64748b', marginBottom: '4px' }}
                >
                  {item.subtitle}
                </div>
                <div
                  contentEditable={editable}
                  suppressContentEditableWarning
                  onBlur={(e) => {
                    const nextItems = [...note.categories.items]
                    nextItems[cIdx] = { ...item, detail: e.currentTarget.textContent || item.detail }
                    updateNote({ categories: { ...note.categories, items: nextItems } })
                  }}
                >
                  {item.detail}
                </div>
              </div>
            ))}
          </div>
        </section>
      )
    }

    if (itemKey === 'concepts') {
      return (
        <section key="sec-concepts" {...wrapperProps}>
          {renderSectionToolbar(itemKey, idx)}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
            <h3
              contentEditable={editable}
              suppressContentEditableWarning
              onBlur={(e) =>
                updateNote({ coreConcepts: { ...note.coreConcepts, heading: e.currentTarget.textContent || note.coreConcepts.heading } })
              }
              style={{
                display: 'inline-block',
                background: '#dcfce7',
                padding: '3px 10px',
                borderRadius: '6px',
                fontSize: '16px',
                fontWeight: 700,
                margin: 0,
                color: '#14532d',
              }}
            >
              {note.coreConcepts.heading} 🧠
            </h3>
            {editable &&
              miniActionBtn('+ Concept', () =>
                updateNote({
                  coreConcepts: {
                    ...note.coreConcepts,
                    items: [...note.coreConcepts.items, { term: 'New Term', description: 'Click to edit definition.' }],
                  },
                }),
              )}
          </div>
          <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '14px' }}>
            {note.coreConcepts.items.map((concept, cIdx) => (
              <li key={cIdx} style={{ marginBottom: '6px' }}>
                <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '8px' }}>
                  <div style={{ flex: 1 }}>
                    <mark
                      contentEditable={editable}
                      suppressContentEditableWarning
                      onBlur={(e) => {
                        const next = [...note.coreConcepts.items]
                        next[cIdx] = { ...concept, term: e.currentTarget.textContent || concept.term }
                        updateNote({ coreConcepts: { ...note.coreConcepts, items: next } })
                      }}
                      style={{
                        background: '#fef08a',
                        padding: '1px 5px',
                        borderRadius: '4px',
                        fontWeight: 700,
                      }}
                    >
                      {concept.term}
                    </mark>
                    :{' '}
                    <span
                      contentEditable={editable}
                      suppressContentEditableWarning
                      onBlur={(e) => {
                        const next = [...note.coreConcepts.items]
                        next[cIdx] = { ...concept, description: e.currentTarget.textContent || concept.description }
                        updateNote({ coreConcepts: { ...note.coreConcepts, items: next } })
                      }}
                      style={editableOutline}
                    >
                      {concept.description}
                    </span>
                  </div>
                  {editable && (
                    <div style={{ display: 'inline-flex', gap: '3px', flexShrink: 0 }}>
                      {miniActionBtn('↑', () =>
                        updateNote({ coreConcepts: { ...note.coreConcepts, items: moveArrayItem(note.coreConcepts.items, cIdx, -1) } }),
                        { disabled: cIdx === 0, title: 'Move concept up' },
                      )}
                      {miniActionBtn('↓', () =>
                        updateNote({ coreConcepts: { ...note.coreConcepts, items: moveArrayItem(note.coreConcepts.items, cIdx, 1) } }),
                        { disabled: cIdx === note.coreConcepts.items.length - 1, title: 'Move concept down' },
                      )}
                      {miniActionBtn('×', () =>
                        updateNote({
                          coreConcepts: {
                            ...note.coreConcepts,
                            items: note.coreConcepts.items.filter((_, i) => i !== cIdx),
                          },
                        }),
                        { danger: true, title: 'Delete concept' },
                      )}
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )
    }

    if (itemKey === 'flow') {
      return (
        <section key="sec-flow" {...wrapperProps}>
          {renderSectionToolbar(itemKey, idx)}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
            <h3
              contentEditable={editable}
              suppressContentEditableWarning
              onBlur={(e) =>
                updateNote({ processFlow: { ...note.processFlow, heading: e.currentTarget.textContent || note.processFlow.heading } })
              }
              style={{
                display: 'inline-block',
                background: '#dcfce7',
                padding: '3px 10px',
                borderRadius: '6px',
                fontSize: '16px',
                fontWeight: 700,
                margin: 0,
                color: '#14532d',
              }}
            >
              {note.processFlow.heading} ⚙️
            </h3>
            {editable &&
              miniActionBtn('+ Step', () =>
                updateNote({
                  processFlow: {
                    ...note.processFlow,
                    steps: [
                      ...note.processFlow.steps,
                      { stepNumber: note.processFlow.steps.length + 1, title: 'Next', detail: 'Click to edit step' },
                    ],
                  },
                }),
              )}
          </div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(135px, 1fr))',
              gap: '10px',
              alignItems: 'stretch',
            }}
          >
            {note.processFlow.steps.map((st, sIdx) => (
              <div
                key={sIdx}
                style={{
                  border: '1.5px solid #475569',
                  borderRadius: '10px',
                  padding: '10px',
                  background: '#ffffff',
                  textAlign: 'center',
                }}
              >
                {editable && (
                  <div style={{ display: 'flex', justifyContent: 'center', gap: '3px', marginBottom: '4px' }}>
                    {miniActionBtn('←', () => {
                      const reordered = moveArrayItem(note.processFlow.steps, sIdx, -1).map((step, i) => ({ ...step, stepNumber: i + 1 }))
                      updateNote({ processFlow: { ...note.processFlow, steps: reordered } })
                    }, { disabled: sIdx === 0, title: 'Move step left' })}
                    {miniActionBtn('→', () => {
                      const reordered = moveArrayItem(note.processFlow.steps, sIdx, 1).map((step, i) => ({ ...step, stepNumber: i + 1 }))
                      updateNote({ processFlow: { ...note.processFlow, steps: reordered } })
                    }, { disabled: sIdx === note.processFlow.steps.length - 1, title: 'Move step right' })}
                    {miniActionBtn('×', () => {
                      const remaining = note.processFlow.steps.filter((_, i) => i !== sIdx).map((step, i) => ({ ...step, stepNumber: i + 1 }))
                      updateNote({ processFlow: { ...note.processFlow, steps: remaining } })
                    }, { danger: true, title: 'Delete step' })}
                  </div>
                )}
                <div
                  contentEditable={editable}
                  suppressContentEditableWarning
                  onBlur={(e) => {
                    const nextSteps = [...note.processFlow.steps]
                    const cleaned = (e.currentTarget.textContent || st.title).replace(/^\d+\.\s*/, '').replace(/\s*→$/, '')
                    nextSteps[sIdx] = { ...st, title: cleaned }
                    updateNote({ processFlow: { ...note.processFlow, steps: nextSteps } })
                  }}
                  style={{ fontWeight: 800, fontSize: '13px', color: '#4f46e5', marginBottom: '4px' }}
                >
                  {sIdx + 1}. {st.title} →
                </div>
                <div
                  contentEditable={editable}
                  suppressContentEditableWarning
                  onBlur={(e) => {
                    const nextSteps = [...note.processFlow.steps]
                    nextSteps[sIdx] = { ...st, detail: e.currentTarget.textContent || st.detail }
                    updateNote({ processFlow: { ...note.processFlow, steps: nextSteps } })
                  }}
                  style={{ fontSize: '12px', color: '#334155', ...(editable ? editableOutline : {}) }}
                >
                  {st.detail}
                </div>
              </div>
            ))}
          </div>
        </section>
      )
    }

    if (itemKey === 'keypoint') {
      return (
        <section key="sec-keypoint" {...wrapperProps}>
          {renderSectionToolbar(itemKey, idx)}
          <div
            style={{
              border: '1.5px solid #d97706',
              borderRadius: '12px',
              padding: '12px 16px',
              background: '#fffbeb',
              fontSize: '13.5px',
            }}
          >
            <div style={{ fontWeight: 800, color: '#92400e', marginBottom: '4px' }}>Key Point ⭐</div>
            <div
              contentEditable={editable}
              suppressContentEditableWarning
              onBlur={(e) =>
                updateNote({
                  processFlow: { ...note.processFlow, keyPoint: e.currentTarget.textContent || note.processFlow.keyPoint },
                })
              }
              style={editable ? editableOutline : undefined}
            >
              {note.processFlow.keyPoint}
            </div>
          </div>
        </section>
      )
    }

    if (itemKey === 'terms') {
      return (
        <section key="sec-terms" {...wrapperProps}>
          {renderSectionToolbar(itemKey, idx)}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
            <h3
              style={{
                display: 'inline-block',
                background: '#dcfce7',
                padding: '3px 10px',
                borderRadius: '6px',
                fontSize: '16px',
                fontWeight: 700,
                margin: 0,
                color: '#14532d',
              }}
            >
              Important Terms 📌
            </h3>
            {editable &&
              miniActionBtn('+ Term', () =>
                updateNote({
                  importantTerms: [...note.importantTerms, { term: 'Term', definition: 'Click to edit definition.' }],
                }),
              )}
          </div>
          <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '13.5px' }}>
            {note.importantTerms.map((item, tIdx) => (
              <li key={tIdx} style={{ marginBottom: '6px' }}>
                <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '8px' }}>
                  <div style={{ flex: 1 }}>
                    <mark
                      contentEditable={editable}
                      suppressContentEditableWarning
                      onBlur={(e) => {
                        const next = [...note.importantTerms]
                        next[tIdx] = { ...item, term: e.currentTarget.textContent || item.term }
                        updateNote({ importantTerms: next })
                      }}
                      style={{ background: '#fed7aa', padding: '1px 5px', borderRadius: '4px', fontWeight: 700 }}
                    >
                      {item.term}
                    </mark>{' '}
                    –{' '}
                    <span
                      contentEditable={editable}
                      suppressContentEditableWarning
                      onBlur={(e) => {
                        const next = [...note.importantTerms]
                        next[tIdx] = { ...item, definition: e.currentTarget.textContent || item.definition }
                        updateNote({ importantTerms: next })
                      }}
                      style={editableOutline}
                    >
                      {item.definition}
                    </span>
                  </div>
                  {editable && (
                    <div style={{ display: 'inline-flex', gap: '3px', flexShrink: 0 }}>
                      {miniActionBtn('↑', () =>
                        updateNote({ importantTerms: moveArrayItem(note.importantTerms, tIdx, -1) }),
                        { disabled: tIdx === 0, title: 'Move term up' },
                      )}
                      {miniActionBtn('↓', () =>
                        updateNote({ importantTerms: moveArrayItem(note.importantTerms, tIdx, 1) }),
                        { disabled: tIdx === note.importantTerms.length - 1, title: 'Move term down' },
                      )}
                      {miniActionBtn('×', () =>
                        updateNote({ importantTerms: note.importantTerms.filter((_, i) => i !== tIdx) }),
                        { danger: true, title: 'Delete term' },
                      )}
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )
    }

    return (
      <section key="sec-comparison" {...wrapperProps}>
        {renderSectionToolbar(itemKey, idx)}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
          <h3
            contentEditable={editable}
            suppressContentEditableWarning
            onBlur={(e) =>
              updateNote({ comparison: { ...note.comparison, heading: e.currentTarget.textContent || note.comparison.heading } })
            }
            style={{
              display: 'inline-block',
              background: '#dcfce7',
              padding: '3px 10px',
              borderRadius: '6px',
              fontSize: '16px',
              fontWeight: 700,
              margin: 0,
              color: '#14532d',
            }}
          >
            {note.comparison.heading} ⚖️
          </h3>
          {editable &&
            miniActionBtn('+ Row', () =>
              updateNote({
                comparison: {
                  ...note.comparison,
                  rows: [...note.comparison.rows, { left: 'Click to edit', right: 'Click to edit' }],
                },
              }),
            )}
        </div>
        <table style={{ width: '100%', borderCollapse: 'collapse', background: '#ffffff', fontSize: '13px' }}>
          <thead>
            <tr>
              <th
                contentEditable={editable}
                suppressContentEditableWarning
                onBlur={(e) =>
                  updateNote({ comparison: { ...note.comparison, leftHeader: e.currentTarget.textContent || note.comparison.leftHeader } })
                }
                style={{ border: '1.5px solid #475569', padding: '6px 8px', background: '#e0e7ff', textAlign: 'center' }}
              >
                {note.comparison.leftHeader}
              </th>
              <th
                contentEditable={editable}
                suppressContentEditableWarning
                onBlur={(e) =>
                  updateNote({ comparison: { ...note.comparison, rightHeader: e.currentTarget.textContent || note.comparison.rightHeader } })
                }
                style={{ border: '1.5px solid #475569', padding: '6px 8px', background: '#fce7f3', textAlign: 'center' }}
              >
                {note.comparison.rightHeader}
              </th>
              {editable && <th style={{ border: '1.5px solid #475569', padding: '6px 6px', background: '#f8fafc', width: '68px' }} />}
            </tr>
          </thead>
          <tbody>
            {note.comparison.rows.map((row, rIdx) => (
              <tr key={rIdx}>
                <td
                  contentEditable={editable}
                  suppressContentEditableWarning
                  onBlur={(e) => {
                    const nextRows = [...note.comparison.rows]
                    nextRows[rIdx] = { ...row, left: e.currentTarget.textContent || row.left }
                    updateNote({ comparison: { ...note.comparison, rows: nextRows } })
                  }}
                  style={{ border: '1px solid #94a3b8', padding: '6px 8px' }}
                >
                  {row.left}
                </td>
                <td
                  contentEditable={editable}
                  suppressContentEditableWarning
                  onBlur={(e) => {
                    const nextRows = [...note.comparison.rows]
                    nextRows[rIdx] = { ...row, right: e.currentTarget.textContent || row.right }
                    updateNote({ comparison: { ...note.comparison, rows: nextRows } })
                  }}
                  style={{ border: '1px solid #94a3b8', padding: '6px 8px' }}
                >
                  {row.right}
                </td>
                {editable && (
                  <td style={{ border: '1px solid #94a3b8', padding: '4px', textAlign: 'center' }}>
                    <div style={{ display: 'inline-flex', gap: '3px' }}>
                      {miniActionBtn('↑', () =>
                        updateNote({ comparison: { ...note.comparison, rows: moveArrayItem(note.comparison.rows, rIdx, -1) } }),
                        { disabled: rIdx === 0, title: 'Move row up' },
                      )}
                      {miniActionBtn('↓', () =>
                        updateNote({ comparison: { ...note.comparison, rows: moveArrayItem(note.comparison.rows, rIdx, 1) } }),
                        { disabled: rIdx === note.comparison.rows.length - 1, title: 'Move row down' },
                      )}
                      {miniActionBtn('×', () =>
                        updateNote({
                          comparison: {
                            ...note.comparison,
                            rows: note.comparison.rows.filter((_, i) => i !== rIdx),
                          },
                        }),
                        { danger: true, title: 'Delete row' },
                      )}
                    </div>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    )
  }

  const paperStyles = getPaperSurfaceStyles(note.pageSetup)

  const floatingImages = note.floatingImages || []

  const updateFloatingImage = (imgId: string, patch: Partial<FloatingImage>) => {
    updateNote({
      floatingImages: floatingImages.map((img) => (img.id === imgId ? { ...img, ...patch } : img)),
    })
  }

  const removeFloatingImage = (imgId: string) => {
    updateNote({
      floatingImages: floatingImages.filter((img) => img.id !== imgId),
    })
  }

  const handlePointerMoveOnPage = (e: React.PointerEvent<HTMLElement>) => {
    if (!activeImageAction || !editable) return
    const dx = e.clientX - activeImageAction.startX
    const dy = e.clientY - activeImageAction.startY
    if (activeImageAction.mode === "move") {
      updateFloatingImage(activeImageAction.id, {
        x: Math.max(0, Math.round(activeImageAction.origX + dx)),
        y: Math.max(0, Math.round(activeImageAction.origY + dy)),
      })
    } else {
      updateFloatingImage(activeImageAction.id, {
        width: Math.max(80, Math.min(760, Math.round(activeImageAction.origWidth + dx))),
      })
    }
  }

  const handlePasteOnPage = (e: React.ClipboardEvent<HTMLElement>) => {
    if (!editable) return
    const items = e.clipboardData?.items
    if (!items) return
    for (let i = 0; i < items.length; i++) {
      const item = items[i]
      if (item.type.startsWith("image/")) {
        const file = item.getAsFile()
        if (!file) continue
        e.preventDefault()
        const reader = new FileReader()
        reader.onload = () => {
          const src = typeof reader.result === "string" ? reader.result : ""
          if (!src) return
          updateNote({
            floatingImages: [
              ...floatingImages,
              {
                id: "img-" + Date.now(),
                src,
                x: 80,
                y: 140,
                width: 260,
              },
            ],
          })
        }
        reader.readAsDataURL(file)
        break
      }
    }
  }

  return (
    <article
      aria-label={`Study sheet: ${note.title}`}
      onPointerMove={handlePointerMoveOnPage}
      onPointerUp={() => setActiveImageAction(null)}
      onPointerLeave={() => setActiveImageAction(null)}
      onPaste={handlePasteOnPage}
      style={{
        ...paperStyles,
        position: "relative",
        overflow: "hidden",
        border: editable ? '2px solid #6366f1' : '1px solid #cbd5e1',
        borderRadius: '16px',
        color: '#1e293b',
        boxShadow: '0 10px 30px rgba(15, 23, 42, 0.06)',
        margin: '0 auto',
        lineHeight: 1.55,
        transition: 'max-width 0.2s ease, padding 0.2s ease',
      }}
    >
      {/* Title Banner */}
      <header style={{ textAlign: 'center', marginBottom: '22px' }}>
        <div
          style={{
            display: 'inline-block',
            borderBottom: '3px double #334155',
            paddingBottom: '6px',
            marginBottom: '10px',
          }}
        >
          <h2
            contentEditable={editable}
            suppressContentEditableWarning
            onBlur={(e) => {
              const raw = (e.currentTarget.textContent || '').replace(/✨/g, '').trim()
              if (raw) updateNote({ title: raw.toUpperCase() })
            }}
            style={{
              margin: 0,
              fontSize: '26px',
              fontWeight: 800,
              letterSpacing: '0.06em',
              color: '#0f172a',
              ...(editable ? editableOutline : {}),
            }}
          >
            ✨ {note.title} ✨
          </h2>
        </div>
        <p
          contentEditable={editable}
          suppressContentEditableWarning
          onBlur={(e) => updateNote({ subtitleQuote: e.currentTarget.textContent || '' })}
          style={{
            margin: '0 auto',
            maxWidth: '640px',
            fontStyle: 'italic',
            fontSize: '14px',
            color: '#475569',
            ...(editable ? editableOutline : {}),
          }}
        >
          {note.subtitleQuote}
        </p>
        {note.attachedSlides.length > 0 && (
          <div style={{ marginTop: '10px', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '12px', color: '#475569', fontWeight: 600 }}>📎 Linked Slides:</span>
            {note.attachedSlides.map((slideName) => (
              <button
                key={slideName}
                type="button"
                onClick={() => onOpenSlide?.(slideName)}
                title="View slide preview in Library"
                style={{
                  padding: '3px 10px',
                  borderRadius: '999px',
                  border: '1px solid #c7d2fe',
                  background: '#eef2ff',
                  color: '#4338ca',
                  fontSize: '12px',
                  fontWeight: 600,
                  cursor: onOpenSlide ? 'pointer' : 'default',
                }}
              >
                {slideName} ↗
              </button>
            ))}
          </div>
        )}
      </header>

      {/* If edited in the unified Google Docs Editor, render the saved document HTML directly */}
      {!editable && note.docHtml ? (
        <div
          style={{ lineHeight: 1.6, fontSize: '15px' }}
          dangerouslySetInnerHTML={{ __html: note.docHtml }}
        />
      ) : (
        <>
          {unifiedOrder.map((itemKey, idx) => renderUnifiedItem(itemKey, idx))}
        </>
      )}

      {/* Free-Floating Draggable & Resizable Images */}
      {floatingImages.map((img) => (
        <div
          key={img.id}
          onPointerDown={(e) => {
            if (!editable) return
            e.stopPropagation()
            setActiveImageAction({
              id: img.id,
              mode: "move",
              startX: e.clientX,
              startY: e.clientY,
              origX: img.x,
              origY: img.y,
              origWidth: img.width,
            })
          }}
          style={{
            position: "absolute",
            left: `${img.x}px`,
            top: `${img.y}px`,
            width: `${img.width}px`,
            zIndex: 15,
            borderRadius: "10px",
            border: editable ? "2px solid #6366f1" : "1px solid rgba(148, 163, 184, 0.35)",
            boxShadow: editable ? "0 8px 22px rgba(79, 70, 229, 0.22)" : "0 4px 14px rgba(15, 23, 42, 0.12)",
            background: "#ffffff",
            cursor: editable ? "grab" : "default",
            userSelect: "none",
          }}
        >
          <img
            src={img.src}
            alt={img.caption || "Inserted diagram"}
            draggable={false}
            style={{
              display: "block",
              width: "100%",
              height: "auto",
              borderRadius: "8px",
              pointerEvents: "none",
            }}
          />
          {editable && (
            <>
              <button
                type="button"
                aria-label="Remove image"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => removeFloatingImage(img.id)}
                style={{
                  position: "absolute",
                  top: "-10px",
                  right: "-10px",
                  width: "22px",
                  height: "22px",
                  borderRadius: "999px",
                  border: "none",
                  background: "#dc2626",
                  color: "#ffffff",
                  fontSize: "12px",
                  fontWeight: 800,
                  cursor: "pointer",
                  boxShadow: "0 2px 6px rgba(0,0,0,0.2)",
                }}
              >
                ×
              </button>
              <div
                title="Drag corner to resize"
                onPointerDown={(e) => {
                  e.stopPropagation()
                  setActiveImageAction({
                    id: img.id,
                    mode: "resize",
                    startX: e.clientX,
                    startY: e.clientY,
                    origX: img.x,
                    origY: img.y,
                    origWidth: img.width,
                  })
                }}
                style={{
                  position: "absolute",
                  bottom: "-6px",
                  right: "-6px",
                  width: "14px",
                  height: "14px",
                  borderRadius: "4px",
                  background: "#4f46e5",
                  border: "2px solid #ffffff",
                  cursor: "nwse-resize",
                  boxShadow: "0 1px 4px rgba(0,0,0,0.25)",
                }}
              />
            </>
          )}
        </div>
      ))}
    </article>
  )
}
