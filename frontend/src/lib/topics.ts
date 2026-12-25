// Topic library for the rule-based tutor engine. A real AI model can replace this later
// (see engine.ts). Steps are ordered easiest first; `min` marks steps that only appear
// once the student has reached that level, so nobody jumps straight to hard ideas.
import type { Level } from "./store";

export interface Step {
  q: string; // guiding question, in everyday words
  accept: string[]; // keywords that show understanding
  hint: string; // one small clue
  simple?: { q: string; accept: string[] }; // an even easier version, used when the student is stuck
  explain: string; // plain explanation if the student still struggles
  praise: string; // what to confirm after a correct answer
  term?: string; // a new word explained in simple language
  min?: Level; // lowest level at which this step is asked (default: beginner)
}

export interface Topic {
  id: string;
  title: string;
  subject: string;
  match: string[];
  concept: string;
  steps: Step[];
  points: string[];
  practice: string;
}

const YES = ["yes", "yeah", "yep", "ya", "can", "aama", "haan", "ஆம்", "हाँ"];

export const TOPICS: Topic[] = [
  {
    id: "ai",
    title: "Artificial Intelligence",
    subject: "Computer Science",
    match: ["artificial intelligence", " ai ", " ai?", "machine learning", "chatgpt"],
    concept: "AI means computers doing tasks that normally need human thinking, like understanding speech, recognising pictures or making choices.",
    steps: [
      { q: "Have you ever asked a phone or a speaker a question out loud, like \"What's the weather today?\"", accept: [...YES, "have", "did", "google", "siri", "alexa"], hint: "Think of Google Assistant, Siri or Alexa. Have you seen someone talk to one?", simple: { q: "Can a phone answer when someone says \"Hey Google\"? Yes or no?", accept: YES }, explain: "Yes — phones and speakers can listen to a question and answer it. That is a small example of a machine doing something 'smart'.", praise: "Machines can listen and answer us." },
      { q: "Can you name one app or machine that seems 'smart' — one that understands you or suggests things for you?", accept: ["siri", "alexa", "google", "assistant", "chatgpt", "chatbot", "map", "netflix", "youtube", "robot", "translate", "car", "face", "camera", "instagram", "game"], hint: "Which app suggests the next video for you to watch?", simple: { q: "Does YouTube suggest videos you might like? Yes or no?", accept: YES }, explain: "Examples are Google Assistant, YouTube suggestions, face unlock and ChatGPT. All of them use AI.", praise: "That is a real example of AI in daily life." },
      { q: "A child learns what a cat looks like by seeing many cats. What do you think a computer needs to see, to learn the same thing?", accept: ["picture", "photo", "image", "cat", "example", "data", "many", "lots"], hint: "The child saw many cats. So the computer needs many… what?", simple: { q: "Would showing the computer many cat photos help it learn? Yes or no?", accept: YES }, explain: "The computer needs many examples, such as thousands of cat photos. These examples are called data.", praise: "Computers learn from many examples.", term: "data = the examples or information we give to a computer." },
      { q: "So in your own words: does an AI follow only fixed rules written by a person, or does it learn from examples?", accept: ["learn", "example", "data", "pattern", "train"], hint: "Remember the cat photos. Did someone write a rule, or did the computer look at examples?", explain: "Modern AI learns patterns from lots of examples. This is called machine learning.", praise: "AI learns patterns from data — that is machine learning.", term: "machine learning = a computer getting better at a task by studying examples.", min: "intermediate" },
      { q: "Challenge: if an AI only studied photos from one city, what could go wrong when people use it in another place?", accept: ["bias", "wrong", "unfair", "different", "not work", "mistake", "inaccurate", "fail"], hint: "Would the examples from one place always match another place?", explain: "It may give wrong or unfair answers, because its examples did not include everyone. This problem is called bias.", praise: "You spotted AI bias — a real-world issue.", min: "advanced" },
    ],
    points: ["AI does tasks that usually need human thinking", "Examples: voice assistants, chatbots, video suggestions", "Machine learning = learning patterns from examples (data)"],
    practice: "Is a calculator that only follows fixed rules 'learning'? Why or why not?",
  },
  {
    id: "c-variables",
    title: "Variables in C",
    subject: "Programming",
    match: ["variable", "int ", "c programming"],
    concept: "A variable is a named place in the computer's memory that stores a value of one type, for example int age = 18;",
    steps: [
      { q: "Imagine a box where you can keep one thing. If a program wants to remember your age, what could it use that box for?", accept: ["store", "data", "value", "memory", "save", "hold", "keep", "remember", "age", "number"], hint: "A box keeps things safe. What would the program keep inside it?", simple: { q: "Can a program keep a number, like your age, inside that box? Yes or no?", accept: YES }, explain: "A variable is like a labelled box. The program stores a value inside it, such as your age.", praise: "A variable is a place that stores data.", term: "memory = the part of the computer that remembers things while a program runs." },
      { q: "If you had ten boxes with no labels, would it be easy to find the right one? So why do we give variables names?", accept: ["identify", "different", "remember", "find", "know", "distinguish", "understand", "readable", "access", "label", "no", "which"], hint: "A label on a box tells you what is inside. A name does the same job.", simple: { q: "Does a name help us find the right box? Yes or no?", accept: YES }, explain: "Names let us find and use the right value, for example 'age' and 'marks'.", praise: "Names help us find the right value." },
      { q: "In C we write `int age = 18;`. Is 18 a word, or a whole number?", accept: ["integer", "whole", "number", "int"], hint: "Does 18 have any letters or a decimal point in it?", simple: { q: "Is 18 a number? Yes or no?", accept: YES }, explain: "18 is a whole number. The word `int` tells C that this box holds whole numbers.", praise: "`int` means the box holds whole numbers.", term: "data type = the kind of value a box can hold, such as whole numbers or letters." },
      { q: "Your marks are 92.5. That has a decimal point. Would `int` be the right type, or do we need a different one?", accept: ["float", "double", "different", "decimal", "no", "not int"], hint: "`int` holds only whole numbers. 92.5 is not whole.", explain: "We need `float`, the type for numbers with a decimal point: float marks = 92.5;", praise: "`float` holds decimal numbers.", min: "intermediate" },
      { q: "Challenge: what do you think happens if you store 18.7 in an `int` variable?", accept: ["18", "decimal", "lost", "truncat", "cut", "remove", "drop"], hint: "Can a whole-number box hold the .7 part?", explain: "The decimal part is dropped, so the variable stores 18.", praise: "The decimal part is dropped.", min: "advanced" },
    ],
    points: ["Variable = a named place that stores a value", "Every variable has a type (int, float, char)", "Written as: type name = value;"],
    practice: "Write one C line that stores your marks (like 92.5) in a variable. Which type would you use?",
  },
  {
    id: "loops",
    title: "Loops in Programming",
    subject: "Programming",
    match: ["loop", "for loop", "while loop", "repeat"],
    concept: "A loop tells the computer to repeat the same steps several times, so we do not have to write them again and again.",
    steps: [
      { q: "Suppose your teacher asks you to write \"Hello\" 100 times. Would that be fun, or boring and slow?", accept: ["boring", "slow", "tired", "no", "not fun", "long", "hard"], hint: "Imagine writing the same word again and again for a whole page.", simple: { q: "Is writing the same word 100 times tiring? Yes or no?", accept: YES }, explain: "It is boring and slow. Programmers have the same problem when a step must be repeated many times.", praise: "Repeating by hand is slow." },
      { q: "Instead of writing it 100 times, what short instruction could you give a friend?", accept: ["repeat", "100 times", "again", "times", "loop", "write it"], hint: "You could say: \"Write Hello … how many times?\"", simple: { q: "Could you just say \"Repeat this 100 times\"? Yes or no?", accept: YES }, explain: "You could say \"Repeat this 100 times\". A loop is exactly that instruction for a computer.", praise: "A loop means 'repeat this'.", term: "loop = an instruction that repeats the same steps." },
      { q: "A loop must stop at some point. In \"repeat 100 times\", what tells it when to stop?", accept: ["100", "count", "number", "times", "condition", "limit"], hint: "Look at the number in the instruction.", explain: "The count (100) tells it when to stop. In code this is called the condition.", praise: "The condition tells a loop when to stop.", term: "condition = a check that is either true or false.", min: "intermediate" },
      { q: "Challenge: what would happen if a loop's condition never became false?", accept: ["forever", "never stop", "infinite", "hang", "crash", "stuck", "endless"], hint: "If nothing tells it to stop, how long does it run?", explain: "It runs forever. This is called an infinite loop, and the program gets stuck.", praise: "That is an infinite loop.", min: "advanced" },
    ],
    points: ["A loop repeats steps", "It saves writing the same code many times", "A condition decides when it stops"],
    practice: "Describe in words a loop that prints the numbers 1 to 5.",
  },
  {
    id: "newton",
    title: "Newton's Laws of Motion",
    subject: "Physics",
    match: ["newton", "law of motion", "laws of motion", "inertia", "force"],
    concept: "Newton's three laws: things keep doing what they are doing unless a force acts; a heavier thing needs more force; every push has an equal push back.",
    steps: [
      { q: "A ball is resting on the floor and nobody touches it. Will it move, or stay where it is?", accept: ["stay", "nothing", "rest", "not move", "still", "remain", "same", "wont move", "won't move"], hint: "Have you ever seen a ball start rolling by itself on a flat floor?", simple: { q: "Does a ball roll by itself if nobody pushes it? Yes or no?", accept: ["no", "not", "illa", "nahi"] }, explain: "It stays still. Things keep doing what they are doing until something pushes or pulls them. This is the 1st law.", praise: "Things stay as they are unless pushed — the 1st law.", term: "force = a push or a pull." },
      { q: "Which is easier to push: an empty shopping cart, or a full one?", accept: ["empty", "lighter", "light"], hint: "Which cart is lighter?", simple: { q: "Is a light cart easier to push than a heavy cart? Yes or no?", accept: YES }, explain: "The empty cart. A heavier thing needs a bigger push to move the same way. This is the 2nd law.", praise: "Heavier things need more force — the 2nd law.", term: "mass = how much 'stuff' is in an object." },
      { q: "When you jump off a small boat onto the shore, which way does the boat move — towards the shore or away from it?", accept: ["back", "away", "opposite", "behind", "other"], hint: "Your feet push the boat as you jump forward. Which way do they push it?", simple: { q: "Does the boat move backwards when you jump forward? Yes or no?", accept: YES }, explain: "The boat moves backwards. When you push something, it pushes you back equally. This is the 3rd law.", praise: "Every push has an equal push back — the 3rd law." },
      { q: "Passengers fall forward when a bus brakes suddenly. Which of the three ideas explains that?", accept: ["first", "1st", "1", "inertia", "keep", "stay"], hint: "The passengers were moving. Did anything stop their bodies?", explain: "The 1st law: their bodies keep moving forward even though the bus stopped.", praise: "That is the 1st law in real life.", min: "intermediate" },
      { q: "Challenge: space has no air to push against. How does a rocket still move forward?", accept: ["gas", "exhaust", "push", "reaction", "third", "3rd", "opposite", "fire", "fuel"], hint: "What does the rocket throw out of its back?", explain: "It pushes hot gas backwards, and the gas pushes the rocket forwards (3rd law).", praise: "Rockets use the 3rd law.", min: "advanced" },
    ],
    points: ["1st law: things stay as they are unless a force acts", "2nd law: more mass needs more force (F = m × a)", "3rd law: every action has an equal and opposite reaction"],
    practice: "Why is it harder to stop a loaded truck than a bicycle?",
  },
  {
    id: "photosynthesis",
    title: "Photosynthesis",
    subject: "Biology",
    match: ["photosynthesis", "plants make food", "chlorophyll"],
    concept: "Photosynthesis is how green plants use sunlight, water and a gas from the air to make their own food, and give out oxygen.",
    steps: [
      { q: "We eat food to get energy. Plants do not eat. What do they need from the sky to stay alive?", accept: ["sun", "light", "sunlight"], hint: "Why do we keep plants near a window?", simple: { q: "Do plants need sunlight? Yes or no?", accept: YES }, explain: "Sunlight. Plants catch the energy in light.", praise: "Plants use energy from sunlight." },
      { q: "What do we pour on a plant every day to keep it alive?", accept: ["water"], hint: "It is a liquid, and roots drink it from the soil.", simple: { q: "Do plants need water? Yes or no?", accept: YES }, explain: "Water. The roots take it in from the soil.", praise: "Plants take in water through their roots." },
      { q: "Plants also take in a gas from the air — the same gas we breathe out. Do you know its name?", accept: ["carbon", "co2", "co₂"], hint: "Its name starts with 'carbon…'.", simple: { q: "Is it carbon dioxide? Yes or no?", accept: YES }, explain: "Carbon dioxide (CO₂). Leaves take it in from the air.", praise: "Plants take in carbon dioxide.", term: "carbon dioxide = a gas in the air that we breathe out." },
      { q: "Using sunlight, water and carbon dioxide, a plant makes food. What gas does it give out that we need to breathe?", accept: ["oxygen", "o2", "o₂"], hint: "It is the gas your lungs need.", explain: "Oxygen. That is why plants are so important for life.", praise: "Plants give out oxygen.", min: "intermediate" },
      { q: "Challenge: leaves are green because of something inside them that catches light. What is it called?", accept: ["chlorophyll", "pigment"], hint: "It starts with 'chloro…'.", explain: "Chlorophyll. It catches light for photosynthesis and makes leaves look green.", praise: "Chlorophyll catches the light.", min: "advanced" },
    ],
    points: ["Sunlight + water + carbon dioxide → food + oxygen", "It happens in the leaves", "It gives us oxygen and food"],
    practice: "What would happen to a plant kept in a dark cupboard for two weeks? Why?",
  },
  {
    id: "pythagoras",
    title: "Pythagoras Theorem",
    subject: "Mathematics",
    match: ["pythagoras", "hypotenuse", "right triangle", "right angle triangle", "right-angled"],
    concept: "In a right-angled triangle, a² + b² = c², where c is the longest side.",
    steps: [
      { q: "A right-angled triangle has one square corner, like the corner of a book. How many sides does any triangle have?", accept: ["3", "three"], hint: "'Tri' means three.", simple: { q: "Does a triangle have 3 sides? Yes or no?", accept: YES }, explain: "A triangle has 3 sides. In a right-angled triangle one corner is a square corner (90°).", praise: "A triangle has three sides.", term: "right angle = a square corner, 90°." },
      { q: "Look at the side across from the square corner. Is it the shortest side or the longest side?", accept: ["long", "hypotenuse", "biggest", "largest"], hint: "It is the slanted side, like a ladder leaning on a wall.", simple: { q: "Is the slanted side the longest one? Yes or no?", accept: YES }, explain: "It is the longest side. It has a special name: the hypotenuse.", praise: "The longest side is the hypotenuse.", term: "hypotenuse = the longest side, across from the square corner." },
      { q: "Let's use numbers. The two short sides are 3 and 4. What is 3 × 3?", accept: ["9", "nine"], hint: "3 + 3 + 3 = ?", explain: "3 × 3 = 9. We call this '3 squared', written 3².", praise: "3² = 9." },
      { q: "Good. 4 × 4 is 16. Now add them: 9 + 16 = ?", accept: ["25"], hint: "9 + 16 is the same as 10 + 15.", explain: "9 + 16 = 25.", praise: "3² + 4² = 25." },
      { q: "The longest side times itself gives 25. Which number times itself is 25?", accept: ["5", "five"], hint: "Try 5 × 5.", explain: "5 × 5 = 25, so the longest side is 5. That is the rule a² + b² = c².", praise: "The longest side is 5 — you used a² + b² = c².", min: "intermediate" },
      { q: "Challenge: a 10 m ladder leans on a wall with its foot 6 m from the wall. How high up the wall does it reach?", accept: ["8"], hint: "10² − 6² = ? Then find the number that times itself gives that.", explain: "100 − 36 = 64, and 8 × 8 = 64, so it reaches 8 m.", praise: "8 m — you rearranged the rule.", min: "advanced" },
    ],
    points: ["Works only for right-angled triangles", "a² + b² = c²", "c is the hypotenuse, the longest side"],
    practice: "The short sides of a right-angled triangle are 6 and 8. How long is the longest side?",
  },
  {
    id: "fractions",
    title: "Fractions",
    subject: "Mathematics",
    match: ["fraction", "numerator", "denominator", "half"],
    concept: "A fraction shows a part of a whole. The bottom number says how many equal parts there are; the top number says how many we take.",
    steps: [
      { q: "You cut one pizza into 2 equal pieces and eat 1 piece. Did you eat the whole pizza, or a part of it?", accept: ["part", "half", "piece", "some", "not whole"], hint: "Is one piece out of two the full pizza?", simple: { q: "Is 1 piece out of 2 only a part of the pizza? Yes or no?", accept: YES }, explain: "You ate a part of it — one half. A fraction is a way to write a part of a whole.", praise: "A fraction is a part of a whole.", term: "fraction = a number that shows a part of something." },
      { q: "We write one half as 1/2. The pizza had 2 pieces. Which number in 1/2 tells us that — the top or the bottom?", accept: ["bottom", "2", "down", "below", "denominator"], hint: "Which number in 1/2 is a 2?", simple: { q: "Is the bottom number 2, the number of pieces? Yes or no?", accept: YES }, explain: "The bottom number. It tells how many equal pieces the whole was cut into.", praise: "The bottom number counts all the equal parts.", term: "denominator = the bottom number of a fraction." },
      { q: "Now a pizza is cut into 4 equal pieces and you eat 3. How would you write that as a fraction?", accept: ["3/4", "three fourth", "three quarter", "3 by 4", "3 over 4"], hint: "Top = pieces you ate. Bottom = all the pieces.", explain: "3/4 — three pieces out of four.", praise: "3 out of 4 pieces is 3/4." },
      { q: "Which is bigger: 1/2 of a pizza or 1/4 of the same pizza?", accept: ["1/2", "half"], hint: "Cutting into more pieces makes each piece smaller.", explain: "1/2 is bigger. With 4 pieces each piece is smaller than with 2 pieces.", praise: "More parts means smaller pieces.", min: "intermediate" },
      { q: "Challenge: what is 1/4 + 2/4?", accept: ["3/4"], hint: "The pieces are the same size, so just add the top numbers.", explain: "1 + 2 = 3 pieces of the same size, so the answer is 3/4.", praise: "Same bottom number: add the tops.", min: "advanced" },
    ],
    points: ["A fraction is a part of a whole", "Bottom number = total equal parts", "Top number = parts we take"],
    practice: "A chocolate bar has 8 pieces and you eat 5. What fraction did you eat?",
  },
  {
    id: "atoms",
    title: "Atoms",
    subject: "Chemistry",
    match: ["atom", "proton", "electron", "neutron", "molecule"],
    concept: "Everything is made of tiny particles called atoms. An atom has a centre (nucleus) with protons and neutrons, and electrons moving around it.",
    steps: [
      { q: "If you break a piece of chalk into smaller and smaller bits, do the bits get bigger or smaller?", accept: ["small", "tiny", "little"], hint: "Each time you break it, compare the new bit with the old one.", simple: { q: "Do the bits get smaller each time? Yes or no?", accept: YES }, explain: "They get smaller and smaller, until they are far too small to see.", praise: "Things can be broken into smaller bits." },
      { q: "Scientists found a tiny building block that everything is made of. Have you heard its name? It starts with 'a'.", accept: ["atom"], hint: "A-t-o-…", simple: { q: "Is it called an atom? Yes or no?", accept: YES }, explain: "It is called an atom. Chalk, water, air and you are all made of atoms.", praise: "Everything is made of atoms.", term: "atom = the tiny building block of all things." },
      { q: "A house is built from many bricks. In the same way, what is a drop of water built from?", accept: ["atom", "molecule", "particle", "tiny"], hint: "Use the new word you just learned.", explain: "Many, many atoms joined together.", praise: "Atoms are like bricks for everything." },
      { q: "An atom has a centre, with even smaller parts moving around it. What do we call the centre?", accept: ["nucleus", "centre", "center", "core"], hint: "It starts with 'nu…'.", explain: "The nucleus. Tiny electrons move around it.", praise: "The centre of an atom is the nucleus.", term: "nucleus = the centre of an atom.", min: "intermediate" },
      { q: "Challenge: electrons have a negative charge. Which part in the nucleus has a positive charge?", accept: ["proton"], hint: "'Pro' sounds like 'positive'.", explain: "Protons are positive. Neutrons have no charge.", praise: "Protons are positive.", min: "advanced" },
    ],
    points: ["Everything is made of atoms", "Atoms are far too small to see", "An atom has a nucleus with electrons around it"],
    practice: "Name three things around you that are made of atoms.",
  },
  {
    id: "nouns",
    title: "Nouns",
    subject: "English",
    match: ["noun", "naming word", "parts of speech"],
    concept: "A noun is a naming word. It names a person, a place, an animal, a thing or an idea.",
    steps: [
      { q: "Look around you and tell me the name of one thing you can see.", accept: ["*"], hint: "It could be a table, a book, a phone, a fan…", explain: "Words like table, book and phone are names of things.", praise: "You named a thing." },
      { q: "The word you just said is the name of a thing. Is your own name also a naming word?", accept: [...YES, "name"], hint: "Your name is what people call you.", simple: { q: "Does your name tell people who you are? Yes or no?", accept: YES }, explain: "Yes. Names of people, like Ravi or Priya, are naming words too.", praise: "Names of people are naming words.", term: "noun = a naming word." },
      { q: "In the sentence \"The dog runs in the park\", which word names an animal?", accept: ["dog"], hint: "Which word is something that barks?", explain: "'Dog' names an animal, so it is a noun.", praise: "'Dog' is a noun." },
      { q: "In the same sentence, which word names a place?", accept: ["park"], hint: "Where is the dog running?", explain: "'Park' names a place, so it is also a noun.", praise: "'Park' is a noun too.", min: "intermediate" },
      { q: "Challenge: 'happiness' cannot be touched. Is it still a noun? Why?", accept: ["yes", "idea", "feeling", "name", "abstract"], hint: "Does it name something — even a feeling?", explain: "Yes. It names a feeling. Nouns for ideas and feelings are called abstract nouns.", praise: "Nouns can name ideas and feelings.", min: "advanced" },
    ],
    points: ["A noun is a naming word", "It names a person, place, animal, thing or idea", "Example: dog, park, Priya, happiness"],
    practice: "Find the two nouns in: \"The teacher opened the door.\"",
  },
];

