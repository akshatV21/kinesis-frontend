import { defineStore } from "pinia";
import { ref } from "vue";
import { getNowIST } from "@/utils/datetime";

export const useCommandPaletteStore = defineStore("commandPalette", () => {
  const isOpen = ref(false);

  const isCreateSleepModalOpen = ref(false);
  const isCreateCodingModalOpen = ref(false);
  const isCodingNotesModalOpen = ref(false);
  const codingNotesSession = ref(null);
  const isCreateMovementModalOpen = ref(false);

  const yearHeatmapModal = ref({
    open: false,
    domain: "sleep",
    year: getNowIST().year,
  });

  function openPalette() {
    isOpen.value = true;
  }
  function closePalette() {
    isOpen.value = false;
  }
  function togglePalette() {
    isOpen.value = !isOpen.value;
  }

  function openCreateSleepModal() {
    isCreateSleepModalOpen.value = true;
  }
  function closeCreateSleepModal() {
    isCreateSleepModalOpen.value = false;
  }

  function openCreateCodingModal() {
    isCreateCodingModalOpen.value = true;
  }
  function closeCreateCodingModal() {
    isCreateCodingModalOpen.value = false;
  }

  function openCodingNotesModal(session = null) {
    codingNotesSession.value = session;
    isCodingNotesModalOpen.value = true;
    console.log("openCodingNotesModal", session);
    console.log("isCodingNotesModalOpen", isCodingNotesModalOpen.value);
  }

  function closeCodingNotesModal() {
    isCodingNotesModalOpen.value = false;
    codingNotesSession.value = null;
  }

  function openYearHeatmap(domain = "sleep", year = getNowIST().year) {
    yearHeatmapModal.value = { open: true, domain, year };
  }
  function closeYearHeatmap() {
    yearHeatmapModal.value.open = false;
  }

  function openCreateMovementModal() {
    isCreateMovementModalOpen.value = true;
  }
  function closeCreateMovementModal() {
    isCreateMovementModalOpen.value = false;
  }

  return {
    isOpen,
    isCreateSleepModalOpen,
    isCreateCodingModalOpen,
    isCodingNotesModalOpen,
    yearHeatmapModal,
    openPalette,
    closePalette,
    togglePalette,
    openCreateSleepModal,
    closeCreateSleepModal,
    openCreateCodingModal,
    closeCreateCodingModal,
    openCodingNotesModal,
    closeCodingNotesModal,
    openYearHeatmap,
    closeYearHeatmap,
    isCreateMovementModalOpen,
    openCreateMovementModal,
    closeCreateMovementModal,
    codingNotesSession,
  };
});
