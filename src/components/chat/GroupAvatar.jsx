import ActorAvatar from '../actor/ActorAvatar'

/** A group's picture; without one, two of the other members' pictures overlapping (one, if only one other is left). */
export default function GroupAvatar({ group, myActorId }) {
  if (group.imageUrl) {
    return <ActorAvatar profileName={group.name} imageUrl={group.imageUrl} discriminator="User" size="sm" hideBadge />
  }

  const others = group.members.filter((member) => member.actorId !== myActorId).slice(0, 2)
  const isPair = others.length > 1
  return (
    <span className={`group-avatar${isPair ? ' is-pair' : ''}`} aria-hidden="true">
      {others.map((member) => (
        <ActorAvatar
          key={member.actorId}
          profileName={member.profileName}
          imageUrl={member.imageUrl}
          actorId={member.actorId}
          discriminator="User"
          size="sm"
          pixelSize={isPair ? 20 : null}
          hideBadge
        />
      ))}
    </span>
  )
}
