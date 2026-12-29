const fs = require('fs');
const path = require('path');

const { BOT_TOKEN, OWNER_ID, TELEGRAM_API = 'https://api.telegram.org' } = process.env;
if (!BOT_TOKEN) throw new Error('Нет BOT_TOKEN: заполните bot/.env');
const owner = Number(OWNER_ID) || 0;
const file = process.env.STATE_FILE || path.join(__dirname, 'state.json');
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Номер сообщения у владельца → чат клиента, чтобы ответ ушёл нужному человеку
const chats = new Map(fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : []);
const remember = (messageId, chatId) => {
  chats.set(messageId, chatId);
  while (chats.size > 5000) chats.delete(chats.keys().next().value);
  fs.writeFileSync(`${file}.tmp`, JSON.stringify([...chats]), { mode: 0o600 });
  fs.renameSync(`${file}.tmp`, file);
};

const api = async (method, params = {}) => {
  for (let attempt = 1; ; attempt += 1) {
    let answer;
    try {
      const response = await fetch(`${TELEGRAM_API}/bot${BOT_TOKEN}/${method}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
        signal: AbortSignal.timeout(60000),
      });
      answer = await response.json();
    } catch (error) {
      answer = { error_code: 500, description: error.cause?.code || error.name };
    }
    if (answer.ok) return answer.result;
    const temporary = answer.error_code === 429 || answer.error_code >= 500;
    if (!temporary || attempt === 5) throw new Error(`${method}: ${answer.description}`);
    await sleep((answer.parameters?.retry_after ?? attempt) * 1000);
  }
};
const say = (chat_id, text) => api('sendMessage', { chat_id, text });

const fromOwner = async (message) => {
  const client = chats.get(message.reply_to_message?.message_id);
  if (!client) return say(owner, 'Чтобы ответить клиенту, ответьте (Reply) на его сообщение.');
  try {
    await api('copyMessage', { chat_id: client, from_chat_id: owner, message_id: message.message_id });
  } catch (error) {
    await say(owner, `Не доставлено клиенту. ${error.message}`);
  }
};

const fromClient = async (message) => {
  const { id, first_name = '', last_name = '', username } = message.from;
  if (message.text?.startsWith('/start')) {
    return say(id, 'Здравствуйте! Это студия «Запуском». Расскажите, чем занимаетесь и какой сайт нужен. Ответим здесь же.');
  }
  try {
    const title = await say(owner, `${[first_name, last_name].join(' ').trim()}${username ? ` @${username}` : ''}`);
    remember(title.message_id, id);
    const copy = await api('copyMessage', { chat_id: owner, from_chat_id: id, message_id: message.message_id });
    remember(copy.message_id, id);
  } catch (error) {
    console.error(error.message);
    return say(id, 'Сообщение не дошло. Напишите, пожалуйста, на zapuskom.develop@mail.ru');
  }
};

const handle = (message) => {
  if (message?.chat.type !== 'private') return;
  if (!owner) return say(message.chat.id, `Ваш OWNER_ID: ${message.from.id}`);
  return message.from.id === owner ? fromOwner(message) : fromClient(message);
};

const run = async () => {
  console.log(`Бот @${(await api('getMe')).username} работает${owner ? '' : ', OWNER_ID не задан'}`);
  for (let offset = 0; ;) {
    let updates = [];
    try {
      updates = await api('getUpdates', { offset, timeout: 30, allowed_updates: ['message'] });
    } catch (error) {
      console.error(error.message);
      await sleep(5000);
    }
    for (const { update_id, message } of updates) {
      try { await handle(message); } catch (error) { console.error(error.message); }
      offset = update_id + 1;
    }
  }
};
run().catch((error) => { console.error(error.message); process.exit(1); });
