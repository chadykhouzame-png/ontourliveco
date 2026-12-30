/**
 * Homepage copy that makes claims about the product. Kept in one place so the
 * holding page, the full-site home and the FAQ search markup in index.html
 * cannot drift apart, and so every claim carries an honest status.
 */
export type FeatureStatus = "live" | "testing" | "planned";

export const STATUS_LABEL: Record<FeatureStatus, string> = {
  live: "Working in the app today",
  testing: "Built — in testing before launch",
  planned: "Planned",
};

export const STATUS_NOTE: Record<FeatureStatus, string> = {
  live: "You can use these as soon as your account is open.",
  testing: "These exist in the app but have not yet been proven with real bookings.",
  planned: "Not built yet.",
};

export type Feature = { title: string; detail: string; status: FeatureStatus };

export const FEATURES: Feature[] = [
  { status: "live", title: "Artist and venue profiles", detail: "Bio, genres, fee range, photos, music links and a media kit." },
  { status: "live", title: "Travel dates", detail: "Artists publish each city they are visiting and the dates they are there — anywhere in the world." },
  { status: "live", title: "Search by city and date", detail: "Venues pick a city and a date and see artists who have marked themselves available." },
  { status: "live", title: "Direct messaging", detail: "Private one-to-one conversations between an artist and a venue." },
  { status: "live", title: "Requests and counter-offers", detail: "Offers go back and forth, up to five rounds, until both sides agree or decline." },
  { status: "live", title: "Open venue slots", detail: "Venues post a date they need filled and artists can respond with their fee." },
  { status: "testing", title: "Card payments", detail: "Checkout through Stripe is built and has been tested without a real charge. No booking has been paid through the app yet." },
  { status: "testing", title: "Two-way reviews", detail: "One to five star reviews after a completed booking are built. There are no reviews yet; they will only ever come from real bookings." },
  { status: "testing", title: "Audience figures", detail: "Artists can add follower numbers to their profile. Automatic updates from social accounts are still being tested." },
  { status: "planned", title: "More cities for venues", detail: "Venues join in Sydney first. Other cities follow after the pilot." },
];

export type Faq = { q: string; a: string };

/** Must match the FAQPage block in index.html word for word. */
export const HOME_FAQS: Faq[] = [
  {
    q: "How do venues discover artists?",
    a: "Search by city and date to see which artists have said they will be there, then narrow by genre and fee. Every artist keeps a profile with a bio, music, photos and a media kit, so you can judge the fit before you get in touch.",
  },
  {
    q: "How do artists find work?",
    a: "Publish the cities and dates you are travelling to, anywhere in the world, and venues in those cities can find you and send a request. You can also browse venues and their open slots by city and reply with your fee.",
  },
  {
    q: "How does posting a venue slot work?",
    a: "Post the date, the slot and what you need. Artists who will be in your city can respond with their fee, so you compare real offers side by side instead of guessing.",
  },
  {
    q: "How are payments handled?",
    a: "The fee is agreed in the app between the artist and the venue. Card payment through Stripe is built and in final testing before launch; no booking has been paid through the app yet. When it opens, venues pay the agreed fee plus any GST at checkout and On Tour Live keeps a 5% platform fee. We are software for artists and venues, not an agency, and we never book on your behalf.",
  },
  {
    q: "How do reviews work?",
    a: "After a booking is marked complete, the artist and the venue can each leave a one to five star review. The review tools are built, but because we have not launched there are no reviews yet. They will only ever come from real bookings.",
  },
  {
    q: "What does it cost to join?",
    a: "Joining the founding list is free, and so is creating a profile. A 5% platform fee applies only to bookings paid through the app.",
  },
  {
    q: "Who can join?",
    a: "Artists of any size — DJs, bands, solo singers — and any venue that puts on live music, from small bars to clubs. Artists can list travel to any city. Venues start in Sydney and other cities open from there.",
  },
  {
    q: "What happens after I join the list?",
    a: "You get one email confirming your place, then a note when the app opens in your city. No spam, and you can ask us to remove you at any time.",
  },
  {
    q: "Do I have to accept every offer?",
    a: "No. Every slot and every offer is yours to accept, counter or decline. Nothing is agreed until both sides confirm it in the app.",
  },
  {
    q: "Is my information private?",
    a: "Only what you put on your public profile is visible to other members. Your email, messages and payment details stay private, and we never sell your details.",
  },
];
