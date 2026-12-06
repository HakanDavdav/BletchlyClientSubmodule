import { resolveBackendUrl } from '../../utils/apiUrl'

// 2D Canvas avatar image cache (url -> { img, loaded, failed })
const avatarImageCache = new Map()

// Shared 2D & 3D standardized label canvas caches (single source of truth)
const standardNodeLabelCache = new Map()
const standardLinkLabelCache = new Map()
const MAX_LABEL_CACHE_ENTRIES = 1600

export function clearStandardLabelCaches() {
  standardNodeLabelCache.clear()
  standardLinkLabelCache.clear()
}

function setBoundedCache(map, key, value) {
  if (map.size >= MAX_LABEL_CACHE_ENTRIES) {
    const firstKey = map.keys().next().value
    if (firstKey !== undefined) map.delete(firstKey)
  }
  map.set(key, value)
}

function getCachedAvatarImage(url, onLoad) {
  if (!url) return null
  const resolved = resolveBackendUrl(url)
  if (!resolved) return null
  const existing = avatarImageCache.get(resolved)
  if (existing) return existing

  const entry = { img: null, loaded: false, failed: false }
  avatarImageCache.set(resolved, entry)

  if (typeof Image === 'undefined') return entry
  const img = new Image()
  img.crossOrigin = 'anonymous'
  img.onload = () => {
    entry.img = img
    entry.loaded = true
    onLoad?.()
  }
  img.onerror = () => {
    entry.failed = true
  }
  img.src = resolved
  return entry
}

function hashString(str) {
  let h = 2166136261
  const s = String(str || '')
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

function drawRoundedRectPath(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w * 0.5, h * 0.5)
  ctx.beginPath()
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, radius)
  } else {
    ctx.moveTo(x + radius, y)
    ctx.arcTo(x + w, y, x + w, y + h, radius)
    ctx.arcTo(x + w, y + h, x, y + h, radius)
    ctx.arcTo(x, y + h, x, y, radius)
    ctx.arcTo(x, y, x + w, y, radius)
    ctx.closePath()
  }
}

/**
 * Standardized Node Label Card Canvas (shared by BOTH 3D Three.js sprites and 2D Canvas).
 * Produces the exact 2x Retina glassmorphic card (dark/light theme, rounded border,
 * crisp title + uppercase themed subtitle) so 2D and 3D labels are 100% identical.
 */
export function getStandardNodeLabelCanvas({
  titleText,
  subtitleText,
  core,
  glow,
  isPersona = false,
  isDarkMode = true,
  lang = 'en',
}) {
  const safeTitle = String(titleText || '')
  const safeSubtitle = String(subtitleText || '').toUpperCase()
  const cacheKey = `${safeTitle}_${safeSubtitle}_${core}_${glow}_${isPersona}_${lang}_${isDarkMode ? 'dark' : 'light'}_v4`

  const cached = standardNodeLabelCache.get(cacheKey)
  if (cached) return cached

  const scale = 2
  const tempCanvas = document.createElement('canvas')
  const tempCtx = tempCanvas.getContext('2d')
  tempCtx.font = '700 28px Inter, sans-serif'
  const titleWidth = tempCtx.measureText(safeTitle).width
  tempCtx.font = isDarkMode ? '600 18px Inter, sans-serif' : '700 18px Inter, sans-serif'
  const subtitleWidth = tempCtx.measureText(safeSubtitle).width
  const textWidth = Math.max(titleWidth, subtitleWidth)

  const padX = 36 * scale
  const cardW = Math.max(140 * scale, textWidth + padX)
  const cardH = 58 * scale

  const canvas = document.createElement('canvas')
  canvas.width = cardW + 16
  canvas.height = cardH + 16
  const ctx = canvas.getContext('2d')

  const ox = 8
  const oy = 8
  const centerX = canvas.width / 2

  if (isDarkMode) {
    ctx.fillStyle = isPersona ? 'rgba(8, 4, 20, 0.94)' : 'rgba(10, 5, 20, 0.90)'
    drawRoundedRectPath(ctx, ox, oy, cardW, cardH, 8 * scale)
    ctx.fill()

    ctx.strokeStyle = core
    ctx.lineWidth = 1.6 * scale
    ctx.stroke()

    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'

    ctx.font = '700 28px Inter, sans-serif'
    ctx.fillStyle = '#ffffff'
    ctx.fillText(safeTitle, centerX, oy + 20 * scale)

    ctx.font = '600 18px Inter, sans-serif'
    ctx.fillStyle = glow
    ctx.globalAlpha = 0.9
    ctx.fillText(safeSubtitle, centerX, oy + 42 * scale)
    ctx.globalAlpha = 1.0
  } else {
    ctx.shadowColor = 'rgba(15, 23, 42, 0.12)'
    ctx.shadowBlur = 10 * scale
    ctx.shadowOffsetY = 3 * scale
    ctx.fillStyle = isPersona ? 'rgba(255, 255, 255, 0.98)' : 'rgba(255, 255, 255, 0.94)'
    drawRoundedRectPath(ctx, ox, oy, cardW, cardH, 8 * scale)
    ctx.fill()
    ctx.shadowColor = 'transparent'

    ctx.strokeStyle = core
    ctx.lineWidth = 1.8 * scale
    ctx.stroke()

    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'

    ctx.font = '700 28px Inter, sans-serif'
    ctx.fillStyle = '#0f172a'
    ctx.fillText(safeTitle, centerX, oy + 20 * scale)

    ctx.font = '700 18px Inter, sans-serif'
    ctx.fillStyle = glow
    ctx.fillText(safeSubtitle, centerX, oy + 42 * scale)
  }

  const entry = {
    canvas,
    cardW: cardW / scale,
    cardH: cardH / scale,
  }
  setBoundedCache(standardNodeLabelCache, cacheKey, entry)
  return entry
}

