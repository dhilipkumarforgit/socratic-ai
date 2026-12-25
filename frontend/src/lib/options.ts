import type { Level, Mode } from "./store";

export const LEVELS: { id: Level; label: string; desc: string }[] = [
  { id: "beginner", label: "Beginner", desc: "Very simple questions, basic examples and more hints." },
  { id: "intermediate", label: "Intermediate", desc: "Conceptual questions with practical examples." },
  { id: "advanced", label: "Advanced", desc: "Analytical questions and critical-thinking challenges." },
];

export const MODES: { id: Mode; label: string; desc: string }[] = [
  { id: "learn", label: "Learn", desc: "Discover a topic step by step through guiding questions." },
  { id: "practice", label: "Practice", desc: "Answer questions and get instant feedback." },
  { id: "hint", label: "Hint", desc: "Get clues up front without the full answer." },
  { id: "revision", label: "Revision", desc: "Quick recap and short questions on past topics." },
  { id: "explain", label: "Explain", desc: "A clear, simple explanation first, then a check." },
];

export const SUGGESTIONS = ["What is artificial intelligence?", "How do variables work in C?", "Explain Newton's laws.", "What is photosynthesis?", "What is Pythagoras theorem?", "What is a fraction?", "What is a noun?"];