export function findTopic(question: string): Topic | undefined {
  const q = ` ${question.toLowerCase().replace(/[.!,]/g, " ")} `;
  return TOPICS.find((tp) => tp.match.some((m) => q.includes(m)));
}

// Works out the subject from the words in the question, so students never have to pick one.
const SUBJECT_WORDS: [string, string[]][] = [
  ["Programming", ["code", "program", "python", "java", "c++", " c ", "function", "array", "loop", "variable", "compiler", "html", "css", "algorithm", "bug", "string"]],
  ["Computer Science", ["computer", "internet", "network", "cpu", "ram", "software", "hardware", "database", "operating system", "binary", "artificial", "robot", "website"]],
  ["Mathematics", ["math", "add", "subtract", "multiply", "divide", "equation", "algebra", "geometry", "triangle", "circle", "angle", "percent", "fraction", "number", "square", "root", "prime", "area", "perimeter", "probability", "calculus", "+", "="]],
  ["Physics", ["force", "motion", "speed", "velocity", "energy", "gravity", "light", "sound", "electric", "magnet", "heat", "pressure", "wave", "current", "friction"]],
  ["Chemistry", ["atom", "molecule", "acid", "base", "chemical", "reaction", "element", "periodic", "compound", "metal", "salt", "oxygen", "hydrogen", "ph "]],
  ["Biology", ["cell", "plant", "animal", "body", "heart", "blood", "dna", "gene", "bacteria", "digest", "leaf", "organ", "photosynthesis", "evolution", "virus", "brain"]],
  ["English", ["grammar", "noun", "verb", "adjective", "tense", "sentence", "essay", "poem", "vocabulary", "spelling", "synonym", "pronoun", "adverb"]],
  ["General Knowledge", ["capital", "country", "history", "president", "prime minister", "river", "planet", "war", "independence", "continent", "who is", "who was", "where is", "when did"]],
];