/**
 * Standardized Link Label Pill Canvas (shared by BOTH 3D Three.js sprites and 2D Canvas).
 * Produces the exact 3D link pill styling (Reinterpretation uses the site theme accent gradient,
 * Recalled/Emphasized glowing accent gradient, and clean normal dark/light card) so 2D and 3D match pixel-for-pixel.
 */
export function getStandardLinkLabelCanvas({
  displayName,
  accent,
  isRecalled = false,
  isReinterpretation = false,
  isDarkMode = true,
}) {
  const safeName = String(displayName || '')
  const cacheKey = `${safeName}_${accent.base}_${isRecalled}_${isReinterpretation}_${isDarkMode ? 'dark' : 'light'}`

  const cached = standardLinkLabelCache.get(cacheKey)
  if (cached) return cached

  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  ctx.font = 'bold 44px Inter, sans-serif'
  const textWidth = ctx.measureText(safeName).width

  const rectWidth = Math.max(180, textWidth + 90)
  canvas.width = rectWidth + 24
  canvas.height = 96

  if (isDarkMode) {
    if (isReinterpretation) {
      ctx.shadowColor = accent.shadowDark
      ctx.shadowBlur = 24
      ctx.shadowOffsetY = 0
      const bgGrad = ctx.createLinearGradient(12, 12, rectWidth + 12, 84)
      bgGrad.addColorStop(0, accent.darkBgStart)
      bgGrad.addColorStop(1, accent.darkBgEnd)
      ctx.fillStyle = bgGrad
    } else if (isRecalled) {
      ctx.shadowColor = accent.shadowDark
      ctx.shadowBlur = 24
      ctx.shadowOffsetY = 0
      const bgGrad = ctx.createLinearGradient(12, 12, rectWidth + 12, 84)
      bgGrad.addColorStop(0, accent.darkBgStart)
      bgGrad.addColorStop(1, accent.darkBgEnd)
      ctx.fillStyle = bgGrad
    } else {
      ctx.fillStyle = 'rgba(10, 15, 25, 0.9)'
    }

    drawRoundedRectPath(ctx, 12, 12, rectWidth, 72, 18)
    ctx.fill()
    ctx.shadowColor = 'transparent'

    ctx.strokeStyle = isReinterpretation
      ? accent.activeCore
      : isRecalled
        ? accent.activeCore
        : accent.activeGlow
    ctx.lineWidth = isReinterpretation || isRecalled ? 4.5 : 3
    ctx.stroke()

    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = 'bold 44px Inter, sans-serif'
    ctx.fillStyle = isReinterpretation ? '#ffffff' : isRecalled ? '#ffffff' : accent.light
    ctx.fillText(safeName, canvas.width / 2, 48)
  } else {
    if (isReinterpretation) {
      ctx.shadowColor = accent.shadowLight
      ctx.shadowBlur = 22
      ctx.shadowOffsetY = 4
      const bgGrad = ctx.createLinearGradient(12, 12, rectWidth + 12, 84)
      bgGrad.addColorStop(0, accent.lightBgStart)
      bgGrad.addColorStop(1, accent.lightBgEnd)
      ctx.fillStyle = bgGrad
      drawRoundedRectPath(ctx, 12, 12, rectWidth, 72, 18)
      ctx.fill()
      ctx.shadowColor = 'transparent'
      ctx.strokeStyle = accent.activeBorder
      ctx.lineWidth = 4.5
      ctx.stroke()
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.font = 'bold 44px Inter, sans-serif'
      ctx.fillStyle = '#ffffff'
      ctx.fillText(safeName, canvas.width / 2, 48)
    } else if (isRecalled) {
      ctx.shadowColor = accent.shadowLight
      ctx.shadowBlur = 22
      ctx.shadowOffsetY = 4
      const bgGrad = ctx.createLinearGradient(12, 12, rectWidth + 12, 84)
      bgGrad.addColorStop(0, accent.lightBgStart)
      bgGrad.addColorStop(1, accent.lightBgEnd)
      ctx.fillStyle = bgGrad
      drawRoundedRectPath(ctx, 12, 12, rectWidth, 72, 18)
      ctx.fill()
      ctx.shadowColor = 'transparent'
      ctx.strokeStyle = accent.activeBorder
      ctx.lineWidth = 4.5
      ctx.stroke()
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.font = 'bold 44px Inter, sans-serif'
      ctx.fillStyle = '#ffffff'
      ctx.fillText(safeName, canvas.width / 2, 48)
    } else {
      ctx.shadowColor = 'rgba(15, 23, 42, 0.08)'
      ctx.shadowBlur = 10
      ctx.shadowOffsetY = 2
      ctx.fillStyle = 'rgba(255, 255, 255, 0.95)'
      drawRoundedRectPath(ctx, 12, 12, rectWidth, 72, 18)
      ctx.fill()
      ctx.shadowColor = 'transparent'
      ctx.strokeStyle = 'rgba(203, 213, 225, 0.95)'
      ctx.lineWidth = 2.2
      ctx.stroke()
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.font = 'bold 42px Inter, sans-serif'
      ctx.fillStyle = '#475569'
      ctx.fillText(safeName, canvas.width / 2, 48)
    }
  }

  const entry = {
    canvas,
    width: canvas.width,
    height: canvas.height,
  }
  setBoundedCache(standardLinkLabelCache, cacheKey, entry)
  return entry
}

