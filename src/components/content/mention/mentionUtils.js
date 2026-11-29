import { MentionTargetType } from '../../../constants/enums'

// Stored mention format (same as the backend DynamicMentionRenderer): the text carries "@[n,actor]", "@[n,tribe]",
// or "@[n,content]" tokens, and n is the localKey of the owner's mention that holds the target.
const TOKEN_PATTERN = /@\[(\d+),(actor|tribe|content)\]/gi

function targetTypeToken(targetType) {
  if (targetType === MentionTargetType.Tribe) return 'tribe'
  if (targetType === MentionTargetType.Content) return 'content'
  return 'actor'
}

export const MENTION_NODE = 'mention'

export function mentionTargetId(mention) {
  if (mention.targetType === MentionTargetType.Tribe) return mention.tribe?.tribeId
  if (mention.targetType === MentionTargetType.Content) {
    return mention.post?.contentItemId || mention.entry?.contentItemId
  }
  return mention.actor?.actorId
}

export function mentionTargetName(mention) {
  if (mention.targetType === MentionTargetType.Tribe) return mention.tribe?.tribeName
  if (mention.targetType === MentionTargetType.Content) {
    const id = mentionTargetId(mention)
    const preview =
      mention.entry?.contentPreview && mention.entry?.mentions?.length
        ? mentionsToPlainText(mention.entry.contentPreview, mention.entry.mentions, '[deleted]')
        : mention.entry?.contentPreview
    return (
      mention.post?.title ||
      preview ||
      mention.entry?.title ||
      (id ? `#${id.slice(0, 8)}` : '')
    )
  }
  return mention.actor?.profileName
}

function mentionIsRenderable(mention) {
  const entity =
    mention.targetType === MentionTargetType.Tribe
      ? mention.tribe
      : mention.targetType === MentionTargetType.Content
        ? mention.post || mention.entry
        : mention.actor
  return Boolean(entity && !entity.isDeleted && mentionTargetName(mention))
}

/** MentionDto[] -> API inputs ({ targetType, targetId, localKey }), e.g. for an edit form that is saved untouched. */
export function mentionDtosToInputs(mentions) {
  return (mentions || []).map((m) => ({ targetType: m.targetType, targetId: mentionTargetId(m), localKey: m.localKey }))
}

/**
 * Splits stored text into text segments and mention segments by its "@[n,actor]" / "@[n,tribe]" / "@[n,content]" tokens.
 * A token whose mention is missing, mismatched in type, or whose target is deleted becomes { deleted: true }.
 * @returns {Array<string | {mention: object} | {deleted: true}>}
 */
export function splitContentByMentions(text, mentions) {
  if (!text) return []
  const byKey = new Map((mentions || []).map((m) => [m.localKey, m]))

  const segments = []
  let cursor = 0
  for (const match of text.matchAll(TOKEN_PATTERN)) {
    if (match.index > cursor) segments.push(text.slice(cursor, match.index))
    const mention = byKey.get(Number(match[1]))
    const typeMatches = mention && targetTypeToken(mention.targetType) === match[2].toLowerCase()
    segments.push(typeMatches && mentionIsRenderable(mention) ? { mention } : { deleted: true })
    cursor = match.index + match[0].length
  }
  if (cursor < text.length) segments.push(text.slice(cursor))
  return segments
}

/** Stored text with its tokens rendered to "@Name" (document titles and other plain-text places). */
export function mentionsToPlainText(text, mentions, deletedLabel) {
  return splitContentByMentions(text, mentions)
    .map((segment) => {
      if (typeof segment === 'string') return segment
      return segment.mention ? `@${mentionTargetName(segment.mention)}` : deletedLabel
    })
    .join('')
}

export function mentionNodeAttrs(targetType, entity) {
  if (targetType === MentionTargetType.Tribe) {
    return {
      id: entity.tribeId,
      label: entity.tribeName,
      targetType,
      entity,
    }
  }
  if (targetType === MentionTargetType.Content) {
    const preview =
      entity.contentPreview && entity.mentions?.length
        ? mentionsToPlainText(entity.contentPreview, entity.mentions, '[deleted]')
        : entity.contentPreview
    return {
      id: entity.contentItemId,
      label:
        entity.title ||
        preview ||
        (entity.contentItemId ? `#${entity.contentItemId.slice(0, 8)}` : ''),
      targetType,
      entity,
    }
  }
  return {
    id: entity.actorId,
    label: entity.profileName,
    targetType,
    entity,
  }
}

/** Stored text + MentionDto[] -> TipTap JSON document (one paragraph per line); deleted targets become plain text. */
export function contentToDoc(text, mentions, deletedLabel) {
  const lines = (text || '').split('\n')
  return {
    type: 'doc',
    content: lines.map((line) => {
      const content = splitContentByMentions(line, mentions).map((segment) => {
        if (typeof segment === 'string') return { type: 'text', text: segment }
        if (segment.deleted) return { type: 'text', text: deletedLabel }
        const { mention } = segment
        const entity =
          mention.targetType === MentionTargetType.Tribe
            ? mention.tribe
            : mention.targetType === MentionTargetType.Content
              ? mention.post
                ? { ...mention.post, isPost: true }
                : mention.entry
                  ? { ...mention.entry, isPost: false }
                  : null
              : mention.actor
        return {
          type: MENTION_NODE,
          attrs: mentionNodeAttrs(mention.targetType, entity),
        }
      })
      return content.length > 0 ? { type: 'paragraph', content } : { type: 'paragraph' }
    }),
  }
}

/**
 * TipTap document -> request payload.
 * - content: plain text where each mention chip is "@[n,actor]", "@[n,tribe]", or "@[n,content]". n is assigned per target
 *   in order of first appearance, so the same target mentioned twice shares one n. A literal "@[n,type]" typed as text is
 *   broken with a zero-width space so it is never read as a token.
 * - mentions: [{ targetType, targetId, localKey }] for the API
 * - mentionDtos: [{ targetType, localKey, actor | tribe | post | entry }] for optimistic local rendering
 */
export function docToPayload(doc) {
  const lines = []
  const byTarget = new Map()

  doc.forEach((paragraph) => {
    let line = ''
    paragraph.forEach((child) => {
      if (child.type.name === MENTION_NODE) {
        const { id, targetType, entity } = child.attrs
        const key = `${targetType}:${id}`
        let entry = byTarget.get(key)
        if (!entry) {
          const localKey = byTarget.size + 1
          entry = {
            localKey,
            input: { targetType, targetId: id, localKey },
            dto:
              targetType === MentionTargetType.Tribe
                ? { targetType, localKey, tribe: entity }
                : targetType === MentionTargetType.Content
                  ? entity?.isPost || (entity?.title && !entity?.contentPreview)
                    ? { targetType, localKey, post: entity }
                    : { targetType, localKey, entry: entity }
                  : { targetType, localKey, actor: entity },
          }
          byTarget.set(key, entry)
        }
        line += `@[${entry.localKey},${targetTypeToken(targetType)}]`
        return
      }
      line += (child.text || '').replace(TOKEN_PATTERN, '@[\u200B$1,$2]')
    })
    lines.push(line)
  })

  const entries = [...byTarget.values()]
  return {
    content: lines.join('\n'),
    mentions: entries.map((e) => e.input),
    mentionDtos: entries.map((e) => e.dto),
  }
}
