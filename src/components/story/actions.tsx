"use client";

import { createContext, useContext } from "react";

export interface StoryActions {
  replay: () => void;
  explore: () => void;
  share: () => void;
  exportForFriend: () => void;
  compare: () => void;
  regenerate?: () => void;
  canRegenerate?: boolean;
  regenerating?: boolean;
}

const noop = () => {};
export const ActionsContext = createContext<StoryActions>({ replay: noop, explore: noop, share: noop, exportForFriend: noop, compare: noop });
export const useStoryActions = () => useContext(ActionsContext);
