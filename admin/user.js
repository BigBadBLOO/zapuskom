import { join } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';
import { hashPassword } from './auth.js';
import { openStore } from './store.js';

let hidden = false;
const output = new Writable({
  write: (chunk, encoding, done) => {
    if (!hidden) process.stdout.write(chunk);
    done();
  },
});
const terminal = createInterface({ input: process.stdin, output, terminal: true });
const askHidden = async (question) => {
  process.stdout.write(question);
  hidden = true;
  const answer = await terminal.question('');
  hidden = false;
  process.stdout.write('\n');
  return answer;
};

const login = (await terminal.question('Логин: ')).trim();
const password = await askHidden('Пароль, от 12 символов (не отображается): ');
const repeated = await askHidden('Пароль ещё раз: ');
terminal.close();

const problem = (!login && 'Логин пустой') || (password.length < 12 && 'Пароль короче 12 символов') || (password !== repeated && 'Пароли не совпали');
if (problem) {
  console.error(`${problem}. Ничего не изменено.`);
  process.exitCode = 1;
} else {
  const store = openStore(process.env.DATA_DIR ?? join(import.meta.dirname, 'data'));
  store.setUser(login, await hashPassword(password));
  store.close();
  console.log('Готово. Прежний вход и открытые сессии отключены.');
}
