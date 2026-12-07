import { PHOTOS } from "@/lib/photos";

// >>> EDIT HERE: SHOP PRODUCTS (all fake for the prototype). Prices are in CAD dollars. <<<
// kind: "merch" = physical item, "lesson" = weekly/monthly lesson plan, "certificate" = fake certificate course
export type Product = {
    id: string;
    kind: "merch" | "lesson" | "certificate";
    name: string;
    price: number;
    was?: number;
    image?: string; // a photo URL, or a file in /public/shop like "/shop/hoodie.svg"
    fallback?: string; // shown if the photo ever fails to load (a local file, so it always works)
    blurb: string;
    learn: string[]; // "What you will learn" (or "what you get" for merch)
    plan?: { label: string; items: string[] }[]; // weekly / monthly lesson plan
  };
  
  export const PRODUCTS: Product[] = [
    // ---------- MERCH ----------
    {
      id: "hoodie", kind: "merch", name: "Mazbien Hoodie", price: 59, image: "/shop/hoodie.svg",
      blurb: "Soft orange hoodie with the Mazbien IntelliHub logo on the chest.",
      learn: ["Unisex fit, sizes S to XL", "80% cotton, 20% polyester", "Logo embroidered on the chest"],
    },
    {
      id: "mug", kind: "merch", name: "Code & Coffee Mug", price: 18, image: "/shop/mug.svg",
      blurb: "A 12 oz ceramic mug for long study sessions.",
      learn: ["12 oz ceramic", "Dishwasher safe", "Logo on both sides"],
    },
    {
      id: "tote", kind: "merch", name: "AI Tote Bag", price: 22, image: "/shop/tote.svg",
      blurb: "Sturdy canvas tote that fits a laptop and notebook.",
      learn: ["Heavy canvas", "Fits a 15 inch laptop", "Inside pocket"],
    },
    {
      id: "stickers", kind: "merch", name: "Sticker Pack (6)", price: 9, was: 12, image: "/shop/stickers.svg",
      blurb: "Six waterproof stickers for your laptop or water bottle.",
      learn: ["6 stickers per pack", "Waterproof vinyl", "Fits any laptop"],
    },
  
    // ---------- LESSON PLANS ----------
    {
      id: "learn-python-weekly", kind: "lesson", name: "Learn Python: 6-Week Plan", price: 59, was: 79, image: PHOTOS.code, fallback: "/shop/python-plan.svg",
      blurb: "A beginner plan for people who have never coded. One topic each week, with practice.",
      learn: ["Write and run your first Python programs", "Use variables, loops and functions", "Build 2 small projects"],
      plan: [
        { label: "Week 1", items: ["Set up Python", "print() and variables", "Practice: a program that greets you"] },
        { label: "Week 2", items: ["Numbers, text and input()", "Simple math", "Practice: a tip calculator"] },
        { label: "Week 3", items: ["if / else decisions", "for and while loops", "Practice: a number guessing game"] },
        { label: "Week 4", items: ["Lists and dictionaries", "Looping through data", "Practice: a grocery list app"] },
        { label: "Week 5", items: ["Functions", "Reading and fixing errors", "Practice: reusable helper functions"] },
        { label: "Week 6", items: ["Put it all together", "Mini project: a to-do list in Python", "Next steps"] },
      ],
    },
    {
      id: "ai-basics-weekly", kind: "lesson", name: "AI Basics: 4-Week Lesson Plan", price: 39, image: PHOTOS.laptops, fallback: "/shop/ai-basics.svg",
      blurb: "A beginner plan you can follow at home, one short lesson a week.",
      learn: ["What AI is and how it works", "How to write good prompts", "Using AI safely at work and school"],
      plan: [
        { label: "Week 1", items: ["What is AI? (30 min)", "Try 3 AI tools", "Quiz: AI or not AI?"] },
        { label: "Week 2", items: ["Prompting basics (45 min)", "Rewrite 5 bad prompts", "Build your prompt cheat sheet"] },
        { label: "Week 3", items: ["AI for everyday work (45 min)", "Summarize a long document", "Draft an email with AI"] },
        { label: "Week 4", items: ["Safe and honest AI use (30 min)", "Spot AI mistakes", "Mini project: your own AI helper"] },
      ],
    },
    {
      id: "kids-coding-monthly", kind: "lesson", name: "Kids Coding: 3-Month Plan", price: 79, was: 99, image: PHOTOS.workshop, fallback: "/shop/kids-coding.svg",
      blurb: "A monthly plan that takes kids from first blocks to their first game.",
      learn: ["Think like a programmer", "Build simple games and animations", "Debug their own projects"],
      plan: [
        { label: "Month 1", items: ["Drag-and-drop coding basics", "Loops and if/then", "Make a talking cartoon"] },
        { label: "Month 2", items: ["Variables and scores", "Build a catch-the-star game", "Share it with family"] },
        { label: "Month 3", items: ["Add levels and sound", "Fix bugs like a pro", "Final showcase project"] },
      ],
    },
    {
      id: "data-skills-monthly", kind: "lesson", name: "Data Skills for Work: 2-Month Plan", price: 69, image: PHOTOS.meeting, fallback: "/shop/data-skills.svg",
      blurb: "A practical plan for professionals who want to work with data.",
      learn: ["Clean and organize messy data", "Build charts that make sense", "Present findings to your team"],
      plan: [
        { label: "Month 1", items: ["Spreadsheets in depth", "Cleaning messy data", "Pivot tables and basic charts"] },
        { label: "Month 2", items: ["Telling a story with data", "Build a dashboard", "Present it in 5 minutes"] },
      ],
    },
  
    // ---------- CERTIFICATES ----------
    {
      id: "cert-ai-foundations", kind: "certificate", name: "AI Foundations Certificate", price: 149, was: 199, image: PHOTOS.team, fallback: "/shop/cert-ai-foundations.svg",
      blurb: "Finish 6 short modules and earn a shareable certificate (prototype only, not a real credential).",
      learn: ["Core AI ideas in plain language", "Everyday AI tools for work", "Ethics, privacy and safe use"],
      plan: [
        { label: "Weeks 1-2", items: ["Module 1: What is AI?", "Module 2: Prompting"] },
        { label: "Weeks 3-4", items: ["Module 3: AI at work", "Module 4: Data and privacy"] },
        { label: "Weeks 5-6", items: ["Module 5: Ethics", "Module 6: Final project and certificate"] },
      ],
    },
    {
      id: "cert-ai-business", kind: "certificate", name: "AI for Business Certificate", price: 249, image: PHOTOS.mentor, fallback: "/shop/cert-ai-business.svg",
      blurb: "For teams and owners who want to use AI in real business tasks (prototype only).",
      learn: ["Find where AI saves time in your business", "Write policies for your team", "Measure results"],
      plan: [
        { label: "Month 1", items: ["Spot AI opportunities", "Pick and test tools", "Write an AI use policy"] },
        { label: "Month 2", items: ["Roll out to your team", "Track time and money saved", "Final report and certificate"] },
      ],
    },
  ];
  
  export const KIND_LABEL: Record<Product["kind"], string> = {
    merch: "Merch",
    lesson: "Lesson plan",
    certificate: "Certificate",
  };
  
  export const money = (n: number) => `$${n.toFixed(n % 1 ? 2 : 0)}`;
  export const findProduct = (id: string) => PRODUCTS.find((p) => p.id === id);