export function get2DNodeRadius(node, totalNodeCount = 0) {
  const isPersona =
    Boolean(node?.isRoot) ||
    node?.label === 'Persona' ||
    node?.label === 'TribePersona' ||
    (node?.label === 'Tribe' && Boolean(node?.isRoot))
  const isDense = totalNodeCount > 150
  const baseR = isPersona
    ? 19
    : node?.label === 'Core'
      ? 10.5
      : node?.label === 'HistoricalPersona' || node?.label === 'HistoricalTribePersona'
        ? isDense
          ? 9.5
          : 11
        : node?.label === 'HistoricalCore'
          ? isDense
            ? 8.5
            : 10.5
          : node?.label === 'Tribe'
            ? isDense
              ? 8.5
              : 10
            : isDense
              ? 7.5
              : node?.label === 'GeneralThought' || node?.label === 'Topic'
                ? 11
                : 9.5
  return node?.isActive ? Math.round(baseR * 1.3) : baseR
}

/**
 * Shared quadratic Bezier geometry for a 2D link so curve drawing, arrowhead,
 * link label placement, and pointer hit-testing align to the exact pixel.
 */
export function compute2DLinkGeometry(link) {
  const s = typeof link?.source === 'object' ? link.source : null
  const t = typeof link?.target === 'object' ? link.target : null
  if (!s || !t) return null

  const sx = s.x
  const sy = s.y
  const tx = t.x
  const ty = t.y
  if (
    !Number.isFinite(sx) ||
    !Number.isFinite(sy) ||
    !Number.isFinite(tx) ||
    !Number.isFinite(ty)
  ) {
    return null
  }

  const dx = tx - sx
  const dy = ty - sy
  const len = Math.hypot(dx, dy)
  if (len < 1) return null

  const nx = -dy / len
  const ny = dx / len

  const parallelCount = Number(link.parallelCount) || 1
  const parallelIndex = Number(link.parallelIndex) || 0

  let bow = 0
  if (parallelCount > 1) {
    const step = Math.min(len * 0.16, 28)
    bow = (parallelIndex - (parallelCount - 1) / 2) * step
  } else {
    const sign = hashString(link.id || link.name || `${s.id}-${t.id}`) % 2 === 0 ? 1 : -1
    bow = Math.min(len * 0.09, 18) * sign
  }

  const cx = (sx + tx) * 0.5 + nx * bow
  const cy = (sy + ty) * 0.5 + ny * bow

  const mx = 0.25 * sx + 0.5 * cx + 0.25 * tx
  const my = 0.25 * sy + 0.5 * cy + 0.25 * ty

  return { s, t, sx, sy, tx, ty, cx, cy, mx, my, len }
}

/**
 * Draws the 3 concentric Identity / Metamorphosis orb shells around the root node
 * before links and nodes are painted.
 */
