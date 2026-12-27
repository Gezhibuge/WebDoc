/**
 * Extract root-relative links and image references from Markdown/MDX source.
 * Fenced code and YAML frontmatter are excluded.
 */
export function collectLocalReferences(source) {
  const references = []
  const lines = source.split(/\r?\n/)
  let inFrontmatter = lines[0]?.trim() === '---'
  let inFence = false
  let fenceMarker = ''

  lines.forEach((line, index) => {
    if (inFrontmatter) {
      if (index > 0 && line.trim() === '---') inFrontmatter = false
      return
    }

    const fence = line.match(/^\s*(`{3,}|~{3,})/)
    if (fence) {
      const marker = fence[1]
      if (!inFence) {
        inFence = true
        fenceMarker = marker
      } else if (marker[0] === fenceMarker[0] && marker.length >= fenceMarker.length) {
        inFence = false
        fenceMarker = ''
      }
      return
    }
    if (inFence) return

    const add = (raw) => {
      const value = raw?.replace(/^<|>$/g, '')
      if (value?.startsWith('/')) references.push({ raw: value, line: index + 1 })
    }

    for (const match of line.matchAll(/!?\[[^\]]*\]\(\s*(<[^>]+>|[^)\s]+)(?:\s+["'][^)]*["'])?\s*\)/g)) {
      add(match[1])
    }
    for (const match of line.matchAll(/<[A-Za-z][\w.:-]*\b[^>]*\b(?:src|href)=['"]([^'"]+)['"]/g)) {
      add(match[1])
    }
  })

  return references
}
