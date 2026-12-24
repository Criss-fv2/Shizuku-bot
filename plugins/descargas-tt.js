import { tiktokLink, tiktokSearch, tiktokMedia, sendAlbum } from '../lib/media.js'

const prepare = async v => ({ video: await tiktokMedia(v.play), mimetype: 'video/mp4', caption: `🕷 ${v.title}\n🕸 @${v.author}` })

const handler = async (m, { conn, args, command, prefix }) => {
  const text = args.join(' ').trim() || m.quoted?.body?.trim() || ''
  if (!text) return m.reply(`🕷 Manda un link o una búsqueda.\nEj: *${prefix}${command} gatos*`)
  try {
    const link = text.match(/https?:\/\/\S*tiktok\.com\/\S+/)?.[0]
    if (link) {
      await conn.sendMessage(m.chat, await prepare(await tiktokLink(link)), { quoted: m })
      return
    }
    const results = await tiktokSearch(m.chat, text)
    if (!results.length) throw new Error('No encontré videos con esa búsqueda.')
    const videos = (await Promise.allSettled(results.map(prepare))).filter(r => r.status === 'fulfilled').map(r => r.value)
    if (!videos.length) throw new Error('No pude descargar esos videos.')
    await sendAlbum(conn, m, videos)
  } catch (e) {
    await m.reply(`☠ ${e.message}`)
    return false
  }
}

handler.help = ['tt <link o búsqueda>']
handler.tags = ['download']
handler.command = ['tt', 'tiktok', 'tk', 'tts']

export default handler
