import { database } from '../lib/database.js'

const handler = async (m, { args, prefix, command }) => {
  const group = (database.data.groups[m.chat] ??= {})
  const value = args[0]?.toLowerCase()
  if (!['on', 'off'].includes(value)) {
    return m.reply(`🕸 Bienvenidas y despedidas: *${group.welcome ? 'activadas' : 'desactivadas'}*\nUsa *${prefix}${command} on* o *off*`)
  }
  group.welcome = group.goodbye = value === 'on'
  await database.save()
  await m.reply(`🕷 Bienvenidas y despedidas *${value === 'on' ? 'activadas' : 'desactivadas'}*`)
}

handler.help = ['bienvenidas on/off']
handler.tags = ['grupo']
handler.command = ['bienvenidas', 'bienvenida', 'welcome']
handler.group = true
handler.admin = true

export default handler
