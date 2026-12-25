/**
 * What a group is called: its name, or the other members' names (the first three, then how many more). Works on a
 * MessageRoomInfoDto and on a group_message_room signal alike.
 */
export function groupDisplayName(group, myActorId, t) {
  if (group.name) return group.name
  const others = group.members.filter((member) => member.actorId !== myActorId)
  const names = others.slice(0, 3).map((member) => member.profileName).join(', ')
  if (others.length > 3) return t('chat.group_names_more', { names, count: others.length - 3 })
  return names || t('chat.group')
}

/** The other side of a private chat (a MessageRoomInfoDto). */
export function otherMember(room, myActorId) {
  return room?.members.find((member) => member.actorId !== myActorId) ?? null
}
