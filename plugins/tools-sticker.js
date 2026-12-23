import { downloadMediaMessage } from '@whiskeysockets/baileys'
import { sticker } from '../lib/sticker.js'

const handler = async (m, { conn }) => {
  const source = m.quoted?.message ? { key: m.quoted.key, message: m.quoted.message } : m
  if (!source.message?.imageMessage && !source.message?.videoMessage) return m.reply('🕸 Responde a una imagen o video corto.')
  const media = await downloadMediaMessage(source, 'buffer', {})
  await conn.sendMessage(m.chat, { sticker: await sticker(media, false, global.packname, global.author) }, { quoted: m })
}

handler.help = ['s']
handler.tags = ['tools']
handler.command = ['s', 'sticker', 'stiker']

export default handler
