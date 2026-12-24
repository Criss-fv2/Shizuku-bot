import { pinterestSearch, pinterestLink, sendAlbum, download } from '../lib/media.js'

const handler = async (m, { conn, args, prefix }) => {
  const text = args.join(' ').trim()
  if (!text) return m.reply(`🕷 Dime qué buscar o manda un link.\nEj: *${prefix}pin gatos*`)
  try {
    const link = text.match(/https?:\/\/\S*(?:pinterest\.[a-z.]+|pin\.it)\/\S+/)?.[0]
    if (link) {
      const media = await pinterestLink(link)
      await conn.sendMessage(m.chat, media.video
        ? { video: { url: media.video }, mimetype: 'video/mp4' }
        : { image: { url: media.image } }, { quoted: m })
      return
    }
    const results = await pinterestSearch(m.chat, text)
    if (!results.length) throw new Error('No encontré imágenes con esa búsqueda.')
    // Las 7 se bajan a la vez
    const images = (await Promise.allSettled(results.map(r => download(r.cover)))).filter(r => r.status === 'fulfilled').map(r => r.value)
    if (!images.length) throw new Error('No pude descargar las imágenes.')
    await sendAlbum(conn, m, images.map((image, i) => ({ image, ...(i ? {} : { caption: `🕷 *Pinterest:* ${text}` }) })))
  } catch (e) {
    await m.reply(`☠ ${e.message}`)
    return false
  }
}

handler.help = ['pinterest <búsqueda o link>']
handler.tags = ['download']
handler.command = ['pinterest', 'pin']

export default handler
