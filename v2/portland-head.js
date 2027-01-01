// ===== Portland Head Light: everything that belongs to this one lighthouse =====
// Another lighthouse would get a file of its own like this one.
// Its water and land are in water-band.js, and its buildings in scenery.js.
export const LIGHTHOUSE = {
  id: 'portland-head',
  name: 'Portland Head Light',
  coinGoal: 300,

  // The puzzle: twelve pieces of a photo, numbered from the top left, all on one sheet in mixed order
  sheet: 'pieces/portland-head.webp',
  onSheet: [7, 2, 10, 5, 0, 9, 4, 11, 1, 6, 8, 3],       // which piece is at each spot of the sheet
  arrival: [4, 9, 1, 11, 6, 3, 8, 0, 10, 5, 2, 7],       // which piece each bottle brings
  credit: 'Photo by MOHANN on Pixabay',

  // One for each bottle. Each was checked against at least two sources, or worded as a story.
  messages: [
    'This light first shone on January 10, 1791.',
    'This is the oldest lighthouse in Maine.',
    'George Washington himself directed that this lighthouse be built.',
    'The first lamps here burned whale oil.',
    'The tower is 80 feet tall, and its light shines 101 feet above the sea.',
    'The keepers’ house was built in 1891. Today it is a museum.',
    'The poet Longfellow loved to visit. This light may have inspired his poem “The Lighthouse”.',
    'The Strout family looked after this light for 59 years, from 1869 to 1928.',
    'The Strouts had a parrot named Billy. He is said to have warned them of fog!',
    'On Christmas Eve 1886 a ship ran aground here. The keeper’s family helped everyone ashore.',
    'The artist Edward Hopper painted this lighthouse in 1927.',
    'Since 1989 the light has worked by itself, after almost 200 years of keepers.'
  ]
};
