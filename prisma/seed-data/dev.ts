// Development-only data (never seeded when NODE_ENV=production): customers, one order in every
// status and one custom request in every status, so Phases 4-5 can build the admin screens before
// checkout exists (docs/specs/12-backend-conventions.md, Migrations and seed).

export const DEV_CUSTOMERS = [
  {
    key: "asha",
    name: "Asha Devi (dev)",
    email: "asha.dev@example.com",
    phone: "+91 98765 00001",
    address: {
      fullName: "Asha Devi",
      phone: "+91 98765 00001",
      line1: "12 Boring Road",
      line2: null,
      city: "Patna",
      state: "Bihar",
      pincode: "800001",
      country: "IN",
    },
  },
  {
    key: "rohan",
    name: "Rohan Mehta (dev)",
    email: "rohan.dev@example.com",
    phone: "+91 98765 00002",
    address: {
      fullName: "Rohan Mehta",
      phone: "+91 98765 00002",
      line1: "Flat 4B, Sea View Apartments",
      line2: "Bandra West",
      city: "Mumbai",
      state: "Maharashtra",
      pincode: "400050",
      country: "IN",
    },
  },
  {
    key: "anita",
    name: "Anita Kapoor (dev)",
    email: "anita.dev@example.com",
    phone: "+44 7700 900123",
    address: {
      fullName: "Anita Kapoor",
      phone: "+44 7700 900123",
      line1: "221 Baker Street",
      line2: null,
      city: "London",
      state: "Greater London",
      pincode: "NW1 6XE",
      country: "GB",
    },
  },
] as const;

export type DevCustomerKey = (typeof DEV_CUSTOMERS)[number]["key"];

type OrderStatusName = "PENDING" | "PLACED" | "PACKED" | "SHIPPED" | "DELIVERED" | "CANCELLED";

export interface DevOrder {
  number: number;
  customer: DevCustomerKey;
  painting: string;
  status: OrderStatusName;
  /** Days ago the order was created. */
  createdDaysAgo: number;
  courierName?: string;
  trackingNumber?: string;
  cancelReason?: string;
}

// Paid orders use paintings that are sold (stock 0) in catalog.ts; the cancelled one is back in stock.
export const DEV_ORDERS: DevOrder[] = [
  {
    number: 1,
    customer: "asha",
    painting: "ganesha-durbar-sample",
    status: "DELIVERED",
    createdDaysAgo: 20,
    courierName: "India Post",
    trackingNumber: "EB123456789IN",
  },
  {
    number: 2,
    customer: "rohan",
    painting: "bal-krishna-flute-sample",
    status: "SHIPPED",
    createdDaysAgo: 6,
    courierName: "Delhivery",
    trackingNumber: "1490012345678",
  },
  {
    number: 3,
    customer: "anita",
    painting: "radha-krishna-swing-sample",
    status: "PACKED",
    createdDaysAgo: 3,
  },
  {
    number: 4,
    customer: "asha",
    painting: "ganesha-mini-sample",
    status: "PLACED",
    createdDaysAgo: 1,
  },
  {
    number: 5,
    customer: "rohan",
    painting: "peacock-pair-sample",
    status: "CANCELLED",
    createdDaysAgo: 9,
    cancelReason: "Customer asked to cancel before packing",
  },
  {
    number: 6,
    customer: "anita",
    painting: "peacock-feather-gold-sample",
    status: "PENDING",
    createdDaysAgo: 0,
  },
];

type CustomStatusName =
  | "REQUESTED"
  | "QUOTED"
  | "ACCEPTED"
  | "DECLINED"
  | "IN_PROGRESS"
  | "READY"
  | "SHIPPED"
  | "DELIVERED"
  | "CANCELLED";

export interface DevCustomRequest {
  number: number;
  customer: DevCustomerKey;
  status: CustomStatusName;
  createdDaysAgo: number;
  description: string;
  size: string;
  colors: string;
  budgetMinRupees: number;
  budgetMaxRupees: number;
  neededInDays: number;
  quoteRupees?: number;
  advancePercent?: number;
  estimatedDays?: number;
  adminMessage?: string;
  declineReason?: string;
  cancelReason?: string;
  courierName?: string;
  trackingNumber?: string;
  /** Payments already made: advance (or full when advancePercent is 100) and balance. */
  paid?: Array<"ADVANCE" | "BALANCE" | "FULL">;
}

const QUOTE_MESSAGE =
  "Thank you for your idea. We can paint this in gold foil on board. Price and time are below; we start after the advance.";

