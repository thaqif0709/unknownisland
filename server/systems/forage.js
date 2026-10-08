// Foraging (flag forage): what E does to the mushrooms, wild mint and seaweed that grow on the
// Landing. Where they grow is WG.generateObjects (and the land bridge's chunks, objects.js);
// how long they take to come back is WG.THINGS; how they look is public/js/111-forage.js.
// Mushrooms roast at a fire like fish (fishing.js cookFish, from ITEM_INFO.cooks), and the
// recipes that use them are WG.RECIPES (flag forage).
const WG = require('../shared/world-gen');
const { RULES, ITEMS } = WG;

function pick(item, gone, said) {
  return function (p, o, { say, changed }) {
    if (!WG.feature('forage')) return;
    const s = o.state;
    if (s.picked) return say(gone);
    const n = RULES.FORAGE.PICK;
    s.picked = true; s.pickedDay = this.day;
    this.give(p, item, n);
    this.fx(p, 'swing');
    say(`${said} +${n} ${ITEMS[item].toLowerCase()}`);
    changed();
  };
}

// What E does to each (`this` is the Island).
const uses = {
  mushroom: { use: pick('mushroom', 'Only stalks left. More will come up by morning.', 'Mushrooms, into your bag. Roast them at a fire.') },
  mint: { use: pick('mint', 'Picked bare. New leaves by morning.', 'Wild mint. It smells of somewhere cool.') },
  seaweed: { use: pick('seaweed', 'The sea will bring more by morning.', 'Seaweed, cold and salty.') },
};

module.exports = { uses };
