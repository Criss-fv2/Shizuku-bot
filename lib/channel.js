const done = new WeakSet()

// Obtiene el ID del canal y añade su etiqueta a los mensajes del bot
export async function setupChannel (conn) {
  if (done.has(conn) || !global.rcanal) return
  done.add(conn)
  const send = conn.sendMessage.bind(conn)
  conn.sendMessage = (jid, content, options) => {
    const media = content?.text || content?.image || content?.video || content?.audio
    if (global.newsletterJid && media && !content.react && !content.edit && !jid.endsWith('@newsletter')) {
      content = { ...content, contextInfo: { ...content.contextInfo, isForwarded: true, forwardedNewsletterMessageInfo: {
        newsletterJid: global.newsletterJid, newsletterName: global.newsletterName, serverMessageId: -1 } } }
    }
    return send(jid, content, options)
  }
  try {
    const data = await conn.newsletterMetadata('invite', global.rcanal.split('/').pop())
    if (data?.id) global.newsletterJid = data.id
    const name = data?.name || data?.thread_metadata?.name?.text
    if (name) global.newsletterName = name
  } catch (e) { console.log('[CANAL]', e.message) }
}
