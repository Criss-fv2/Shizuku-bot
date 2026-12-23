import { findVideo, ytDownload, videoCard } from '../lib/media.js'

const handler = async (m, { conn, args, command, prefix }) => {
  const query = args.join(' ').trim()
  if (!query) return m.reply(`🕷 Escribe el nombre o link.\nEj: *${prefix}${command} nombre de la canción*`)
  const audio = ['play', 'ytmp3'].includes(command)
  try {
    const video = await findVideo(query)
    const card = conn.sendMessage(m.chat, { image: { url: video.thumbnail }, caption: videoCard(video) }, { quoted: m }).catch(() => {})
    const [file] = await Promise.all([ytDownload(video, audio ? 'audio' : 'video'), card])
    const name = video.title.replace(/[\\/:*?"<>|]+/g, '').slice(0, 80)
    await conn.sendMessage(m.chat, audio
      ? { audio: { url: file }, mimetype: 'audio/mp4', fileName: `${name}.m4a` }
      : { video: { url: file }, mimetype: 'video/mp4', caption: `🕸 ${video.title}` }, { quoted: m })
  } catch (e) {
    await m.reply(`☠ ${e.message}`)
    return false
  }
}

handler.help = ['play <canción>', 'play2 <video>']
handler.tags = ['download']
handler.command = ['play', 'ytmp3', 'play2', 'ytmp4']

export default handler
