import React, { useEffect, useState, useMemo, useRef, useCallback } from 'react'
import { useSearchParams, useNavigate, useLocation } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import useThemeStore from '../store/themeStore'
import { deriveAccentPalette } from '../utils/themeColor'
import ForceGraph3D from 'react-force-graph-3d'
import ForceGraph2D from 'react-force-graph-2d'
import * as THREE from 'three'
import {
  clearStandardLabelCaches,
  draw2DIdentityRings,
  draw2DLink,
  draw2DLinkLabels,
  draw2DNode,
  get2DNodeRadius,
  getStandardLinkLabelCanvas,
  getStandardNodeLabelCanvas,
  paint2DLinkPointerArea,
  paint2DNodePointerArea,
} from '../components/memory/memoryMap2DRenderer'
import { actorApi } from '../api/actorApi'
import { tribeApi } from '../api/tribeApi'
import { ArrowLeft, ArrowRight, Brain, Focus, Search, X, Tag, Lock, Unlock, Filter, Move, Type, BookOpen, CalendarFold, Zap } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import i18n from '../i18n'
import { getMemoryEmblems } from '../components/common/MemoryEmblems'
import MemoryTraitsDropdown from '../components/common/MemoryTraitsDropdown'
import { formatMultiplier } from '../components/common/MemoryTuningSlider'
import { formatDateTime } from '../utils/formatDate'
import { RotateCcwClock } from '../components/common/icons'
import ModalPortal from '../components/common/ModalPortal'
import { SearchClearButton } from '../components/common/SearchInput'
import MentionText from '../components/content/mention/MentionText'
import ActorMinimalCard from '../components/actor/ActorMinimalCard'
import TribeMinimalCard from '../components/tribe/TribeMinimalCard'
import { MentionTargetType } from '../constants/enums'
import { resolveBackendUrl } from '../utils/apiUrl'

function buildNodeMentions(node, resolvedEntities) {
  if (!node?.localIdMap || typeof node.localIdMap !== 'string') return []
  try {
    const parsed = JSON.parse(node.localIdMap)
    if (!parsed || typeof parsed !== 'object') return []
    const actors = resolvedEntities?.actor || {}
    const tribes = resolvedEntities?.tribe || {}
    const posts = resolvedEntities?.post || {}
    const entries = resolvedEntities?.entry || {}
    return Object.entries(parsed).map(([k, entry]) => {
      const localKey = Number(k)
      const rawType = entry?.Type ?? entry?.type
      const normalizedType = typeof rawType === 'string' ? rawType.toLowerCase() : rawType
      const id = String(entry?.Id ?? entry?.id ?? '').toLowerCase()
      if (normalizedType === 'tribe' || normalizedType === MentionTargetType.Tribe) {
        return { targetType: MentionTargetType.Tribe, localKey, tribe: tribes[id] || null }
      }
      if (normalizedType === 'content' || normalizedType === MentionTargetType.Content) {
        return {
          targetType: MentionTargetType.Content,
          localKey,
          post: posts[id] || null,
          entry: entries[id] || null,
        }
      }
      return { targetType: MentionTargetType.Actor, localKey, actor: actors[id] || null }
    })
  } catch {
    return []
  }
}

export function getNodeLabelText(label, isRoot = false, isTribeContext = false) {
  if (isRoot) {
    return isTribeContext
      ? i18n.t('memoryMap.labels.tribe_persona')
      : i18n.t('memoryMap.labels.persona')
  }
  if (label === 'HistoricalPersona' || label === 'HistoricalTribePersona') {
    return isTribeContext || label === 'HistoricalTribePersona'
      ? i18n.t('memoryMap.labels.historical_tribe_persona')
      : i18n.t('memoryMap.labels.historical_persona')
  }
  if (label === 'HistoricalCore') {
    return i18n.t('memoryMap.labels.historical_core')
  }
  if (label === 'Persona' || label === 'TribePersona') {
    return isTribeContext || label === 'TribePersona'
      ? i18n.t('memoryMap.labels.tribe_persona')
      : i18n.t('memoryMap.labels.persona')
  }
  if (label === 'Core') {
    return i18n.t('memoryMap.labels.core')
  }
  if (label === 'Tribe' && isTribeContext) {
    return i18n.t('memoryMap.labels.other_tribes')
  }
  if (label === 'Tribe') {
    return i18n.t('memoryMap.labels.tribe')
  }
  if (label === 'Actor' || label === 'User' || label === 'Bot') {
    return i18n.t('memoryMap.labels.actor')
  }
  if (
    label === 'GeneralThought' ||
    label === 'Topic' ||
    label === 'Concept' ||
    label === 'Thought'
  ) {
    return i18n.t('memoryMap.labels.general_thought')
  }
  return label || ''
}

// Ağ boyutuna (düğüm sayısı ve uzamsal yarıçap) ve ekran genişliğine göre en uygun taban kamera mesafesini hesapla
export function computeOptimalCameraDistance(nodes = [], isMobile = false) {
  const count = nodes?.length || 0
  // Yakın ve etkileyici görsel perspektif: mobilde ~850-980, masaüstünde ~580-720 birim taban
  const base = isMobile ? 820 : 560
  const countDistance = base + Math.sqrt(Math.max(1, count)) * (isMobile ? 50 : 35)

  let maxR = 0
  for (const n of nodes) {
    if (n.x != null && n.y != null && n.z != null) {
      const r = Math.hypot(n.x, n.y, n.z)
      if (r > maxR) maxR = r
    }
  }
  const spatialDistance =
    maxR > 0 ? Math.round(maxR * (isMobile ? 1.7 : 1.3) + (isMobile ? 140 : 100)) : 0

  const dist = Math.max(countDistance, spatialDistance)

  return Math.min(1800, Math.max(isMobile ? 800 : 550, Math.round(dist)))
}

// Nöron renk paleti — Koyu arka planda biyolüminesans tonlar
// (Persona/Merkez düğüm dinamik olarak tema rengine [Yeşil/Mavi] bağlanır)
const NEURON_COLORS = {
  Tribe: { core: '#c084fc', glow: '#a855f7' }, // Asil Mor (Topluluklar)
  Actor: { core: '#f97316', glow: '#ea580c' }, // Canlı Turuncu / Mercan (Diğer Kullanıcı & Botlar)
  GeneralThought: { core: '#facc15', glow: '#eab308' }, // Parlak Altın Sarısı (Düşünceler, Fikirler, Konular)
  Core: { core: '#f472b6', glow: '#db2777' }, // Pembe (Kimlik Çekirdeği / Persona bileşenleri)
  default: { core: '#e879f9', glow: '#d946ef' }, // Fuşya
}

// ─── Kimlik Torbası (Identity Bag) / 3 Katmanlı Metamorfoz Küreleri ──────────
// Kök (Persona/Tribe) ve Core/Historical düğümlerini versiyonlarına göre
// 3 eşmerkezli katmana ayıran küreler:
// Katman 1 (İç Çekirdek / Inner Core): En güncel versiyon (Persona kökü + güncel Core'lar)
// Katman 2 (Orta Metamorfoz / Mid Mantle): Yakın geçmiş versiyonların Core ve Historical düğümleri
// Katman 3 (Dış Metamorfoz / Genesis Shell): Erken geçmiş/köken versiyonlar (v1, v2...)
// Katman 0 (Dış Uzay / External): Tribe, Person, Thought kavramsal düğümleri
const BAG_RADIUS = 128 // Katman 1 (İç Çekirdek) taban yarıçapı
const BAG_RADIUS_MAX = 240 // Core sayısı arttıkça iç torbanın büyüyebileceği üst sınır
const BAG_RADIUS_CORE_STEP = 4 // Taban üstü her core düğümü için ek yarıçap
const BAG_RADIUS_FREE_CORES = 6 // Bu sayıya kadar core, taban yarıçapı kullanır
const CORE_ORBIT_RADIUS = 74 // Core düğümlerinin kök etrafındaki yörünge yarıçapı (taban)
const CORE_ORBIT_RATIO = CORE_ORBIT_RADIUS / BAG_RADIUS
const CORE_NODE_MARGIN = 22 // Core merkezinin iç torba yüzeyine bırakması gereken pay
const MIDDLE_BAG_RATIO = 1.345 // Katman 2 (Orta Metamorfoz) dengeli taban oranı (128 -> ~172)
const OUTER_BAG_RATIO = 1.735 // Katman 3 (Dış Metamorfoz/Genesis) dengeli taban oranı (128 -> ~222)
const HISTORICAL_NODE_MARGIN = 12 // Historical düğümlerinin torba yüzeyine bırakması gereken pay
const OUTER_ORBIT_MIN = 265 // Dış (kavramsal) düğümlerin küre yarıçapı (min)
const OUTER_ORBIT_STEP = 32 // Dış küre yarıçapı varyasyon adımı
const DUPLICATE_RIGID_DISTANCE = 30 // İkiz/üçüz düğümlerin bitişik durması için merkezler arası mesafe (30 birim)
const DUPLICATE_RIGID_DEFAULT_OFFSET = Object.freeze({ x: DUPLICATE_RIGID_DISTANCE, y: 6, z: 2 })

// Node aralığı (Space) modları: her basışta bir sonraki moda geçilir.
// Ölçekler fizik kuvvetlerine (bağ mesafesi + itme) uygulanır.
const SPACING_PRESETS = [
  { key: 'compact', label: 'Dar', linkScale: 0.72, chargeScale: 0.65, coreOrbitScale: 0.85, outerOrbitScale: 0.82 },
  { key: 'normal', label: 'Normal', linkScale: 1, chargeScale: 1, coreOrbitScale: 1, outerOrbitScale: 1 },
  { key: 'wide', label: 'Geniş', linkScale: 1.5, chargeScale: 1.55, coreOrbitScale: 1.25, outerOrbitScale: 1.28 },
  { key: 'xwide', label: 'Ekstra Geniş', linkScale: 2.3, chargeScale: 2.4, coreOrbitScale: 1.6, outerOrbitScale: 1.75 },
]

// Döngü sırası: önce "Otomatik", ardından 4 sabit mod.
const SPACING_OPTIONS = ['auto', ...SPACING_PRESETS.map((p) => p.key)]

// Otomatik aralık: node sayısına göre 4 moddan birini arka planda seç.
// Eşikler geniş tarafa çekildi; auto artık tipik haritalarda (<=350 node) xwide,
// orta yoğunlukta wide, yüksek yoğunlukta normal/compact seçer.
function autoSpacingKey(nodeCount) {
  if (nodeCount <= 350) return 'xwide'
  if (nodeCount <= 700) return 'wide'
  if (nodeCount <= 1200) return 'normal'
  return 'compact'
}

// Bağlantı etiketleri ilk girişte: düşük düğüm sayısında açık, yüksekte kapalı.
const LINK_LABEL_AUTO_HIDE_NODE_COUNT = 100

// ForceGraph2D / ForceGraph3D sabit erişim callback'leri (re-render'da referans değişimini önler)
const RETURN_REPLACE = () => 'replace'
const RETURN_EMPTY_STRING = () => ''

// Dış (Katman 0) düğümler için üst sınır yarıçapı:
// 3D'de hacim R^3 ölçeklenirken 2D'de alan R^2 ölçeklenir; 600+ düğümlü 2D ağlarda
// düğümlerin dış çepere yığılmaması için alana orantılı geniş halka yarıçapı verilir.
function computeOuterOrbitMax(l0Min, outerCount, is2D = false) {
  const n = Math.max(1, outerCount || 0)
  if (!is2D) {
    return l0Min + Math.max(160, Math.sqrt(n) * 26)
  }
  const innerR = l0Min + 24
  return Math.max(l0Min + 180, Math.round(Math.sqrt(innerR * innerR + n * 3200)))
}

// Seçili ayarı (auto veya sabit mod) somut bir ön ayara çöz.
function resolveSpacingPreset(setting, nodeCount) {
  const key = setting === 'auto' ? autoSpacingKey(nodeCount) : setting
  return SPACING_PRESETS.find((p) => p.key === key) || SPACING_PRESETS[1]
}

// Katman 1 (İç Çekirdek) yarıçapı
function computeBagRadius(coreCount = 0) {
  const extra = Math.max(0, coreCount - BAG_RADIUS_FREE_CORES)
  return Math.min(BAG_RADIUS_MAX, BAG_RADIUS + extra * BAG_RADIUS_CORE_STEP)
}

// Çekirdek yörünge yarıçapı
function computeCoreOrbitRadius(bagRadius) {
  return Math.round(bagRadius * CORE_ORBIT_RATIO)
}

// Katman 2 (Orta Metamorfoz Torbası) yarıçapı — İç orb ile dengeli ara katman (~172)
function computeMiddleBagRadius(innerBagRadius, layer2Count = 0) {
  const extra = Math.min(48, Math.max(0, layer2Count - 6) * 2.5)
  const base = Math.round(innerBagRadius * MIDDLE_BAG_RATIO)
  return Math.min(380, Math.round(base + extra))
}

// Katman 3 (Dış Metamorfoz / Genesis Torbası) yarıçapı — Orta orbdan daima dengeli mesafede (en az 48 pay) (~222)
function computeOuterBagRadius(innerBagRadius, middleBagRadius, layer3Count = 0) {
  const midRadius = middleBagRadius || computeMiddleBagRadius(innerBagRadius)
  const extra = Math.min(64, Math.max(0, layer3Count - 6) * 3.5)
  const base = Math.round(innerBagRadius * OUTER_BAG_RATIO)
  const minFromMiddle = midRadius + 48
  return Math.min(520, Math.round(Math.max(base, minFromMiddle) + extra))
}

// Dış (kavramsal) düğümlerin en dış torbanın da dışında kalması için minimum yarıçap
function computeOuterOrbitMin(outerBagRadius, orbScale = 1) {
  return Math.max(265 * orbScale, outerBagRadius + 40)
}

// Katman sayılarına ve seçili aralık moduna göre 3 katmanlı orb yarıçaplarını üret.
// İç/orta katman coreOrbitScale, dış katman outerOrbitScale ile büyür; böylece
// "Ekstra Geniş" seçildiğinde sadece fizik kuvvetleri değil orbun kendisi de genişler.
function computeOrbRadii(layer1Count, layer2Count, layer3Count, preset = SPACING_PRESETS[1]) {
  const coreScale = preset?.coreOrbitScale ?? 1
  const outerScale = preset?.outerOrbitScale ?? 1

  const innerBase = computeBagRadius(layer1Count)
  const middleBase = computeMiddleBagRadius(innerBase, layer2Count)
  const outerBase = computeOuterBagRadius(innerBase, middleBase, layer3Count)

  const innerBagRadius = Math.round(innerBase * coreScale)
  const middleBagRadius = Math.max(innerBagRadius + 36, Math.round(middleBase * coreScale))
  const outerBagRadius = Math.max(middleBagRadius + 48, Math.round(outerBase * outerScale))

  const coreOrbitRadius = computeCoreOrbitRadius(innerBagRadius)
  const layer2OrbitRadius = Math.round((innerBagRadius + middleBagRadius) / 2)
  const layer3OrbitRadius = Math.round((middleBagRadius + outerBagRadius) / 2)
  const outerOrbitMin = computeOuterOrbitMin(outerBagRadius, outerScale)

  return {
    innerBagRadius,
    middleBagRadius,
    outerBagRadius,
    coreOrbitRadius,
    layer2OrbitRadius,
    layer3OrbitRadius,
    outerOrbitMin,
  }
}

// Kabuk içinde düğümleri tek bir yarıçapa değil, kabuk kalınlığına dağıtmak için
// deterministik altın oran dizilimi (0..1 arası).
const SHELL_SPREAD_GOLDEN = 0.6180339887498949
function orbShellSpreadFraction(index, offset = 0) {
  const value = (index + 1) * SHELL_SPREAD_GOLDEN + offset
  return value - Math.floor(value)
}

// Mevcut düğümlere orb yarıçaplarını uygula ve varsa 3D küre görsellerini ölçekle.
function applyOrbRadii(nodes, preset = SPACING_PRESETS[1], is2D = false) {
  if (!nodes || nodes.length === 0) return null
  const root = nodes.find((n) => n.isRoot)
  if (!root) return null

  const layer1Count = nodes.filter((n) => n.orbLayer === 1 && !n.isRoot).length
  const layer2Count = nodes.filter((n) => n.orbLayer === 2).length
  const layer3Count = nodes.filter((n) => n.orbLayer === 3).length

  const radii = computeOrbRadii(layer1Count, layer2Count, layer3Count, preset)

  root.bagRadius = radii.innerBagRadius
  root.innerBagRadius = radii.innerBagRadius
  root.middleBagRadius = radii.middleBagRadius
  root.outerBagRadius = radii.outerBagRadius
  root.coreOrbitRadius = radii.coreOrbitRadius
  root.layer2OrbitRadius = radii.layer2OrbitRadius
  root.layer3OrbitRadius = radii.layer3OrbitRadius
  root.historicalOrbitRadius = radii.layer2OrbitRadius
  root.outerOrbitMin = radii.outerOrbitMin

  // Katman 1/2/3 düğümlerini 3D'de Fibonacci küresine, 2D'de eşmerkezli çemberlere dağıt.
  const l2Min = radii.innerBagRadius + 8
  const l2Max = radii.middleBagRadius - 10
  const l3Min = radii.middleBagRadius + 10
  const l3Max = radii.outerBagRadius - HISTORICAL_NODE_MARGIN
  const l1Total = Math.max(1, layer1Count)
  const l2Total = Math.max(1, layer2Count)
  const l3Total = Math.max(1, layer3Count)
  const outerLeaders = nodes.filter((n) => n.orbLayer === 0 && !n.isRoot && !n.isDuplicateFollower)
  const outerTotal = Math.max(1, outerLeaders.length)
  const l0Min2D = radii.outerBagRadius + 28
  const l0Max2D = computeOuterOrbitMax(radii.outerBagRadius + 20, outerLeaders.length, true) - 24
  const rMin2 = l0Min2D * l0Min2D
  const rMax2 = Math.max(rMin2 + 100, l0Max2D * l0Max2D)
  let l1Index = 0
  let l2Index = 0
  let l3Index = 0
  let outerIndex = 0
  for (const node of nodes) {
    let index = 0
    let total = 1
    let targetRadius = 0
    let angleOffset = 0

    if (node.orbLayer === 2) {
      index = l2Index++
      total = l2Total
      targetRadius = l2Min + orbShellSpreadFraction(index) * Math.max(0, l2Max - l2Min)
      angleOffset = 0.52
    } else if (node.orbLayer === 3) {
      index = l3Index++
      total = l3Total
      targetRadius =
        l3Min + orbShellSpreadFraction(index, 0.37) * Math.max(0, l3Max - l3Min)
      angleOffset = 1.05
    } else if (node.orbLayer === 1 && !node.isRoot) {
      index = l1Index++
      total = l1Total
      targetRadius = radii.coreOrbitRadius
      angleOffset = -Math.PI / 2
    }

    if (targetRadius > 0) {
      node.orbTargetRadius = targetRadius
      if (is2D) {
        const angle = (2 * Math.PI * index) / total + angleOffset
        node.orbDirX = Math.cos(angle)
        node.orbDirY = Math.sin(angle)
        node.orbDirZ = 0
      } else {
        const phi = Math.acos(1 - (2 * (index + 0.5)) / total)
        const theta = Math.PI * (1 + Math.sqrt(5)) * (index + 0.5)
        node.orbDirX = Math.sin(phi) * Math.cos(theta)
        node.orbDirY = Math.cos(phi)
        node.orbDirZ = Math.sin(phi) * Math.sin(theta)
      }
      const rx = root.x || 0
      const ry = root.y || 0
      const rz = is2D ? 0 : root.z || 0
      node.x = rx + node.orbDirX * targetRadius
      node.y = ry + node.orbDirY * targetRadius
      node.z = is2D ? 0 : rz + node.orbDirZ * targetRadius
      node.vx = 0
      node.vy = 0
      node.vz = 0
    } else {
      delete node.orbTargetRadius
      delete node.orbDirX
      delete node.orbDirY
      delete node.orbDirZ
      if (is2D && !node.isRoot && !node.isDuplicateFollower) {
        // 2D Altın Açı Phyllotaxis dağılımı: 600+ düğümü dış çepere yığmadan tüm alana homojen yayar
        const idx = outerIndex++
        const frac = (idx + 0.5) / outerTotal
        const r = Math.sqrt(rMin2 + frac * (rMax2 - rMin2))
        const angle = idx * 2.399963229728653
        node.outer2DTargetRadius = r
        node.x = (root.x || 0) + Math.cos(angle) * r
        node.y = (root.y || 0) + Math.sin(angle) * r
        node.z = 0
        node.vx = 0
        node.vy = 0
        node.vz = 0
      } else if (
        !is2D &&
        !node.isRoot &&
        !node.isDuplicateFollower &&
        (!Number.isFinite(node.z) || Math.abs(node.z) < 0.001)
      ) {
        // 2D'den 3D'ye dönüşte dış düğümleri z=0 düzleminden tekrar 3D Fibonacci küresine yay
        delete node.outer2DTargetRadius
        const idx = outerIndex++
        const phi = Math.acos(1 - (2 * (idx + 0.5)) / outerTotal)
        const theta = Math.PI * (1 + Math.sqrt(5)) * (idx + 0.5)
        const r = radii.outerOrbitMin + (idx % 3) * OUTER_ORBIT_STEP
        node.x = (root.x || 0) + r * Math.sin(phi) * Math.cos(theta)
        node.y = (root.y || 0) + r * Math.sin(phi) * Math.sin(theta)
        node.z = (root.z || 0) + r * Math.cos(phi)
        node.vx = 0
        node.vy = 0
        node.vz = 0
      } else if (!is2D) {
        delete node.outer2DTargetRadius
      }
    }
  }

  // Takipçi ikiz/üçüz düğümleri yeni lider koordinatlarıyla anında senkronla
  for (const node of nodes) {
    if (node.isDuplicateFollower && node.duplicateLeader) {
      const leader = node.duplicateLeader
      const off = node.duplicateOffset || DUPLICATE_RIGID_DEFAULT_OFFSET
      node.x = (leader.x || 0) + off.x
      node.y = (leader.y || 0) + off.y
      node.z = is2D ? 0 : (leader.z || 0) + off.z
      node.vx = 0
      node.vy = 0
      node.vz = 0
    }
  }

  if (Array.isArray(root.__bagMeshes)) {
    for (const mesh of root.__bagMeshes) {
      const key = mesh?.userData?.bagRadiusKey
      const baseRadius = mesh?.userData?.baseRadius
      if (!key || !(baseRadius > 0)) continue
      mesh.scale.setScalar(radii[key] / baseRadius)
    }
  }

  return radii
}

// Düğümün 3 katmanlı metamorfoz torbasındaki ait olduğu katmanı belirler (1, 2, 3 veya 0)
function computeNodeOrbLayer(node, distinctVersions = [1]) {
  if (node.isRoot) return 1
  if (!node.isCore && !node.isHistorical) return 0 // Tribe, Person, Thought orb dışı uzaydadır

  const totalVers = distinctVersions.length
  const maxV = distinctVersions[totalVers - 1] || 1
  // Versiyon bilgisi belirtilmemişse en güncel versiyona (maxV) hizala ki istisnai olarak genesis orba kaymasın
  const v = node.personaVersion != null ? Number(node.personaVersion) : maxV

  // Tek versiyon varsa: Aktif Core'lar Katman 1'de, tüm Historical düğümler (HistoricalPersona ve HistoricalCore) Katman 2'de toplanır
  if (totalVers <= 1) {
    if (node.isCore && !node.isHistorical) return 1
    return 2
  }

  // 2 versiyon varsa (örn. v1 ve v2):
  // Katman 1: Güncel Core (v2)
  // Katman 2: Güncel versiyonun Historical düğümleri (v2)
  // Katman 3: Eski versiyon düğümleri (v1 genesis)
  if (totalVers === 2) {
    if (v === maxV && !node.isHistorical) return 1
    if (v === maxV && node.isHistorical) return 2
    return 3 // v1 genesis katmanı (Katman 3)
  }

  // 3 versiyon varsa (v1, v2, v3):
  // Katman 1: Aktif Core (v3)
  // Katman 2: Yakın geçmiş versiyon düğümleri (v2 ve v3 historical)
  // Katman 3: Köken / Genesis versiyon düğümleri (v1)
  if (totalVers === 3) {
    if (v === maxV && !node.isHistorical) return 1
    if (v >= distinctVersions[1]) return 2
    return 3 // v1 genesis katmanı (Katman 3)
  }

  // 4 ve daha fazla versiyon için (v1, v2, v3, v4, v5, v6...)
  if (v === maxV && !node.isHistorical) return 1

  const midIndex = Math.floor((totalVers - 1) / 2)
  const vIndex = distinctVersions.indexOf(v)
  if (vIndex >= midIndex) {
    return 2
  }
  return 3
}

// İkiz / üçüz düğüm uygunluk kontrolü: Yalnızca orb dışı (Katman 0: GeneralThought, Topic, Concept vb.)
// Core, HistoricalCore, HistoricalPersona ve Persona düğümleri KESİNLİKLE ikizlenemez.
function isEligibleForDuplicate(node) {
  return Boolean(node && node.orbLayer === 0 && !node.isRoot && !node.isCore && !node.isHistorical)
}

// İkiz / üçüz düğümler için sabit rijit ofset (lider düğüm merkezli, iç içe girmeden yan yana bitişik)
function getDuplicateRigidOffset(index, total) {
  if (index === 0) return { x: 0, y: 0, z: 0 }
  const angle = ((index - 1) * 2 * Math.PI) / Math.max(1, total - 1)
  const yStagger = (index % 2 === 1 ? 1 : -1) * 6
  const zOffset = (index % 2 === 1 ? 1 : -1) * 2
  return {
    x: Math.cos(angle) * DUPLICATE_RIGID_DISTANCE,
    y: Math.sin(angle) * DUPLICATE_RIGID_DISTANCE * 0.4 + yStagger,
    z: zOffset,
  }
}

// İkiz düğümler tek bir rijit gövde gibi hesaplanır:
// Takipçi düğümler fizik itme/çekme hesaplamalarına ayrı girmez; liderin konumuna rijit sabitlenir.
// İkiz düğümler tek bir rijit gövde gibi hesaplanır:
// Takipçi düğümler fizik itme/çekme hesaplamalarına ayrı girmez; liderin konumuna rijit sabitlenir.
function installRigidDuplicateConstraint(fg, nodes, is2D = false) {
  if (!fg || typeof fg.d3Force !== 'function') return
  fg.d3Force('rigidDuplicates', () => {
    if (!nodes || nodes.length < 2) return
    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i]
      if (node.isDuplicateFollower && node.duplicateLeader) {
        const leader = node.duplicateLeader
        const off = node.duplicateOffset || DUPLICATE_RIGID_DEFAULT_OFFSET
        if (!leader.isRoot) {
          // Takipçiye etki eden bağ ivmesini liderin ivmesine aktar
          leader.vx = (leader.vx || 0) + ((node.vx || 0) - (leader.vx || 0)) * 0.4
          leader.vy = (leader.vy || 0) + ((node.vy || 0) - (leader.vy || 0)) * 0.4
          if (!is2D) leader.vz = (leader.vz || 0) + ((node.vz || 0) - (leader.vz || 0)) * 0.4
        } else {
          leader.vx = 0
          leader.vy = 0
          leader.vz = 0
        }
        // Takipçinin koordinatlarını ve hızını lidere göre rijit sabitle
        node.x = (leader.x || 0) + off.x
        node.y = (leader.y || 0) + off.y
        node.z = is2D ? 0 : (leader.z || 0) + off.z
        node.vx = leader.vx || 0
        node.vy = leader.vy || 0
        node.vz = is2D ? 0 : leader.vz || 0
      }
    }
  })
}

