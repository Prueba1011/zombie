# Design Document

## Overview

Field-chat turns the empty `Chat_Mount` of the Shell into Luis Ortega's chat: the Launcher, the Peek_Card and the Chat_Panel on every Page, the Typing_Queue with its 1100 ms + 40 ms per character delay, the five Beats that follow the camera, the Silence_Step that ends in `Luis_Gone`, the Takeover presentation, the Terminal_Lines of S-0001, the Trapped_Mode terminal after the Transfer, the live-reply client with its fallbacks, and the server route `POST /api/field-chat` that asks the model for Luis's reply.

It is logic-plus-rendering on top of seams that console-foundation, haunt-engine and site-camera already expose, and it adds none of its own to them beyond the small marked additions in "Decisions taken from BRIEF.md":

1. **Action_Dispatcher.** Field-chat registers an `EventSpec` and a `BaseHandler` for `chatSend` (overwriting console-foundation's placeholder `EventSpec`). The dispatcher's step 3 writes the AST Event through haunt-engine's Record_Door, so Tension, the Self_Act and `advance()` follow with no code here (Requirement 6.7). The post-Transfer guard refuses `chatSend`, so the trapped terminal's Reply never goes through `dispatch`.
2. **Timer_Scheduler.** Every timer is created through the shared instance and its `registerTimerEffect` registry (`src/lib/engine/timerScheduler.ts`). The scheduler persists only `{ name, startedAtMs, durationMs }`. Field-chat re-derives every chat timer from its own persisted state at boot instead of using the scheduler's remaining-time catch-up, because Requirement 25.4 asks for full durations after a reload.
3. **Store.** One persisted slice, `StoreState.fieldChat`, plus the three fields other specs pre-declared for it: `luisGone` (haunt-engine), `beatSignals` (site-camera) and, read-only, `cameraStage`, `firstVisitTime`, `takeoverTime` (site-camera) and `transferredSession` (haunt-engine).
4. **Haunt-engine's `registerTerminalLineSink(fn)`** receives S-0001's lines. **Site-camera's `subscribeStageReached(cb)`** tells the chat when the stage moves.
5. **Foundation primitives.** `store.batch`, the Chat_Mount container, the typing-guard convention and the foundation's function that completes runbook step 5. The chat never calls `logEvent` or `notify`: the AST row comes from the dispatcher and the chat raises no Notification (Requirements 3.8, 17.6).

Everything the Visitor reads comes from `src/story/fieldchat/`; this document names the files and the requirement that defines each string and does not repeat the strings.

Two platform facts ground the route. A Next.js Route Handler declares its runtime and maximum duration by exporting `runtime` and `maxDuration` constants from the route file ([Route Segment Config](https://nextjs.org/docs/app/api-reference/file-conventions/route-segment-config)), and handlers are not cached by default except `GET` opted in ([Route Handlers](https://nextjs.org/docs/app/getting-started/route-handlers)); the route only exports POST-family handlers, so nothing is cached, and it still sets `Cache-Control: no-store` explicitly (Requirement 21.12). For the model call, Azure's reasoning-capable chat models take `max_completion_tokens` instead of `max_tokens` ([Work with chat completion models](https://learn.microsoft.com/en-us/azure/foundry/openai/how-to/chatgpt)), and JSON mode (`response_format: { type: "json_object" }`) returns a valid JSON object when the conversation asks for JSON ([JSON mode](https://learn.microsoft.com/en-us/azure/foundry/openai/how-to/json-mode)); the Role_Prompt already asks for "a JSON object", which JSON mode needs. The request body is therefore exactly the one BRIEF section 8 gives.

For the tests, `next dev` writes to `.next/dev` so a production build can coexist with it, but two `next dev` processes on one project directory are blocked by a lock ([next CLI](https://nextjs.org/docs/app/api-reference/cli/next)). The route tests therefore run against `next start` instances of one production build, started through Playwright's `webServer` option ([Playwright web server](https://playwright.dev/docs/test-webserver)). See "Testing Strategy".

## Architecture

```mermaid
graph TD
    subgraph Shell ["Shell (console-foundation)"]
        TopBtn["Top_Bar 'Field chat' button"]
        CM["#chat-mount (Chat_Mount)"]
    end
    TopBtn -->|"openChat()"| OPEN["openChat.ts: open / close / toggle"]

    subgraph UI ["src/ui/chat (portal into #chat-mount)"]
        HOST["FieldChatHost (always mounted)"]
        LAUNCH["ChatLauncher + Unread_Badge"]
        PEEK["ChatPeekCard"]
        PANEL["ChatPanel: Header, Log, Composer"]
    end
    CM --> HOST
    HOST --> LAUNCH
    HOST --> PEEK
    HOST --> PANEL
    LAUNCH --> OPEN
    PEEK --> OPEN

    subgraph Logic ["src/lib/fieldchat"]
        REC["reconcile(): level-triggered, idempotent"]
        Q["queue.ts: Typing_Queue, pump, typing timer"]
        B["beats.ts: release, Beat_End hooks, Phase"]
        S["silence.ts: Silence_Step, end of dialogue"]
        T["takeover.ts: Takeover, answers"]
        TR["trapped.ts: Trapped_Mode flush, Reply"]
        SINK["terminalSink.ts: giveTerminalLine"]
        LC["liveClient.ts: request, 20 s timeout, pending list"]
        FB["fallback.ts: chooseFallback"]
        CS["chatSend.ts: EventSpec + BaseHandler"]
    end
    REC --> Q
    REC --> B
    REC --> S
    REC --> T
    REC --> TR
    CS --> LC
    LC --> FB
    LC --> Q
    SINK --> Q
    PANEL -->|"Send"| DISPATCH["dispatch(chatSend, { text })"]
    PANEL -->|"Reply (Trapped_Mode)"| TR
    DISPATCH --> GUARD{"transfer guard"}
    GUARD -->|allowed| DOOR["record(AST, WV-03) - haunt-engine"]
    DOOR --> CS
    CS -->|"completeRunbookStep5()"| FOUND["console-foundation"]

    subgraph Stores ["Store (persisted)"]
        SLICE[("fieldChat slice")]
        LG[("luisGone, beatSignals")]
        CAMF[("cameraStage, firstVisitTime, takeoverTime")]
        TRF[("transferredSession")]
    end
    Logic <--> SLICE
    S -->|writes| LG
    B -->|writes walk, who| LG
    CAMF -->|"store subscription + subscribeStageReached"| REC
    TRF --> REC
    HE["haunt-engine S0001_Voice"] -->|"registerTerminalLineSink"| SINK

    subgraph TS ["Timer_Scheduler (shared)"]
        T1["chat-hello 1.5 s"]
        T2["chat-line-typing"]
        T3["chat-dark 6 s"]
        T4["chat-silence 7 s"]
        T5["chat-silence-typing 6 s"]
        T6["chat-takeover-second-line 2.5 s"]
        T7["chat-takeover-answer 2.5 s"]
        T8["chat-reply-timeout 20 s"]
    end
    REC -->|derives| TS
    TS -->|effects| Logic

    subgraph Server ["Server (only server code in the app)"]
        ROUTE["src/app/api/field-chat/route.ts"]
        RL["rate limiter (memory)"]
        PROMPT["assets/prompts/luis-role.md (read once)"]
    end
    LC -->|"POST /api/field-chat"| ROUTE
    ROUTE --> RL
    ROUTE --> PROMPT
    ROUTE -->|"POST {MODEL_URL}/openai/v1/chat/completions"| AZ[("Azure OpenAI")]
```

### Data flow in one sentence

Everything that changes the story is a change to persisted state (`fieldChat`, `cameraStage`, `takeoverTime`, `transferredSession`) or the end of a named timer. A single idempotent function, `reconcile()`, runs after each of them, reads the whole state, applies at most the transitions that state calls for, and then makes the set of pending chat timers equal to the set the state calls for. This is what makes reloads, skipped camera stages and a Takeover in the middle of a typing line all behave without a special case for each.

## Components and Interfaces

### Module layout

```
src/
  lib/fieldchat/
    index.ts           # initFieldChat(deps): registers handlers, effects, sink, opener, watchers; bootFieldChat(): reload handling
    storeSlice.ts      # declaration-merging: StoreState.fieldChat
    types.ts           # BeatId, Phase, QueuedLine, ChatMessage, FieldChatState
    selectors.ts       # phaseOf, typingActive, silentWindowOpen, chatMode, peekModel, statusLine
    clock.ts           # nowMs() from the Timer_Scheduler, formatHHMM(ms)
    queue.ts           # enqueue, typingDelayMs, pump, the "chat-line-typing" effect
    beats.ts           # releaseDueBeats, Beat_End hooks, Beat_Signals
    silence.ts         # Silence_Step transitions, endDialogue (Requirement 13.3)
    takeover.ts        # enterTakeover, answers, the "chat-takeover-*" effects
    trapped.ts         # enterTrapped (flush), trappedReply
    terminalSink.ts    # giveTerminalLine, registered with haunt-engine
    reconcile.ts       # reconcile(), derived timers, chat timer table
    liveClient.ts      # buildReplyRequest, sendReply, pending list, "chat-reply-timeout"
    fallback.ts        # chooseFallback (pure)
    facts.ts           # buildFacts (pure over a state snapshot)
    chatSend.ts        # chatSend EventSpec and BaseHandler
    openChat.ts        # openChat, closeChat, toggleChat, registerChatOpener
  ui/chat/
    FieldChatHost.tsx  # portal into #chat-mount, mounts the three parts, owns focus rules
    ChatLauncher.tsx   # pill, avatar, label, Unread_Badge
    ChatPeekCard.tsx
    ChatPanel.tsx      # dialog shell, 3 px bar, Close
    ChatHeader.tsx     # avatar, name, status line
    ChatLog.tsx        # live region, messages, Intro_Line
    ChatComposer.tsx   # one component, three modes (normal, takeover, trapped)
    chat.module.css
  app/api/field-chat/
    route.ts           # the only server code
  story/fieldchat/
    copy.ts            # Requirements 2, 4, 15.2, 17.2, 26: every widget string
    beats.ts           # Requirement 11: the five Beats, in Beat_Order
    fallbacks.ts       # Requirement 19: rules, keywords, reply strings
    takeover.ts        # Requirements 15.4, 15.6, 20.4, 20.5: Takeover_Lines and answers
    facts.ts           # Requirement 14: place, analyst, inlet_check, camera_now by stage
    timings.ts         # Requirement 1.5, 9.3, 18.5: every duration
tests/
  fieldchat/           # browser scenarios
  field-chat-route/    # HTTP tests
  support/             # fixtures (extended), route-servers.mjs, model stub
```

`src/story/fieldchat/*` hold only literals and numbers. `src/lib/fieldchat` and `src/ui/chat` import from them and never inline a copy string. The only code outside these folders that this spec touches is `Console.tsx` (call `initFieldChat`/`bootFieldChat` and render `FieldChatHost`), `next.config.ts` (Requirement 21.13) and the shared test fixtures.

### Types and the persisted slice

```ts
// src/lib/fieldchat/types.ts
export type BeatId = "hello" | "walk" | "who" | "panic" | "dark";
export const BEAT_ORDER: readonly BeatId[] = ["hello", "walk", "who", "panic", "dark"];
export type Phase = "driving" | "parked" | "walking" | "at_van" | "hiding";
export type LineSource = "beat" | "live" | "fallback" | "terminal";
export type ChatMode = "normal" | "takeover" | "trapped";

export interface QueuedLine {
  id: number;
  text: string;
  source: LineSource;
  beat?: BeatId;          // set when source is "beat"
  lastOfBeat?: boolean;   // the line whose appearance is the Beat_End
}

export type ChatSender = "visitor" | "luis" | "trapped";
export interface ChatMessage {
  id: number;
  sender: ChatSender;     // decides side and bubble (Requirement 5.3-5.5, 17.5)
  name: string;           // "You", "Luis Ortega" or "Assistant (S-0013)"
  time: string;           // "HH:MM", frozen when the message appears (Requirement 5.2)
  text: string;           // rendered as plain text (Requirement 5.7)
}

export type SilenceStep = "idle" | "waiting" | "typing" | "done";

export interface FieldChatState {
  open: boolean;                              // Requirement 25.8
  unread: number;                             // Requirement 8.6
  nextId: number;
  log: ChatMessage[];                         // the Intro_Line is a constant of the view, not an entry
  queue: QueuedLine[];                        // Typing_Queue, head = line being typed (Requirement 9.1)
  beats: {
    released: Partial<Record<BeatId, number>>; // time of release; presence = released; feeds Phase (Requirement 14.1)
    ended: Partial<Record<BeatId, number>>;    // Beat_End times
    dialogueEnded: boolean;                    // Requirement 13.3: no further Beat
  };
  silence: SilenceStep;                       // Silence_Step progress (Requirement 12)
  luisGoneAt: number | null;                  // the time that luisGone (boolean) cannot carry
  takeover: {
    introduced: boolean;                      // "I did it." is in the log
    secondLineAdded: boolean;                 // "Check the sensors." is in the log
    visitorMessages: number;                  // texts sent after the Takeover_Time
    pendingAnswers: Array<{ ordinal: number; dueAt: number }>;
  };
  trapped: { flushed: boolean };              // the one-time flush of Requirement 17.3-17.4 has run
}

// src/lib/fieldchat/storeSlice.ts
declare module "@/lib/state/store" {
  interface StoreState { fieldChat: FieldChatState }
}
```

Defaults: `open: false`, `unread: 0`, `nextId: 1`, empty `log`/`queue`, nothing released or ended, `silence: "idle"`, `luisGoneAt: null`, `takeover` all false/0/`[]`, `trapped.flushed: false`. `?fresh` therefore gives Requirement 1.9 for free (the foundation resets the whole Store). Nothing in the slice is derived data: the Typing_Indicator, the Phase, the Silent_Window, the mode and the Peek_Card model are pure functions in `selectors.ts`.

```ts
// src/lib/fieldchat/selectors.ts
export function phaseOf(s: StoreState): Phase;            // Requirement 14.1, from beats.released
export function typingActive(s: StoreState): boolean;     // queue.length > 0 || silence === "typing"  (Requirements 9.2, 9.5, 12.5, 12.8)
export function silentWindowOpen(s: StoreState): boolean; // beats.ended.dark != null && takeoverTime === null && !transferredSession.active
export function chatMode(s: StoreState): ChatMode;        // trapped if transferredSession.active, else takeover if takeoverTime !== null, else normal
export function statusLine(s: StoreState): { text: string; dot: "green" | "red" | "none" }; // Requirements 4.3, 4.4, 15.2, 15.3, 17.2
export function peekModel(s: StoreState): null | { nameLine: string; text: string }; // Requirement 7
```

`statusLine` returns, by mode and `typingActive`: normal idle and normal typing (Requirement 4.3-4.4), takeover idle "Terminal WV-03 · session S-0001" with a red dot, takeover typing the label "Terminal WV-03" followed by the typing text (Requirement 15.3, decision 14), trapped "Terminal WV-03 · session S-0013" (Requirement 17.2). The strings are in `copy.ts`.

`peekModel` returns `null` while the panel is open, or while `unread === 0` and the indicator is off; otherwise `typing…` (or the Takeover label form) takes priority over the text of the latest non-visitor line, and the name line is always `Luis Ortega · HH:MM` (Requirement 7.3, 7.4, 7.8).

### Clock

```ts
// src/lib/fieldchat/clock.ts
export const nowMs = (): number => scheduler.now();   // Requirement 1.4
export function formatHHMM(ms: number): string;       // visitor-local 24-hour "HH:MM" from new Date(ms)
```

Every time stored or compared by this spec (`beats.released`, `beats.ended`, `luisGoneAt`, message times, `dueAt`) comes from `nowMs()`, which reads `Date.now()` through the scheduler, so a Playwright controlled clock drives it. Message times show the Visitor's real local time of day (Requirement 5.2).

### Typing_Queue (`queue.ts`)

```ts
export function typingDelayMs(text: string): number {
  return 1100 + 40 * Array.from(text).length;          // Requirements 9.3, 9.8; code points (decision 4)
}

export function enqueue(lines: Array<Omit<QueuedLine, "id">>): void; // appends in order, assigns ids (Requirement 9.7)

export function pump(): void;                           // ensures "chat-line-typing" matches the head of the queue
```

`pump` is called only from `reconcile`. If the queue is empty and `chat-line-typing` is pending it cancels it. If the queue has a head and no timer is pending it starts `chat-line-typing` with `typingDelayMs(head.text)` and remembers `typingHeadId` (module variable, not persisted). If a timer is pending for a different head (a Beat line removed by the end of the dialogue) it restarts for the new head. The registered effect:

```ts
registerTimerEffect("chat-line-typing", () => {
  store.batch(() => {
    const [head, ...rest] = store.getState().fieldChat.queue;
    if (!head) return;
    appendLuisMessage(head.text);               // log push + unread (+1 if closed) in one update; Requirement 9.4
    store.update((d) => { d.fieldChat.queue = rest; });  // removed in the same batch as the append: no duplicate after a reload (Requirement 25.3)
    if (head.lastOfBeat) onBeatEnd(head.beat!); // Requirement 10.11, 12.1, 12.2, 12.4
  });
  reconcile();                                   // starts the next line with no extra pause (Requirement 9.4)
});
```

The append and the removal share one batch, so a persisted state never holds a line both in the log and in the queue. `appendLuisMessage(text, name = "Luis Ortega")` pushes `{ sender: "luis" }`, freezes the time with `formatHHMM(nowMs())` and adds 1 to `unread` only when `open` is false (Requirement 8.1, 8.3). The Visitor's own messages and the Trapped_Mode replies never add to `unread` (Requirement 8.4).

### Beats and Phase (`beats.ts`)

```ts
export function releaseDueBeats(): void;     // loops BEAT_ORDER, releases every Beat whose condition holds (Requirement 10.3-10.10)
export function onBeatEnd(beat: BeatId): void; // records beats.ended[beat], then the Beat-specific signal or timer (Requirement 12)
```

Release conditions, evaluated in `BEAT_ORDER` and stopping at the first Beat that is neither released nor due, so a Beat is never released before an earlier one (Requirement 10.4):

| Beat | Condition | Source |
|---|---|---|
| `hello` | the timer `chat-hello` has ended | Requirement 10.5-10.6 |
| `walk` | `cameraStage >= 1` and `hello` released | Requirement 10.8 |
| `who` | `cameraStage >= 2` and `walk` released | Requirement 10.9 |
| `panic` | `cameraStage >= 4` and `who` released | Requirement 10.10 |
| `dark` | the timer `chat-dark` has ended | Requirement 10.12 |

`hello` and `dark` are released by their timer effects, which call `releaseBeat(id)` directly. The loop releases `walk`, `who` and `panic` in one pass when the camera has skipped stages, which queues them in order. A release appends the Beat's lines to the Typing_Queue (`source: "beat"`, `lastOfBeat` on the last line), sets `beats.released[id]`, and writes no Event and no Notification (Requirement 10.14). No Beat is released once `beats.dialogueEnded` is true or once the Takeover or Transfer has begun.

`onBeatEnd` stores `beats.ended[beat] = nowMs()` and then:

- `walk`: if `beatSignals.walk === null`, set it to that time (Requirement 12.1, 12.3).
- `who`: if `beatSignals.who === null`, set it (Requirement 12.2, 12.3).
- `panic`: nothing further; `reconcile` derives the 6 s timer `chat-dark` from `ended.panic` and `!released.dark` (Requirement 10.11).
- `dark`: `silence = "waiting"` (Requirement 12.4).
- `hello`: nothing further; the Phase changes because `ended.hello` exists.

Site-camera's `watchOnce` already ignores a second Beat_Signal, and the `null` check here keeps the first value on the field-chat side too (Requirement 12.3).

`phaseOf`: `hiding` if `released.panic`, else `at_van` if `released.who`, else `walking` if `released.walk`, else `parked` if `released.hello`, else `driving` (Requirement 14.1).

### Silence_Step and the end of the dialogue (`silence.ts`)

```ts
export function advanceSilence(effect: "chat-silence" | "chat-silence-typing"): void;
export function endDialogueIfStageFive(): void; // Requirement 13.3
```

- `chat-silence` ends: `silence = "typing"` (the indicator is on with no line, Requirement 12.5, 12.8).
- `chat-silence-typing` ends: `silence = "done"`, `store.luisGone = true` once, `fieldChat.luisGoneAt = nowMs()`, no line added (Requirement 12.6, 12.7).
- `endDialogueIfStageFive`: when `cameraStage >= 5 && !luisGone && !beats.dialogueEnded`, in one batch: remove every `source: "beat"` line from the queue, set `beats.dialogueEnded`, set `silence = "done"`, set `luisGone` and `luisGoneAt`. `reconcile` then cancels `chat-dark`, `chat-silence`, `chat-silence-typing` (derived timers no longer wanted) and `pump` restarts or cancels the line timer. Lines already in the log stay (Requirement 13.4), and queued Live_Replies and Fallback_Replies stay until the Takeover clears them (Requirement 13.7). Site-camera's `luisGone` watcher then sets `takeoverTime` (its Requirement 7.14).

### Takeover (`takeover.ts`)

`enterTakeover` runs once, in `reconcile`, the first time `takeoverTime !== null` is observed while `takeover.introduced` is false. In one batch and in this order (Requirement 15.11 before 15.4):

1. clear the Typing_Queue; cancel `chat-line-typing`; set `silence = "done"`;
2. `liveClient.dropAllPending()` (aborts every request, empties the pending list, cancels `chat-reply-timeout`); no Fallback_Reply is chosen for them;
3. append "I did it." to the log as a Luis message (unread +1 if closed), outside the queue; set `takeover.introduced`.

`chat-takeover-second-line` is derived: wanted while `introduced && !secondLineAdded`, 2.5 s. Its effect appends "Check the sensors." and sets `secondLineAdded` (Requirement 15.5-15.7). After a reload with `introduced && !secondLineAdded`, boot restarts it with its full 2.5 s (Requirement 25.4). The two lines carry no typing indicator because they never enter the queue.

**Answers to Visitor messages after the Takeover (Requirement 20.2-20.8).** `chatSend`'s handler calls `registerTakeoverMessage()`: it increments `takeover.visitorMessages`, and pushes `{ ordinal, dueAt: nowMs() + 2500 }` onto `pendingAnswers`. There is one scheduler timer, `chat-takeover-answer`, armed for the earliest `dueAt`. Its effect appends the answer for every entry that is due: `"He can't answer you."` when `ordinal === 1`, otherwise `"…"` (Requirement 20.4-20.6), removes those entries, and `reconcile` re-arms the timer for the next remaining entry. A single timer with a due list keeps the name fixed (Requirement 1.5) while still giving each text its own 2.5 s. Answers are Luis messages outside the queue, without an indicator (Requirement 20.7). At the Transfer the list is emptied and the timer cancelled (Requirement 20.8).

### Terminal lines (`terminalSink.ts`)

```ts
export function giveTerminalLine(text: string): void;   // registered with haunt-engine's registerTerminalLineSink
```

- Transfer already started: append `{ source: "terminal" }` to the queue without starting a timer (the flush in `trapped.ts` appends it, preserving order with lines that were already waiting). If the flush already ran, append to the log directly.
- Else if `takeoverTime !== null`: enqueue as `source: "terminal"`; it types with its Typing_Delay and is signed "Luis Ortega" (Requirement 16.2, 16.4, 16.6).
- Else: discard (Requirement 16.3).

The reload line arrives through the same function after the Console has loaded (Requirement 16.6). The chat gives no Terminal_Line of its own (Requirement 16.8).

### Trapped_Mode (`trapped.ts`)

`enterTrapped` runs once from `reconcile` when `transferredSession.active` is observed and `trapped.flushed` is false. In one batch (Requirements 17.3, 17.4, 17.12, 20.8):

1. remove every queued Beat, Live and Fallback line; keep terminal lines in order;
2. `liveClient.dropAllPending()`; `pendingAnswers = []`; `silence = "done"` if it was `waiting` or `typing`;
3. append every remaining queued terminal line to the log at once, in order, each with unread +1 when the panel is closed (Requirement 8.5); empty the queue;
4. set `trapped.flushed = true`.

`reconcile` cancels every `chat-*` timer, so a pending `chat-takeover-second-line` never fires and "Check the sensors." never appears (Requirement 17.12), and it starts none (Requirement 17.7). After a reload the slice has `flushed: true`, so a Console loaded after the Transfer starts no timer and adds no line (Requirement 17.9).

```ts
export function trappedReply(text: string): void;   // Requirement 17.5-17.6
```

`trappedReply` appends `{ sender: "trapped", name: "Assistant (S-0013)", text }` to the log and nothing else: it does not dispatch, does not record, does not call `logEvent` or `notify`, does not complete a runbook step, does not call the route and creates no timer. The haunt-engine guard never sees it because it is not a dispatched action (Requirement 17.6; haunt-engine Requirement 31.5).

### Live replies (`liveClient.ts`, `facts.ts`, `fallback.ts`)

```ts
export interface ChatFacts {
  phase: Phase;
  place: string;
  camera_now: string;
  analyst: string;
  inlet_check: string;
  already_typed: string[];
}
export interface ReplyRequest { question: string; facts: ChatFacts; recent_chat: string[] }

export function buildFacts(s: StoreState): ChatFacts;                      // Requirement 14.2-14.7
export function buildRecentChat(log: ChatMessage[]): string[];             // last 6, "Name: text" (Requirement 14.8-14.9)
export function startLiveReply(question: string, recentBefore: ChatMessage[]): void;
export function dropAllPending(): void;
```

`buildFacts` reads `phaseOf`, the constants of `facts.ts`, `camera_now` from the table by `cameraStage` (stages 2 and 3 share one entry) and `already_typed` from the last 8 log entries whose `sender` is `luis`. `buildRecentChat` takes the last 6 entries of the log as it was **before** the Visitor's message of the request was appended and formats each as `` `${name}: ${text}` ``. Both return fewer items when fewer exist.

```ts
interface PendingRequest { id: number; controller: AbortController; deadline: number; question: string }
const pending = new Map<number, PendingRequest>();   // module scope, never persisted (Requirement 18.9)
```

`startLiveReply`:

1. builds the `ReplyRequest` from a snapshot taken now (so `camera_now` and `phase` are those of the moment of the request);
2. creates the `PendingRequest` with `deadline = nowMs() + 20000`, arms `chat-reply-timeout` for the earliest deadline;
3. `fetch("/api/field-chat", { method: "POST", headers: { "content-type": "application/json" }, body, signal })` (Requirement 18.1-18.2);
4. on a 200 whose JSON body has a `reply` that is a non-empty string after trimming: `onReply(id, text)`; on any other outcome (network error, non-200 including 429, bad body): `onFailure(id)` (Requirement 18.4, 23.8).

```ts
function resolveOrDrop(id: number, produce: () => string): void; // shared tail of onReply / onFailure
```

Both outcomes first check that the request is still in `pending` (a request dropped at the Takeover, the Transfer or a timeout has been removed) and then delete it. If `transferredSession.active`, `takeoverTime !== null` or `silentWindowOpen`, the result is discarded: no line, no Fallback_Reply (Requirement 18.6, 18.7, 15.11, decision 11). Otherwise a Live_Reply is enqueued as `source: "live"`, and a failure enqueues `chooseFallback(question, phaseOf(now))` as `source: "fallback"` (Requirement 19.12-19.13). The effect of `chat-reply-timeout` aborts and fails every pending request whose `deadline <= nowMs()` through `onFailure`, then re-arms for the next deadline (Requirement 18.5).

```ts
// src/lib/fieldchat/fallback.ts, pure
export function chooseFallback(text: string, phase: Phase): string;
```

`fallbacks.ts` is an ordered list of rules `{ phases?: Phase[]; keywords?: string[]; reply: string }` taken from Requirement 19 criteria 3 to 10. `chooseFallback` returns the reply of the first rule whose phase list (if any) contains `phase` and whose keywords (if any) match. A keyword matches when it is delimited on both sides by a non-letter, non-digit, non-underscore character or the string boundary, compared case-insensitively (`\p{L}\p{N}_` with the `iu` flags, keywords escaped), so "Release" matches `release` and "released" does not (Requirement 19.2, 28.1). Requirement 19.11 needs no code here: after the Takeover and in the Silent_Window no request is sent, so `chooseFallback` is never asked (Requirement 20.1-20.2).

### `chatSend` (`chatSend.ts`)

```ts
export const chatSendEventSpec: EventSpec = {
  describe: () => ({ code: "AST", station: "WV-03", value: "", ref: "" }),
};

export const chatSendHandler: BaseHandler = ({ payload }) => {
  const text = String(payload.text ?? "").trim();
  if (!text) return;                                   // the Composer already filters; defensive only
  store.batch(() => {
    const before = store.getState().fieldChat.log;     // recent_chat excludes the new message
    appendVisitorMessage(text);                        // Requirement 6.6
    completeRunbookStep5();                            // Requirement 6.8
    const s = store.getState();
    if (s.takeoverTime !== null) registerTakeoverMessage();   // Requirement 20.2-20.5
    else if (!silentWindowOpen(s)) startLiveReply(text, before); // Requirement 18.1, 20.1
  });
};
```

The EventSpec and handler are registered once from `initFieldChat`. The dispatcher has already written the AST Event through the door before the handler runs (console-foundation dispatch step 3), and `record()` has already counted Tension and called `advance()`. Camera timers are not touched (Requirement 6.11).

The Composer calls `dispatch("chatSend", { text })` only when the trimmed text is non-empty and the mode is not `trapped`; it clears its field and keeps focus after `dispatch` returns. It does not call the foundation's `markTyping`: the Composer is not a field of the current Page, so Page re-renders are never deferred because of it and the chat is never part of a deferred render (decision 26).

### Opening and closing (`openChat.ts`)

```ts
export function openChat(): void;    // open = true, unread = 0; idempotent when already open (Requirement 3.2, 3.3, 3.5)
export function closeChat(): void;   // open = false
export function toggleChat(): void;  // Launcher (Requirement 2.3, 2.4)
export function registerChatOpener(fn: () => void): void; // marked addition, see decision 7
```

None of them records an Event or touches Tension (Requirements 2.8, 3.8). Focus is handled in the view: when `open` goes from false to true the Host moves focus to the Composer text field after the panel renders and scrolls the log to its last message (Requirement 3.4, 3.6, 25.11); when the Close button closes the panel focus goes to the Launcher (Requirement 3.7). Closing with the Launcher keeps focus on the Launcher, where it already is.

### `reconcile` and the boot (`reconcile.ts`, `index.ts`)

```ts
export function reconcile(): void;   // re-entrancy-safe, idempotent, runs inside store.batch
```

```ts
function step(): void {
  const s = store.getState();
  if (s.transferredSession.active) { enterTrappedOnce(); ensureTimers({}); return; }
  if (s.takeoverTime !== null)     { enterTakeoverOnce(); ensureTimers(takeoverTimers(s)); pump(); return; }
  endDialogueIfStageFive();
  releaseDueBeats();
  ensureTimers(beatTimers(store.getState()));
  pump();
}
```

`ensureTimers(wanted)` makes the set of pending `chat-*` timers equal `wanted`: it starts a wanted timer that is not pending (with its fixed duration), and cancels a pending chat timer that is not wanted. The timer table, with the state that wants each one:

| Timer | Wanted when | Duration | Effect |
|---|---|---|---|
| `chat-hello` | `firstVisitTime !== null` and `hello` not released and no dialogue end | 1.5 s | release `hello` |
| `chat-line-typing` | queue not empty (handled by `pump`) | `typingDelayMs(head)` | append head, Beat_End hooks |
| `chat-dark` | `ended.panic` and `dark` not released and no dialogue end | 6 s | release `dark` |
| `chat-silence` | `silence === "waiting"` | 7 s | `silence = "typing"` |
| `chat-silence-typing` | `silence === "typing"` | 6 s | `luisGone`, `silence = "done"` |
| `chat-takeover-second-line` | `introduced && !secondLineAdded` | 2.5 s | add "Check the sensors." |
| `chat-takeover-answer` | `pendingAnswers` not empty | earliest `dueAt - now` | add due answers |
| `chat-reply-timeout` | pending requests exist | earliest `deadline - now` | fail due requests |

`chat-hello` is derived from `firstVisitTime`, so there is no fallback timer that starts the story: while `firstVisitTime` is `null` nothing is released (Requirement 10.7). The camera-side signals call `reconcile` too: `initFieldChat` subscribes `reconcile` to the Store and to `subscribeStageReached` (Requirement 10.13). Each timer effect mutates state in its own batch and then calls `reconcile`.

```ts
// src/lib/fieldchat/index.ts
export function initFieldChat(): void; // once, from Console.tsx boot, after initHauntEngine and initSiteCamera
export function bootFieldChat(): void; // once, before the Timer_Scheduler restores its persisted records
```

`initFieldChat` registers: the `chatSend` EventSpec and BaseHandler, the eight timer effects, `registerTerminalLineSink(giveTerminalLine)`, `registerChatOpener(openChat)`, the Store subscription and the stage-reached subscription. `bootFieldChat` removes every persisted `TimerRecord` whose name starts with `chat-` (so the scheduler's remaining-time catch-up never runs a chat effect early), empties `takeover.pendingAnswers` into fresh `dueAt = now + 2500` entries in ordinal order, clears `typingHeadId`, and calls `reconcile()`, which re-derives every timer with its full duration (Requirement 25.2, 25.4, 25.5). Pending replies are not persisted and so are dropped by the reload itself (Requirement 18.9). `bootFieldChat` adds no Notification and no log line (Requirement 25.9), and with `takeoverTime === null` adds nothing for S-0001 (Requirement 25.7). Because `reconcile` is idempotent, a Console loaded with `beatSignals` already set or a camera stage that already satisfies an unreleased Beat releases that Beat in order (Requirement 25.6).

### UI (`src/ui/chat`)

`FieldChatHost` is always mounted from `Console.tsx` and renders into `#chat-mount` with `createPortal`. In the DOM order of site-camera's design (`[PageRoot, ChatMount, CameraAlertHost, SharedModalHost]`), the chat is painted below the Camera_Alert and the Shared_Modal by order alone, with no `z-index` (Requirement 2.7). It reads the slice through selector hooks and re-renders independently of the Page, so a Page re-render never touches it and the Composer draft survives (Requirement 2.6, 4.9).

- **ChatLauncher.** A `<button>` pill: dark navy to indigo gradient, violet border and glow, avatar "LO" on an amber gradient, text "Field chat" and `Unread_Badge`. `aria-expanded` mirrors `open`, `aria-controls` points at the panel, the accessible name is "Field chat" (Requirements 2.1-2.5, 26.1, 26.2). At 820 px or less CSS hides the text and shows only the avatar and the badge. The glow pulse stops under `prefers-reduced-motion` (Requirement 26.6).
- **Unread_Badge.** A red `#ef4444` badge, rendered only while `unread > 0`, with `aria-label` such as "3 unread messages" (Requirement 8.2, 8.7).
- **ChatPeekCard.** A `<button>` above the Launcher, white with a violet border, uppercase violet name line and the text; rendered into the DOM only while `peekModel` is non-null (Requirement 7.9). Pressing it calls `openChat`. Its wrapper has `role="status"` so appearance is announced politely (Requirement 26.7).
- **ChatPanel.** Rendered only while `open` (Requirement 4.7, foundation 13.6). `role="dialog"`, `aria-modal="false"`, `aria-label="Field chat"` (Requirement 26.3); 410 px wide, at most `min(640px, 100vh - 150px)` tall, with the 3 px violet-to-cyan bar; at 820 px or less full width and `70vh` (Requirement 4.1, 4.8).
- **ChatHeader.** Avatar, "Luis Ortega", Close button and the status line with its dot; the dot is also expressed in the text (Requirement 27.9).
- **ChatLog.** The Intro_Line, then each message as "Name · HH:MM" and plain text (React text children, never HTML); the container is `role="log"` with `aria-live="polite"` (Requirement 26.4). Visitor and Trapped_Mode messages sit on the right in the blue gradient bubble, Luis and terminal lines on the left in gray (Requirement 5.3-5.5).
- **ChatComposer.** A `<form>` with an `<input type="text" maxLength={500}>` and a button. Enter submits the form, so Enter and the button share one path (Requirement 6.1). Placeholder "Message Luis" and button "Send" in normal and takeover modes, "Type the service session's reply" and "Reply" in trapped mode (Requirement 15.8, 17.2). Whitespace-only text does nothing (Requirement 6.2). In trapped mode the submit calls `trappedReply`; otherwise it calls `dispatch("chatSend", { text })` (Requirement 6.4, 6.10).

All motion uses the foundation's `--motion-scale` token (the opening animation of the panel, the entry animation of the Peek_Card, the Launcher glow), which is `0` under `prefers-reduced-motion` (Requirement 26.6). Interactive elements are native buttons and inputs, so the keyboard works and `:focus-visible` comes from `tokens.css` (Requirement 26.5).

### The route (`src/app/api/field-chat/route.ts`)

```ts
import { promises as fs } from "node:fs";
import path from "node:path";

export const runtime = "nodejs";      // Requirement 21.1
export const maxDuration = 30;        // Requirement 21.1

export async function POST(req: Request): Promise<Response>;
export async function GET(): Promise<Response>;      // 405, Allow: POST (Requirement 21.3)
export const PUT = GET, PATCH = GET, DELETE = GET, OPTIONS = GET, HEAD = GET;
```

Every response, including 405 and 429, passes through one `respond(status, body, extraHeaders)` helper that sets `Cache-Control: no-store` and `content-type: application/json` (Requirement 21.12). Order of checks inside `POST`:

1. **Count.** `rateLimit(clientKey(req))` where `clientKey` is the first entry of `x-forwarded-for`, trimmed, or `"unknown"` (Requirement 23.2, 23.3, 23.5). Over the limit: 429 with `Retry-After` and `{ "error": "rate_limited" }`, no further work (Requirement 23.6).
2. **Read and validate.** Read the body with a byte cap of 8192 (stop reading at 8193 bytes). Over the cap, not JSON, or failing the shape of Requirement 22.2: 400 `{ "error": "invalid_request" }` (Requirement 22.1-22.3).
3. **Configuration.** `MODEL_URL`, `MODEL_API_KEY`, `MODEL_NAME` read from `process.env` on each request; any missing or empty: 503 `{ "error": "not_configured" }`. `MODEL_URL` loses trailing slashes (Requirement 21.4, 22.5).
4. **Role_Prompt.** `rolePrompt ??= (await fs.readFile(path.join(process.cwd(), "assets/prompts/luis-role.md"))).toString("utf8")`, cached in a module variable once it has loaded; a read failure is not cached and answers 503 `not_configured` (Requirement 21.5, 22.6, decision 19).
5. **Provider call.** `fetch(`${base}/openai/v1/chat/completions`, { method: "POST", headers: { "api-key": key, "content-type": "application/json" }, body, signal: AbortSignal.timeout(15000) })` with `body = JSON.stringify({ model, messages: [{ role: "system", content: rolePrompt }, { role: "user", content: JSON.stringify({ question, facts, recent_chat }) }], response_format: { type: "json_object" }, max_completion_tokens: 2000 })` (Requirement 21.6-21.8, 22.4).
6. **Interpret.** A timeout (the `TimeoutError` of `AbortSignal.timeout`) answers 504 `{ "error": "timeout" }`; a network failure or a non-200 status answers 502 `{ "error": "unavailable" }`. For a 200, parse `choices[0].message.content` as JSON; if it is not an object with a `reply` string that is non-empty after `trim()`, answer 502 `unavailable` (Requirement 22.7-22.9). Otherwise answer 200 `{ "reply": reply.trim() }` and nothing else, so `reasoning` never leaves the server (Requirement 21.11, 22.10). No length limit and no content filter on the reply (Requirement 22.12).

Error bodies are fixed constants: no provider text, no key and no request text (Requirement 22.11). The only logging is `console.error("field-chat", kind, status)` (Requirement 24.7). `question` is trimmed before it is forwarded; `facts` is rebuilt from its six known keys; unknown top-level fields are ignored (decision 16).

**Rate limiter.** A module-level `Map<string, { count: number; resetAt: number }>`. A request with no live entry (none, or `resetAt <= now`) creates `{ count: 1, resetAt: now + 600000 }` (Requirement 23.7); otherwise `count` is incremented, and when `count > 30` the request is limited with `Retry-After = Math.ceil((resetAt - now) / 1000)`. Expired entries are swept whenever the map holds more than 500 entries. Counters are per address (Requirement 23.9) and per server instance (Requirement 23.4).

`next.config.ts` gains `outputFileTracingIncludes: { "/api/field-chat": ["./assets/prompts/luis-role.md"] }` (Requirement 21.13), replacing the empty object that console-foundation created. `.env.example` already lists the three variables and no real values; this spec reads no other variable, so it does not change (Requirement 24.4, 24.5). Only the route reads `MODEL_*` (Requirement 24.1).

## Data Models

The persisted slice and the selector functions above are the whole data model. Two supporting tables:

**Event written by this spec.** None directly. The AST row (station `WV-03`, empty value and reference) is written by the dispatcher through the Record_Door.

**Story data files** (exact strings live there, referenced by requirement):

| File | Content | Requirements |
|---|---|---|
| `copy.ts` | Intro_Line, status lines, placeholders and button labels per mode, avatar text, panel labels | 2, 4, 15.2, 15.3, 17.2, 26 |
| `beats.ts` | the five Beats in Beat_Order, each an array of lines | 11 |
| `fallbacks.ts` | the ordered rules with phases, keywords and replies | 19 |
| `takeover.ts` | "I did it.", "Check the sensors.", "He can't answer you.", "…" | 15.4, 15.6, 20.4, 20.5 |
| `facts.ts` | `place`, `analyst`, `inlet_check`, `camera_now` by stage | 14.3-14.6 |
| `timings.ts` | 1500, 6000, 7000, 6000, 2500, 20000, 1100, 40, 15000, 600000, 30 | 1.5, 9.3, 18.5, 21.10, 23.1 |

## Error Handling

| Condition | Handling |
|---|---|
| The route fails, answers non-200 (429 included) or returns a body with no non-empty `reply` | `onFailure`: a Fallback_Reply is chosen with the Phase at that moment and typed through the queue (Requirements 18.4, 19.12, 23.8). |
| The route does not answer in 20 s | `chat-reply-timeout` aborts the request and uses the same fallback path (Requirement 18.5). |
| A reply or failure arrives while the Silent_Window is open, after the Takeover or after the Transfer | Dropped: no line, no fallback (Requirements 18.6, 18.7, 15.11). |
| The Console reloads while a request is pending | The request is gone with the page; no line is added for it (Requirement 18.9). |
| The Takeover arrives with lines queued and a request pending | Queue cleared, typing timer stopped, request aborted and removed, no Fallback_Reply (Requirement 15.11). |
| The Transfer starts before "Check the sensors." appears | The timer is cancelled by `reconcile` and the line never appears (Requirement 17.12). |
| `giveTerminalLine` is called with no Takeover and no Transfer | Discarded (Requirement 16.3). |
| The Visitor sends an empty or whitespace-only text | The Composer does nothing and dispatches nothing (Requirement 6.2). |
| The provider answers 200 with empty content (for example when a reasoning model spends the 2000-token budget before it writes) | The route answers 502; the client uses a fallback. The Role_Prompt and the budget are fixed by the requirements, so this case is accepted. |
| `reconcile` is entered while it is running | The call sets a dirty flag and returns; the running call loops until the state is stable. |
| A batch throws inside a timer effect | The foundation's batch rolls the whole change back; the timer is no longer pending and `reconcile` re-derives it from the unchanged state, so the next call retries. |
| Route: invalid JSON, body over 8 KB, bad shape | 400 `invalid_request`, provider not called (Requirements 22.1-22.3). |
| Route: missing variable or unreadable Role_Prompt | 503 `not_configured`, provider not called (Requirements 22.5, 22.6). |
| Route: provider timeout, non-200, network error, unusable content | 504 `timeout` or 502 `unavailable`; no provider text in the body (Requirements 22.7-22.9, 22.11). |
| Route: more than 30 requests per address in 10 minutes | 429 `rate_limited` with `Retry-After`, provider not called (Requirement 23.6). |

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system—essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

The prework behind this list sorted the acceptance criteria into generated-input properties (the Beat order, the typing delay, the queue order across reloads, the fallback choice, what the Takeover and the Transfer shut off, the unread and Peek rules, camera independence from Visitor messages, the route's validation, reply handling, rate limit and secrecy) and worked examples tied to fixed strings (the exact Beat lines, the status lines, the Takeover_Lines, the Trapped_Mode labels, the accessibility names, the 90 s forced Takeover), which Requirement 28 already lists as example scenarios. Reflection merged four candidates: the "no duplicate line" and "queue order" ideas became one property about the queue, the three "nothing is added after X" ideas for the Takeover were split only where the trigger differs (pending work at the Takeover, messages after it, the Transfer), and the route's two response-shape ideas (status codes for bad requests, the reply field) stayed separate because their generators differ.

### Property 1: Beat lines appear in Beat order, each once

*For any* sequence of navigation, Visitor messages, Refresh frame presses, visual checks, opening and closing the panel, clock advances and reloads before the Transfer, the lines of the five Beats that the Chat_Log shows are a prefix, in order, of the concatenation of the Beats in the order hello, walk, who, panic, dark, and no line appears twice.

**Validates: Requirements 10.1, 10.2, 10.4, 10.15, 28.3**

### Property 2: A line takes exactly its typing delay

*For any* line that Luis or the terminal types (a Beat line, a Live_Reply, a Fallback_Reply, a Terminal_Line), the Chat_Log does not show the line and the typing state is shown 1 ms before 1100 ms plus 40 ms per character have passed since its turn began, and the Chat_Log shows the line once that time has passed.

**Validates: Requirements 9.3, 9.4, 9.8, 11.6, 28.2**

### Property 3: The queue keeps order, loses nothing and repeats nothing across reloads

*For any* sequence of Visitor messages with replies (live, fallback and terminal) arriving in any order, clock advances and reloads, the lines that the Chat_Log shows appear in the order in which they were added to the Typing_Queue, none appears twice, and no line that was queued before a reload is missing after it unless the Takeover or the Transfer removed it.

**Validates: Requirements 9.1, 9.7, 9.9, 18.3, 25.2, 25.3**

### Property 4: After a reload every pending timed step takes its full duration

*For any* moment at which the Console is reloaded before the Transfer while a timed step is pending (the first Beat, the line being typed, the dark Beat, the silence wait, the silence typing, the second Takeover line, an answer after the Takeover), the step takes effect exactly its full duration after the reload, not before and not after, and the reload adds no Chat_Message and no Notification of its own.

**Validates: Requirements 25.2, 25.4, 25.5, 25.9, 15.5, 12.4, 12.5**

### Property 5: The fallback reply is the first matching rule

*For any* Visitor text and Phase in which the route fails, answers 429 or times out, the reply that Luis types is the output of the first matching rule of Requirement 19 evaluated with the Phase at the moment of the failure, where a keyword matches only as a case-insensitive whole word.

**Validates: Requirements 19.1, 19.2, 19.3, 19.4, 19.5, 19.6, 19.7, 19.8, 19.9, 19.10, 19.12, 18.4, 18.5, 23.8, 28.1**

### Property 6: The Takeover leaves nothing of Luis's dialogue pending

*For any* mix of queued Beat lines, queued replies, requests held at the route and a typing line at the moment the Takeover begins, the Chat_Log gains "I did it." and no other line of Luis, no typing state of Luis is shown after it, and the same holds after the held requests are released, fail or reach the 20 s limit.

**Validates: Requirements 15.4, 15.11, 18.6, 28.17**

### Property 7: After the Takeover and during the silence, messages send nothing and get the defined answer only

*For any* sequence of Visitor texts sent while the Silent_Window is open, no request reaches the route and no line follows; for any sequence sent after the Takeover and before the Transfer, no request reaches the route, the first text is answered "He can't answer you." 2.5 s after it was sent, every later text is answered "…" 2.5 s after it was sent, and "He can't answer you." appears once.

**Validates: Requirements 20.1, 20.2, 20.3, 20.4, 20.5, 20.6, 18.6, 28.8**

### Property 8: The trapped terminal answers nothing and records nothing

*For any* sequence of texts typed in the trapped terminal and any clock advance after the Transfer, each text appears once as a message of "Assistant (S-0013)" on the right, and no request reaches the route, no Event and no Notification is created, no runbook step changes and no line of Luis or the terminal is added.

**Validates: Requirements 17.5, 17.6, 17.7, 6.10, 28.9**

### Property 9: The badge and the peek follow the lines that arrived while the panel was closed

*For any* sequence of arriving lines, Visitor messages and opening and closing of the panel, the badge shows the number of lines of Luis or the terminal that appeared since the panel was last opened, is hidden at 0, and the Peek_Card is shown exactly while the panel is closed and either that number is above 0 or a typing state is on.

**Validates: Requirements 3.5, 7.1, 7.7, 8.1, 8.2, 8.3, 8.4, 8.5**


### Property 10: The camera follows the Beat ends whatever the Visitor writes

*For any* Visitor messages sent between the first Stations visit and the end of the Beat `who`, the camera reaches stage 2 exactly 9 s after the last line of the Beat `walk` appears (when it was lower), starts its sequence exactly 12 s after the last line of the Beat `who` appears, and neither moment changes because a message or a reply was sent in between.

**Validates: Requirements 12.1, 12.2, 12.3, 6.11, 13.1, 13.5**

### Property 11: The route returns the trimmed reply and nothing else, or a defined error

*For any* provider answer, the route answers 200 with a body that has exactly one field, `reply`, equal to the trimmed reply, when the content is a JSON object with a reply that is not empty after trimming, whatever its length, digits or symbols; in every other case it answers 502 with `{ "error": "unavailable" }`, and a `reasoning` field of the provider never appears in any response.

**Validates: Requirements 21.11, 22.9, 22.10, 22.12, 28.4**


### Property 12: The route accepts a request exactly when it is well formed, and calls the provider only then

*For any* request body, the route answers 400 with `{ "error": "invalid_request" }` and does not call the provider when the body is not JSON, is above 8 KB, or fails the shape of Requirement 22.2, and when the body is valid the provider receives a user message built from `question`, `facts` and `recent_chat` and from no other field of the body.

**Validates: Requirements 22.1, 22.2, 22.3, 22.4, 28.4**

### Property 13: The rate limit allows 30 per address and counts every request

*For any* interleaving of requests from several client addresses within one window, each address gets its first 30 requests (valid or not) through to validation, every later request of that address gets 429 with `Retry-After` and `{ "error": "rate_limited" }` and no provider call, and the counters of two addresses never affect each other.

**Validates: Requirements 23.1, 23.2, 23.3, 23.5, 23.6, 23.9, 28.4**

### Property 14: No response reveals the key or the provider URL

*For any* request, whether it succeeds or ends in any error status, no response body and no response header contains the value of `MODEL_API_KEY` or `MODEL_URL`, and no error body contains provider text or request text.

**Validates: Requirements 24.2, 24.3, 22.11, 28.5**

## Testing Strategy

Per BRIEF section 13 and Requirement 28, every test goes through a public interface: the Console in a real browser, or the route over HTTP. There is no test of a module under `src/lib/fieldchat`, no snapshot test, and no reference to a Store field, a timer name or a hidden hook. Timer behavior is observed through what the chat shows (lines, the typing state, the status line, the badge) and through the other specs' visible effects (the camera's analytics lines). `npm test` runs the whole suite once and exits (Requirement 28.15); this spec adds no script and no dependency.

**Tooling and fixtures**, all inherited from console-foundation's setup:

- `@playwright/test` with the worker-scoped `browser` fixture that launches `msedge` and falls back to `chrome` by launch failure, never the bundled Chromium ([Playwright browsers](https://playwright.dev/docs/browsers)). One project, one browser.
- `page.clock.install()` before `page.goto`, then `fastForward`/`runFor` for time ([Playwright Clock](https://playwright.dev/docs/clock)). The clock overrides `Date` and the timer functions, so the Timer_Scheduler's timers and the chat's HH:MM stamps follow it. It does not accelerate a `<video>`, so no scenario of this spec waits for a clip: the camera's timers carry the story (see site-camera's design).
- Every browser scenario starts with `/#/overview?fresh` (Requirement 28.14).
- `fast-check` drives the browser with random actions and clock advances (property scenarios) and drives HTTP requests (route properties).

**Field chat route stub (browser tests).** The shared fixture's `page.route("**/api/field-chat", …)` is extended, in `tests/support/fixtures.ts`, into a controllable handle: `respond(reply)`, `fail(status)`, `hold()` (the request stays unanswered until `release(reply)` or `release("fail")`), `delay(ms)` and `requests` (the received bodies). `hold()` is what makes the 20 s Client_Timeout and the "request pending at the Takeover" checks possible without a real network. No scenario of this spec calls the real model.

**Observing the log.** The Chat_Log exists only while the panel is open. A scenario that checks the log opens the panel through the Launcher when it is closed, reads the log text, and restores the previous open state. Reading is a Visitor-level action that writes no Event, so it does not disturb what the property checks. Unread and Peek checks read the badge and the card without opening the panel.

**Strings in tests.** Tests keep their own literal copy of every string they expect, taken from BRIEF.md. They do not import `src/story/`, so a drift in the story data fails a test.

**Test files.**

```
tests/
  fieldchat/
    typing-delay.spec.ts           # scenario 2
    beats-order.property.spec.ts   # scenario 3
    fallback-rules.spec.ts         # scenario 1
    launcher-peek-badge.spec.ts    # scenario 11
    accessibility.spec.ts          # scenario 13
    live-reply.spec.ts             # scenarios 7 and 17
    silent-and-takeover-answers.spec.ts   # scenario 8
    trapped-mode.spec.ts           # scenario 9
    takeover-transfer-race.spec.ts # scenario 18
    timeline.spec.ts               # scenarios 6 and the forced Takeover
    reload.spec.ts                 # scenario 10
    camera-follow.property.spec.ts # Property 10
  field-chat-route/
    contract.spec.ts               # scenario 4
    properties.spec.ts             # Properties 11 to 14
  support/
    fixtures.ts                    # extended route stub handle
    route-servers.mjs              # builds once, starts the route test servers
    model-stub.ts                  # the stand-in for the provider
```

**Scenarios.** Each number is the criterion of Requirement 28 that asks for the scenario; the text names the Correctness Properties it exercises.

1. **Fallback rules** (28.1, Property 5). The stub fails. The scenario sets each Phase by advancing the clock through the story (driving before the first Stations visit, then parked, walking, at_van, hiding), types messages and checks each reply in the Chat_Log, including the order of rules inside one Phase, "Release" versus "released", the keyword lists of each rule, that the rule of Requirement 20 replaces the fallbacks after the Takeover, and that every fallback shown has no number with a decimal point, no money and at most one emoji, only in driving, parked or walking. A fast-check property generates texts from the keyword lists plus noise and compares with an independent reference implementation written in the test.
2. **Typing delay** (28.2, Property 2). For Beat lines and for stubbed Live_Replies of several lengths, the scenario advances the clock to 1 ms before `1100 + 40 × length` ms and checks the line is absent and the typing state is shown, then advances 1 ms and checks the line is present.
3. **Beat order property** (28.3, Property 1). fast-check generates sequences of navigation, messages, Refresh frame, visual check, opening and closing the panel, clock advances and reloads; after each step the scenario reads the log and checks that it is a prefix of the Beat lines in order and that none repeats.
4. **Route over HTTP** (28.4, 28.5, Properties 11 to 14). Against the route test servers described below.
6. **Full timeline with no clicks** (28.6). `?fresh`, one visit to Stations, then only clock advances. The scenario checks the Beats in order, `hello` 1.5 s after the visit, `chat-dark` 6 s after the last `panic` line, the typing state with no line for 6 s beginning 7 s after the last `dark` line, the header "Terminal WV-03 · session S-0001" with its red dot, "I did it." at the Takeover and "Check the sensors." 2.5 s later, both without a typing state, and the camera's own effects in the same run (stage 2 nine seconds after the last `walk` line, the sequence twelve seconds after the last `who` line, the Camera_Alert at stage 4).
7. **Live reply path** (28.7). The Visitor's message in the log, the AST row with station "WV-03" in the Activity log, runbook step 5 done on the Runbook page, the request body the stub receives (`question`, `facts` with the six fields and their values for the current stage, `recent_chat` as "Name: text", `content-type: application/json`), the reply typed with its delay, the fallback after a stub failure, after a 429 and after a held request passes 20 s, and a reply released after the Takeover being dropped.
8. **Silent window and answers** (28.8, Property 7). A message during the silence wait gets no answer, sends no request and is logged as AST; a reply released in the Silent_Window is dropped; after the Takeover the first message gets "He can't answer you." 2.5 s later and each further one gets "…", including two messages sent less than 2.5 s apart.
9. **Trapped mode** (28.9, Property 8). After Log out, the header, the placeholder, the button, the sender "Assistant (S-0013)", and no request, Event or Notification after each typed reply; a Terminal_Line that was waiting and the two endgame lines appear at once, in order.
10. **Reload in the middle of the story** (28.10, Properties 3 and 4). Queued lines continue without a duplicate, a pending reply is dropped, a pending silence step restarts with its full duration, and the panel keeps its open or closed state.
11. **Launcher, Peek_Card, Unread_Badge** (28.11, Property 9). Their conditions at 1280 px and at 820 px, the avatar-only Launcher, the full-width panel at 820 px, and the badge and card across opening and closing.
13. **Accessibility** (28.13). The accessible names of the Launcher, Close button, Composer field, "Send" and the Peek_Card; `role="dialog"` with `aria-modal="false"` and the label "Field chat"; `aria-expanded` on the Launcher; focus on the Composer field when the panel opens and on the Launcher when Close is pressed; `role="log"` with `aria-live="polite"` on the Chat_Log.
17. **Pending work at the Takeover** (28.17, Property 6). One reply held at the stub and another queued when the Takeover is reached; checks that only the Takeover_Lines appear, that no typing state of Luis shows, and that this holds after the held request is released, fails, or passes 20 s.
18. **Transfer before the second Takeover line** (28.18). "I did it." appears, Log out starts the Transfer before 2.5 s, the clock advances 10 s, and "Check the sensors." never appears.

**Additional example scenario.** *Forced Takeover while Luis is still talking*: a long reply queue keeps Luis typing 90 s after the sequence starts; the scenario checks that stage 5 arrives, the queued Beat lines vanish, lines already shown stay, the queued replies vanish at the Takeover, and "I did it." follows (Requirement 13.3, 13.4, 13.7).

**Route tests.** The route needs a provider and per-instance environment, which a browser scenario does not give. `tests/support/route-servers.mjs` is the one `webServer` command of this spec: it runs `next build` once, then starts two `next start` instances of that build, one on port 3101 with `MODEL_URL=http://127.0.0.1:3100`, a dummy `MODEL_API_KEY` and a `MODEL_NAME`, and one on port 3102 with all three variables set to the empty string; it opens a readiness port when both answer. It sets all three variables explicitly in both child processes, so the values in `.env.local` are never read by a test (process variables win over `.env` files, and an empty string counts as set). `next start` is used instead of `next dev` because of the dev lock described in the Overview. The model stub (`model-stub.ts`) is a Node HTTP server on port 3100 started by the test file; each test sets its behavior (valid reply, reasoning plus reply, empty reply, malformed content, non-200, delay beyond 15 s) and reads back the requests it received (path, `api-key` header, body). Tests use the Playwright `request` fixture, which does not launch a browser, and send a distinct `x-forwarded-for` per test so that counters never cross; the single test of the shared `"unknown"` key runs alone in its file.

The route scenarios cover: path, method, headers and body of the provider call, including that the system message equals the Role_Prompt file byte for byte and the user message holds only the three fields; `{ reply }` trimmed with a decimal number, a dollar sign and 300+ characters returned unchanged except for trimming; every status and body of Requirement 22 including 405 with `Allow: POST` for GET, PUT, PATCH, DELETE and OPTIONS; the missing-variable instance (503); the provider timeout (the stub waits past 15 s, so that one test takes about 15 s of real time and has its own test timeout); the rate limit and its `Retry-After`; and the secrecy check over all of them with dummy values (Requirement 28.5). Properties 12 and 13 use fast-check with 50 runs each, with a fresh address per run.

**Not tested through any interface, by design.** The log-line parts of Requirement 24 criteria 2 and 3, Requirement 24 criterion 7 and Requirement 27 criterion 8 are build rules (Requirement 28.16). The expiry of the 10-minute rate-limit window (Requirement 23.7) cannot be reached over HTTP without a test hook or a ten-minute wait, so no test claims it; the counter reset is a few lines of the limiter and is checked by review. The visual styling values (gradients, glow, bar) are checked by review of `chat.module.css` against Requirements 2, 4 and 7, not by a snapshot.

## Decisions taken from BRIEF.md

1. Eight timers keep their fixed names; `chat-takeover-answer` and `chat-reply-timeout` are one timer each, armed for the earliest entry of a due list (persisted for answers, in memory for requests), because `scheduler.start` overwrites a same-name timer and the effect registry is keyed by exact name.
2. Chat timers restart with their full duration after a reload: `bootFieldChat` deletes the persisted `chat-*` records and `reconcile` re-derives them from state, because Requirement 25.4 contradicts the scheduler's default catch-up with the remaining time; this needs `bootFieldChat` to run before the scheduler restores its records.
3. All story transitions are applied by one level-triggered, idempotent `reconcile()` that derives timers from state, so skipped camera stages, reloads and a Takeover during typing need no separate code path.
4. Typing_Delay counts Unicode code points (`Array.from(text).length`), so "ok 👍" counts 4, which is the most literal reading of "characters" for a line with an emoji.
5. `luisGone` stays haunt-engine's boolean; the time that Requirement 12.6 asks to store goes in `fieldChat.luisGoneAt`, and site-camera computes `takeoverTime` itself from its own clock.
6. The terminal-line sink accepts lines once the Takeover exists and also after the Transfer started even without a Takeover, because Requirement 17.4 requires the two endgame lines in the log and Requirement 16.3 only discards lines before both.
7. Small marked additions against seams that the approved designs name but do not spell: `completeRunbookStep5()` for the foundation's step-5 function, and `registerChatOpener(fn)` with `openChat()` for the Top_Bar button; task 1.1 greps for the real names and this spec adopts them if they exist.
8. The AST `EventSpec` is `{ code: "AST", station: "WV-03", value: "", ref: "" }`, because Requirement 6.7 allows no further Event content and the BRIEF names only the station.
9. The Composer clears its field after `dispatch` returns instead of inside the handler, with the same visible result, so the handler stays free of view state.
10. The trapped Reply writes to the Store directly and never calls `dispatch`, because the post-Transfer guard refuses every dispatched action, `chatSend` included.
11. A route failure, timeout or late reply that resolves in the Silent_Window, after the Takeover or after the Transfer is dropped without a Fallback_Reply, because a Luis line there would break the scene (Requirement 20.1 and 15.11 read together).
12. `recent_chat` is built from the log before the Visitor's new message is appended, as Requirement 14.8 says, and `already_typed` takes the last 8 lines whose sender is Luis.
13. Fallback keywords are matched with Unicode-aware boundaries (letters, digits and underscore are word characters), so "911" matches in "call 911" and "ai" does not match inside "again".
14. In Takeover_Mode the typing text is "Terminal WV-03 · typing…" in the status line and in the Peek_Card, because Requirement 15.3 asks for the label "Terminal WV-03" in place of "typing…" alone.
15. The route checks in this order: rate limit, body size and shape (400), environment (503), Role_Prompt (503), provider, because Requirement 23.5 puts counting first and Requirements 22.1 to 22.6 list validation before configuration.
16. The route forwards `question` trimmed and rebuilds `facts` from its six known keys, and ignores other fields, because Requirement 22.4 allows only the three fields in the user message.
17. The 8 KB limit is enforced by reading at most 8193 bytes of the body, so an oversized body is rejected without being read in full.
18. `GET`, `HEAD`, `PUT`, `PATCH`, `DELETE` and `OPTIONS` are exported explicitly with 405 and `Allow: POST`, because Requirement 21.3 names the header and framework defaults do not set it for certain.
19. The Role_Prompt is cached only after a successful read, so a transient read failure does not keep the route in a 503 state until restart.
20. Route tests run against `next start` instances of one production build on ports 3101 and 3102, with a stub model on port 3100, started by one `webServer` command, because two `next dev` servers on one project are blocked by the dev lock and each instance needs its own environment.
21. The provider-timeout test waits the real 15 s, because the limit is fixed by Requirement 21.10 and a configurable timeout would add an environment variable and a test hook.
22. Tests keep their own literal strings from BRIEF.md and do not import `src/story/`, so a story-data drift is caught.
23. The Intro_Line is a constant of the view and the slice stores only real messages, so `?fresh` and Requirement 1.9 need no seeding.
24. Message times come from `new Date(scheduler.now())` in local time, so the controlled clock drives the HH:MM stamps (Requirements 1.4, 5.2).
25. `.env.example` does not change, because this spec reads no variable beyond the three it already lists.
26. The Composer does not call the typing guard, because it is not a field of the current Page and Page re-renders must not wait for the chat.
27. Property scenarios read the log by opening the panel and restoring its state, because the log is rendered only while the panel is open (Requirement 4.7).
28. Empty provider content, for example when a reasoning model uses the 2000-token budget before it writes, becomes a 502 and a client fallback, because the budget and Requirement 22.9 are fixed.
29. The chat sits below the Camera_Alert and the Shared_Modal by DOM order inside the Shell, as site-camera's design does, with no `z-index` to keep in sync.
30. Haunt-engine's `giveTerminalLine` is assumed to hand the two endgame lines to the sink at once, inside the Endgame batch and not behind the 8 s floor, because the Endgame cancels every timer right after; task 6.3 verifies this and, if the floor holds them back, makes the smallest change in `s0001Voice.ts`.
31. The Console boot order is `initHauntEngine`, `initSiteCamera`, `initFieldChat`, `bootFieldChat`, then the scheduler's persisted-timer restore; task 2.5 checks the real order and, if haunt-engine restores inside its own init, moves the restore call to the end of boot.
32. Opening the panel from the Top_Bar while it is open keeps it open and only moves focus to the Composer (Requirement 3.3), and the Launcher alone toggles.
33. Messages sent after the Takeover are numbered by a persisted counter, so the "first text" of Requirement 20.4 stays the first after a reload.
34. Route tests cannot reach the 10-minute window expiry over HTTP; no test claims Requirement 23.7 and it is checked by review.
