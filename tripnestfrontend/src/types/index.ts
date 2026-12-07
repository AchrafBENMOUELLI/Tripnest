// Shapes returned by the TripNest API (tripnestbackend).

export type Role = "TRAVELER" | "PROVIDER" | "ADMIN";
export type ListingType = "STAY" | "EXPERIENCE";
export type BookingStatus = "PENDING" | "CONFIRMED" | "CANCELLED";
export type PaymentStatus = "UNPAID" | "PAID" | "REFUNDED";
/** What a traveler gets back when they cancel (src/lib/cancellation.ts). */
export type CancellationPolicy = "FLEXIBLE" | "MODERATE" | "STRICT";

export type Country = {
  id: number;
  code: string; // ISO 3166-1 alpha-2, e.g. "TN"
  name: string;
  slug: string;
  currency: string; // ISO 4217, e.g. "TND"
};

export type CountryWithCount = Country & { _count: { destinations: number } };

export type Destination = {
  id: number;
  name: string;
  slug: string;
  region: string;
  description: string;
  imageUrl: string | null;
  country: Country;
  _count?: { listings: number };
};

export type ListingSummary = {
  id: number;
  type: ListingType;
  title: string;
  description: string;
  price: string; // decimal sent as a string, in destination.country.currency
  /** Stays only: the price of Friday and Saturday nights, or null (the normal price). */
  weekendPrice: string | null;
  cancellationPolicy: CancellationPolicy;
  maxGuests: number;
  durationHours: number | null;
  imageUrls: string[];
  /** On the map (OpenStreetMap), or null when the host hasn't placed it. */
  latitude: number | null;
  longitude: number | null;
  destination: { id: number; name: string; slug: string; country: Country };
  provider: { id: number; firstName: string; lastName: string; avatarUrl?: string | null };
  averageRating: number | null;
  reviewCount: number;
};

export type Paginated<T> = { items: T[]; total: number; page: number; pageSize: number };

export type Review = {
  id: number;
  rating: number; // 1 to 5
  comment: string;
  /** The host's public answer. */
  reply: string | null;
  repliedAt: string | null;
  createdAt: string;
  /** FLAGGED: held by the review check (a link, or the local AI found it insulting or spam) until an admin decides. */
  status: "PUBLISHED" | "FLAGGED";
  /** Why it was held, for the admin page. */
  flagReason: string | null;
  user: { id: number; firstName: string; lastName: string; avatarUrl?: string | null };
};

/** GET /listings/:id: the summary plus the details shown on the listing page. */
export type ListingDetail = ListingSummary & {
  address: string | null;
  createdAt: string;
  reviews: Review[];
  /** "What guests say", written from the reviews by the local AI; null until there are 2 reviews. */
  reviewSummary: string | null;
  reviewSummaryHighlights: string[];
  /** How many reviews the summary was written from. */
  reviewSummaryCount: number;
};

export type User = {
  id: number;
  email: string;
  firstName: string;
  lastName: string;
  phone?: string | null;
  avatarUrl?: string | null;
  role: Role;
  createdAt?: string;
  /** When the email was confirmed (the link sent at sign-up); null = not yet: can't book or publish a listing. */
  emailVerifiedAt?: string | null;
  /** Admin users list only: two-step sign-in is on. */
  twoFactor?: boolean;
};

export type Booking = {
  id: number;
  startDate: string;
  endDate: string | null;
  guests: number;
  totalPrice: string; // in listing.destination.country.currency
  status: BookingStatus;
  paymentStatus: PaymentStatus;
  paidAt: string | null;
  /** Set when a paid booking was cancelled: what the traveler got back (from "0" to totalPrice). */
  refundAmount: string | null;
  createdAt: string;
  listing: {
    id: number;
    type: ListingType;
    title: string;
    imageUrls: string[];
    cancellationPolicy: CancellationPolicy;
    destination: { name: string; slug: string; country: Country };
  };
  trip: { id: number; title: string } | null;
  /** The traveler: included in the provider's "received" list. */
  user?: { id: number; firstName: string; lastName: string; email: string };
};

/** GET /bookings/:id/refund: what cancelling now would give back. */
export type RefundPreview = {
  policy: CancellationPolicy;
  paid: boolean;
  percent: number;
  amount: string;
  totalPrice: string;
  deadline: string;
};

/** A stay's price per night for a period, first and last night included (GET /listings/:id/seasons). */
export type Season = {
  id: number;
  name: string;
  startDate: string;
  endDate: string;
  price: string;
};

/** GET /listings/:id/quote: a stay's price night by night, grouped ("2 nights x 130, weekend"). */
export type StayQuote = {
  nights: number;
  lines: { kind: "base" | "weekend" | "season"; season: string | null; nights: number; price: string; amount: string }[];
  total: string;
};

/** GET /listings/mine: the provider's own listings, hidden ones included. */
export type ProviderListing = ListingSummary & {
  isActive: boolean;
  address: string | null;
  createdAt: string;
};

