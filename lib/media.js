import { spawn } from 'child_process'
import fs from 'fs'
import os from 'os'
import path from 'path'
import yts from 'yt-search'
import { generateWAMessage, generateWAMessageFromContent, delay } from '@whiskeysockets/baileys'
import { database } from './database.js'

const UA = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Mobile Safari/537.36'

const run = (cmd, args, timeout = 5 * 60_000) => new Promise((resolve, reject) => {
  const p = spawn(cmd, args)
  const out = []
  let err = ''
  const timer = setTimeout(() => p.kill(), timeout)
  p.stdout.on('data', d => out.push(d))
  p.stderr.on('data', d => { err = (err + d).slice(-600) })
  p.on('error', () => reject(new Error(`Falta instalar ${cmd}`)))
  p.on('close', code => {
    clearTimeout(timer)
    code === 0 ? resolve(Buffer.concat(out)) : reject(new Error(err.trim().split('\n').pop() || `${cmd} falló`))
  })
})

// Pide como un navegador; si el sitio bloquea a Node, reintenta con curl
async function request (url, { headers = {}, body } = {}) {
  const all = { 'User-Agent': UA, Accept: '*/*', ...headers }
  try {
    const res = await fetch(url, { method: body ? 'POST' : 'GET', headers: all, body, signal: AbortSignal.timeout(20000) })
    if (!res.ok) throw new Error(`El sitio respondió ${res.status}`)
    return Buffer.from(await res.arrayBuffer())
  } catch (first) {
    const args = ['-sSLf', '--compressed', '--max-time', '40']
    for (const [k, v] of Object.entries(all)) args.push('-H', `${k}: ${v}`)
    if (body) args.push('--data', String(body))
    try { return await run('curl', [...args, url]) } catch { throw first }
  }
}
const getJSON = async (url, options) => JSON.parse((await request(url, options)).toString())

// ── YouTube (yt-dlp) ─────────────────────────────────────────
export async function findVideo (query) {
  const id = query.match(/(?:youtu\.be\/|[?&]v=|shorts\/)([\w-]{11})/)?.[1]
  const video = id ? await yts({ videoId: id }) : (await yts(query)).videos?.[0]
  if (!video) throw new Error('No encontré ese video.')
  if (video.seconds > 1200) throw new Error('Dura más de 20 minutos; gastaría demasiados datos.')
  return video
}

// Cada intento es [cliente de YouTube, formato]; del más rápido al de respaldo
const ATTEMPTS = {
  audio: [['android', 'ba[abr<=60][ext=m4a]/ba[ext=m4a]'], ['default', 'ba[abr<=60][ext=m4a]/ba[ext=m4a]/ba'], ['android', '18/b[height<=360]'], ['web_embedded', 'ba/18']],
  video: [['android', 'bv*[height<=240][vcodec^=avc1]+ba[ext=m4a]/18/b[height<=360]'], ['default', 'bv*[height<=240][vcodec^=avc1]+ba[ext=m4a]/18/b[height<=480]'], ['web_embedded', '18/b[height<=480]']]
}

async function fetchYouTube (url, type, file) {
  let last
  for (const [client, format] of ATTEMPTS[type]) {
    const extra = type === 'audio' ? ['-x', '--audio-format', 'm4a'] : ['--merge-output-format', 'mp4']
    try {
      await run('yt-dlp', ['--no-playlist', '--no-warnings', '--js-runtimes', 'node', '-N', '4', '--force-overwrites',
        '--extractor-args', `youtube:player_client=${client}`, '-f', format, ...extra, '-o', file, url])
      if (fs.existsSync(file)) return file
    } catch (e) { last = e }
  }
  throw last || new Error('No se pudo descargar.')
}

const cache = new Map()

export function ytDownload (video, type) {
  const key = `${video.videoId}-${type}`
  if (cache.has(key)) return cache.get(key)
  const file = path.join(os.tmpdir(), `shizuku-${key}.${type === 'audio' ? 'm4a' : 'mp4'}`)
  const job = fetchYouTube(video.url, type, file)
  cache.set(key, job)
  const forget = () => { cache.delete(key); fs.rm(file, { force: true }, () => {}) }
  job.then(() => setTimeout(forget, 30 * 60_000).unref(), forget)
  return job
}

// ── Facebook / Instagram (yt-dlp) ────────────────────────────
export async function socialDownload (url) {
  const file = path.join(os.tmpdir(), `shizuku-social-${Date.now()}.mp4`)
  await run('yt-dlp', ['--no-playlist', '--no-warnings', '-f', 'b[height<=480][ext=mp4]/bv*[height<=480]+ba/b', '--merge-output-format', 'mp4', '--max-filesize', '60M', '-o', file, url])
  if (!fs.existsSync(file)) throw new Error('El video es demasiado grande o privado.')
  return file
}

export const videoCard = v =>
  `╭─ 🕷 *${v.title}*\n│ 🕸 Canal: ${v.author?.name || '—'}\n│ 🕸 Duración: ${v.timestamp || '—'}\n│ 🕸 Vistas: ${(v.views || 0).toLocaleString('es-MX')}\n╰─ ${v.url}`

// ── Sin repetidos ────────────────────────────────────────────
function memory (key) {
  database.data.seen ??= {}
  return (database.data.seen[key] ??= { ids: [], next: null })
}

