import type { JournalEntry } from "../types/gamevault";

export const DEFAULT_JOURNAL_ENTRIES: JournalEntry[] = [
  {
    id: "journal-red-dead-opening",
    gameId: "red-dead-redemption-2",
    entryType: "review",
    title: "A world worth getting lost in",
    content:
      "The quiet moments between missions are what keep pulling me back. Arthur's story has a patient, lived-in quality that makes every ride feel meaningful.",
    personalRating: 10,
    hoursPlayed: 6,
    date: "2026-11-11",
    memorableMoment: "Watching the sunset over the Heartlands after a long ride home.",
    tags: ["story", "atmosphere"],
  },
  {
    id: "journal-elden-first-step",
    gameId: "elden-ring",
    entryType: "journal",
    title: "The first step into Limgrave",
    content:
      "Equal parts intimidating and inviting. I spent most of the session wandering away from the obvious path and finding better reasons to keep going.",
    personalRating: 9,
    hoursPlayed: 4,
    date: "2026-11-09",
    memorableMoment: "Finding a hidden church just before nightfall.",
    tags: ["discovery", "exploration"],
  },
  {
    id: "journal-witcher-return",
    gameId: "the-witcher-3",
    entryType: "review",
    title: "Still the gold standard",
    content:
      "Returning to Velen reminded me how much texture this world has. Side quests continue to feel like small, carefully written stories rather than checklist items.",
    personalRating: 9,
    hoursPlayed: 3,
    date: "2026-11-05",
    memorableMoment: "A conversation that turned a simple contract into a moral choice.",
    tags: ["writing", "replay"],
  },
];
