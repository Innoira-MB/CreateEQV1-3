import { Linkedin, Instagram, Facebook, Twitter, AtSign, Music2, Image, Youtube } from "lucide-react";

export const PLATFORMS = [
  { id: "LinkedIn", label: "LinkedIn", icon: Linkedin, color: "#0A66C2", ratio: "4/5" },
  { id: "Instagram", label: "Instagram", icon: Instagram, color: "#E4405F", ratio: "1/1" },
  { id: "Facebook", label: "Facebook", icon: Facebook, color: "#1877F2", ratio: "1/1" },
  { id: "X", label: "X", icon: Twitter, color: "#0F172A", ratio: "16/9" },
  { id: "Threads", label: "Threads", icon: AtSign, color: "#0F172A", ratio: "1/1" },
  { id: "TikTok", label: "TikTok", icon: Music2, color: "#0F172A", ratio: "9/16" },
  { id: "Pinterest", label: "Pinterest", icon: Image, color: "#E60023", ratio: "2/3" },
  { id: "YouTube", label: "YouTube Community", icon: Youtube, color: "#FF0000", ratio: "1/1" },
];

export const GOALS = [
  "Awareness", "Engagement", "Education", "Thought Leadership", "Lead Generation",
  "Product Launch", "Sales", "Conversion", "Announcement", "Recruitment",
  "Event", "Customer Story", "Personal Branding",
];

export const ASSET_TYPES = [
  "LinkedIn carousel", "LinkedIn posts", "Instagram carousel", "Instagram posts",
  "Instagram stories", "X posts", "Threads post", "Facebook post",
  "Infographic", "Quote cards",
];

export const SLIDE_GRADIENTS = [
  "linear-gradient(140deg, #0B1657 0%, #16245C 100%)",
  "linear-gradient(140deg, #1D63FF 0%, #4E59FF 100%)",
  "linear-gradient(140deg, #4E59FF 0%, #6A48FF 100%)",
  "linear-gradient(140deg, #6A48FF 0%, #8B5CF6 100%)",
  "linear-gradient(140deg, #0B1657 0%, #2962FF 100%)",
  "linear-gradient(140deg, #16245C 0%, #6A48FF 100%)",
];

export const TEMPLATES = [
  { id: "saas-modern", name: "Modern SaaS", category: "SaaS", style: "Modern SaaS — clean, confident, product-led", accent: "#2962FF", tone: "Professional", idea: "Introduce our SaaS platform and the outcomes it delivers for teams" },
  { id: "banking-trust", name: "Banking & Finance", category: "Banking", style: "Corporate banking — trustworthy, precise, premium", accent: "#0B1657", tone: "Executive", idea: "Explain how our solution modernizes banking operations securely" },
  { id: "recruitment", name: "We're Hiring", category: "Recruitment", style: "Recruitment — energetic, human, opportunity-focused", accent: "#6A48FF", tone: "Friendly", idea: "We're hiring — showcase the role, culture and why to join us" },
  { id: "luxury", name: "Modest Luxury", category: "Luxury", style: "Luxury editorial — elegant, minimal, refined", accent: "#F2AE4A", tone: "Luxury", idea: "Reveal our new luxury collection with an elegant, aspirational tone" },
  { id: "thought-leadership", name: "Thought Leadership", category: "Consulting", style: "Editorial thought-leadership — bold, insight-driven", accent: "#16245C", tone: "Authoritative", idea: "Share a contrarian industry insight that positions us as leaders" },
  { id: "product-launch", name: "Product Launch", category: "Product Launch", style: "Product launch — vivid, benefit-led, exciting", accent: "#1D63FF", tone: "Bold", idea: "Announce our new product launch and its key benefits" },
  { id: "event", name: "Event Promo", category: "Events", style: "Event promotion — dynamic, inviting, time-sensitive", accent: "#4E59FF", tone: "Inspirational", idea: "Promote our upcoming event with date, value and a strong CTA" },
  { id: "personal-brand", name: "Personal Branding", category: "Personal Branding", style: "Personal brand — authentic, story-led, warm", accent: "#6A48FF", tone: "Conversational", idea: "Tell my professional story to grow my personal brand" },
  { id: "startup", name: "Startup Story", category: "Startup", style: "Startup — scrappy, ambitious, momentum-driven", accent: "#2962FF", tone: "Bold", idea: "Share our startup journey and the problem we solve" },
  { id: "healthcare", name: "Healthcare", category: "Healthcare", style: "Healthcare — calm, credible, human-centered", accent: "#2962FF", tone: "Professional", idea: "Explain how our healthcare solution improves patient outcomes" },
  { id: "real-estate", name: "Real Estate", category: "Real Estate", style: "Real estate — aspirational, polished, location-led", accent: "#F2AE4A", tone: "Luxury", idea: "Showcase a premium property investment opportunity" },
  { id: "education", name: "Education", category: "Education", style: "Education — clear, structured, encouraging", accent: "#6A48FF", tone: "Educational", idea: "Teach a valuable concept in a simple, structured way" },
];

export function platformById(id) {
  return PLATFORMS.find((p) => p.id === id) || PLATFORMS[0];
}