async function fresh (key, amount, fetchPage) {
  const mem = memory(key)
  const out = []
  let restarted = false
  for (let page = 0; page < 8 && out.length < amount; page++) {
    const { items, next } = await fetchPage(mem.next)
    let leftovers = false
    for (const item of items) {
      if (mem.ids.includes(item.id) || out.some(o => o.id === item.id)) continue
      if (out.length < amount) out.push(item)
      else leftovers = true
    }
    // Solo se avanza de página cuando ya no quedan resultados nuevos en ésta
    if (!leftovers) mem.next = next || null
    if (!next && out.length < amount) {
      if (restarted) break
      restarted = true
      mem.next = null
      mem.ids = []
    }
  }
  mem.ids = [...mem.ids, ...out.map(o => o.id)].slice(-1000)
  await database.save().catch(() => {})
  return out
}

// ── TikTok (mismas peticiones que hace la web de tikwm) ──────
const abs = u => !u ? null : u.startsWith('http') ? u : 'https://www.tikwm.com' + u
const TK = { Referer: 'https://www.tikwm.com/', Origin: 'https://www.tikwm.com', Cookie: 'current_language=en', 'X-Requested-With': 'XMLHttpRequest' }
const tikwm = (endpoint, params) => getJSON(`https://www.tikwm.com/api/${endpoint}`, {
  headers: { ...TK, 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
  body: new URLSearchParams(params).toString()
})
const tkItem = v => ({
  id: String(v.video_id || v.id),
  title: (v.title || 'TikTok').slice(0, 120),
  author: v.author?.unique_id || 'desconocido',
  seconds: v.duration || 0,
  play: abs(v.play || v.wmplay)
})

export const tiktokMedia = url => request(url, { headers: TK })
export const download = url => request(url)

export async function tiktokLink (url) {
  const j = await tikwm('', { url, web: '1' })
  if (j.code !== 0) throw new Error('No pude leer ese link de TikTok.')
  return tkItem(j.data)
}

export const tiktokSearch = (chat, query) =>
  fresh(`${chat}|tt|${query.toLowerCase()}`, 5, async cursor => {
    const j = await tikwm('feed/search', { keywords: query, count: '20', cursor: String(cursor || 0), web: '1' })
    if (j.code !== 0) throw new Error('TikTok no respondió. Intenta en unos segundos.')
    const videos = (j.data?.videos || []).map(tkItem).filter(v => v.play)
    // Los videos cortos gastan menos datos, así que van primero
    videos.sort((a, b) => (a.seconds > 60) - (b.seconds > 60))
    return { items: videos, next: j.data?.hasMore ? j.data.cursor : null }
  })

// ── Pinterest (endpoint interno de la web) ───────────────────
const PIN = {
  Accept: 'application/json, text/javascript, */*; q=0.01',
  Referer: 'https://id.pinterest.com/',
  'X-App-Version': 'c056fb7',
  'X-Pinterest-AppState': 'active',
  'X-Pinterest-PWS-Handler': 'www/index.js',
  'X-Requested-With': 'XMLHttpRequest'
}

export const pinterestSearch = (chat, query) =>
  fresh(`${chat}|pin|${query.toLowerCase()}`, 7, async bookmark => {
    const source = `/search/pins/?q=${encodeURIComponent(query)}&rs=typed`
    const data = { options: { query, scope: 'pins', rs: 'typed', redux_normalize_feed: true, source_url: source, ...(bookmark ? { bookmarks: [bookmark] } : {}) }, context: {} }
    const j = await getJSON(`https://id.pinterest.com/resource/BaseSearchResource/get/?source_url=${encodeURIComponent(source)}&data=${encodeURIComponent(JSON.stringify(data))}`, { headers: PIN })
    const items = (j.resource_response?.data?.results || [])
      .map(p => ({ id: p.id, cover: (p.images?.['736x'] || p.images?.orig)?.url }))
      .filter(p => p.id && p.cover)
    const next = j.resource_response?.bookmark
    return { items, next: next && next !== '-end-' ? next : null }
  })

export async function pinterestLink (url) {
  const html = (await request(url)).toString()
  const video = html.match(/https:\/\/v1\.pinimg\.com\/videos\/[^"\\]+\.mp4/)?.[0]
  if (video) return { video }
  const image = html.match(/property="og:image"[^>]*content="([^"]+)"/)?.[1] || html.match(/https:\/\/i\.pinimg\.com\/(?:originals|736x)\/[^"\\]+\.(?:jpg|png|gif)/)?.[0]
  if (!image) throw new Error('No pude leer ese link de Pinterest.')
  return { image }
}

// ── Álbum: varias fotos o videos agrupados ───────────────────
export async function sendAlbum (conn, m, medias) {
  if (medias.length < 2) return conn.sendMessage(m.chat, medias[0], { quoted: m })
  const album = generateWAMessageFromContent(m.chat, {
    albumMessage: {
      expectedImageCount: medias.filter(x => x.image).length,
      expectedVideoCount: medias.filter(x => x.video).length
    }
  }, { quoted: m, userJid: conn.user.id })
  // Se suben todos a la vez y luego se envían en orden
  const ready = (await Promise.allSettled(medias.map(x => generateWAMessage(m.chat, x, { upload: conn.waUploadToServer, userJid: conn.user.id }))))
    .filter(r => r.status === 'fulfilled').map(r => r.value)
  if (!ready.length) throw new Error('No pude subir los archivos.')
  await conn.relayMessage(m.chat, album.message, { messageId: album.key.id })
  for (const item of ready) {
    item.message.messageContextInfo = { messageAssociation: { associationType: 1, parentMessageKey: album.key } }
    await conn.relayMessage(m.chat, item.message, { messageId: item.key.id })
    await delay(150)
  }
}
