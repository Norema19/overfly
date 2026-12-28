const {readFileSync} = require('fs');

class Orders {
  constructor(pool) { this.pool = pool; }
  async total(name) {
    const {rows} = await this.pool
      .query('select total from orders where name = $1', [name]);
    return rows.reduce((sum, row) => sum + row.total, 0);
  }
}
async function charge(card, amount) {
  const answer = await fetch('http://127.0.0.1:9/charge', {method: 'POST', body: JSON.stringify({card, amount})});
  if (!answer.ok) throw new Error('refused ' + answer.status);
  return (await answer.json()).id;
}
async function pay(orders, name, card) { return charge(card, await orders.total(name)); }
const shopName = file => JSON.parse(readFileSync(file, 'utf8')).name;
const status = code => fetch('http://127.0.0.1:9/' + code).then(answer => answer.status);

module.exports = {Orders, charge, pay, shopName, status};
