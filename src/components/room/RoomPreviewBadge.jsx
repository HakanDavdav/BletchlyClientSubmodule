import { useTranslation } from 'react-i18next'
import HutIcon from './HutIcon'

/** A running Hut: the mark and how many people are in it. */
export default function RoomPreviewBadge({ preview }) {
  const { t } = useTranslation()
  if (!preview?.active) return null

  return (
    <span className="hut-badge" title={t('hut.live_now', { count: preview.participants.length })}>
      <HutIcon size={12} />
      {preview.participants.length}
    </span>
  )
}