export function draw2DIdentityRings(ctx, rootNode, globalScale, { isDarkMode, accent, hexToRgba }) {
  if (!rootNode || !Number.isFinite(rootNode.x) || !Number.isFinite(rootNode.y)) return

  const rx = rootNode.x
  const ry = rootNode.y
  const r1 = rootNode.innerBagRadius ?? rootNode.bagRadius ?? 128
  const r2 = rootNode.middleBagRadius ?? Math.round(r1 * 1.345)
  const r3 = rootNode.outerBagRadius ?? Math.max(Math.round(r1 * 1.735), r2 + 48)

  const invScale = 1 / Math.max(0.18, Math.min(3, globalScale || 1))
  const shells = [
    {
      radius: r3,
      fillAlpha: isDarkMode ? 0.032 : 0.025,
      strokeColor: accent.rootGlow,
      strokeAlpha: isDarkMode ? 0.3 : 0.26,
      lineWidth: 1.05 * invScale,
      dash: [5 * invScale, 6 * invScale],
    },
    {
      radius: r2,
      fillAlpha: isDarkMode ? 0.045 : 0.035,
      strokeColor: accent.base,
      strokeAlpha: isDarkMode ? 0.4 : 0.32,
      lineWidth: 1.15 * invScale,
      dash: [7 * invScale, 5 * invScale],
    },
    {
      radius: r1,
      fillAlpha: isDarkMode ? 0.075 : 0.055,
      strokeColor: accent.activeCore,
      strokeAlpha: isDarkMode ? 0.56 : 0.46,
      lineWidth: 1.45 * invScale,
      dash: [],
    },
  ]

  ctx.save()
  for (const shell of shells) {
    const grad = ctx.createRadialGradient(rx, ry, shell.radius * 0.15, rx, ry, shell.radius)
    grad.addColorStop(0, hexToRgba(shell.strokeColor, shell.fillAlpha * 0.4))
    grad.addColorStop(1, hexToRgba(shell.strokeColor, shell.fillAlpha))

    ctx.beginPath()
    ctx.arc(rx, ry, shell.radius, 0, Math.PI * 2)
    ctx.fillStyle = grad
    ctx.fill()

    ctx.setLineDash(shell.dash)
    ctx.lineWidth = shell.lineWidth
    ctx.strokeStyle = hexToRgba(shell.strokeColor, shell.strokeAlpha)
    ctx.stroke()
  }
  ctx.setLineDash([])
  ctx.restore()
}

function resolve2DLinkStyle(link, { isDarkMode, accent, combinedSynapseWeight }) {
  const isReinterpretation = Boolean(
    link?.relType === 'REINTERPRETATION_OF' ||
      link?.name === 'REINTERPRETATION_OF' ||
      link?.type === 'REINTERPRETATION_OF'
  )
  const isRecalled = Boolean(
    link?.isRecalled || (link?.source?.isActive && link?.target?.isActive)
  )
  const rawAff = typeof link?.affinity === 'number' ? link.affinity : 0.0
  const absAff = Math.min(1.0, Math.max(0.0, Math.abs(rawAff)))
  const rawStrength = typeof link?.strength === 'number' ? link.strength : 1.0
  const weight = combinedSynapseWeight(absAff, rawStrength)

  let haloColor, trackColor
  if (isReinterpretation) {
    haloColor = accent.activeGlow
    trackColor = isDarkMode ? accent.activeCore : accent.deepMid
  } else if (isRecalled || absAff > 0.15) {
    haloColor = accent.activeGlow
    trackColor = isDarkMode ? accent.activeCore : accent.deepMid
  } else {
    haloColor = accent.activeGlow
    trackColor = isDarkMode ? accent.trackDark : accent.trackLight
  }

  return { isReinterpretation, isRecalled, weight, haloColor, trackColor }
}

/**
 * Draws an organic curved link with adaptive density clarity.
 */
