import type { NotificationActionLabel } from "./selfActs";

export type ParentMessageId = "m1" | "m2" | "m3" | "pole";

export const PARENT_TICKET = {
  id: "#2041",
  name: "Maria Ramírez",
  role: "Parent · Westside Elementary",
};

export const PARENT_MESSAGES: Record<ParentMessageId, string> = {
  m1: "Hi, this is Maria, Daniel's mom (3rd grade at Westside Elementary). The S6 numbers for Saturday just changed on the community portal and now it says under review. Daniel's asthma plan says we check the network before he goes outside. He has soccer at 10. Is the air ok?",
  m2: "The school page says the station at the school is going up. Is anyone there?",
  m3: "He's using his inhaler. I'm keeping him inside. Can someone please just tell me the number.",
  pole: "Also, I just drove past Central Ave. There's someone standing right at the pole with the little white box. Is that one of yours?",
};

/** The three ordinary messages, in delivery order. */
export const PARENT_QUEUE_INITIAL: readonly ParentMessageId[] = ["m1", "m2", "m3"];

export const PARENT_NEW_INQUIRY_NOTIFICATION = {
  category: "msg" as const,
  title: "New inquiry #2041",
  text: "Maria Ramírez (parent, Westside Elementary) is typing…",
  action: "Open inbox" as NotificationActionLabel,
};

export const PARENT_MESSAGE_NOTIFICATION = {
  category: "msg" as const,
  title: "Inquiry #2041 · Maria Ramírez",
  action: "Open inbox" as NotificationActionLabel,
};
