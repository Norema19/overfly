import {readFileSync as read} from 'fs';

export async function charge(card) {
  const answer = await fetch('http://127.0.0.1:9/charge?card=' + card);
  return (await answer.json()).id;
}
export const shopName = file => JSON.parse(read(file, 'utf8')).name;

console.log(await charge('42'), shopName('/nowhere/shop.json'));
