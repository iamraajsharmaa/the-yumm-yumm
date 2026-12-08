import type { MenuCategoryId } from '../types.ts';

export const HERO_IMAGE_PATH = '/src/assets/images/hero_tandoor_color_1796467103973.jpg';
export const ABOUT_KITCHEN_IMAGE_PATH = '/src/assets/images/kitchen_story_color_1796467105928.jpg';

export const CATEGORY_IMAGES: Partial<Record<MenuCategoryId, { src: string; alt: string }>> = {
  soups: {
    src: '/src/assets/images/dish_soup_manchow_1796466942337.jpg',
    alt: 'Hot steaming bowls of Veg Manchow and Sweet Corn Soup garnished with crispy noodles',
  },
  'tandoor-chaap': {
    src: '/src/assets/images/dish_tandoori_chaap_color_1796467104007.jpg',
    alt: 'Charcoal-grilled Tandoori Soya Chaap skewers with mint chutney and onion rings',
  },
  bowls: {
    src: '/src/assets/images/dish_bowl_combo_1796466943463.jpg',
    alt: 'Hearty Indo-Chinese and North Indian meal bowls served hot',
  },
  'tandoor-tikka': {
    src: '/src/assets/images/dish_paneer_tikka_color_1796467104259.jpg',
    alt: 'Smoky tandoori Paneer Tikka and Mushroom Tikka platter with mint chutney',
  },
  'gravy-chaap': {
    src: '/src/assets/images/dish_gravy_chaap_1796466943451.jpg',
    alt: 'Rich spiced Gravy Soya Chaap simmered in butter and roasted masala',
  },
  'wok-to-plate': {
    src: '/src/assets/images/dish_wok_noodles_color_1796467104453.jpg',
    alt: 'High-flame Indo-Chinese Wok noodles, Manchurian, and Chilli Paneer',
  },
  'main-course': {
    src: '/src/assets/images/dish_indian_gravy_naan_color_1796467105179.jpg',
    alt: 'Slow-cooked North Indian paneer and Dal Makhni gravies served with crisp naan',
  },
  'bread-rice': {
    src: '/src/assets/images/dish_garlic_naan_biryani_1796466943435.jpg',
    alt: 'Tandoori Garlic Naan, Butter Roti, and aromatic Veg Biryani',
  },
};
