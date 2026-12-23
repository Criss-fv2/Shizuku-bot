import fetch from 'node-fetch'

let handler = async (m, { conn, args, command }) => {
    await m.react('🕸')

        try {
        let res = await fetch('https://api.waifu.pics/sfw/waifu')
        let json = await res.json()

        if (!json.url) throw new Error('Sin imagen ☠')

        let caption = `🕸 *¡Waifu random para favorito!* 🕷\n\n¿Cuál es tu favorita? Dime no me dejes sola\~`

        await conn.sendMessage(m.chat, {
            image: { url: json.url },
            caption: caption
        }, { quoted: m })

        await m.react('🕷')

    } catch (e) {
        console.error('✖ WAIFU ERROR:', e)
        await m.react('☠')
        m.reply(`☠ Uy... las waifus se escondieron\~\nInténtalo de nuevo no me dejes sola 🕸`)
    }
}

handler.help = ['waifu']
handler.tags = ['anime']
handler.command = ['waifu']

export default handler