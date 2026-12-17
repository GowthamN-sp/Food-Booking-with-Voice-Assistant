const cells = line => line.trim().replace(/^\||\|$/g, '').split('|').map(value => value.trim())
const separator = line => cells(line).every(value => /^:?-{3,}:?$/.test(value))

/** A small, text-only Markdown subset. No HTML parsing or executable links. */
export function replyBlocks(content, hasMenuItems = false) {
  let source = String(content || '').trim()
  if (/^[{[]/.test(source)) {
    try {
      const data = JSON.parse(source)
      source = typeof data.reply === 'string' ? data.reply : typeof data.message === 'string' && !data.tool ? data.message : 'Please explore the suggested dishes or try another request.'
    } catch { return [{ type: 'paragraph', text: 'Preparing your reply…' }] }
  }
  // Fenced machine output is not a customer-facing response. React still escapes all text.
  source = source.replace(/```(?:json)?\s*[\s\S]*?```/gi, '').replace(/<[^>]*>/g, '')
  const lines = source.replace(/\r\n/g, '\n').split('\n')
  const blocks = []
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim()
    if (!line || /^\s*(```|~~~)/.test(line)) continue
    if (line.includes('|') && i + 1 < lines.length && separator(lines[i + 1])) {
      const headers = cells(line)
      const isMenuTable = hasMenuItems && headers.some(value => /food|dish|item/i.test(value)) && headers.some(value => /price|cost|amount/i.test(value))
      i += 2
      while (i < lines.length && lines[i].includes('|')) {
        const row = cells(lines[i])
        // Preserve totals embedded in a menu table, while cards display the dishes.
        if (!isMenuTable || row.some(value => /subtotal|total|delivery/i.test(value))) {
          blocks.push({ type: 'paragraph', text: row.map((value, index) => value ? `${headers[index] || ''}: ${value}` : '').filter(Boolean).join(' · ') })
        }
        i++
      }
      i--
      continue
    }
    const heading = line.match(/^#{1,6}\s+(.+)/)
    const list = line.match(/^(?:[-*+]\s+|\d+[.)]\s+)(.+)/)
    const text = (heading?.[1] || list?.[1] || line).replace(/^>\s?/, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/\|/g, ' · ')
    blocks.push({ type: heading ? 'heading' : list ? 'list' : 'paragraph', text })
  }
  return blocks
}

export function inlineParts(text) {
  return text.split(/(\*\*[^*]+\*\*|__[^_]+__|`[^`]+`|\*[^*]+\*)/g).filter(Boolean).map(value => {
    if (/^(\*\*|__)/.test(value)) return { type: 'strong', text: value.slice(2, -2) }
    if (value.startsWith('`')) return { type: 'code', text: value.slice(1, -1) }
    if (value.startsWith('*') && value.endsWith('*')) return { type: 'em', text: value.slice(1, -1) }
    return { type: 'text', text: value.replace(/\*\*|__|`|~~/g, '') }
  })
}
