import type { LonLat } from '../globe/geo.ts';
import type { Kind, Light } from '../book/scenes.ts';

/** A drawn stand-in: scene, light, caption, who added it, how many people are in it. */
export type SamplePhoto = [Kind, Light, string, string, number];
export type Photo = { src: string; caption: string; who: string };

export type Trip = {
  name: string; country: string; at: LonLat; when: string;
  stamp: string; note: string; side: string; ticket: [string, string, string];
  /** Scrapbook colours. */
  bg: string; cover: string; paper: string; tape: string;
  photos: SamplePhoto[];
  /** Photos added in this visit. Nothing is uploaded yet, so they are gone after a reload. */
  added: Photo[];
  /** Who went, if said. Otherwise whoever added photos. */
  people?: string[];
};

export const PEOPLE: Record<string, string> = { Maya: '#d6336c', Theo: '#1f7a5c', Priya: '#7a3fc0', Sam: '#d9640a' };

/** Sample data, oldest first. Countries must be spelled as in world-atlas; the tests check. */
export const TRIPS: Trip[] = [
  {
    name: "Lofoten", country: "Norway", at: [14.2, 68.2], when: "October 2023", stamp: "OKT 2023",
    bg: "#14463f", cover: "#0c332f", paper: "#d3ece9", tape: "#f5c84b",
    note: "We set an alarm for 2am and the sky actually showed up.",
    side: "our tiny red cabin", ticket: ["LKN", "Row 5", "Smallest plane ever"],
    photos: [
      ["aurora", "night", "2:14am", "Theo", 0],
      ["aurora", "night", "nobody spoke", "Maya", 3],
      ["sea", "dawn", "the harbour", "Sam", 0],
      ["peaks", "day", "Reinebringen", "Priya", 2],
      ["tent", "night", "Theo insisted", "Maya", 0],
      ["bowl", "dusk", "fish soup again", "Sam", 0],
      ["window", "dusk", "ferry over", "Priya", 0],
      ["aurora", "night", "last night", "Theo", 1],
    ],
    added: [],
  },
  {
    name: "Cape Town", country: "South Africa", at: [18.42, -33.92], when: "March 2024", stamp: "MAR 2024",
    bg: "#16697a", cover: "#0e4f60", paper: "#fdeec2", tape: "#ff7b6b",
    note: "A penguin walked up, looked at Sam, and left. Fair.",
    side: "cold. so cold. worth it.", ticket: ["CPT", "Seats 30 F, G", "Saw the mountain"],
    photos: [
      ["penguin", "day", "Boulders Beach locals", "Maya", 0],
      ["sea", "dusk", "Camps Bay", "Priya", 2],
      ["table", "day", "Table Mountain", "Theo", 0],
      ["penguin", "dusk", "our new friend", "Sam", 0],
      ["sea", "day", "swam for 11 seconds", "Theo", 0],
      ["table", "dusk", "from the boat", "Maya", 3],
      ["houses", "day", "Bo-Kaap", "Priya", 0],
      ["window", "day", "bye Cape Town", "Sam", 0],
    ],
    added: [],
  },
  {
    name: "Oaxaca", country: "Mexico", at: [-96.72, 17.07], when: "November 2024", stamp: "NOV 2024",
    bg: "#c2410c", cover: "#9a2f0a", paper: "#ffe3bd", tape: "#5ec9b8",
    note: "Seven moles in four days. We ranked them. There was a fight.",
    side: "the cactus is taller than Theo", ticket: ["OAX", "Seats 9 C, D", "Aisle dancing"],
    photos: [
      ["cactus", "dusk", "road to Mitla", "Theo", 0],
      ["houses", "day", "every door a colour", "Priya", 0],
      ["mole", "day", "mole negro, winner", "Maya", 0],
      ["cactus", "day", "spiky friend", "Sam", 2],
      ["lanterns", "night", "the parade", "Priya", 3],
      ["houses", "dusk", "rooftop hour", "Sam", 0],
      ["cactus", "dawn", "up too early", "Maya", 1],
      ["mole", "dusk", "mole rojo, a close 2nd", "Theo", 0],
    ],
    added: [],
  },
  {
    name: "Patagonia", country: "Argentina", at: [-72.89, -49.33], when: "January 2025", stamp: "ENE 2025",
    bg: "#2c3f94", cover: "#1f2d73", paper: "#dbe4fb", tape: "#ff8fa3",
    note: "Day three: the wind stole Priya’s hat. It lives here now.",
    side: "instant noodles never tasted better", ticket: ["FTE", "Gate 3", "Window for Maya"],
    photos: [
      ["peaks", "dawn", "Fitz Roy, finally", "Priya", 0],
      ["tent", "night", "camp two", "Theo", 0],
      ["peaks", "day", "the whole crew", "Sam", 4],
      ["window", "dusk", "bus, hour nine", "Maya", 0],
      ["tent", "dusk", "dinner spot", "Sam", 2],
      ["peaks", "dusk", "last light", "Priya", 1],
      ["bowl", "night", "camp noodles", "Theo", 0],
      ["peaks", "day", "Laguna de los Tres", "Maya", 0],
    ],
    added: [],
  },
  {
    name: "Lisbon", country: "Portugal", at: [-9.14, 38.72], when: "September 2025", stamp: "SEP 2025",
    bg: "#0f7f86", cover: "#0a5f6b", paper: "#d5f0e6", tape: "#ff9f68",
    note: "Every street is uphill. Both ways. We checked.",
    side: "Sam ate nine of these", ticket: ["LIS", "Row 22", "Bags went to Porto"],
    photos: [
      ["tram", "day", "tram 28!!", "Sam", 0],
      ["tarts", "day", "pastéis, round one", "Sam", 0],
      ["houses", "dusk", "our balcony", "Maya", 0],
      ["sea", "dusk", "Cascais sunset", "Theo", 3],
      ["houses", "day", "Alfama", "Priya", 2],
      ["tram", "dusk", "missed this one", "Theo", 0],
      ["sea", "day", "first beach day", "Maya", 0],
      ["houses", "night", "walking home", "Priya", 0],
    ],
    added: [],
  },
  {
    name: "Porto", country: "Portugal", at: [-8.61, 41.15], when: "September 2025", stamp: "SEP 2025",
    bg: "#a8452e", cover: "#7f301d", paper: "#fde3d3", tape: "#63c1b4",
    note: "We finally found the bags. They had a nicer trip than us.",
    side: "the bridge, obviously", ticket: ["Campanhã", "Coach 21", "Three hours, two naps"],
    photos: [
      ["houses", "day", "Ribeira", "Maya", 0],
      ["sea", "dusk", "river at six", "Theo", 2],
      ["tram", "day", "the old tram", "Sam", 0],
      ["tarts", "day", "research", "Sam", 0],
      ["houses", "dusk", "from the bridge", "Priya", 0],
      ["houses", "night", "last night", "Priya", 1],
      ["window", "day", "train up from Lisbon", "Theo", 0],
      ["sea", "day", "Foz, windy", "Maya", 3],
    ],
    added: [],
  },
  {
    name: "Tokyo", country: "Japan", at: [139.69, 35.69], when: "April 2026", stamp: "APR 2026",
    bg: "#1f4fa3", cover: "#163a7a", paper: "#dbe7fb", tape: "#ff8fa3",
    note: "Got lost in Shinjuku station for 40 minutes. Saw daylight eventually.",
    side: "jet lag breakfast, 4am", ticket: ["HND", "Row 38", "Landed at sunrise"],
    photos: [
      ["bowl", "dawn", "4am ramen", "Theo", 0],
      ["houses", "night", "Shinjuku", "Maya", 0],
      ["lanterns", "night", "tiny bar, six seats", "Priya", 2],
      ["window", "dawn", "landing", "Sam", 0],
      ["houses", "day", "Yanaka", "Priya", 0],
      ["lanterns", "dusk", "Omoide Yokocho", "Theo", 3],
      ["bowl", "day", "lunch under the tracks", "Maya", 0],
      ["houses", "dusk", "from the 45th floor", "Sam", 0],
    ],
    added: [],
  },
  {
    name: "Osaka", country: "Japan", at: [135.5, 34.69], when: "April 2026", stamp: "APR 2026",
    bg: "#7a2f8f", cover: "#5a1f6d", paper: "#f3dcf5", tape: "#ffd166",
    note: "We came for one dinner and stayed for five.",
    side: "Sam burned his tongue. twice.", ticket: ["Shin-Osaka", "Car 7", "Snacks gone by Nagoya"],
    photos: [
      ["lanterns", "night", "Dotonbori", "Sam", 3],
      ["bowl", "day", "udon break", "Maya", 0],
      ["houses", "dusk", "view from the hostel", "Priya", 0],
      ["lanterns", "dusk", "just before the rain", "Theo", 0],
      ["bowl", "dusk", "second dinner", "Sam", 0],
      ["window", "night", "last train back", "Maya", 0],
      ["houses", "night", "walk to the hostel", "Priya", 2],
      ["bowl", "night", "fifth dinner", "Sam", 0],
    ],
    added: [],
  },
  {
    name: "Kyoto", country: "Japan", at: [135.77, 35.01], when: "April 2026", stamp: "APR 2026",
    bg: "#b3263c", cover: "#8e1a31", paper: "#fbd9d6", tape: "#ffd166",
    note: "We walked 31,000 steps and Theo complained for 30,000 of them.",
    side: "last train. we made it. barely.", ticket: ["KIX", "Seats 41 A to D", "Nobody slept"],
    photos: [
      ["torii", "dawn", "6am, no one else here", "Maya", 0],
      ["bowl", "day", "ramen no. 4", "Theo", 0],
      ["lanterns", "night", "Pontocho alley", "Priya", 2],
      ["peaks", "dusk", "top of Daimonji", "Sam", 3],
      ["torii", "dusk", "one more gate", "Priya", 1],
      ["window", "day", "Shinkansen nap", "Maya", 0],
      ["lanterns", "dusk", "found the good place", "Sam", 0],
      ["bowl", "night", "ramen no. 7", "Theo", 0],
    ],
    added: [],
  },
];
