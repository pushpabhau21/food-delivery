// Default settings seed (section 5.1). Everything here is editable in the
// admin panel. Placeholders are intentionally obvious so the owner replaces
// them before going live.

export function buildSeedSettings() {
  const days = {};
  for (const d of ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']) {
    days[d] = { open: '11:00', close: '23:00', closed: false };
  }

  return {
    gstPercent: 5,
    gstLabel: 'GST & Charges',
    packaging: { mode: 'perOrder', amount: 15 },
    delivery: {
      baseFee: 0,
      freeAbove: null,
      minOrder: 0,
      pincodes: [], // empty = deliver to any pincode
    },
    payments: {
      prepaidEnabled: true,
      codEnabled: true,
      upiAccounts: [
        {
          id: 'upi-1',
          label: 'Primary',
          vpa: 'YOUR_UPI_ID@bank',
          payeeName: 'YOUR_PAYEE_NAME',
          active: true,
        },
      ],
      askForUtr: false,
    },
    hours: {
      timezone: 'Asia/Kolkata',
      days,
      override: 'auto', // "auto" | "forceOpen" | "forceClosed"
      closedMessage: "We're closed right now.",
    },
    eta: '30–40 mins',
    contact: {
      whatsappNumber: 'YOUR_WHATSAPP_NUMBER',
      instagramUrl: 'YOUR_INSTAGRAM_URL',
      mapsUrl: '',
    },
    business: {
      name: 'Daily Healthy Kitchen',
      tagline: 'Fresh • Healthy • Tasty',
      subTagline: 'Good Food • Good Mood',
      heroSubtitle: 'Vegetarian favourites made to order.',
      address:
        'Front of Bank of Baroda, Camp Rd, above SKY Bakery House, Vardhaman Nagar, Malegaon, Maharashtra 423105',
      shortLocation: 'Vardhaman Nagar, Malegaon',
      gstin: '',
    },
    storefront: {
      heroSlides: [
        {
          id: 'hero-1',
          image: '/images/hero-1.jpg',
          heading: 'Fresh • Healthy • Tasty',
          subText: 'Vegetarian favourites made to order.',
          primaryCta: 'ORDER NOW',
          secondaryCta: 'CONTACT US',
        },
        {
          id: 'hero-2',
          image: '/images/hero-2.jpg',
          heading: 'Pure Veg. Pure Love.',
          subText: 'Made fresh, every single order.',
          primaryCta: 'ORDER NOW',
          secondaryCta: 'CONTACT US',
        },
        {
          id: 'hero-3',
          image: '/images/hero-3.jpg',
          heading: 'Good Food • Good Mood',
          subText: 'Healthy favourites from our kitchen to your door.',
          primaryCta: 'ORDER NOW',
          secondaryCta: 'CONTACT US',
        },
      ],
      carouselSlides: [
        { id: 'c1', image: '/images/carousel-1.jpg', title: 'Organic Cold Press Juice', subtitle: '100% vegetarian • prepared fresh' },
        { id: 'c2', image: '/images/carousel-2.jpg', title: 'Fresh Pizza', subtitle: 'Baked to order • pure veg' },
        { id: 'c3', image: '/images/carousel-3.jpg', title: 'Wheat Jambo Burger', subtitle: 'Crispy • wholesome • filling' },
        { id: 'c4', image: '/images/carousel-4.jpg', title: 'Healthy Chaat', subtitle: 'Tangy • light • guilt-free' },
        { id: 'c5', image: '/images/carousel-5.jpg', title: 'Wrap', subtitle: 'Loaded • portable • tasty' },
        { id: 'c6', image: '/images/carousel-6.jpg', title: 'Healthy Momos', subtitle: 'Steamed • wholesome • hot' },
        { id: 'c7', image: '/images/carousel-7.jpg', title: 'Fruit Salad', subtitle: 'Seasonal • refreshing • real fruit' },
      ],
      greenBanner: {
        overline: 'DAILY HEALTHY KITCHEN',
        headline: '100% PURE VEG',
        subline: 'Fresh • Healthy • Tasty',
      },
      footerNote: '', // empty = automatic text built from payment settings
    },
    notifications: {
      soundEnabled: true,
      browserNotificationsEnabled: true,
    },
    privacyPolicyText: DEFAULT_PRIVACY_TEXT,
    contactTags: ['Pure Veg', 'Jain Available'],
    updatedAt: null,
  };
}

const DEFAULT_PRIVACY_TEXT = `Last updated: 1 January 2026

What we collect
We collect only what we need to prepare and deliver your order: your name, phone number, delivery address (including pincode and landmark), your order history, and a random anonymous sign-in ID that identifies your app session.

Why we collect it
We use this information to prepare your food, deliver it to you, verify payments, show your order history inside the app, and respond to your support requests.

Where it is stored
Your data is stored on Google Firebase (Cloud Firestore) in the India region (asia-south1).

Who can see it
Only the restaurant's authorised staff can see your order information. Delivery staff see only the name, phone and address of the order they are delivering. Payments happen inside your own UPI app — we never see or ask for your UPI PIN.

How long we keep it
We keep your data for as long as needed to fulfil orders and for legal and accounting duties. You can ask us to delete it sooner (see below).

Your rights
You can view and correct your details in the Account page, and you can request deletion of your data from the Account page or by contacting us.

Contact
Business name: YOUR_BUSINESS_LEGAL_NAME
Email: YOUR_CONTACT_EMAIL

Local storage
The app uses your browser's local storage only for your cart and login session. We use no advertising cookies, no tracking scripts and no third-party analytics.

This is a plain-language template, not legal advice. Have it reviewed for your business before going live.`;
