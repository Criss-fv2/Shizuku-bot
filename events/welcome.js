import { database } from '../lib/database.js'

export const event = 'group-participants.update'
export const enabled = (id) => !!database.data.groups?.[id]?.welcome

export const run = async (conn, update) => {
    try {
        const { id, participants, action } = update
        if (action !== 'add') return
        if (!enabled(id)) return

        for (const entry of participants) {
            const participant = typeof entry === 'string' ? entry : entry.id
            let ppuser
            try {
                ppuser = await conn.profilePictureUrl(participant, 'image')
            } catch {
                ppuser = 'https://i.imgur.com/0Z2vY6L.jpeg'
            }

            const user = participant.split('@')[0]

            const texto =
                `🕸🕸 *Algo cayó en la telaraña* 🕸🕸\n\n` +
                `Bienvenido/a @${user}\n\n` +
                `No te muevas mucho... Blinky tiene hambre.\n\n` +
                `> 🕸 Blinky te está mirando`

            await conn.sendMessage(id, {
                image: { url: ppuser },
                caption: texto,
                mentions: [participant]
            })
        }
    } catch (e) {
        console.error('[WELCOME ERROR]', e.message)
    }
}