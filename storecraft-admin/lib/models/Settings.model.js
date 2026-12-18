import mongoose from "mongoose";

const imageSchema = new mongoose.Schema(
  {
    url: { type: String, default: "" },
    publicId: { type: String, default: "" },
  },
  { _id: false }
);

const settingsSchema = new mongoose.Schema(
  {
    singletonKey: { type: String, default: "default", unique: true },
    orderNumber: {
      prefix: { type: String, default: "ORD" },
      separator: { type: String, default: "-" },
      includeYear: { type: Boolean, default: true },
      includeMonth: { type: Boolean, default: false },
      startingNumber: { type: Number, default: 1 },
      currentSequence: { type: Number, default: 0 },
    },
    checkout: {
      requireAccount: { type: Boolean, default: false },
      allowGuestCheckout: { type: Boolean, default: true },
      showLoginPrompt: { type: Boolean, default: true },
    },
    general: {
      storeName: { type: String, default: 'CrazzyCars.pk' },
      showStoreName: { type: Boolean, default: true },
      phone: { type: String, default: "+92 324 422 0007" },
      email: { type: String, default: "info@crazzycars.pk" },
      website: { type: String, default: "" },
      logo: imageSchema,
      logoUrl: { type: String, default: "" },
      favicon: imageSchema,
      faviconUrl: { type: String, default: "" },
      footerText: { type: String, default: "" },
      currency: { type: String, default: "PKR" },
      timezone: { type: String, default: "Asia/Karachi" },
      defaultCountry: { type: String, default: "Pakistan" },
      defaultCountryCode: { type: String, default: "PK" },
      defaultCurrency: { type: String, default: "PKR" },
      defaultPhonePrefix: { type: String, default: "+92" },
      address: { type: String, default: "" },
      streetAddress: { type: String, default: "" },
      geoLat: { type: Number, default: null },
      geoLng: { type: Number, default: null },
      googleMapsUrl: { type: String, default: "" },
      foundingDate: { type: String, default: "2023" },
      googleReviewUrl: { type: String, default: "" },
      addressLocality: { type: String, default: "Gujranwala" },
      addressRegion: { type: String, default: "Punjab" },
      postalCode: { type: String, default: "" },
      addressCountry: { type: String, default: "PK" },
      latitude: { type: Number, default: null },
      longitude: { type: Number, default: null },
      mapUrl: { type: String, default: "" },
      whatsapp: { type: String, default: "" },
      priceRange: { type: String, default: "" },
      sameAs: [{ type: String }],
      openingHours: [
        {
          dayOfWeek: [{ type: String }],
          opens: { type: String, default: "" },
          closes: { type: String, default: "" },
        },
      ],
    },
    appearance: {
      primaryColor: { type: String, default: "#C41E1E" },
      secondaryColor: { type: String, default: "#111111" },
      accentColor: { type: String, default: "#C41E1E" },
      fontFamily: { type: String, default: "var(--font-inter), system-ui, sans-serif" },
      buttonStyle: { type: String, default: "rounded" },
      borderRadius: { type: String, default: "8px" },
    },
    checkoutMessages: {
      orderSuccessMessage: { type: String, default: "Order Placed! We will deliver to your doorstep." },
      orderSuccessSubtext: { type: String, default: "Thank you for shopping with CrazzyCars.pk" },
      codInstructions: { type: String, default: "Pay cash when your order arrives." },
      shippingNote: { type: String, default: "Free delivery on orders over Rs. 2,999" },
      cartEmptyMessage: { type: String, default: "Your cart is empty" },
    },
    storePayment: {
      codEnabled: { type: Boolean, default: true },
      codLabel: { type: String, default: "Cash on Delivery" },
      codDescription: { type: String, default: "Pay when your order arrives at your doorstep." },
      codFee: { type: Number, default: 0 },
      minimumOrderAmount: { type: Number, default: 0 },
      freeShippingThreshold: { type: Number, default: 0 },
      majorCitiesDays: { type: String, default: "2-3" },
      otherAreasDays: { type: String, default: "4-7" },
      deliveryNote: {
        type: String,
        default: "Delivery charges Rs. 250",
      },
      freeShippingOnAdvancePayment: { type: Boolean, default: false },
      freeShippingOnOrderAbove: { type: Number, default: 0 },
      freeShippingOnOrderAboveEnabled: { type: Boolean, default: false },
      advancePaymentMessage: {
        type: String,
        default:
          "A Rs. {amount} booking amount is required to confirm your COD order. It is deducted from your total and fully refunded if the item doesn't fit or doesn't match your confirmed order.\n\nSend payment screenshot on WhatsApp: {whatsapp}",
      },
      advancePaymentAmount: { type: Number, default: 250 },
      advancePaymentMessageEnabled: { type: Boolean, default: true },
      advancePaymentMessageTitle: { type: String, default: "Pay booking amount to confirm COD" },
      advancePaymentDiscountEnabled: { type: Boolean, default: true },
      advancePaymentDiscountPercent: { type: Number, default: 4 },
      flatDeliveryCharge: { type: Number, default: 250 },
    },
    finance: {
      /** Default COD withholding rate (sheet Deduction 4% preferred when present). */
      codTaxRate: { type: Number, default: 0.04, min: 0, max: 1 },
    },
    courier: {
      defaultCourier: { type: String, default: "Postex" },
      originCity: { type: String, default: "Gujranwala" },
      postexApiKey: { type: String, default: "" },
      postexAccountId: { type: String, default: "" },
      postexAddressCode: { type: String, default: "" },
      autoCreateShipment: { type: Boolean, default: false },
      sendTrackingToCustomer: { type: Boolean, default: true },
      /** When true + WHATSAPP_TRACKING_TEMPLATE set, PostEx/RC webhooks may send one Cloud API tracking template. Default off. */
      autoWhatsAppTracking: { type: Boolean, default: false },
      trackingMessageTemplate: {
        type: String,
        default:
          "Your order #{orderNumber} has been shipped via Postex! Track here: {trackingUrl}",
      },
      /** PostEx booking defaults (PostEx app → Settings) */
      defaultWeight: { type: Number, default: 0.5 },
      shipperRemarks: {
        type: String,
        default: "Call customer before delivery. Do not leave parcel unattended.",
      },
      defaultShipperType: { type: String, default: "Normal" },
      defaultHandling: { type: String, default: "Normal" },
      autoSaveTracking: { type: Boolean, default: true },
      printItemDetails: { type: Boolean, default: false },
      printItemDetailsSku: { type: Boolean, default: false },
      autoCalculateWeight: { type: Boolean, default: false },
      autoCalculatePieces: { type: Boolean, default: false },
      /** Prepaid / paid orders send invoicePayment 0 to PostEx */
      paidOrdersCodZero: { type: Boolean, default: false },
      addOrderNotesInRemarks: { type: Boolean, default: false },
      testTrackingNumber: { type: String, default: "" },
      /** Run Courier (aggregator) — parallel to PostEx; does not replace PostEx keys */
      runCourierEnabled: { type: Boolean, default: true },
      runCourierApiKey: { type: String, default: "" },
      runCourierClientCode: { type: String, default: "" },
      runCourierProfileId: { type: String, default: "" },
      runCourierBaseUrl: { type: String, default: "https://portal.runcourier.com" },
      runCourierDefaultApi: { type: String, default: "Leopard2" },
      runCourierProductType: { type: String, default: "Overnight" },
      runCourierServiceType: { type: String, default: "Overnight" },
      runCourierOriginCity: { type: String, default: "Gujranwala" },
      runCourierShipperName: { type: String, default: "" },
      runCourierShipperPhone: { type: String, default: "" },
      runCourierShipperAddress: { type: String, default: "" },
      runCourierPickupCode: { type: String, default: "" },
      runCourierDefaultWeight: { type: Number, default: 0.5 },
      runCourierShipperRemarks: {
        type: String,
        default: "Call customer before delivery. Do not leave parcel unattended.",
      },
      runCourierPrintItemDetails: { type: Boolean, default: false },
      runCourierPrintItemDetailsSku: { type: Boolean, default: false },
      runCourierAutoCreateShipment: { type: Boolean, default: false },
      runCourierAutoSaveTracking: { type: Boolean, default: true },
      runCourierAutoCalculateWeight: { type: Boolean, default: false },
      runCourierAutoCalculatePieces: { type: Boolean, default: false },
      runCourierPaidOrdersCodZero: { type: Boolean, default: false },
      runCourierAddOrderNotesInRemarks: { type: Boolean, default: false },
      runCourierCreatePath: { type: String, default: "" },
      runCourierTrackPath: { type: String, default: "" },
      runCourierLabelPath: { type: String, default: "" },
      runCourierCancelPath: { type: String, default: "" },
      runCourierCitiesPath: { type: String, default: "" },
      runCourierCarriersPath: { type: String, default: "" },
      runCourierTestPath: { type: String, default: "" },
      runCourierTestTrackingNumber: { type: String, default: "" },
    },
    notifications: {
      emailOnNewOrder: { type: Boolean, default: true },
      emailOnPaymentReceived: { type: Boolean, default: true },
      emailOnTrackingAdded: { type: Boolean, default: true },
      emailOnDelivered: { type: Boolean, default: true },
      emailOnCancelled: { type: Boolean, default: true },
      emailOnStatusUpdate: { type: Boolean, default: false },
      emailOnCustomerWelcome: { type: Boolean, default: true },
      emailOnLowStock: { type: Boolean, default: true },
      emailOnNewReview: { type: Boolean, default: false },
      emailAbandonedCart: { type: Boolean, default: true },
      notificationEmail: { type: String, default: "" },
    },
    /** Asking for a review after delivery (see lib/reviewRequests.js). */
    reviewRequests: {
      enabled: { type: Boolean, default: true },
      daysAfterDelivery: { type: Number, default: 3 },
      reminderEnabled: { type: Boolean, default: true },
      reminderAfterDays: { type: Number, default: 6 },
    },
    abandonedCart: {
      enabled: { type: Boolean, default: true },
      abandonAfterMinutes: { type: Number, default: 60 },
      maxEmailReminders: { type: Number, default: 2 },
      reminderIntervalHours: { type: Number, default: 24 },
      /** Browser notifications for carts (see storecraft-store/lib/cartReminders.js). */
      pushEnabled: { type: Boolean, default: true },
      pushStepsHours: { type: [Number], default: [1, 24] },
      /** Automatic WhatsApp needs the Meta WhatsApp API keys on the server; off until switched on. */
      whatsappAuto: { type: Boolean, default: false },
      whatsappAfterHours: { type: Number, default: 2 },
      quietStartHour: { type: Number, default: 22 },
      quietEndHour: { type: Number, default: 9 },
    },
    /** Social Auto-Poster runtime flags (token halt, etc.) */
    social: {
      schedulerEnabled: { type: Boolean, default: true },
      metaPublishingHalted: { type: Boolean, default: false },
      metaHaltReason: { type: String, default: "" },
      metaHaltedAt: { type: Date, default: null },
      lastTickAt: { type: Date, default: null },
    },
    /** Professional invoice PDF / print branding extras */
    invoice: {
      ntn: { type: String, default: "" },
      strn: { type: String, default: "" },
      bankName: { type: String, default: "" },
      bankAccountTitle: { type: String, default: "" },
      bankAccountNumber: { type: String, default: "" },
      bankIban: { type: String, default: "" },
      terms: {
        type: String,
        default:
          "Goods once sold are non-returnable unless defective. Please retain this invoice for your records.",
      },
      footerNote: {
        type: String,
        default: "Thank you for your business.",
      },
    },
    payment: {},
    pakistaniPaymentMethods: {
      cod: {
        enabled: { type: Boolean, default: true },
        label: { type: String, default: "Cash on Delivery" },
        icon: { type: String, default: "cod" },
      },
      jazzcash: {
        enabled: { type: Boolean, default: false },
        label: { type: String, default: "JazzCash" },
        accountNumber: { type: String, default: "" },
        accountName: { type: String, default: "" },
        icon: { type: String, default: "jazzcash" },
      },
      easypaisa: {
        enabled: { type: Boolean, default: false },
        label: { type: String, default: "Easypaisa" },
        accountNumber: { type: String, default: "" },
        accountName: { type: String, default: "" },
        icon: { type: String, default: "easypaisa" },
      },
      bankTransfer: {
        enabled: { type: Boolean, default: false },
        label: { type: String, default: "Bank Transfer" },
        bankName: { type: String, default: "" },
        accountNumber: { type: String, default: "" },
        accountTitle: { type: String, default: "" },
        iban: { type: String, default: "" },
        icon: { type: String, default: "bank" },
      },
      hbl: {
        enabled: { type: Boolean, default: false },
        label: { type: String, default: "HBL" },
        accountNumber: { type: String, default: "" },
        accountTitle: { type: String, default: "" },
        icon: { type: String, default: "hbl" },
      },
      meezan: {
        enabled: { type: Boolean, default: false },
        label: { type: String, default: "Meezan Bank" },
        bankName: { type: String, default: "Meezan Bank" },
        accountNumber: { type: String, default: "" },
        accountTitle: { type: String, default: "" },
        iban: { type: String, default: "" },
        icon: { type: String, default: "meezan" },
      },
      ubl: {
        enabled: { type: Boolean, default: false },
        label: { type: String, default: "UBL" },
        accountNumber: { type: String, default: "" },
        accountTitle: { type: String, default: "" },
        icon: { type: String, default: "ubl" },
      },
    },
    homepageIntroHtml: { type: String, default: "" },
    seo: {
      defaultMetaTitle: { type: String, default: "" },
      defaultMetaDescription: { type: String, default: "" },
      metaTitle: { type: String, default: "" },
      metaDescription: { type: String, default: "" },
      metaKeywords: { type: String, default: "" },
      ogTitle: { type: String, default: "" },
      ogDescription: { type: String, default: "" },
      ogImage: { type: String, default: "" },
      googleAnalyticsId: { type: String, default: "" },
      /** /insights/car-accessories-pakistan-2026 goes public only once the owner publishes it. */
      insightsPublished: { type: Boolean, default: false },
      googleSearchConsoleId: { type: String, default: "" },
      /** Bing Webmaster Tools: content of the msvalidate.01 meta tag. */
      bingSiteVerification: { type: String, default: "" },
      facebookPixelId: { type: String, default: "" },
      /** Snapchat Ads Pixel ID (UUID). */
      snapchatPixelId: { type: String, default: "" },
      metaCapiAccessToken: { type: String, default: "" },
      metaCapiTestEventCode: { type: String, default: "" },
      canonicalUrl: { type: String, default: "" },
      robotsTxt: { type: String, default: "index, follow" },
      themeDefault: { type: String, enum: ["light", "dark", "system"], default: "light" },
    },
    emailTemplates: {
      orderConfirmation: { subject: { type: String, default: "" }, body: { type: String, default: "" } },
      orderPaymentReceived: { subject: { type: String, default: "" }, body: { type: String, default: "" } },
      orderShipped: { subject: { type: String, default: "" }, body: { type: String, default: "" } },
      orderDelivered: { subject: { type: String, default: "" }, body: { type: String, default: "" } },
      orderCancelled: { subject: { type: String, default: "" }, body: { type: String, default: "" } },
      orderStatusUpdate: { subject: { type: String, default: "" }, body: { type: String, default: "" } },
      customerWelcome: { subject: { type: String, default: "" }, body: { type: String, default: "" } },
      passwordReset: { subject: { type: String, default: "" }, body: { type: String, default: "" } },
      abandonedCart: { subject: { type: String, default: "" }, body: { type: String, default: "" } },
    },
    aboutPage: {
      seo: {
        metaTitle: {
          type: String,
          default: "About CrazzyCars.pk – Car Accessories Shop in Gujranwala",
        },
        metaDescription: {
          type: String,
          default:
            "CrazzyCars.pk is a Gujranwala car accessories shop selling since 2023. Body kits, LEDs, mats. Cash on Delivery across Pakistan on eligible items.",
        },
      },
      hero: {
        badge: { type: String, default: "Our Story" },
        title: { type: String, default: "About CrazzyCars.pk – Car Accessories Shop in Gujranwala" },
        subtitle: {
          type: String,
          default:
            `At ${process.env.NEXT_PUBLIC_STORE_NAME || "CrazzyCars.pk"}, we help drivers upgrade their ride with splitters, LED lighting, body kits, and car care essentials — delivered across Pakistan.`,
        },
      },
      story: {
        badge: { type: String, default: "Who We Are" },
        title: { type: String, default: "Built for Pakistani Car Enthusiasts" },
        paragraph1: {
          type: String,
          default:
            `${process.env.NEXT_PUBLIC_STORE_NAME || "CrazzyCars.pk"} was founded in Gujranwala, Pakistan, by car enthusiasts who wanted premium accessories at fair prices — without compromising on quality.`,
        },
        paragraph2: {
          type: String,
          default:
            "From bumper splitters and spoilers to LED lights and body kits, every product is chosen for real-world use in Pakistani conditions — heat, dust, and daily driving.",
        },
        paragraph3: {
          type: String,
          default:
            "Today we serve customers from Lahore to Karachi and beyond, with Cash on Delivery, responsive support, and accessories that make every drive more comfortable and stylish.",
        },
      },
      stats: [
        {
          number: { type: String, default: "" },
          label: { type: String, default: "" },
        },
      ],
      promise: {
        title: { type: String, default: `${process.env.NEXT_PUBLIC_STORE_NAME || 'CrazzyCars.pk'} Promise` },
        paragraph1: {
          type: String,
          default:
            "We promise honest product descriptions, fair pricing, and accessories we would use on our own vehicles. Every item is checked before it ships.",
        },
        paragraph2: {
          type: String,
          default:
            `Your safety, satisfaction and style are at the heart of everything we do. That is not just a promise — that is the ${process.env.NEXT_PUBLIC_STORE_NAME || 'CrazzyCars.pk'} way.`,
        },
      },
      faq: [
        {
          question: { type: String, default: "" },
          answer: { type: String, default: "" },
        },
      ],
      values: [
        {
          icon: { type: String, default: "" },
          title: { type: String, default: "" },
          description: { type: String, default: "" },
        },
      ],
    },
    contactPage: {
      hero: {
        badge: { type: String, default: "Get In Touch" },
        title: { type: String, default: "Contact CrazzyCars.pk – Gujranwala" },
        subtitle: {
          type: String,
          default: "Questions about an order, product advice, or just want to say hello? We are always happy to help.",
        },
      },
      email: { type: String, default: "" },
      phone: { type: String, default: "" },
      whatsapp: { type: String, default: "" },
      address: {
        line1: { type: String, default: "" },
        line2: { type: String, default: "" },
        city: { type: String, default: "Gujranwala" },
        country: { type: String, default: "Pakistan" },
      },
      hours: {
        weekdays: { type: String, default: "Monday - Saturday: 9am - 9pm PKT" },
        weekend: { type: String, default: "Sunday: Closed" },
        closed: { type: String, default: "" },
      },
      responseTime: { type: String, default: "We reply to all emails within 24 hours" },
      socialLinks: {
        instagram: { type: String, default: "" },
        facebook: { type: String, default: "" },
        tiktok: { type: String, default: "" },
        twitter: { type: String, default: "" },
      },
      faq: [
        {
          question: { type: String, default: "" },
          answer: { type: String, default: "" },
        },
      ],
    },
    /** Per-city SEO landings (/car-accessories-{slug}) — unique copy editable in admin. */
    cityPages: { type: mongoose.Schema.Types.Mixed, default: {} },
    storefront: {
      checkoutSuccess: {
        title: { type: String, default: "" },
        successTitle: { type: String, default: "" },
        thankYouMessage: { type: String, default: "" },
        successMessage: { type: String, default: "" },
        failedTitle: { type: String, default: "" },
        failedMessage: { type: String, default: "" },
        emailSubject: { type: String, default: "" },
        emailMessage: { type: String, default: "" },
        paymentConfirmedMessage: {
          type: String,
          default:
            "Your payment has been confirmed. Please send a screenshot of your full payment to our WhatsApp at {whatsapp} for confirmation, and our team will begin processing your order.",
        },
        codAdvanceNote: {
          type: String,
          default:
            "Thank you for your order! Since this is a Cash on Delivery order, please send a screenshot of your advance payment to our WhatsApp at {whatsapp} to confirm your booking. The remaining balance will be collected on delivery.",
        },
        footerMessage: { type: String, default: "" },
      },
    },
    whatsapp: {
      enabled: { type: Boolean, default: false },
      number: { type: String, default: "" },
      message: {
        type: String,
        default: "Hi! I have a question about car accessories from CrazzyCars.pk.",
      },
      showInNav: { type: Boolean, default: false },
      showInFooter: { type: Boolean, default: true },
      showFloating: { type: Boolean, default: true },
      position: {
        type: String,
        enum: ["bottom-left", "bottom-right"],
        default: "bottom-left",
      },
      buttonColor: { type: String, default: "#25D366" },
    },
    whatsappTemplates: {
      customerOrderConfirmation: {
        enabled: { type: Boolean, default: true },
        template: {
          type: String,
          default: `Assalam o Alaikum {customerName}! 🚗

*CrazzyCars.pk* — please confirm your order:

❓ *Is your order confirmed?*
Tap one option below:

✅ *YES — Confirm my order:*
{confirmOrderUrl}

❌ *NO — Cancel / not confirm:*
{cancelOrderUrl}

————————————
📦 *Order:* #{orderNumber}
📅 *Date:* {orderDate}

🛍️ *Items:*
{itemsList}

💰 *Order Summary:*
Subtotal: Rs. {subtotal}
Shipping: {shipping}
*Total: Rs. {total}*

💳 *Payment:* {paymentMethod}
{paymentInstructions}

🚚 *Delivery Address:*
{customerName}
{address}, {city}, {province}
📞 {customerPhone}

🕐 Estimated Delivery: 2-4 business days
{trackingSection}
Need help? Call us: 📞 {storePhone}

Or reply with:
1️⃣ CONFIRM
2️⃣ CANCEL

Shukriya — CrazzyCars.pk 🚗✨`,
        },
      },
      adminNewOrder: {
        enabled: { type: Boolean, default: true },
        template: {
          type: String,
          default: `🆕 *NEW ORDER* #{orderNumber}

👤 Customer: {customerName}
📞 Phone: {customerPhone}
🏙️ City: {city}, {province}

🛍️ Items:
{itemsList}

{productImages}

💰 Total: *Rs. {total}*
💳 Payment: {paymentMethod}

📍 Address: {address}, {city}

🔗 Open in admin (login required): {adminOrderUrl}

————————————
📋 *Quick action (tap a link):*
✅ Confirm order: {confirmOrderUrl}
❌ Cancel order: {cancelOrderUrl}

Or reply here:
1️⃣ CONFIRM
2️⃣ CANCEL`,
        },
      },
      orderShipped: {
        enabled: { type: Boolean, default: true },
        template: {
          type: String,
          default: `📦 *Order Shipped!*

Assalam o Alaikum {customerName}!

Your CrazzyCars.pk order #{orderNumber} has been shipped via *{courier}*!

🔍 *Tracking Number:* {trackingNumber}
🔗 Track here: {trackingUrl}

🏠 Delivery Address:
{address}, {city}

Questions? Call: 📞 {storePhone}

Thank you! 🚗✨`,
        },
      },
      abandonedCart: {
        enabled: { type: Boolean, default: true },
        template: {
          type: String,
          default: `Assalam o Alaikum {customerName}! 🚗

You left items in your *CrazzyCars.pk* cart:

🛍️ *Items:*
{itemsList}

💰 *Cart total:* Rs. {subtotal}

Complete your order here:
{recoverUrl}

Need help? Call {storePhone}

Shukriya — CrazzyCars.pk ✨`,
        },
      },
    },
    announcementBar: {
      enabled: { type: Boolean, default: true },
      items: [
        {
          text: { type: String, default: "" },
          link: { type: String, default: "" },
          enabled: { type: Boolean, default: true },
        },
      ],
      backgroundColor: { type: String, default: "#111111" },
      textColor: { type: String, default: "#FFFFFF" },
    },
    trustBadges: {
      enabled: { type: Boolean, default: true },
      items: [
        {
          icon: { type: String, default: "" },
          title: { type: String, default: "" },
          description: { type: String, default: "" },
          enabled: { type: Boolean, default: true },
        },
      ],
    },
    productImageWatermark: {
      enabled: { type: Boolean, default: true },
      text: { type: String, default: "CrazzyCars.pk" },
      position: { type: String, default: "bottom-right" },
      opacity: { type: Number, default: 0.25 },
      fontSize: { type: Number, default: 13 },
      color: { type: String, default: "#8A8A8A" },
    },
    productBadges: {
      enabled: { type: Boolean, default: true },
      showSaleBadge: { type: Boolean, default: true },
      showNewBadge: { type: Boolean, default: true },
      showCodBadge: { type: Boolean, default: true },
      saleBadgeText: { type: String, default: "Sale" },
      newBadgeText: { type: String, default: "New" },
      saleBadgeColor: { type: String, default: "#C41E1E" },
      newBadgeColor: { type: String, default: "#111111" },
      codBadgeText: { type: String, default: "Cash on delivery" },
      codBadgeColor: { type: String, default: "#6B7280" },
      discreteShipping: {
        enabled: { type: Boolean, default: true },
        title: { type: String, default: "Fast Nationwide Delivery" },
        description: {
          type: String,
          default: "We deliver car accessories across Pakistan with tracking where available.",
        },
      },
      trustBadges: [
        {
          icon: { type: String, default: "🛡️" },
          text: { type: String, default: "" },
          subtext: { type: String, default: "" },
          enabled: { type: Boolean, default: true },
        },
      ],
      qualityBadges: [
        {
          text: { type: String, default: "" },
          enabled: { type: Boolean, default: true },
        },
      ],
      asianImportsBadge: {
        enabled: { type: Boolean, default: true },
        title: { type: String, default: "Quality Assured" },
        description: {
          type: String,
          default:
            "We source premium car accessories from trusted manufacturers. Every product is quality-checked before it ships.",
        },
      },
    },
    brandStory: {
      enabled: { type: Boolean, default: true },
      badge: { type: String, default: "Our Story" },
      heading: { type: String, default: "Built for Pakistani Car Enthusiasts" },
      subheading: { type: String, default: "Splitters, kits, and carbon accents for Pakistani builds" },
      description: {
        type: String,
        default:
          "CrazzyCars.pk was founded in Gujranwala to bring splitters, LED lighting, body kits, and carbon fiber accessories to drivers across Pakistan — with COD nationwide.",
      },
      buttonText: { type: String, default: "Shop Car Accessories" },
      buttonLink: { type: String, default: "/about" },
      image1: { type: String, default: "" },
      image2: { type: String, default: "" },
      stats: [
        {
          value: { type: String, default: "" },
          label: { type: String, default: "" },
        },
      ],
    },
    megaMenu: {
      enabled: { type: Boolean, default: true },
      trigger: { type: String, enum: ["hover", "click"], default: "hover" },
      showImages: { type: Boolean, default: true },
      showSubcategories: { type: Boolean, default: true },
      columns: { type: Number, default: 4 },
      featuredTitle: { type: String, default: "Shop By Category" },
      items: [
        {
          label: { type: String, default: "" },
          url: { type: String, default: "" },
          href: { type: String, default: "" },
          featured: { type: Boolean, default: false },
          mega: { type: Boolean, default: false },
          columns: [
            {
              heading: { type: String, default: "" },
              title: { type: String, default: "" },
              links: [
                {
                  label: { type: String, default: "" },
                  url: { type: String, default: "" },
                  href: { type: String, default: "" },
                },
              ],
            },
          ],
        },
      ],
    },
    homepageSettings: {
      announcementMessages: [
        {
          text: { type: String, default: "" },
          isActive: { type: Boolean, default: true },
        },
      ],
      announcementBgColor: { type: String, default: "#111111" },
      heroHeadline: { type: String, default: "UPGRADE YOUR RIDE." },
      heroSubtext: {
        type: String,
        default: "Premium car accessories delivered across Pakistan. Quality products for every make and model.",
      },
      heroCtaText: { type: String, default: "Shop Now" },
      heroCtaUrl: { type: String, default: "/shop" },
      /** Home page intro (SEO text block under the hero); empty → storefront default. */
      homeIntro: { type: String, default: "" },
      whyChooseUs: [
        {
          icon: { type: String, default: "🚚" },
          title: { type: String, default: "" },
          description: { type: String, default: "" },
          isActive: { type: Boolean, default: true },
        },
      ],
      brands: [
        {
          name: { type: String, default: "" },
          isActive: { type: Boolean, default: true },
          order: { type: Number, default: 0 },
        },
      ],
      flashSaleEnabled: { type: Boolean, default: true },
      flashSaleTitle: { type: String, default: "Up to 50% Off" },
      flashSaleEndTime: { type: Date, default: null },
      sections: {
        showShopByCar: { type: Boolean, default: true },
        showFlashSale: { type: Boolean, default: true },
        showBrands: { type: Boolean, default: true },
        showWhyChooseUs: { type: Boolean, default: true },
        showCategories: { type: Boolean, default: true },
        showBestSellers: { type: Boolean, default: true },
        showHotDeals: { type: Boolean, default: true },
      },
      hotDeals: {
        enabled: { type: Boolean, default: true },
        title: { type: String, default: "🔥 Hot Deals" },
        subtitle: { type: String, default: "Limited time offers" },
        tabs: [
          {
            label: { type: String, default: "" },
            filter: { type: String, default: "all" },
            maxPrice: { type: Number, default: null },
            enabled: { type: Boolean, default: true },
            order: { type: Number, default: 0 },
          },
        ],
      },
      bestSellers: {
        enabled: { type: Boolean, default: true },
        title: { type: String, default: "Best Sellers" },
        productIds: [{ type: String }],
        tabs: [
          {
            label: { type: String, default: "" },
            categorySlug: { type: String, default: "all" },
            enabled: { type: Boolean, default: true },
            order: { type: Number, default: 0 },
          },
        ],
      },
      sectionOrder: [
        {
          id: { type: String, default: "" },
          label: { type: String, default: "" },
          enabled: { type: Boolean, default: true },
          order: { type: Number, default: 0 },
        },
      ],
      sectionTitles: {
        categories: { type: String, default: "Shop by Category" },
        bestSellers: { type: String, default: "Best Sellers" },
        hotDeals: { type: String, default: "🔥 Hot Deals" },
        flashSale: { type: String, default: "Flash Sale" },
        brands: { type: String, default: "Trusted Brands" },
        whyChooseUs: { type: String, default: "Why Choose Us" },
        shopByCar: { type: String, default: "Find Parts For Your Car" },
      },
      categories: {
        title: { type: String, default: "Shop by Category" },
        viewAllText: { type: String, default: "View all →" },
      },
    },
    footer: {
      tagline: { type: String, default: "The original performance-parts shop in Gujranwala" },
      social: {
        facebook: { type: String, default: "" },
        instagram: { type: String, default: "" },
        twitter: { type: String, default: "" },
        tiktok: { type: String, default: "" },
        youtube: { type: String, default: "" },
        whatsapp: { type: String, default: "" },
      },
      columns: [
        {
          title: { type: String, default: "" },
          links: [
            {
              label: { type: String, default: "" },
              url: { type: String, default: "" },
              isExternal: { type: Boolean, default: false },
            },
          ],
        },
      ],
      contact: {
        address: { type: String, default: "" },
        email: { type: String, default: "" },
        phone: { type: String, default: "" },
      },
      copyrightText: { type: String, default: "© 2025 CrazzyCars.pk. All Rights Reserved." },
      showLogoInFooter: { type: Boolean, default: true },
      companyName: { type: String, default: "CrazzyCars.pk" },
      companyNumber: { type: String, default: "" },
      vatNumber: { type: String, default: "" },
      registeredAddress: { type: String, default: "Gujranwala, Punjab, Pakistan" },
      trustpilotUrl: { type: String, default: "" },
      shopLinks: [
        {
          label: { type: String, default: "" },
          href: { type: String, default: "" },
          enabled: { type: Boolean, default: true },
        },
      ],
      customerCareLinks: [
        {
          label: { type: String, default: "" },
          href: { type: String, default: "" },
          enabled: { type: Boolean, default: true },
        },
      ],
      categoriesLinks: [
        {
          label: { type: String, default: "" },
          href: { type: String, default: "" },
          enabled: { type: Boolean, default: true },
        },
      ],
      contactEmail: { type: String, default: "" },
      email: { type: String, default: "" },
      phone: { type: String, default: "" },
      showPaymentIcons: { type: Boolean, default: true },
      paymentMethods: [
        {
          type: { type: String, default: "" },
          name: { type: String, default: "" },
          enabled: { type: Boolean, default: true },
        },
      ],
      newsletter: {
        enabled: { type: Boolean, default: true },
        heading: { type: String, default: "Get Exclusive Car Accessories Deals" },
        subtext: { type: String, default: "Get the Latest Deals" },
        buttonText: { type: String, default: "Subscribe" },
      },
      appLinks: {
        appStore: { type: String, default: "" },
        playStore: { type: String, default: "" },
      },
    },
    /** Mirrors storecraft-store Settings.mobileApp (read by /api/mobile/v1/config). */
    mobileApp: {
      minVersionIos: { type: String, default: "1.0.0" },
      minVersionAndroid: { type: String, default: "1.0.0" },
      recommendedVersionIos: { type: String, default: "" },
      recommendedVersionAndroid: { type: String, default: "" },
      maintenanceMode: { type: Boolean, default: false },
      maintenanceMessage: {
        type: String,
        default: "App is under maintenance. Please try again later.",
      },
      iosStoreUrl: { type: String, default: "" },
      androidStoreUrl: { type: String, default: "" },
      bikesLive: { type: Boolean, default: false },
    },
  },
  { timestamps: true }
);

export default mongoose.models.Settings || mongoose.model("Settings", settingsSchema);

export const SETTINGS_SINGLETON_KEY = "default";
