import { registerEventSpec, type ActionPayload } from "@/lib/state/action-dispatcher";

/**
 * Registers the EventSpec of every action whose fields differ from the placeholder or the
 * foundation's own spec. Show readings, Validate series, Export CSV and Save note keep the
 * foundation's specs, which already follow the field conventions of Requirement 2.
 */
export function registerEngineEventSpecs(): void {
  // Publish alert: the reference is the trimmed release code the Visitor entered. A blocked alert
  // sets "blocked" afterwards.
  registerEventSpec("publishAlert", {
    describe: (p: ActionPayload) => ({
      code: "PUB",
      station: `${String(p.station ?? "S6")} 11/28`,
      value: "",
      ref: String(p.code ?? "").trim(),
    }),
  });
  registerEventSpec("undoPurge", {
    describe: () => ({ code: "RBK", station: "S6 11/28", value: "", ref: "PJ-0193" }),
  });
  registerEventSpec("replyToInquiry", {
    describe: () => ({ code: "SMS", station: "—", value: "", ref: "#2041" }),
  });
  registerEventSpec("logOut", { describe: () => ({ code: "LGO", station: "—", value: "", ref: "" }) });
  registerEventSpec("revokeSharedAccess", {
    describe: () => ({ code: "LGO", station: "—", value: "", ref: "" }),
  });
  registerEventSpec("chatSend", { describe: () => ({ code: "AST", station: "WV-03", value: "", ref: "" }) });
}
