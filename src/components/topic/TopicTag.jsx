// TopicTag, TopicTagList, TopicSelectorPills & TopicFilterDropdownContent
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { Search, X } from 'lucide-react'
import { TopicLabels, TopicColors, TopicEnumNames, parseTopicFlags } from '../../constants/enums'
import {
  TopicTypes as TopicTypeOptions,
  TOPIC_GROUPS,
  FEATURED_TOPICS,
  getRelatedTopics,
} from '../../constants/TopicTypes'
import { DropdownCaret, DropdownPanel } from '../common/Dropdown'
import { SearchClearButton } from '../common/SearchInput'
import useDevLog from '../../utils/useDevLog'

function normalizeSearch(str) {
  return (str || '')
    .toLocaleLowerCase('tr')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
}

function matchesTopicQuery(topic, localizedLabel, normQuery) {
  if (!normQuery) return true
  return (
    normalizeSearch(localizedLabel).includes(normQuery) ||
    normalizeSearch(topic.label).includes(normQuery) ||
    normalizeSearch(topic.enumName).includes(normQuery) ||
    normalizeSearch(topic.key).includes(normQuery)
  )
}

export function TopicTag({ topicType, size = 'sm', onClick, clickable = true }) {
  useDevLog('TopicTag', arguments[0] || {})
  const { t } = useTranslation()
  const navigate = useNavigate()
  const enumName = TopicEnumNames[topicType]
  const label = enumName ? t(`topics.${enumName}`) : (TopicLabels[topicType] || `${t('card.topic_prefix')}${topicType}`)
  const color = TopicColors[topicType] || '#64748B'

  const handleClick = (e) => {
    if (onClick) {
      onClick(e)
      return
    }
    if (clickable) {
      e.stopPropagation()
      const targetTopic = enumName || topicType
      navigate(`/explore?topic=${encodeURIComponent(targetTopic)}`)
    }
  }

  const isInteractive = Boolean(onClick || clickable)

  return (
    <span
      className={`topic-tag ${isInteractive ? 'topic-tag--clickable' : ''}`}
      style={{
        background: color + '20',
        color: color,
        fontSize: size === 'sm' ? '11px' : '13px',
        padding: size === 'sm' ? '2px 8px' : '3px 12px',
        cursor: isInteractive ? 'pointer' : 'default',
      }}
      onClick={isInteractive ? handleClick : undefined}
    >
      {label}
    </span>
  )
}

export function TopicTagList({ topicTypes, max = 5, clickable = true }) {
  useDevLog('TopicTagList', arguments[0] || {})
  if (!topicTypes || topicTypes.length === 0) return null

  const parsed = parseTopicFlags(topicTypes)
  const visible = parsed.slice(0, max)
  const rest = parsed.length - visible.length

  return (
    <div className="topic-tag-list">
      {visible.map((t) => (
        <TopicTag key={t} topicType={t} clickable={clickable} />
      ))}
      {rest > 0 && (
        <span className="badge" style={{ background: 'var(--color-surface-2)', color: 'var(--color-text-muted)' }}>
          +{rest}
        </span>
      )}
    </div>
  )
}

const SECTION_LABEL_STYLE = {
  fontSize: 11,
  fontWeight: 700,
  letterSpacing: '0.04em',
  textTransform: 'uppercase',
  color: 'var(--color-text-muted)',
  marginBottom: 6,
}

/**
 * Medium / Bluesky style Topic Picker:
 * - Instant search across all 150 topics (active locale + English key)
 * - Selected topics pinned on top
 * - Dynamic "Related topics" suggestions based on current selections
 * - Curated starter set (~18 popular topics) + expandable "Show all (150)" grouped by category
 */
