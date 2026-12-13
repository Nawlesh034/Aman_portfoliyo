/**
 * ============================================================================
 * PORTFOLIO CONFIGURATION — EDIT THIS FILE TO CUSTOMIZE YOUR BRAND & DETAILS
 * ============================================================================
 * All text, hero showreel settings, metrics, testimonials, and contact links
 * live here so you never have to hunt through HTML to update your site.
 */

window.PORTFOLIO_CONFIG = {
  brand: {
    name: "OVERALL STUDIO", // Studio display name
    mark: "OS",             // 2-letter monogram shown in the navbar badge
    role: "Video Editor & Visual Designer",
    availability: "Available for Q1/Q2 Bookings",
    location: "Remote Worldwide · IST / EST Friendly",
    year: "2026"
  },

  hero: {
    eyebrow: "CREATIVE ENGINEERING • MOTION • VISUAL DESIGN",
    headline: "Crafting Visual Stories That Hook & Convert.",
    subheadline:
      "Strategy-led video editing, high-impact commercials, and click-worthy visual design for modern brands and ambitious creators.",
    primaryCta: "Explore Selected Work",
    secondaryCta: "Let's Talk",
    showreel: {
      title: "2026 Director's Showreel",
      client: "Selected Commercial & Creator Cuts",
      category: "Showreel (16:9)",
      aspect: "16:9",
      duration: "00:21",
      // Swap this with any local .mp4 path, remote .mp4 URL, YouTube URL, or Vimeo URL
      type: "mp4",
      src: "./october%20aman.mp4",
      poster: "./assets/posters/hero-showreel.svg",
      breakdown: {
        pacing: "Frame-accurate rhythm cuts synced to percussive risers and sub-drops.",
        color: "Custom DaVinci Resolve film emulation curve with controlled highlight roll-off.",
        sound: "Layered foley whooshes, room tone, and master bus compression (-14 LUFS).",
        tools: ["Premiere Pro", "DaVinci Resolve", "After Effects"]
      }
    }
  },

  // Minimalist counter stats (numbers animate smoothly when scrolled into view)
  stats: [
    { value: 50, suffix: "+", label: "Projects Delivered" },
    { value: 10, suffix: "M+", label: "Organic Views Generated" },
    { value: 3.8, decimals: 1, suffix: "x", label: "Avg. Ad Hook Retention" },
    { value: 48, suffix: "h", label: "Rapid Turnaround" }
  ],

  // Client testimonials
  testimonials: [
    {
      quote:
        "Every cut hits with intention. Our Philips & lifestyle launch reels saw an immediate jump in 3-second thumb-stop rate and completion.",
      author: "Rohan Malhotra",
      role: "Brand Campaign Lead · Consumer Tech",
      metric: "+42% Watch-Through"
    },
    {
      quote:
        "Rare combination of razor-sharp pacing and visual design instincts. From color grading to sound design, the final deliverables needed zero revisions.",
      author: "Meera Kapoor",
      role: "Creative Producer · D2C & Travel",
      metric: "2.4M+ Reel Reach"
    },
    {
      quote:
        "Switched our YouTube packaging and long-form retention structure to Overall Studio—our CTR jumped from 4.1% to 11.3% within three uploads.",
      author: "Kabir Verma",
      role: "Creator & Founder · 480K Subscribers",
      metric: "11.3% Avg. CTR"
    }
  ],

  // Direct social links & contact details
  contact: {
    email: "overallgraphics@gmail.com",
    whatsappUrl: "https://wa.me/919876543210?text=Hi%20there!%20I%27d%20love%20to%20discuss%20a%20video%20editing%20project.",
    instagramUrl: "https://instagram.com/",
    behanceUrl: "https://www.behance.net/overallgraphics",
    youtubeUrl: "https://youtube.com/"
  }
};
