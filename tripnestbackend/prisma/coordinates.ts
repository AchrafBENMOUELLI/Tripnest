/** Where each seeded listing is on the map (latitude, longitude), found by its title. */
export const COORDINATES: Record<string, [number, number]> = {
  // prisma/seed.ts
  'Dar Fatma guesthouse': [36.8712, 10.3486],
  'Medina riad': [36.7983, 10.1698],
  'Beach bungalow': [33.852, 10.983],
  'Oasis eco-lodge': [33.9125, 8.129],
  'Seaside apartment': [36.37, 10.542],
  'Medina food walk': [36.799, 10.172],
  'Sahara sunset 4x4 tour': [33.919, 8.133],
  'Pottery workshop in Guellala': [33.7285, 10.8575],
  'Ribat and medina tour': [35.8274, 10.6386],
  // prisma/seed-demo.ts
  'Houch with a private patio': [33.8215, 10.856],
  'Olive grove studio': [33.808, 10.992],
  'Djerba street-art walk in Erriadh': [33.8205, 10.8545],
  'Flamingo boat trip to Ras Rmel': [33.8885, 10.8545],
  'Desert camp under the stars': [33.9935, 7.975],
  'Mountain oases day trip': [33.918, 8.126],
  'Blue door suite': [36.8697, 10.347],
  'Sidi Bou Said sunset and mint tea': [36.8705, 10.35],
  'Rooftop flat by Bab Souika': [36.8045, 10.169],
  'Carthage and the Bardo in a day': [36.8528, 10.3233],
  'Garden villa in Hammamet': [36.418, 10.625],
  'Hammam and spa afternoon': [36.4, 10.616],
  'Marina view apartment': [35.892, 10.596],
  'Medina loft (renovation)': [35.826, 10.637],
  'Riad Dar Zitoun': [31.626, -7.989],
  'Palmeraie pool house': [31.67, -7.96],
  'Jemaa el-Fna night food tour': [31.6256, -7.9886],
  'Atlas mountains and Berber villages': [31.333, -7.763],
};

/** { latitude, longitude } for a seeded title, or nothing (the listing just isn't on the map). */
export function coordinatesOf(title: string) {
  const point = COORDINATES[title];
  return point ? { latitude: point[0], longitude: point[1] } : {};
}
