"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import { DEFAULT_GAME_SETTINGS, type GameSettings, type Player, type TransportKind } from "@decentdraw/shared";

type SessionState = {
  hydrated: boolean;
  player: Player;
  preferredTransport: TransportKind;
  defaultSettings: GameSettings;
  lastRoomId?: string;
  lastRoomCode?: string;
  setHydrated: (value: boolean) => void;
  setNickname: (nickname: string) => void;
  setWalletAddress: (walletAddress?: string) => void;
  setPreferredTransport: (transport: TransportKind) => void;
  updateDefaultSettings: (settings: Partial<GameSettings>) => void;
  rememberRoom: (roomId: string, roomCode: string) => void;
};

function createId(prefix: string) {
  return globalThis.crypto?.randomUUID?.() ?? `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

function createLocalPlayer(): Player {
  const id = createId("player");
  return {
    id,
    nickname: `玩家-${id.slice(-4)}`,
    score: 0,
    isHost: false,
    avatarHue: id.split("").reduce((total, part) => total + part.charCodeAt(0), 0) % 360,
    status: "connected",
    joinedAt: new Date().toISOString()
  };
}

export const useSessionStore = create<SessionState>()(
  persist(
    (set) => ({
      hydrated: false,
      player: createLocalPlayer(),
      preferredTransport: "websocket",
      defaultSettings: DEFAULT_GAME_SETTINGS,
      lastRoomId: undefined,
      lastRoomCode: undefined,
      setHydrated: (value) => set({ hydrated: value }),
      setNickname: (nickname) =>
        set((state) => ({
          player: {
            ...state.player,
            nickname: nickname.trim().slice(0, 24) || state.player.nickname
          }
        })),
      setWalletAddress: (walletAddress) =>
        set((state) => ({
          player: {
            ...state.player,
            walletAddress
          }
        })),
      setPreferredTransport: (transport) => set({ preferredTransport: transport }),
      updateDefaultSettings: (settings) =>
        set((state) => ({
          defaultSettings: {
            ...state.defaultSettings,
            ...settings
          }
        })),
      rememberRoom: (roomId, roomCode) =>
        set({
          lastRoomId: roomId,
          lastRoomCode: roomCode
        })
    }),
    {
      name: "decentdraw-session",
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        player: state.player,
        preferredTransport: state.preferredTransport,
        defaultSettings: state.defaultSettings,
        lastRoomId: state.lastRoomId,
        lastRoomCode: state.lastRoomCode
      }),
      onRehydrateStorage: () => (state) => {
        state?.setHydrated(true);
      }
    }
  )
);
