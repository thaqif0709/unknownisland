// The villagers (flag settlement, S3; DESIGN.md section 13, Q13-Q19): frogs who wash ashore as the
// Landing's quest line is solved and live at the village. Claude drafted these; Thaqif edits them (Q16).
//
// Each villager: id, name, role, `arrives` (the quest step that brings them, or 'home' for when the
// Tidewife is beaten), look (indexes into RULES.LOOKS: skin, eyes, cloak), tag (their name tag's
// colour, Q18) and `work` (where they spend the working day: a spot of WG.SETTLEMENT, 'shore', or
// 'wander' among the lantern posts).
//
// Lines: what they say when you press E. `who` is a villager's id (or 'any'); `when` narrows it, all
// of these at once: part ('morning' | 'day' | 'evening' | 'night'), weather ('clear' | 'rain' |
// 'storm' | 'fogstorm'), stage (the village at least at this stage), did ('first': the first time
// you talk to them; 'gave': you've given to a build project; 'built': something's been built;
// 'tidewife': the Tidewife is beaten). The most specific matching lines are picked first.
const VILLAGERS = [
  { id: 'hob', name: 'Hob', role: 'Cook', arrives: 'landing_watch', look: { skin: 4, eyes: 1, cloak: 9 }, tag: '#F2C46D', work: 'fire' },
  { id: 'rivet', name: 'Rivet', role: 'Tinkerer', arrives: 'landing_glass', look: { skin: 8, eyes: 4, cloak: 2 }, tag: '#9FC3E8', work: 'store' },
  { id: 'wade', name: 'Wade', role: 'Fisher', arrives: 'landing_together', look: { skin: 2, eyes: 6, cloak: 6 }, tag: '#8FD3C4', work: 'shore' },
  { id: 'reed', name: 'Reed', role: 'Musician', arrives: 'landing_bell', look: { skin: 6, eyes: 0, cloak: 4 }, tag: '#D7B0E8', work: 'seat' },
  { id: 'fen', name: 'Fen', role: 'Wanderer', arrives: 'home', look: { skin: 1, eyes: 3, cloak: 13 }, tag: '#B8D98A', work: 'wander' },
];