export function draw2DLink(link, ctx, globalScale, options) {
  const geom = compute2DLinkGeometry(link)
  if (!geom) return

  const {
    isDarkMode,
    accent,
    hexToRgba,
    combinedSynapseWeight,
    hoveredLink,
    selectedLink,
    focusedNodeId,
    focusedNodeIds,
    totalLinkCount = 0,
    totalNodeCount = 0,
  } = options

  const isHovered = link === hoveredLink
  const isSelected = link === selectedLink
  const focusSet =
    focusedNodeIds instanceof Set
      ? focusedNodeIds
      : focusedNodeId != null
        ? new Set([focusedNodeId])
        : null
  const hasFocus = Boolean(focusSet && focusSet.size > 0)
  const touchesFocused = Boolean(
    hasFocus && (focusSet.has(geom.s.id) || focusSet.has(geom.t.id))
  )
  const isHighlighted = isHovered || isSelected || touchesFocused
  const isDense = totalLinkCount > 120
  const isCoreOrStructural = Boolean(link.isCoreLink || link.isLayer2Link)

  const { isReinterpretation, isRecalled, weight, haloColor, trackColor } = resolve2DLinkStyle(
    link,
    { isDarkMode, accent, combinedSynapseWeight }
  )

  const scale = globalScale || 1
  const scaleFactor = Math.max(0.45, Math.min(2.2, scale))
  const boost = isHovered || isSelected ? 1.65 : touchesFocused ? 1.4 : 1

  const dimUnrelatedNodeFocus = Boolean(
    hasFocus && !touchesFocused && !isHovered && !isSelected && isDense
  )
  // Relationship odağı: seçili bağ dışındaki tüm bağlar çevreyle birlikte karartılır.
  const dimUnrelatedLinkFocus = Boolean(
    selectedLink && !isSelected && !isHovered && (isDense || totalNodeCount > 55)
  )
  const dimUnrelated = dimUnrelatedNodeFocus || dimUnrelatedLinkFocus
  const denseOverview =
    isDense && !isHighlighted && !isRecalled && !isReinterpretation && !isCoreOrStructural

  const trackWidth =
    ((isRecalled
      ? 1.9
      : isReinterpretation
        ? (0.85 + weight * 1.35) * 1.6
        : denseOverview
          ? 0.55 + weight * 0.55
          : 0.85 + weight * 1.35) *
      boost) /
    Math.sqrt(scaleFactor)

  const trackAlpha = isHighlighted
    ? 0.95
    : dimUnrelated
      ? isDarkMode
        ? 0.045
        : 0.055
      : isReinterpretation
        ? 0.88
        : isRecalled
          ? 0.92
          : denseOverview
            ? (isDarkMode ? 0.11 : 0.12) + weight * (isDarkMode ? 0.14 : 0.12)
            : (isDarkMode ? 0.34 : 0.3) + weight * 0.54

  ctx.save()
  ctx.lineCap = 'round'

  const drawHalo = !denseOverview && !dimUnrelated
  if (drawHalo) {
    const haloWidth =
      ((isRecalled
        ? 4.8
        : isReinterpretation
          ? (2.1 + weight * 3.0) * 1.35
          : 2.1 + weight * 3.0) *
        boost) /
      Math.sqrt(scaleFactor)
    const haloAlpha = isHighlighted
      ? isDarkMode
        ? 0.55
        : 0.42
      : isReinterpretation
        ? isDarkMode
          ? 0.34
          : 0.28
        : isRecalled
          ? isDarkMode
            ? 0.45
            : 0.35
          : (isDarkMode ? 0.08 : 0.07) + weight * (isDarkMode ? 0.24 : 0.18)

    ctx.beginPath()
    ctx.moveTo(geom.sx, geom.sy)
    ctx.quadraticCurveTo(geom.cx, geom.cy, geom.tx, geom.ty)
    ctx.strokeStyle = hexToRgba(haloColor, haloAlpha)
    ctx.lineWidth = haloWidth
    ctx.stroke()
  }

  ctx.beginPath()
  ctx.moveTo(geom.sx, geom.sy)
  ctx.quadraticCurveTo(geom.cx, geom.cy, geom.tx, geom.ty)
  ctx.strokeStyle = hexToRgba(trackColor, trackAlpha)
  ctx.lineWidth = trackWidth
  ctx.stroke()

  const drawArrow = !dimUnrelated && (!denseOverview || scale >= 0.72)
  if (drawArrow) {
    const targetR = get2DNodeRadius(geom.t, totalNodeCount)
    const tanX = geom.tx - geom.cx
    const tanY = geom.ty - geom.cy
    const tanLen = Math.hypot(tanX, tanY)
    if (tanLen > 1 && geom.len > targetR + 12) {
      const ux = tanX / tanLen
      const uy = tanY / tanLen
      const tipX = geom.tx - ux * (targetR + 3.5)
      const tipY = geom.ty - uy * (targetR + 3.5)
      const arrowLen =
        Math.min(7.5, Math.max(4.2, 5.4 / Math.sqrt(scaleFactor))) * (isHighlighted ? 1.25 : 1)
      const arrowHalfW = arrowLen * 0.52

      ctx.beginPath()
      ctx.moveTo(tipX, tipY)
      ctx.lineTo(tipX - ux * arrowLen + uy * arrowHalfW, tipY - uy * arrowLen - ux * arrowHalfW)
      ctx.lineTo(tipX - ux * arrowLen - uy * arrowHalfW, tipY - uy * arrowLen + ux * arrowHalfW)
      ctx.closePath()
      ctx.fillStyle = hexToRgba(trackColor, Math.min(1, trackAlpha + 0.12))
      ctx.fill()
    }
  }

  ctx.restore()
}

export function paint2DLinkPointerArea(link, color, ctx, globalScale) {
  const geom = compute2DLinkGeometry(link)
  if (!geom) return
  ctx.save()
  ctx.beginPath()
  ctx.moveTo(geom.sx, geom.sy)
  ctx.quadraticCurveTo(geom.cx, geom.cy, geom.tx, geom.ty)
  ctx.strokeStyle = color
  ctx.lineWidth = Math.max(8, 12 / Math.max(0.35, globalScale || 1))
  ctx.stroke()
  ctx.restore()
}

