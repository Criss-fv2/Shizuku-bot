// Detección de admins. WhatsApp identifica a cada miembro por número o por LID,
// así que se comparan todos los identificadores disponibles.
export const num = v => String(v || '').split('@')[0].split(':')[0]

export function findMember (meta, ...ids) {
  const wanted = new Set(ids.filter(Boolean).map(num))
  return meta?.participants?.find(p => [p.id, p.jid, p.lid, p.phoneNumber].some(x => x && wanted.has(num(x))))
}

export function senderIds (conn, m) {
  if (m.key?.fromMe) return botIds(conn)
  const k = m.key || {}
  return [m.sender, k.participant, k.participantAlt, k.participantPn, k.participantLid, k.remoteJidAlt, k.senderPn, k.senderLid,
    ...(m.isGroup ? [] : [k.remoteJid])].filter(Boolean)
}

export const botIds = conn => [conn.user?.id, conn.user?.lid, conn.user?.jid].filter(Boolean)
