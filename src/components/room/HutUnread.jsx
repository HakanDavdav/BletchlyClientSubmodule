import { useTranslation } from 'react-i18next'
import useRoomStore from '../../store/roomStore'

/** How many Hut chat messages came while the chat was out of sight, on the corner of what leads to it. */
export default function HutUnread() {
  const { t } = useTranslation()
  const count = useRoomStore((state) => state.unreadChat)
  if (count === 0) return null
  return (
    <span className="hut-unread" aria-label={t('hut.chat_unread', { count })}>
      {count > 99 ? '99+' : count}
    </span>
  )
}
