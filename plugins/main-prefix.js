import { database } from '../lib/database.js'

const handler = async (m, { args }) => {
  database.data.settings ??= {}
  const value = (args.join(' ') || '').toLowerCase()
  if (!value) return m.reply('🕸 Usa:\n*.prefix !* → solo ese símbolo\n*.prefix sin prefix* → sin símbolo\n*.prefix normal* → # . / $')
  if (value.startsWith('sin')) database.data.settings.prefix = 'none'
  else if (value === 'normal') delete database.data.settings.prefix
  else if (/^[^\w\s]$/u.test(value)) database.data.settings.prefix = value
  else return m.reply('☠ El prefijo debe ser un solo símbolo.')
  await database.save()
  await m.reply(`🕷 Prefijo actualizado: *${value}*`)
}

handler.help = ['prefix <símbolo | sin prefix | normal>']
handler.tags = ['owner']
handler.command = ['prefix']
handler.owner = true

export default handler
