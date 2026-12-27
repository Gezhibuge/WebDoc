export function absoluteFeedUrl(value, site) {
  return new URL(value, site).href
}

export function escapeXmlAttribute(value) {
  return value.replace(/[&<>"']/g, (character) => {
    const entities = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&apos;'
    }
    return entities[character]
  })
}
