/**
 * User-facing strings for the public home page. Exposed as `messages.home`.
 */
export const homeMessages = {
  nav: {
    label: "Home page",
    sections: [
      { id: "how-it-works", label: "How it works" },
      { id: "who-its-for", label: "Who it's for" },
      { id: "eligibility", label: "Eligibility" },
      { id: "faq", label: "FAQ" },
    ],
    signIn: "Sign in",
    register: "Register",
    dashboard: "Dashboard",
    openMenu: "Open menu",
    menuTitle: "Menu",
  },

  hero: {
    eyebrow: "National blood donor network · The Gambia",
    titleLead: "Blood donors",
    titleRest: ", on call for The Gambia.",
    body:
      "GiveBlood connects volunteer donors with donation centres across the country. Register once, and when a hospital near you needs your blood type, we alert you straight away by SMS, WhatsApp or email.",
    primaryCta: "Register to donate",
    secondaryCta: "Check if you can donate",
    dashboardCta: "Go to your dashboard",
    signedInNote: "You're signed in.",
    previewLabel: "Example alert",
    previewUrgency: "Urgent",
    previewTitle: "O− needed at a centre near you",
    previewBody: "2 units requested · 4 km away",
    previewAccept: "I can donate",
    previewDecline: "Not now",
    previewStatus: "3 donors on the way",
  },

  facts: {
    title: "Why every donor counts",
    items: [
      { value: "Up to 3", label: "lives can be helped by a single donation" },
      { value: "8", label: "blood types matched to every request" },
      { value: "≈10 min", label: "to give blood. The whole visit takes about an hour" },
      { value: "3 months", label: "between donations, so your body can recover" },
    ],
  },

  how: {
    eyebrow: "The process",
    title: "How it works",
    titleLead: "How it ",
    titleEm: "works.",
    stepLabel: "Step",
    subtitle: "From sign-up to saving a life in three steps.",
    steps: [
      {
        title: "Register once",
        body: "Tell us your blood type, your town and how you'd like to be contacted. It takes about two minutes.",
      },
      {
        title: "Get alerted when you're needed",
        body: "When a donation centre near you posts a request for your blood type, you get an alert and can accept or decline in one tap.",
      },
      {
        title: "Donate and track your impact",
        body: "Head to the centre. Staff confirm your donation, and your history and next eligible date update automatically.",
      },
    ],
  },

  audiences: {
    eyebrow: "Who it serves",
    title: "Built for everyone in the chain",
    titleLead: "Built for ",
    titleEm: "everyone in the chain.",
    subtitle:
      "One platform links donors, donation centres and the Ministry of Health, so blood reaches patients faster.",
    items: [
      {
        key: "donors",
        title: "Donors",
        body: "Alerts only for your blood type and area, a clear record of every donation, and reminders when you can give again.",
        points: ["Alerts by SMS, WhatsApp or email", "Donation history and impact", "Pause alerts any time"],
      },
      {
        key: "centres",
        title: "Donation centres",
        body: "Post a request in seconds and alert matching donors in waves until it's filled. Track who's coming, who's arrived and your stock.",
        points: ["Requests with urgency levels", "Live donor responses", "Stock, reports and staff accounts"],
      },
      {
        key: "national",
        title: "Ministry of Health",
        body: "A national view of donors, requests, stock and fulfilment by region, to plan blood drives where they're needed most.",
        points: ["National stock heatmap", "Regional analytics", "Exportable reports"],
      },
    ],
    staffSignIn: "Donation centre sign-in",
    adminSignIn: "Ministry of Health sign-in",
  },

  eligibility: {
    eyebrow: "Before you give",
    title: "Can you donate?",
    titleLead: "Can you ",
    titleEm: "donate?",
    body: "Most healthy adults can. Our quick checker tells you in under a minute, and the centre confirms with a short health check when you arrive.",
    points: [
      "Aged 18 to 65",
      "Weigh at least 50 kg",
      "Well for the last two weeks",
      "Three months since your last donation",
    ],
    cta: "Take the eligibility check",
  },

  faq: {
    eyebrow: "Good to know",
    title: "Questions, answered",
    titleLead: "Questions, ",
    titleEm: "answered.",
    subtitle: "What people usually ask before their first donation.",
    more: "See all questions",
  },

  cta: {
    eyebrow: "Join the network",
    title: "Someone in The Gambia needs blood today.",
    titleLead: "Someone in The Gambia ",
    titleEm: "needs blood today.",
    body: "Join the donor network. It's free, takes two minutes, and you choose when you're available.",
    primary: "Register to donate",
    secondary: "Find a donation centre",
  },

  footer: {
    tagline: "A national blood donor network for The Gambia.",
    donors: "For donors",
    partners: "For partners",
    centres: "Donation centres",
    faq: "FAQ",
    eligibility: "Eligibility",
    register: "Register",
    signIn: "Sign in",
    rights: (year: number) => `© ${year} GiveBlood`,
  },
} as const;
