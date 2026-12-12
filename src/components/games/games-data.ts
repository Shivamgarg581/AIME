/**
 * Static content pools + metadata for the 15 AIME skill games.
 * All content is inline and deterministic-ish: each run samples/shuffles
 * from these pools, so no network or external assets are needed.
 */

export interface GameMeta {
  id: string;
  title: string;
  tagline: string;
  instructions: string[];
  scoring: string;
}

export const GAMES_META: GameMeta[] = [
  {
    id: "memory-match",
    title: "Memory Match",
    tagline: "Find all the matching card pairs.",
    instructions: [
      "Tap a card to flip it, then tap a second card.",
      "If the two symbols match, the pair stays face up.",
      "Match all 6 pairs in as few moves as you can.",
    ],
    scoring: "Starts at 1000. Each move beyond the perfect 6 costs 50 points (minimum 100).",
  },
  {
    id: "reaction-rush",
    title: "Reaction Rush",
    tagline: "Wait for green, then tap as fast as you can.",
    instructions: [
      "Tap Start round, then wait — the pad turns red first.",
      "The moment it turns green, tap it as fast as possible.",
      "Tapping too early restarts that round. There are 5 rounds.",
    ],
    scoring: "Based on your average reaction time: faster average = higher score, up to 1000.",
  },
  {
    id: "trivia-blitz",
    title: "Trivia Blitz",
    tagline: "10 general-knowledge questions.",
    instructions: [
      "Answer each question by tapping one of the four options.",
      "You have 20 seconds per question — running out counts as wrong.",
      "There are 10 questions in total.",
    ],
    scoring: "100 points for every correct answer (maximum 1000).",
  },
  {
    id: "number-sequence",
    title: "Number Sequence",
    tagline: "Spot the pattern, pick the next number.",
    instructions: [
      "Look at the number sequence and work out the pattern.",
      "Tap the number that comes next.",
      "There are 8 sequences, from easy to tricky.",
    ],
    scoring: "125 points for every correct sequence (maximum 1000).",
  },
  {
    id: "word-scramble",
    title: "Word Scramble",
    tagline: "Unscramble the letters into a real word.",
    instructions: [
      "The letters of a word have been shuffled — type the original word.",
      "Press Enter or tap Check. Wrong guesses cost a little, hints cost more.",
      "You can skip a word, but it scores nothing. There are 8 words.",
    ],
    scoring: "125 points per word, minus 20 per wrong guess and 30 if you use the hint (minimum 25 per solved word).",
  },
  {
    id: "color-clash",
    title: "Color Clash",
    tagline: "Tap the ink colour, not the word.",
    instructions: [
      "A colour word appears, printed in a different ink colour.",
      "Tap the colour of the ink — ignore what the word says.",
      "15 rounds. Stay focused, it is harder than it looks!",
    ],
    scoring: "Your score is your accuracy out of 15 rounds, scaled to 1000.",
  },
  {
    id: "tap-targets",
    title: "Tap Targets",
    tagline: "Tap as many targets as you can in 20 seconds.",
    instructions: [
      "A target appears somewhere in the arena — tap it.",
      "Each hit moves the target and makes it a little smaller.",
      "You have 20 seconds. Misses are counted, so aim well.",
    ],
    scoring: "40 points for every target you hit in 20 seconds.",
  },
  {
    id: "math-sprint",
    title: "Math Sprint",
    tagline: "Solve as many sums as you can in 45 seconds.",
    instructions: [
      "A maths question appears with four possible answers.",
      "Tap the correct answer to move to the next question.",
      "Wrong answers cost points, so balance speed and accuracy.",
    ],
    scoring: "80 points per correct answer, minus 20 per wrong answer, in 45 seconds.",
  },
  {
    id: "pattern-memory",
    title: "Pattern Memory",
    tagline: "Watch the sequence, then repeat it.",
    instructions: [
      "The pads light up in a sequence — watch carefully.",
      "Then tap the pads in the same order.",
      "Each round adds one more step, from 3 up to 8. You have 3 lives.",
    ],
    scoring: "140 points per completed round, plus 50 for each life you have left.",
  },
  {
    id: "odd-one-out",
    title: "Odd One Out",
    tagline: "Find the one that does not belong.",
    instructions: [
      "Nine tiles appear. Eight are the same — one is different.",
      "Tap the odd one out as quickly as you can.",
      "There are 10 rounds.",
    ],
    scoring: "100 points for every odd one you find (maximum 1000).",
  },
  {
    id: "speed-sort",
    title: "Speed Sort",
    tagline: "Tap the numbers in order, 1 to 16.",
    instructions: [
      "The numbers 1 to 16 are shuffled in a grid.",
      "Tap them in ascending order: 1, 2, 3 … all the way to 16.",
      "Wrong taps cost points. The clock is running!",
    ],
    scoring: "Starts at 1000, minus 15 per second and 50 per wrong tap (minimum 100).",
  },
  {
    id: "emoji-match",
    title: "Emoji Match",
    tagline: "Find the two identical emojis in the grid.",
    instructions: [
      "The grid is full of different emojis — except one pair that matches.",
      "Tap both copies of the matching emoji.",
      "There are 5 rounds. Wrong picks cost points.",
    ],
    scoring: "200 points per round, minus 25 for each wrong pick (minimum 50 per round).",
  },
  {
    id: "logic-grid",
    title: "Logic Grid",
    tagline: "8 short logic and reasoning puzzles.",
    instructions: [
      "Read each puzzle carefully — some have a twist.",
      "Tap the answer that logically follows.",
      "There are 8 puzzles in total.",
    ],
    scoring: "125 points for every correct answer (maximum 1000).",
  },
  {
    id: "typing-rush",
    title: "Typing Rush",
    tagline: "Type the sentence as fast and accurately as you can.",
    instructions: [
      "Type the shown sentence exactly, including spaces.",
      "Your speed (words per minute) and accuracy are measured live.",
      "The run ends when you finish the sentence or tap Finish.",
    ],
    scoring: "Words per minute × accuracy × 15, capped at 1000.",
  },
  {
    id: "maze-runner",
    title: "Cyber Runner",
    tagline: "Dodge obsidian barriers and collect AIME Coins.",
    instructions: [
      "Tap Left, Center, or Right lanes to dodge obsidian barriers.",
      "Collect AIME Coins to build your run multiplier and score.",
      "You have 3 lives. Skill-based rewards only — no entry fees or wagering.",
    ],
    scoring: "Distance plus coins, multiplied as you collect. Maximum score 900.",
  },
];