const LINES = [
  // ---- Hob, the Cook ----
  { who: 'hob', when: { did: 'first' }, text: 'Oh! Another one. I thought it was just me and the fire. I’m Hob. I cook, when there’s anything to cook.' },
  { who: 'hob', when: { part: 'morning' }, text: 'Morning. The fire kept itself in all night. I only talked to it a little.' },
  { who: 'hob', when: { part: 'day' }, text: 'If you find anything that can go in a pot, bring it by. I’ll make it go further.' },
  { who: 'hob', when: { part: 'evening' }, text: 'Sit down, sit down. Evenings are for the fire.' },
  { who: 'hob', when: { part: 'night' }, text: 'Mm? Is it morning? No. Go to sleep.' },
  { who: 'hob', when: { weather: 'rain' }, text: 'Rain off the sea. Smell that? Salt and wet wood.' },
  { who: 'hob', when: { weather: 'storm' }, text: 'Stay under the roof. The wind wants this fire and it can’t have it.' },
  { who: 'hob', when: { weather: 'fogstorm' }, text: 'Stay close to the fire. Closer. The fog doesn’t come in here. It doesn’t.' },
  { who: 'hob', when: { did: 'gave' }, text: 'I saw you carrying wood to the site. Good. Hands that build get fed first.' },
  { who: 'hob', text: 'Back home we had a big table. Everyone round it. I’d like that again.' },
  { who: 'hob', text: 'Don’t tell the others, but I can’t swim. I don’t know how I got here.' },

  // ---- Rivet, the Tinkerer ----
  { who: 'rivet', when: { did: 'first' }, text: 'Rivet. I fix things. Or I take them apart to see why they won’t be fixed.' },
  { who: 'rivet', when: { part: 'morning' }, text: 'The tide brought in a nail last night. A real nail. Somebody made that.' },
  { who: 'rivet', when: { part: 'day' }, text: 'Everything the sea brings up came from somewhere. I want to know where.' },
  { who: 'rivet', when: { part: 'evening' }, text: 'I count what’s in the storehouse every evening. It helps me think.' },
  { who: 'rivet', when: { part: 'night' }, text: 'Zzz. Hinges. Zzz.' },
  { who: 'rivet', when: { weather: 'rain' }, text: 'Rain gets in the joints. Mine and the storehouse’s.' },
  { who: 'rivet', when: { weather: 'fogstorm' }, text: 'Lanterns. Keep the lanterns going. Everything else can wait.' },
  { who: 'rivet', when: { did: 'built' }, text: 'Did you see the joints on that? Not bad. Not bad at all.' },
  { who: 'rivet', text: 'Bring me anything strange the sea washes up. Anything. I mean it.' },
  { who: 'rivet', text: 'That bell on the west sand was cast, not carved. Who was casting bells here?' },

  // ---- Wade, the Fisher ----
  { who: 'wade', when: { did: 'first' }, text: 'Wade. I fish. Mostly I watch the water and the water watches back.' },
  { who: 'wade', when: { part: 'morning' }, text: 'Best bites are early, before the light gets on the water.' },
  { who: 'wade', when: { part: 'day' }, text: 'Something big moves out past the cove. Not a fish. Too slow for a fish.' },
  { who: 'wade', when: { part: 'evening' }, text: 'Hear that? The sea goes quiet at dusk. Like it’s listening.' },
  { who: 'wade', when: { part: 'night' }, text: 'I dreamt of lanterns under the water again.' },
  { who: 'wade', when: { weather: 'storm' }, text: 'No fishing in this. The sea’s too angry, and it isn’t angry at the fish.' },
  { who: 'wade', when: { weather: 'fogstorm' }, text: 'Don’t look out at the water when the fog’s like this. Just don’t.' },
  { who: 'wade', when: { did: 'tidewife' }, text: 'She’s quiet now, out there. The water feels lighter.' },
  { who: 'wade', text: 'A dock. If we had a dock I could get out past the weed.' },
  { who: 'wade', text: 'The old wreck on the west sand. I don’t like how it sits.' },

  // ---- Reed, the Musician ----
  { who: 'reed', when: { did: 'first' }, text: 'Hello! I’m Reed. I had a flute once. I’ll make another.' },
  { who: 'reed', when: { part: 'evening' }, text: 'This is the hour for songs. If only I could remember one all the way through.' },
  { who: 'reed', when: { part: 'night' }, text: 'Shh. Listen. The island hums at night.' },
  { who: 'reed', when: { weather: 'rain' }, text: 'Rain on the roof is the best drum there is.' },
  { who: 'reed', when: { weather: 'fogstorm' }, text: 'If I hum, the fog sounds further away. So I’m humming.' },
  { who: 'reed', text: 'That bell. When it rang, something rang back. Did you hear it?' },
  { who: 'reed', text: 'A village needs a song. I’m working on ours.' },

  // ---- Fen, the Wanderer ----
  { who: 'fen', when: { did: 'first' }, text: 'Fen. I walk. I was walking when the sea picked me up, and I kept on after it put me down.' },
  { who: 'fen', when: { part: 'morning' }, text: 'There are steps cut into the hills inland. Old ones. Have you been up?' },
  { who: 'fen', when: { part: 'night' }, text: 'I don’t sleep much. The stars here aren’t the ones I know.' },
  { who: 'fen', when: { weather: 'fogstorm' }, text: 'I walked in the fog once. I don’t walk in the fog any more.' },
  { who: 'fen', text: 'Every island has an edge. I haven’t found this one’s yet.' },
  { who: 'fen', text: 'You beat her, the thing in the wreck. Everyone’s sleeping better for it.' },

  // ---- anyone ----
  { who: 'any', when: { weather: 'storm' }, text: 'Under the roof! Quick!' },
  { who: 'any', when: { stage: 'home' }, text: 'It feels like home now. I didn’t think it would.' },
  { who: 'any', text: 'Nice to see a face.' },
];

module.exports = { VILLAGERS, LINES };
