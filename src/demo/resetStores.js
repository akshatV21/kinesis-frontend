import { useActiveSessionStore } from "@/stores/useActiveSessionStore";
import { useSleepStore } from "@/stores/useSleepStore";
import { useCodingStore } from "@/stores/useCodingStore";
import { useMovementStore } from "@/stores/useMovementStore";
import { useIdeasStore } from "@/stores/useIdeasStore";

export function resetAllDomainStores() {
  const activeStore = useActiveSessionStore();
  const sleepStore = useSleepStore();
  const codingStore = useCodingStore();
  const movementStore = useMovementStore();
  const ideasStore = useIdeasStore();

  activeStore.clearActive();

  sleepStore.sessions = [];
  sleepStore.nextCursor = null;
  sleepStore.tablesByYear = {};
  sleepStore.lastError = null;

  codingStore.sessions = [];
  codingStore.nextCursor = null;
  codingStore.tablesByYear = {};
  codingStore.lastError = null;

  movementStore.sessions = [];
  movementStore.nextCursor = null;
  movementStore.fullTablesByYear = {};
  movementStore.lastError = null;

  ideasStore.ideas = [];
  ideasStore.activeIdeaId = null;
  ideasStore.nextCursor = null;
  ideasStore.lastError = null;
}
