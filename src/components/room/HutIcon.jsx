import HutLogoSvg from '../../assets/FigmaNew/HutLogo.svg?react'

/** The Hut mark: the Bletchly B under a roof. */
export default function HutIcon({ size = 20, color = 'currentColor', ...props }) {
  return <HutLogoSvg width={size} height={size} style={{ color, flexShrink: 0 }} aria-hidden="true" {...props} />
}
