/** The "Field chat" button of the top bar calls the function that Field_Chat registers here. */
let openFn: (() => void) | null = null;

export function registerChatOpen(fn: (() => void) | null): void {
  openFn = fn;
}

export function openFieldChat(): void {
  openFn?.();
}
