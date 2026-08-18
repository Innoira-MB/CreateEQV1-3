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
  "linear-gradient(135deg, #00193E 0%, #0A2E5C 100%)",
  "linear-gradient(135deg, #3196EF 0%, #4B7BF1 100%)",
  "linear-gradient(135deg, #4B7BF1 0%, #6660F4 100%)",
  "linear-gradient(135deg, #6660F4 0%, #8047F7 100%)",
  "linear-gradient(135deg, #0F172A 0%, #1E293B 100%)",
  "linear-gradient(135deg, #1E293B 0%, #00193E 100%)",
];

export function platformById(id) {
  return PLATFORMS.find((p) => p.id === id) || PLATFORMS[0];
}
