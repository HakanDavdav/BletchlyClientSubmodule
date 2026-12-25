import { useEffect, useState } from 'react'
import { X } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import ActorMinimalCard from '../actor/ActorMinimalCard'
import SearchInput from '../common/SearchInput'
import ModalPortal from '../common/ModalPortal'
import { chatApi } from '../../api/chatApi'
import useRoomStore from '../../store/roomStore'
import { inviteToRoom } from '../../utils/livekitRoom'

export default function InvitePicker({ onClose }) {
  const { t } = useTranslation()
  const [query, setQuery] = useState('')
  const [debouncedQuery, setDebouncedQuery] = useState('')
  const participants = useRoomStore((state) => state.participants)
  const outgoingInvites = useRoomStore((state) => state.outgoingInvites)

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query.trim()), 300)
    return () => clearTimeout(timer)
  }, [query])

  const usersQuery = useQuery({
    queryKey: ['chat', 'users', debouncedQuery],
    queryFn: () => chatApi.loadUsers(debouncedQuery).then((response) => response.data?.data || []),
    staleTime: 10_000,
  })

  const inside = new Set(participants.map((participant) => participant.identity))
  const ringing = new Set(
    Object.values(outgoingInvites)
      .filter((invite) => invite.status === 'Pending')
      .map((invite) => invite.inviteeId)
  )
  const users = (usersQuery.data || []).filter((user) => !inside.has(user.actorId))

  return (
    <ModalPortal>
      <div className="modal-overlay" onClick={onClose} role="presentation">
        <div className="modal-box chat-new-modal" onClick={(event) => event.stopPropagation()} role="dialog" aria-modal="true">
          <div className="modal-header">
            <div>
              <h2 className="modal-title">{t('hut.invite_title')}</h2>
              <p className="text-muted" style={{ margin: '4px 0 0', fontSize: 12 }}>
                {t('hut.invite_desc')}
              </p>
            </div>
            <button type="button" className="btn-icon" onClick={onClose} aria-label={t('common.close')}>
              <X size={18} />
            </button>
          </div>

          <form className="chat-new-modal__search" onSubmit={(event) => event.preventDefault()}>
            <SearchInput
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onClear={() => setQuery('')}
              clearLabel={t('common.clear')}
              placeholder={t('chat.search_users')}
              autoFocus
            />
          </form>

          <div className="chat-new-modal__users minimal-card-list">
            {usersQuery.isLoading ? (
              <div className="chat-list__loading">
                <div className="spinner spinner-md" />
              </div>
            ) : users.length === 0 ? (
              <p className="empty-state" style={{ margin: 0 }}>
                {debouncedQuery ? t('search.no_results') : t('common.nothing_here_yet')}
              </p>
            ) : (
              users.map((user) => (
                <div key={user.actorId} className="hut-invite-row">
                  <ActorMinimalCard
                    actor={user}
                    clickable={false}
                    showHierarchyBtn={false}
                    showMemoryMapBtn={false}
                    showEditBtn={false}
                    showPremiumBtn={false}
                    showPoint={false}
                  />
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={ringing.has(user.actorId)}
                    onClick={() => inviteToRoom(user)}
                  >
                    {ringing.has(user.actorId) ? t('hut.ringing') : t('hut.invite')}
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </ModalPortal>
  )
}
