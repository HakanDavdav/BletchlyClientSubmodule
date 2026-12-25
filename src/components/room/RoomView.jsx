import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { DropdownCaret } from '../common/Dropdown'
import PaneResizer from '../common/PaneResizer'
import HutChat from './HutChat'
import HutControls from './HutControls'
import HutIcon from './HutIcon'
import HutTabRow from './HutTabRow'
import ParticipantTile from './ParticipantTile'
import ScreenShareStage from './ScreenShareStage'
import useIsMobile from '../../hooks/useIsMobile'
import useRoomStatusText from '../../hooks/useRoomStatusText'
import useRoomStore from '../../store/roomStore'
import { RoomScopeTypes } from '../../constants/enums'

/**
 * The Hut this user is in, over the page: who is inside, the shared screen, the chat, the controls. On mobile it ends on
 * the tab bar, with its controls in a row of the tab bar's design right above it.
 */
export default function RoomView() {
  const { t } = useTranslation()
  const { key: locationKey } = useLocation()
  const isViewOpen = useRoomStore((state) => state.isViewOpen)
  const status = useRoomStore((state) => state.status)
  const title = useRoomStore((state) => state.title)
  const scopeType = useRoomStore((state) => state.scopeType)
  const participants = useRoomStore((state) => state.participants)
  const canModerate = useRoomStore((state) => state.canModerate)
  const isSharing = useRoomStore((state) => state.screenShares.length > 0)
  const isChatOpen = useRoomStore((state) => state.isChatOpen)
  const closeView = useRoomStore((state) => state.closeView)
  const statusText = useRoomStatusText()
  const isMobile = useIsMobile()
  const mainRef = useRef(null)

  // Going to another page sends the open view to the background; the call goes on in the voice bar
  useEffect(() => closeView(), [locationKey, closeView])

  if (!isViewOpen || status === 'idle') return null

  return (
    <aside className="hut-view" role="dialog" aria-label={t('hut.name')}>
      <header className="hut-view__header">
        <HutIcon size={26} color="var(--color-primary)" />
        <div className="hut-view__title">
          <strong>{scopeType === RoomScopeTypes.tribe ? t('hut.tribe_hut') : title}</strong>
          <span className="text-muted">
            {scopeType === RoomScopeTypes.tribe
              ? `${title} · ${statusText}`
              : `${t(scopeType === RoomScopeTypes.group ? 'hut.group_hut' : 'hut.name')} · ${statusText}`}
          </span>
        </div>
        <button
          type="button"
          className="btn-icon hut-view__toggle"
          onClick={closeView}
          aria-label={t('hut.minimize')}
          title={t('hut.minimize')}
        >
          <DropdownCaret />
        </button>
      </header>

      <div ref={mainRef} className={`hut-view__main${isChatOpen ? ' has-chat' : ''}`}>
        <div className={`hut-view__body${isSharing ? ' hut-view__body--sharing' : ''}`}>
          <ScreenShareStage />
          <div className="hut-list">
            {participants.map((participant) => (
              <ParticipantTile key={participant.identity} participant={participant} canModerate={canModerate} />
            ))}
          </div>
          <p className="form-field-hint hut-view__notes">
            {t('hut.not_recorded')}
            {/* The chat's composer says it too */}
            {!isChatOpen && (
              <>
                <br />
                {t('chat.bots_unavailable')}
              </>
            )}
          </p>
        </div>
        {isChatOpen && (
          <>
            <HutChat />
            {/* Same bounds as --pane-track in room.css */}
            <PaneResizer containerRef={mainRef} storageKey="hut.peopleWidth" minWidth={240} minRest={340} />
          </>
        )}
      </div>

      {isMobile ? <HutTabRow /> : <HutControls />}
    </aside>
  )
}