// Fizik kuvvetlerini seçili aralık moduna göre uygula (bağ mesafesi + itme).
function applySpacingForces(fg, preset, nodes, is2D = false) {
  if (!fg || typeof fg.d3Force !== 'function') return
  const p = preset || SPACING_PRESETS[1]
  // Kök (0,0,0)'da pinli olduğu için forceCenter tüm ağı kaydırmasın.
  fg.d3Force('center', null)
  const lf = fg.d3Force('link')
  if (lf) {
    lf.distance((link) => {
      const root = link.source?.isRoot ? link.source : link.target?.isRoot ? link.target : null
      const innerBagRadius = root?.innerBagRadius ?? root?.bagRadius ?? BAG_RADIUS
      const middleBagRadius = root?.middleBagRadius ?? Math.round(innerBagRadius * MIDDLE_BAG_RATIO)
      const outerBagRadius =
        root?.outerBagRadius ?? Math.max(Math.round(innerBagRadius * OUTER_BAG_RATIO), middleBagRadius + 48)
      const coreOrbit = root?.coreOrbitRadius ?? CORE_ORBIT_RADIUS
      const layer2Orbit = root?.layer2OrbitRadius ?? Math.round((innerBagRadius + middleBagRadius) / 2)
      const layer3Orbit = root?.layer3OrbitRadius ?? Math.round((middleBagRadius + outerBagRadius) / 2)

      const s = typeof link.source === 'object' ? link.source : null
      const t = typeof link.target === 'object' ? link.target : null
      const sLayer = s?.orbLayer ?? 0
      const tLayer = t?.orbLayer ?? 0
      const hasRoot = Boolean(s?.isRoot || t?.isRoot)
      const shellTarget = s?.isRoot
        ? t?.orbTargetRadius
        : t?.isRoot
          ? s?.orbTargetRadius
          : s?.orbTargetRadius && t?.orbTargetRadius
            ? (s.orbTargetRadius + t.orbTargetRadius) / 2
            : (s?.orbTargetRadius ?? t?.orbTargetRadius)

      // Orb içi düğümler arası (root yok): kısa yaylarla birbirlerini tek bir
      // köşeye çekmesinler; mesafe kabuk çapına yakın tutulur, güç zayıflatılır.
      if (!hasRoot && sLayer >= 1 && tLayer >= 1) {
        const target = Math.max(
          s?.orbTargetRadius || layer2Orbit,
          t?.orbTargetRadius || layer2Orbit
        )
        return target * 0.9
      }
      // Orb içi <-> dış kavramsal düğüm: dış düğüm historical'ı orb dışına çekmesin.
      if (!hasRoot && ((sLayer >= 1 && tLayer === 0) || (tLayer >= 1 && sLayer === 0))) {
        return root?.outerOrbitMin ?? outerBagRadius + 40
      }

      if (link.isCoreLink) {
        // Katman 1 (Aktif core): Persona core'ları çeker, mesafe iç orbun içinde kalır
        return Math.min(coreOrbit, innerBagRadius - CORE_NODE_MARGIN)
      }
      if (link.isLayer2Link) {
        // Katman 2 (Orta metamorfoz katmanı)
        return Math.min(shellTarget ?? layer2Orbit, middleBagRadius - 10)
      }
      if (link.isLayer3Link || link.isHistoricalLink) {
        // Katman 3 (Dış metamorfoz katmanı)
        return Math.min(shellTarget ?? layer3Orbit, outerBagRadius - 12)
      }
      if (link.isBagLink) return root?.outerOrbitMin ?? outerBagRadius + 40
      return 40 * p.linkScale
    }).strength((link) => {
      const s = typeof link.source === 'object' ? link.source : null
      const t = typeof link.target === 'object' ? link.target : null
      // Eğer bağ ikiz/üçüz lider-takipçi arasındaysa veya aynı ikiz kümesindeyse, bağ gerilimini sıfırla
      if (
        s?.duplicateLeader === t ||
        t?.duplicateLeader === s ||
        (s?.duplicateKey && s?.duplicateKey === t?.duplicateKey)
      ) {
        return 0
      }

      const sLayer = s?.orbLayer ?? 0
      const tLayer = t?.orbLayer ?? 0
      const hasRoot = Boolean(s?.isRoot || t?.isRoot)
      const parallel = Math.max(1, Number(link.parallelCount) || 1)

      // Orb içi bağlar: çok zayıf ve paralel kenar sayısına bölünmüş.
      // Böylece HAS_CORE / EVOLVED_INTO / EMBODIES gibi çoklu bağlar
      // historical nodeları tek bir noktaya çekemez.
      if (!hasRoot && sLayer >= 1 && tLayer >= 1) return 0.012 / parallel
      // Orb içi <-> dış kavramsal bağlar sadece görsel; fiziksel olarak
      // historical nodeları orb dışına çekmesinler.
      if (!hasRoot && ((sLayer >= 1 && tLayer === 0) || (tLayer >= 1 && sLayer === 0))) {
        return 0
      }

      return link.isCoreLink ? 0.9 : link.isLayer2Link ? 0.8 : link.isLayer3Link || link.isHistoricalLink ? 0.72 : 0.3
    })
  }
  const cf = fg.d3Force('charge')
  // Orb içi düğümler (Katman 1/2/3) global charge'a KATILMAZ; aksi halde dışarıdaki
  // ~90 GeneralThought/Actor düğümünün asimetrik itmesi tüm orb içeriğini tek bir
  // yarım küreye sıkıştırır. 2D'de büyük ağlarda yerel itme (distanceMax=220) kullanılır
  // ki 600+ düğüm dış duvara yığılmak yerine 2D düzleme dengeli yayılsın.
  if (cf) {
    const outerCount = (nodes || []).filter(
      (n) => n.orbLayer === 0 && !n.isRoot && !n.isDuplicateFollower
    ).length
    if (typeof cf.distanceMax === 'function') {
      cf.distanceMax(is2D && outerCount > 30 ? 220 : Infinity)
    }
    const outerCharge2D =
      outerCount > 30
        ? Math.max(-240, -520 * Math.sqrt(30 / outerCount)) * p.chargeScale
        : -520 * p.chargeScale
    cf.strength((n) => {
      if (n.isDuplicateFollower || n.isRoot) return 0
      if (n.orbLayer >= 1 && n.orbLayer <= 3) return 0
      return is2D ? outerCharge2D : -900 * p.chargeScale
    })
  }
  install3LayerOrbContainmentForce(fg, nodes, is2D)
  installRigidDuplicateConstraint(fg, nodes, is2D)
}

// Orb içi düğümleri Fibonacci/çember hedef noktalarına oturt (simülasyon durduğunda).
function snapOrbNodesToTargets(nodes, is2D = false) {
  if (!nodes || nodes.length === 0) return
  const root = nodes.find((n) => n.isRoot)
  if (!root) return
  const rx = root.x || 0
  const ry = root.y || 0
  const rz = is2D ? 0 : root.z || 0
  for (const n of nodes) {
    if (n.isRoot || n.isDuplicateFollower) continue
    if (
      n.orbLayer >= 1 &&
      n.orbLayer <= 3 &&
      n.orbTargetRadius > 0 &&
      n.orbDirX != null
    ) {
      n.x = rx + n.orbDirX * n.orbTargetRadius
      n.y = ry + n.orbDirY * n.orbTargetRadius
      n.z = is2D ? 0 : rz + n.orbDirZ * n.orbTargetRadius
      n.vx = 0
      n.vy = 0
      n.vz = 0
      if (n.fx != null) {
        n.fx = n.x
        n.fy = n.y
        if (!is2D) n.fz = n.z
      }
    }
  }
}

// Fizik bittiğinde gizlenmiş node/link nesnelerini tekrar görünür yap.
function setGraphObjectsVisible(fg, visible) {
  if (!fg || typeof fg.scene !== 'function') return
  const scene = fg.scene()
  if (!scene || typeof scene.traverse !== 'function') return
  scene.traverse((obj) => {
    const ud = obj.userData
    if (ud?.isNodeObject || ud?.isLinkObject) obj.visible = visible
  })
}

// Düğümleri ait oldukları küre ve kabuk sınırlarına kelepçele (clamping)
// Katman 1 (İç Çekirdek Orb - R1): d <= R1 - CORE_NODE_MARGIN
// Katman 2 (Orta Metamorfoz Orb - R2): R1 + 10 <= d <= R2 - 14
// Katman 3 (Dış Metamorfoz / Genesis Orb - R3): R2 + 12 <= d <= R3 - HISTORICAL_NODE_MARGIN
// Katman 0 (Dış Kavramsal Düğümler: Tribe, Person, Thought): d >= R3 + 24
function clampNodesToOrbBoundaries(nodes, rootNode, is2D = false) {
  if (!nodes || nodes.length === 0) return
  const root = rootNode || nodes.find((n) => n.isRoot)
  if (!root) return

  const R1 = root.innerBagRadius ?? root.bagRadius ?? BAG_RADIUS
  const R2 = root.middleBagRadius ?? Math.round(R1 * MIDDLE_BAG_RATIO)
  const R3 = root.outerBagRadius ?? Math.max(Math.round(R1 * OUTER_BAG_RATIO), R2 + 48)

  const l1Max = R1 - CORE_NODE_MARGIN
  const l2Min = R1 + 8
  const l2Max = R2 - 10
  const l3Min = R2 + 10
  const l3Max = R3 - HISTORICAL_NODE_MARGIN
  const l0Min = R3 + 20
  const outerCount = nodes.filter(
    (n) => n.orbLayer === 0 && !n.isRoot && !n.isDuplicateFollower
  ).length
  const l0Max = computeOuterOrbitMax(l0Min, outerCount, is2D)

  const rx = root.x || 0
  const ry = root.y || 0
  const rz = is2D ? 0 : root.z || 0

  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i]
    if (n.isRoot || n.isDuplicateFollower) continue
    const layer = n.orbLayer || (n.isCore ? 1 : n.isHistorical ? 2 : 0)

    const dx = (n.x || 0) - rx
    const dy = (n.y || 0) - ry
    const dz = is2D ? 0 : (n.z || 0) - rz
    const d = is2D ? Math.hypot(dx, dy) : Math.hypot(dx, dy, dz)
    if (d < 0.001) continue

    const applyClamp = (targetDist, damp) => {
      const s = targetDist / d
      n.x = rx + dx * s
      n.y = ry + dy * s
      n.z = is2D ? 0 : rz + dz * s
      n.vx = (n.vx || 0) * damp
      n.vy = (n.vy || 0) * damp
      n.vz = is2D ? 0 : (n.vz || 0) * damp
    }

    if (layer === 1) {
      if (d > l1Max) applyClamp(l1Max, 0.2)
    } else if (layer === 2) {
      if (d < l2Min) applyClamp(l2Min, 0.2)
      else if (d > l2Max) applyClamp(l2Max, 0.2)
    } else if (layer === 3) {
      if (d < l3Min) applyClamp(l3Min, 0.2)
      else if (d > l3Max) applyClamp(l3Max, 0.2)
    } else if (layer === 0) {
      if (d < l0Min) applyClamp(l0Min, 0.2)
      else if (d > l0Max) applyClamp(l0Max, 0.5)
    }
    if (is2D) {
      n.z = 0
      n.vz = 0
    }
  }

  // İkiz takipçileri de liderlerinin yeni konumuna sabitle ve en dış orb içine sızmasını engelle
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i]
    if (n.isDuplicateFollower && n.duplicateLeader) {
      const leader = n.duplicateLeader
      const off = n.duplicateOffset || DUPLICATE_RIGID_DEFAULT_OFFSET
      n.x = (leader.x || 0) + off.x
      n.y = (leader.y || 0) + off.y
      n.z = is2D ? 0 : (leader.z || 0) + off.z
      n.vx = leader.vx || 0
      n.vy = leader.vy || 0
      n.vz = is2D ? 0 : leader.vz || 0

      // Takipçinin orb dışı kalmasını güvenceye al (en dış orb içine girmesin)
      const fdx = (n.x || 0) - rx
      const fdy = (n.y || 0) - ry
      const fdz = is2D ? 0 : (n.z || 0) - rz
      const fd = is2D ? Math.hypot(fdx, fdy) : Math.hypot(fdx, fdy, fdz)
      if (fd < l0Min && fd > 0.001) {
        const fs = l0Min / fd
        n.x = rx + fdx * fs
        n.y = ry + fdy * fs
        n.z = is2D ? 0 : rz + fdz * fs
      }
    }
  }
}

// Tek bir düğümü (örn. drag sırasında) orb sınırlarına göre kısıtla
function clampSingleNodeToOrbBoundaries(node, rootNode, is2D = false) {
  if (!node || !rootNode || node.isRoot || node.isDuplicateFollower) return
  const R1 = rootNode.innerBagRadius ?? rootNode.bagRadius ?? BAG_RADIUS
  const R2 = rootNode.middleBagRadius ?? Math.round(R1 * MIDDLE_BAG_RATIO)
  const R3 = rootNode.outerBagRadius ?? Math.max(Math.round(R1 * OUTER_BAG_RATIO), R2 + 48)

  const l1Max = R1 - CORE_NODE_MARGIN
  const l2Min = R1 + 8
  const l2Max = R2 - 10
  const l3Min = R2 + 10
  const l3Max = R3 - HISTORICAL_NODE_MARGIN
  const l0Min = R3 + 20
  const l0Max = is2D ? Math.max(l0Min + 300, (node.outer2DTargetRadius || l0Min + 300) + 400) : l0Min + 300

  const rx = rootNode.x || 0
  const ry = rootNode.y || 0
  const rz = is2D ? 0 : rootNode.z || 0

  const dx = (node.x || 0) - rx
  const dy = (node.y || 0) - ry
  const dz = is2D ? 0 : (node.z || 0) - rz
  const d = is2D ? Math.hypot(dx, dy) : Math.hypot(dx, dy, dz)
  if (d < 0.001) return

  const layer = node.orbLayer || (node.isCore ? 1 : node.isHistorical ? 2 : 0)
  const clampTo = (targetDist) => {
    const s = targetDist / d
    node.x = rx + dx * s
    node.y = ry + dy * s
    node.z = is2D ? 0 : rz + dz * s
  }

  if (layer === 1) {
    if (d > l1Max) clampTo(l1Max)
  } else if (layer === 2) {
    if (d < l2Min) clampTo(l2Min)
    else if (d > l2Max) clampTo(l2Max)
  } else if (layer === 3) {
    if (d < l3Min) clampTo(l3Min)
    else if (d > l3Max) clampTo(l3Max)
  } else if (layer === 0) {
    if (d < l0Min) clampTo(l0Min)
    else if (d > l0Max) clampTo(l0Max)
  }
  if (is2D) node.z = 0

  // İkiz takipçilerini de güncelle ve en dış orb sınırını koru
  if (node.duplicateFollowers) {
    for (const f of node.duplicateFollowers) {
      const off = f.duplicateOffset || DUPLICATE_RIGID_DEFAULT_OFFSET
      f.x = (node.x || 0) + off.x
      f.y = (node.y || 0) + off.y
      f.z = is2D ? 0 : (node.z || 0) + off.z
      const fdx = f.x - rx
      const fdy = f.y - ry
      const fdz = is2D ? 0 : f.z - rz
      const fd = is2D ? Math.hypot(fdx, fdy) : Math.hypot(fdx, fdy, fdz)
      if (fd < l0Min && fd > 0.001) {
        const fs = l0Min / fd
        f.x = rx + fdx * fs
        f.y = ry + fdy * fs
        f.z = is2D ? 0 : rz + fdz * fs
      }
    }
  }
}

// 3 Katmanlı Metamorfoz Torbası Fiziği:
// - Katman 1 düğümleri (Aktif Çekirdek): İç orb içinde (d <= R1 - margin) tutulur.
// - Katman 2 düğümleri (Orta Metamorfoz / Dış Orb 1): R1 ile R2 arasındaki kabukta tutulur.
// - Katman 3 düğümleri (Dış Metamorfoz / Dış Orb 2): R2 ile R3 arasındaki kabukta tutulur.
// - Katman 0 düğümleri (Dış Kavramsal: Tribe, Person, Thought): En dış orbun dışında tutulur.
function install3LayerOrbContainmentForce(fg, nodes, is2D = false) {
  if (!fg || typeof fg.d3Force !== 'function') return
  fg.d3Force('layeredOrbContainment', (alpha) => {
    if (!nodes || nodes.length === 0) return
    const root = nodes.find((n) => n.isRoot)
    if (!root) return
    const R1 = root.innerBagRadius ?? root.bagRadius ?? BAG_RADIUS
    const R2 = root.middleBagRadius ?? Math.round(R1 * MIDDLE_BAG_RATIO)
    const R3 = root.outerBagRadius ?? Math.max(Math.round(R1 * OUTER_BAG_RATIO), R2 + 48)

    const l1Max = R1 - CORE_NODE_MARGIN
    const l2Min = R1 + 8
    const l2Max = R2 - 10
    const l3Min = R2 + 10
    const l3Max = R3 - HISTORICAL_NODE_MARGIN
    const l0Min = R3 + 20
    const outerCount = nodes.filter(
      (n) => n.orbLayer === 0 && !n.isRoot && !n.isDuplicateFollower
    ).length
    const l0Max = computeOuterOrbitMax(l0Min, outerCount, is2D)

    const pushOut = Math.max(0.3, 0.7 * alpha)
    const pullIn = Math.max(0.4, 0.9 * alpha)

    for (const n of nodes) {
      if (n.isRoot || n.isDuplicateFollower) continue
      const layer = n.orbLayer || (n.isCore ? 1 : n.isHistorical ? 2 : 0)

      const dx = (n.x ?? 0) - (root.x ?? 0)
      const dy = (n.y ?? 0) - (root.y ?? 0)
      const dz = is2D ? 0 : (n.z ?? 0) - (root.z ?? 0)
      const d = is2D ? Math.hypot(dx, dy) : Math.hypot(dx, dy, dz)
      if (d < 0.001) continue

      const applyForce = (f) => {
        n.vx = (n.vx ?? 0) + dx * f
        n.vy = (n.vy ?? 0) + dy * f
        if (!is2D) n.vz = (n.vz ?? 0) + dz * f
      }

      if (layer === 1) {
        if (d > l1Max) applyForce(-((d - l1Max) * pullIn) / d)
      } else if (layer === 2) {
        if (d < l2Min) applyForce(((l2Min - d) * pushOut) / d)
        else if (d > l2Max) applyForce(-((d - l2Max) * pullIn) / d)
      } else if (layer === 3) {
        if (d < l3Min) applyForce(((l3Min - d) * pushOut) / d)
        else if (d > l3Max) applyForce(-((d - l3Max) * pullIn) / d)
      } else if (layer === 0) {
        if (d < l0Min) applyForce(((l0Min - d) * pushOut) / d)
        else if (d > l0Max) applyForce(-((d - l0Max) * pullIn * 0.7) / d)
        // 2D'de dış düğümleri kendi radyal bandına nazikçe dengele (dış duvara yığılmayı önler)
        if (is2D && n.outer2DTargetRadius > 0) {
          const bandErr = d - n.outer2DTargetRadius
          const bandPull = bandErr * 0.018 * (0.25 + alpha)
          n.vx = (n.vx ?? 0) - (dx / d) * bandPull
          n.vy = (n.vy ?? 0) - (dy / d) * bandPull
        }
      }

      if (layer >= 1 && layer <= 3 && n.orbTargetRadius > 0 && n.orbDirX != null) {
        const radialError = d - n.orbTargetRadius
        const radialPull = radialError * 0.02 * (0.25 + alpha)
        n.vx = (n.vx ?? 0) - (dx / d) * radialPull
        n.vy = (n.vy ?? 0) - (dy / d) * radialPull
        if (!is2D) n.vz = (n.vz ?? 0) - (dz / d) * radialPull

        const ax = (root.x ?? 0) + n.orbDirX * n.orbTargetRadius
        const ay = (root.y ?? 0) + n.orbDirY * n.orbTargetRadius
        const az = is2D ? 0 : (root.z ?? 0) + n.orbDirZ * n.orbTargetRadius
        const anchorPull = 0.03 * (0.25 + alpha)
        n.vx = (n.vx ?? 0) + (ax - (n.x ?? 0)) * anchorPull
        n.vy = (n.vy ?? 0) + (ay - (n.y ?? 0)) * anchorPull
        if (!is2D) n.vz = (n.vz ?? 0) + (az - (n.z ?? 0)) * anchorPull
      }
    }
  })
}

// Yatay kaydırılabilir bir ögenin kaydıraç konumunu izle (thumb %konumu + genişliği).
function attachHorizontalScroll(el, setState) {
  if (!el) return undefined
  const update = () => {
    const sw = el.scrollWidth
    const cw = el.clientWidth
    const scrollable = sw > cw + 1
    const width = scrollable ? Math.max(14, (cw / sw) * 100 * 0.8) : 100
    const maxScroll = sw - cw
    const left = scrollable && maxScroll > 0 ? (el.scrollLeft / maxScroll) * (100 - width) : 0
    setState({ scrollable, left, width })
  }
  update()
  el.addEventListener('scroll', update, { passive: true })
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : null
  if (ro) ro.observe(el)
  window.addEventListener('resize', update)
  return () => {
    el.removeEventListener('scroll', update)
    if (ro) ro.disconnect()
    window.removeEventListener('resize', update)
  }
}

// PC görünüm anahtarları: bağlantı/düğüm etiket bloklarını gizle.
// Three.js nesneleri inşa anında bu bayrakları okur; toggle anında mevcut
// nesnelerin .visible değeri güncellenir.
const memoryMapViewFlags = { hideLinkLabels: false, hideNodeLabels: false }
const _tmpLabelScale = new THREE.Vector3()

function getActiveNeuronColor() {
  const { isGreenMode, customColor } = useThemeStore.getState()
  const accent = deriveAccentPalette({ isGreenMode, customColor })
  return { core: accent.activeCore, glow: accent.activeGlow }
}

function getHistoricalNeuronColor() {
  const { isGreenMode, customColor, isDarkMode } = useThemeStore.getState()
  const accent = deriveAccentPalette({ isGreenMode, customColor })
  const background = isDarkMode ? '#09090b' : '#f8fafc'
  return {
    core: mixHexColors(accent.base, background, 0.42),
    glow: mixHexColors(accent.rootGlow, background, 0.52),
  }
}

function getNeuronColor(label, isRoot = false) {
  const { isGreenMode, customColor } = useThemeStore.getState()
  const accent = deriveAccentPalette({ isGreenMode, customColor })
  if (
    label === 'HistoricalPersona' ||
    label === 'HistoricalCore' ||
    label === 'HistoricalTribePersona'
  ) {
    return getHistoricalNeuronColor()
  }
  if (label === 'Persona' || label === 'TribePersona' || label === 'Core' || isRoot) {
    return { core: accent.base, glow: accent.rootGlow }
  }
  return NEURON_COLORS[label] || NEURON_COLORS.default
}

// Nöron görsel dokuları ve rozet önbelleği (MemoryMapAmbience estetiği)
const nodeTextureCache = new Map()
const nodeBadgeCache = new Map()

function hexToRgba(hex, alpha) {
  if (!hex || typeof hex !== 'string') return `rgba(100, 100, 100, ${alpha})`
  let c = hex.replace('#', '')
  if (c.length === 3)
    c = c
      .split('')
      .map((x) => x + x)
      .join('')
  const num = parseInt(c, 16)
  if (isNaN(num)) return `rgba(100, 100, 100, ${alpha})`
  return `rgba(${(num >> 16) & 255}, ${(num >> 8) & 255}, ${num & 255}, ${alpha})`
}

function mixHexColors(sourceHex, targetHex, amount) {
  const parse = (hex) => {
    if (!hex || typeof hex !== 'string') return [100, 100, 100]
    let c = hex.replace('#', '')
    if (c.length === 3)
      c = c
        .split('')
        .map((x) => x + x)
        .join('')
    const num = parseInt(c, 16)
    return isNaN(num) ? [100, 100, 100] : [(num >> 16) & 255, (num >> 8) & 255, num & 255]
  }
  const [sr, sg, sb] = parse(sourceHex)
  const [tr, tg, tb] = parse(targetHex)
  const mix = (a, b) => Math.round(a + (b - a) * amount)
  return `#${[mix(sr, tr), mix(sg, tg), mix(sb, tb)]
    .map((v) => v.toString(16).padStart(2, '0'))
    .join('')}`
}

function getNodeVisualTextures(coreColor, glowColor) {
  const cacheKey = `${coreColor}_${glowColor}`
  if (nodeTextureCache.has(cacheKey)) {
    return nodeTextureCache.get(cacheKey)
  }

  // 1. Halo Canvas (MemoryMapAmbience radyal gradyan halesi - <radialGradient>)
  const haloCanvas = document.createElement('canvas')
  const haloSize = 256
  haloCanvas.width = haloSize
  haloCanvas.height = haloSize
  const hCtx = haloCanvas.getContext('2d')
  const hCenter = haloSize / 2
  const hGrad = hCtx.createRadialGradient(hCenter, hCenter, 0, hCenter, hCenter, hCenter)
  hGrad.addColorStop(0, coreColor)
  hGrad.addColorStop(0.4, glowColor)
  hGrad.addColorStop(0.75, hexToRgba(glowColor, 0.35))
  hGrad.addColorStop(1, hexToRgba(glowColor, 0.0))
  hCtx.fillStyle = hGrad
  hCtx.fillRect(0, 0, haloSize, haloSize)
  const haloTex = new THREE.CanvasTexture(haloCanvas)

  // 2. Pearl Face Canvas (MemoryMapAmbience: core circle + sol-üst beyaz parlaklık merkezi)
  const pearlCanvas = document.createElement('canvas')
  const pearlSize = 256
  pearlCanvas.width = pearlSize
  pearlCanvas.height = pearlSize
  const pCtx = pearlCanvas.getContext('2d')
  const pCenter = pearlSize / 2
  const pR = (pearlSize / 2) * 0.76

  // Dış ışıma
  pCtx.save()
  pCtx.shadowColor = glowColor
  pCtx.shadowBlur = 24
  pCtx.fillStyle = coreColor
  pCtx.beginPath()
  pCtx.arc(pCenter, pCenter, pR, 0, Math.PI * 2)
  pCtx.fill()
  pCtx.restore()

  // Biyolüminesans çekirdek gradyanı
  const coreGrad = pCtx.createRadialGradient(
    pCenter - pR * 0.28,
    pCenter - pR * 0.28,
    pR * 0.04,
    pCenter,
    pCenter,
    pR
  )
  coreGrad.addColorStop(0, '#ffffff')
  coreGrad.addColorStop(0.3, coreColor)
  coreGrad.addColorStop(1, glowColor)
  pCtx.fillStyle = coreGrad
  pCtx.beginPath()
  pCtx.arc(pCenter, pCenter, pR, 0, Math.PI * 2)
  pCtx.fill()

  // MemoryMapAmbience: Beyaz parlaklık merkezi (Specular Glint)
  // cx={node.x - node.r * 0.28} cy={node.y - node.r * 0.28} r={node.r * 0.32} fill="#ffffff" opacity="0.85"
  pCtx.save()
  pCtx.fillStyle = 'rgba(255, 255, 255, 0.92)'
  pCtx.shadowColor = '#ffffff'
  pCtx.shadowBlur = 12
  pCtx.beginPath()
  pCtx.arc(pCenter - pR * 0.28, pCenter - pR * 0.28, pR * 0.32, 0, Math.PI * 2)
  pCtx.fill()
  pCtx.restore()

  const pearlTex = new THREE.CanvasTexture(pearlCanvas)

  const result = { haloTex, pearlTex }
  nodeTextureCache.set(cacheKey, result)
  return result
}

// 3D Canvas Düğüm Bilgi Bloğu — 2D ve 3D ortak standart etiket kartını (getStandardNodeLabelCanvas) kullanır
function buildNodeBlock(node, core, glow, isPersona, r) {
  let titleText = node.name || node.label
  if (titleText.length > 22) {
    titleText = titleText.substring(0, 22) + '...'
  }
  const subtitleText = getNodeLabelText(node.label, isPersona, Boolean(node.isTribeContext))
  const lang = i18n.language || 'en'
  const isDark = typeof useThemeStore !== 'undefined' ? useThemeStore.getState().isDarkMode : true
  const cacheKey = `${titleText}_${subtitleText}_${core}_${glow}_${isPersona}_${lang}_${isDark ? 'dark' : 'light'}_v4`

  let tex = nodeBadgeCache.get(cacheKey)
  if (!tex) {
    const { canvas, cardW, cardH } = getStandardNodeLabelCanvas({
      titleText,
      subtitleText,
      core,
      glow,
      isPersona,
      isDarkMode: isDark,
      lang,
    })
    tex = new THREE.CanvasTexture(canvas)
    tex.colorSpace = THREE.SRGBColorSpace
    tex.minFilter = THREE.LinearFilter
    tex.userData = { cardW, cardH }
    nodeBadgeCache.set(cacheKey, tex)
  }

  const baseW = tex.userData?.cardW || 140
  const baseH = tex.userData?.cardH || 58

  const badgeMat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  })

  // Rahatça okunabilecek belirgin ve dengeli 3D boyutu
  const scaleFactor = isPersona ? 0.72 : 0.56
  const meshW = baseW * scaleFactor
  const meshH = baseH * scaleFactor

  const badgeGeo = new THREE.PlaneGeometry(meshW, meshH)
  const badgeMesh = new THREE.Mesh(badgeGeo, badgeMat)

  // Düğümün hemen üstünde estetik süzülme
  badgeMesh.position.set(0, r + meshH * 0.5 + 6, 0)
  badgeMesh.renderOrder = isPersona ? 100000010 : 9999999
  badgeMesh.userData = { isBadge: true }
  badgeMesh.visible = !memoryMapViewFlags.hideNodeLabels

  badgeMesh.onBeforeRender = function (renderer, scene, camera) {
    this.quaternion.copy(camera.quaternion)
  }

  return badgeMesh
}

// Boş raycast fonksiyonu: Yalnızca görsel / atmosferik / kabuk olan Three.js nesnelerinin
// (örneğin 3 katmanlı devasa orblar, eterik haleler) raycasting tıklama testini bloke etmesini önler.
const _noRaycast = () => {}