export interface QuizQuestion {
  question: string;
  options: string[];
  answer: string;
}

export const TRIVIA_POOL: QuizQuestion[] = [
  { question: "What is the capital of Japan?", options: ["Tokyo", "Seoul", "Beijing", "Bangkok"], answer: "Tokyo" },
  { question: "What is the chemical symbol for water?", options: ["CO2", "H2O", "O2", "NaCl"], answer: "H2O" },
  { question: "Which is the largest planet in our solar system?", options: ["Saturn", "Neptune", "Jupiter", "Earth"], answer: "Jupiter" },
  { question: "What is 15% of 200?", options: ["20", "25", "30", "45"], answer: "30" },
  { question: "Who wrote Romeo and Juliet?", options: ["Charles Dickens", "William Shakespeare", "Jane Austen", "Mark Twain"], answer: "William Shakespeare" },
  { question: "On which continent is the Sahara Desert?", options: ["Asia", "Australia", "South America", "Africa"], answer: "Africa" },
  { question: "At what temperature does water freeze (°C)?", options: ["0°C", "10°C", "-10°C", "32°C"], answer: "0°C" },
  { question: "How many sides does a hexagon have?", options: ["5", "6", "7", "8"], answer: "6" },
  { question: "What is the currency of Japan?", options: ["Won", "Yuan", "Yen", "Ringgit"], answer: "Yen" },
  { question: "Which is the fastest land animal?", options: ["Lion", "Horse", "Cheetah", "Gazelle"], answer: "Cheetah" },
  { question: "Which gas do plants absorb from the air?", options: ["Oxygen", "Nitrogen", "Carbon dioxide", "Hydrogen"], answer: "Carbon dioxide" },
  { question: "How many days are there in a leap year?", options: ["364", "365", "366", "367"], answer: "366" },
  { question: "Which organ pumps blood around the body?", options: ["Liver", "Heart", "Lung", "Kidney"], answer: "Heart" },
  { question: "Which metal is liquid at room temperature?", options: ["Iron", "Copper", "Mercury", "Aluminium"], answer: "Mercury" },
  { question: "What is the smallest prime number?", options: ["0", "1", "2", "3"], answer: "2" },
  { question: "The Great Wall is located in which country?", options: ["Japan", "China", "Mongolia", "Korea"], answer: "China" },
  { question: "Which ocean is the largest?", options: ["Atlantic", "Indian", "Arctic", "Pacific"], answer: "Pacific" },
  { question: "How many minutes are there in 2.5 hours?", options: ["120", "140", "150", "180"], answer: "150" },
];

