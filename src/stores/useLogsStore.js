import { defineStore } from "pinia";
import { ref, computed } from "vue";

export const useLogsStore = defineStore("logs", () => {
  const entries = ref([]);
  const activeCategory = ref("all"); // 'all' | 'sleep' | 'coding' | 'ideas' | 'movement'
  const isLoading = ref(false);
  const syncError = ref(null);

  const filteredEntries = computed(() => {
    if (activeCategory.value === "all") return entries.value;
    return entries.value.filter(
      (item) => item.category === activeCategory.value,
    );
  });

  // Optimistic Create
  async function addEntry(newEntryPayload) {
    const tempId = `temp-${Date.now()}`;
    const optimisticEntry = {
      ...newEntryPayload,
      id: tempId,
      createdAt: new Date().toISOString(),
      _syncing: true, // Used by LogRow.vue to show a subtle syncing state if desired
    };

    // 1. Immediately unshift into state so UI responds instantly
    entries.value.unshift(optimisticEntry);
    syncError.value = null;

    try {
      // 2. Replace with your actual backend endpoint
      const response = await fetch(`${import.meta.env.VITE_API_URL}/logs`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newEntryPayload),
      });

      if (!response.ok) throw new Error("Failed to sync entry");
      const savedEntry = await response.json();

      // 3. Swap temporary optimistic record with canonical backend record
      const index = entries.value.findIndex((e) => e.id === tempId);
      if (index !== -1) {
        entries.value[index] = { ...savedEntry, _syncing: false };
      }
    } catch (err) {
      // 4. Rollback on failure
      entries.value = entries.value.filter((e) => e.id !== tempId);
      syncError.value = "Could not save entry. Reverted changes.";
      console.error(err);
    }
  }

  // Optimistic Delete
  async function deleteEntry(id) {
    const index = entries.value.findIndex((e) => e.id === id);
    if (index === -1) return;

    const backup = entries.value[index];
    entries.value.splice(index, 1);

    try {
      const response = await fetch(
        `${import.meta.env.VITE_API_URL}/logs/${id}`,
        {
          method: "DELETE",
        },
      );
      if (!response.ok) throw new Error("Failed to delete on server");
    } catch (err) {
      // Rollback to original position
      entries.value.splice(index, 0, backup);
      syncError.value = "Failed to delete entry.";
    }
  }

  return {
    entries,
    activeCategory,
    isLoading,
    syncError,
    filteredEntries,
    addEntry,
    deleteEntry,
  };
});