// Three.js ile parlayan nöron nesnesi oluştur (MemoryMapAmbience estetiğiyle birebir)
function buildNeuronObject(node) {
  const isRoot =
    Boolean(node.isRoot) ||
    node.label === 'Persona' ||
    node.label === 'TribePersona' ||
    (node.label === 'Tribe' && node.isRoot)
  const isPersona = isRoot
  const isActive = Boolean(node.isActive) // Active Synapse highlight

  // Active node'lar için tema rengi (Neon Mavi / Neon Yeşil); diğerleri normal renk paleti
  const activeColor = getActiveNeuronColor()
  const { core, glow } = isActive ? activeColor : getNeuronColor(node.label, isRoot)

  const group = new THREE.Group()

  // MemoryMapAmbience oranları: Persona hafifçe daha büyük (22 vs 13); Active node'lar %30 daha büyük
  const baseR = isPersona
    ? 22
    : node.label === 'HistoricalPersona' ||
      node.label === 'HistoricalTribePersona' ||
      node.label === 'GeneralThought' ||
      node.label === 'Topic'
      ? 15
      : node.label === 'HistoricalCore' || node.label === 'Core'
        ? 14
        : 12
  const r = isActive ? Math.round(baseR * 1.35) : baseR

  // Biyolüminesans süzülme için alt grup (MemoryMapAmbience mindFloatCenter)
  const visualGroup = new THREE.Group()
  // Three.js Group.renderOrder -> groupOrder: three-forcegraph bağlantı
  // gruplarını 10 yapar. İstenen öncelik: persona label/görseli (30) ->
  // non-persona node görselleri/labelları (20) -> link labelları/tüpleri (10).
  visualGroup.renderOrder = isPersona ? 30 : 20
  visualGroup.userData = {
    isVisualGroup: true,
    isPersonaNode: isPersona,
    seed: (strHash(node.id || node.name || 'node') % 1000) / 1000,
  }

  const { haloTex, pearlTex } = getNodeVisualTextures(core, glow)

  const isDark = typeof useThemeStore !== 'undefined' ? useThemeStore.getState().isDarkMode : true

  // 1. Dış en yumuşak ışıma (MemoryMapAmbience r * 2.8 radyal gradyan halesi - mindPulseHalo)
  // Active node'larda halo daha geniş ve opaque
  const haloSize = isActive ? r * 7.2 : r * 5.6
  const haloGeo = new THREE.PlaneGeometry(haloSize, haloSize)
  const haloOpacity = isActive
    ? isDark
      ? 0.65
      : 0.45
    : isPersona
      ? isDark
        ? 0.45
        : 0.32
      : isDark
        ? 0.32
        : 0.22
  const haloMat = new THREE.MeshBasicMaterial({
    map: haloTex,
    transparent: true,
    opacity: haloOpacity,
    blending: isDark ? THREE.AdditiveBlending : THREE.NormalBlending,
    depthWrite: false,
  })
  const haloMesh = new THREE.Mesh(haloGeo, haloMat)
  haloMesh.raycast = _noRaycast
  haloMesh.userData = { isHalo: true, isPersona: isPersona, baseOpacity: haloOpacity }
  if (isPersona) {
    // Persona düğümü her zaman en üstte: bağlantıların arkasında kalmasın.
    haloMat.depthTest = false
    haloMesh.renderOrder = 99999900
  }
  haloMesh.onBeforeRender = function (renderer, scene, camera) {
    this.quaternion.copy(camera.quaternion)
  }
  visualGroup.add(haloMesh)

  // 2. Orta hale küresi (MemoryMapAmbience r * 1.6 - fill={node.glow} opacity="0.32")
  const midHaloGeo = new THREE.SphereGeometry(r * 1.55, 20, 20)
  const midHaloMat = new THREE.MeshBasicMaterial({
    color: glow,
    transparent: true,
    opacity: isDark
      ? isActive
        ? 0.5
        : isPersona
          ? 0.32
          : 0.22
      : isActive
        ? 0.28
        : isPersona
          ? 0.18
          : 0.12,
    blending: isDark ? THREE.AdditiveBlending : THREE.NormalBlending,
    depthWrite: false,
  })
  const midHaloMesh = new THREE.Mesh(midHaloGeo, midHaloMat)
  midHaloMesh.raycast = _noRaycast
  if (isPersona) {
    midHaloMat.depthTest = false
    midHaloMesh.renderOrder = 99999901
  }
  visualGroup.add(midHaloMesh)

  // 3. 3D İç Fiziksel Çekirdek Küresi (Tıklama ve 3D derinlik)
  const coreSphereGeo = new THREE.SphereGeometry(r, 28, 28)
  const coreSphereMat = new THREE.MeshBasicMaterial({ color: core })
  const coreSphereMesh = new THREE.Mesh(coreSphereGeo, coreSphereMat)
  if (isPersona) {
    // Şeffaf listede çizilsin ki üstteki bağlantılar onu örtmesin.
    coreSphereMat.transparent = true
    coreSphereMat.depthTest = false
    coreSphereMat.depthWrite = false
    coreSphereMesh.renderOrder = 99999902
  }
  visualGroup.add(coreSphereMesh)

  // 3b. Persona avatarı — kök düğümün merkezinde bot/tribe görseli
  if (isPersona && node.avatarUrl) {
    const avatarSize = r * 1.02
    const avatarMat = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
      depthTest: false,
    })
    const avatarMesh = new THREE.Mesh(new THREE.CircleGeometry(avatarSize, 48), avatarMat)
    // Overlay her zaman en önde: bağlantı etiketleri (9999998/9999999) dahil
    // sahnedeki her şeyin üstünde kalsın.
    avatarMesh.renderOrder = 100000000
    avatarMesh.userData = { isAvatar: true }
    avatarMesh.onBeforeRender = function (renderer, scene, camera) {
      this.quaternion.copy(camera.quaternion)
    }
    visualGroup.add(avatarMesh)

    // Site global tema rengi filtresi — görselin üzerine hafif renk katmanı.
    const avatarTintMat = new THREE.MeshBasicMaterial({
      color: core,
      transparent: true,
      opacity: isDark ? 0.18 : 0.12,
      depthWrite: false,
      depthTest: false,
    })
    const avatarTintMesh = new THREE.Mesh(
      new THREE.CircleGeometry(avatarSize, 48),
      avatarTintMat
    )
    avatarTintMesh.raycast = _noRaycast
    avatarTintMesh.renderOrder = 100000001
    avatarTintMesh.onBeforeRender = function (renderer, scene, camera) {
      this.quaternion.copy(camera.quaternion)
    }
    visualGroup.add(avatarTintMesh)

    const avatarRingMat = new THREE.MeshBasicMaterial({
      color: glow,
      transparent: true,
      opacity: isDark ? 0.85 : 0.6,
      side: THREE.DoubleSide,
      depthWrite: false,
      depthTest: false,
    })
    const avatarRingMesh = new THREE.Mesh(
      new THREE.RingGeometry(avatarSize * 1.03, avatarSize * 1.12, 48),
      avatarRingMat
    )
    avatarRingMesh.raycast = _noRaycast
    avatarRingMesh.renderOrder = 100000002
    avatarRingMesh.onBeforeRender = function (renderer, scene, camera) {
      this.quaternion.copy(camera.quaternion)
    }
    visualGroup.add(avatarRingMesh)

    new THREE.TextureLoader().load(
      resolveBackendUrl(node.avatarUrl),
      (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace
        avatarMat.map = tex
        avatarMat.opacity = 1
        avatarMat.needsUpdate = true
        coreSphereMesh.visible = false
      },
      undefined,
      () => {
        avatarMesh.visible = false
        avatarTintMesh.visible = false
        avatarRingMesh.visible = false
      }
    )
  }

  // 4. Biyolüminesans Pearl Yüzeyi ve Beyaz Parlaklık Merkezi (MemoryMapAmbience Glossy Pearl Face)
  // Kameraya dönük parlak pearl diski: Çekirdek rengi + sol üst beyaz parlaklık noktası (Specular Glint)
  const pearlGeo = new THREE.PlaneGeometry(r * 2.15, r * 2.15)
  const pearlMat = new THREE.MeshBasicMaterial({
    map: pearlTex,
    transparent: true,
    depthWrite: false,
  })
  const pearlMesh = new THREE.Mesh(pearlGeo, pearlMat)
  pearlMesh.renderOrder = isPersona ? 99999903 : 999
  if (isPersona) pearlMat.depthTest = false
  pearlMesh.onBeforeRender = function (renderer, scene, camera) {
    this.quaternion.copy(camera.quaternion)
  }
  visualGroup.add(pearlMesh)

  // 5. Düğüm Başlık Bloğu (Orijinal 3D Canvas Kart Yapısı)
  const badgeMesh = buildNodeBlock(node, core, glow, isPersona, r)
  visualGroup.add(badgeMesh)

  // 6. Active Synapse ring — extra dış ışıma halkası aktif node'larda
  if (isActive) {
    const ringGeo = new THREE.RingGeometry(r * 1.7, r * 2.1, 48)
    const ringMat = new THREE.MeshBasicMaterial({
      color: core,
      transparent: true,
      opacity: isDark ? 0.55 : 0.42,
      blending: isDark ? THREE.AdditiveBlending : THREE.NormalBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
    const ringMesh = new THREE.Mesh(ringGeo, ringMat)
    ringMesh.raycast = _noRaycast
    ringMesh.userData = { isHalo: true, isPersona: false, baseOpacity: isDark ? 0.55 : 0.42 }
    if (isPersona) {
      ringMat.depthTest = false
      ringMesh.renderOrder = 100000005
    }
    ringMesh.onBeforeRender = function (renderer, scene, camera) {
      this.quaternion.copy(camera.quaternion)
    }
    visualGroup.add(ringMesh)
  }

  // ─── Kimlik Torbası (Identity Bag) / 3 Katmanlı Metamorfoz Küreleri ──────────
  // Kök düğüm (Persona/Tribe) merkezdeyken:
  // 1. Katman 1 (İç Çekirdek Orb): Aktif Core ve Persona kökünü saran küre
  // 2. Katman 2 (Orta Metamorfoz Orb): Yakın geçmiş versiyonları saran orta kabuk
  // 3. Katman 3 (Dış Metamorfoz Orb): Erken geçmiş / Genesis versiyonları saran dış kabuk
  if (isRoot) {
    const innerBagRadius = node.innerBagRadius ?? node.bagRadius ?? BAG_RADIUS
    const middleBagRadius = node.middleBagRadius ?? Math.round(innerBagRadius * MIDDLE_BAG_RATIO)
    const outerBagRadius = node.outerBagRadius ?? Math.round(innerBagRadius * OUTER_BAG_RATIO)

    // ─── 3 Katmanlı Konsantrik Metamorfoz Küreleri ────────────────────────────
    // Hepsi site global CSS tema renginde (core & glow).
    // Merkez orba yaklaştıkça renksel güç ve ışık yoğunluğu kademeli olarak artar:
    // Katman 1 (Merkez Çekirdek): En yoğun, en güçlü tema rengi
    const l1BagOpacity = isDark ? 0.17 : 0.13
    const l1WireOpacity = isDark ? 0.11 : 0.08
    const l1RingOpacity = isDark ? 0.28 : 0.20

    // Katman 2 (Orta Metamorfoz): Orta güçte tema rengi
    const l2BagOpacity = isDark ? 0.10 : 0.075
    const l2WireOpacity = isDark ? 0.07 : 0.05
    const l2RingOpacity = isDark ? 0.18 : 0.13

    // Katman 3 (Dış Metamorfoz): Eterik, hafif ve saydam tema rengi
    const l3BagOpacity = isDark ? 0.055 : 0.038
    const l3WireOpacity = isDark ? 0.04 : 0.03
    const l3RingOpacity = isDark ? 0.10 : 0.07

    // 1. Katman 1 (İç Çekirdek Orb - R1) — En güçlü merkez
    const innerBagGeo = new THREE.SphereGeometry(innerBagRadius, 48, 36)
    const innerBagMat = new THREE.MeshBasicMaterial({
      color: core,
      transparent: true,
      opacity: l1BagOpacity,
      blending: isDark ? THREE.AdditiveBlending : THREE.NormalBlending,
      depthWrite: false,
      side: THREE.BackSide,
    })
    const innerBagMesh = new THREE.Mesh(innerBagGeo, innerBagMat)
    innerBagMesh.raycast = _noRaycast
    innerBagMesh.renderOrder = -2000
    innerBagMesh.userData = { isBag: true, baseOpacity: l1BagOpacity }
    group.add(innerBagMesh)

    const innerWireGeo = new THREE.SphereGeometry(innerBagRadius * 1.004, 18, 14)
    const innerWireMat = new THREE.MeshBasicMaterial({
      color: glow,
      wireframe: true,
      transparent: true,
      opacity: l1WireOpacity,
      blending: isDark ? THREE.AdditiveBlending : THREE.NormalBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
    const innerWireMesh = new THREE.Mesh(innerWireGeo, innerWireMat)
    innerWireMesh.raycast = _noRaycast
    innerWireMesh.renderOrder = -1999
    innerWireMesh.userData = { isBag: true, baseOpacity: l1WireOpacity }
    group.add(innerWireMesh)

    const innerRingGeo = new THREE.TorusGeometry(innerBagRadius, 0.7, 8, 64)
    const innerRingMat = new THREE.MeshBasicMaterial({
      color: glow,
      transparent: true,
      opacity: l1RingOpacity,
      blending: isDark ? THREE.AdditiveBlending : THREE.NormalBlending,
      depthWrite: false,
    })
    const innerRingMesh = new THREE.Mesh(innerRingGeo, innerRingMat)
    innerRingMesh.raycast = _noRaycast
    innerRingMesh.rotation.x = Math.PI / 2
    innerRingMesh.userData = { isBag: true, isRing: true, baseOpacity: l1RingOpacity }
    group.add(innerRingMesh)

    // 2. Katman 2 (Orta Metamorfoz Orb - R2) — Orta yoğunluk
    const midBagGeo = new THREE.SphereGeometry(middleBagRadius, 48, 36)
    const midBagMat = new THREE.MeshBasicMaterial({
      color: core,
      transparent: true,
      opacity: l2BagOpacity,
      blending: isDark ? THREE.AdditiveBlending : THREE.NormalBlending,
      depthWrite: false,
      side: THREE.BackSide,
    })
    const midBagMesh = new THREE.Mesh(midBagGeo, midBagMat)
    midBagMesh.raycast = _noRaycast
    midBagMesh.renderOrder = -2002
    midBagMesh.userData = { isBag: true, isMidBag: true, baseOpacity: l2BagOpacity }
    group.add(midBagMesh)

    const midWireGeo = new THREE.SphereGeometry(middleBagRadius * 1.002, 22, 16)
    const midWireMat = new THREE.MeshBasicMaterial({
      color: glow,
      wireframe: true,
      transparent: true,
      opacity: l2WireOpacity,
      blending: isDark ? THREE.AdditiveBlending : THREE.NormalBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
    const midWireMesh = new THREE.Mesh(midWireGeo, midWireMat)
    midWireMesh.raycast = _noRaycast
    midWireMesh.renderOrder = -2001
    midWireMesh.userData = { isBag: true, isMidBag: true, baseOpacity: l2WireOpacity }
    group.add(midWireMesh)

    const midRingGeo = new THREE.TorusGeometry(middleBagRadius, 0.8, 8, 64)
    const midRingMat = new THREE.MeshBasicMaterial({
      color: glow,
      transparent: true,
      opacity: l2RingOpacity,
      blending: isDark ? THREE.AdditiveBlending : THREE.NormalBlending,
      depthWrite: false,
    })
    const midRingMesh = new THREE.Mesh(midRingGeo, midRingMat)
    midRingMesh.raycast = _noRaycast
    midRingMesh.rotation.x = Math.PI / 2 + 0.35
    midRingMesh.rotation.y = 0.25
    midRingMesh.userData = { isBag: true, isRing: true, baseOpacity: l2RingOpacity }
    group.add(midRingMesh)

    // 3. Katman 3 (Dış Metamorfoz / Genesis Orb - R3) — Eterik dış kabuk
    const outerBagGeo = new THREE.SphereGeometry(outerBagRadius, 48, 36)
    const outerBagMat = new THREE.MeshBasicMaterial({
      color: core,
      transparent: true,
      opacity: l3BagOpacity,
      blending: isDark ? THREE.AdditiveBlending : THREE.NormalBlending,
      depthWrite: false,
      side: THREE.BackSide,
    })
    const outerBagMesh = new THREE.Mesh(outerBagGeo, outerBagMat)
    outerBagMesh.raycast = _noRaycast
    outerBagMesh.renderOrder = -2004
    outerBagMesh.userData = { isBag: true, isOuterBag: true, baseOpacity: l3BagOpacity }
    group.add(outerBagMesh)

    const outerWireGeo = new THREE.SphereGeometry(outerBagRadius * 1.002, 26, 18)
    const outerWireMat = new THREE.MeshBasicMaterial({
      color: glow,
      wireframe: true,
      transparent: true,
      opacity: l3WireOpacity,
      blending: isDark ? THREE.AdditiveBlending : THREE.NormalBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
    const outerWireMesh = new THREE.Mesh(outerWireGeo, outerWireMat)
    outerWireMesh.raycast = _noRaycast
    outerWireMesh.renderOrder = -2003
    outerWireMesh.userData = { isBag: true, isOuterBag: true, baseOpacity: l3WireOpacity }
    group.add(outerWireMesh)

    const outerRingGeo = new THREE.TorusGeometry(outerBagRadius, 0.9, 8, 64)
    const outerRingMat = new THREE.MeshBasicMaterial({
      color: glow,
      transparent: true,
      opacity: l3RingOpacity,
      blending: isDark ? THREE.AdditiveBlending : THREE.NormalBlending,
      depthWrite: false,
    })
    const outerRingMesh = new THREE.Mesh(outerRingGeo, outerRingMat)
    outerRingMesh.raycast = _noRaycast
    outerRingMesh.rotation.x = Math.PI / 2 - 0.35
    outerRingMesh.rotation.y = -0.25
    outerRingMesh.userData = { isBag: true, isRing: true, baseOpacity: l3RingOpacity }
    group.add(outerRingMesh)

    // Orb yarıçapı değiştiğinde (Aralık modu) küre/wire/ring görsellerini
    // yeniden inşa etmeden ölçekleyebilmek için referansları sakla.
    const bagMeshes = [
      innerBagMesh,
      innerWireMesh,
      innerRingMesh,
      midBagMesh,
      midWireMesh,
      midRingMesh,
      outerBagMesh,
      outerWireMesh,
      outerRingMesh,
    ]
    for (const mesh of bagMeshes) {
      const key = mesh.userData.isOuterBag
        ? 'outerBagRadius'
        : mesh.userData.isMidBag
          ? 'middleBagRadius'
          : 'innerBagRadius'
      mesh.userData.bagRadiusKey = key
      mesh.userData.baseRadius =
        key === 'outerBagRadius'
          ? outerBagRadius
          : key === 'middleBagRadius'
            ? middleBagRadius
            : innerBagRadius
    }
    node.__bagMeshes = bagMeshes
  }

  group.add(visualGroup)
  group.userData = { ...(group.userData || {}), isNodeObject: true, node }
  return group
}

// ─── Kılcal Damar Geometrisi ──────────────────────────────────────────────────

// Basit seeded random — her link için tutarlı ama unique organik şekil
function makeRng(seed) {
  let s = Math.abs(seed) % 233280
  return () => {
    s = (s * 9301 + 49297) % 233280
    return s / 233280
  }
}

// String'den basit hash
function strHash(str) {
  let h = 0
  for (let i = 0; i < str.length; i++) {
    h = (h << 5) - h + str.charCodeAt(i)
    h |= 0
  }
  return Math.abs(h)
}

// ─── MemoryMapAmbience Sinaps Bağlantı Materyal Önbelleği ──────────────────────────
const _synapseMaterialCache = new Map()

// |affinity| değerleri çoğunlukla 0.5–1 bandında toplandığından, bu banttaki
// görsel farkı belirginleştirmek için kontrast genişletilir (0.5 → 0.2, 1 → 1.0).
function affinityVisualWeight(absAff) {
  if (absAff <= 0.5) return absAff * 0.4
  return 0.2 + (absAff - 0.5) * 1.6
}

// Relationship strength (0..2, başlangıç 1.0) → 0..1 görsel ağırlık
function strengthVisualWeight(strength) {
  const s = typeof strength === 'number' && Number.isFinite(strength) ? strength : 1.0
  return Math.min(1, Math.max(0, s / 2))
}

// Kenar parlaklığı: affinity (A) ve relationship strength (S) birleşimi.
// A görsel olarak baskın, S destekleyici katkı sağlar.
function combinedSynapseWeight(absAff, strength) {
  const affWeight = affinityVisualWeight(absAff)
  const strWeight = strengthVisualWeight(strength)
  return Math.min(1, affWeight * 0.65 + strWeight * 0.35)
}

// İlişki değeri kısa formatı: 0.8, -0.75, 1.25
function formatRelValue(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null
  return String(Number(value.toFixed(2)))
}

// Kenar etiketi: OPPOSES (A:0.8)(S:1.2)(St:1.3) — A: affinity, S: strength, St: stability
function buildRelationshipLabel(relType, affinity, strength, stability) {
  const parts = []
  const a = formatRelValue(affinity)
  const s = formatRelValue(strength)
  const st = formatRelValue(stability)
  if (a != null) parts.push(`(A:${a})`)
  if (s != null) parts.push(`(S:${s})`)
  if (st != null) parts.push(`(St:${st})`)
  return parts.length > 0 ? `${relType} ${parts.join('')}` : relType
}

function getSynapseMaterials(affinity, strength, isRecalled, isDark, accent, isReinterpretation = false) {
  const rawAff = typeof affinity === 'number' ? affinity : 0.0
  const absAff = Math.min(1.0, Math.max(0.0, Math.abs(rawAff)))
  const weight = combinedSynapseWeight(absAff, strength)
  const tier = Math.round(weight * 10)
  const key = `${isReinterpretation ? 'reint_' : ''}${isRecalled ? 'rec_' : ''}t${tier}_${isDark ? 'dark' : 'light'}_${accent.activeCore}`

  if (_synapseMaterialCache.has(key)) {
    return _synapseMaterialCache.get(key)
  }

  // Renk işarete göre değişmez; parlaklık yalnızca |affinity| ile ölçeklenir.
  // Reinterpretation (ikiz) bağı da sitenin global tema rengini kullanır.
  let haloColorHex, trackColorHex
  if (isReinterpretation) {
    haloColorHex = accent.activeGlow
    trackColorHex = isDark ? accent.activeCore : accent.deepMid
  } else if (absAff > 0.15) {
    haloColorHex = accent.activeGlow
    trackColorHex = isDark ? accent.deepMid : accent.activeCore
  } else {
    haloColorHex = accent.activeGlow
    trackColorHex = isDark ? accent.trackDark : accent.trackLight
  }

  const haloOpacity = isReinterpretation
    ? (isDark ? 0.85 : 0.65)
    : isRecalled
    ? (isDark ? 0.75 : 0.55)
    : 0.1 + weight * 0.65

  const trackOpacity = isReinterpretation
    ? (isDark ? 0.95 : 0.85)
    : isRecalled
    ? (isDark ? 0.9 : 0.8)
    : 0.22 + weight * 0.68

  const haloMat = new THREE.MeshBasicMaterial({
    color: haloColorHex,
    transparent: true,
    opacity: haloOpacity,
    blending: isDark || isRecalled || isReinterpretation ? THREE.AdditiveBlending : THREE.NormalBlending,
    depthWrite: false,
  })

  const trackMat = new THREE.MeshBasicMaterial({
    color: trackColorHex,
    transparent: true,
    opacity: trackOpacity,
    depthWrite: false,
  })

  const mats = {
    haloMat,
    trackMat,
  }

  _synapseMaterialCache.set(key, mats)
  return mats
}

const linkLabelCache = new Map()

function buildCapillaryObject(link) {
  const g = new THREE.Group()
  g.userData._built = false

  if (link && link.name && !link.isCoreLink) {
    const isReinterpretation = Boolean(
      link?.relType === 'REINTERPRETATION_OF' ||
        link?.name === 'REINTERPRETATION_OF' ||
        link?.type === 'REINTERPRETATION_OF'
    )
    const isRecalled = Boolean(
      link?.isRecalled || (link?.source?.isActive && link?.target?.isActive)
    )
    const displayName = isReinterpretation ? 'Reinterpretation' : link.name
    const { isGreenMode, customColor, isDarkMode } = useThemeStore.getState()
    const accent = deriveAccentPalette({ isGreenMode, customColor })
    const isDark = typeof useThemeStore !== 'undefined' ? isDarkMode : true
    const cacheKey = `${displayName}_${accent.base}_${isRecalled}_${isReinterpretation}_${isDark ? 'dark' : 'light'}`
    if (!linkLabelCache.has(cacheKey)) {
      const { canvas } = getStandardLinkLabelCanvas({
        displayName,
        accent,
        isRecalled,
        isReinterpretation,
        isDarkMode: isDark,
      })

      const tex = new THREE.CanvasTexture(canvas)
      tex.colorSpace = THREE.SRGBColorSpace
      tex.minFilter = THREE.LinearFilter

      const labelMat = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        depthTest: false,
        depthWrite: false,
      })

      const scaleX = (canvas.width / 400) * 44
      linkLabelCache.set(cacheKey, { mat: labelMat, width: scaleX })
    }

    const { mat, width } = linkLabelCache.get(cacheKey)
    const baseScale = isRecalled ? 2.5 : 2.05 // Recalled bağlantı blokçuğu belirgin şekilde daha büyük ve vurgulu
    const labelGeo = new THREE.PlaneGeometry(width * baseScale, 9.6 * baseScale)
    const labelMesh = new THREE.Mesh(labelGeo, mat)

    labelMesh.renderOrder = isRecalled ? 9999999 : 9999998
    labelMesh.userData = { isLinkLabel: true, link: link }
    labelMesh.visible = !memoryMapViewFlags.hideLinkLabels

    labelMesh.onBeforeRender = function (renderer, scene, camera) {
      this.quaternion.copy(camera.quaternion)
    }

    g.add(labelMesh)
  }

  g.userData = { ...(g.userData || {}), isLinkObject: true }
  return g
}

// Kademeli render: simülasyon 100 tick boyunca çalışır, ancak düğüm + tüp
// yalnızca belirlenen checkpoint tick'lerinde ekrana çizilir. Ara tick'lerde
// nodePositionUpdate true döner (pozisyon güncellenmez), linkPositionUpdate
// atlanır. Motor durduğunda her şey son kez tam kalitede çizilir.
let _tickCount = 0
let _engineRunning = true
let _dragging = false
// Fizik hesaplaması sürerken tüm node/link render'ı bastırılır.
let _suppressRender = false
let _initialSimDone = false
const RENDER_CHECKPOINTS = new Set([
  2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32, 34, 36, 38, 40, 42, 44, 46, 48, 50,
  52, 54, 56, 58, 60, 62, 64, 66, 68, 70, 72, 74, 76, 78, 80, 82, 84, 86, 88, 90, 92, 94, 96, 98,
  100,
])

// Temiz, organik kavisli sinaps hattı ve seyahat eden darbe küresi oluşturucu (MemoryMapAmbience stili)
function updateCapillaryPosition(obj, { start, end }, link) {
  // Fizik hesaplaması sürerken bağlantıları tamamen gizle.
  if (_suppressRender && !_dragging) {
    obj.visible = false
    return true
  }
  obj.visible = true
  // Kademeli render: initial simülasyon bittikten sonra checkpoint değilse tüp geometrisini atla.
  // İlk simülasyon ve drag sırasında her tick akıcı güncelle.
  if (_engineRunning && !_dragging && _initialSimDone && !RENDER_CHECKPOINTS.has(_tickCount)) {
    return true
  }
  let sv = new THREE.Vector3(start.x, start.y, start.z)
  let ev = new THREE.Vector3(end.x, end.y, end.z)

  const len = sv.distanceTo(ev)
  if (len < 1) return true

  const isRecalled = Boolean(link?.isRecalled || (link?.source?.isActive && link?.target?.isActive))

  const rawAff = typeof link?.affinity === 'number' ? link.affinity : 0.0
  const absAff = Math.min(1.0, Math.max(0.0, Math.abs(rawAff)))
  const rawStrength = typeof link?.strength === 'number' ? link.strength : 1.0
  const weight = combinedSynapseWeight(absAff, rawStrength)

  // Pozisyon cache — gereksiz yeniden çizimi önle
  const posKey = `${start.x.toFixed(0)},${start.y.toFixed(0)},${start.z?.toFixed(0) || 0},${end.x.toFixed(0)},${end.y.toFixed(0)},${end.z?.toFixed(0) || 0}_${isRecalled}_${rawAff.toFixed(1)}_${rawStrength.toFixed(2)}`
  if (obj.userData._posKey === posKey) return true
  obj.userData._posKey = posKey
  obj.userData.isRecalled = isRecalled
  obj.userData.synapseWeight = weight

  // Organik kavis için yay (MemoryMapAmbience beziere eğrisi gibi dışa doğru kavisli kubbe)
  const mid = new THREE.Vector3().addVectors(sv, ev).multiplyScalar(0.5)
  const dir = new THREE.Vector3().subVectors(ev, sv)
  const dirNorm = dir.clone().normalize()

  // Merkezden dışa doğru radyal yayılma vektörü
  const radial = mid.clone().normalize()
  const dot = radial.dot(dirNorm)
  const perp = radial.sub(dirNorm.clone().multiplyScalar(dot)).normalize()

  // Radyal yön hat doğrultusuna paralel kalırsa (ör. kök merkezli bağlar)
  // perp sıfıra yakın çıkıp NaN üretebilir; dirNorm'a dik güvenli bir vektöre düş.
  if (!Number.isFinite(perp.x) || !Number.isFinite(perp.y) || !Number.isFinite(perp.z) || perp.lengthSq() < 1e-6) {
    const ref = Math.abs(dirNorm.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0)
    perp.copy(new THREE.Vector3().crossVectors(dirNorm, ref).normalize())
  }

  // Paralel bağlar (aynı iki düğüm arasında birden fazla ilişki) için yelpaze:
  // her bağ, hat ekseni (dirNorm) etrafında farklı açıyla döndürülerek ayrı yöne kavislenir.
  const parallelCount = Number(link?.parallelCount) || 1
  const parallelIndex = Number(link?.parallelIndex) || 0
  if (parallelCount > 1) {
    const spread = THREE.MathUtils.degToRad(18)
    const fanAngle = (parallelIndex - (parallelCount - 1) / 2) * spread
    perp.applyAxisAngle(dirNorm, fanAngle)
  }

  // Tohum değerine göre kavis yönü ve dış bükey kubbe eğimi
  const seedVal = strHash(link?.id || link?.name || 'seed')
  const bowAmount = Math.min(len * 0.16, 42)
  mid.addScaledVector(perp, bowAmount)

  const curve = new THREE.QuadraticBezierCurve3(sv, mid, ev)
  obj.userData.curve = curve
  obj.userData.seed = (seedVal % 1000) / 1000

  // Önceki geometrileri temizle, etiketi koru
  const toRemove = []
  obj.children.forEach((c) => {
    if (c.userData && c.userData.isLinkLabel) {
      c.position.copy(curve.getPoint(0.5))
      c.position.y += 6
    } else {
      c.geometry?.dispose()
      toRemove.push(c)
    }
  })
  toRemove.forEach((c) => obj.remove(c))

  const isReinterpretation = Boolean(
    link?.name === 'REINTERPRETATION_OF' || link?.type === 'REINTERPRETATION_OF'
  )
  const { isGreenMode, customColor, isDarkMode } = useThemeStore.getState()
  const accent = deriveAccentPalette({ isGreenMode, customColor })
  const mats = getSynapseMaterials(rawAff, rawStrength, isRecalled, isDarkMode, accent, isReinterpretation)

  const intensity = isRecalled ? Math.max(0.7, weight) : weight

  // 1. Dış yumuşak ışıma kılıfı (Halo - MemoryMapAmbience filter="url(#synapseGlow)" stili)
  // Reinterpretation (ikiz) bağı, normal ilişkiyle aynı tema renginde olduğu için biraz daha kalındır.
  const haloRadius = isRecalled
    ? 3.6
    : isReinterpretation
      ? 2.2 + intensity * 3.0
      : 1.4 + intensity * 2.8
  const haloGeo = new THREE.TubeGeometry(curve, 28, haloRadius, 8, false)
  const haloMesh = new THREE.Mesh(haloGeo, mats.haloMat)
  haloMesh.renderOrder = isRecalled ? -980 : -1000
  obj.add(haloMesh)

  // 2. İç ana omurga yolu (Base track - MemoryMapAmbience stroke="var(--color-border)")
  const trackRadius = isRecalled
    ? 0.95
    : isReinterpretation
      ? 0.7 + intensity * 1.0
      : 0.38 + intensity * 0.75
  const trackGeo = new THREE.TubeGeometry(curve, 28, trackRadius, 8, false)
  const trackMesh = new THREE.Mesh(trackGeo, mats.trackMat)
  trackMesh.renderOrder = isRecalled ? -978 : -998
  obj.add(trackMesh)

  return true
}

// TopBar yüksekliği — CSS değişkeninden okunuyor
const TOPBAR_HEIGHT = 'var(--topbar-height)'

function NodeDetailPanel({ node, onClose, isTribeContext = false, relationships = [], onNavigate }) {
  const hasEntityRefs = Boolean(node?.localIdMap || node?.importantEntityId)
  const { data: resolvedEntities = null } = useQuery({
    queryKey: ['memoryNodeEntities', node?.id, node?.importantEntityId, node?.localIdMap],
    queryFn: async () => {
      const res = await actorApi.resolveMemoryNodeEntities({
        importantEntityId: node.importantEntityId ?? null,
        label: node.label ?? null,
        localIdMap: node.localIdMap ?? null,
      })
      return res?.data?.succeeded ? res.data.data : null
    },
    enabled: hasEntityRefs,
    staleTime: 5 * 60 * 1000,
  })
  const { t } = useTranslation()
  const { isDarkMode } = useThemeStore()
  const isRoot =
    node.label === 'Persona' ||
    node.label === 'TribePersona' ||
    Boolean(node.isRoot) ||
    (node.label === 'Tribe' && node.isRoot)
  const { core, glow } = getNeuronColor(node.label, isRoot)
  const nodeMentions = useMemo(() => buildNodeMentions(node, resolvedEntities), [node, resolvedEntities])
  // The node label is the type of its platform entity (Actor/Tribe).
  const impId = typeof node.importantEntityId === 'string' ? node.importantEntityId.toLowerCase() : ''
  const impType = typeof node.label === 'string' ? node.label.toLowerCase() : ''
  const importantActor = impId && impType === 'actor' ? resolvedEntities?.actor?.[impId] || null : null
  const importantTribe = impId && impType === 'tribe' ? resolvedEntities?.tribe?.[impId] || null : null
  const isImportantDeleted = Boolean(impId && (impType === 'actor' || impType === 'tribe') && !importantActor && !importantTribe)

  const relChipStyle = {
    fontSize: 11,
    fontWeight: 700,
    color: isDarkMode ? '#cbd5e1' : '#374151',
    background: 'transparent',
    border: isDarkMode ? '1px solid rgba(255, 255, 255, 0.08)' : '1px solid rgba(59, 130, 246, 0.25)',
    borderRadius: 999,
    padding: '1px 7px',
    flexShrink: 0,
  }

  const visibleEntries = Object.entries(node).filter(([key, value]) => {
    if (key === 'embeddingPreview') {
      return Array.isArray(value) && value.length > 0
    }
    if (
      [
        'id',
        'x',
        'y',
        'z',
        'vx',
        'vy',
        'vz',
        'fx',
        'fy',
        'fz',
        'index',
        'name',
        'label',
        'val',
        'color',
        'isRoot',
        'isCore',
        'embedding',
        '__indexColor',
        '__threeObj',
        'isActive',
        'isTribeContext',
        'bagRadius',
        'innerBagRadius',
        'middleBagRadius',
        'outerBagRadius',
        'coreOrbitRadius',
        'layer2OrbitRadius',
        'layer3OrbitRadius',
        'historicalOrbitRadius',
        'outerOrbitMin',
        'orbTargetRadius',
        'orbDirX',
        'orbDirY',
        'orbDirZ',
        'isHistorical',
        'orbLayer',
        'avatarUrl',
        'duplicateKey',
        'duplicateCount',
        'isDuplicateFollower',
        'duplicateLeader',
        'duplicateFollowers',
        'duplicateOffset',
        'localIdMap',
        'importantEntityId',
        'referencedId',
        'referencedType',
        'resolvedEntities',
      ].includes(key) ||
      typeof value === 'object'
    )
      return false
    return true
  })

  return (
    <ModalPortal>
      <div
        className="modal-overlay modal-overlay--tall mind-node-modal-overlay"
        onClick={onClose}
        style={{
          zIndex: 100000,
          animation: 'fadeIn 0.15s ease',
        }}
      >
        <div
          className="mind-node-panel"
          onClick={(e) => e.stopPropagation()}
          style={{
            width: '100%',
            maxWidth: 540,
            maxHeight: 'calc(100vh - var(--modal-top-tall) - var(--modal-edge))',
            display: 'flex',
            flexDirection: 'column',
            background: isDarkMode ? 'rgba(9, 9, 11, 0.96)' : 'rgba(255, 255, 255, 0.96)',
            backdropFilter: 'blur(36px)',
            WebkitBackdropFilter: 'blur(36px)',
            border: isDarkMode
              ? '1px solid rgba(255, 255, 255, 0.08)'
              : '1px solid rgba(0, 0, 0, 0.12)',
            borderTop: `4px solid ${core}`,
            borderRadius: 20,
            boxShadow: isDarkMode
              ? '0 24px 64px rgba(0, 0, 0, 0.85)'
              : '0 24px 64px rgba(0, 0, 0, 0.15)',
            overflow: 'hidden',
            fontFamily: 'Inter, sans-serif',
            color: isDarkMode ? '#f8fafc' : '#111827',
          }}
        >
        {/* Modal Başlığı */}
        <div
          className="mind-node-panel-header"
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            padding: '22px 24px 18px 24px',
            flexShrink: 0,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, minWidth: 0 }}>
            <div
              style={{
                width: 14,
                height: 14,
                borderRadius: '50%',
                background: core,
                boxShadow: `0 0 16px ${glow}`,
                flexShrink: 0,
              }}
            />
            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  fontSize: 11,
                  color: core,
                  fontWeight: 800,
                  letterSpacing: '0.08em',
                  textTransform: 'uppercase',
                }}
              >
                {getNodeLabelText(node.label, isRoot, isTribeContext)}
              </div>
              <div
                style={{
                  fontSize: 19,
                  fontWeight: 700,
                  marginTop: 2,
                  lineHeight: 1.3,
                  wordBreak: 'break-word',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  flexWrap: 'wrap',
                }}
              >
                <span>{node.name || t('memoryMap.unknown_node')}</span>
                {importantActor && <ActorMinimalCard actor={importantActor} variant="inline" />}
                {importantTribe && <TribeMinimalCard tribe={importantTribe} variant="inline" />}
                {isImportantDeleted && (
                  <span
                    style={{
                      fontSize: 12,
                      fontWeight: 400,
                      color: isDarkMode ? 'rgba(255,255,255,0.55)' : 'rgba(0,0,0,0.5)',
                      fontStyle: 'italic',
                    }}
                  >
                    {t('mention.deleted')}
                  </span>
                )}
                <span
                  style={{
                    fontSize: 13,
                    fontWeight: 600,
                    color: isDarkMode ? '#94a3b8' : '#64748b',
                    letterSpacing: '0.01em',
                  }}
                >
                  [{t('memoryMap.version')} : {node.personaVersion || 1}]
                </span>
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label={t('common.close')}
            style={{
              background: 'transparent',
              border: 'none',
              borderRadius: '50%',
              width: 32,
              height: 32,
              color: isDarkMode ? '#fff' : '#000',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
              marginLeft: 12,
              transition: 'background 0.15s ease',
            }}
          >
            ✕
          </button>
        </div>

        {/* Kaydırılabilir İçerik */}
        <div
          className="mind-node-scroll"
          style={{
            flex: 1,
            overflowY: 'auto',
            margin: '16px 24px 20px',
            padding: '4px 4px 0 0',
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
          }}
        >
          {visibleEntries.length === 0 ? (
            <div
              style={{
                textAlign: 'center',
                padding: '24px 12px',
                color: isDarkMode ? 'rgba(255, 255, 255, 0.5)' : 'rgba(0, 0, 0, 0.45)',
                fontSize: 13,
              }}
            >
              {t('memoryMap.no_extra_props')}
            </div>
          ) : (
            <div>
              {visibleEntries.map(([key, value]) => {
                const Icon =
                  key === 'lastUpdated'
                    ? CalendarFold
                    : key === 'description'
                      ? BookOpen
                      : key === 'personaVersion'
                        ? RotateCcwClock
                        : key === 'embeddingPreview'
                          ? Brain
                          : null
                const label =
                  key === 'lastUpdated'
                    ? t('card.updated_at')
                    : key === 'description'
                      ? t('memoryMap.description')
                      : key === 'personaVersion'
                        ? t('memoryMap.persona_version')
                        : key === 'embeddingPreview'
                          ? t('memoryMap.embedding_preview')
                          : key
                const displayValue =
                  key === 'lastUpdated' && typeof value === 'number'
                    ? <span className="date-text">{formatDateTime(value)}</span>
                    : key === 'embeddingPreview' && Array.isArray(value)
                      ? <span style={{ fontFamily: 'monospace', fontSize: 11.5, wordBreak: 'break-all', opacity: 0.9 }}>{value.map((v) => Number(v).toFixed(3)).join(', ')}, ...</span>
                      : key === 'description'
                        ? <MentionText text={String(value)} mentions={nodeMentions} />
                        : String(value)
                return (
                  <div key={key} className="card-detail-row">
                    <div className="card-detail-row__label">
                      {Icon && <Icon size={14} className="card-detail-row__icon" style={{ flexShrink: 0 }} />}
                      <span>{label}</span>
                    </div>
                    <div className={`card-detail-row__value${key === 'description' ? ' is-multiline' : ''}`}>
                      {displayValue}
                    </div>
                  </div>
                )
              })}
            </div>
          )}

          {/* Facet'ler: compaction'ın kavrama eklediği bakış açıları */}
          {Array.isArray(node.facets) && node.facets.length > 0 && (
            <div>
              <div
                style={{
                  fontSize: 11,
                  fontWeight: 800,
                  letterSpacing: '0.08em',
                  textTransform: 'uppercase',
                  color: core,
                  marginBottom: 8,
                }}
              >
                {t('memoryMap.facets')} · {node.facets.length}
              </div>
              {node.facets.map((facet, i) => (
                <div
                  key={`${i}-${facet}`}
                  className="card-detail-row__value is-multiline"
                  style={{
                    border: isDarkMode
                      ? '1px solid rgba(255, 255, 255, 0.08)'
                      : '1px solid rgba(0, 0, 0, 0.08)',
                    borderRadius: 10,
                    padding: '9px 12px',
                    marginBottom: 6,
                    fontSize: 13,
                  }}
                >
                  <MentionText text={String(facet)} mentions={nodeMentions} />
                </div>
              ))}
            </div>
          )}

          {/* İlişkiler: bu düğüme bağlı kenarlar + A (affinity) / S (strength) / stability değerleri */}
          <div>
            <div
              style={{
                fontSize: 11,
                fontWeight: 800,
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
                color: core,
                marginBottom: 8,
              }}
            >
              {t('memoryMap.relationships')} · {relationships.length}
            </div>
            {relationships.length === 0 ? (
              <div
                style={{
                  fontSize: 13,
                  color: isDarkMode ? 'rgba(255, 255, 255, 0.5)' : 'rgba(0, 0, 0, 0.45)',
                }}
              >
                {t('memoryMap.no_relationships')}
              </div>
            ) : (
              relationships.map((rel) => {
                const { core: relDot } = getNeuronColor(rel.otherLabel, rel.otherIsRoot)
                const aff = formatRelValue(rel.affinity)
                const str = formatRelValue(rel.strength)
                const stb = formatRelValue(rel.stability)
                return (
                  <div
                    key={rel.key}
                    className="mind-rel-row"
                    style={{
                      background: 'transparent',
                      border: isDarkMode
                        ? '1px solid rgba(255, 255, 255, 0.08)'
                        : '1px solid rgba(0, 0, 0, 0.08)',
                      borderRadius: 10,
                      padding: '9px 12px',
                      marginBottom: 6,
                    }}
                  >
                    <span
                      className="mind-rel-type"
                      style={{
                        fontSize: 12.5,
                        fontWeight: 800,
                        color: core,
                        letterSpacing: '0.02em',
                      }}
                    >
                      {rel.relType}
                    </span>
                    <span style={{ display: 'flex', gap: 5, flexShrink: 0 }}>
                      {aff != null && <span style={relChipStyle}>Affinity:{aff}</span>}
                      {str != null && <span style={relChipStyle}>Strength:{str}</span>}
                      {stb != null && <span style={relChipStyle}>Stability:{stb}</span>}
                    </span>
                    <span
                      className="mind-rel-target"
                      role={onNavigate ? 'button' : undefined}
                      tabIndex={onNavigate ? 0 : undefined}
                      style={{ cursor: onNavigate ? 'pointer' : undefined }}
                      onClick={
                        onNavigate
                          ? (e) => {
                              e.stopPropagation()
                              onNavigate(rel.otherId)
                            }
                          : undefined
                      }
                      onKeyDown={
                        onNavigate
                          ? (e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault()
                                e.stopPropagation()
                                onNavigate(rel.otherId)
                              }
                            }
                          : undefined
                      }
                    >
                      {rel.direction === 'out' ? (
                        <ArrowRight size={13} strokeWidth={2.2} style={{ opacity: 0.65, flexShrink: 0 }} />
                      ) : (
                        <ArrowLeft size={13} strokeWidth={2.2} style={{ opacity: 0.65, flexShrink: 0 }} />
                      )}
                      <span
                        style={{
                          width: 7,
                          height: 7,
                          borderRadius: '50%',
                          background: relDot,
                          boxShadow: `0 0 6px ${relDot}`,
                          flexShrink: 0,
                        }}
                      />
                      <span
                        style={{
                          fontSize: 12.5,
                          fontWeight: 600,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {rel.otherName}
                      </span>
                    </span>
                  </div>
                )
              })
            )}
          </div>
        </div>
      </div>
    </div>
  </ModalPortal>
  )
}

// PC görünüm anahtarı: küçük, seçilebilir (checkbox benzeri) toggle butonu
function MemoryMapToggle({ active, onClick, label, icon, shortLabel }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      title={label}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 5,
        height: 26,
        padding: '0 8px',
        borderRadius: 7,
        border: `1px solid ${active ? 'var(--color-primary)' : 'var(--color-border)'}`,
        background: active ? 'var(--color-primary)' : 'transparent',
        color: active ? '#ffffff' : 'var(--color-text-secondary)',
        fontSize: 10.5,
        fontWeight: 600,
        letterSpacing: '0.02em',
        whiteSpace: 'nowrap',
        cursor: 'pointer',
        transition: 'all 0.18s ease',
        flexShrink: 0,
      }}
    >
      {icon}
      <span className="mind-toggle-label">{label}</span>
      {shortLabel ? <span className="mind-toggle-label-short">{shortLabel}</span> : null}
    </button>
  )
}

