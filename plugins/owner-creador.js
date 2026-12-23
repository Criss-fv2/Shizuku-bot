let handler = async (m, { conn }) => {
  try {
    // 🕷 Reacción estilo Shizuku
    await conn.sendMessage(m.chat, {
      react: { text: '🕷', key: m.key }
    });

    // 🕸 Lista de creadores ordenada según lo solicitado
    const users = [
      { nombre: 'Criss-fv2', numero: '5216653470605' },
      { nombre: 'Criss-fv2', numero: '5216644211777' },
      { nombre: 'Criss-fv2', numero: '5216644847052' }
    ];

    // 🕸 Generar las vCards para cada usuario
    let vcards = users.map(user => {
      return `BEGIN:VCARD\nVERSION:3.0\nN:${user.nombre};;;\nFN:${user.nombre}\nTEL;type=CELL;type=VOICE;waid=${user.numero}:${user.numero}\nEND:VCARD`;
    });

    // 🕸 Mensaje estilo anime actualizado
    let texto = `╭━━━〔 ✧ 𝑺𝒉𝒊𝒛𝒖𝒌𝒖 ✧ 〕━━━⬣
┃ ❥ Aquí están mis creadores
┃ ❥ Puedes hablar con ellos si me necesitas
┃ ❥ No seas tímido... 🕷
╰━━━━━━━━━━━━━━━━⬣`;

    // 🕸 Enviar mensaje de texto
    await conn.sendMessage(m.chat, { text: texto }, { quoted: m });

    // 🕸 Enviar lista de contactos múltiples
    await conn.sendMessage(m.chat, {
      contacts: {
        displayName: 'Creadores',
        contacts: vcards.map(vcard => ({ vcard }))
      }
    }, { quoted: m });

  } catch (e) {
    console.error(e);
    await m.reply('✧ Ocurrió un error... inténtalo otra vez');
  }
};

handler.help = ['owner'];
handler.tags = ['main'];
handler.command = ['owner', 'creator', 'creador', 'dueño'];

export default handler;
