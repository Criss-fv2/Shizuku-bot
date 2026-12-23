const handler = async m => m.reply(`🕷 *Canal oficial de Shizuku*\n🕸 ${global.rcanal}`)

handler.help = ['canal']
handler.tags = ['main']
handler.command = ['canal', 'rcanal', 'channel']

export default handler
