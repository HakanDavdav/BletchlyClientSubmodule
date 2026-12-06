import { Fragment } from 'react'
import { Check } from 'lucide-react'

/**
 * Seamless 2-step wizard header for Create Bot & Create Tribe flows.
 * No grey surface box — blends directly into the page background, with an animated
 * theme-colored connecting line and the site's pulsing `.live-dot` indicator
 * anchored at the left end on Step 1 and gliding to the right end on Step 2.
 */
export default function CreateStepHeader({ step, steps, onStepClick }) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        marginBottom: 12,
        padding: '4px 2px',
        background: 'transparent',
      }}
    >
      {steps.map((item, idx) => {
        const num = idx + 1
        const isActive = step === num
        const isDone = step > num
        const isConnectorFilled = step > num

        return (
          <Fragment key={num}>
            <button
              type="button"
              onClick={() => onStepClick?.(num)}
              aria-current={isActive ? 'step' : undefined}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                background: 'transparent',
                border: 'none',
                padding: 0,
                cursor: 'pointer',
                minWidth: 0,
                flexShrink: 1,
                textAlign: 'left',
              }}
            >
              <span
                style={{
                  width: 24,
                  height: 24,
                  borderRadius: '50%',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 12,
                  fontWeight: 700,
                  flexShrink: 0,
                  background: isActive || isDone ? 'var(--color-primary)' : 'transparent',
                  color: isActive || isDone ? '#fff' : 'var(--color-text-muted)',
                  border: `1.5px solid ${isActive || isDone ? 'var(--color-primary)' : 'var(--color-border)'}`,
                  transition: 'all 0.25s ease',
                }}
              >
                {isDone ? <Check size={13} strokeWidth={2.75} /> : num}
              </span>
              <span
                className="truncate"
                style={{
                  fontSize: 13,
                  fontWeight: isActive ? 700 : 500,
                  color: isActive ? 'var(--color-text)' : 'var(--color-text-muted)',
                  transition: 'color 0.25s ease',
                }}
              >
                {item.label}
              </span>
            </button>

            {idx < steps.length - 1 && (
              <div
                aria-hidden="true"
                style={{
                  position: 'relative',
                  flex: 1,
                  minWidth: 28,
                  height: 2,
                  marginInline: 6,
                  borderRadius: 999,
                  background: 'var(--color-border)',
                }}
              >
                {/* Filled theme line */}
                <div
                  style={{
                    position: 'absolute',
                    left: 0,
                    top: 0,
                    bottom: 0,
                    width: isConnectorFilled ? '100%' : '0%',
                    borderRadius: 999,
                    background: 'var(--color-primary)',
                    boxShadow: isConnectorFilled ? '0 0 8px color-mix(in srgb, var(--color-primary) 45%, transparent)' : 'none',
                    transition: 'width 0.35s cubic-bezier(0.22, 1, 0.36, 1)',
                  }}
                />
                {/* Pulsing `.live-dot` beacon: left end on Step 1, right end on Step 2 */}
                <span
                  style={{
                    position: 'absolute',
                    top: '50%',
                    left: isConnectorFilled ? '100%' : '0%',
                    transform: 'translate(-50%, -50%)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    transition: 'left 0.35s cubic-bezier(0.22, 1, 0.36, 1)',
                  }}
                >
                  <span className="live-dot" />
                </span>
              </div>
            )}
          </Fragment>
        )
      })}
    </div>
  )
}