/**
 * Draws a standardized 3D-identical node label card floating cleanly ABOVE the node.
 */
function draw2DStandardNodeCard(
  ctx,
  node,
  globalScale,
  {
    isDarkMode,
    getNeuronColor,
    getActiveNeuronColor,
    getNodeLabelText,
    totalNodeCount = 0,
    lang = 'en',
    emphasized = false,
  }
) {
  const isPersona =
    Boolean(node.isRoot) ||
    node.label === 'Persona' ||
    node.label === 'TribePersona' ||
    (node.label === 'Tribe' && Boolean(node.isRoot))
  const isActive = Boolean(node.isActive)
  const { core, glow } = isActive ? getActiveNeuronColor() : getNeuronColor(node.label, isPersona)
  const r = get2DNodeRadius(node, totalNodeCount)

  let titleText = node.name || node.label || ''
  if (titleText.length > 22) titleText = `${titleText.substring(0, 22)}...`
  const subtitleText = getNodeLabelText(node.label, isPersona, Boolean(node.isTribeContext))

  const { canvas } = getStandardNodeLabelCanvas({
    titleText,
    subtitleText,
    core,
    glow,
    isPersona,
    isDarkMode,
    lang,
  })

  const scale = globalScale || 1
  const minScaleClamp = emphasized ? 0.22 : totalNodeCount > 150 ? 0.52 : 0.36
  const inv = 1 / Math.max(minScaleClamp, Math.min(2.6, scale))
  const baseHeight = (isPersona ? 29 : emphasized ? 25.5 : 22) * inv
  const aspect = canvas.width / canvas.height
  const drawH = baseHeight
  const drawW = drawH * aspect
  const gap = (emphasized || isActive ? 5.5 : 4) * inv

  // Match 3D placement: card floats neatly ABOVE the node
  const dx = node.x - drawW * 0.5
  const dy = node.y - r - drawH - gap
  ctx.drawImage(canvas, dx, dy, drawW, drawH)
}

/**
 * Draws standardized 3D-identical link label pills AND elevated hovered/pinned/selected node cards
 * in onRenderFramePost so interactive labels pop cleanly above every node and edge.
 */
