import { spawn } from 'child_process'
import fs from 'fs'
import os from 'os'
import path from 'path'
import yts from 'yt-search'
import { prepareWAMessageMedia, generateWAMessageFromContent, proto } from '@whiskeysockets/baileys'
import { database } from './database.js'

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36'

async function getJSON (url, headers = {}) {
  const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json, text/javascript, */*', ...headers }, signal: AbortSignal.timeout(20000) })
  if (!res.ok) throw new Error(`El sitio respondió ${res.status}`)
  return res.json()
}

// ── YouTube (yt-dlp) ─────────────────────────────────────────
export async function findVideo (query) {
  const id = query.match(/(?:youtu\.be\/|[?&]v=|shorts\/)([\w-]{11})/)?.[1]
  const video = id ? await yts({ videoId: id }) : (await yts(query)).videos?.[0]
  if (!video) throw new Error('No encontré ese video.')
  if (video.seconds > 1200) throw new Error('Dura más de 20 minutos; gastaría demasiados datos.')
  return video
}

const cache = new Map()

export function ytDownload (video, type) {
  const key = `${video.videoId}-${type}`
  const file = path.join(os.tmpdir(), `shizuku-${key}.${type === 'audio' ? 'm4a' : 'mp4'}`)
  if (cache.has(key)) return cache.get(key)
  const format = type === 'audio'
    ? ['-f', 'ba[abr<=80][ext=m4a]/ba[ext=m4a]/ba', '-x', '--audio-format', 'm4a']
    : ['-f', 'b[height<=360][ext=mp4]/bv*[height<=360][vcodec^=avc1]+ba[ext=m4a]/b[height<=480]', '--merge-output-format', 'mp4']
  const job = new Promise((resolve, reject) => {
    const p = spawn('yt-dlp', ['--no-playlist', '--no-warnings', '--js-runtimes', 'node', '-N', '4', '--force-overwrites', ...format, '-o', file, video.url])
    let err = ''
    const timer = setTimeout(() => p.kill(), 5 * 60_000)
    p.stderr.on('data', d => { err = (err + d).slice(-600) })
    p.on('error', () => reject(new Error('Falta yt-dlp. Instálalo con: pip install -U "yt-dlp[default]"')))
    p.on('close', code => {
      clearTimeout(timer)
      if (code === 0 && fs.existsSync(file)) resolve(file)
      else reject(new Error(err.trim().split('\n').pop() || 'No se pudo descargar.'))
    })
  })
  cache.set(key, job)
  const forget = () => { cache.delete(key); fs.rm(file, { force: true }, () => {}) }
  job.then(() => setTimeout(forget, 30 * 60_000).unref(), forget)
  return job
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

// ── TikTok ───────────────────────────────────────────────────
const abs = u => !u ? null : u.startsWith('http') ? u : 'https://www.tikwm.com' + u
const tkItem = v => ({
  id: String(v.video_id || v.id),
  title: (v.title || 'TikTok').slice(0, 120),
  author: v.author?.unique_id || 'desconocido',
  seconds: v.duration || 0,
  cover: abs(v.cover || v.origin_cover),
  play: abs(v.play || v.wmplay),
  get url () { return `https://www.tiktok.com/@${this.author}/video/${this.id}` }
})

export async function tiktokLink (url) {
  const j = await getJSON('https://www.tikwm.com/api/?url=' + encodeURIComponent(url))
  if (j.code !== 0) throw new Error('No pude leer ese link de TikTok.')
  return tkItem(j.data)
}

export const tiktokSearch = (chat, query) =>
  fresh(`${chat}|tt|${query.toLowerCase()}`, 5, async cursor => {
    const j = await getJSON(`https://www.tikwm.com/api/feed/search?keywords=${encodeURIComponent(query)}&count=20&cursor=${cursor || 0}`)
    if (j.code !== 0) throw new Error('La búsqueda de TikTok no respondió. Intenta en unos segundos.')
    return { items: (j.data?.videos || []).map(tkItem), next: j.data?.hasMore ? j.data.cursor : null }
  })

// ── Pinterest (endpoint interno de la web) ───────────────────
export const pinterestSearch = (chat, query) =>
  fresh(`${chat}|pin|${query.toLowerCase()}`, 7, async bookmark => {
    const source = `/search/pins/?q=${encodeURIComponent(query)}&rs=typed`
    const data = { options: { query, scope: 'pins', page_size: 25, ...(bookmark ? { bookmarks: [bookmark] } : {}) }, context: {} }
    const j = await getJSON(
      `https://www.pinterest.com/resource/BaseSearchResource/get/?source_url=${encodeURIComponent(source)}&data=${encodeURIComponent(JSON.stringify(data))}`,
      { 'X-Requested-With': 'XMLHttpRequest', 'X-Pinterest-PWS-Handler': 'www/search/[scope].js', Referer: 'https://www.pinterest.com/' })
    const items = (j.resource_response?.data?.results || [])
      .map(p => ({ id: p.id, title: (p.grid_title || p.title || query).slice(0, 80), cover: (p.images?.['736x'] || p.images?.orig)?.url }))
      .filter(p => p.id && p.cover)
    const next = j.resource_response?.bookmark
    return { items, next: next && next !== '-end-' ? next : null }
  })

// ── Carrusel ─────────────────────────────────────────────────
export async function sendCarousel (conn, m, text, cards) {
  if (database.data.settings?.carrusel === false) {
    for (const c of cards) {
      await conn.sendMessage(m.chat, { image: { url: c.image }, caption: `${c.text}\n${c.command || c.link || ''}` }, { quoted: m })
    }
    return
  }
  const built = await Promise.all(cards.map(async c => {
    const media = await prepareWAMessageMedia({ image: { url: c.image } }, { upload: conn.waUploadToServer })
    const button = c.command
      ? { name: 'quick_reply', buttonParamsJson: JSON.stringify({ display_text: c.label, id: c.command }) }
      : { name: 'cta_url', buttonParamsJson: JSON.stringify({ display_text: c.label, url: c.link }) }
    return { header: { hasMediaAttachment: true, imageMessage: media.imageMessage }, body: { text: c.text }, nativeFlowMessage: { buttons: [button] } }
  }))
  const msg = generateWAMessageFromContent(m.chat, {
    viewOnceMessage: { message: {
      messageContextInfo: { deviceListMetadata: {}, deviceListMetadataVersion: 2 },
      interactiveMessage: proto.Message.InteractiveMessage.fromObject({ body: { text }, carouselMessage: { cards: built, messageVersion: 1 } })
    } }
  }, { quoted: m, userJid: conn.user.id })
  await conn.relayMessage(m.chat, msg.message, {
    messageId: msg.key.id,
    additionalNodes: [{ tag: 'biz', attrs: {}, content: [{ tag: 'interactive', attrs: { type: 'native_flow', v: '1' }, content: [{ tag: 'native_flow', attrs: { v: '9', name: 'mixed' } }] }] }]
  })
}
