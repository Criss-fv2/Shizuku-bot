import { tiktokLink, tiktokSearch, sendCarousel } from '../lib/media.js'

const handler = async (m, { conn, args, command, prefix }) => {
  const text = args.join(' ').trim() || m.quoted?.body?.trim() || ''
  if (!text) return m.reply(`🕷 Manda un link o una búsqueda.\nEj: *${prefix}${command} gatos*`)
  try {
    const link = text.match(/https?:\/\/\S*tiktok\.com\/\S+/)?.[0]
    if (link) {
      const v = await tiktokLink(link)
      await conn.sendMessage(m.chat, { video: { url: v.play }, mimetype: 'video/mp4', caption: `🕷 *${v.title}*\n🕸 @${v.author}` }, { quoted: m })
      return
    }
    const results = await tiktokSearch(m.chat, text)
    if (!results.length) return m.reply('☠ No encontré videos con esa búsqueda.')
    const p = prefix || ''
    await sendCarousel(conn, m, `🕷 *TikTok:* ${text}\n🕸 Desliza y elige cuál descargar`, results.map((v, i) => ({
      image: v.cover,
      text: `🕸 *${i + 1}.* ${v.title}\n🕷 @${v.author} · ${v.seconds}s`,
      label: '🕷 Descargar',
      command: `${p}tt ${v.url}`
    })))
  } catch (e) {
    await m.reply(`☠ ${e.message}`)
    return false
  }
}

handler.help = ['tt <link o búsqueda>']
handler.tags = ['download']
handler.command = ['tt', 'tiktok', 'tk', 'tts', 'tiktoksearch', 'buscartt']

export default handler
