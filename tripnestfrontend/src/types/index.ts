// Shapes returned by the TripNest API (tripnestbackend).

export type Role = "TRAVELER" | "PROVIDER" | "ADMIN";
export type ListingType = "STAY" | "EXPERIENCE";
export type BookingStatus = "PENDING" | "CONFIRMED" | "CANCELLED";
export type PaymentStatus = "UNPAID" | "PAID" | "REFUNDED";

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
  maxGuests: number;
  durationHours: number | null;
  imageUrls: string[];
  destination: { id: number; name: string; slug: string; country: Country };
  provider: { id: number; firstName: string; lastName: string };
  averageRating: number | null;
  reviewCount: number;
};

export type Paginated<T> = { items: T[]; total: number; page: number; pageSize: number };

export type Review = {
  id: number;
  rating: number; // 1 to 5
  comment: string;
  createdAt: string;
  user: { id: number; firstName: string; lastName: string };
};

/** GET /listings/:id: the summary plus the details shown on the listing page. */
export type ListingDetail = ListingSummary & {
  address: string | null;
  createdAt: string;
  reviews: Review[];
};

export type User = {
  id: number;
  email: string;
  firstName: string;
  lastName: string;
  role: Role;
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
  createdAt: string;
  listing: {
    id: number;
    type: ListingType;
    title: string;
    imageUrls: string[];
    destination: { name: string; slug: string; country: Country };
  };
  trip: { id: number; title: string } | null;
  /** The traveler: included in the provider's "received" list. */
  user?: { id: number; firstName: string; lastName: string; email: string };
};

/** GET /listings/mine: the provider's own listings, hidden ones included. */
export type ProviderListing = ListingSummary & {
  isActive: boolean;
  address: string | null;
  createdAt: string;
};
