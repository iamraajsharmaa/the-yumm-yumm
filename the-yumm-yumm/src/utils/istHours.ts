export interface StoreHoursStatus {
  isOpen: boolean;
  label: string;
  detail: string;
  istTimeFormatted: string;
  istDayName: string;
}

export const RESTAURANT_INFO = {
  name: 'The Yumm Yumm',
  shortAddress: '124/A-1, Katwaria Sarai, New Delhi 110016',
  fullAddress:
    '124/A-1, Katwaria Sarai, Naraina, Block A, Katwaria Sarai, New Delhi, Delhi 110016',
  phoneDisplay: '8595326853',
  phoneHref: 'tel:+918595326853',
  whatsappDisplay: '8595326853',
  whatsappHref: 'https://wa.me/918595326853',
  mapsPlaceUrl:
    'https://www.google.co.in/maps/place/The+Yumm+Yumm/@28.5403481,77.1861532,19z/data=!4m22!1m15!4m14!1m6!1m2!1s0x390d1df0fa8e8795:0x56d11f7aeba35cac!2sMaa+Ka+Mandir,+G5RP%2BXHM,+Block+E,+Katwaria+Sarai,+New+Delhi,+Delhi+110016!2m2!1d77.1864243!2d28.5424575!1m6!1m2!1s0x390d1d2a283e0e37:0xea82fc1cd1fb2806!2sThe+Yumm+Yumm,+124%2FA-1,+Katwaria+Sarai,+Naraina,+Block+A,+Katwaria+Sarai,+New+Delhi,+Delhi+110016!2m2!1d77.1861532!2d28.5403481!3m5!1s0x390d1d2a283e0e37:0xea82fc1cd1fb2806!8m2!3d28.5403481!4d77.1861532!16s%2Fg%2F11ydyvwcgg?entry=ttu&g_ep=EgoyMDI2MTIwMi4wIKXMDSoASAFQAw%3D%3D',
  mapsEmbedUrl:
    'https://www.google.com/maps?q=The+Yumm+Yumm,+124/A-1,+Katwaria+Sarai,+New+Delhi,+Delhi+110016&ll=28.5403481,77.1861532&z=18&output=embed',
  coordinates: '28.5403° N, 77.1862° E',
  weeklyHours: [
    { day: 'Monday', hours: '12:00 PM – 11:30 PM', isWeekend: false },
    { day: 'Tuesday', hours: '12:00 PM – 11:30 PM', isWeekend: false },
    { day: 'Wednesday', hours: '12:00 PM – 11:30 PM', isWeekend: false },
    { day: 'Thursday', hours: '12:00 PM – 11:30 PM', isWeekend: false },
    { day: 'Friday', hours: '12:00 PM – 11:30 PM', isWeekend: false },
    { day: 'Saturday', hours: '12:00 PM – 12:30 AM', isWeekend: true },
    { day: 'Sunday', hours: '12:00 PM – 12:30 AM', isWeekend: true },
  ],
};

/**
 * Evaluates live Open/Closed status in IST (Asia/Kolkata):
 * - Mon–Fri: 12:00 PM (720 min) – 11:30 PM (1410 min)
 * - Sat–Sun: 12:00 PM (720 min) – 12:30 AM next day (past midnight until 00:30 = 30 min)
 */
export function getIstStoreStatus(now: Date = new Date()): StoreHoursStatus {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kolkata',
    weekday: 'long',
    hour: 'numeric',
    minute: 'numeric',
    hour12: false,
  }).formatToParts(now);

  const weekday = parts.find((p) => p.type === 'weekday')?.value ?? 'Monday';
  const rawHour = Number(parts.find((p) => p.type === 'hour')?.value ?? '12');
  const hour = rawHour === 24 ? 0 : rawHour;
  const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');
  const minsOfDay = hour * 60 + minute;

  const istTimeFormatted = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(now);

  // Late-night carryover from Saturday (into Sunday 00:00-00:30) or Sunday (into Monday 00:00-00:30)
  const isCarryoverWeekendLateNight =
    (weekday === 'Sunday' || weekday === 'Monday') && minsOfDay < 30;

  if (isCarryoverWeekendLateNight) {
    return {
      isOpen: true,
      label: 'Open Now',
      detail: 'Closes at 12:30 AM IST',
      istTimeFormatted,
      istDayName: weekday,
    };
  }

  const isWeekend = weekday === 'Saturday' || weekday === 'Sunday';
  if (isWeekend) {
    const isOpen = minsOfDay >= 12 * 60; // 12:00 PM until 12:30 AM next day
    return {
      isOpen,
      label: isOpen ? 'Open Now' : 'Closed',
      detail: isOpen ? 'Closes 12:30 AM IST' : 'Opens today at 12:00 PM IST',
      istTimeFormatted,
      istDayName: weekday,
    };
  }

  // Mon-Fri: 12:00 PM (720) to 11:30 PM (1410)
  const isOpen = minsOfDay >= 12 * 60 && minsOfDay < 23 * 60 + 30;
  return {
    isOpen,
    label: isOpen ? 'Open Now' : 'Closed',
    detail: isOpen
      ? 'Closes 11:30 PM IST'
      : minsOfDay < 12 * 60
        ? 'Opens today at 12:00 PM IST'
        : 'Opens tomorrow at 12:00 PM IST',
    istTimeFormatted,
    istDayName: weekday,
  };
}
