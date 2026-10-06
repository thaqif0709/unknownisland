// The Deep (task C8, flag `deep`): one cave system under several regions, joining their caves
// underground. Not a region of its own: each route leaves one region's cave sideways from the
// middle of its main passage and comes into another's the same way (see
// server/shared/caves.js generateDeep and docs/roadmap/CONTRACTS.md section 18). More routes
// come as later packs add caves (the Mire's burrows, the Ashen Shore's lava tubes, and the way
// down to the Sleeper from the Hollow).
module.exports = {
  id: 'deep', flag: 'deep',
  routes: [
    // the Landing's sea cave (its chamber, on the north side) to the Stairs' old mine (west side):
    // down under the sea floor, then a long climb north under the neck of sand and up the terraces
    { from: { cave: 'seacave', at: 35, side: 1 }, to: { cave: 'oldmine', at: 24, side: -1 },
      via: [[110, -120], [190, -460]], chambers: [.28, .66] },
    // the old mine (east side) to the Weeping Wood's root hollow (north side): under the high
    // ground, then far down beneath the river valley and up into the roots
    { from: { cave: 'oldmine', at: 29, side: 1 }, to: { cave: 'roothollow', at: 27, side: -1 },
      via: [[640, -960], [1050, -1180]], chambers: [.3, .62] },
  ],
};
