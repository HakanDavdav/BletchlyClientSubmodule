import { useNavigate } from 'react-router-dom'
import LockedSlash from './LockedSlash'
import { getMemoryEmblemVisual } from './MemoryEmblems'
import './MemoryTuningSlider.css'

// Genel çarpan biçimi (×0 .. ×2) — hafıza ayarı sliderları için
export function formatMultiplier(value) {
  return `×${Math.round(value * 100) / 100}`
}

export default function MemoryTuningSlider({
  title,
  description,
  leftLabel,
  rightLabel,
  subLeftLabel,
  subRightLabel,
  value = 0.5,
  min = 0,
  max = 1,
  step = 0.05,
  centerValue,
  onChange,
  disabled = false,
  locked = false,
  formatValue,
  emblemField,
  style = {},
}) {
  const navigate = useNavigate()
  const safeValue = Math.min(max, Math.max(min, Number.isFinite(value) ? value : min))
  // Simetrik olmayan aralıklarda (ör. 0.5–2) nötr değeri (ör. ×1) görsel olarak
  // tam ortaya getirmek için isteğe bağlı iki parçalı (piecewise) ölçek.
  const hasCenteredScale =
    Number.isFinite(centerValue) && centerValue > min && centerValue < max
  const valueToPercent = (v) => {
    if (!hasCenteredScale) return max === min ? 0 : ((v - min) / (max - min)) * 100
    if (v <= centerValue) return ((v - min) / (centerValue - min)) * 50
    return 50 + ((v - centerValue) / (max - centerValue)) * 50
  }
  const percentToValue = (p) => {
    if (!hasCenteredScale) return min + (p / 100) * (max - min)
    const raw =
      p <= 50
        ? min + (p / 50) * (centerValue - min)
        : centerValue + ((p - 50) / 50) * (max - centerValue)
    const snapped = Math.round((raw - min) / step) * step + min
    return Math.min(max, Math.max(min, Number(snapped.toFixed(4))))
  }
  const percent = valueToPercent(safeValue)
  const isDisabled = disabled || locked
  const valueLabel = formatValue ? formatValue(safeValue) : `${Math.round(percent)}%`
  const emblem = emblemField ? getMemoryEmblemVisual(emblemField, safeValue) : null
  const EmblemIcon = emblem?.Icon

  return (
    <div
      className={`memory-slider${locked ? ' memory-slider--locked' : ''}`}
      style={{ opacity: isDisabled ? 0.6 : 1, ...style }}
    >
      <div className="memory-slider__header">
        {EmblemIcon && (
          <span
            className={`memory-slider__emblem bot-capability-emblem bot-capability-emblem--${emblem.tone}`}
            aria-hidden="true"
          >
            <EmblemIcon size={13} strokeWidth={2.2} />
          </span>
        )}
        <span className="memory-slider__title">{title}</span>
        <span className="memory-slider__value">{valueLabel}</span>
      </div>
      {description && <p className="memory-slider__desc">{description}</p>}
      <input
        type="range"
        min={hasCenteredScale ? 0 : min}
        max={hasCenteredScale ? 100 : max}
        step={hasCenteredScale ? 0.1 : step}
        value={hasCenteredScale ? percent : safeValue}
        disabled={isDisabled}
        onChange={(e) =>
          onChange?.(
            hasCenteredScale ? percentToValue(Number(e.target.value)) : Number(e.target.value)
          )
        }
        className="memory-slider__input"
        style={{ '--slider-fill': `${percent}%` }}
        aria-label={title}
      />
      <div className="memory-slider__labels">
        <span>{leftLabel}</span>
        <span>{rightLabel}</span>
      </div>
      {subLeftLabel && subRightLabel && (
        <div className="memory-slider__sublabels">
          <span>{subLeftLabel}</span>
          <span>{subRightLabel}</span>
        </div>
      )}
      {locked && (
        <div
          onClick={(e) => {
            e.preventDefault()
            e.stopPropagation()
            navigate('/pro')
          }}
          title={title ? `${title} (Pro)` : 'Pro'}
          style={{
            position: 'absolute',
            inset: 0,
            cursor: 'pointer',
            zIndex: 10,
          }}
        />
      )}
      {locked && <LockedSlash stretch />}
    </div>
  )
}
