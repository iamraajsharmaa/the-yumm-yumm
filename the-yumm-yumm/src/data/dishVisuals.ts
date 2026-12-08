import type { MenuItem } from '../types.ts';
import { CATEGORY_IMAGES } from './categoryVisuals.ts';

export function getDishVisual(item: MenuItem): { src: string; alt: string } {
  const lower = item.name.toLowerCase();

  if (lower.includes('dal makhni') || lower.includes('dal fry')) {
    return {
      src: '/src/assets/images/dish_dal_makhni_1796466943421.jpg',
      alt: `${item.name} at The Yumm Yumm`,
    };
  }

  if (
    lower.includes('chilli paneer') ||
    lower.includes('fried rice') ||
    lower.includes('manchurian')
  ) {
    return {
      src: '/src/assets/images/dish_chilli_paneer_rice_1796466943821.jpg',
      alt: `${item.name} served fresh from the wok at The Yumm Yumm`,
    };
  }

  if (item.categoryId === 'bread-rice' || lower.includes('naan') || lower.includes('biryani')) {
    return {
      src: '/src/assets/images/dish_garlic_naan_biryani_1796466943435.jpg',
      alt: `${item.name} fresh from the tandoor at The Yumm Yumm`,
    };
  }

  const fallback = CATEGORY_IMAGES[item.categoryId];
  return {
    src: fallback?.src || '/src/assets/images/dish_indian_gravy_naan_color_1796467105179.jpg',
    alt: `${item.name} — pure vegetarian kitchen dish`,
  };
}