/** The fields a listing card needs: search results have them all, favorites only the basics. */
export type ListingCardData = Pick<ListingSummary, "id" | "type" | "title" | "price" | "imageUrls"> & {
  destination: { name: string; slug: string; country: Country };
} & Partial<Pick<ListingSummary, "averageRating" | "reviewCount" | "maxGuests" | "durationHours">>;

/** GET /users/me/favorites */
export type Favorite = {
  listingId: number;
  createdAt: string;
  listing: ListingCardData & { isActive: boolean };
};

/** GET /reviews (admin moderation list) and GET /reviews/received (host) */
export type ReviewWithListing = Review & { listing: { id: number; title: string; providerId: number } };

/** Someone on a trip: the owner or a friend they added. */
export type Person = { id: number; firstName: string; lastName: string; avatarUrl?: string | null };

type TripDestination = { id: number; name: string; slug: string; imageUrl: string | null; country: Country };

/** GET /trips */
export type TripSummary = {
  id: number;
  title: string;
  startDate: string;
  endDate: string;
  notes: string | null;
  destinations: TripDestination[];
  /** The owner. Friends added to the trip see it too. */
  user: Person;
  _count: { bookings: number; members: number };
};

/** GET /trips/:id */
export type Trip = Omit<TripSummary, "_count"> & {
  members: { createdAt: string; user: Person }[];
  bookings: (Omit<Booking, "listing" | "trip" | "user"> & {
    listing: Booking["listing"];
    /** Who booked it: in a shared trip, not always you. */
    user: Person;
  })[];
};

/** GET /listings/:id/calendar?month=2027-01 (the listing's host) */
export type ListingCalendar = {
  listing: { id: number; title: string; type: ListingType; maxGuests: number };
  from: string;
  to: string;
  bookings: {
    id: number;
    startDate: string;
    endDate: string | null;
    guests: number;
    status: BookingStatus;
    paymentStatus: PaymentStatus;
    user: { firstName: string; lastName: string };
  }[];
  blocks: ListingBlock[];
};

/** Days a host closed, first and last included. */
export type ListingBlock = { id: number; startDate: string; endDate: string; reason: string | null };

/** GET /countries/:slug */
export type CountryDetail = Country & { destinations: Omit<Destination, "country">[] };

/** What the bell's sentence is built from (the API stores no text: each reader gets their language). */
export type NotificationData = {
  name?: string;
  listingTitle?: string;
  tripTitle?: string;
  rating?: number;
  side?: "host" | "traveler";
  /** Two-step sign-in turned off by an admin. */
  by?: "admin";
};

export type NotificationType =
  | "BOOKING_REQUESTED"
  | "BOOKING_PAID"
  | "BOOKING_CANCELLED"
  | "BOOKING_EXPIRED"
  | "TRIP_ADDED"
  | "TRIP_LEFT"
  | "REVIEW_RECEIVED"
  | "REVIEW_REPLIED"
  | "REVIEW_HELD"
  | "TWO_FACTOR_ON"
  | "TWO_FACTOR_OFF";

/** GET /notifications */
export type AppNotification = {
  id: number;
  type: NotificationType;
  data: NotificationData;
  link: string;
  readAt: string | null;
  createdAt: string;
};

/** Messages between a booking's traveler and its host. */
export type ChatPerson = { id: number; firstName: string; lastName: string; avatarUrl?: string | null };
export type ChatMessage = { id: number; body: string; createdAt: string; readAt: string | null; senderId: number };
export type Conversation = {
  bookingId: number;
  side: "traveler" | "host";
  listing: { id: number; title: string; imageUrl: string | null };
  other: ChatPerson;
  startDate: string;
  endDate: string | null;
  status: BookingStatus;
  lastMessage: ChatMessage;
  unread: number;
};
export type Thread = {
  booking: {
    id: number;
    status: BookingStatus;
    startDate: string;
    endDate: string | null;
    listing: { id: number; title: string; type: ListingType; imageUrl: string | null };
    traveler: ChatPerson;
    host: ChatPerson;
  };
  side: "traveler" | "host";
  canWrite: boolean;
  closesAt: string;
  messages: ChatMessage[];
  hasMore: boolean;
};

/** GET /earnings?year=: a host's money, per currency (never added across currencies). */
export interface EarningTotals {
  paid: number;
  refunded: number;
  kept: number;
  /** Bookings paid in the period. */
  bookings: number;
}
export interface CurrencyEarnings {
  currency: string;
  total: EarningTotals;
  /** 12 entries, month 1 to 12. */
  months: (EarningTotals & { month: number })[];
  /** Most kept first. */
  listings: (EarningTotals & { id: number; title: string })[];
}
export interface Earnings {
  year: number;
  /** Years with money moving, newest first. */
  years: number[];
  currencies: CurrencyEarnings[];
}
