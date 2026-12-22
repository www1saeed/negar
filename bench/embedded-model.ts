import { readModel } from './packed';

declare const NEGAR_MINIMAL_BYTES: string;
export const hasOfflineLM = true;
function decode(data: string) {
  const typed = Uint8Array as typeof Uint8Array & { fromBase64?: (s: string) => Uint8Array };
  if (typed.fromBase64) return typed.fromBase64(data);
  const raw = atob(data);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

export function openStore() {
  return { ...readModel(decode(NEGAR_MINIMAL_BYTES)), preferDialogue: true };
}