export function draw2DLinkLabels(ctx, links, globalScale, options) {
  const {
    hideLinkLabels,
    isDarkMode,
    accent,
    hoveredLink,
    selectedLink,
    hoveredNode,
    pinnedNode,
    selectedNode,
    focusedNodeId,
    focusedNodeIds,
    focusedNodes,
    linkFocusNodes,
    getNeuronColor,
    getActiveNeuronColor,
    getNodeLabelText,
    totalNodeCount = 0,
    lang = 'en',
  } = options

  const scale = globalScale || 1
  const isDense = (links?.length || 0) > 120
  // Relationship odaklıyken yalnızca seçili bağın etiketi ve uç düğüm kartları öne çıkar.
  const allowRegularLabels = !hideLinkLabels && !selectedLink
  const activeFocusIds =
    focusedNodeIds instanceof Set && focusedNodeIds.size > 0
      ? focusedNodeIds
      : focusedNodeId != null
        ? new Set([focusedNodeId])
        : new Set(
            [pinnedNode?.id, selectedNode?.id, hoveredNode?.id].filter((v) => v != null)
          )

  const drawSingleLabel = (link, mode) => {
    // mode: 'regular' | 'connected' | 'direct'
    const isDirect = mode === 'direct'
    const isConnected = mode === 'connected'
    const emphasized = isDirect || isConnected
    const rawName = link?.name || link?.relType
    if (!link || !rawName || (link.isCoreLink && !emphasized)) return
    const geom = compute2DLinkGeometry(link)
    if (!geom) return

    const isReinterpretation = Boolean(
      link.relType === 'REINTERPRETATION_OF' ||
        link.name === 'REINTERPRETATION_OF' ||
        link.type === 'REINTERPRETATION_OF'
    )
    const isRecalled = Boolean(
      link.isRecalled || (link.source?.isActive && link.target?.isActive)
    )
    const displayName = isReinterpretation ? 'Reinterpretation' : rawName

    const { canvas } = getStandardLinkLabelCanvas({
      displayName,
      accent,
      isRecalled: isRecalled || emphasized,
      isReinterpretation,
      isDarkMode,
    })

    const minScaleClamp = emphasized ? 0.24 : isDense ? 0.5 : 0.36
    const inv = 1 / Math.max(minScaleClamp, Math.min(2.4, scale))
    const drawH = (isDirect ? 21 : isConnected ? 18 : isRecalled ? 17.5 : 15) * inv
    const drawW = drawH * (canvas.width / canvas.height)

    ctx.drawImage(canvas, geom.mx - drawW * 0.5, geom.my - drawH * 0.5, drawW, drawH)
  }

  if (links && links.length > 0) {
    // 1. Regular link labels (when Link labels toggle is ON)
    if (allowRegularLabels) {
      for (let i = 0; i < links.length; i++) {
        const link = links[i]
        if (link === hoveredLink || link === selectedLink) continue
        if (activeFocusIds.size > 0) {
          const sId = typeof link.source === 'object' ? link.source?.id : link.source
          const tId = typeof link.target === 'object' ? link.target?.id : link.target
          if (activeFocusIds.has(sId) || activeFocusIds.has(tId)) continue
        }
        drawSingleLabel(link, 'regular')
      }
    }

    // 2. Relationship labels of ALL links connected to the hovered/pinned/selected node
    if (activeFocusIds.size > 0) {
      for (let i = 0; i < links.length; i++) {
        const link = links[i]
        if (link === hoveredLink || link === selectedLink) continue
        const sId = typeof link.source === 'object' ? link.source?.id : link.source
        const tId = typeof link.target === 'object' ? link.target?.id : link.target
        if (activeFocusIds.has(sId) || activeFocusIds.has(tId)) {
          drawSingleLabel(link, 'connected')
        }
      }
    }

    // 3. Directly selected / hovered link label
    if (selectedLink && selectedLink !== hoveredLink) {
      drawSingleLabel(selectedLink, 'direct')
    }
    if (hoveredLink) {
      drawSingleLabel(hoveredLink, 'direct')
    }
  }

  // 4. Standardized node cards for focused / pinned / selected / hovered nodes on top layer
  if (getNeuronColor && getActiveNeuronColor && getNodeLabelText) {
    const drawnTopIds = new Set()
    const topCandidates = [
      ...(Array.isArray(focusedNodes) ? focusedNodes : []),
      ...(Array.isArray(linkFocusNodes) ? linkFocusNodes : []),
      selectedNode,
      pinnedNode,
      hoveredNode,
    ]
    const topNodes = topCandidates.filter(
      (n) => n && Number.isFinite(n.x) && Number.isFinite(n.y)
    )
    for (const node of topNodes) {
      if (drawnTopIds.has(node.id)) continue
      drawnTopIds.add(node.id)
      draw2DStandardNodeCard(ctx, node, scale, {
        isDarkMode,
        getNeuronColor,
        getActiveNeuronColor,
        getNodeLabelText,
        totalNodeCount,
        lang,
        emphasized: true,
      })
    }
  }
}

/**
 * Draws a bioluminescent 2D node using the standardized 3D-identical label card when shown.
 */