export function TopicSelectorPills({
  selectedTopics = [],
  onToggle,
  disabled = false,
  gap = 8,
  style,
}) {
  const { t } = useTranslation()
  const [query, setQuery] = useState('')
  const [showAll, setShowAll] = useState(false)

  const selectedSet = useMemo(() => new Set(selectedTopics), [selectedTopics])

  const selectedItems = useMemo(() => {
    const byVal = new Map(TopicTypeOptions.map((item) => [item.value, item]))
    return selectedTopics.map((v) => byVal.get(v)).filter(Boolean)
  }, [selectedTopics])

  const relatedItems = useMemo(
    () => getRelatedTopics(selectedTopics, 8),
    [selectedTopics]
  )

  const relatedSet = useMemo(() => new Set(relatedItems.map((r) => r.value)), [relatedItems])

  const featuredUnselected = useMemo(
    () => FEATURED_TOPICS.filter((item) => !selectedSet.has(item.value) && !relatedSet.has(item.value)),
    [selectedSet, relatedSet]
  )

  const normQuery = useMemo(() => normalizeSearch(query), [query])

  const searchMatches = useMemo(() => {
    if (!normQuery) return []
    return TopicTypeOptions.filter((topic) => {
      const loc = t(`topics.${topic.key}`, topic.label)
      return matchesTopicQuery(topic, loc, normQuery)
    })
  }, [normQuery, t])

  const groupedTopics = useMemo(() => {
    return TOPIC_GROUPS.map((grp) => ({
      ...grp,
      items: TopicTypeOptions.filter((item) => item.group === grp.id),
    }))
  }, [])

  const renderPill = (topic, showRemoveIcon = false) => {
    const isSelected = selectedSet.has(topic.value)
    const color = TopicColors[topic.value]
    const selectedStyle =
      isSelected && color
        ? {
            background: color,
            color: '#fff',
            borderColor: color,
            boxShadow: `0 2px 8px ${color}40`,
          }
        : null
    return (
      <button
        key={topic.value}
        type="button"
        disabled={disabled}
        onClick={() => !disabled && onToggle?.(topic.value)}
        className={`topic-pill-selectable${isSelected ? ' topic-pill-selectable--selected' : ''}${disabled ? ' topic-pill-selectable--disabled' : ''}`}
        style={{
          ...(showRemoveIcon ? { display: 'inline-flex', alignItems: 'center', gap: 5 } : null),
          ...selectedStyle,
        }}
      >
        <span>{t(`topics.${topic.key}`, topic.label)}</span>
        {showRemoveIcon && !disabled && <X size={12} strokeWidth={2.5} aria-hidden="true" />}
      </button>
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, ...style }}>
      {/* Selected topics pinned at top */}
      {selectedItems.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap }}>
          {selectedItems.map((topic) => renderPill(topic, true))}
        </div>
      )}

      {/* Instant search box */}
      <div style={{ position: 'relative' }}>
        <Search
          size={14}
          aria-hidden="true"
          style={{
            position: 'absolute',
            left: 11,
            top: '50%',
            transform: 'translateY(-50%)',
            color: 'var(--color-text-muted)',
            pointerEvents: 'none',
          }}
        />
        <input
          type="text"
          className="input"
          disabled={disabled}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('topic_picker.search_placeholder', { count: TopicTypeOptions.length })}
          style={{
            width: '100%',
            paddingLeft: 32,
            paddingRight: 32,
            height: 36,
            fontSize: 13,
            borderRadius: 10,
          }}
        />
        {query && !disabled && (
          <SearchClearButton
            onClick={() => setQuery('')}
            label={t('common.clear', 'Clear')}
          />
        )}
      </div>

      {/* Search results mode */}
      {normQuery ? (
        searchMatches.length > 0 ? (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap, maxHeight: 260, overflowY: 'auto', paddingRight: 2 }}>
            {searchMatches.map((topic) => renderPill(topic))}
          </div>
        ) : (
          <div style={{ fontSize: 12.5, color: 'var(--color-text-muted)', padding: '6px 2px' }}>
            {t('topic_picker.no_results')}
          </div>
        )
      ) : (
        <>
          {/* Dynamic related suggestions */}
          {relatedItems.length > 0 && (
            <div>
              <div style={{ ...SECTION_LABEL_STYLE, color: 'var(--color-primary)' }}>
                {t('topic_picker.related')}
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap }}>
                {relatedItems.map((topic) => renderPill(topic))}
              </div>
            </div>
          )}

          {/* Starter examples OR full grouped catalog */}
          {!showAll ? (
            <div>
              <div style={SECTION_LABEL_STYLE}>{t('topic_picker.popular')}</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap }}>
                {featuredUnselected.map((topic) => renderPill(topic))}
              </div>
            </div>
          ) : (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 14,
                maxHeight: 360,
                overflowY: 'auto',
                paddingRight: 4,
              }}
            >
              {groupedTopics.map((grp) => (
                <div key={grp.id}>
                  <div style={SECTION_LABEL_STYLE}>
                    {t(grp.labelKey, grp.fallback)} ({grp.items.length})
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap }}>
                    {grp.items.map((topic) => renderPill(topic))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Show all / Show less toggle */}
          {!disabled && (
            <div>
              <button
                type="button"
                onClick={() => setShowAll((v) => !v)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '5px 12px',
                  borderRadius: 999,
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: 'pointer',
                  background: 'transparent',
                  color: 'var(--color-primary)',
                  border: '1px solid var(--color-border)',
                  transition: 'border-color 0.15s ease',
                }}
              >
                <span>
                  {showAll
                    ? t('topic_picker.show_less')
                    : t('topic_picker.show_all', { count: TopicTypeOptions.length })}
                </span>
                <DropdownCaret open={showAll} />
              </button>
            </div>
          )}
        </>
      )}
    </div>
  )
}

