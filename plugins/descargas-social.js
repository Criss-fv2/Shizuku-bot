import { socialDownload } from '../lib/media.js'
import fs from 'fs'

const handler = async (m, { conn, args, command, prefix }) => {
  const url = (args.join(' ') || m.quoted?.body || '').match(/https?:\/\/\S*(?:facebook\.com|fb\.watch|instagram\.com)\S*/)?.[0]
  if (!url) return m.reply(`🕷 Manda el link.\nEj: *${prefix}${command} https://...*`)
  let file
  try {
    file = await socialDownload(url)
    await conn.sendMessage(m.chat, { video: { url: file }, mimetype: 'video/mp4', caption: '🕷 Blinky lo atrapó' }, { quoted: m })
  } catch (e) {
    await m.reply(`☠ ${e.message}`)
    return false
  } finally {
    if (file) fs.rm(file, { force: true }, () => {})
  }
}

handler.help = ['fb <link>', 'ig <link>']
handler.tags = ['download']
handler.command = ['fb', 'facebook', 'ig', 'instagram']

export default handler
