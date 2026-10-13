// The Sleeper's requests, carved on the stones (sleeper_requests table).
// stone: where it appears (shore, spring, ridge; null = any). days: time to answer.
// conditions.type:
//   offer        bring items to the stone        { item, count }
//   lanterns_lit lit lanterns at once            { count, minHeight }
//   lantern_fed  one lantern lit and full enough { which: 'east'|'shore'|'spring'|'high', fuel }
//   gather       frogs at the stone at night     { count }
//   fires_dawn   fires still burning at sunrise  { count }
//   fog_walk     stand in thick fog, come back   { seconds }
//   bugs         bugs caught while it's carved   { count }
//   find         someone finds a journal entry   { key }
//   in_cave      frogs in a cave at once         { cave, count }
//   wake         light a dormant boss (bosses.js bossWake) { boss } (flag settlement)
//   collect_order pick up finds the step washes up, in this order { items: [tide keys] } (flag settlement)
//   ring_at      ring the bell the step washes up, at the lowest tide { what, by: the dormant boss it lies by } (flag settlement)
// reward / penalty: a list of { type } from calm, gift, relic, note, light / press, dread, douse
// pool: false = only asked as a step of a region's chain (the order is in server/regions/<id>.js),
// never picked at random.
const SLEEPER = [
  { key: 'east_flame', text: 'Feed the east flame before the dark moon.', stone: 'shore', days: 4, minDay: 2,
    conditions: { type: 'lantern_fed', which: 'east', fuel: 900 }, reward: [{ type: 'calm', nights: 1 }, { type: 'gift' }], penalty: [{ type: 'press', days: 2 }],
    doneText: 'Warm. I remember warm.', failText: 'The east is dark. So am I.' },
  { key: 'spring_return', text: 'Return what was taken from the spring.', stone: 'spring', days: 3, minDay: 1,
    conditions: { type: 'offer', item: 'stone', count: 8 }, reward: [{ type: 'relic', key: 'eye_stone' }], penalty: [{ type: 'dread', amount: 15 }],
    doneText: 'It is whole. I can see you now.', failText: 'Still taken.' },
  { key: 'three_lights', text: 'Three lights on the ridge. Then I will show you.', stone: 'ridge', days: 5, minDay: 3,
    conditions: { type: 'lanterns_lit', count: 3, minHeight: 7 }, reward: [{ type: 'relic', key: 'old_tooth' }, { type: 'note' }], penalty: [{ type: 'press', days: 2 }],
    doneText: 'Look beneath the stone.', failText: 'Dark on the ridge. I will not show you.' },
  { key: 'fog_walk', text: 'One of you walked into the fog. Walk in after them, and come back.', stone: null, days: 3, minDay: 4,
    conditions: { type: 'fog_walk', seconds: 30 }, reward: [{ type: 'calm', nights: 1 }, { type: 'note' }], penalty: [{ type: 'dread', amount: 20 }],
    doneText: 'You came back. They did not.', failText: 'Nobody came.' },
  { key: 'gather_dark', text: 'Come to me together when it is dark. Stand where I can see you.', stone: null, days: 3, minDay: 2,
    conditions: { type: 'gather', count: 2 }, reward: [{ type: 'relic', key: 'carved_mask' }], penalty: [{ type: 'douse' }],
    doneText: 'Two. Three. I counted you.', failText: 'Alone, all of you.' },
  { key: 'keep_fires', text: 'Keep two fires awake until the sun.', stone: 'shore', days: 3, minDay: 1,
    conditions: { type: 'fires_dawn', count: 2 }, reward: [{ type: 'gift' }], penalty: [{ type: 'press', days: 1 }],
    doneText: 'The dark was shorter.', failText: 'The fires slept. So did you.' },
  { key: 'seeds_mouth', text: 'Seeds for the mouth that feeds you.', stone: 'spring', days: 3, minDay: 1,
    conditions: { type: 'offer', item: 'seeds', count: 6 }, reward: [{ type: 'light' }, { type: 'gift' }], penalty: [{ type: 'press', days: 1 }],
    doneText: 'Fed.', failText: 'Hungry.' },
  { key: 'eat_dark', text: 'Eat what flies in the dark. Five of them.', stone: null, days: 3, minDay: 1,
    conditions: { type: 'bugs', count: 5 }, reward: [{ type: 'calm', nights: 1 }], penalty: [{ type: 'dread', amount: 10 }],
    doneText: 'Good. Grow.', failText: 'Thin frogs.' },
  { key: 'sea_voice', text: 'Bring me the voice of the sea.', stone: 'shore', days: 5, minDay: 3,
    conditions: { type: 'find', key: 'conch' }, reward: [{ type: 'relic', key: 'carved_mask' }, { type: 'calm', nights: 1 }], penalty: [{ type: 'press', days: 2 }],
    doneText: 'I heard it. I have not heard it in so long.', failText: 'Quiet.' },

  // ---- The Landing's chain (W8). Something is coming up out of the sea: the Tidewife. ----
  { key: 'landing_watch', pool: false, text: 'Something is coming up out of the water. Keep two fires awake until the sun.', stone: 'shore', days: 3,
    conditions: { type: 'fires_dawn', count: 2 }, reward: [{ type: 'gift' }], penalty: [{ type: 'press', days: 1 }],
    doneText: 'It stayed in the water. It did not like the light.', failText: 'It came up while you slept. Look at the sand.' },
  { key: 'landing_weight', pool: false, text: 'It digs at my shore. Bring twelve stones to the spring, so I can hold the sand down.', stone: 'spring', days: 3,
    conditions: { type: 'offer', item: 'stone', count: 12 }, reward: [{ type: 'calm', nights: 1 }], penalty: [{ type: 'dread', amount: 15 }],
    doneText: 'Heavy. Good. It cannot dig here now.', failText: 'It took more of the shore.' },
  { key: 'landing_together', pool: false, text: 'It is louder when you are alone. Come to me together, when it is dark.', stone: 'ridge', days: 3,
    conditions: { type: 'gather', count: 2 }, reward: [{ type: 'light' }, { type: 'note' }], penalty: [{ type: 'douse' }],
    doneText: 'You heard it too. Scratching, under the sand.', failText: 'Alone. It likes you alone.' },
  { key: 'landing_east', pool: false, text: 'Feed the east flame. It watches the water for me.', stone: 'shore', days: 4,
    conditions: { type: 'lantern_fed', which: 'east', fuel: 1200 }, reward: [{ type: 'calm', nights: 1 }, { type: 'gift' }], penalty: [{ type: 'press', days: 2 }],
    doneText: 'I can see it now. It is bigger than it was.', failText: 'The east is dark. It came closer.' },
  { key: 'landing_call', pool: false, text: 'Light three lanterns, so it can find its way to you. Then it will come.', stone: 'ridge', days: 5,
    conditions: { type: 'lanterns_lit', count: 3, minHeight: 0 }, reward: [{ type: 'note' }], penalty: [{ type: 'press', days: 2 }],
    doneText: 'It is coming. At the lowest tide, on the east sand.', failText: 'It lost its way. Light them again.' },

  // The Landing's quest line with the settlement flag (S0, docs/roadmap/LANDING-QUESTS.md): its own steps.
  { key: 'landing_fires', pool: false, text: 'Something is coming up out of the water. Light two fires near me, and keep them burning while it tries.', stone: 'shore', days: 1,
    conditions: { type: 'defend_fires', count: 2 }, reward: [{ type: 'gift' }], penalty: [],
    doneText: 'It went back into the water. It did not like the light.', failText: 'They put the fire out. Light it again.' },
  { key: 'landing_shelter', pool: false, text: 'Rain is coming, and the wind with it. Build a roof near me, with walls around it, and stand under it.', stone: 'spring', days: 1,
    conditions: { type: 'shelter' }, reward: [{ type: 'calm', nights: 1 }], penalty: [],
    doneText: 'Good. Now you have somewhere to stay.', failText: 'Still out in the wind.' },
  { key: 'landing_hum', pool: false, text: 'It is louder when you are alone. Come to me together, and listen to the stones sing.', stone: 'ridge', days: 1,
    conditions: { type: 'hum', count: 2 }, reward: [{ type: 'light' }, { type: 'note' }], penalty: [],
    doneText: 'You heard it too. Something under the sand, singing back.', failText: 'Alone. It likes you alone.' },
  { key: 'landing_dig', pool: false, text: 'A bell lies in the west sand, where three sticks stand. It rang for the ones who were here before you. Dig it up, and ring it.', stone: 'spring', days: 1,
    conditions: { type: 'bell_dig', what: 'ringing_bell', by: 'tidewife' }, reward: [{ type: 'note' }], penalty: [],
    doneText: 'You heard the sea go out to listen. So did she.', failText: 'The bell is still.' },
  // The last step of the Landing's quest line with the settlement flag (S0): the wreck on the
  // west shore is the Tidewife, asleep. Lighting her lanterns wakes her, and the fight is the end.
  { key: 'landing_wake', pool: false, text: 'There is an old wreck on the west sand. Its lanterns have been dark a long time. Light them, so I can see.', stone: 'ridge', days: 5,
    conditions: { type: 'wake', boss: 'tidewife' }, reward: [], penalty: [{ type: 'press', days: 2 }],
    doneText: 'She sees you now.', failText: 'Dark, still. Light them.' },

  // ---- The Stairs' chain (C3). Something old keeps the steps: the Keeper of Steps. ----
  { key: 'stair_flint', pool: false, text: 'Up the steps, the ground is full of sharp stones. Bring me six, so I know you went.', stone: 'ridge', days: 3,
    conditions: { type: 'offer', item: 'flint', count: 6 }, reward: [{ type: 'gift' }], penalty: [{ type: 'dread', amount: 10 }],
    doneText: 'Sharp. The steps are sharp. Someone cut them, once.', failText: 'You stayed below.' },
  { key: 'stair_mend', pool: false, text: 'The houses on the steps are falling. Bring their bricks back to me.', stone: 'spring', days: 4,
    conditions: { type: 'offer', item: 'bricks', count: 8 }, reward: [{ type: 'calm', nights: 1 }, { type: 'note' }], penalty: [{ type: 'press', days: 1 }],
    doneText: 'Someone lived there. Someone swept the steps every morning.', failText: 'They fell. Nobody caught them.' },
  { key: 'stair_mine', pool: false, text: 'They dug into the steps, and did not come out. Go in, two of you, and come out again.', stone: 'ridge', days: 4,
    conditions: { type: 'in_cave', cave: 'oldmine', count: 2 }, reward: [{ type: 'light' }, { type: 'gift' }], penalty: [{ type: 'dread', amount: 15 }],
    doneText: 'You came out. Good. They did not.', failText: 'Nobody went in. Nobody came out.' },
  { key: 'stair_herbs', pool: false, text: 'Something on the steps sleeps badly. Bring me the green that heals.', stone: 'spring', days: 3,
    conditions: { type: 'offer', item: 'herbs', count: 6 }, reward: [{ type: 'calm', nights: 1 }], penalty: [{ type: 'press', days: 1 }],
    doneText: 'Quieter now. It turns over, but it does not wake.', failText: 'It is awake. It is counting the steps.' },
  { key: 'stair_climb', pool: false, text: 'Catch the moth that rides the wind at the top of the steps. Then it will come to you.', stone: 'ridge', days: 5,
    conditions: { type: 'find', key: 'wind_moth' }, reward: [{ type: 'note' }], penalty: [{ type: 'press', days: 2 }],
    doneText: 'It heard you climb. At dusk, in the village on the steps. Know its marks.', failText: 'It did not hear you. The steps are very long.' },

  // ---- The Weeping Wood's chain (C4). Something hangs over the Wood: the Hanging Mother. ----
  { key: 'wood_resin', pool: false, text: 'The trees in the north-east are weeping. Bring me their tears.', stone: 'spring', days: 3,
    conditions: { type: 'offer', item: 'resin', count: 6 }, reward: [{ type: 'gift' }], penalty: [{ type: 'dread', amount: 10 }],
    doneText: 'Sticky. Sweet. They are old, and they are sad.', failText: 'You did not go under the trees.' },
  { key: 'wood_rope', pool: false, text: 'Things hang in the Wood. Bring me what they hang from.', stone: 'ridge', days: 4,
    conditions: { type: 'offer', item: 'vine_rope', count: 6 }, reward: [{ type: 'calm', nights: 1 }, { type: 'note' }], penalty: [{ type: 'press', days: 1 }],
    doneText: 'Long. Strong. Something heavy hung from this.', failText: 'Still hanging.' },
  { key: 'wood_hollow', pool: false, text: 'Under the roots there is a room. Go in, two of you, and listen.', stone: 'ridge', days: 4,
    conditions: { type: 'in_cave', cave: 'roothollow', count: 2 }, reward: [{ type: 'light' }, { type: 'gift' }], penalty: [{ type: 'dread', amount: 15 }],
    doneText: 'You heard it breathing above you. Good. Now you know.', failText: 'Nobody went under the roots.' },
  { key: 'wood_lights', pool: false, text: 'Find the light that walks under the trees at night.', stone: 'spring', days: 3,
    conditions: { type: 'find', key: 'lantern_beetle' }, reward: [{ type: 'calm', nights: 1 }], penalty: [{ type: 'press', days: 1 }],
    doneText: 'It does not like light. Remember that.', failText: 'The Wood is dark. It likes that.' },
  { key: 'wood_mantis', pool: false, text: 'Something in the Wood is patient. Find it before it finds you.', stone: 'ridge', days: 5,
    conditions: { type: 'find', key: 'bark_mantis' }, reward: [{ type: 'note' }], penalty: [{ type: 'press', days: 2 }],
    doneText: 'It saw you looking. At night, under the tallest trees. Look up.', failText: 'It was more patient than you.' },

  // ---- The Teeth's chain (C6). Something walks the high snow with the blizzard: the White Ram. ----
  { key: 'teeth_fur', pool: false, text: 'It is cold where the mountains bite the sky. Bring me something soft from up there.', stone: 'spring', days: 4,
    conditions: { type: 'offer', item: 'hare_fur', count: 6 }, reward: [{ type: 'gift' }], penalty: [{ type: 'dread', amount: 10 }],
    doneText: 'Soft. The hares do not mind the cold. You will.', failText: 'Your feet stayed warm, and down here.' },
  { key: 'teeth_ice', pool: false, text: 'Bring me ice that has never melted.', stone: 'ridge', days: 4,
    conditions: { type: 'offer', item: 'ice', count: 8 }, reward: [{ type: 'calm', nights: 1 }, { type: 'note' }], penalty: [{ type: 'press', days: 1 }],
    doneText: 'Old. Older than me. It remembers the first snow.', failText: 'It melted on the way. Or you never went.' },
  { key: 'teeth_cave', pool: false, text: 'There is a door into the mountain, and the walls are glass. Go in, two of you.', stone: 'ridge', days: 4,
    conditions: { type: 'in_cave', cave: 'icecave', count: 2 }, reward: [{ type: 'light' }, { type: 'gift' }], penalty: [{ type: 'dread', amount: 15 }],
    doneText: 'You saw yourselves in the ice. Good. Now it has seen you too.', failText: 'The door stayed shut.' },
  { key: 'teeth_moth', pool: false, text: 'Catch the white thing that flies over the snow at night.', stone: 'spring', days: 4,
    conditions: { type: 'find', key: 'snow_moth' }, reward: [{ type: 'calm', nights: 1 }], penalty: [{ type: 'press', days: 1 }],
    doneText: 'It flies into the wind. Something else up there does too.', failText: 'White on white. You lost it.' },
  { key: 'teeth_char', pool: false, text: 'Under the ice there is a fish with a red belly. Bring it up into the air.', stone: 'ridge', days: 5,
    conditions: { type: 'find', key: 'ice_char' }, reward: [{ type: 'note' }], penalty: [{ type: 'press', days: 2 }],
    doneText: 'It heard the ice break. At nightfall, on the high snowfield ringed with rock. It brings the blizzard.', failText: 'The ice held.' },
];

// What the stones say when they aren't asking for anything.
const SLEEPER_IDLE = {
  shore: ['They all came from the sea.', 'Stay.', 'I made the water sweet for you.'],
  spring: ['Drink. It is mine to give.', 'The water comes from inside.', 'Rest here.'],
  ridge: ['I have been asleep a long time.', 'Higher. Closer.', 'Do you hear me breathing?'],
};

// Notes the Sleeper leaves on the board as a reward.
const SLEEPER_NOTES = [
  'There is a pool on the hill shaped like an eye. It was not there before.',
  'Pell was here. Pell is still here.',
  'The ground was warm under the ridge stone this morning.',
  'I put my ear to the rock. It was breathing slower, like something asleep.',
];
module.exports = { SLEEPER, SLEEPER_IDLE, SLEEPER_NOTES };
