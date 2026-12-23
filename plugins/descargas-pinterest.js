import { pinterestSearch, sendCarousel } from '../lib/media.js'

const handler = async (m, { conn, args, prefix }) => {
  const text = args.join(' ').trim()
  if (!text) return m.reply(`🕷 Dime qué buscar.\nEj: *${prefix}pin gatos*`)
  try {
    const results = await pinterestSearch(m.chat, text)
    if (!results.length) return m.reply('☠ No encontré imágenes con esa búsqueda.')
    await sendCarousel(conn, m, `🕷 *Pinterest:* ${text}`, results.map((r, i) => ({
      image: r.cover,
      text: `🕸 ${i + 1}. ${r.title}`,
      label: '🕷 Ver imagen',
      link: r.cover
    })))
  } catch (e) {
    await m.reply(`☠ ${e.message}`)
    return false
  }
}

handler.help = ['pinterest <búsqueda>']
handler.tags = ['download']
handler.command = ['pinterest', 'pin']

export default handler
