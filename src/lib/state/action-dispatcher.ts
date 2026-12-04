import {
  logEvent,
  notify,
  store,
  type ActionName,
  type AppNotification,
  type ConsoleEvent,
  type EventCode,
} from "./store";

export type { ActionName };

export interface ActionPayload {
  [field: string]: unknown;
}

export interface EventSpec {
  /** Derives the Event fields from the payload. Pure; called once per dispatch. */
  describe(payload: ActionPayload): { code: EventCode; station: string; value: string; ref: string };
}

export interface InterceptorContext {
  action: ActionName;
  payload: ActionPayload;
  /** Stops the dispatch: nothing is written and no handler runs. */
  cancel(): void;
  /** Replaces the Base_Handler. `run` receives the Event that dispatch wrote. */
  replaceOutcome(run: (event: ConsoleEvent) => void): void;
}
export type Interceptor = (ctx: InterceptorContext) => void;

export type GuardDecision =
  | { refuse: false }
  | { refuse: true; notification?: Omit<AppNotification, "id" | "read" | "createdAtMs" | "time"> };
export type DispatchGuard = (ctx: { action: ActionName; payload: ActionPayload }) => GuardDecision;

export type BaseHandler = (ctx: { payload: ActionPayload; event: ConsoleEvent }) => void;
export type RecordDoor = (
  code: EventCode,
  station: string,
  ref: string,
  options?: { value?: string; via?: string },
) => ConsoleEvent;

const IS_DEV = process.env.NODE_ENV !== "production";

const specs = new Map<ActionName, EventSpec>();
const handlers = new Map<ActionName, BaseHandler>();
const interceptors = new Map<ActionName, Interceptor[]>();
let recordDoor: RecordDoor | null = null;
let guard: DispatchGuard | null = null;

export function registerEventSpec(action: ActionName, spec: EventSpec): void {
  if (IS_DEV && specs.has(action) && specs.get(action) === spec) return;
  specs.set(action, spec);
}

export function registerBaseHandler(action: ActionName, handler: BaseHandler): void {
  handlers.set(action, handler);
}

export function registerInterceptor(action: ActionName, interceptor: Interceptor): void {
  const list = interceptors.get(action) ?? [];
  list.push(interceptor);
  interceptors.set(action, list);
}

export function registerRecordDoor(door: RecordDoor): void {
  recordDoor = door;
}

export function setGuard(next: DispatchGuard | null): void {
  if (IS_DEV && next && guard && guard !== next) {
    console.warn("A dispatch guard was already set; the new one replaces it.");
  }
  guard = next;
}

export function dispatch(action: ActionName, payload: ActionPayload = {}): void {
  // 0. Guard: a refusal stops everything, with no Event.
  if (guard) {
    const decision = guard({ action, payload });
    if (decision.refuse) {
      if (decision.notification) notify(store, decision.notification);
      return;
    }
  }

  // 1. Interceptors, in registration order.
  const outcome: { cancelled: boolean; run: ((event: ConsoleEvent) => void) | null } = {
    cancelled: false,
    run: null,
  };
  for (const interceptor of interceptors.get(action) ?? []) {
    interceptor({
      action,
      payload,
      cancel: () => {
        outcome.cancelled = true;
      },
      replaceOutcome: (run) => {
        outcome.run = run;
      },
    });
    if (outcome.cancelled) return;
  }

  // 2. Describe the Event.
  const spec = specs.get(action);
  if (!spec) {
    if (IS_DEV) throw new Error(`No EventSpec is registered for the action "${action}".`);
    return;
  }
  const described = spec.describe(payload);

  // 3 and 4. One Event, written through the record door when there is one, then the outcome.
  store.batch(() => {
    const event = recordDoor
      ? recordDoor(described.code, described.station, described.ref, { value: described.value })
      : logEvent(store, {
          code: described.code,
          session: "S-0013",
          station: described.station,
          value: described.value,
          ref: described.ref,
        });
    const run = outcome.run;
    if (run) {
      run(event);
      return;
    }
    handlers.get(action)?.({ payload, event });
  });
}

/** The dispatcher as one object, for the later specs. */
export const actionDispatcher = {
  registerEventSpec,
  registerBaseHandler,
  registerInterceptor,
  registerRecordDoor,
  setGuard,
  dispatch,
};

export function useDispatcher(): { dispatch: typeof dispatch } {
  return { dispatch };
}

/** Event codes of the actions that the foundation does not handle itself. */
const PLACEHOLDER_CODES: Partial<Record<ActionName, EventCode>> = {
  undoPurge: "RBK",
  refreshFrame: "CAM",
  inletClear: "VIS",
  reportObstruction: "VIS",
  chatSend: "AST",
  revokeSharedAccess: "LGO",
};

let placeholdersRegistered = false;

/** Registers an empty-field EventSpec for the six actions that later specs handle. */
export function registerPlaceholderSpecs(): void {
  if (placeholdersRegistered) return;
  placeholdersRegistered = true;
  for (const [action, code] of Object.entries(PLACEHOLDER_CODES) as Array<[ActionName, EventCode]>) {
    if (specs.has(action)) continue;
    registerEventSpec(action, { describe: () => ({ code, station: "", value: "", ref: "" }) });
  }
}