export const DEV_CUSTOM_REQUESTS: DevCustomRequest[] = [
  {
    number: 1,
    customer: "asha",
    status: "REQUESTED",
    createdDaysAgo: 1,
    description: "Radha Krishna with a Madhubani style border for our living room.",
    size: "24 × 36 in",
    colors: "Red, gold, a little green",
    budgetMinRupees: 15000,
    budgetMaxRupees: 25000,
    neededInDays: 45,
  },
  {
    number: 2,
    customer: "rohan",
    status: "QUOTED",
    createdDaysAgo: 4,
    description: "Ganesha for a new office reception.",
    size: "18 × 24 in",
    colors: "Gold on maroon",
    budgetMinRupees: 15000,
    budgetMaxRupees: 22000,
    neededInDays: 40,
    quoteRupees: 22000,
    advancePercent: 50,
    estimatedDays: 21,
    adminMessage: QUOTE_MESSAGE,
  },
  {
    number: 3,
    customer: "anita",
    status: "ACCEPTED",
    createdDaysAgo: 8,
    description: "Krishna playing flute with cows, for a wedding gift.",
    size: "20 × 30 in",
    colors: "Blue and gold",
    budgetMinRupees: 25000,
    budgetMaxRupees: 35000,
    neededInDays: 60,
    quoteRupees: 30000,
    advancePercent: 50,
    estimatedDays: 25,
    adminMessage: QUOTE_MESSAGE,
    paid: ["ADVANCE"],
  },
  {
    number: 4,
    customer: "asha",
    status: "DECLINED",
    createdDaysAgo: 12,
    description: "Very large Raas Leela for a hall.",
    size: "48 × 72 in",
    colors: "Gold, deep blue",
    budgetMinRupees: 20000,
    budgetMaxRupees: 30000,
    neededInDays: 30,
    quoteRupees: 40000,
    advancePercent: 50,
    estimatedDays: 35,
    adminMessage: QUOTE_MESSAGE,
    declineReason: "Over my budget",
  },
  {
    number: 5,
    customer: "rohan",
    status: "IN_PROGRESS",
    createdDaysAgo: 15,
    description: "Peacock pair matching our sofa colours.",
    size: "24 × 18 in",
    colors: "Teal, gold",
    budgetMinRupees: 15000,
    budgetMaxRupees: 20000,
    neededInDays: 50,
    quoteRupees: 18000,
    advancePercent: 50,
    estimatedDays: 20,
    adminMessage: QUOTE_MESSAGE,
    paid: ["ADVANCE"],
  },
  {
    number: 6,
    customer: "anita",
    status: "READY",
    createdDaysAgo: 30,
    description: "Bal Krishna for a baby's room.",
    size: "16 × 20 in",
    colors: "Soft blue, gold",
    budgetMinRupees: 20000,
    budgetMaxRupees: 28000,
    neededInDays: 40,
    quoteRupees: 25000,
    advancePercent: 40,
    estimatedDays: 25,
    adminMessage: QUOTE_MESSAGE,
    paid: ["ADVANCE"],
  },
  {
    number: 7,
    customer: "asha",
    status: "SHIPPED",
    createdDaysAgo: 35,
    description: "Small Lakshmi for Diwali puja.",
    size: "12 × 16 in",
    colors: "Gold, red",
    budgetMinRupees: 8000,
    budgetMaxRupees: 12000,
    neededInDays: 30,
    quoteRupees: 12000,
    advancePercent: 50,
    estimatedDays: 18,
    adminMessage: QUOTE_MESSAGE,
    courierName: "India Post",
    trackingNumber: "EB987654321IN",
    paid: ["ADVANCE", "BALANCE"],
  },
  {
    number: 8,
    customer: "rohan",
    status: "DELIVERED",
    createdDaysAgo: 50,
    description: "Lotus and peacock feather panel.",
    size: "12 × 24 in",
    colors: "Gold on black",
    budgetMinRupees: 7000,
    budgetMaxRupees: 10000,
    neededInDays: 40,
    quoteRupees: 9000,
    advancePercent: 100,
    estimatedDays: 15,
    adminMessage: QUOTE_MESSAGE,
    courierName: "Delhivery",
    trackingNumber: "1490098765432",
    paid: ["FULL"],
  },
  {
    number: 9,
    customer: "anita",
    status: "CANCELLED",
    createdDaysAgo: 18,
    description: "Portrait of our family as Krishna's devotees.",
    size: "30 × 40 in",
    colors: "Any",
    budgetMinRupees: 30000,
    budgetMaxRupees: 50000,
    neededInDays: 20,
    cancelReason: "Portraits are not something we paint; we suggested a Krishna theme instead.",
  },
];

export const DEV_MESSAGES = [
  {
    name: "Meera Singh (dev)",
    email: "meera.dev@example.com",
    phone: "+91 90000 00011",
    message: "Do you ship to Kolkata? How long does it take?",
    isRead: false,
    daysAgo: 0,
  },
  {
    name: "Vikram (dev)",
    email: "vikram.dev@example.com",
    phone: null,
    message: "Can I see the peacock painting in person at your next mela?",
    isRead: false,
    daysAgo: 2,
  },
  {
    name: "Sara (dev)",
    email: "sara.dev@example.com",
    phone: "+1 555 0100",
    message: "Is international shipping insured?",
    isRead: true,
    daysAgo: 7,
  },
];
