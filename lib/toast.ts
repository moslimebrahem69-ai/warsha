export const toast = (msg: string) => { if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("warsha-toast", { detail: msg })); };
