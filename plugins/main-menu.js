import fs from 'fs'
import { database } from '../lib/database.js'

const SECTIONS = [
  ['main', '𝐌𝐀𝐈𝐍'], ['games', '𝐉𝐔𝐄𝐆𝐎𝐒'], ['anime', '𝐀𝐍𝐈𝐌𝐄 & 𝐑𝐄𝐀𝐂𝐂𝐈𝐎𝐍𝐄𝐒'], ['waifu', '𝐖𝐀𝐈𝐅𝐔 𝐒𝐘𝐒𝐓𝐄𝐌'],
  ['economy', '𝐄𝐂𝐎𝐍𝐎𝐌𝐈́𝐀'], ['groups', '𝐆𝐑𝐔𝐏𝐎𝐒'], ['tools', '𝐇𝐄𝐑𝐑𝐀𝐌𝐈𝐄𝐍𝐓𝐀𝐒'], ['download', '𝐃𝐄𝐒𝐂𝐀𝐑𝐆𝐀𝐒'],
  ['serbot', '𝐒𝐄𝐑𝐁𝐎𝐓'], ['nsfw', '𝐀𝐃𝐔𝐋𝐓𝐎𝐒 𝟏𝟖+'], ['owner', '𝐎𝐖𝐍𝐄𝐑']
]

// Descripciones cortas. Un comando nuevo aparece aunque no esté aquí.
const INFO = {
  menu: 'Este menú', canal: 'Canal oficial', infobot: 'Info del bot', p: 'Velocidad', owner: 'Creador', reg: 'Registrarte', unreg: 'Borrar registro',
  report: 'Reportar error', horario: 'Hora mundial', rw: 'Invocar waifu', c: 'Reclamar', col: 'Tu colección', dar: 'Regalar waifu', vender: 'Vender waifu',
  bal: 'Tu dinero', work: 'Trabajar', daily: 'Premio diario', dep: 'Depositar', retirar: 'Retirar', pagar: 'Transferir', robar: 'Robar', leaderboard: 'Ranking',
  play: 'Audio', play2: 'Video', tt: 'TikTok', pinterest: 'Imágenes', fb: 'Facebook', ig: 'Instagram', s: 'Crear sticker', toimg: 'Sticker a foto',
  hd: 'Mejorar foto', bienvenidas: 'On / off', vv: 'Ver 1 vista', ver: 'Ver 1 vista', tourl: 'Archivo a link', prefix: 'Cambiar prefijo'
}

// Plugins con varios comandos que conviene listar uno por uno
const LISTS = {
  'economy.js': ['bal', 'work', 'daily', 'dep', 'retirar', 'pagar', 'robar'],
  'descargas-play.js': ['play', 'play2'],
  'descargas-social.js': ['fb', 'ig']
}

function sectionOf (file, plugin) {
  if (plugin.owner || plugin.rowner) return 'owner'
  if (file.startsWith('nsfw-')) return 'nsfw'
  if (/^(main-|infobot|rg-|owner-creador|tools-report|tools-horario)/.test(file)) return 'main'
  if (file.startsWith('descargas-')) return 'download'
  if (file.startsWith('anime-') || file === 'tools-waifu.js') return 'anime'
  if (/^rpg-(rw|claim|col|dar|vender)/.test(file)) return 'waifu'
  if (/^(game-|juegos-|rpg-|tools-hack|tools-iq)/.test(file)) return 'games'
  if (/^(economy|leaderboard)/.test(file)) return 'economy'
  if (/^(serbot|socket|jadibot)/.test(file)) return 'serbot'
  if (file.startsWith('tools-') && !file.includes('inactivos')) return 'tools'
  return 'groups'
}

const nameOf = plugin => {
  const help = [plugin.help].flat()[0]
  const first = [plugin.command].flat()[0]
  return typeof first === 'string' ? first : String(help).split(' ')[0]
}

const handler = async (m, { conn, plugins, prefix }) => {
  const p = database.data.settings?.prefix === 'none' ? '' : prefix
  const groups = {}
  for (const [file, plugin] of plugins) {
    if (!plugin.command) continue
    const list = (groups[sectionOf(file, plugin)] ??= [])
    for (const name of LISTS[file] || [nameOf(plugin)]) list.push(name)
  }
  const body = SECTIONS.filter(([key]) => groups[key]).map(([key, title]) =>
    `*╭── ⟡ [ ✦ ${title} ] ⟡*\n${groups[key].map(c => `> ✧ ${p}${c}${INFO[c] ? ` — ${INFO[c]}` : ''}`).join('\n')}\n*╰─────────────── ✦*`
  ).join('\n\n')

  const users = Object.values(database.data.users || {})
  const sec = Math.floor(process.uptime())
  const uptime = [sec / 3600, (sec / 60) % 60, sec % 60].map(n => String(Math.floor(n)).padStart(2, '0')).join(':')
  const hour = Number(new Date().toLocaleTimeString('en-US', { timeZone: 'America/Tijuana', hour: '2-digit', hourCycle: 'h23' }))
  const [greeting, face] = hour >= 5 && hour < 12 ? ['buenos días', '(＊^▽^＊) 🕸']
    : hour >= 12 && hour < 19 ? ['buenas tardes', '(｡•̀ᴗ-)✧ 🕸'] : ['buenas noches', '(◕‿◕🕸) 🕸']

  const text = `✦ ⋆｡°☆ 𝐒𝐇𝐈𝐙𝐔𝐊𝐔'𝐒 𝐌𝐄𝐍𝐔 ☆°｡⋆ ✦
❝ ¡Hola *${m.pushName}*, ${greeting}~! ${face}
Soy *Shizuku* y este es mi menú,
úsalo antes de que se me olvide 🕷 ❞

ꙮ *Comandos:* ${Object.values(groups).flat().length} disponibles
ꙮ *Usuarios:* ${users.length} conocidos
ꙮ *Registrados:* ${users.filter(u => u.registered).length} atrapados
ꙮ *Uptime:* ${uptime}
${String.fromCharCode(8206).repeat(4000)}
${body}`

  await conn.sendMessage(m.chat, { image: fs.readFileSync('./assets/shizuku.jpg'), caption: text }, { quoted: m })
}

handler.help = ['menu']
handler.tags = ['main']
handler.command = ['menu', 'help', 'menú']

export default handler
