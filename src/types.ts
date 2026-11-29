export type UserRole = 'admin' | 'customer';

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  role: UserRole;
  loyaltyPoints: number;
  loyaltyTier: 'Bronze' | 'Prata' | 'Ouro' | 'Diamante';
}

export interface AuthStateResponse {
  adminConfigured: boolean;
  usesEnvAdminPassword: boolean;
  user: AuthUser | null;
}

export type OrderStatus =
  | 'recebido'
  | 'arte_analise'
  | 'producao'
  | 'acabamento'
  | 'enviado'
  | 'entregue'
  | 'cancelado';

export type DeliveryMethod = 'retirada' | 'entrega';

export interface PickupPoint {
  id: number;
  name: string;
  city: string;
  state: string;
  neighborhood: string;
  address: string;
  hours: string;
  phone: string | null;
  active: boolean;
  createdAt: string;
}

export interface ShippingZone {
  id: number;
  name: string;
  city: string;
  maxKm: number | null;
  fee: number;
  estimatedDays: number;
  isFreeLocal: boolean;
  active: boolean;
  createdAt: string;
}

export interface ProductItem {
  id: number;
  sku: string;
  category: string;
  name: string;
  format: string;
  paper: string;
  finish: string;
  quantity: number;
  supplierCost: number;
  customMarginPercent: number | null;
  effectiveMarginPercent: number;
  salePrice: number;
  estimatedProfit: number;
  productionDays: number;
  imageUrl: string;
  active: boolean;
}

export interface PricingSettings {
  globalMarginPercent: number;
  categoryMargins: Record<string, number>;
  pointsPerReal: number;
  pointValueReais: number;
  autoNotifyOrderStatus: boolean;
  autoNotifyPaymentReminder: boolean;
  minOrderValue: number;
  defaultDeliveryDays: number;
  freeDeliveryMaxKm: number;
  openaiEnabled: boolean;
  openaiModel: string;
  openaiSystemPrompt: string;
}

export interface OrderRecord {
  id: number;
  orderNumber: string;
  clientId: number | null;
  customerName: string;
  customerPhone: string;
  customerEmail: string | null;
  productId: number | null;
  productName: string;
  productSpecs: string;
  quantity: number;
  unitCost: number;
  subtotal: number;
  pointsRedeemed: number;
  loyaltyDiscount: number;
  shippingFee: number;
  deliveryMethod: DeliveryMethod;
  pickupPointName: string | null;
  shippingZoneName: string | null;
  deliveryAddress: string | null;
  totalPrice: number;
  pointsEarned: number;
  status: OrderStatus;
  paymentStatus: 'pendente' | 'pago' | 'atrasado';
  artworkNote: string | null;
  trackingCode: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DigitalQuote {
  id: number;
  quoteNumber: string;
  clientId: number | null;
  name: string;
  phone: string;
  email: string | null;
  company: string | null;
  serviceType: string;
  sourcePath: string;
  budgetRange: string;
  desiredDeadline: string;
  hasDomain: boolean;
  features: string[];
  projectDetails: string;
  quotedPrice: number | null;
  adminNotes: string | null;
  status: 'nova' | 'em_analise' | 'orcada' | 'aprovada' | 'recusada';
  createdAt: string;
  updatedAt: string;
}

export interface ClientCRM {
  id: number;
  name: string;
  phone: string;
  email: string | null;
  company: string | null;
  neighborhood: string | null;
  notes: string | null;
  loyaltyPoints: number;
  loyaltyTier: 'Bronze' | 'Prata' | 'Ouro' | 'Diamante';
  totalOrders: number;
  totalSpent: number;
  createdAt: string;
}

export interface WhatsAppMessage {
  id: number;
  conversationId: number;
  direction: 'inbound' | 'outbound';
  body: string;
  messageType: 'text' | 'order_update' | 'payment_reminder' | 'loyalty' | 'ai_reply' | 'otp';
  deliveryStatus: 'sent' | 'delivered' | 'read';
  createdAt: string;
}

export interface WhatsAppConversation {
  id: number;
  phone: string;
  displayName: string;
  clientId: number | null;
  client: ClientCRM | null;
  status: 'open' | 'resolved';
  unreadCount: number;
  lastMessagePreview: string;
  lastMessageAt: string;
}

export interface PaymentReminder {
  id: number;
  clientId: number | null;
  clientName: string;
  clientPhone: string;
  orderNumber: string | null;
  description: string;
  amount: number;
  dueDate: string;
  recurrence: 'unico' | 'semanal' | 'quinzenal' | 'mensal';
  status: 'agendado' | 'enviado' | 'pago' | 'atrasado';
  lastSentAt: string | null;
  templateMessage: string;
  createdAt: string;
}

export interface LoyaltyTransaction {
  id: number;
  clientId: number;
  clientName?: string;
  orderId: number | null;
  orderNumber?: string | null;
  type: 'earn' | 'redeem' | 'bonus';
  points: number;
  description: string;
  createdAt: string;
}

export interface EvolutionStatus {
  mode: 'live' | 'sandbox';
  instanceName: string;
  connected: boolean;
  phoneConnected: string | null;
  qrCodeDataUrl: string | null;
  lastSyncAt: string | null;
  apiConfigured: boolean;
}

export interface OpenAiAgentStatus {
  apiConfigured: boolean;
  enabled: boolean;
  model: string;
  systemPrompt: string;
}

export interface DashboardSummary {
  totalRevenue: number;
  estimatedProfit: number;
  activeOrders: number;
  overdueReminders: number;
  unreadChats: number;
  totalClients: number;
  loyaltyPointsIssued: number;
  pendingQuotes: number;
  statusBreakdown: Record<OrderStatus, number>;
}
