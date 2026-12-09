<script setup>
import { ref, computed } from "vue";
import { Icon } from "@iconify/vue";

const props = defineProps({
  modelValue: {
    type: [String, Number],
    default: "",
  },
  id: {
    type: String,
    required: true,
  },
  label: {
    type: String,
    default: "",
  },
  type: {
    type: String,
    default: "text",
  },
  placeholder: {
    type: String,
    default: "",
  },
  icon: {
    type: String,
    default: "",
  },
  error: {
    type: String,
    default: "",
  },
  hint: {
    type: String,
    default: "",
  },
  disabled: {
    type: Boolean,
    default: false,
  },
  autocomplete: {
    type: String,
    default: "off",
  },
  mono: {
    type: Boolean,
    default: false,
  },
});

const emit = defineEmits(["update:modelValue", "focus", "blur"]);

const isFocused = ref(false);
const showPassword = ref(false);

const resolvedType = computed(() => {
  if (props.type === "password") {
    return showPassword.value ? "text" : "password";
  }
  return props.type;
});

function onInput(event) {
  emit("update:modelValue", event.target.value);
}
</script>

<template>
  <div class="w-full flex flex-col">
    <!-- Top Label Bar -->
    <div v-if="label" class="flex items-center justify-between mb-1.5">
      <label
        :for="id"
        class="text-[12.5px] font-medium text-text-secondary select-none"
      >
        {{ label }}
      </label>
      <span v-if="hint" class="text-[11.5px] text-text-primary/70">
        {{ hint }}
      </span>
    </div>

    <!-- Input Container with Warm Rounded Border & State Transitions -->
    <div
      class="relative flex items-center w-full h-11 rounded-xl border transition-all duration-150 ease-snappy"
      :class="[
        disabled
          ? 'bg-surface-muted/50 border-hairline/60 opacity-60'
          : error
            ? 'bg-primary/[0.04] border-primary ring-2 ring-primary/12'
            : isFocused
              ? 'bg-surface border-text-secondary/50 ring-2 ring-text-secondary/8 shadow-(--shadow-studio-sm)'
              : 'bg-surface border-hairline hover:border-text-primary/40',
      ]"
    >
      <!-- Optional Left Solar Icon -->
      <div
        v-if="icon"
        class="pl-3.5 pr-1 flex items-center justify-center pointer-events-none"
      >
        <Icon
          :icon="icon"
          class="w-4 h-4 transition-colors duration-150"
          :class="[
            error
              ? 'text-primary'
              : isFocused
                ? 'text-text-secondary'
                : 'text-text-primary/60',
          ]"
        />
      </div>

      <!-- Native Input (Strictly cursor: text via main.css) -->
      <input
        :id="id"
        :type="resolvedType"
        :value="modelValue"
        :placeholder="placeholder"
        :disabled="disabled"
        :autocomplete="autocomplete"
        @input="onInput"
        @focus="
          isFocused = true;
          emit('focus', $event);
        "
        @blur="
          isFocused = false;
          emit('blur', $event);
        "
        class="w-full h-full bg-transparent px-3.5 text-[13.5px] text-text-secondary placeholder:text-text-primary/40 focus:outline-none disabled:cursor-not-allowed!"
        :class="[
          icon ? 'pl-2' : '',
          type === 'password' ? 'pr-9' : '',
          mono ? 'font-mono text-[12.5px]' : 'font-sans',
        ]"
      />

      <!-- Password Visibility Toggle Button (Strictly cursor: pointer) -->
      <button
        v-if="type === 'password'"
        type="button"
        tabindex="-1"
        :disabled="disabled"
        @click="showPassword = !showPassword"
        class="absolute right-2.5 p-1 rounded-full text-text-primary/60 hover:text-text-secondary transition-colors duration-150 focus:outline-none"
        :aria-label="showPassword ? 'Hide password' : 'Show password'"
      >
        <Icon
          :icon="showPassword ? 'solar:eye-closed-linear' : 'solar:eye-linear'"
          class="w-4 h-4"
        />
      </button>
    </div>

    <!-- Reserved Fixed-Height Error Slot (Prevents Layout Jump!) -->
    <div class="h-5 pt-1 flex items-center overflow-hidden">
      <Transition
        enter-active-class="transition-opacity duration-120 ease-[var(--ease-snappy)]"
        enter-from-class="opacity-0"
        leave-active-class="transition-opacity duration-75 ease-[var(--ease-snappy)]"
        leave-to-class="opacity-0"
      >
        <p
          v-if="error"
          class="text-[11.5px] font-medium text-primary flex items-center gap-1.5 leading-none truncate"
        >
          <Icon icon="solar:danger-circle-linear" class="w-3.5 h-3.5 shrink-0" />
          <span>{{ error }}</span>
        </p>
      </Transition>
    </div>
  </div>
</template>
