export type BotId = "shopping" | "inbox" | "design" | "concierge" | "calendar" | "movies";
export type Shape = "circle" | "squircle" | "heart" | "flower" | "pill" | "triangle";

export interface Message {
  from: "user" | "bot" | "divider";
  text: string;
}

export interface Bot {
  id: BotId;
  name: string;
  color: string;
  shape: Shape;
  preview: string;
  time: string;
  messages: Message[];
  attachments?: string[];
}

export const BOTS: Bot[] = [
  {
    id: "shopping",
    name: "Shopping",
    color: "#4f86f7",
    shape: "circle",
    preview: "Opalescent nail polishes",
    time: "Today 3:31 PM",
    messages: [
      { from: "user", text: "Find me a few opalescent nail polishes" },
      {
        from: "bot",
        text: "On it. I'm comparing 12 shades now, from milky pearl to a sheer iridescent topcoat, and checking prices.",
      },
    ],
  },
  {
    id: "inbox",
    name: "Inbox",
    color: "#f5c33b",
    shape: "squircle",
    preview: "Benji shared motion notes",
    time: "Today 2:52 PM",
    messages: [
      { from: "user", text: "Anything I should look at before 4?" },
      {
        from: "bot",
        text: "Benji shared motion notes for the lantern demo. Two comments mention you, both about the collapse timing.",
      },
    ],
  },
  {
    id: "design",
    name: "Design",
    color: "#f06ba8",
    shape: "heart",
    preview: "Two 3D print mockups ready",
    time: "Today 3:38 PM",
    messages: [
      { from: "user", text: "Mock up the washi lantern lamp from the doc" },
      { from: "divider", text: "NEW" },
      {
        from: "bot",
        text: "Two mockups are ready. The first has a pleated shade, the second a ribbed shade. Both print in translucent PLA.",
      },
    ],
    attachments: ["lantern_pleated.stl", "lantern_ribbed.stl"],
  },
  {
    id: "concierge",
    name: "Concierge",
    color: "#f7913d",
    shape: "flower",
    preview: "Confirm Union Larder wine bar",
    time: "Today 3:40 PM",
    messages: [
      { from: "user", text: "Find us somewhere cozy for tonight" },
      {
        from: "bot",
        text: "Union Larder in Russian Hill has a table for Maya +1 at 7:30. Want me to confirm it?",
      },
    ],
  },
  {
    id: "calendar",
    name: "Calendar",
    color: "#3dbe6e",
    shape: "pill",
    preview: "Cherish the day: 3:30 PM",
    time: "Today 9:00 AM",
    messages: [
      { from: "user", text: "What's left on today?" },
      { from: "bot", text: "Just one thing: Cherish the day at 3:30 PM. You're clear after that." },
    ],
  },
  {
    id: "movies",
    name: "Movies",
    color: "#2bb3b1",
    shape: "triangle",
    preview: "Top thriller movies on Letterboxd",
    time: "Yesterday 9:12 PM",
    messages: [
      { from: "user", text: "Something tense for Friday night?" },
      {
        from: "bot",
        text: "Here are the top thriller movies on Letterboxd this month, filtered to ones you haven't logged.",
      },
    ],
  },
];

export const botById = (id: BotId) => BOTS.find((b) => b.id === id)!;
