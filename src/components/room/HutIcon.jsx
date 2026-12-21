import HutLogoSvg from '../../assets/FigmaNew/HutLogo.svg?react'

/** The Hut mark: an outline hut with the Bletchly bot antenna on the roof, its eyes above the door and its ears on the walls. */
export default function HutIcon({ size = 20, color = 'currentColor', ...props }) {
  return <HutLogoSvg width={size} height={size} style={{ color, flexShrink: 0 }} aria-hidden="true" {...props} />
}
