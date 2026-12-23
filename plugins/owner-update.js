import { exec } from 'child_process';

const handler = async (m, { conn }) => {
    let sentMsg = await m.reply('🕸 Actualizando para... espera un momento~ 🕸');

    exec('git pull --ff-only', (err, stdout, stderr) => {
        const text = err
            ? `☠ No pude actualizar. No borré nada.\n${stderr || err.message}`
            : `🕸 Actualización revisada\n\n${stdout}`
        conn.sendMessage(m.chat, { text, edit: sentMsg.key }, { quoted: m })
    })
}

handler.help = ['update'];
handler.tags = ['owner'];
handler.command = ['update', 'up'];
handler.owner = true;

export default handler;