export const LOGIC_POOL: QuizQuestion[] = [
  {
    question: "If A is greater than B, and B is greater than C, then…",
    options: ["A is greater than C", "C is greater than A", "A equals C", "Nothing can be known"],
    answer: "A is greater than C",
  },
  {
    question: "All cats are mammals. Whiskers is a cat. Therefore Whiskers…",
    options: ["Might be a mammal", "Is a mammal", "Is not a mammal", "Is a dog"],
    answer: "Is a mammal",
  },
  {
    question: "If it rains, the ground gets wet. The ground is wet. What follows?",
    options: ["It definitely rained", "It definitely did not rain", "It may or may not have rained", "The ground is dry"],
    answer: "It may or may not have rained",
  },
  {
    question: "If P then Q. Q is false. What can we conclude?",
    options: ["P is true", "P is false", "P might be true", "Nothing at all"],
    answer: "P is false",
  },
  {
    question: "Which is the odd one out: Apple, Banana, Carrot, Grape?",
    options: ["Apple", "Banana", "Carrot", "Grape"],
    answer: "Carrot",
  },
  {
    question: "Today is Wednesday. What day will it be in 3 days?",
    options: ["Friday", "Saturday", "Sunday", "Monday"],
    answer: "Saturday",
  },
  {
    question: "A is taller than B. C is shorter than B. Who is the tallest?",
    options: ["A", "B", "C", "Cannot tell"],
    answer: "A",
  },
  {
    question: "“Not all birds can fly” means…",
    options: ["No birds can fly", "At least one bird cannot fly", "All birds can fly", "Birds never fly"],
    answer: "At least one bird cannot fly",
  },
  {
    question: "What comes next in the letter pattern: A, C, F, J, O, …?",
    options: ["T", "U", "V", "S"],
    answer: "U",
  },
  {
    question: "5 machines take 5 minutes to make 5 widgets. How long do 100 machines take to make 100 widgets?",
    options: ["100 minutes", "50 minutes", "5 minutes", "1 minute"],
    answer: "5 minutes",
  },
  {
    question: "A clock shows 3:00. In 90 minutes, what time will it show?",
    options: ["4:00", "4:30", "5:00", "3:90"],
    answer: "4:30",
  },
  {
    question: "Sara is taller than Mia. Mia is taller than Zoe. Zoe is taller than Ana. Who is second tallest?",
    options: ["Sara", "Mia", "Zoe", "Ana"],
    answer: "Mia",
  },
  {
    question: "If yesterday was two days after Monday, what day is today?",
    options: ["Wednesday", "Thursday", "Friday", "Tuesday"],
    answer: "Thursday",
  },
  {
    question: "Every book on the shelf is blue. This book is on the shelf, so it is…",
    options: ["Possibly blue", "Definitely blue", "Definitely not blue", "Red"],
    answer: "Definitely blue",
  },
];

export interface ScrambleWord {
  word: string;
  hint: string;
}

export const WORD_POOL: ScrambleWord[] = [
  { word: "PLANET", hint: "Earth is one of these" },
  { word: "GARDEN", hint: "Where flowers and vegetables grow" },
  { word: "ROCKET", hint: "It flies into space" },
  { word: "BRIDGE", hint: "It crosses a river" },
  { word: "CASTLE", hint: "A king's fortified home" },
  { word: "JUNGLE", hint: "A dense tropical forest" },
  { word: "PUZZLE", hint: "A problem you solve for fun" },
  { word: "CAMERA", hint: "It takes photographs" },
  { word: "ORANGE", hint: "A citrus fruit and a colour" },
  { word: "SILVER", hint: "A shiny grey precious metal" },
  { word: "WINDOW", hint: "You look through it" },
  { word: "MARKET", hint: "Where people buy and sell" },
  { word: "THUNDER", hint: "The loud sound after lightning" },
  { word: "DIAMOND", hint: "A very hard, sparkling gem" },
  { word: "LIBRARY", hint: "A place full of books" },
  { word: "JOURNEY", hint: "A long trip" },
  { word: "MYSTERY", hint: "Something unexplained" },
  { word: "HARVEST", hint: "Gathering ripe crops" },
];

export const TYPING_SENTENCES: string[] = [
  "the quick brown fox jumps over the lazy dog",
  "practice makes progress every single day",
  "small steps taken daily lead to big results",
  "the sun rises in the east and sets in the west",
  "reading books opens doors to new worlds",
  "a journey of a thousand miles begins with one step",
  "music brings people together across every border",
  "fresh air and green trees make the morning bright",
  "learning something new keeps the mind young",
  "kind words cost nothing but mean everything",
  "the river flows gently through the quiet valley",
  "good habits today build a stronger tomorrow",
];

export const MEMORY_SYMBOLS: string[] = [
  "🍎", "🚀", "🎸", "🌙", "⚽", "🍕", "🦋", "🎲",
  "🌈", "🍓", "🚗", "🎈", "🐙", "🍩", "⭐", "🎁",
];

export const EMOJI_POOL: string[] = [
  "😀", "🐶", "🍎", "🚀", "🎸", "🌙", "⚽", "🍕", "🦋", "🎲",
  "🌈", "🍓", "🚗", "🎈", "🐙", "🍩", "⭐", "🎁", "🌻", "🐢",
  "🍇", "🎧", "🚲", "🍦", "🦁", "🌊", "🎨", "🍋", "🐝", "🎯",
];

export interface StroopColor {
  name: string;
  hex: string;
}

export const STROOP_COLORS: StroopColor[] = [
  { name: "Violet", hex: "#7c5cff" },
  { name: "Blue", hex: "#38b6ff" },
  { name: "Green", hex: "#2ee6a8" },
  { name: "Gold", hex: "#ffc24d" },
  { name: "Rose", hex: "#ff5c8a" },
  { name: "White", hex: "#f5f7ff" },
];