export function draw2DNode(node, ctx, globalScale, options) {
  if (!node || !Number.isFinite(node.x) || !Number.isFinite(node.y)) return

  const {
    isDarkMode,
    accent,
    hideNodeLabels,
    selectedNodeId,
    pinnedNodeId,
    hoveredNodeId,
    hoveredNodeIds,
    focusedNodeId,
    focusedNodeIds,
    connectedNodeIds,
    linkFocusNodeIds,
    totalNodeCount = 0,
    lang = 'en',
    getNeuronColor,
    getActiveNeuronColor,
    getNodeLabelText,
    hexToRgba,
    onAvatarLoaded,
  } = options

  const isPersona =
    Boolean(node.isRoot) ||
    node.label === 'Persona' ||
    node.label === 'TribePersona' ||
    (node.label === 'Tribe' && Boolean(node.isRoot))
  const isCore = Boolean(node.orbLayer === 1 && !isPersona)
  const isActive = Boolean(node.isActive)
  const isSelected = Boolean(selectedNodeId && node.id === selectedNodeId)
  const isPinned = Boolean(pinnedNodeId && node.id === pinnedNodeId)
  const isHovered = Boolean(
    (hoveredNodeIds instanceof Set && hoveredNodeIds.has(node.id)) ||
      (hoveredNodeId && node.id === hoveredNodeId)
  )
  const focusSet =
    focusedNodeIds instanceof Set
      ? focusedNodeIds
      : focusedNodeId != null
        ? new Set([focusedNodeId])
        : null
  const isClusterFocus = Boolean(focusSet && focusSet.has(node.id))
  const isLinkEndpoint = Boolean(linkFocusNodeIds && linkFocusNodeIds.has(node.id))
  const isTopFocus = isSelected || isPinned || isHovered || isClusterFocus || isLinkEndpoint
  const isNeighbor = Boolean(connectedNodeIds && connectedNodeIds.has(node.id))
  const hasFocus = Boolean(focusSet && focusSet.size > 0)
  const hasLinkFocus = Boolean(linkFocusNodeIds && linkFocusNodeIds.size > 0)
  const hasAnyFocus = hasFocus || hasLinkFocus
  const isDense = totalNodeCount > 55

  const { core, glow } = isActive ? getActiveNeuronColor() : getNeuronColor(node.label, isPersona)
  const r = get2DNodeRadius(node, totalNodeCount)
  const x = node.x
  const y = node.y

  ctx.save()

  if (isDense && hasAnyFocus && !isTopFocus && !isNeighbor && !isPersona) {
    ctx.globalAlpha = 0.26
  }

  // 1. Soft radial glow halo
  const scale = globalScale || 1
  const drawFullHalo = !isDense || isPersona || isCore || isActive || isTopFocus || isNeighbor || scale >= 0.55
  if (drawFullHalo) {
    const haloR = isActive || isTopFocus ? r * 3.1 : isPersona ? r * 2.7 : r * 2.25
    const haloGrad = ctx.createRadialGradient(x, y, r * 0.2, x, y, haloR)
    haloGrad.addColorStop(
      0,
      hexToRgba(
        core,
        isDarkMode
          ? isActive || isTopFocus
            ? 0.65
            : 0.42
          : isActive || isTopFocus
            ? 0.42
            : 0.25
      )
    )
    haloGrad.addColorStop(0.55, hexToRgba(glow, isDarkMode ? 0.2 : 0.12))
    haloGrad.addColorStop(1, hexToRgba(glow, 0))
    ctx.beginPath()
    ctx.arc(x, y, haloR, 0, Math.PI * 2)
    ctx.fillStyle = haloGrad
    ctx.fill()
  }

  // 2. Root Avatar (if available) or glossy bioluminescent pearl sphere
  const avatarEntry = isPersona && node.avatarUrl ? getCachedAvatarImage(node.avatarUrl, onAvatarLoaded) : null
  if (avatarEntry && avatarEntry.loaded && avatarEntry.img) {
    ctx.save()
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.closePath()
    ctx.clip()
    ctx.drawImage(avatarEntry.img, x - r, y - r, r * 2, r * 2)
    ctx.fillStyle = hexToRgba(core, isDarkMode ? 0.16 : 0.1)
    ctx.fillRect(x - r, y - r, r * 2, r * 2)
    ctx.restore()

    ctx.beginPath()
    ctx.arc(x, y, r + 1.1, 0, Math.PI * 2)
    ctx.strokeStyle = hexToRgba(glow, isDarkMode ? 0.9 : 0.72)
    ctx.lineWidth = 2.2
    ctx.stroke()
  } else if (isDense && !isPersona && !isCore && !isActive && !isTopFocus && scale < 0.5) {
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fillStyle = core
    ctx.fill()
    ctx.beginPath()
    ctx.arc(x - r * 0.25, y - r * 0.25, r * 0.3, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(255, 255, 255, 0.75)'
    ctx.fill()
  } else {
    const coreGrad = ctx.createRadialGradient(x - r * 0.28, y - r * 0.28, r * 0.06, x, y, r)
    coreGrad.addColorStop(0, '#ffffff')
    coreGrad.addColorStop(0.32, core)
    coreGrad.addColorStop(1, glow)

    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fillStyle = coreGrad
    ctx.fill()

    ctx.beginPath()
    ctx.arc(x - r * 0.28, y - r * 0.28, r * 0.26, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(255, 255, 255, 0.88)'
    ctx.fill()
  }

  // 3. Active / Pinned / Selected / Hovered ring
  if (isActive || isTopFocus) {
    ctx.beginPath()
    ctx.arc(x, y, r + 3.8, 0, Math.PI * 2)
    ctx.strokeStyle = isTopFocus ? (isDarkMode ? '#ffffff' : accent.base) : accent.activeCore
    ctx.lineWidth = isTopFocus ? 2.2 : 1.7
    ctx.stroke()
  }

  // 4. Standardized 3D-identical node label card (top-focus nodes render last in onRenderFramePost)
  if (!isTopFocus) {
    const showRegular = !hideNodeLabels
    const showNeighborOnFocus = isNeighbor && connectedNodeIds && connectedNodeIds.size <= 16
    if (showRegular || showNeighborOnFocus) {
      draw2DStandardNodeCard(ctx, node, scale, {
        isDarkMode,
        getNeuronColor,
        getActiveNeuronColor,
        getNodeLabelText,
        totalNodeCount,
        lang,
        emphasized: showNeighborOnFocus && hideNodeLabels,
      })
    }
  }

  ctx.restore()
}

export function paint2DNodePointerArea(node, color, ctx) {
  if (!node || !Number.isFinite(node.x) || !Number.isFinite(node.y)) return
  const r = Math.max(get2DNodeRadius(node) + 6, 14)
  ctx.beginPath()
  ctx.arc(node.x, node.y, r, 0, Math.PI * 2)
  ctx.fillStyle = color
  ctx.fill()
}
