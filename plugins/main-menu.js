import fs from 'fs'
import { database } from '../lib/database.js'

const NAMES = { main: 'MAIN', download: 'DESCARGAS', dl: 'DESCARGAS', tools: 'HERRAMIENTAS', grupos: 'GRUPOS', group: 'GRUPOS',
  fun: 'JUEGOS', game: 'JUEGOS', juegos: 'JUEGOS', grupo: 'GRUPOS', modoadmin: 'GRUPOS', rg: 'MAIN', infobot: 'MAIN', socket: 'SERBOT', anime: 'ANIME', rpg: 'WAIFUS', economy: 'ECONOMÍA', owner: 'OWNER', nsfw: 'ADULTOS (18+)' }

const handler = async (m, { conn, plugins, prefix }) => {
  const p = database.data.settings?.prefix === 'none' ? '' : prefix
  const groups = {}
  for (const [file, plugin] of plugins) {
    if (!plugin.command) continue
    const tag = String([plugin.tags].flat()[0] || file.replace('.js', '').split('-')[0]).toLowerCase()
    const title = NAMES[tag] || NAMES[file.replace('.js', '').split('-')[0]] || tag.toUpperCase()
    const list = plugin.help ? [plugin.help].flat() : [[plugin.command].flat()[0]]
    ;(groups[title] ??= new Set())
    for (const item of list) groups[title].add(String(item))
  }
  const sections = Object.keys(groups).sort().map(t =>
    `╭── 🕸 *${t}*\n${[...groups[t]].map(c => `│ 🕷 ${p}${c}`).join('\n')}\n╰──────────`).join('\n\n')
  const s = Math.floor(process.uptime())
  const text = `🕷 *SHIZUKU-BOT* 🕸\nHola *${m.pushName}*\n⏱ Activa: ${Math.floor(s / 3600)}h ${Math.floor(s / 60) % 60}m\n${String.fromCharCode(8206).repeat(4000)}\n${sections}\n\n🕸 Blinky está limpiando`
  await conn.sendMessage(m.chat, { image: fs.readFileSync('./assets/shizuku.jpg'), caption: text }, { quoted: m })
}

handler.help = ['menu']
handler.tags = ['main']
handler.command = ['menu', 'help', 'menú']

export default handler
