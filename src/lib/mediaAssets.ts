import heroGreenCover from '../assets/media/hero-green-cover.jpg';
import honeyPour from '../assets/media/honey-pour.jpg';
import honeyFlowersNuts from '../assets/media/honey-flowers-nuts.jpg';
import honeyNutsJar from '../assets/media/honey-nuts-jar.jpg';
import mixedAchar from '../assets/media/mixed-achar.jpg';
import tamarindAchar from '../assets/media/tamarind-achar.jpg';
import amlaAchar from '../assets/media/amla-achar.jpg';
import oliveAchar from '../assets/media/olive-achar.jpg';
import garlicNagaAchar from '../assets/media/garlic-naga-achar.jpg';
import cowGhee from '../assets/media/cow-ghee.jpg';
import rawHoneycomb from '../assets/media/raw-honeycomb.jpg';

export const MEDIA = {
  heroGreenCover,
  honeyPour,
  honeyFlowersNuts,
  honeyNutsJar,
  mixedAchar,
  tamarindAchar,
  amlaAchar,
  oliveAchar,
  garlicNagaAchar,
  cowGhee,
  rawHoneycomb,
} as const;

const MEDIA_PATH_MAP: Record<string, string> = {
  '/assets/media/hero-green-cover.jpg': heroGreenCover,
  '/assets/hero_green_cover.jpg': heroGreenCover,
  '/assets/hero_honey_cover.jpg': heroGreenCover,
  '/assets/media/honey-pour.jpg': honeyPour,
  '/assets/aistudio/Dutch_Honey_Syrup_Recipe_0dd90375.jpg': honeyPour,
  '/assets/media/honey-flowers-nuts.jpg': honeyFlowersNuts,
  '/assets/aistudio/download__2__fdcf3943.jpg': honeyFlowersNuts,
  '/assets/media/honey-nuts-jar.jpg': honeyNutsJar,
  '/assets/aistudio/THE_KOLKATA_ORGANICS_-_HONEY_NUTS_500g___The_Premium_Drizzle_You_Can_t_Resist__83e86c78.jpg': honeyNutsJar,
  '/assets/media/mixed-achar.jpg': mixedAchar,
  '/assets/aistudio/Spicy_Mixed_Vegetable_Pickle_______Homemade_Indian_Achar_Recipe_480abb51.jpg': mixedAchar,
  '/assets/media/tamarind-achar.jpg': tamarindAchar,
  '/assets/aistudio/yummy_60db5d18.jpg': tamarindAchar,
  '/assets/media/amla-achar.jpg': amlaAchar,
  '/assets/aistudio/Yummy___2146c7f2.jpg': amlaAchar,
  '/assets/media/olive-achar.jpg': oliveAchar,
  '/assets/aistudio/_________________-___-_______________________________________________________________________________________________________________________________________________________________________________________________fc5a7265.jpg': oliveAchar,
  '/assets/media/garlic-naga-achar.jpg': garlicNagaAchar,
  '/assets/aistudio/1KG_Chicken_Pickle_Under__600____Yes__Really__With_Your_Ingredients___Our_Expertise_____Think_of_us_as_your_personal_pickle_chef__crafting_your_dream_flavor_for_just_a_small_preparation_fee____You_bring_the_ingre_c3691627.jpg': garlicNagaAchar,
  '/assets/media/cow-ghee.jpg': cowGhee,
  '/assets/aistudio/5_Ayurvedic_Practices_That_Will_Change_Your_Life_febd9c9a.jpg': cowGhee,
  '/assets/media/raw-honeycomb.jpg': rawHoneycomb,
  '/assets/aistudio/__1e2bf0bc.jpg': rawHoneycomb,
};

export function resolveMediaSrc(url?: string): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (MEDIA_PATH_MAP[trimmed]) {
    return MEDIA_PATH_MAP[trimmed];
  }
  return trimmed;
}
