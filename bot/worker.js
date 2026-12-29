// Бот @zapuskom_bot в Cloudflare Workers. Ничего не хранит: номер чата клиента стоит в конце сообщения (#id…).
// Переменные: BOT_TOKEN, OWNER_ID, SECRET (латиница и цифры, придумать самому)
const NAMES = {
  repair: 'Ремонт', furniture: 'Мебель', coffee: 'Кофейня', auto: 'Автосервис', beauty: 'Салон красоты',
  landing: 'Лендинг', company: 'Компания', shop: 'Магазин',
  texts: 'Тексты', crm: 'Связь с CRM', booking: 'Онлайн-запись', support: 'Поддержка',
};
const EMAIL = 'zapuskom.develop@mail.ru';

const api = async (env, method, params) => {
  const response = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/${method}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(params),
  });
  const answer = await response.json();
  if (!answer.ok) throw new Error(`${method}: ${answer.description}`);
  return answer.result;
};

// repair-company-texts_crm-110000 → текст заявки
const order = (code) => {
  const [business, site, extras, total] = code.split('-');
  if (!NAMES[business] || !NAMES[site]) return '';
  const chosen = (extras || '').split('_').map((id) => NAMES[id]).filter(Boolean);
  return [
    `Бизнес: ${NAMES[business]}`, `Сайт: ${NAMES[site]}`,
    chosen.length && `Дополнительно: ${chosen.join(', ')}`,
    /^\d{1,8}$/.test(total) && `Смета на сайте: ${Number(total).toLocaleString('ru-RU')} ₽`,
  ].filter(Boolean).join('\n');
};

const fromOwner = async (env, message, say) => {
  const reply = message.reply_to_message;
  const client = reply?.from?.is_bot && reply.text?.match(/#id(\d+)$/)?.[1];
  if (!client) return say(env.OWNER_ID, 'Чтобы ответить клиенту, ответьте (Reply) на сообщение с меткой #id.');
  try {
    await api(env, 'copyMessage', { chat_id: client, from_chat_id: message.chat.id, message_id: message.message_id });
  } catch (error) {
    await say(env.OWNER_ID, `Не доставлено клиенту. ${error.message}`);
  }
};

const fromClient = async (env, message, say) => {
  const { id, first_name = '', last_name = '', username } = message.from;
  const person = `${first_name} ${last_name}`.trim() + (username ? ` @${username}` : '');
  const notify = (title, text) => say(env.OWNER_ID, `${title}: ${person}\n\n${text}\n\n#id${id}`);
  try {
    if (message.text?.startsWith('/start')) {
      const text = order(message.text.slice(7));
      if (text) await notify('Новая заявка', text);
      await say(id, text
        ? `Заявку получили:\n\n${text}\n\nНапишите пару слов о бизнесе и как к вам обращаться. Ответим здесь же.`
        : 'Здравствуйте! Это студия «Запуском». Расскажите, чем занимаетесь и какой сайт нужен. Ответим здесь же.');
    } else if (message.text) {
      for (let at = 0; at < message.text.length; at += 3500) await notify('Сообщение', message.text.slice(at, at + 3500));
    } else {
      await notify('Вложение', 'Файл ниже. Отвечайте на это сообщение.');
      await api(env, 'copyMessage', { chat_id: env.OWNER_ID, from_chat_id: id, message_id: message.message_id });
    }
  } catch (error) {
    console.error(error.message);
    await say(id, `Сообщение не дошло. Напишите, пожалуйста, на ${EMAIL}`);
  }
};

export default {
  async fetch(request, env) {
    if (!env.BOT_TOKEN || !env.OWNER_ID || !env.SECRET) return new Response('Заполните BOT_TOKEN, OWNER_ID и SECRET', { status: 500 });
    const url = new URL(request.url);
    if (request.method === 'GET' && url.pathname === '/setup' && url.searchParams.get('key') === env.SECRET) {
      try {
        await api(env, 'setWebhook', { url: `${url.origin}/`, secret_token: env.SECRET, allowed_updates: ['message'] });
        return new Response('Бот подключён');
      } catch (error) {
        return new Response(error.message, { status: 502 });
      }
    }
    if (request.method !== 'POST' || request.headers.get('X-Telegram-Bot-Api-Secret-Token') !== env.SECRET) return new Response('', { status: 404 });
    const { message } = await request.json();
    if (message?.chat.type !== 'private') return new Response('ok');
    const say = (chat_id, text) => api(env, 'sendMessage', { chat_id, text });
    try {
      await (String(message.from.id) === String(env.OWNER_ID) ? fromOwner : fromClient)(env, message, say);
    } catch (error) {
      console.error(error.message);
    }
    return new Response('ok');
  },
};
