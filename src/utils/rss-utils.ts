export function absoluteFeedUrl(value: string, site: URL): string {
  return new URL(value, site).href
}

export function escapeXmlAttribute(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&apos;'
    }
    return entities[character]
  })
}
