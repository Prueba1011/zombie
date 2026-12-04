"use client";

import { useEffect, useRef } from "react";
import { bootSiteCamera, registerSiteCamera } from "@/lib/camera";
import { initHauntEngine } from "@/lib/engine";
import { bootFieldChat, registerFieldChat } from "@/lib/fieldchat";
import { registerFoundationActions } from "@/lib/state/actions";
import { PageStateContext, useStoreState } from "@/lib/state/hooks";
import { wirePersistence } from "@/lib/state/persistence";
import { pageIdOf, useRoute } from "@/lib/state/router";
import { completeRunbookStep } from "@/lib/state/runbook";
import { store } from "@/lib/state/store";
import { useTypingGuard } from "@/lib/state/typing-guard";
import { PAGE_COMPONENTS } from "@/pages-console";
import { TAB_TITLE, TAB_TITLE_SHARED, type PageId } from "@/story/copy";
import { CameraAlertDialog } from "./CameraAlertDialog";
import { CameraSlotsHost } from "./CameraSlotsHost";
import { ChatMount } from "./ChatMount";
import { FieldChatHost } from "./chat/FieldChatHost";
import { ContractBanner } from "./ContractBanner";
import { SharedModalHost } from "./SharedModal";
import { Sidebar } from "./Sidebar";
import { Toasts } from "./Toasts";
import { TopBar } from "./TopBar";
import styles from "./shell.module.css";

// The foundation's own actions are registered once, before the first render, then the engine.
registerFoundationActions();
// The camera registers its timer effects before the engine restores the saved timers.
registerSiteCamera();
// The field chat registers its handler and timer effects before the engine restores the saved timers.
registerFieldChat();
initHauntEngine();
bootSiteCamera();
// Last: the chat derives its timers from the saved state and takes the Terminal_Lines of S-0001.
bootFieldChat();

export default function Console() {
  const state = useStoreState();
  const route = useRoute();
  const { isTyping } = useTypingGuard();

  // While the visitor types in a field of the page, the page keeps the state it last drew.
  const frozen = useRef(state);
  if (!isTyping) frozen.current = state;
  const pageState = frozen.current;

  // The Signed out page shows only while the signed-out flag is set; otherwise the Overview shows.
  let page: PageId = pageIdOf(route);
  if (page === "signed-out" && !state.signedOut.active) page = "overview";

  useEffect(() => wirePersistence(store), []);

  useEffect(() => {
    document.title = state.sharedControl ? TAB_TITLE_SHARED : TAB_TITLE;
  }, [state.sharedControl]);

  // Opening these pages completes their runbook step.
  useEffect(() => {
    if (page === "overview") completeRunbookStep(1);
    if (page === "inbox") completeRunbookStep(2);
    if (page === "stations") completeRunbookStep(3);
    if (page === "compliance") completeRunbookStep(8);
  }, [page]);

  const Page = PAGE_COMPONENTS[page];

  return (
    <div className={styles.app}>
      <Sidebar state={state} active={page} />
      <div className={styles.main}>
        <TopBar state={state} page={page} />
        <ContractBanner state={state} />
        <Toasts state={state} />
        <main className={styles.content} id="main-content">
          <PageStateContext.Provider value={pageState}>
            <div key={page} className={styles.page} data-page-root="" data-page={page}>
              <Page />
            </div>
          </PageStateContext.Provider>
        </main>
      </div>
      <ChatMount />
      <FieldChatHost />
      <CameraSlotsHost />
      <CameraAlertDialog />
      <SharedModalHost />
    </div>
  );
}
