import { useTranslation } from 'react-i18next'
import GroupAvatar from './GroupAvatar'
import { groupDisplayName } from '../../utils/groupName'

/** A group in the chat list and the chat header: its picture and name in a person's ActorMinimalCard place. */
export default function ChatGroupCard({ group, myActorId, children }) {
  const { t } = useTranslation()

  return (
    <span className="chat-group-card">
      <span className="chat-group-card__row">
        <GroupAvatar group={group} myActorId={myActorId} />
        <span className="actor-chip-name truncate">{groupDisplayName(group, myActorId, t)}</span>
      </span>
      {children}
    </span>
  )
}