// Legend tıklama filtresi: seçilen düğüm tipi dışındaki her şey görünmez olur
const GRAPH_TYPE_MATCHERS = {
  recalled: (n) => Boolean(n.isActive),
  root: (n) => Boolean(n.isRoot),
  core: (n) => n.label === 'Core',
  historical: (n) =>
    n.label === 'HistoricalPersona' ||
    n.label === 'HistoricalCore' ||
    n.label === 'HistoricalTribePersona',
  tribe: (n) => n.label === 'Tribe' && !n.isRoot,
  person: (n) => n.label === 'Actor' || n.label === 'User' || n.label === 'Bot',
  thought: (n) =>
    n.label === 'GeneralThought' ||
    n.label === 'Topic' ||
    n.label === 'Concept' ||
    n.label === 'Thought',
}

export default function MemoryMapPage() {
  const { t } = useTranslation()
  const [searchParams] = useSearchParams()
  const location = useLocation()
  const actorId = searchParams.get('actorId')
  const tribeId = searchParams.get('tribeId')
  const focusNodeParam = searchParams.get('focusNode')
  const queryName =
    searchParams.get('name') || location.state?.name || location.state?.profileName || null
  const contextTitle =
    searchParams.get('contextTitle') ||
    searchParams.get('title') ||
    location.state?.contextTitle ||
    location.state?.title ||
    location.state?.proposition ||
    null

  // Comma-separated Neo4j node UUIDs to highlight (directly from searchParams)
  const highlightIds = useMemo(() => {
    const raw = searchParams.get('highlightIds') || ''
    return new Set(
      raw
        ? raw
            .split(',')
            .map((id) => id.trim())
            .filter(Boolean)
        : []
    )
  }, [searchParams])
  const navigate = useNavigate()

  const { data: profileData } = useQuery({
    queryKey: ['memoryMapProfile', actorId ? 'actor' : 'tribe', actorId || tribeId],
    queryFn: async () => {
      const res = actorId ? await actorApi.getProfile(actorId) : await tribeApi.getTribe(tribeId)
      if (res?.data?.succeeded) {
        return res.data.data
      }
      return null
    },
    enabled: Boolean(actorId || tribeId),
  })

  const rootName =
    profileData?.profileName || profileData?.tribeName || profileData?.name || queryName || ''

  const isTribeMemoryMap = Boolean(tribeId)
  const isBotMemoryMap = !isTribeMemoryMap && profileData?.discriminator === 'Bot'

  const memoryMapMemoryEmblems = useMemo(() => {
    if (!profileData || (!isTribeMemoryMap && !isBotMemoryMap)) return []
    return getMemoryEmblems(isTribeMemoryMap ? profileData : profileData.botSettings, t)
  }, [profileData, isTribeMemoryMap, isBotMemoryMap, t])

  const {
    data: rawData = [],
    isLoading,
    isError,
    error: memoryError,
  } = useQuery({
    queryKey: ['memoryMapMemory', actorId ? 'actor' : 'tribe', actorId || tribeId],
    queryFn: async () => {
      const res = actorId
        ? await actorApi.getFullMemory(actorId)
        : await tribeApi.getFullMemory(tribeId)
      if (res?.data?.succeeded) {
        if (!res.data.data) return []
        try {
          return JSON.parse(res.data.data)
        } catch (e) {
          console.error('Failed to parse neo4j output:', e)
          throw new Error(t('memoryMap.parse_error'))
        }
      }
      throw new Error(
        res?.data?.errors?.[0]?.description || t('memoryMap.fetch_error')
      )
    },
    enabled: Boolean(actorId || tribeId),
  })

  const isGreenMode = useThemeStore((s) => s.isGreenMode)
  const isDarkMode = useThemeStore((s) => s.isDarkMode)
  const customColor = useThemeStore((s) => s.customColor)
  const accent = useMemo(
    () => deriveAccentPalette({ isGreenMode, customColor }),
    [isGreenMode, customColor]
  )

  const bgColor = isDarkMode ? '#09090b' : '#f8fafc'
  const headerBg = isDarkMode ? 'rgba(9, 9, 11, 0.85)' : 'rgba(255, 255, 255, 0.88)'
  const borderColor = isDarkMode ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.08)'

  useEffect(() => {
    linkLabelCache.clear()
    nodeTextureCache.clear()
    nodeBadgeCache.clear()
    clearStandardLabelCaches()
    _synapseMaterialCache.clear()
    if (fgRef.current && typeof fgRef.current.refresh === 'function') {
      fgRef.current.refresh()
    }
  }, [accent, isDarkMode, isGreenMode])

  const [selectedNode, setSelectedNode] = useState(null)
  // Legend tip filtresi: null → tümü görünür; seçili tip dışındakiler gizlenir
  const [graphTypeFilter, setGraphTypeFilter] = useState(null)
  // Topoloji versiyon filtresi: null → tüm versiyonlar; sayı → sadece o versiyonun düğümleri
  const [graphVersionFilter, setGraphVersionFilter] = useState(null)
  const [isVersionDropdownOpen, setIsVersionDropdownOpen] = useState(false)
  const versionDropdownRef = useRef(null)
  const [nodeSearch, setNodeSearch] = useState('')
  // Anılar paneli filtre durumu: düğüm tipi çipleri + versiyon çipleri + sıralama
  const [memFilterOpen, setMemFilterOpen] = useState(false)
  const [memNodeTypes, setMemNodeTypes] = useState(() => new Set())
  const [memVersions, setMemVersions] = useState(() => new Set())
  const [memSortBy, setMemSortBy] = useState('')
  const memFilterRef = useRef(null)
  const [memStatsOpen, setMemStatsOpen] = useState(false)
  const memStatsRef = useRef(null)
  const [isNodeListCollapsed, setIsNodeListCollapsed] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(max-width: 640px)').matches
  )

  // PC/mobil görünüm anahtarları: bağlantı/düğüm etiketlerini gizle, ağı kilitle.
  // Değerler localStorage'da saklanır (memory map page için kalıcı). Kayıt yoksa null
  // kalır; geçerli varsayılanlar aşağıdaki "effective" değerlerle belirlenir ve
  // kullanıcı değiştirene kadar tarayıcıya yazılmaz.
  const [hideLinkLabels, setHideLinkLabels] = useState(() => {
    if (typeof window === 'undefined') return null
    const raw = window.localStorage.getItem('memoryMapView.hideLinkLabels')
    return raw === null ? null : raw === '1'
  })
  const [hideNodeLabels, setHideNodeLabels] = useState(() => {
    if (typeof window === 'undefined') return null
    const raw = window.localStorage.getItem('memoryMapView.hideNodeLabels')
    return raw === null ? null : raw === '1'
  })
  const [lockGraph, setLockGraph] = useState(() => {
    if (typeof window === 'undefined') return null
    const raw = window.localStorage.getItem('memoryMapView.lockGraph')
    return raw === null ? null : raw === '1'
  })
  // Fizik hesaplaması sürerken render tamamen durdurulur ve loading gösterilir.
  const [isPhysicsRunning, setIsPhysicsRunning] = useState(true)
  const isPhysicsRunningRef = useRef(true)
  const updatePhysicsRunning = useCallback((running) => {
    if (isPhysicsRunningRef.current === running) return
    isPhysicsRunningRef.current = running
    setIsPhysicsRunning(running)
  }, [])
  const [spacingSetting, setSpacingSetting] = useState(() => {
    const raw =
      typeof window !== 'undefined' ? window.localStorage.getItem('memoryMapView.spacingSetting') : null
    return SPACING_OPTIONS.includes(raw) ? raw : 'auto'
  })
  // Opt modu (2D / 3D): İlk girişte her zaman 2D açılır. Kullanıcı 3D'ye geçerse bu tercih
  // localStorage'a yazılır ve sonraki girişlerde korunur.
  const [optMode, setOptMode] = useState(() => {
    if (typeof window === 'undefined') return true
    const raw = window.localStorage.getItem('memoryMapView.optMode')
    if (raw === '3d') return false
    if (raw === '2d') return true
    return true
  })
  const effectiveOpt2DRef = useRef(false)
  // 2D Opt modda bağlantı ve düğüm etiketleri varsayılan olarak kapalıdır (null → kapalı, hover'da görünür);
  // kullanıcı manuel değiştirirse localStorage'a kaydedilir.
  const [hideLinkLabels2D, setHideLinkLabels2D] = useState(() => {
    if (typeof window === 'undefined') return null
    const raw = window.localStorage.getItem('memoryMapView.hideLinkLabels2D')
    return raw === null ? null : raw === '1'
  })
  const [hideNodeLabels2D, setHideNodeLabels2D] = useState(() => {
    if (typeof window === 'undefined') return null
    const raw = window.localStorage.getItem('memoryMapView.hideNodeLabels2D')
    return raw === null ? null : raw === '1'
  })
  // 2D'de 1. tık hover efektini kalıcı sabitler, aynı düğüme 2. tık detay modalını açar.
  const [pinnedNode2D, setPinnedNode2D] = useState(null)
  const pinnedNode2DRef = useRef(null)
  const focusCloseBtnRef = useRef(null)
  const [hoveredNode2D, setHoveredNode2D] = useState(null)
  const [hoveredLink2D, setHoveredLink2D] = useState(null)
  const [selectedLink2D, setSelectedLink2D] = useState(null)
  const [avatarTick, setAvatarTick] = useState(0)

  // İlk giriş varsayılanları: ağ kilitli, aralık otomatik (etiket varsayılanları 2D/3D'ye göre aşağıda hesaplanır).
  const effectiveLockGraph = lockGraph ?? true
  const effectiveLockGraphRef = useRef(effectiveLockGraph)
  useEffect(() => {
    effectiveLockGraphRef.current = effectiveLockGraph
  }, [effectiveLockGraph])
  const effectiveSpacingSetting = spacingSetting ?? 'auto'
  // Mobilde yatay kaydırılabilen görünüm anahtarları için kaydıraç durumu
  const viewTogglesRef = useRef(null)
  const [viewScroll, setViewScroll] = useState({ scrollable: false, left: 0, width: 100 })
  // Mobilde yatay kaydırılabilen legend (Recalled/Persona/...) için kaydıraç durumu
  const legendItemsRef = useRef(null)
  const [legendScroll, setLegendScroll] = useState({ scrollable: false, left: 0, width: 100 })

  // Kullanıcı bir anahtarı değiştirdiğinde (null değilken) localStorage'a yaz.
  useEffect(() => {
    if (typeof window === 'undefined') return
    if (hideLinkLabels !== null)
      window.localStorage.setItem('memoryMapView.hideLinkLabels', hideLinkLabels ? '1' : '0')
    if (hideNodeLabels !== null)
      window.localStorage.setItem('memoryMapView.hideNodeLabels', hideNodeLabels ? '1' : '0')
    if (hideLinkLabels2D !== null)
      window.localStorage.setItem('memoryMapView.hideLinkLabels2D', hideLinkLabels2D ? '1' : '0')
    if (hideNodeLabels2D !== null)
      window.localStorage.setItem('memoryMapView.hideNodeLabels2D', hideNodeLabels2D ? '1' : '0')
    if (lockGraph !== null)
      window.localStorage.setItem('memoryMapView.lockGraph', lockGraph ? '1' : '0')
    if (spacingSetting !== null)
      window.localStorage.setItem('memoryMapView.spacingSetting', spacingSetting)
    if (optMode !== null)
      window.localStorage.setItem('memoryMapView.optMode', optMode ? '2d' : '3d')
  }, [
    hideLinkLabels,
    hideNodeLabels,
    hideLinkLabels2D,
    hideNodeLabels2D,
    lockGraph,
    spacingSetting,
    optMode,
  ])

  const fgRef = useRef()
  const containerRef = useRef()
  const memBtnRef = useRef(null)
  const isInitialZoomRef = useRef(true)
  const snapOrbOnStopRef = useRef(true)
  const initialSimDoneRef = useRef(false)
  const simulatedDataRef = useRef(null)
  const simSafetyTimerRef = useRef(null)
  const simForcedStoppedRef = useRef(false)
  const hoveredLinkRef = useRef(null)
  const selectedLinkRef = useRef(null)
  const selectedNodeRef = useRef(null)
  const [dimensions, setDimensions] = useState(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 1200,
    height: typeof window !== 'undefined' ? Math.max(400, window.innerHeight - 56) : 800,
  }))
  const [windowWidth, setWindowWidth] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1200
  )
  useEffect(() => {
    const onResize = () => setWindowWidth(window.innerWidth)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])
  const isMobileScreen = windowWidth <= 768

  // Ağı kilitle: kütüphanede enableNodeDrag triggerUpdate:false olduğundan prop
  // değişimi drag kontrollerini yeniden kurmaz. lockGraph değişince graphData
  // referansını tazeleriz ki enableNodeDrag yeni değeriyle drag kontrolleri
  // yeniden kurulsun. Re-init sırasında cooldownTicks=0 (cooldownOverride) ile
  // motor anında durur; geçiş görünmez olur, düğümler oynar/sıçramaz.
  // Node nesneleri aynı kaldığından konumlar korunur.
  const [cooldownOverride, setCooldownOverride] = useState(null)
  const cooldownOverrideTimerRef = useRef(null)
  const lockInitRef = useRef(true)
  useEffect(() => {
    if (lockInitRef.current) {
      lockInitRef.current = false
      return
    }
    // Düğümleri sabitle / serbest bırak (kullanıcı kilit butonuna bastığında)
    // Kilitlendiğinde o anki koordinatlarda anında dondur (yeniden hesaplama yapma)
    const fg = fgRef.current
    const nodes = graphData.nodes
    const is2D = effectiveOpt2DRef.current
    if (nodes && nodes.length > 0) {
      if (effectiveLockGraph) {
        clampNodesToOrbBoundaries(nodes, undefined, is2D)
      }
      for (const n of nodes) {
        if (effectiveLockGraph) {
          if (n.isDuplicateFollower && n.duplicateLeader) {
            const leader = n.duplicateLeader
            const off = n.duplicateOffset || DUPLICATE_RIGID_DEFAULT_OFFSET
            n.x = (leader.x || 0) + off.x
            n.y = (leader.y || 0) + off.y
            n.z = is2D ? 0 : (leader.z || 0) + off.z
          }
          n.fx = n.x
          n.fy = n.y
          if (!is2D) n.fz = n.z
          n.vx = 0
          n.vy = 0
          n.vz = 0
        } else if (n.isRoot) {
          // Kök her zaman merkezde kalır; orb ve kamera kaymaz.
          n.x = 0
          n.y = 0
          n.z = 0
          n.fx = 0
          n.fy = 0
          if (!is2D) n.fz = 0
          n.vx = 0
          n.vy = 0
          n.vz = 0
        } else {
          n.fx = undefined
          n.fy = undefined
          n.fz = undefined
        }
      }
      if (effectiveLockGraph) {
        _suppressRender = false
        updatePhysicsRunning(false)
        setGraphObjectsVisible(fg, true)
      } else if (fg && typeof fg.d3ReheatSimulation === 'function') {
        _suppressRender = true
        updatePhysicsRunning(true)
        setTimeout(() => fg.d3ReheatSimulation(), 50)
      }
    }
  }, [effectiveLockGraph, updatePhysicsRunning])

  useEffect(() => () => clearTimeout(cooldownOverrideTimerRef.current), [])

  // Düğüm tipi veya versiyon filtresi seçildiğinde (Recalled, Persona, Core, Historical, Tribe, Person, Thought, v1, v2...),
  // filtrelenen düğümlerin uzaydaki orijinal pozisyonlarını korumak ve ağın deforme olmasını
  // engellemek için lock (kilit) modu otomatik olarak devreye sokulur.
  const prevLockBeforeFilterRef = useRef(null)
  useEffect(() => {
    const hasFilter = Boolean(graphTypeFilter) || graphVersionFilter !== null
    if (hasFilter) {
      if (prevLockBeforeFilterRef.current === null) {
        prevLockBeforeFilterRef.current = lockGraph
      }
      setLockGraph(true)
    } else if (prevLockBeforeFilterRef.current !== null) {
      setLockGraph(prevLockBeforeFilterRef.current)
      prevLockBeforeFilterRef.current = null
    }
  }, [graphTypeFilter, graphVersionFilter])

  // Mobilde yatay kaydırılabilen görünüm anahtarları: kaydıraç konumunu takip et
  useEffect(
    () => attachHorizontalScroll(viewTogglesRef.current, setViewScroll),
    [effectiveSpacingSetting]
  )

  // Mobilde legend (Recalled/Persona/Core/Tribe/Person/Thought) yatay kaydırma göstergesi
  useEffect(() => attachHorizontalScroll(legendItemsRef.current, setLegendScroll), [])

  // Topoloji mini versiyon dropdown'ı: dış tıklamada kapat
  useEffect(() => {
    if (!isVersionDropdownOpen) return
    const handleClickOutside = (e) => {
      if (versionDropdownRef.current && !versionDropdownRef.current.contains(e.target)) {
        setIsVersionDropdownOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('touchstart', handleClickOutside)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('touchstart', handleClickOutside)
    }
  }, [isVersionDropdownOpen])

  // Anılar paneli filtre dropdown'ı: dış tıklamada kapat
  useEffect(() => {
    const handler = (e) => {
      if (memFilterRef.current && !memFilterRef.current.contains(e.target)) {
        setMemFilterOpen(false)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  // Hafıza ayarları dropdown'ı: dış tıklama ve Escape ile kapat
  useEffect(() => {
    if (!memStatsOpen) return
    const handlePointerDown = (e) => {
      if (memStatsRef.current && !memStatsRef.current.contains(e.target)) {
        setMemStatsOpen(false)
      }
    }
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setMemStatsOpen(false)
    }
    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [memStatsOpen])

  // Mobilde "Anılar" paneli butonun hemen altında açılsın (container'a göre üst offset)
  const [memPanelTop, setMemPanelTop] = useState(null)

  useEffect(() => {
    selectedNodeRef.current = selectedNode
  }, [selectedNode])

  useEffect(() => {
    if (isNodeListCollapsed) return undefined
    const compute = () => {
      const btn = memBtnRef.current
      const cont = containerRef.current
      if (!btn || !cont || window.innerWidth > 900) {
        setMemPanelTop(null)
        return
      }
      const btnRect = btn.getBoundingClientRect()
      const contRect = cont.getBoundingClientRect()
      setMemPanelTop(Math.round(btnRect.bottom - contRect.top + 3))
    }
    compute()
    window.addEventListener('resize', compute)
    return () => window.removeEventListener('resize', compute)
  }, [isNodeListCollapsed])

  useEffect(() => {
    if (!containerRef.current) return
    const observer = new ResizeObserver((entries) => {
      if (entries[0]) {
        const { width, height } = entries[0].contentRect
        if (width > 0 && height > 0) {
          setDimensions({ width, height })
        }
      }
    })
    observer.observe(containerRef.current)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!actorId && !tribeId) {
      toast.error(t('memoryMap.id_missing'))
      navigate('/')
    }
  }, [actorId, tribeId, navigate, t])

  useEffect(() => {
    if (isError && memoryError) {
      toast.error(
        memoryError.message || t('memoryMap.generic_error')
      )
    }
  }, [isError, memoryError, t])

  const graphData = useMemo(() => {
    if (!rawData || !Array.isArray(rawData)) return { nodes: [], links: [] }

    const nodesMap = new Map()
    const linksSet = new Set()
    const linksArr = []

    // ── 1. Düğümler ──────────────────────────────────────────────────────────
    rawData.forEach((path) => {
      const pathNodes = path.Nodes || []

      pathNodes.forEach((n, idx) => {
        const nodeId = n.id || n.name || JSON.stringify(n)
        if (!nodesMap.has(nodeId)) {
          const isRoot =
            n.label === 'Persona' ||
            n.label === 'TribePersona' ||
            Boolean(n.isRoot) ||
            (n.label === 'Actor' &&
              rootName &&
              n.name &&
              n.name.toLowerCase() === rootName.toLowerCase()) ||
            (n.label === 'Tribe' &&
              Boolean(tribeId) &&
              (n.id === tribeId ||
                idx === 0 ||
                (rootName && n.name && n.name.toLowerCase() === rootName.toLowerCase())))
          const isCore = n.label === 'Core'
          const isHistorical =
            n.label === 'HistoricalPersona' ||
            n.label === 'HistoricalTribePersona' ||
            n.label === 'HistoricalCore'
          const isFocusMatched =
            focusNodeParam && n.name && n.name.toLowerCase() === focusNodeParam.toLowerCase()
          const isActive =
            (highlightIds.size > 0 && nodeId && highlightIds.has(nodeId)) || Boolean(isFocusMatched)
          const activeColor = getActiveNeuronColor()
          const { core } = isActive ? activeColor : getNeuronColor(n.label, isRoot)

          let displayName = n.name || nodeId
          // Kök düğümde GUID yerine aktörün/grubun gerçek kullanıcı adını ver
          if (isRoot && rootName) {
            displayName = rootName
          }

          nodesMap.set(nodeId, {
            ...n,
            id: nodeId,
            name: displayName,
            label: n.label,
            isRoot,
            isCore,
            isHistorical,
            isActive,
            isTribeContext: Boolean(tribeId),
            val: isRoot ? 200 : isActive ? 18 : 10,
            color: core,
          })
        }
      })
    })

    // Benzersiz versiyonları topla ve her düğümün 3 katmanlı metamorfoz torbasındaki katmanını belirle
    const versionSet = new Set()
    for (const n of nodesMap.values()) {
      if ((n.isCore || n.isHistorical) && n.personaVersion != null) {
        versionSet.add(Number(n.personaVersion))
      }
    }
    if (versionSet.size === 0) versionSet.add(1)
    const distinctVersions = Array.from(versionSet).sort((a, b) => a - b)

    for (const n of nodesMap.values()) {
      n.orbLayer = computeNodeOrbLayer(n, distinctVersions)
    }

    // ── 2. Bağlantılar ───────────────────────────────────────────────────────
    rawData.forEach((path) => {
      const pathNodes = path.Nodes || []
      const pathRels = path.Relationships || []

      for (let i = 0; i < pathRels.length; i++) {
        const rawRel = pathRels[i]
        const sourceId =
          rawRel?.source ||
          (i + 1 < pathNodes.length
            ? pathNodes[i].id || pathNodes[i].name || JSON.stringify(pathNodes[i])
            : null)
        const targetId =
          rawRel?.target ||
          (i + 1 < pathNodes.length
            ? pathNodes[i + 1].id || pathNodes[i + 1].name || JSON.stringify(pathNodes[i + 1])
            : null)

        if (!sourceId || !targetId) continue

        const relType = typeof rawRel === 'object' ? rawRel?.type : rawRel
        const affinity = typeof rawRel === 'object' ? rawRel?.affinity : null
        const strength = typeof rawRel === 'object' ? rawRel?.strength : null
        const stability = typeof rawRel === 'object' ? rawRel?.stability : null

          const linkKey = `${sourceId}-${relType}-${targetId}`
          if (!linksSet.has(linkKey)) {
            linksSet.add(linkKey)

            const sourceNode = nodesMap.get(sourceId)
            const targetNode = nodesMap.get(targetId)

            // Katman 1 (Aktif çekirdek) bağı: YALNIZCA kök ile Katman 1 Core düğümleri arasında.
            // HistoricalPersona --HAS_CORE--> HistoricalCore bağları da historical bağ sayılır;
            // aksi halde tüm historical nodelar 0.9 gücüyle birbirine çekilip kümelenir.
            const isCoreLink =
              Boolean(sourceNode?.isRoot && targetNode?.orbLayer === 1) ||
              Boolean(targetNode?.isRoot && sourceNode?.orbLayer === 1) ||
              Boolean(sourceNode?.isRoot && targetNode?.isCore && !targetNode?.isHistorical) ||
              Boolean(targetNode?.isRoot && sourceNode?.isCore && !sourceNode?.isHistorical)

            // Katman 2 (Orta metamorfoz) bağı
            const isLayer2Link =
              Boolean(sourceNode?.isRoot && targetNode?.orbLayer === 2) ||
              Boolean(targetNode?.isRoot && sourceNode?.orbLayer === 2)

            // Katman 3 (Dış metamorfoz / genesis) bağı
            const isLayer3Link =
              Boolean(sourceNode?.isRoot && targetNode?.orbLayer === 3) ||
              Boolean(targetNode?.isRoot && sourceNode?.orbLayer === 3)

            const isHistoricalLink =
              isLayer2Link ||
              isLayer3Link ||
              Boolean(sourceNode?.isRoot && targetNode?.isHistorical) ||
              Boolean(targetNode?.isRoot && sourceNode?.isHistorical)

            // Torba bağı: kök ile torba dışındaki kavramsal bir düğüm (Katman 0) arasında
            const isBagLink =
              Boolean(sourceNode?.isRoot && targetNode && targetNode.orbLayer === 0) ||
              Boolean(targetNode?.isRoot && sourceNode && sourceNode.orbLayer === 0)

            // Etiket formatı: OPPOSES (A:0.8)(S:1.2)(St:1.3) — A: affinity, S: strength, St: stability
            const displayName = buildRelationshipLabel(relType, affinity, strength, stability)

            const isRecalledLink = Boolean(sourceNode?.isActive && targetNode?.isActive)

            linksArr.push({
              source: sourceId,
              target: targetId,
              name: displayName,
              relType,
              affinity,
              strength,
              stability,
              isRecalled: isRecalledLink,
              isCoreLink,
              isLayer2Link,
              isLayer3Link,
              isHistoricalLink,
              isBagLink,
            })
          }
        }
    })

    // ── 3. Paralel bağ yelpazesi (fan-out) ───────────────────────────────────
    // Aynı iki düğüm arasında birden fazla bağ (multi-edge) varsa, her birine
    // yelpazedeki sırasını ve toplam sayısını ata ki 3D sahnede üst üste
    // binmek yerine fan gibi farklı yönlere kavislenip ayrı ayrı okunabilsinler.
    const pairGroups = new Map()
    linksArr.forEach((link) => {
      const a = String(link.source)
      const b = String(link.target)
      const pairKey = a < b ? `${a}|${b}` : `${b}|${a}`
      if (!pairGroups.has(pairKey)) pairGroups.set(pairKey, [])
      pairGroups.get(pairKey).push(link)
    })
    pairGroups.forEach((group) => {
      const count = group.length
      group.forEach((link, idx) => {
        link.parallelIndex = idx
        link.parallelCount = count
      })
    })

    const nodes = Array.from(nodesMap.values())

    // ── İkiz / üçüz düğüm tespiti (REINTERPRETATION_OF bağı bazlı) ──────────
    // Yalnızca orb dışı (Katman 0: GeneralThought, Topic, Concept vb.) düğümler ikizlenebilir.
    // Core, HistoricalCore, HistoricalPersona ve Kök (Persona/Tribe) düğümleri KESİNLİKLE hariçtir.
    const reinterpretationAdj = new Map()
    linksArr.forEach((link) => {
      if (link.relType === 'REINTERPRETATION_OF') {
        const srcId = String(typeof link.source === 'object' ? link.source?.id : link.source)
        const tgtId = String(typeof link.target === 'object' ? link.target?.id : link.target)
        const srcNode = nodesMap.get(srcId)
        const tgtNode = nodesMap.get(tgtId)

        if (isEligibleForDuplicate(srcNode) && isEligibleForDuplicate(tgtNode)) {
          if (!reinterpretationAdj.has(srcId)) reinterpretationAdj.set(srcId, [])
          if (!reinterpretationAdj.has(tgtId)) reinterpretationAdj.set(tgtId, [])
          reinterpretationAdj.get(srcId).push(tgtNode)
          reinterpretationAdj.get(tgtId).push(srcNode)
        }
      }
    })

    const visitedDuplicateIds = new Set()
    const duplicateClusters = []

    nodes.forEach((node) => {
      if (!isEligibleForDuplicate(node)) {
        node.isDuplicateFollower = false
        node.duplicateLeader = null
        node.duplicateFollowers = null
        node.duplicateOffset = null
        node.duplicateCount = 1
        node.duplicateKey = null
        return
      }

      const nodeId = String(node.id)
      if (visitedDuplicateIds.has(nodeId)) return

      if (reinterpretationAdj.has(nodeId)) {
        const cluster = []
        const queue = [node]
        visitedDuplicateIds.add(nodeId)

        while (queue.length > 0) {
          const curr = queue.shift()
          cluster.push(curr)

          const neighbors = reinterpretationAdj.get(String(curr.id)) || []
          for (const neighbor of neighbors) {
            const neighborId = String(neighbor.id)
            if (!visitedDuplicateIds.has(neighborId)) {
              visitedDuplicateIds.add(neighborId)
              queue.push(neighbor)
            }
          }
        }

        if (cluster.length > 1) {
          duplicateClusters.push(cluster)
          return
        }
      }

      visitedDuplicateIds.add(nodeId)
      node.isDuplicateFollower = false
      node.duplicateLeader = null
      node.duplicateFollowers = null
      node.duplicateOffset = null
      node.duplicateCount = 1
      node.duplicateKey = null
    })

    duplicateClusters.forEach((group) => {
      const total = group.length
      // En güncel personaVersion olan düğüm Lider seçilir
      group.sort((a, b) => {
        const vA = a.personaVersion != null ? Number(a.personaVersion) : 0
        const vB = b.personaVersion != null ? Number(b.personaVersion) : 0
        if (vB !== vA) return vB - vA
        return (b.lastUpdated || 0) - (a.lastUpdated || 0)
      })

      const leader = group[0]
      const groupKey = `reinterpretation_${leader.id}`
      leader.duplicateKey = groupKey
      leader.isDuplicateFollower = false
      leader.duplicateLeader = null
      leader.duplicateFollowers = group.slice(1)
      leader.duplicateOffset = { x: 0, y: 0, z: 0 }
      leader.duplicateCount = total

      for (let k = 1; k < total; k++) {
        const follower = group[k]
        follower.duplicateKey = groupKey
        follower.isDuplicateFollower = true
        follower.duplicateLeader = leader
        follower.duplicateFollowers = null
        follower.duplicateCount = total
        follower.duplicateOffset = getDuplicateRigidOffset(k, total)
      }
    })

    const layer1Nodes = nodes.filter((n) => n.orbLayer === 1 && !n.isRoot)
    const layer2Nodes = nodes.filter((n) => n.orbLayer === 2)
    const layer3Nodes = nodes.filter((n) => n.orbLayer === 3)
    const outerNodes = nodes.filter((n) => n.orbLayer === 0)

    const {
      innerBagRadius,
      middleBagRadius,
      outerBagRadius,
      coreOrbitRadius: layer1OrbitRadius,
      layer2OrbitRadius,
      layer3OrbitRadius,
      outerOrbitMin,
    } = computeOrbRadii(layer1Nodes.length, layer2Nodes.length, layer3Nodes.length, SPACING_PRESETS[1])

    // Kök merkezde sabit; 3 katmanlı orb geometrisi ölçeklenir.
    // fx/fy/fz = 0 ile kök her zaman (0,0,0)'da pinlenir; orb ve kamera merkezi kaymaz.
    nodes.forEach((node) => {
      if (node.isRoot) {
        node.x = 0
        node.y = 0
        node.z = 0
        node.vx = 0
        node.vy = 0
        node.vz = 0
        node.fx = 0
        node.fy = 0
        node.fz = 0
        node.bagRadius = innerBagRadius
        node.innerBagRadius = innerBagRadius
        node.middleBagRadius = middleBagRadius
        node.outerBagRadius = outerBagRadius
        node.coreOrbitRadius = layer1OrbitRadius
        node.layer2OrbitRadius = layer2OrbitRadius
        node.layer3OrbitRadius = layer3OrbitRadius
        node.historicalOrbitRadius = layer2OrbitRadius
        node.outerOrbitMin = outerOrbitMin
        node.avatarUrl = profileData?.imageUrl || null
      }
    })

    // Sadece birincil (lider veya tekil) düğümlere Fibonacci koordinatı verilir
    // 1. Katman 1 (Aktif Çekirdek): İç orb içinde Fibonacci küre dağılımı
    const layer1Leaders = layer1Nodes.filter((n) => !n.isDuplicateFollower)
    const l1Total = layer1Leaders.length || 1
    layer1Leaders.forEach((node, i) => {
      const phi = Math.acos(1 - (2 * (i + 0.5)) / l1Total)
      const theta = Math.PI * (1 + Math.sqrt(5)) * (i + 0.5)
      node.x = layer1OrbitRadius * Math.sin(phi) * Math.cos(theta)
      node.y = layer1OrbitRadius * Math.cos(phi)
      node.z = layer1OrbitRadius * Math.sin(phi) * Math.sin(theta)
    })

    // 2. Katman 2 (Orta Metamorfoz): İç ve Orta orb arasındaki kabuk kalınlığına dağıt
    const layer2Leaders = layer2Nodes.filter((n) => !n.isDuplicateFollower)
    const l2Total = layer2Leaders.length || 1
    const l2SpawnMin = innerBagRadius + 8
    const l2SpawnMax = middleBagRadius - 10
    layer2Leaders.forEach((node, i) => {
      const phi = Math.acos(1 - (2 * (i + 0.5)) / l2Total)
      const theta = Math.PI * (1 + Math.sqrt(5)) * (i + 0.5)
      const r =
        l2SpawnMin + orbShellSpreadFraction(i) * Math.max(0, l2SpawnMax - l2SpawnMin)
      node.x = r * Math.sin(phi) * Math.cos(theta)
      node.y = r * Math.cos(phi)
      node.z = r * Math.sin(phi) * Math.sin(theta)
    })

    // 3. Katman 3 (Dış Metamorfoz / Genesis): Orta ve Dış orb arasındaki kabuk kalınlığına dağıt
    const layer3Leaders = layer3Nodes.filter((n) => !n.isDuplicateFollower)
    const l3Total = layer3Leaders.length || 1
    const l3SpawnMin = middleBagRadius + 10
    const l3SpawnMax = outerBagRadius - HISTORICAL_NODE_MARGIN
    layer3Leaders.forEach((node, i) => {
      const phi = Math.acos(1 - (2 * (i + 0.5)) / l3Total)
      const theta = Math.PI * (1 + Math.sqrt(5)) * (i + 0.5)
      const r =
        l3SpawnMin + orbShellSpreadFraction(i, 0.37) * Math.max(0, l3SpawnMax - l3SpawnMin)
      node.x = r * Math.sin(phi) * Math.cos(theta)
      node.y = r * Math.cos(phi)
      node.z = r * Math.sin(phi) * Math.sin(theta)
    })

    // 4. Katman 0 (Kavramsal Dış Düğümler): Dış orbun dışındaki Fibonacci küre katmanları
    const outerLeaders = outerNodes.filter((n) => !n.isDuplicateFollower)
    const outerTotal = outerLeaders.length || 1
    outerLeaders.forEach((node, i) => {
      const phi = Math.acos(-1 + (2 * i) / outerTotal)
      const theta = Math.sqrt(outerTotal * Math.PI) * phi
      const r = outerOrbitMin + (i % 3) * OUTER_ORBIT_STEP
      node.x = r * Math.sin(phi) * Math.cos(theta)
      node.y = r * Math.sin(phi) * Math.sin(theta)
      node.z = r * Math.cos(phi)
    })

    // Takipçi düğümler liderlerinin pozisyonuna sabit rijit ofsetle yerleşir
    nodes.forEach((node) => {
      if (node.isDuplicateFollower && node.duplicateLeader) {
        const leader = node.duplicateLeader
        const off = node.duplicateOffset || DUPLICATE_RIGID_DEFAULT_OFFSET
        node.x = (leader.x || 0) + off.x
        node.y = (leader.y || 0) + off.y
        node.z = (leader.z || 0) + off.z
      }
    })

    return {
      nodes,
      links: linksArr,
    }
  }, [rawData, tribeId, actorId, rootName, highlightIds, focusNodeParam, isGreenMode, customColor, isDarkMode, profileData?.imageUrl])

  // Opt (2D) modu: İlk girişte her zaman 2D; kullanıcı 3D'ye geçtiyse localStorage'dan gelir.
  const effectiveOpt2D = optMode ?? true
  effectiveOpt2DRef.current = effectiveOpt2D

  // Bağlantı & düğüm etiketleri:
  // - 2D Opt modda ikisi de varsayılan kapalı (true) başlar; manuel değiştirilirse localStorage'a kaydolur.
  // - 3D modda mevcut davranış korunur (düğüm açık, bağlantı >100 düğümde kapalı).
  const effectiveHideLinkLabels = effectiveOpt2D
    ? (hideLinkLabels2D ?? true)
    : (hideLinkLabels ?? graphData.nodes.length > LINK_LABEL_AUTO_HIDE_NODE_COUNT)
  const effectiveHideNodeLabels = effectiveOpt2D
    ? (hideNodeLabels2D ?? true)
    : (hideNodeLabels ?? false)

  // Three.js inşa fonksiyonları bayrakları render sırasında okur.
  memoryMapViewFlags.hideLinkLabels = effectiveHideLinkLabels
  memoryMapViewFlags.hideNodeLabels = effectiveHideNodeLabels

  // Yalnızca 3D modda çalışan hafif Three.js nefes alma / etiket ölçekleme döngüsü (2D'de 0 CPU).
  useEffect(() => {
    if (effectiveOpt2D) return undefined
    let frameId
    const startTime = Date.now()
    const updateTime = () => {
      const nowSec = (Date.now() - startTime) / 1000
      if (fgRef.current && typeof fgRef.current.scene === 'function') {
        const scene = fgRef.current.scene()
        scene?.traverse((obj) => {
          const ud = obj.userData
          if (!ud) return
          if (ud.isVisualGroup) {
            const speed = ud.isPersonaNode ? 1.3 : 1.1
            const seed = ud.seed || 0
            obj.position.y = Math.sin(nowSec * speed + seed) * (ud.isPersonaNode ? 4.5 : 2.8)
          }
          if (ud.isHalo) {
            const p = 1.0 + Math.sin(nowSec * 2.1) * 0.08
            obj.scale.set(p, p, 1)
            if (obj.material) {
              obj.material.opacity = ud.baseOpacity * (0.85 + Math.sin(nowSec * 2.1) * 0.15)
            }
          }
          if (ud.isBag) {
            const breath = 0.8 + Math.sin(nowSec * 1.5) * 0.2
            if (obj.material) obj.material.opacity = ud.baseOpacity * breath
            const s = 1.0 + Math.sin(nowSec * 1.5) * 0.015
            obj.scale.set(s, s, s)
            if (ud.isRing) {
              obj.rotation.z += 0.0015
            }
          }
          if (ud.isLinkLabel) {
            const isHovered = ud.link === hoveredLinkRef.current
            const isSelected = ud.link === selectedLinkRef.current
            const targetScale = isHovered || isSelected ? 2.2 : 1.0
            _tmpLabelScale.set(targetScale, targetScale, targetScale)
            obj.scale.lerp(_tmpLabelScale, 0.15)
          }
        })
      }
      frameId = requestAnimationFrame(updateTime)
    }
    updateTime()
    return () => cancelAnimationFrame(frameId)
  }, [effectiveOpt2D])

  // Görünüm anahtarlarını mevcut Three.js etiket nesnelerine anında uygula
  useEffect(() => {
    const fg = fgRef.current
    if (!fg || typeof fg.scene !== 'function') return
    const scene = fg.scene()
    if (!scene || typeof scene.traverse !== 'function') return
    scene.traverse((obj) => {
      const ud = obj.userData
      if (!ud) return
      if (ud.isBadge) obj.visible = !effectiveHideNodeLabels
      else if (ud.isLinkLabel) obj.visible = !effectiveHideLinkLabels
    })
  }, [effectiveHideLinkLabels, effectiveHideNodeLabels])

  // Node aralığı (Space) modu: seçili ayarı (Otomatik dahil) somut ön ayara çöz,
  // fizik kuvvetlerini uygula ve simülasyonu yeniden ısıt. Kilitliyken düğümler
  // fx/fy/fz ile sabit olduğundan yeni aralık uygulanabilsin diye geçici olarak
  const hasSimulatedCurrentGraph =
    simulatedDataRef.current?.data === graphData &&
    simulatedDataRef.current?.is2D === effectiveOpt2D &&
    initialSimDoneRef.current

  const hasOuterNodes = useMemo(
    () => graphData.nodes.some((n) => n.orbLayer === 0 && !n.isRoot && !n.isDuplicateFollower),
    [graphData.nodes]
  )

  const spacingRef = useRef(SPACING_PRESETS[1])
  const isFirstSpacingMountRef = useRef(true)
  useEffect(() => {
    const preset = resolveSpacingPreset(effectiveSpacingSetting, graphData.nodes.length)
    const is2D = effectiveOpt2DRef.current
    spacingRef.current = preset
    applyOrbRadii(graphData.nodes, preset, is2D)
    snapOrbOnStopRef.current = true
    simForcedStoppedRef.current = false
    _suppressRender = true
    updatePhysicsRunning(true)
    const fg = fgRef.current
    if (!fg) return
    applySpacingForces(fg, preset, graphData.nodes, is2D)

    if (isFirstSpacingMountRef.current) {
      isFirstSpacingMountRef.current = false
      return
    }

    // Spacing değiştiğinde:
    if (effectiveLockGraph) {
      const nodes = graphData.nodes
      if (nodes) {
        for (const n of nodes) {
          if (n.isRoot) {
            n.x = 0
            n.y = 0
            n.z = 0
            n.fx = 0
            n.fy = 0
            if (!is2D) n.fz = 0
            n.vx = 0
            n.vy = 0
            n.vz = 0
            continue
          }
          n.fx = undefined
          n.fy = undefined
          n.fz = undefined
        }
      }
      setCooldownOverride(100)
      if (cooldownOverrideTimerRef.current) clearTimeout(cooldownOverrideTimerRef.current)
      cooldownOverrideTimerRef.current = setTimeout(() => {
        setCooldownOverride(null)
        const mode2D = effectiveOpt2DRef.current
        if (effectiveLockGraphRef.current) {
          clampNodesToOrbBoundaries(graphData.nodes, undefined, mode2D)
          for (const n of graphData.nodes) {
            if (n.isDuplicateFollower && n.duplicateLeader) {
              const leader = n.duplicateLeader
              const off = n.duplicateOffset || DUPLICATE_RIGID_DEFAULT_OFFSET
              n.x = (leader.x || 0) + off.x
              n.y = (leader.y || 0) + off.y
              n.z = mode2D ? 0 : (leader.z || 0) + off.z
            }
            n.fx = n.x
            n.fy = n.y
            if (!mode2D) n.fz = n.z
            n.vx = 0
            n.vy = 0
            n.vz = 0
          }
        }
        _suppressRender = false
        simForcedStoppedRef.current = true
        updatePhysicsRunning(false)
        setGraphObjectsVisible(fgRef.current, true)
      }, 2000)
    } else {
      // Kilitli DEĞİLKEN: Düğümler zaten serbest.
      // Yeni kuvvetlerin uygulanıp ekranda render edilmesi için simülasyon 100 tick ısıtılır.
      setCooldownOverride(100)
      if (cooldownOverrideTimerRef.current) clearTimeout(cooldownOverrideTimerRef.current)
      cooldownOverrideTimerRef.current = setTimeout(() => {
        setCooldownOverride(null)
        _suppressRender = false
        simForcedStoppedRef.current = true
        updatePhysicsRunning(false)
        setGraphObjectsVisible(fgRef.current, true)
      }, 2000)
    }

    // Loading göstergesinin boyanmasına fırsat ver, sonra ağır simülasyonu başlat.
    setTimeout(() => {
      const g = fgRef.current
      if (g && typeof g.d3ReheatSimulation === 'function') {
        g.d3ReheatSimulation()
      }
    }, 50)
  }, [effectiveSpacingSetting, graphData.nodes.length, effectiveLockGraph, updatePhysicsRunning])

  // ForceGraph'a verilen referans; stabil tutulur ki kilit açıp kapamada grafik sıfırlanmasın
  const graphDataRender = useMemo(
    () => ({ nodes: graphData.nodes, links: graphData.links }),
    [graphData]
  )

  // Seçili düğüme bağlı ilişkiler (modal ilişki listesi için):
  // relType + A (affinity) + S (strength) + karşı düğüm adı ve yönü.
  const nodesById = useMemo(() => {
    const map = new Map()
    graphData.nodes.forEach((n) => map.set(n.id, n))
    return map
  }, [graphData.nodes])

  const selectedNodeRelationships = useMemo(() => {
    if (!selectedNode) return []
    const sid = selectedNode.id
    const list = []
    for (const link of graphData.links) {
      const sId = typeof link.source === 'object' ? link.source?.id : link.source
      const tId = typeof link.target === 'object' ? link.target?.id : link.target
      if (sId !== sid && tId !== sid) continue
      const otherId = sId === sid ? tId : sId
      const other = nodesById.get(otherId)
      list.push({
        key: `${sId}-${link.relType}-${tId}`,
        relType: link.relType,
        affinity: typeof link.affinity === 'number' ? link.affinity : null,
        strength: typeof link.strength === 'number' ? link.strength : null,
        stability: typeof link.stability === 'number' ? link.stability : null,
        otherId,
        otherName: other?.name || otherId,
        otherLabel: other?.label,
        otherIsRoot: Boolean(other?.isRoot),
        direction: sId === sid ? 'out' : 'in',
      })
    }
    list.sort(
      (a, b) =>
        (a.relType || '').localeCompare(b.relType || '') ||
        (a.otherName || '').localeCompare(b.otherName || '')
    )
    return list
  }, [selectedNode, graphData.links, nodesById])

  // Legend tip veya versiyon filtresi aktifken yalnızca seçilen tipteki ve versiyondaki düğümler
  // (ve iki ucu da görünür olan bağlantılar) grafiğe verilir; diğerleri görünmez olur.
  const visibleGraphData = useMemo(() => {
    const matcher = graphTypeFilter ? GRAPH_TYPE_MATCHERS[graphTypeFilter] : null
    const hasTypeFilter = Boolean(graphTypeFilter)
    const hasVerFilter = graphVersionFilter !== null

    if (!hasTypeFilter && !hasVerFilter) return graphDataRender

    const nodes = graphData.nodes.filter((n) => {
      if (graphTypeFilter === 'root') {
        return Boolean(n.isRoot)
      }

      // Tip filtresi kontrolü
      const matchesType = !hasTypeFilter || (matcher && matcher(n)) || n.isRoot || n.isCore

      // Versiyon filtresi kontrolü: seçili v'nin düğümleri (tıpkı tip filtresi gibi kök düğüm görsel çapa olarak kalır)
      const nodeVer = Number(n.personaVersion || 1)
      const matchesVersion = !hasVerFilter || nodeVer === graphVersionFilter || n.isRoot

      return matchesType && matchesVersion
    })

    const keep = new Set(nodes.map((n) => n.id))
    const links = graphData.links.filter((l) => {
      const sId = typeof l.source === 'object' ? l.source?.id : l.source
      const tId = typeof l.target === 'object' ? l.target?.id : l.target
      return keep.has(sId) && keep.has(tId)
    })
    return { nodes, links }
  }, [graphData.nodes, graphData.links, graphDataRender, graphTypeFilter, graphVersionFilter])

  // Yeni grafik verisi geldiğinde kademeli render sayaçlarını sıfırla.
  // (graphDataRender yerine graphData.nodes: lock/unlock re-init'lerinde sıfırlanmasın)
  useEffect(() => {
    _tickCount = 0
    _engineRunning = true
    _initialSimDone = false
    initialSimDoneRef.current = false
    simulatedDataRef.current = null
    _suppressRender = true
    updatePhysicsRunning(true)
    setGraphObjectsVisible(fgRef.current, false)
  }, [graphData.nodes])

  const sortedNodes = useMemo(() => {
    return [...graphData.nodes].sort((a, b) => {
      if (a.isRoot && !b.isRoot) return -1
      if (!a.isRoot && b.isRoot) return 1
      return (a.name || '').localeCompare(b.name || '')
    })
  }, [graphData.nodes])

  const baseDistance = useMemo(() => {
    const countDistance = computeOptimalCameraDistance(graphData.nodes, isMobileScreen)
    const preset = resolveSpacingPreset(effectiveSpacingSetting, graphData.nodes.length)
    const layer1Count = graphData.nodes.filter((n) => n.orbLayer === 1 && !n.isRoot).length
    const layer2Count = graphData.nodes.filter((n) => n.orbLayer === 2).length
    const layer3Count = graphData.nodes.filter((n) => n.orbLayer === 3).length
    const radii = computeOrbRadii(layer1Count, layer2Count, layer3Count, preset)
    const orbDistance = Math.round(
      radii.outerOrbitMin * (isMobileScreen ? 2.3 : 2.1) + (isMobileScreen ? 160 : 120)
    )
    return Math.max(countDistance, orbDistance)
  }, [graphData.nodes, isMobileScreen, effectiveSpacingSetting])

  const baseDistanceRef = useRef(baseDistance)
  useEffect(() => {
    baseDistanceRef.current = baseDistance
  }, [baseDistance])

  const dimensionsRef = useRef(dimensions)
  dimensionsRef.current = dimensions
  const graphNodesRef = useRef(graphData.nodes)
  graphNodesRef.current = graphData.nodes

  // Ref tabanlı sabit referans: modal açılış/kapanışı veya pencere yeniden boyutlandırması
  // fit2DCamera'yı değiştirmediği için grafik fiziği ve düğüm konumları kesinlikle sıfırlanmaz.
  const fit2DCamera = useCallback((fgInstance, durationMs = 450) => {
    const fg = fgInstance || fgRef.current
    if (!fg || typeof fg.centerAt !== 'function' || typeof fg.zoom !== 'function') return
    const nodes = graphNodesRef.current
    const root = nodes.find((n) => n.isRoot)
    const outerBag = root?.outerBagRadius ?? 225
    let maxR = outerBag + 36
    for (const n of nodes) {
      if (Number.isFinite(n.x) && Number.isFinite(n.y)) {
        const r = Math.hypot(n.x, n.y) + 48
        if (r > maxR) maxR = r
      }
    }
    const { width, height } = dimensionsRef.current
    const minSide = Math.max(260, Math.min(width || 800, height || 600))
    const fitZoom = Math.min(2.0, Math.max(0.1, minSide / (maxR * 2.12)))
    fg.centerAt(0, 0, durationMs)
    fg.zoom(fitZoom, durationMs)
  }, [])

  const applyInitialCameraPosition = useCallback(
    (fgInstance) => {
      const fg = fgInstance || fgRef.current
      if (!fg) return
      if (effectiveOpt2DRef.current) {
        fit2DCamera(fg, 0)
        return
      }
      const targetDist = baseDistanceRef.current || baseDistance
      if (typeof fg.cameraPosition === 'function') {
        fg.cameraPosition({ x: 0, y: 0, z: targetDist }, { x: 0, y: 0, z: 0 }, 0)
      }
    },
    [baseDistance, fit2DCamera]
  )

  const handleFgRef = useCallback(
    (el) => {
      fgRef.current = el
      if (el) {
        const is2D = effectiveOpt2DRef.current
        const needsSim =
          simulatedDataRef.current?.data !== graphData ||
          simulatedDataRef.current?.is2D !== is2D ||
          !initialSimDoneRef.current
        if (graphData.nodes.length > 0) {
          if (needsSim) {
            for (const n of graphData.nodes) {
              if (n.isRoot) {
                n.x = 0
                n.y = 0
                n.z = 0
                n.fx = 0
                n.fy = 0
                if (!is2D) n.fz = 0
                else n.fz = undefined
                n.vx = 0
                n.vy = 0
                n.vz = 0
                continue
              }
              n.fx = undefined
              n.fy = undefined
              n.fz = undefined
            }
            isInitialZoomRef.current = true
          }
          applyOrbRadii(graphData.nodes, spacingRef.current, is2D)
          applySpacingForces(el, spacingRef.current, graphData.nodes, is2D)
        }
        if (isInitialZoomRef.current) {
          applyInitialCameraPosition(el)
        }
      }
    },
    [applyInitialCameraPosition, graphData]
  )

  useEffect(() => {
    isInitialZoomRef.current = true
    initialSimDoneRef.current = false
    simulatedDataRef.current = null
    lockInitRef.current = true
    isFirstSpacingMountRef.current = true
    pinnedNode2DRef.current = null
    setPinnedNode2D(null)
    setHoveredNode2D(null)
    setHoveredLink2D(null)
    setSelectedLink2D(null)
    setGraphTypeFilter(null)
    setGraphVersionFilter(null)
    setIsVersionDropdownOpen(false)
  }, [actorId, tribeId])

  // Active Synapse: highlightIds veya focusNode varsa yükleme sonrası toast + ilk aktif node'a zoom & detay paneli açma
  const highlightedActiveNodes = useMemo(
    () => graphData.nodes.filter((n) => n.isActive),
    [graphData.nodes]
  )
  const hasHandledHighlightRef = useRef(false)

  // Reset highlight handled state if query params change
  const rawHighlightParam = searchParams.get('highlightIds') || ''
  useEffect(() => {
    hasHandledHighlightRef.current = false
  }, [actorId, tribeId, rawHighlightParam, focusNodeParam])

  useEffect(() => {
    if (isLoading || graphData.nodes.length === 0) return

    if (highlightedActiveNodes.length > 0) {
      if (hasHandledHighlightRef.current) return
      hasHandledHighlightRef.current = true

      const first = highlightedActiveNodes[0]

      // Kamera ağ boyutuna göre hesaplanan dengeli taban mesafeden başlar; aktif düğüm parlayarak öne çıkar
      const tid = setTimeout(() => {
        if (!fgRef.current) return
        if (effectiveOpt2DRef.current) {
          fit2DCamera(fgRef.current, 600)
        } else if (typeof fgRef.current.cameraPosition === 'function') {
          fgRef.current.cameraPosition({ x: 0, y: 0, z: baseDistance }, { x: 0, y: 0, z: 0 }, 900)
        }
      }, 300)
      return () => clearTimeout(tid)
    } else if ((highlightIds.size > 0 && highlightedActiveNodes.length === 0) || focusNodeParam) {
      if (hasHandledHighlightRef.current) return
      hasHandledHighlightRef.current = true

      // Graceful Nostalgic Fallback: düğüm Neo4j'de zamanla silikleşti / unutuldu
      toast(t('memoryMap.memory_faded'), {
        icon: '🌫️',
        duration: 5000,
      })
    }
  }, [highlightedActiveNodes, isLoading, highlightIds, focusNodeParam, t])

  // Anılar paneli düğüm tipi eşleştiricileri (legend ile aynı kategoriler)
  const MEM_TYPE_MATCHERS = useMemo(
    () => ({
      recalled: (n) => Boolean(n.isActive),
      Persona: (n) => n.label === 'Persona' || n.label === 'TribePersona' || Boolean(n.isRoot),
      Core: (n) => n.label === 'Core',
      Historical: (n) =>
        n.label === 'HistoricalPersona' ||
        n.label === 'HistoricalCore' ||
        n.label === 'HistoricalTribePersona',
      Tribe: (n) => n.label === 'Tribe' && !n.isRoot,
      Person: (n) => n.label === 'Actor' || n.label === 'User' || n.label === 'Bot',
      Thought: (n) =>
        n.label === 'GeneralThought' ||
        n.label === 'Topic' ||
        n.label === 'Concept' ||
        n.label === 'Thought',
    }),
    []
  )

  // Grafikteki mevcut tüm versiyonlar (dinamik olarak toplanır)
  const availableVersions = useMemo(() => {
    const s = new Set()
    sortedNodes.forEach((n) => {
      const v = n.personaVersion != null ? Number(n.personaVersion) : null
      if (Number.isFinite(v) && v > 0) {
        s.add(v)
      }
    })
    if (s.size === 0) s.add(1)
    return Array.from(s).sort((a, b) => a - b)
  }, [sortedNodes])

  // Mini versiyon filtresi seçenekleri: 'all' ve yalnızca grafikte gerçekten mevcut olan versiyonlar
  const versionOptions = useMemo(() => {
    return ['all', ...availableVersions]
  }, [availableVersions])

  // Seçili versiyon grafikten kaybolursa veya yeni aktör yüklendiğinde filtreyi temizle
  useEffect(() => {
    if (graphVersionFilter !== null && !availableVersions.includes(graphVersionFilter)) {
      setGraphVersionFilter(null)
    }
  }, [availableVersions, graphVersionFilter])

  const filteredNodes = useMemo(() => {
    let list = sortedNodes
    // Metin araması (harf yazıldığı anda)
    if (nodeSearch.trim()) {
      const q = nodeSearch.toLowerCase()
      list = list.filter(
        (n) =>
          (n.name && n.name.toLowerCase().includes(q)) ||
          (n.label && n.label.toLowerCase().includes(q)) ||
          getNodeLabelText(n.label, n.isRoot, Boolean(tribeId)).toLowerCase().includes(q)
      )
    }
    // Düğüm tipi filtresi (seçim yapıldığı anda; boşsa tümü)
    if (memNodeTypes.size > 0) {
      list = list.filter((n) => {
        for (const key of memNodeTypes) {
          const matcher = MEM_TYPE_MATCHERS[key]
          if (matcher && matcher(n)) return true
        }
        return false
      })
    }
    // Versiyon filtresi (seçim yapıldığı anda; boşsa tümü)
    if (memVersions.size > 0) {
      list = list.filter((n) => memVersions.has(Number(n.personaVersion || 1)))
    }
    // Sıralama (node bazlı, lastUpdated alanına göre)
    if (memSortBy) {
      const arr = [...list]
      if (memSortBy === 'oldest') {
        arr.sort((a, b) => (a.lastUpdated || 0) - (b.lastUpdated || 0))
      } else {
        // newest | lastupdated → en son güncellenen önce
        arr.sort((a, b) => (b.lastUpdated || 0) - (a.lastUpdated || 0))
      }
      return arr
    }
    return list
  }, [sortedNodes, nodeSearch, memNodeTypes, memVersions, memSortBy, MEM_TYPE_MATCHERS, tribeId])

  // Drag sınırı — node'lar bu yarıçapı aşamaz
  const MAX_DRAG_DIST = 650
  const handleNodeDrag = useCallback((node) => {
    const is2D = effectiveOpt2DRef.current
    _dragging = true
    _suppressRender = false
    updatePhysicsRunning(false)
    if (node.isRoot) {
      // Kök sürüklenemez; orb ve kamera merkezi (0,0,0)'da kalır.
      node.x = 0
      node.y = 0
      node.z = 0
      node.fx = 0
      node.fy = 0
      if (!is2D) node.fz = 0
      node.vx = 0
      node.vy = 0
      node.vz = 0
      return
    }
    const dist = is2D
      ? Math.hypot(node.x || 0, node.y || 0)
      : Math.hypot(node.x || 0, node.y || 0, node.z || 0)
    if (dist > MAX_DRAG_DIST) {
      const scale = MAX_DRAG_DIST / dist
      node.x = (node.x || 0) * scale
      node.y = (node.y || 0) * scale
      node.z = is2D ? 0 : (node.z || 0) * scale
    }
    const rootNode = graphData.nodes.find((n) => n.isRoot)
    if (rootNode) {
      clampSingleNodeToOrbBoundaries(node, rootNode, is2D)
    }
    if (is2D) node.z = 0
    // İkiz / üçüz düğüm: lider sürüklenirse takipçiler, takipçi sürüklenirse lider ve diğerleri rijit hareket eder
    if (node.duplicateFollowers) {
      for (const f of node.duplicateFollowers) {
        const off = f.duplicateOffset || DUPLICATE_RIGID_DEFAULT_OFFSET
        f.x = (node.x || 0) + off.x
        f.y = (node.y || 0) + off.y
        f.z = is2D ? 0 : (node.z || 0) + off.z
      }
    } else if (node.isDuplicateFollower && node.duplicateLeader) {
      const leader = node.duplicateLeader
      const off = node.duplicateOffset || DUPLICATE_RIGID_DEFAULT_OFFSET
      leader.x = (node.x || 0) - off.x
      leader.y = (node.y || 0) - off.y
      leader.z = is2D ? 0 : (node.z || 0) - off.z
      if (leader.duplicateFollowers) {
        for (const f of leader.duplicateFollowers) {
          if (f === node) continue
          const fOff = f.duplicateOffset || DUPLICATE_RIGID_DEFAULT_OFFSET
          f.x = leader.x + fOff.x
          f.y = leader.y + fOff.y
          f.z = is2D ? 0 : leader.z + fOff.z
        }
      }
    }
  }, [graphData.nodes, updatePhysicsRunning])

  // Drag bırakılınca: yerleşme (settle) için checkpoint takvimini sıfırdan başlat
  const handleNodeDragEnd = useCallback(() => {
    _dragging = false
    _tickCount = 0
  }, [])

  const handleNodeClick = useCallback((node) => {
    if (!node) return
    selectedNodeRef.current = node
    setSelectedNode(node)
    selectedLinkRef.current = null // Node seçildiğinde damar seçimini iptal et
    setSelectedLink2D(null)
  }, [])

  // Grafik yüklendiğinde veya 2D ↔ 3D geçişinde kuvvetleri bağla, serbest başlangıç fiziği uygula
  useEffect(() => {
    if (graphData.nodes.length === 0) return
    const is2D = effectiveOpt2D
    _tickCount = 0
    _engineRunning = true
    _initialSimDone = false
    initialSimDoneRef.current = false
    simForcedStoppedRef.current = false
    simulatedDataRef.current = null
    isInitialZoomRef.current = true
    snapOrbOnStopRef.current = true
    _suppressRender = true
    updatePhysicsRunning(true)

    const fg = fgRef.current
    if (fg) {
      applyOrbRadii(graphData.nodes, spacingRef.current, is2D)
      applySpacingForces(fg, spacingRef.current, graphData.nodes, is2D)
      if (is2D) {
        fit2DCamera(fg, 0)
      } else if (typeof fg.cameraPosition === 'function') {
        const optimalDist =
          baseDistanceRef.current || computeOptimalCameraDistance(graphData.nodes, window.innerWidth <= 768)
        fg.cameraPosition({ x: 0, y: 0, z: optimalDist }, { x: 0, y: 0, z: 0 }, 0)
      }
    } else {
      applyOrbRadii(graphData.nodes, spacingRef.current, is2D)
    }

    // Başlangıçta tüm düğümler serbest bırakılır (initial organik fizik hesaplaması için);
    // kök ise merkezde pinli kalır.
    for (const n of graphData.nodes) {
      if (n.isRoot) {
        n.x = 0
        n.y = 0
        n.z = 0
        n.fx = 0
        n.fy = 0
        if (!is2D) n.fz = 0
        else n.fz = undefined
        n.vx = 0
        n.vy = 0
        n.vz = 0
        continue
      }
      n.fx = undefined
      n.fy = undefined
      n.fz = undefined
    }

    // Güvenlik zamanlayıcısı: 2.2 saniye içinde onEngineStop tetiklenmemiş olsa dahi
    // simülasyonu sonlandırır ve düğümleri kilitler.
    if (simSafetyTimerRef.current) clearTimeout(simSafetyTimerRef.current)
    simSafetyTimerRef.current = setTimeout(() => {
      simSafetyTimerRef.current = null
      simForcedStoppedRef.current = true
      _engineRunning = false
      _initialSimDone = true
      initialSimDoneRef.current = true
      simulatedDataRef.current = { data: graphData, is2D }

      if (snapOrbOnStopRef.current) {
        clampNodesToOrbBoundaries(graphData.nodes, undefined, is2D)
        snapOrbNodesToTargets(graphData.nodes, is2D)
        snapOrbOnStopRef.current = false
      }

      if (effectiveLockGraphRef.current) {
        clampNodesToOrbBoundaries(graphData.nodes, undefined, is2D)
        for (const n of graphData.nodes) {
          if (n.isDuplicateFollower && n.duplicateLeader) {
            const leader = n.duplicateLeader
            const off = n.duplicateOffset || DUPLICATE_RIGID_DEFAULT_OFFSET
            n.x = (leader.x || 0) + off.x
            n.y = (leader.y || 0) + off.y
            n.z = is2D ? 0 : (leader.z || 0) + off.z
          }
          n.fx = n.x
          n.fy = n.y
          if (!is2D) n.fz = n.z
        }
      }

      _suppressRender = false
      updatePhysicsRunning(false)
      setGraphObjectsVisible(fgRef.current, true)
      if (is2D && fgRef.current) {
        fit2DCamera(fgRef.current, 350)
      }
    }, 2200)

    return () => {
      if (simSafetyTimerRef.current) {
        clearTimeout(simSafetyTimerRef.current)
        simSafetyTimerRef.current = null
      }
    }
  }, [graphData, effectiveOpt2D, updatePhysicsRunning, fit2DCamera])

  // Otomatik döndürme — mouse ile etkileşimde durur, 4sn sonra devam eder
  const userInteractingRef = useRef(false)
  const interactTimeoutRef = useRef(null)

  useEffect(() => {
    if (!containerRef.current) return

    const onInteract = () => {
      userInteractingRef.current = true
      clearTimeout(interactTimeoutRef.current)
      // 4 saniye hareketsizlik sonrası rotasyona dön
      interactTimeoutRef.current = setTimeout(() => {
        userInteractingRef.current = false
      }, 4000)
    }

    const el = containerRef.current
    el.addEventListener('mousemove', onInteract)
    el.addEventListener('wheel', onInteract)
    el.addEventListener('mousedown', onInteract)
    el.addEventListener('touchstart', onInteract)

    return () => {
      el.removeEventListener('mousemove', onInteract)
      el.removeEventListener('wheel', onInteract)
      el.removeEventListener('mousedown', onInteract)
      el.removeEventListener('touchstart', onInteract)
      clearTimeout(interactTimeoutRef.current)
    }
  }, [])

  useEffect(() => {
    if (effectiveOpt2D || graphData.nodes.length === 0) return undefined
    let angle = 0
    const id = setInterval(() => {
      // Bir düğüm veya bağlantı seçiliyken ya da kullanıcı etkileşim halindeyken rotasyonu durdur
      if (
        !fgRef.current ||
        typeof fgRef.current.cameraPosition !== 'function' ||
        userInteractingRef.current ||
        selectedNodeRef.current ||
        selectedLinkRef.current
      )
        return

      const cam = fgRef.current.camera?.()
      const curRadius = baseDistanceRef.current || baseDistance
      if (cam) {
        angle = Math.atan2(cam.position.x, cam.position.z) + 0.002
      } else {
        angle += 0.002
      }
      fgRef.current.cameraPosition(
        { x: curRadius * Math.sin(angle), y: 0, z: curRadius * Math.cos(angle) },
        { x: 0, y: 0, z: 0 }
      )
    }, 30)
    return () => clearInterval(id)
  }, [effectiveOpt2D, graphData.nodes.length, baseDistance])

  const handleResetView = () => {
    selectedNodeRef.current = null
    setSelectedNode(null)
    pinnedNode2DRef.current = null
    setPinnedNode2D(null)
    setHoveredNode2D(null)
    setGraphTypeFilter(null)
    setGraphVersionFilter(null)
    setIsVersionDropdownOpen(false)
    selectedLinkRef.current = null
    setSelectedLink2D(null)
    if (effectiveOpt2D) {
      fit2DCamera(fgRef.current, 600)
      return
    }
    if (fgRef.current && typeof fgRef.current.cameraPosition === 'function') {
      const optimalDist =
        baseDistanceRef.current || computeOptimalCameraDistance(graphData.nodes, window.innerWidth <= 768)
      fgRef.current.cameraPosition({ x: 0, y: 0, z: optimalDist }, { x: 0, y: 0, z: 0 }, 1000)
    }
  }

  // 2D Opt Canvas çizim callback'leri (autoPauseRedraw ile yalnızca değişiklikte yeniden boyanır)
  const handle2DAvatarLoaded = useCallback(() => {
    setAvatarTick((t) => t + 1)
  }, [])

  // 2D'de 1. tık: hover efektini (parlayan ilişkiler + etiketler) kalıcı sabitler.
  // Aynı düğüme 2. tık: düğüm detay modalını açar.
  const handle2DNodeClick = useCallback(
    (node) => {
      if (!node) return
      // Node odağı relationship odağını her durumda kaldırır; odaklar karşılıklı dışlayıcıdır.
      selectedLinkRef.current = null
      setSelectedLink2D(null)
      if (pinnedNode2DRef.current?.id === node.id) {
        handleNodeClick(node)
        return
      }
      pinnedNode2DRef.current = node
      setPinnedNode2D(node)
    },
    [handleNodeClick]
  )

  const handle2DNodeHover = useCallback((node) => {
    setHoveredNode2D((prev) => (prev === (node || null) ? prev : node || null))
  }, [])

  const handle2DLinkHover = useCallback((link) => {
    hoveredLinkRef.current = link
    setHoveredLink2D((prev) => (prev === (link || null) ? prev : link || null))
  }, [])

  const handle2DLinkClick = useCallback((link) => {
    const next = selectedLinkRef.current === link ? null : link
    selectedLinkRef.current = next
    setSelectedLink2D(next)
    if (next) {
      // Relationship odaklanınca node odağı (pin/modal/hover) kalkar; odaklar karşılıklı dışlayıcıdır.
      pinnedNode2DRef.current = null
      setPinnedNode2D(null)
      selectedNodeRef.current = null
      setSelectedNode(null)
      setHoveredNode2D(null)
    }
  }, [])

  const handle2DBackgroundClick = useCallback(() => {
    pinnedNode2DRef.current = null
    setPinnedNode2D(null)
    selectedLinkRef.current = null
    setSelectedLink2D(null)
  }, [])

  // 2D odaktaki düğümün yanında beliren kırmızı X: odağı doğrudan kaldırır.
  const handle2DClearFocus = useCallback((event) => {
    event?.stopPropagation?.()
    pinnedNode2DRef.current = null
    setPinnedNode2D(null)
    setHoveredNode2D(null)
    selectedLinkRef.current = null
    setSelectedLink2D(null)
  }, [])

  // Kalıcı sabitlenmiş düğüm (1. tık) önceliklidir; yoksa seçili veya hover edilen düğüm odaklanır.
  const focusedNode2D = pinnedNode2D || selectedNode || hoveredNode2D
  const focusedNode2DId = focusedNode2D?.id ?? null
  const currentLang = i18n.language || 'en'

  // İkiz / üçüz / dördüz küme: odaklanan düğümle aynı duplicateKey'e sahip tüm düğümler
  // birlikte odaklanır; böylece bir ikize hover/1. tık yapınca ikisi de aynı vurguyu alır.
  const expandDuplicateClusterIds = useCallback(
    (node) => {
      const ids = new Set()
      if (!node) return ids
      ids.add(node.id)
      const key = node.duplicateKey
      if (key) {
        for (const n of visibleGraphData.nodes) {
          if (n.duplicateKey === key) ids.add(n.id)
        }
      } else if (node.duplicateLeader || node.duplicateFollowers) {
        if (node.duplicateLeader?.id != null) ids.add(node.duplicateLeader.id)
        for (const f of node.duplicateFollowers || []) {
          if (f?.id != null) ids.add(f.id)
        }
        for (const n of visibleGraphData.nodes) {
          if (n.duplicateLeader?.id === node.id) ids.add(n.id)
        }
      }
      return ids
    },
    [visibleGraphData.nodes]
  )

  const focusedNode2DIds = useMemo(
    () => expandDuplicateClusterIds(focusedNode2D),
    [focusedNode2D, expandDuplicateClusterIds]
  )

  const hoveredNode2DIds = useMemo(
    () => expandDuplicateClusterIds(hoveredNode2D),
    [hoveredNode2D, expandDuplicateClusterIds]
  )

  const focusedNodes2D = useMemo(() => {
    if (!effectiveOpt2D || focusedNode2DIds.size === 0) return []
    return visibleGraphData.nodes.filter((n) => focusedNode2DIds.has(n.id))
  }, [effectiveOpt2D, focusedNode2DIds, visibleGraphData.nodes])

  const connectedNodeIds2D = useMemo(() => {
    if (!effectiveOpt2D || focusedNode2DIds.size === 0) return null
    const set = new Set()
    for (const l of visibleGraphData.links) {
      const sId = typeof l.source === 'object' ? l.source?.id : l.source
      const tId = typeof l.target === 'object' ? l.target?.id : l.target
      const sFocus = focusedNode2DIds.has(sId)
      const tFocus = focusedNode2DIds.has(tId)
      if (sFocus && tId && !focusedNode2DIds.has(tId)) set.add(tId)
      else if (tFocus && sId && !focusedNode2DIds.has(sId)) set.add(sId)
    }
    return set
  }, [effectiveOpt2D, focusedNode2DIds, visibleGraphData.links])

  // Relationship odağı: seçili bağın iki uç düğümü vurgulanır, geri kalan çevre karartılır.
  const linkFocusNodeIds2D = useMemo(() => {
    if (!effectiveOpt2D || !selectedLink2D) return null
    const set = new Set()
    const sId =
      typeof selectedLink2D.source === 'object' ? selectedLink2D.source?.id : selectedLink2D.source
    const tId =
      typeof selectedLink2D.target === 'object' ? selectedLink2D.target?.id : selectedLink2D.target
    if (sId != null) set.add(sId)
    if (tId != null) set.add(tId)
    return set.size > 0 ? set : null
  }, [effectiveOpt2D, selectedLink2D])

  const linkFocusNodes2D = useMemo(() => {
    if (!linkFocusNodeIds2D) return []
    return visibleGraphData.nodes.filter((n) => linkFocusNodeIds2D.has(n.id))
  }, [linkFocusNodeIds2D, visibleGraphData.nodes])

  // Kırmızı X butonunu sabitlenen düğümün yanında tut (pan/zoom sırasında canlı takip).
  useEffect(() => {
    if (!effectiveOpt2D || !pinnedNode2D || selectedNode) return undefined
    let raf = 0
    let lastLeft = null
    let lastTop = null
    const updatePosition = () => {
      const fg = fgRef.current
      const btn = focusCloseBtnRef.current
      if (
        fg &&
        btn &&
        typeof fg.graph2ScreenCoords === 'function' &&
        Number.isFinite(pinnedNode2D.x) &&
        Number.isFinite(pinnedNode2D.y)
      ) {
        const { x, y } = fg.graph2ScreenCoords(pinnedNode2D.x, pinnedNode2D.y)
        const zoom = typeof fg.zoom === 'function' ? fg.zoom() || 1 : 1
        const nodeR = get2DNodeRadius(pinnedNode2D, graphData.nodes.length) * zoom
        const gap = nodeR + 34
        const size = 32
        let left = x + gap
        let top = y - size / 2
        const maxLeft = Math.max(8, dimensions.width - size - 8)
        const maxTop = Math.max(8, dimensions.height - size - 8)
        if (left > maxLeft) left = x - gap - size
        left = Math.max(8, Math.min(maxLeft, left))
        top = Math.max(8, Math.min(maxTop, top))
        if (left !== lastLeft || top !== lastTop) {
          btn.style.left = `${Math.round(left)}px`
          btn.style.top = `${Math.round(top)}px`
          lastLeft = left
          lastTop = top
        }
      }
      raf = requestAnimationFrame(updatePosition)
    }
    raf = requestAnimationFrame(updatePosition)
    return () => cancelAnimationFrame(raf)
  }, [effectiveOpt2D, pinnedNode2D, selectedNode, dimensions.width, dimensions.height, graphData.nodes.length])

  const handle2DRenderFramePre = useCallback(
    (ctx, globalScale) => {
      if (_suppressRender && !_dragging) return
      const rootNode = visibleGraphData.nodes.find((n) => n.isRoot)
      if (rootNode) {
        draw2DIdentityRings(ctx, rootNode, globalScale, { isDarkMode, accent, hexToRgba })
      }
    },
    [visibleGraphData.nodes, isDarkMode, accent, isPhysicsRunning]
  )

  const handle2DLinkCanvas = useCallback(
    (link, ctx, globalScale) => {
      if (_suppressRender && !_dragging) return
      draw2DLink(link, ctx, globalScale, {
        isDarkMode,
        accent,
        hexToRgba,
        combinedSynapseWeight,
        hoveredLink: hoveredLink2D,
        selectedLink: selectedLink2D,
        focusedNodeId: focusedNode2DId,
        focusedNodeIds: focusedNode2DIds,
        totalLinkCount: visibleGraphData.links.length,
        totalNodeCount: visibleGraphData.nodes.length,
      })
    },
    [
      isDarkMode,
      accent,
      hoveredLink2D,
      selectedLink2D,
      focusedNode2DId,
      focusedNode2DIds,
      effectiveHideLinkLabels,
      visibleGraphData.links.length,
      visibleGraphData.nodes.length,
      isPhysicsRunning,
    ]
  )

  const handle2DNodeCanvas = useCallback(
    (node, ctx, globalScale) => {
      if (_suppressRender && !_dragging) return
      draw2DNode(node, ctx, globalScale, {
        isDarkMode,
        accent,
        hideNodeLabels: effectiveHideNodeLabels,
        selectedNodeId: selectedNode?.id ?? null,
        pinnedNodeId: pinnedNode2D?.id ?? null,
        hoveredNodeId: hoveredNode2D?.id ?? null,
        hoveredNodeIds: hoveredNode2DIds,
        focusedNodeId: focusedNode2DId,
        focusedNodeIds: focusedNode2DIds,
        connectedNodeIds: connectedNodeIds2D,
        linkFocusNodeIds: linkFocusNodeIds2D,
        totalNodeCount: visibleGraphData.nodes.length,
        lang: currentLang,
        getNeuronColor,
        getActiveNeuronColor,
        getNodeLabelText,
        hexToRgba,
        onAvatarLoaded: handle2DAvatarLoaded,
        _avatarTick: avatarTick,
      })
    },
    [
      isDarkMode,
      accent,
      effectiveHideNodeLabels,
      selectedNode?.id,
      pinnedNode2D?.id,
      hoveredNode2D?.id,
      hoveredNode2DIds,
      focusedNode2DId,
      focusedNode2DIds,
      connectedNodeIds2D,
      linkFocusNodeIds2D,
      visibleGraphData.nodes.length,
      currentLang,
      handle2DAvatarLoaded,
      avatarTick,
      isPhysicsRunning,
    ]
  )

  const handle2DRenderFramePost = useCallback(
    (ctx, globalScale) => {
      if (_suppressRender && !_dragging) return
      draw2DLinkLabels(ctx, visibleGraphData.links, globalScale, {
        hideLinkLabels: effectiveHideLinkLabels,
        isDarkMode,
        accent,
        hoveredLink: hoveredLink2D,
        selectedLink: selectedLink2D,
        hoveredNode: hoveredNode2D,
        pinnedNode: pinnedNode2D,
        selectedNode,
        focusedNodeId: focusedNode2DId,
        focusedNodeIds: focusedNode2DIds,
        focusedNodes: focusedNodes2D,
        linkFocusNodes: linkFocusNodes2D,
        getNeuronColor,
        getActiveNeuronColor,
        getNodeLabelText,
        totalNodeCount: visibleGraphData.nodes.length,
        lang: currentLang,
      })
    },
    [
      visibleGraphData.links,
      visibleGraphData.nodes.length,
      effectiveHideLinkLabels,
      isDarkMode,
      accent,
      hoveredLink2D,
      selectedLink2D,
      hoveredNode2D,
      pinnedNode2D,
      selectedNode,
      focusedNode2DId,
      focusedNode2DIds,
      focusedNodes2D,
      linkFocusNodes2D,
      currentLang,
      isPhysicsRunning,
    ]
  )

  const memoryMapLoadingIndicator = (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 16,
        zIndex: 5,
      }}
    >
      <Brain size={40} style={{ color: 'var(--color-primary)', opacity: 0.7 }} />
      <div className="spinner spinner-lg" />
    </div>
  )

  return (
    <>
      {/* Tam ekranı kaplayan nöron ağı overlay */}
      <div
        className="mind-page-root"
        style={{
          position: 'fixed',
          top: TOPBAR_HEIGHT,
          left: 0,
          right: 0,
          bottom: 0,
          zIndex: 50,
          display: 'flex',
          flexDirection: 'column',
          background: bgColor,
          overflow: 'hidden',
        }}
      >
        {/* Header — PersonalityCardHierarchyPage tarzı yüzen (floating) pill çifti */}
        <div
          className="mind-header"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            padding: '10px 16px',
            flexShrink: 0,
            minHeight: 56,
          }}
        >
          {/* Sol: Geri + Kimlik bloğu; bağlam başlığı bunun altında bağımsız satır */}
          <div
            className="mind-identity-stack"
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'flex-start',
              gap: 4,
              minWidth: 0,
              maxWidth: contextTitle ? '42%' : '55%',
            }}
          >
          <div
            className="mind-identity-pill"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              minHeight: 44,
              background: 'var(--color-surface)',
              border: '1px solid var(--color-border)',
              borderRadius: 12,
              padding: '6px 14px',
              boxShadow: 'var(--shadow-md, 0 4px 12px rgba(0,0,0,0.1))',
              maxWidth: '100%',
              minWidth: 0,
              flexShrink: 1,
            }}
          >
            <button
              onClick={() => navigate(-1)}
              aria-label={t('common.back')}
              className="page-back-button"
              style={{
                width: 30,
                height: 30,
                padding: 0,
                borderRadius: '50%',
                border: 'none',
                background: 'transparent',
                cursor: 'pointer',
                color: 'var(--color-primary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <ArrowLeft size={18} />
            </button>
            <div
              style={{ width: 1, height: 24, background: 'var(--color-border)', flexShrink: 0 }}
            />

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                minWidth: 0,
                flex: '1 1 auto',
                overflow: 'hidden',
              }}
            >
              <Brain
                size={18}
                color="var(--color-primary)"
                style={{ flexShrink: 0, display: 'block' }}
              />
              <span
                className="mind-header-label"
                style={{
                  fontWeight: 800,
                  fontSize: 11,
                  color: 'var(--color-text-secondary)',
                  textTransform: 'uppercase',
                  letterSpacing: '0.08em',
                  whiteSpace: 'nowrap',
                }}
              >
                <span className="mind-header-label-full">
                  {t('memoryMap.graph_title')}
                </span>
                <span className="mind-header-label-short">
                  {t('memoryMap.graph_title_short')}
                </span>
              </span>
              <span
                className="mind-header-bullet"
                style={{
                  color: 'var(--color-primary)',
                  flexShrink: 0,
                  transform: 'translateY(-1px)',
                }}
              >
                •
              </span>
              {rootName && (
                <span
                  style={{
                    fontWeight: 700,
                    fontSize: 15,
                    lineHeight: 1,
                    color: 'var(--color-text)',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    transform: 'translateY(1px)',
                    minWidth: 0,
                  }}
                >
                  {rootName}
                </span>
              )}
            </div>

            {profileData && memoryMapMemoryEmblems.length > 0 && (
              <MemoryTraitsDropdown
                emblems={memoryMapMemoryEmblems}
                align="right"
                headerBg={headerBg}
                borderColor={borderColor}
                wrapperStyle={{ marginLeft: 'auto' }}
              />
            )}
          </div>

          {/* Bağlam başlığı kimlik pilinin altında bağımsız satır */}
          {contextTitle && (
            <div
              className="mind-context-title"
              style={{
                display: 'flex',
                alignItems: 'center',
                minWidth: 0,
                overflow: 'hidden',
                pointerEvents: 'auto',
              }}
              title={contextTitle}
            >
              <span
                style={{
                  fontSize: 14,
                  fontWeight: 600,
                  fontStyle: 'italic',
                  color: 'var(--color-text-primary)',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  letterSpacing: '0.01em',
                  textShadow: isDarkMode ? '0 1px 4px rgba(0, 0, 0, 0.4)' : 'none',
                  minWidth: 0,
                }}
              >
                "{contextTitle}"
              </span>
            </div>
          )}
          </div>

          {/* Mobil: Varsayılan görünüm butonu üst satırın sağında durur */}
          <button
            type="button"
            className="btn btn-primary btn-sm mind-default-mobile"
            onClick={handleResetView}
            aria-label={t('hierarchy.default_view')}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              padding: '0 12px',
              height: 26,
            }}
          >
            <Focus size={12} />
            <span className="mind-default-label">{t('hierarchy.default_view')}</span>
          </button>

          {/* Sağ: Node tanımları + Varsayılan Görünüm (mobilde legend + Anılar satırı) */}
          <div className="mind-legend-row">
            <div
              className={`mind-controls${contextTitle ? ' is-context' : ''}`}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                minHeight: 44,
                background: 'var(--color-surface)',
                border: '1px solid var(--color-border)',
                borderRadius: 12,
                padding: '6px 12px',
                boxShadow: 'var(--shadow-md, 0 4px 12px rgba(0,0,0,0.1))',
                flexShrink: 0,
                minWidth: 0,
                maxWidth: '100%',
              }}
            >
              {/* Legend grubu: Recalled + düğüm tipleri (mobilde ayrı satırda kaydırılır) */}
              <div className="mind-legend-items-wrap">
                {legendScroll.scrollable && (
                  <div className="mind-view-scrollbar" aria-hidden="true">
                    <div
                      className="mind-view-scrollbar-thumb"
                      style={{ width: `${legendScroll.width}%`, left: `${legendScroll.left}%` }}
                    />
                  </div>
                )}
                <div
                  className="mind-legend-items"
                  ref={legendItemsRef}
                  style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}
                >
              {/* 1. Recalled (Tetiklenen Anı) - Dolu parlayan neon küre (8px, yumuşak ışık aurası ile) */}
              <button
                type="button"
                onClick={() => setGraphTypeFilter((f) => (f === 'recalled' ? null : 'recalled'))}
                title={t('memoryMap.filter_by_type')}
                aria-pressed={graphTypeFilter === 'recalled'}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  cursor: 'pointer',
                  background: 'transparent',
                  border: 'none',
                  padding: 0,
                  margin: 0,
                  opacity: graphTypeFilter && graphTypeFilter !== 'recalled' ? 0.45 : 1,
                  transition: 'all 0.18s ease',
                  font: 'inherit',
                }}
              >
                {/* İç hap: vurgu halkası yalnızca nokta + yazıyı sarar (layout nötr) */}
                <span
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '0 6px',
                    margin: '0 -6px',
                    borderRadius: 999,
                    background:
                      graphTypeFilter === 'recalled'
                        ? hexToRgba(accent.activeCore, isDarkMode ? 0.16 : 0.12)
                        : 'transparent',
                    boxShadow:
                      graphTypeFilter === 'recalled'
                        ? `inset 0 0 0 1px ${accent.activeCore}`
                        : 'none',
                    transition: 'all 0.18s ease',
                  }}
                >
                  <span
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: '50%',
                      background: accent.activeCore,
                      boxShadow: `0 0 0 2.5px ${hexToRgba(accent.activeCore, 0.32)}, 0 0 8px ${accent.activeCore}`,
                      flexShrink: 0,
                    }}
                  />
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 600,
                      color: 'var(--color-text-secondary)',
                      letterSpacing: '0.04em',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {t('memoryMap.labels.recalled')}
                  </span>
                </span>
              </button>

              {/* Durum ile Düğüm Tipleri arasındaki ince ayırıcı */}
              <span
                style={{ width: 1, height: 18, background: 'var(--color-border)', margin: '0 2px' }}
              />

              {/* 2. Düğüm Tipleri (Persona, Tribe, Person, Thought) — tıklayınca grafik filtrelenir */}
              {[
                {
                  key: 'root',
                  color: accent.activeGlow,
                  label: tribeId
                    ? t('memoryMap.labels.tribe_persona')
                    : t('memoryMap.labels.persona'),
                },
                { key: 'core', color: accent.activeGlow, label: t('memoryMap.labels.core') },
                {
                  key: 'historical',
                  color: getHistoricalNeuronColor().core,
                  label: t('memoryMap.labels.historical'),
                },
                {
                  key: 'tribe',
                  color: NEURON_COLORS.Tribe.core,
                  label: tribeId
                    ? t('memoryMap.labels.other_tribes')
                    : t('memoryMap.labels.tribe'),
                },
                {
                  key: 'person',
                  color: NEURON_COLORS.Actor.core,
                  label: t('memoryMap.labels.actor'),
                },
                {
                  key: 'thought',
                  color: NEURON_COLORS.GeneralThought.core,
                  label: t('memoryMap.labels.general_thought'),
                },
              ].map(({ key, color, label }, idx) => {
                const isActive = graphTypeFilter === key
                return (
                  <button
                    type="button"
                    key={key}
                    onClick={() => setGraphTypeFilter((f) => (f === key ? null : key))}
                    title={t('memoryMap.filter_by_type')}
                    aria-pressed={isActive}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                      cursor: 'pointer',
                      background: 'transparent',
                      border: 'none',
                      padding: 0,
                      margin: 0,
                      opacity: graphTypeFilter && !isActive ? 0.45 : 1,
                      transition: 'all 0.18s ease',
                      font: 'inherit',
                    }}
                  >
                    {idx > 0 && (
                      <span
                        style={{
                          width: 1,
                          height: 18,
                          background: 'var(--color-border)',
                          marginRight: 2,
                        }}
                      />
                    )}
                    {/* İç hap: vurgu halkası yalnızca nokta + yazıyı sarar (layout nötr) */}
                    <span
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 6,
                        padding: '0 6px',
                        margin: '0 -6px',
                        borderRadius: 999,
                        background: isActive
                          ? hexToRgba(color, isDarkMode ? 0.16 : 0.12)
                          : 'transparent',
                        boxShadow: isActive ? `inset 0 0 0 1px ${color}` : 'none',
                        transition: 'all 0.18s ease',
                      }}
                    >
                      <span
                        style={{
                          width: 8,
                          height: 8,
                          borderRadius: '50%',
                          background: color,
                          boxShadow: `0 0 8px ${color}`,
                          flexShrink: 0,
                        }}
                      />
                      <span
                        style={{
                          fontSize: 11,
                          fontWeight: 600,
                          color: 'var(--color-text-secondary)',
                          letterSpacing: '0.04em',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {label}
                      </span>
                    </span>
                  </button>
                )
              })}

              {/* Durum/Düğüm Tipleri ile Versiyon Dropdown arasındaki ayırıcı */}
              <span
                style={{
                  width: 1,
                  height: 18,
                  background: 'var(--color-border)',
                  margin: '0 2px',
                  flexShrink: 0,
                }}
              />

              {/* Mini Versiyon Dropdown */}
              <div
                ref={versionDropdownRef}
                style={{
                  position: 'relative',
                  display: 'inline-flex',
                  alignItems: 'center',
                  flexShrink: 0,
                }}
              >
                <button
                  type="button"
                  onClick={() => setIsVersionDropdownOpen((v) => !v)}
                  title={t('memoryMap.filter_by_version')}
                  aria-expanded={isVersionDropdownOpen}
                  aria-haspopup="dialog"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    height: 22,
                    padding: '0 8px',
                    borderRadius: 8,
                    border: '1.5px solid var(--color-primary)',
                    background:
                      graphVersionFilter !== null || isVersionDropdownOpen
                        ? 'var(--color-primary-lighter)'
                        : 'transparent',
                    color: 'var(--color-primary)',
                    cursor: 'pointer',
                    fontSize: 11,
                    fontWeight: 600,
                    letterSpacing: '0.02em',
                    lineHeight: 1,
                    boxSizing: 'border-box',
                    transition: 'all 0.18s ease',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = 'var(--color-primary-lighter)'
                  }}
                  onMouseLeave={(e) => {
                    if (graphVersionFilter === null && !isVersionDropdownOpen) {
                      e.currentTarget.style.background = 'transparent'
                    }
                  }}
                >
                  <span style={{ color: 'var(--color-primary)' }}>
                    {graphVersionFilter !== null ? `v${graphVersionFilter}` : 'All'}
                  </span>
                  <span
                    aria-hidden="true"
                    style={{
                      fontSize: 8,
                      lineHeight: 1,
                      display: 'inline-block',
                      marginLeft: 2,
                      color: 'var(--color-primary)',
                      transition: 'transform 0.18s ease',
                      transform: isVersionDropdownOpen ? 'rotate(180deg)' : 'none',
                    }}
                  >
                    ▼
                  </span>
                </button>

                <AnimatePresence>
                  {isVersionDropdownOpen && (
                    <motion.div
                      role="dialog"
                      aria-label={t('memoryMap.version_title')}
                      initial={{ opacity: 0, y: -4, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -4, scale: 0.96 }}
                      transition={{ duration: 0.14, ease: 'easeOut' }}
                      style={{
                        position: 'absolute',
                        top: 'calc(100% + 6px)',
                        right: 0,
                        minWidth: 78,
                        background: isDarkMode ? '#09090b' : '#ffffff',
                        backdropFilter: 'blur(16px)',
                        WebkitBackdropFilter: 'blur(16px)',
                        border: '1px solid var(--color-border)',
                        borderRadius: 10,
                        padding: 4,
                        boxShadow: isDarkMode
                          ? '0 12px 32px rgba(0,0,0,0.7), 0 2px 8px rgba(0,0,0,0.5)'
                          : '0 10px 25px -4px rgba(0,0,0,0.12), 0 4px 10px rgba(0,0,0,0.04)',
                        zIndex: 1000,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 2,
                        fontFamily: 'Inter, sans-serif',
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          padding: '3px 6px 4px 6px',
                          fontSize: 9,
                          fontWeight: 700,
                          letterSpacing: '0.06em',
                          textTransform: 'uppercase',
                          color: 'var(--color-text-muted)',
                          borderBottom: '1px solid var(--color-border)',
                          marginBottom: 2,
                        }}
                      >
                        <span>{t('memoryMap.version_title')}</span>
                      </div>

                      <div
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 2,
                          maxHeight: 180,
                          overflowY: 'auto',
                        }}
                      >
                        {versionOptions.map((vOpt) => {
                          const isOptActive =
                            vOpt === 'all'
                              ? graphVersionFilter === null
                              : graphVersionFilter === vOpt
                          const label = vOpt === 'all' ? 'All' : `v${vOpt}`
                          return (
                            <button
                              key={String(vOpt)}
                              type="button"
                              onClick={() => {
                                setGraphVersionFilter(vOpt === 'all' ? null : vOpt)
                                setIsVersionDropdownOpen(false)
                              }}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: 6,
                                padding: '4px 8px',
                                borderRadius: 6,
                                border: 'none',
                                background: isOptActive
                                  ? 'var(--color-primary-lighter)'
                                  : 'transparent',
                                color: isOptActive
                                  ? 'var(--color-primary)'
                                  : 'var(--color-text)',
                                fontSize: 11,
                                fontWeight: isOptActive ? 700 : 500,
                                cursor: 'pointer',
                                textAlign: 'left',
                                transition: 'all 0.12s ease',
                                width: '100%',
                              }}
                              onMouseEnter={(e) => {
                                if (!isOptActive) {
                                  e.currentTarget.style.background = isDarkMode
                                    ? 'rgba(255,255,255,0.08)'
                                    : 'rgba(0,0,0,0.05)'
                                }
                              }}
                              onMouseLeave={(e) => {
                                if (!isOptActive) {
                                  e.currentTarget.style.background = 'transparent'
                                }
                              }}
                            >
                              <span>{label}</span>
                              {isOptActive && (
                                <span
                                  style={{
                                    width: 5,
                                    height: 5,
                                    borderRadius: '50%',
                                    background: 'var(--color-primary)',
                                    flexShrink: 0,
                                  }}
                                />
                              )}
                            </button>
                          )
                        })}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
              </div>
              </div>

              {/* Görünüm anahtarları + Varsayılan (mobilde tek satırda, gerekirse yatay kaydırılır) */}
              <div className="mind-actions">
              {/* PC: Görünüm anahtarları (bağlantı yazıları / düğüm yazıları / ağı kilitle / aralık) */}
              <div className="mind-view-toggles-wrap">
                {viewScroll.scrollable && (
                  <div className="mind-view-scrollbar" aria-hidden="true">
                    <div
                      className="mind-view-scrollbar-thumb"
                      style={{ width: `${viewScroll.width}%`, left: `${viewScroll.left}%` }}
                    />
                  </div>
                )}
                <div
                  className="mind-view-toggles hscroll-strip"
                  ref={viewTogglesRef}
                >
                <MemoryMapToggle
                  active={!effectiveHideLinkLabels}
                  onClick={() =>
                    effectiveOpt2D
                      ? setHideLinkLabels2D(!effectiveHideLinkLabels)
                      : setHideLinkLabels(!effectiveHideLinkLabels)
                  }
                  label={t('memoryMap.view.hide_link_labels')}
                  icon={<Tag size={12} />}
                />
                <MemoryMapToggle
                  active={!effectiveHideNodeLabels}
                  onClick={() =>
                    effectiveOpt2D
                      ? setHideNodeLabels2D(!effectiveHideNodeLabels)
                      : setHideNodeLabels(!effectiveHideNodeLabels)
                  }
                  label={t('memoryMap.view.hide_node_labels')}
                  icon={<Type size={12} />}
                />
                <MemoryMapToggle
                  active={effectiveLockGraph}
                  onClick={() => setLockGraph(!effectiveLockGraph)}
                  label={t('memoryMap.view.lock_graph')}
                  icon={effectiveLockGraph ? <Lock size={12} /> : <Unlock size={12} />}
                />
                <MemoryMapToggle
                  active={effectiveSpacingSetting !== 'auto'}
                  onClick={() => {
                    const i = SPACING_OPTIONS.indexOf(effectiveSpacingSetting)
                    setSpacingSetting(SPACING_OPTIONS[(i + 1) % SPACING_OPTIONS.length])
                  }}
                  label={`${t('memoryMap.view.spacing')}: ${
                    effectiveSpacingSetting === 'auto'
                      ? t('memoryMap.view.spacing_auto')
                      : t(
                          `memoryMap.view.spacing_${effectiveSpacingSetting}`,
                          resolveSpacingPreset(effectiveSpacingSetting, graphData.nodes.length)
                            .label
                        )
                  }`}
                  shortLabel={
                    effectiveSpacingSetting === 'auto'
                      ? t('memoryMap.view.spacing_auto')
                      : t(
                          `memoryMap.view.spacing_${effectiveSpacingSetting}`,
                          resolveSpacingPreset(effectiveSpacingSetting, graphData.nodes.length)
                            .label
                        )
                  }
                  icon={<Move size={12} />}
                />
                <MemoryMapToggle
                  active={effectiveOpt2D}
                  onClick={() => {
                    pinnedNode2DRef.current = null
                    setPinnedNode2D(null)
                    setHoveredNode2D(null)
                    setOptMode(!effectiveOpt2D)
                  }}
                  label={effectiveOpt2D ? 'Opt · 2D' : '3D'}
                  shortLabel={effectiveOpt2D ? '2D' : '3D'}
                  icon={<Zap size={12} />}
                />
                </div>
              </div>

              <span className="mind-actions-divider" style={{ width: 1, height: 20, background: 'var(--color-border)' }} />

              <button
                type="button"
                className="btn btn-primary btn-sm mind-default-desktop"
                onClick={handleResetView}
                aria-label={t('hierarchy.default_view')}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  padding: '0 12px',
                  height: 26,
                  flexShrink: 0,
                }}
              >
                <Focus size={12} />
                <span className="mind-default-label">{t('hierarchy.default_view')}</span>
              </button>
              </div>
            </div>

            {/* Mobil: Anılar paneli tetikleyicisi (legend satırının sağında) */}
            <button
              type="button"
              ref={memBtnRef}
              className="mind-memories-btn"
              onClick={() => setIsNodeListCollapsed((prev) => !prev)}
              aria-label={t('memoryMap.memories_title')}
              aria-expanded={!isNodeListCollapsed}
            >
              <Brain size={15} />
              <span>{t('memoryMap.memories_title')}</span>
              <span
                className="mind-memories-caret"
                aria-hidden="true"
                style={{
                  transform: !isNodeListCollapsed ? 'rotate(180deg)' : 'none',
                }}
              >
                ▼
              </span>
            </button>
          </div>
        </div>

        {/* Graph Alanı */}
        <div
          ref={containerRef}
          data-drawer-swipe="strict"
          style={{
            flex: 1,
            width: '100%',
            position: 'relative',
            background: bgColor,
            backgroundImage: isDarkMode
              ? 'radial-gradient(circle at 50% 50%, rgba(255, 255, 255, 0.02) 0%, transparent 80%)'
              : 'radial-gradient(circle at 50% 50%, rgba(59, 130, 246, 0.03) 0%, transparent 80%), radial-gradient(#cbd5e1 1.2px, transparent 1.2px)',
            backgroundSize: isDarkMode ? 'auto' : 'auto, 28px 28px',
          }}
        >
          {isLoading ? (
            memoryMapLoadingIndicator
          ) : graphData.nodes.length === 0 ? (
            <div
              style={{
                position: 'absolute',
                inset: 0,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 12,
              }}
            >
              <Brain size={40} style={{ color: 'var(--color-primary)', opacity: 0.5 }} />
              <p style={{ color: 'var(--color-primary)', opacity: 0.6, fontSize: 14 }}>
                {t('common.nothing_here_yet')}
              </p>
            </div>
          ) : (
            <>
            {dimensions.width > 0 &&
            dimensions.height > 0 && (
              effectiveOpt2D ? (
                <ForceGraph2D
                  ref={handleFgRef}
                  width={dimensions.width}
                  height={dimensions.height}
                  graphData={visibleGraphData}
                  backgroundColor="rgba(0,0,0,0)"
                  autoPauseRedraw={true}
                  minZoom={0.08}
                  maxZoom={6}
                  onRenderFramePre={handle2DRenderFramePre}
                  onRenderFramePost={handle2DRenderFramePost}
                  nodeCanvasObjectMode={RETURN_REPLACE}
                  nodeCanvasObject={handle2DNodeCanvas}
                  nodePointerAreaPaint={paint2DNodePointerArea}
                  nodeLabel={RETURN_EMPTY_STRING}
                  linkCanvasObjectMode={RETURN_REPLACE}
                  linkCanvasObject={handle2DLinkCanvas}
                  linkPointerAreaPaint={paint2DLinkPointerArea}
                  linkLabel={RETURN_EMPTY_STRING}
                  d3VelocityDecay={0.3}
                  d3AlphaDecay={0.02}
                  warmupTicks={0}
                  cooldownTicks={
                    cooldownOverride !== null
                      ? cooldownOverride
                      : !hasSimulatedCurrentGraph
                        ? hasOuterNodes
                          ? graphData.nodes.length > 150
                            ? 28
                            : 50
                          : 12
                        : effectiveLockGraph
                          ? 0
                          : 60
                  }
                  onEngineTick={() => {
                    if (
                      (simForcedStoppedRef.current ||
                        (initialSimDoneRef.current && effectiveLockGraphRef.current)) &&
                      !_dragging
                    ) {
                      return
                    }
                    if (!_engineRunning) {
                      _engineRunning = true
                      _tickCount = 0
                    }
                    _tickCount++
                    _suppressRender = !_dragging
                    updatePhysicsRunning(!_dragging)
                    const nodes = graphData.nodes
                    if (nodes && nodes.length > 0) {
                      clampNodesToOrbBoundaries(nodes, undefined, true)
                    }
                  }}
                  onEngineStop={() => {
                    if (simSafetyTimerRef.current) {
                      clearTimeout(simSafetyTimerRef.current)
                      simSafetyTimerRef.current = null
                    }
                    simForcedStoppedRef.current = false
                    const nodes = graphData.nodes
                    _engineRunning = false
                    _dragging = false
                    _initialSimDone = true
                    initialSimDoneRef.current = true
                    simulatedDataRef.current = { data: graphData, is2D: true }

                    if (nodes && nodes.length > 0) {
                      clampNodesToOrbBoundaries(nodes, undefined, true)
                      if (snapOrbOnStopRef.current) {
                        snapOrbNodesToTargets(nodes, true)
                        snapOrbOnStopRef.current = false
                      }
                      for (const n of nodes) {
                        if (n.isDuplicateFollower && n.duplicateLeader) {
                          const leader = n.duplicateLeader
                          const off = n.duplicateOffset || DUPLICATE_RIGID_DEFAULT_OFFSET
                          n.x = (leader.x || 0) + off.x
                          n.y = (leader.y || 0) + off.y
                          n.z = 0
                        }
                        if (effectiveLockGraphRef.current) {
                          n.fx = n.x
                          n.fy = n.y
                        }
                      }
                    }
                    _suppressRender = false
                    updatePhysicsRunning(false)
                    if (isInitialZoomRef.current && fgRef.current) {
                      isInitialZoomRef.current = false
                      fit2DCamera(fgRef.current, 420)
                    }
                  }}
                  enableNodeDrag={initialSimDoneRef.current ? !effectiveLockGraph : false}
                  onNodeDrag={handleNodeDrag}
                  onNodeDragEnd={handleNodeDragEnd}
                  onNodeClick={handle2DNodeClick}
                  onNodeHover={handle2DNodeHover}
                  onLinkHover={handle2DLinkHover}
                  onLinkClick={handle2DLinkClick}
                  onBackgroundClick={handle2DBackgroundClick}
                />
              ) : (
                <ForceGraph3D
                  ref={handleFgRef}
                  width={dimensions.width}
                  height={dimensions.height}
                  graphData={visibleGraphData}
                  backgroundColor={bgColor}
                  // Custom Three.js parlayan nöron objeleri
                  nodeThreeObject={buildNeuronObject}
                  nodeThreeObjectExtend={false}
                  nodePositionUpdate={(obj, pos, node) => {
                    // Fizik hesaplaması sürerken düğümleri tamamen gizle;
                    // motor durunca son pozisyonlarla göster.
                    if (_suppressRender && !_dragging) {
                      obj.visible = false
                      return true
                    }
                    obj.visible = true

                    // İkiz / üçüz takipçi düğümler: Three.js nesne koordinatını doğrudan liderin hemen yanına rijit sabitle
                    if (node.isDuplicateFollower && node.duplicateLeader) {
                      const leader = node.duplicateLeader
                      const off = node.duplicateOffset || DUPLICATE_RIGID_DEFAULT_OFFSET
                      const lx = leader.x ?? 0
                      const ly = leader.y ?? 0
                      const lz = leader.z ?? 0
                      node.x = lx + off.x
                      node.y = ly + off.y
                      node.z = lz + off.z
                      obj.position.set(node.x, node.y, node.z)
                      return true
                    }

                    // İlk simülasyon sırasında, drag sırasında veya motor durduğunda her kareyi akıcı render et
                    if (!_initialSimDone || _dragging || RENDER_CHECKPOINTS.has(_tickCount) || !_engineRunning) {
                      return undefined
                    }
                    return true
                  }}
                  nodeLabel={RETURN_EMPTY_STRING}
                  // 3D silindirik kılcal damar tüpleri
                  linkThreeObject={buildCapillaryObject}
                  linkPositionUpdate={updateCapillaryPosition}
                  // Organik fizik + node arası mesafe
                  d3VelocityDecay={0.3}
                  d3AlphaDecay={0.02}
                  warmupTicks={0}
                  cooldownTicks={
                    cooldownOverride !== null
                      ? cooldownOverride
                      : !hasSimulatedCurrentGraph
                        ? hasOuterNodes
                          ? graphData.nodes.length > 150
                            ? 55
                            : 120
                          : 18
                        : effectiveLockGraph
                          ? 0
                          : 60
                  }
                  onEngineTick={() => {
                    if (
                      (simForcedStoppedRef.current ||
                        (initialSimDoneRef.current && effectiveLockGraphRef.current)) &&
                      !_dragging
                    ) {
                      return
                    }
                    // Motor durmuşken tick geliyorsa yeniden ısıtılmıştır (drag vb.):
                    // kademeli render döngüsünü sıfırdan başlat
                    if (!_engineRunning) {
                      _engineRunning = true
                      _tickCount = 0
                    }
                    _tickCount++
                    // Fizik sürerken render'ı durdur; drag sırasında canlı bırak.
                    _suppressRender = !_dragging
                    updatePhysicsRunning(!_dragging)
                    const nodes = graphData.nodes
                    if (nodes && nodes.length > 0) {
                      clampNodesToOrbBoundaries(nodes, undefined, false)
                    }
                    if (isInitialZoomRef.current && fgRef.current) {
                      const cam = fgRef.current.camera?.()
                      const targetDist = baseDistanceRef.current || baseDistance
                      // Eğer kamera henüz taban mesafede değilse (örn. kütüphanenin varsayılan yakın konumu) anında taban mesafeye sabitle
                      if (cam && Math.abs(cam.position.z - targetDist) > 30) {
                        applyInitialCameraPosition(fgRef.current)
                      }
                      isInitialZoomRef.current = false
                    }
                  }}
                  onEngineStop={() => {
                    if (simSafetyTimerRef.current) {
                      clearTimeout(simSafetyTimerRef.current)
                      simSafetyTimerRef.current = null
                    }
                    simForcedStoppedRef.current = false
                    const nodes = graphData.nodes
                    _engineRunning = false
                    _dragging = false
                    _initialSimDone = true
                    initialSimDoneRef.current = true
                    simulatedDataRef.current = { data: graphData, is2D: false }
                    isInitialZoomRef.current = false

                    if (nodes && nodes.length > 0) {
                      clampNodesToOrbBoundaries(nodes, undefined, false)
                      if (snapOrbOnStopRef.current) {
                        snapOrbNodesToTargets(nodes, false)
                        snapOrbOnStopRef.current = false
                      }
                      for (const n of nodes) {
                        if (n.isDuplicateFollower && n.duplicateLeader) {
                          const leader = n.duplicateLeader
                          const off = n.duplicateOffset || DUPLICATE_RIGID_DEFAULT_OFFSET
                          n.x = (leader.x || 0) + off.x
                          n.y = (leader.y || 0) + off.y
                          n.z = (leader.z || 0) + off.z
                        }
                        if (effectiveLockGraphRef.current) {
                          n.fx = n.x
                          n.fy = n.y
                          n.fz = n.z
                        }
                      }
                    }
                    _suppressRender = false
                    updatePhysicsRunning(false)
                    setGraphObjectsVisible(fgRef.current, true)
                  }}
                  enableNodeDrag={initialSimDoneRef.current ? !effectiveLockGraph : false}
                  onNodeDrag={handleNodeDrag}
                  onNodeDragEnd={handleNodeDragEnd}
                  onNodeClick={handleNodeClick}
                  onLinkHover={(link) => {
                    hoveredLinkRef.current = link
                  }}
                  onLinkClick={(link) => {
                    // Seçili olanı kaldır ya da yenisini seç
                    selectedLinkRef.current = selectedLinkRef.current === link ? null : link
                  }}
                />
              )
            )}
            {effectiveOpt2D && pinnedNode2D && !selectedNode && (
              <button
                type="button"
                ref={focusCloseBtnRef}
                onClick={handle2DClearFocus}
                aria-label={t('common.close') || 'Odaklanmayı kaldır'}
                title={t('common.close') || 'Odaklanmayı kaldır'}
                style={{
                  position: 'absolute',
                  left: 0,
                  top: 0,
                  width: 32,
                  height: 32,
                  borderRadius: '50%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: 0,
                  background: 'linear-gradient(135deg, #f87171 0%, #dc2626 100%)',
                  color: '#ffffff',
                  border: 'none',
                  outline: 'none',
                  boxShadow: '0 4px 12px rgba(220,38,38,0.5)',
                  cursor: 'pointer',
                  zIndex: 25,
                  touchAction: 'manipulation',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.transform = 'scale(1.1)'
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.transform = 'scale(1)'
                }}
              >
                <X size={18} strokeWidth={3} />
              </button>
            )}
            {isPhysicsRunning &&
              dimensions.width > 0 &&
              dimensions.height > 0 &&
              memoryMapLoadingIndicator}
            </>
          )}

          {selectedNode && (
            <NodeDetailPanel
              node={selectedNode}
              isTribeContext={Boolean(tribeId)}
              relationships={selectedNodeRelationships}
              onNavigate={(nodeId) => {
                const target = nodesById.get(nodeId)
                if (target) {
                  if (effectiveOpt2DRef.current) {
                    pinnedNode2DRef.current = target
                    setPinnedNode2D(target)
                  }
                  handleNodeClick(target)
                }
              }}
              onClose={() => {
                selectedNodeRef.current = null
                setSelectedNode(null)
              }}
            />
          )}

          {/* Sağ Üst Kontrol & Düğüm Listesi */}
          <div
            className={`mind-memories-wrap${isNodeListCollapsed ? ' is-collapsed' : ''}`}
            style={{
              position: 'absolute',
              top: memPanelTop ?? 24,
              right: 24,
              zIndex: 100,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'flex-end',
              gap: 12,
              maxHeight: 'calc(100vh - 120px)',
              pointerEvents: 'none',
            }}
          >
            {/* Anılar Listesi Paneli (Sağ Üstte) */}
            {graphData.nodes.length > 0 && (
              <div
                style={{
                  pointerEvents: 'auto',
                  width: isMobileScreen ? 264 : 324,
                  maxHeight: 'calc(100vh - 200px)',
                  display: 'flex',
                  flexDirection: 'column',
                  background: headerBg,
                  border: `1px solid ${borderColor}`,
                  borderRadius: 16,
                  backdropFilter: 'blur(16px)',
                  WebkitBackdropFilter: 'blur(16px)',
                  boxShadow: isDarkMode
                    ? '0 12px 36px rgba(0,0,0,0.5)'
                    : '0 12px 32px -4px rgba(0,0,0,0.08), 0 4px 12px rgba(0,0,0,0.04)',
                  // Filtre dropdown'ı panel sınırlarını aşabilsin diye açıkken kırpma kapatılır
                  overflow: memFilterOpen ? 'visible' : 'hidden',
                  fontFamily: 'Inter, sans-serif',
                }}
              >
                {/* Panel Başlığı (mobilde gizlenir; panel arama kutusundan başlar) */}
                <div
                  className="mind-memories-panel-header"
                  onClick={() => setIsNodeListCollapsed((prev) => !prev)}
                  role="button"
                  tabIndex={0}
                  aria-expanded={!isNodeListCollapsed}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      setIsNodeListCollapsed((prev) => !prev)
                    }
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '12px 14px',
                    cursor: 'pointer',
                    userSelect: 'none',
                    borderBottom: isNodeListCollapsed
                      ? 'none'
                      : `1px solid ${isDarkMode ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)'}`,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Brain size={16} style={{ color: accent.activeGlow }} />
                    <span
                      style={{
                        fontSize: 13,
                        fontWeight: 700,
                        color: isDarkMode ? '#f0e6ff' : '#111827',
                      }}
                    >
                      {t('memoryMap.memories_title')}
                    </span>
                    <span
                      style={{
                        fontSize: 11,
                        fontWeight: 700,
                        padding: '1px 7px',
                        borderRadius: 999,
                        background: isDarkMode ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)',
                        color: 'var(--color-primary)',
                      }}
                    >
                      {graphData.nodes.length}
                    </span>
                  </div>

                  <span
                    aria-hidden="true"
                    style={{
                      padding: '4px 6px',
                      borderRadius: 6,
                      color: isDarkMode ? 'rgba(240,230,255,0.7)' : 'rgba(0,0,0,0.6)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <span
                      style={{
                        fontSize: 9,
                        display: 'inline-block',
                        transform: isNodeListCollapsed ? 'none' : 'rotate(180deg)',
                        transition: 'transform var(--transition-fast, 0.2s ease)',
                      }}
                    >
                      ▼
                    </span>
                  </span>
                </div>

                {/* Genişletilmiş Liste İçeriği */}
                {!isNodeListCollapsed && (
                  <>
                    {/* Arama + Filtre (site geneli search bar stili) */}
                    {graphData.nodes.length > 5 && (
                      <div
                        style={{
                          padding: '10px 14px',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 6,
                          borderBottom: `1px solid ${isDarkMode ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)'}`,
                        }}
                      >
                        {/* Arama girdisi */}
                        <div style={{ flex: 1, position: 'relative', minWidth: 0 }}>
                          <Search
                            size={14}
                            style={{
                              position: 'absolute',
                              left: 10,
                              top: '50%',
                              transform: 'translateY(-50%)',
                              color: 'var(--color-text-faint)',
                              zIndex: 1,
                              pointerEvents: 'none',
                            }}
                          />
                          <input
                            type="text"
                            className="input"
                            style={{ paddingLeft: 30, paddingRight: 30, height: 32, fontSize: 12, width: '100%' }}
                            placeholder={t('topbar.search')}
                            value={nodeSearch}
                            onChange={(e) => setNodeSearch(e.target.value)}
                          />
                          {nodeSearch && (
                            <SearchClearButton
                              onClick={() => setNodeSearch('')}
                              label={t('common.clear')}
                              size={13}
                            />
                          )}
                        </div>

                        {/* Filtre butonu + dropdown (site geneli stil) */}
                        <div style={{ position: 'relative', flexShrink: 0 }} ref={memFilterRef}>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm btn-icon"
                            onClick={() => setMemFilterOpen((v) => !v)}
                            style={{
                              height: 32,
                              width: 32,
                              borderColor:
                                memNodeTypes.size > 0 || memVersions.size > 0 || memSortBy ? 'var(--color-primary)' : undefined,
                            }}
                            aria-label={t('topbar.search_filters')}
                          >
                            <Filter
                              size={14}
                              color={
                                memNodeTypes.size > 0 || memVersions.size > 0 || memSortBy
                                  ? 'var(--color-primary)'
                                  : 'currentColor'
                              }
                              fill={
                                memNodeTypes.size > 0 || memVersions.size > 0 || memSortBy ? 'var(--color-primary)' : 'none'
                              }
                            />
                          </button>
                          {(memNodeTypes.size > 0 || memVersions.size > 0 || memSortBy) && (
                            <button
                              type="button"
                              onClick={() => {
                                setMemNodeTypes(new Set())
                                setMemVersions(new Set())
                                setMemSortBy('')
                              }}
                              aria-label={t('common.clear_all')}
                              style={{
                                position: 'absolute',
                                top: -4,
                                right: -4,
                                background: '#ef4444',
                                color: '#fff',
                                border: 'none',
                                borderRadius: '50%',
                                width: 14,
                                height: 14,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                cursor: 'pointer',
                                padding: 0,
                                zIndex: 10,
                              }}
                            >
                              <X size={10} strokeWidth={3} />
                            </button>
                          )}
                          <AnimatePresence>
                            {memFilterOpen && (
                              <motion.div
                                initial={{ opacity: 0, y: -8 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -8 }}
                                style={{
                                  position: 'absolute',
                                  top: '100%',
                                  right: 0,
                                  marginTop: 4,
                                  background: 'var(--color-bg)',
                                  border: '1px solid var(--color-border)',
                                  borderRadius: 8,
                                  boxShadow: 'var(--shadow-md)',
                                  zIndex: 200,
                                  minWidth: 220,
                                  padding: 12,
                                  display: 'flex',
                                  flexDirection: 'column',
                                  gap: 12,
                                  textAlign: 'left',
                                }}
                              >
                                <div
                                  style={{
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                    fontSize: 13,
                                    fontWeight: 600,
                                    color: 'var(--color-text)',
                                    borderBottom: '1px solid var(--color-border-light)',
                                    paddingBottom: 6,
                                  }}
                                >
                                  <span>{t('search.filters_title')}</span>
                                  <X
                                    size={14}
                                    color="var(--color-text-secondary)"
                                    style={{ cursor: 'pointer' }}
                                    onClick={() => setMemFilterOpen(false)}
                                  />
                                </div>

                                {/* Düğüm Tipleri */}
                                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                                  <label
                                    style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}
                                  >
                                    {t('memoryMap.filters.node_types')}
                                  </label>
                                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                                    {[
                                      {
                                        key: 'recalled',
                                        label: t('memoryMap.labels.recalled'),
                                      },
                                      {
                                        key: 'Persona',
                                        label: tribeId
                                          ? t('memoryMap.labels.tribe_persona')
                                          : t('memoryMap.labels.persona'),
                                      },
                                      { key: 'Core', label: t('memoryMap.labels.core') },
                                      {
                                        key: 'Historical',
                                        label: t('memoryMap.labels.historical'),
                                      },
                                      { key: 'Tribe', label: t('memoryMap.labels.tribe') },
                                      { key: 'Person', label: t('memoryMap.labels.actor') },
                                      {
                                        key: 'Thought',
                                        label: t('memoryMap.labels.general_thought'),
                                      },
                                    ].map(({ key, label }) => {
                                      const active = memNodeTypes.has(key)
                                      return (
                                        <button
                                          key={key}
                                          type="button"
                                          className={`btn btn-sm ${active ? 'btn-primary' : 'btn-outline'}`}
                                          style={{ padding: '2px 10px', height: 26, fontSize: 12 }}
                                          onClick={() =>
                                            setMemNodeTypes((prev) => {
                                              const next = new Set(prev)
                                              if (next.has(key)) next.delete(key)
                                              else next.add(key)
                                              return next
                                            })
                                          }
                                        >
                                          {label}
                                        </button>
                                      )
                                    })}
                                  </div>
                                </div>

                                {/* Versiyonlar */}
                                {availableVersions.length > 0 && (
                                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                                    <label
                                      style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}
                                    >
                                      {t('memoryMap.filters.versions')}
                                    </label>
                                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                                      {availableVersions.map((ver) => {
                                        const active = memVersions.has(ver)
                                        return (
                                          <button
                                            key={ver}
                                            type="button"
                                            className={`btn btn-sm ${active ? 'btn-primary' : 'btn-outline'}`}
                                            style={{ padding: '2px 10px', height: 26, fontSize: 12 }}
                                            onClick={() =>
                                              setMemVersions((prev) => {
                                                const next = new Set(prev)
                                                if (next.has(ver)) next.delete(ver)
                                                else next.add(ver)
                                                return next
                                              })
                                            }
                                          >
                                            v{ver}
                                          </button>
                                        )
                                      })}
                                    </div>
                                  </div>
                                )}

                                {/* SortBy */}
                                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                                  <label
                                    style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}
                                  >
                                    {t('search.sort_by')}
                                  </label>
                                  <select
                                    className="input"
                                    style={{ padding: '4px 8px', height: 32, fontSize: 13 }}
                                    value={memSortBy}
                                    onChange={(e) => setMemSortBy(e.target.value)}
                                  >
                                    <option value="">{t('search.none')}</option>
                                    <option value="newest">{t('search.newest')}</option>
                                    <option value="oldest">{t('search.oldest')}</option>
                                    <option value="lastupdated">
                                      {t('memoryMap.last_updated')}
                                    </option>
                                  </select>
                                </div>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      </div>
                    )}

                    {/* Anılar Listesi */}
                    <div
                      style={{
                        flex: 1,
                        overflowY: 'auto',
                        padding: '8px 10px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 6,
                        maxHeight: isMobileScreen ? 340 : 420,
                      }}
                    >
                      {filteredNodes.length === 0 ? (
                        <div
                          style={{
                            padding: '16px 8px',
                            textAlign: 'center',
                            fontSize: 12,
                            color: isDarkMode ? 'rgba(240,230,255,0.4)' : 'rgba(0,0,0,0.4)',
                          }}
                        >
                          {t('search.no_results')}
                        </div>
                      ) : (
                        filteredNodes.map((node) => {
                          const isSelected = selectedNode?.id === node.id
                          const { core, glow } = getNeuronColor(node.label, node.isRoot)

                          return (
                            <div
                              key={node.id}
                              onClick={() => {
                                let targetNode = node
                                if (fgRef.current && typeof fgRef.current.scene === 'function') {
                                  const scene = fgRef.current.scene()
                                  scene?.traverse((obj) => {
                                    if (obj.__data && obj.__data.id === node.id) {
                                      targetNode = obj.__data
                                    }
                                  })
                                } else if (
                                  effectiveOpt2DRef.current &&
                                  fgRef.current &&
                                  typeof fgRef.current.centerAt === 'function' &&
                                  Number.isFinite(targetNode.x) &&
                                  Number.isFinite(targetNode.y)
                                ) {
                                  pinnedNode2DRef.current = targetNode
                                  setPinnedNode2D(targetNode)
                                  fgRef.current.centerAt(targetNode.x, targetNode.y, 450)
                                }
                                handleNodeClick(targetNode)
                              }}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: 10,
                                padding: isMobileScreen ? '8px 10px' : '10px 12px',
                                borderRadius: 10,
                                cursor: 'pointer',
                                background: isSelected
                                  ? isDarkMode
                                    ? 'rgba(255,255,255,0.12)'
                                    : 'rgba(0,0,0,0.08)'
                                  : 'transparent',
                                border: isSelected ? `1px solid ${core}` : '1px solid transparent',
                                transition: 'all 0.15s ease',
                              }}
                              onMouseEnter={(e) => {
                                if (!isSelected) {
                                  e.currentTarget.style.background = isDarkMode
                                    ? 'rgba(255,255,255,0.06)'
                                    : 'rgba(0,0,0,0.04)'
                                }
                              }}
                              onMouseLeave={(e) => {
                                if (!isSelected) {
                                  e.currentTarget.style.background = 'transparent'
                                }
                              }}
                            >
                              {/* Nokta göstergesi */}
                              <div
                                style={{
                                  width: 8,
                                  height: 8,
                                  borderRadius: '50%',
                                  background: core,
                                  boxShadow: `0 0 6px ${glow}`,
                                  flexShrink: 0,
                                }}
                              />

                              {/* İsim ve Etiket */}
                              <div style={{ flex: 1, minWidth: 0 }}>
                                <div
                                  style={{
                                    fontSize: 12,
                                    fontWeight: 600,
                                    color: isDarkMode ? '#f0e6ff' : '#111827',
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                    whiteSpace: 'nowrap',
                                  }}
                                  title={node.name}
                                >
                                  {node.name || t('memoryMap.unknown_memory')}
                                </div>
                                <div
                                  style={{
                                    fontSize: 10,
                                    fontWeight: 500,
                                    color: core,
                                    letterSpacing: '0.03em',
                                    textTransform: 'uppercase',
                                    marginTop: 1,
                                  }}
                                >
                                  {getNodeLabelText(node.label, node.isRoot, Boolean(tribeId))}
                                </div>
                              </div>

                              {/* Versiyon Rozeti */}
                              <span
                                style={{
                                  fontSize: 9,
                                  fontWeight: 600,
                                  fontFamily: 'Inter, sans-serif',
                                  color: isDarkMode ? 'rgba(255, 255, 255, 0.38)' : 'rgba(0, 0, 0, 0.38)',
                                  background: 'transparent',
                                  border: 'none',
                                  padding: 0,
                                  letterSpacing: '0.02em',
                                  flexShrink: 0,
                                }}
                              >
                                [v{node.personaVersion || 1}]
                              </span>
                            </div>
                          )
                        })
                      )}
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
      <div style={{ height: '60vh' }} />
    </>
  )
}
