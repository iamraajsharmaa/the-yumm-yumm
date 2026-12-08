export type MenuCategoryId =
  | 'soups'
  | 'tandoor-chaap'
  | 'bowls'
  | 'tandoor-tikka'
  | 'gravy-chaap'
  | 'wok-to-plate'
  | 'main-course'
  | 'bread-rice';

export type PortionType = 'Half' | 'Full' | 'Single' | 'Piece';

export interface MenuItem {
  id: string;
  name: string;
  categoryId: MenuCategoryId;
  subGroup?: 'Breads (Per Piece)' | 'Rice (Half / Full)';
  description?: string;
  priceHalf?: number;
  priceFull?: number;
  priceSingle?: number;
  portionLabel?: 'Full Only' | 'Per Piece' | 'Bowl' | 'Regular';
}

export interface MenuCategory {
  id: MenuCategoryId;
  title: string;
  scriptSubtitle: string;
  tagline: string;
}

export type OrderType = 'Dine-In' | 'Takeaway';

export type OrderStatus =
  | 'Order Placed'
  | 'Preparing in Kitchen'
  | 'Ready for Pickup / Serve'
  | 'Served / Picked Up';

export type PaymentMethod = 'Pay on Counter';

export type PaymentStatus = 'Pay on Counter (Pending at Counter)' | 'Paid at Counter';

export interface OrderItemInput {
  menuItemId: string;
  portion: PortionType;
  quantity: number;
  notes?: string;
}

export interface OrderLineItem {
  menuItemId: string;
  name: string;
  portion: PortionType;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  imageUrl?: string;
  notes?: string;
}

export interface WhatsAppDishImage {
  name: string;
  portion: string;
  imageUrl: string;
}

export interface WhatsAppDispatchResult {
  sent: boolean;
  provider: 'twilio' | 'webhook' | 'preview';
  message: string;
  waLink: string;
  mediaUrls?: string[];
  dishImages?: WhatsAppDishImage[];
  dispatchedAt: string;
}

export interface WhatsAppLogEntry {
  id: string;
  orderId: string;
  orderNumber: string;
  recipientRole: 'admin' | 'customer';
  eventType?: 'admin_new_order' | 'customer_order_confirmation' | 'customer_payment_farewell';
  recipientPhone: string;
  provider: 'twilio' | 'webhook' | 'preview';
  message: string;
  mediaUrls: string[];
  dishImages: WhatsAppDishImage[];
  waLink: string;
  createdAt: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  customerName: string;
  whatsappPhone: string;
  orderType: OrderType;
  tableNumber?: string;
  items: OrderLineItem[];
  subtotal: number;
  loyaltyDiscountApplied: boolean;
  loyaltyDiscountAmount: number;
  taxAmount: number;
  totalAmount: number;
  pointsEarned: number;
  pointsRedeemed: number;
  pointsCredited: boolean;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  status: OrderStatus;
  whatsappDispatch?: WhatsAppDispatchResult;
  adminWhatsappDispatch?: WhatsAppDispatchResult;
  paymentDoneWhatsappDispatch?: WhatsAppDispatchResult;
  loyaltyDiscountPercent?: number;
  orderedAt?: string;
  paidAt?: string;
  retentionPolicy?: '10000_YEARS';
  createdAt: string;
  updatedAt: string;
}

export const LOYALTY_POINTS_PER_REWARD = 1000;
export const LOYALTY_DISCOUNT_PERCENT_PER_REWARD = 10;

export interface FeedbackEntry {
  id: string;
  customerName: string;
  customerPhone?: string;
  rating: 1 | 2 | 3 | 4 | 5;
  orderId?: string;
  tableNumber?: string;
  message: string;
  submittedAt: string;
}

export interface FeedbackSummary {
  totalFeedbacks: number;
  averageRating: number;
  fiveStarCount: number;
  lowRatingCount: number;
}

export interface OrderHistoryRetention {
  policy: '10000_YEARS';
  years: number;
  autoPurge: boolean;
  ttlSeconds: null;
}

export interface OrderHistorySummary {
  totalOrders: number;
  totalRevenue: number;
  paidOrdersCount: number;
  paidRevenue: number;
  pendingOrdersCount: number;
  pendingRevenue: number;
}

export interface OrderHistoryPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface OrderHistoryResponse {
  retention: OrderHistoryRetention;
  summary: OrderHistorySummary;
  pagination: OrderHistoryPagination;
  orders: Order[];
}

export interface LoyaltyTransaction {
  id: string;
  orderId: string;
  orderNumber: string;
  type: 'earn' | 'redeem';
  points: number;
  amountSpent: number;
  description: string;
  createdAt: string;
}

export interface LoyaltyAccount {
  phone: string;
  name: string;
  email?: string;
  points: number;
  lifetimePointsEarned: number;
  lifetimeSpent: number;
  rewardAvailable: boolean;
  transactions: LoyaltyTransaction[];
  updatedAt: string;
}

export interface ContactSubmission {
  id: string;
  name: string;
  phone: string;
  email?: string;
  subject: string;
  message: string;
  createdAt: string;
}

export interface CartItem {
  key: string;
  menuItemId: string;
  name: string;
  portion: PortionType;
  unitPrice: number;
  quantity: number;
  notes: string;
}
