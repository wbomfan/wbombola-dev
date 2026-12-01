import assert from 'node:assert/strict';
import { parse, lookup, taxonomy, admins } from './lookup.js';

for (const [input, wikiId, articleId] of [
  ['<123, 456>', '123', '456'],
  ['1234,566565', '1234', '566565'],
  ['123 4243244', '123', '4243244'],
  ['where wiki_id=123 and article_id=43151', '123', '43151'],
  ['[12345,431450]', '12345', '431450'],
  ['(147)', '147', undefined],
]) assert.deepEqual(parse(input), { wikiId, articleId }, input);

for (const bad of ['hello', '1 2 3', 'https://example.com/wiki/X', '']) assert.equal(parse(bad), null, bad);

assert.deepEqual(parse('gameofthrones.fandom.com/wiki/Iron_Islands#History'),
  { base: 'https://gameofthrones.fandom.com', title: 'Iron_Islands', curid: null });
assert.equal(parse('https://naruto.fandom.com/pl/wiki/Naruto_Uzumaki').base, 'https://naruto.fandom.com/pl');
assert.equal(parse('https://starwars.fandom.com/wiki/Han_Solo%27s_blaster').title, "Han_Solo's_blaster");

const got = await lookup('https://gameofthrones.fandom.com/wiki/Iron_Islands');
assert.deepEqual(got, { kind: 'ids', base: 'https://gameofthrones.fandom.com', name: 'Wiki of Westeros', dbname: 'gameofthrones', wikiId: '130814', articleId: '2589', title: 'Iron Islands', url: 'https://gameofthrones.fandom.com/wiki/Iron_Islands' });
const hp = await lookup("https://harrypotter.fandom.com/wiki/Harry_Potter_and_the_Philosopher%27s_Stone");
assert.equal(hp.dbname, 'harrypotter');
assert.equal(hp.title, "Harry Potter and the Philosopher's Stone");
assert.deepEqual(await lookup('https://harrypotter.fandom.com/wiki/Special:Search'), { kind: 'ids', base: 'https://harrypotter.fandom.com', url: 'https://harrypotter.fandom.com/', name: hp.name, dbname: 'harrypotter', wikiId: '509' });
assert.equal((await lookup('https://naruto.fandom.com/pl/wiki/Naruto_Uzumaki')).dbname, 'plnaruto');
assert.equal((await lookup('6236')).dbname, 'plnaruto');
assert.match((await lookup('https://gameofthrones.fandom.com/wiki/No_such_page_xyz')).error, /No article/);
assert.equal((await lookup('147')).url, 'https://starwars.fandom.com/');
assert.equal((await lookup('where wiki_id=130814 and article_id=2589')).url, 'https://gameofthrones.fandom.com/wiki/Iron_Islands');
assert.match((await lookup('999999999')).error, /No wiki/);
assert.deepEqual(await lookup('nonsense'), { invalid: true });
const tx = await taxonomy('509', '63');
assert.equal(tx.page.main_entity_type.value, 'Book');
assert.ok(tx.site.franchises.some(f => f.value === 'Harry Potter'));
assert.deepEqual(await taxonomy('999999999', '1'), { site: undefined, page: undefined });
const hpAdmins = await admins('https://harrypotter.fandom.com');
assert.ok(hpAdmins.length > 0);
assert.match(hpAdmins[0].talk, /^https:\/\/harrypotter\.fandom\.com\/wiki\/User_talk:/);
console.log('ok');