export function detectSubject(question: string): string {
  const q = ` ${question.toLowerCase()} `;
  const known = findTopic(question);
  if (known) return known.subject;
  return SUBJECT_WORDS.find(([, words]) => words.some((w) => q.includes(w)))?.[0] ?? "General Learning";
}

// Gentle step-by-step scaffold for questions outside the topic library.
export function genericTopic(question: string): Topic {
  const title = question.replace(/[?.!]+$/, "").replace(/^(what is|what are|what's|explain|how do|how does|tell me about|define)\s+/i, "").trim() || "your topic";
  return {
    id: "generic",
    title: title.charAt(0).toUpperCase() + title.slice(1),
    subject: detectSubject(question),
    match: [],
    concept: `This topic is not in my lesson library yet, so we explored "${title}" together by thinking it through step by step.`,
    steps: [
      { q: `Have you heard the words "${title}" before — in class, in a book or at home?`, accept: ["*"], hint: "A simple yes or no is fine. If yes, tell me where.", explain: "It is fine if it is new. Every topic is new at first.", praise: "Good — you thought about where you have met this idea." },
      { q: "Tell me one small thing you already know or guess about it. Even one word is fine.", accept: ["*"], hint: "There are no wrong answers here. What comes to your mind first?", explain: "Starting from what you already know makes new ideas easier to learn.", praise: "You started from what you already know." },
      { q: "Can you think of one place in daily life where you might see or use this?", accept: ["*"], hint: "Think about home, school, your phone or nature.", explain: "A real example makes an idea much easier to remember.", praise: "You connected it to real life." },
      { q: "In your own words, why do you think this is useful or important?", accept: ["*"], hint: "What problem does it solve? What would be harder without it?", explain: "Asking 'why' turns a fact into real understanding.", praise: "You explained why it matters.", min: "intermediate" },
    ],
    points: ["Start from what you already know", "Connect it to a real example", "Explain why it matters"],
    practice: `Explain "${title}" to a friend in two short sentences.`,
  };
}
