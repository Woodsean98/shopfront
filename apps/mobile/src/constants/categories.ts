// The kinds of business people can pick when they set up. Add to this list freely.
export const categories = [
  'Solar & energy',
  'Builders',
  'Roofing',
  'Electricians',
  'Plumbing & heating',
  'Landscaping',
  'Decorating',
  'Cleaning',
  'Restaurants & cafes',
  'Pubs & bars',
  'Takeaways',
  'Hair & beauty',
  'Fitness',
  'Holiday lets',
  'Days out',
  'Shops',
  'Cars & garages',
  'Pets',
  'Events & weddings',
  'Other',
] as const;

export type Category = (typeof categories)[number];