/**
 * Shared compact searchable topic picker for DropdownPanel surfaces
 * (TopBar, LeftPanel, ExplorePage, TribesPage).
 * Mirrors TopicSelectorPills structure: pinned Selected pills (with remove ×),
 * instant search, dynamic "Related topics", "Popular topics", and expandable
 * grouped "Show all (158) ▼" catalog.
 */
export function TopicFilterDropdownContent({
  selectedValue = null,
  selectedValues = null,
  onSelect,
  onClearAll,
  allLabel,
  roleItem,
}) {
  const { t } = useTranslation()
  const [query, setQuery] = useState('')
  const [showAll, setShowAll] = useState(false)

  const isMulti = Array.isArray(selectedValues)
  const activeList = useMemo(() => {
    if (isMulti) return selectedValues
    if (selectedValue == null || selectedValue === '') return []
    const parsed = typeof selectedValue === 'number' ? selectedValue : Number(selectedValue)
    return Number.isFinite(parsed) ? [parsed] : []
  }, [isMulti, selectedValues, selectedValue])
  const activeSet = useMemo(() => new Set(activeList), [activeList])
  const normQuery = useMemo(() => normalizeSearch(query), [query])

  const selectedItems = useMemo(() => {
    const byVal = new Map(TopicTypeOptions.map((item) => [item.value, item]))
    return activeList.map((v) => byVal.get(v)).filter(Boolean)
  }, [activeList])

  const relatedItems = useMemo(
    () => getRelatedTopics(activeList, 8).filter((item) => !activeSet.has(item.value)),
    [activeList, activeSet]
  )

  const relatedSet = useMemo(() => new Set(relatedItems.map((r) => r.value)), [relatedItems])

  const popularUnselected = useMemo(
    () => FEATURED_TOPICS.filter((item) => !activeSet.has(item.value) && !relatedSet.has(item.value)),
    [activeSet, relatedSet]
  )

  const searchMatches = useMemo(() => {
    if (!normQuery) return []
    return TopicTypeOptions.filter((topic) => {
      const loc = t(`topics.${topic.key}`, topic.label)
      return matchesTopicQuery(topic, loc, normQuery)
    })
  }, [normQuery, t])

  const groupedTopics = useMemo(
    () =>
      TOPIC_GROUPS.map((grp) => ({
        ...grp,
        items: TopicTypeOptions.filter((item) => item.group === grp.id),
      })),
    []
  )

  const renderAllBtn = () => {
    if (!onClearAll) return null
    const isAllActive = activeList.length === 0
    return (
      <button
        type="button"
        role={roleItem}
        onClick={onClearAll}
        style={{
          padding: '5px 12px',
          borderRadius: 20,
          fontSize: 12.5,
          fontWeight: isAllActive ? 600 : 500,
          cursor: 'pointer',
          background: isAllActive ? 'var(--color-primary)' : 'transparent',
          color: isAllActive ? '#fff' : 'var(--color-text-secondary)',
          border: `1px solid ${isAllActive ? 'var(--color-primary)' : 'var(--color-border)'}`,
          transition: 'all 0.15s',
        }}
      >
        {allLabel || t('sort.all_topics')}
      </button>
    )
  }

  const renderTopicBtn = (topic, showRemoveIcon = false) => {
    const color = TopicColors[topic.value] || 'var(--color-primary)'
    const isSelected = activeSet.has(topic.value)
    const handleClick = () => {
      if (showRemoveIcon && !isMulti && onClearAll) {
        onClearAll()
        return
      }
      onSelect?.(topic)
    }
    return (
      <button
        key={topic.value}
        type="button"
        role={roleItem}
        onClick={handleClick}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: showRemoveIcon ? 5 : 0,
          padding: '5px 12px',
          borderRadius: 20,
          fontSize: 12.5,
          fontWeight: isSelected ? 600 : 500,
          cursor: 'pointer',
          background: isSelected ? color : `${color}18`,
          color: isSelected ? '#fff' : color,
          border: `1px solid ${isSelected ? color : `${color}55`}`,
          boxShadow: isSelected ? `0 2px 8px ${color}40` : undefined,
          transition: 'all 0.15s',
        }}
      >
        <span>{t(`topics.${topic.key || topic.enumName?.toLowerCase()}`, topic.label)}</span>
        {showRemoveIcon && <X size={12} strokeWidth={2.5} aria-hidden="true" />}
      </button>
    )
  }

  return (
    <div
      style={{ display: 'flex', flexDirection: 'column', gap: 10, width: '100%' }}
      onClick={(e) => e.stopPropagation()}
    >
      {/* Selected topics pinned at top (mirroring TopicSelectorPills) */}
      {selectedItems.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
          {renderAllBtn()}
          {selectedItems.map((topic) => renderTopicBtn(topic, true))}
        </div>
      )}

      {/* Search bar */}
      <div style={{ position: 'relative' }}>
        <Search
          size={13}
          aria-hidden="true"
          style={{
            position: 'absolute',
            left: 10,
            top: '50%',
            transform: 'translateY(-50%)',
            color: 'var(--color-text-muted)',
            pointerEvents: 'none',
          }}
        />
        <input
          type="text"
          className="input"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('topic_picker.search_placeholder', { count: TopicTypeOptions.length })}
          style={{
            width: '100%',
            paddingLeft: 30,
            paddingRight: 30,
            height: 32,
            fontSize: 12.5,
            borderRadius: 8,
          }}
        />
        {query && (
          <SearchClearButton
            onClick={() => setQuery('')}
            label={t('common.clear', 'Clear')}
            size={13}
          />
        )}
      </div>

      {normQuery ? (
        searchMatches.length > 0 ? (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, maxHeight: 240, overflowY: 'auto' }}>
            {searchMatches.map((topic) => renderTopicBtn(topic))}
          </div>
        ) : (
          <div style={{ fontSize: 12, color: 'var(--color-text-muted)', padding: '4px 2px' }}>
            {t('topic_picker.no_results')}
          </div>
        )
      ) : (
        <>
          {/* Dynamic related suggestions */}
          {relatedItems.length > 0 && (
            <div>
              <div style={{ ...SECTION_LABEL_STYLE, fontSize: 10.5, color: 'var(--color-primary)' }}>
                {t('topic_picker.related')}
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {relatedItems.map((topic) => renderTopicBtn(topic))}
              </div>
            </div>
          )}

          {/* Popular starter topics OR full grouped catalog */}
          {!showAll ? (
            <div>
              <div style={{ ...SECTION_LABEL_STYLE, fontSize: 10.5 }}>
                {t('topic_picker.popular')}
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {selectedItems.length === 0 && renderAllBtn()}
                {popularUnselected.map((topic) => renderTopicBtn(topic))}
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxHeight: 280, overflowY: 'auto', paddingRight: 2 }}>
              {selectedItems.length === 0 && onClearAll && (
                <div>{renderAllBtn()}</div>
              )}
              {groupedTopics.map((grp) => (
                <div key={grp.id}>
                  <div style={{ ...SECTION_LABEL_STYLE, fontSize: 10.5, marginBottom: 4 }}>
                    {t(grp.labelKey, grp.fallback)} ({grp.items.length})
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {grp.items.map((topic) => renderTopicBtn(topic))}
                  </div>
                </div>
              ))}
            </div>
          )}

          <div>
            <button
              type="button"
              onClick={() => setShowAll((v) => !v)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '4px 10px',
                borderRadius: 999,
                fontSize: 11.5,
                fontWeight: 600,
                cursor: 'pointer',
                background: 'transparent',
                color: 'var(--color-primary)',
                border: '1px solid var(--color-border)',
              }}
            >
              <span>
                {showAll
                  ? t('topic_picker.show_less')
                  : t('topic_picker.show_all', { count: TopicTypeOptions.length })}
              </span>
              <DropdownCaret open={showAll} />
            </button>
          </div>
        </>
      )}
    </div>
  )
}

