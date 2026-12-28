import { ImageSourcePropType } from 'react-native';
import { ActivityType } from '@/design/tokens';

// Fluent Emoji by Microsoft, MIT license (see assets/heads/LICENSE). The bundler needs every file named here.

/** Heads by kind, then by skin from light to dark. */
export const heads: ImageSourcePropType[][] = [
  [require('../../assets/heads/000.webp'), require('../../assets/heads/001.webp'), require('../../assets/heads/002.webp'), require('../../assets/heads/003.webp'), require('../../assets/heads/004.webp')],
  [require('../../assets/heads/010.webp'), require('../../assets/heads/011.webp'), require('../../assets/heads/012.webp'), require('../../assets/heads/013.webp'), require('../../assets/heads/014.webp')],
  [require('../../assets/heads/020.webp'), require('../../assets/heads/021.webp'), require('../../assets/heads/022.webp'), require('../../assets/heads/023.webp'), require('../../assets/heads/024.webp')],
  [require('../../assets/heads/030.webp'), require('../../assets/heads/031.webp'), require('../../assets/heads/032.webp'), require('../../assets/heads/033.webp'), require('../../assets/heads/034.webp')],
  [require('../../assets/heads/040.webp'), require('../../assets/heads/041.webp'), require('../../assets/heads/042.webp'), require('../../assets/heads/043.webp'), require('../../assets/heads/044.webp')],
  [require('../../assets/heads/050.webp'), require('../../assets/heads/051.webp'), require('../../assets/heads/052.webp'), require('../../assets/heads/053.webp'), require('../../assets/heads/054.webp')],
  [require('../../assets/heads/060.webp'), require('../../assets/heads/061.webp'), require('../../assets/heads/062.webp'), require('../../assets/heads/063.webp'), require('../../assets/heads/064.webp')],
  [require('../../assets/heads/070.webp'), require('../../assets/heads/071.webp'), require('../../assets/heads/072.webp'), require('../../assets/heads/073.webp'), require('../../assets/heads/074.webp')],
  [require('../../assets/heads/080.webp'), require('../../assets/heads/081.webp'), require('../../assets/heads/082.webp'), require('../../assets/heads/083.webp'), require('../../assets/heads/084.webp')],
  [require('../../assets/heads/090.webp'), require('../../assets/heads/091.webp'), require('../../assets/heads/092.webp'), require('../../assets/heads/093.webp'), require('../../assets/heads/094.webp')],
  [require('../../assets/heads/100.webp'), require('../../assets/heads/101.webp'), require('../../assets/heads/102.webp'), require('../../assets/heads/103.webp'), require('../../assets/heads/104.webp')],
  [require('../../assets/heads/110.webp'), require('../../assets/heads/111.webp'), require('../../assets/heads/112.webp'), require('../../assets/heads/113.webp'), require('../../assets/heads/114.webp')],
  [require('../../assets/heads/120.webp'), require('../../assets/heads/121.webp'), require('../../assets/heads/122.webp'), require('../../assets/heads/123.webp'), require('../../assets/heads/124.webp')],
  [require('../../assets/heads/130.webp'), require('../../assets/heads/131.webp'), require('../../assets/heads/132.webp'), require('../../assets/heads/133.webp'), require('../../assets/heads/134.webp')],
  [require('../../assets/heads/140.webp'), require('../../assets/heads/141.webp'), require('../../assets/heads/142.webp'), require('../../assets/heads/143.webp'), require('../../assets/heads/144.webp')],
  [require('../../assets/heads/150.webp'), require('../../assets/heads/151.webp'), require('../../assets/heads/152.webp'), require('../../assets/heads/153.webp'), require('../../assets/heads/154.webp')],
];

/** The skin of each column above, for choosing it. */
export const skinColors = ['#FCCEB2', '#EDB894', '#B38C74', '#8C6558', '#4F3734'];

export const things: Record<ActivityType, ImageSourcePropType> = {
  drinks: require('../../assets/things/drinks.webp'),
  coffee: require('../../assets/things/coffee.webp'),
  food: require('../../assets/things/food.webp'),
  gaming: require('../../assets/things/gaming.webp'),
  gym: require('../../assets/things/gym.webp'),
  walk: require('../../assets/things/walk.webp'),
  custom: require('../../assets/things/custom.webp'),
};
