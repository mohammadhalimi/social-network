'use client';

import { useGlobalChatListener } from "@/app/hooks/useGlobalChatListener";

export default function GlobalListeners() {
  useGlobalChatListener();
  return null;
}