/**
 * Standalone "All (158) ▼" searchable topic dropdown trigger & panel.
 * Clamps horizontal offset on open so the panel never overflows viewport bounds.
 */
export function TopicBrowseDropdown({
  activeAreas = [],
  onToggle,
  onClear,
  allLabel,
  variant = 'chip',
  buttonStyle,
}) {
  const { t } = useTranslation()
  const [browseOpen, setBrowseOpen] = useState(false)
  const [panelLeftOffset, setPanelLeftOffset] = useState(0)
  const browseRef = useRef(null)
  const isDock = variant === 'dock'

  useEffect(() => {
    if (!browseOpen) return
    const onPointerDown = (e) => {
      if (browseRef.current?.contains(e.target)) return
      setBrowseOpen(false)
    }
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setBrowseOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [browseOpen])

  useLayoutEffect(() => {
    if (!browseOpen) return
    const computeOffset = () => {
      const el = browseRef.current
      if (!el) return
      const rect = el.getBoundingClientRect()
      const vw = window.innerWidth
      const margin = 16
      const panelW = Math.min(420, vw - margin * 2)
      const clampedScreenLeft = Math.max(margin, Math.min(rect.left, vw - margin - panelW))
      setPanelLeftOffset(Math.round(clampedScreenLeft - rect.left))
    }
    computeOffset()
    window.addEventListener('resize', computeOffset)
    return () => window.removeEventListener('resize', computeOffset)
  }, [browseOpen])

  return (
    <div ref={browseRef} style={{ position: 'relative', flexShrink: 0 }}>
      <button
        type="button"
        className={
          isDock
            ? `btn btn-sm btn-outline topic-browse-trigger--dock${browseOpen ? ' is-open' : ''}`
            : undefined
        }
        onClick={() => setBrowseOpen((v) => !v)}
        aria-expanded={browseOpen}
        style={
          isDock
            ? buttonStyle
            : {
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '5px 12px',
                borderRadius: 20,
                fontSize: 13,
                fontWeight: 600,
                cursor: 'pointer',
                background: browseOpen ? 'var(--color-primary-lighter)' : 'var(--color-surface)',
                color: 'var(--color-primary)',
                border: '1px solid var(--color-primary)',
                whiteSpace: 'nowrap',
                transition: 'all 0.15s',
                ...buttonStyle,
              }
        }
      >
        <Search size={isDock ? 14 : 12} aria-hidden="true" />
        <span>{t('topic_picker.browse_all', { count: TopicTypeOptions.length })}</span>
        <DropdownCaret open={browseOpen} />
      </button>

      <DropdownPanel
        open={browseOpen}
        style={{
          position: 'absolute',
          top: 'calc(100% + 8px)',
          left: panelLeftOffset,
          width: 'min(420px, calc(100vw - 32px))',
          maxHeight: 'min(480px, 70vh)',
          overflowY: 'auto',
          zIndex: 60,
          padding: 12,
        }}
      >
        <TopicFilterDropdownContent
          selectedValues={activeAreas}
          onSelect={(topic) => onToggle?.(topic)}
          onClearAll={() => {
            onClear?.()
            setBrowseOpen(false)
          }}
          allLabel={allLabel || t('tribes_page.all_areas')}
        />
      </DropdownPanel>
    </div>
  )
}

/**
 * Horizontal topic filter strip for ExplorePage & TribesPage:
 * Shows "All Areas", active selected topics + dynamic related topics + ~18 featured starters,
 * plus an optional "All (158) ▼" searchable dropdown for instant access to all topics.
 */
export function TopicAreasStrip({
  activeAreas = [],
  onToggle,
  onClear,
  allLabel,
  areasStripRef,
  areasArrows,
  updateAreasArrows,
  scrollAreas,
  showBrowseButton = true,
}) {
  const { t } = useTranslation()

  const stripTopics = useMemo(() => {
    const map = new Map()
    for (const val of activeAreas) {
      const found = TopicTypeOptions.find((x) => x.value === val)
      if (found) map.set(found.value, found)
    }
    for (const rel of getRelatedTopics(activeAreas, 6)) {
      map.set(rel.value, rel)
    }
    for (const feat of FEATURED_TOPICS) {
      map.set(feat.value, feat)
    }
    return Array.from(map.values())
  }, [activeAreas])

  useEffect(() => {
    if (updateAreasArrows) {
      const raf = requestAnimationFrame(updateAreasArrows)
      return () => cancelAnimationFrame(raf)
    }
  }, [stripTopics.length, updateAreasArrows])

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, position: 'relative' }}>
      {showBrowseButton && (
        <TopicBrowseDropdown
          activeAreas={activeAreas}
          onToggle={onToggle}
          onClear={onClear}
          allLabel={allLabel}
        />
      )}

      <div style={{ position: 'relative', flex: 1, minWidth: 0 }}>
        <div
          ref={areasStripRef}
          className="hscroll-strip tribes-areas-strip"
          onScroll={updateAreasArrows}
          style={{
            display: 'flex',
            flexWrap: 'nowrap',
            gap: 8,
            overflowX: 'auto',
          }}
        >
          <button
            type="button"
            onClick={onClear}
            style={{
              padding: '5px 14px',
              borderRadius: 20,
              fontSize: 13,
              fontWeight: 600,
              cursor: 'pointer',
              background: activeAreas.length === 0 ? 'var(--color-primary)' : 'transparent',
              color: activeAreas.length === 0 ? '#fff' : 'var(--color-text-secondary)',
              border: `1px solid ${activeAreas.length === 0 ? 'var(--color-primary)' : 'var(--color-border)'}`,
              transition: 'all 0.2s',
              flexShrink: 0,
            }}
          >
            {allLabel || t('tribes_page.all_areas')}
          </button>
          {stripTopics.map((topic) => {
            const color = TopicColors[topic.value] || 'var(--color-primary)'
            const isSelected = activeAreas.includes(topic.value)
            return (
              <button
                key={topic.value}
                data-topic-value={topic.value}
                type="button"
                onClick={() => onToggle?.(topic)}
                style={{
                  padding: '5px 14px',
                  borderRadius: 20,
                  fontSize: 13,
                  fontWeight: 500,
                  cursor: 'pointer',
                  background: isSelected ? color : `${color}18`,
                  color: isSelected ? '#fff' : color,
                  border: `1px solid ${isSelected ? color : `${color}55`}`,
                  transition: 'all 0.2s',
                  flexShrink: 0,
                }}
              >
                {t(`topics.${topic.key || topic.enumName?.toLowerCase()}`, topic.label)}
              </button>
            )
          })}
        </div>

        {areasArrows?.canLeft && (
          <>
            <span className="tribes-areas-fade tribes-areas-fade--left" aria-hidden="true" />
            <button
              type="button"
              className="tribes-areas-nav tribes-areas-nav--left"
              onClick={() => scrollAreas?.(-1)}
              aria-label={t('common.previous')}
            >
              <svg
                width="10"
                height="10"
                viewBox="0 0 10 10"
                aria-hidden="true"
                style={{ display: 'block', transform: 'rotate(90deg)' }}
              >
                <path d="M1 2.2 L9 2.2 L5 8 Z" fill="currentColor" />
              </svg>
            </button>
          </>
        )}
        {areasArrows?.canRight && (
          <>
            <span className="tribes-areas-fade tribes-areas-fade--right" aria-hidden="true" />
            <button
              type="button"
              className="tribes-areas-nav tribes-areas-nav--right"
              onClick={() => scrollAreas?.(1)}
              aria-label={t('common.next')}
            >
              <svg
                width="10"
                height="10"
                viewBox="0 0 10 10"
                aria-hidden="true"
                style={{ display: 'block', transform: 'rotate(-90deg)' }}
              >
                <path d="M1 2.2 L9 2.2 L5 8 Z" fill="currentColor" />
              </svg>
            </button>
          </>
        )}
      </div>
    </div>
  )
}

export default TopicTag
