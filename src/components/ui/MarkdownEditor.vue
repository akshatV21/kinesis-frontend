<script setup>
import { ref, computed, nextTick } from "vue";
import { Icon } from "@iconify/vue";
import { renderMarkdown } from "@/utils/markdown";

const props = defineProps({
  modelValue: {
    type: String,
    default: "",
  },
  viewMode: {
    type: String,
    default: "split", // 'write' | 'split' | 'preview'
  },
  placeholder: {
    type: String,
    default:
      "# Session Notes\n\n- [ ] Outline architecture\n- [ ] Ship feature",
  },
});

const emit = defineEmits(["update:modelValue", "save"]);

const textareaRef = ref(null);

const renderedHtml = computed(() => renderMarkdown(props.modelValue));

const wordCount = computed(() => {
  const trimmed = (props.modelValue || "").trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
});

const lineCount = computed(() => {
  if (!props.modelValue) return 1;
  return props.modelValue.split("\n").length;
});

function updateValue(newVal, selStart, selEnd) {
  emit("update:modelValue", newVal);
  nextTick(() => {
    const el = textareaRef.value;
    if (!el) return;
    el.focus();
    if (selStart != null && selEnd != null) {
      el.setSelectionRange(selStart, selEnd);
    }
  });
}

/**
 * Wraps the current selection (or inserts placeholder) with before/after tokens
 */
function wrapSelection(before, after = before, fallback = "text") {
  const el = textareaRef.value;
  if (!el) return;

  const start = el.selectionStart;
  const end = el.selectionEnd;
  const value = props.modelValue || "";
  const selected = value.slice(start, end) || fallback;

  const next =
    value.slice(0, start) + before + selected + after + value.slice(end);
  const newStart = start + before.length;
  const newEnd = newStart + selected.length;

  updateValue(next, newStart, newEnd);
}

/**
 * Inserts a prefix at the start of the current line (headings, lists, quotes)
 */
function prefixLine(prefix) {
  const el = textareaRef.value;
  if (!el) return;

  const start = el.selectionStart;
  const value = props.modelValue || "";
  const lineStart = value.lastIndexOf("\n", start - 1) + 1;

  const next = value.slice(0, lineStart) + prefix + value.slice(lineStart);
  const cursor = start + prefix.length;

  updateValue(next, cursor, cursor);
}

function insertCodeBlock() {
  const el = textareaRef.value;
  if (!el) return;

  const start = el.selectionStart;
  const end = el.selectionEnd;
  const value = props.modelValue || "";
  const selected = value.slice(start, end) || "// code here";
  const needsLeadingNewline =
    start > 0 && value[start - 1] !== "\n" ? "\n" : "";
  const snippet = `${needsLeadingNewline}\`\`\`js\n${selected}\n\`\`\`\n`;

  const next = value.slice(0, start) + snippet + value.slice(end);
  const codeStart = start + needsLeadingNewline.length + 6;
  const codeEnd = codeStart + selected.length;

  updateValue(next, codeStart, codeEnd);
}

function insertLink() {
  const el = textareaRef.value;
  if (!el) return;

  const start = el.selectionStart;
  const end = el.selectionEnd;
  const value = props.modelValue || "";
  const selected = value.slice(start, end) || "label";
  const snippet = `[${selected}](https://)`;

  const next = value.slice(0, start) + snippet + value.slice(end);
  const urlStart = start + selected.length + 3;
  const urlEnd = urlStart + 8;

  updateValue(next, urlStart, urlEnd);
}

function handleKeydown(e) {
  // Ctrl+S / Cmd+S -> Save
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
    e.preventDefault();
    emit("save");
    return;
  }

  // Ctrl+B -> Bold
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "b") {
    e.preventDefault();
    wrapSelection("**", "**", "bold");
    return;
  }

  // Ctrl+I -> Italic
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "i") {
    e.preventDefault();
    wrapSelection("*", "*", "italic");
    return;
  }

  // Tab -> Insert 2 spaces
  if (e.key === "Tab") {
    e.preventDefault();
    const el = textareaRef.value;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const value = props.modelValue || "";
    const next = value.slice(0, start) + "  " + value.slice(end);
    updateValue(next, start + 2, start + 2);
  }
}

const toolbarActions = [
  { id: "h1", label: "H1", title: "Heading 1", action: () => prefixLine("# ") },
  {
    id: "h2",
    label: "H2",
    title: "Heading 2",
    action: () => prefixLine("## "),
  },
  {
    id: "h3",
    label: "H3",
    title: "Heading 3",
    action: () => prefixLine("### "),
  },
  { divider: true },
  {
    id: "bold",
    label: "B",
    title: "Bold (Ctrl+B)",
    bold: true,
    action: () => wrapSelection("**", "**", "bold"),
  },
  {
    id: "italic",
    label: "I",
    title: "Italic (Ctrl+I)",
    italic: true,
    action: () => wrapSelection("*", "*", "italic"),
  },
  {
    id: "strike",
    label: "S",
    title: "Strikethrough",
    strike: true,
    action: () => wrapSelection("~~", "~~", "text"),
  },
  { divider: true },
  {
    id: "inline-code",
    label: "</>",
    title: "Inline Code",
    action: () => wrapSelection("`", "`", "code"),
  },
  {
    id: "code-block",
    label: "{ }",
    title: "Code Block",
    action: insertCodeBlock,
  },
  { divider: true },
  {
    id: "checklist",
    icon: "solar:checklist-minimalistic-linear",
    title: "Task Checklist",
    action: () => prefixLine("- [ ] "),
  },
  {
    id: "list",
    icon: "solar:list-linear",
    title: "Bullet List",
    action: () => prefixLine("- "),
  },
  {
    id: "quote",
    icon: "solar:chat-line-linear",
    title: "Blockquote",
    action: () => prefixLine("> "),
  },
  {
    id: "link",
    icon: "solar:link-minimalistic-2-linear",
    title: "Insert Link",
    action: insertLink,
  },
];
</script>

<template>
  <div
    class="w-full h-full flex flex-col min-h-0 overflow-hidden bg-surface"
  >
    <!-- Split / Single Workspace Container -->
    <div
      class="flex-1 min-h-0 grid overflow-hidden"
      :class="
        viewMode === 'split' ? 'grid-cols-1 lg:grid-cols-2' : 'grid-cols-1'
      "
    >
      <!-- LEFT PANE: Markdown Editor -->
      <div
        v-show="viewMode === 'write' || viewMode === 'split'"
        class="flex flex-col min-h-0 h-full overflow-hidden bg-surface"
        :class="
          viewMode === 'split'
            ? 'border-b lg:border-b-0 lg:border-r border-hairline/80'
            : ''
        "
      >
        <!-- Formatting Toolbar -->
        <div
          class="min-h-11 px-3.5 py-1.5 border-b border-hairline/80 bg-surface flex flex-wrap items-center gap-0.5 shrink-0 select-none"
        >
          <template
            v-for="(item, idx) in toolbarActions"
            :key="item.id || idx"
          >
            <span
              v-if="item.divider"
              class="h-3.5 w-px bg-border-hairline mx-1 shrink-0"
            />
            <button
              v-else
              type="button"
              @click="item.action"
              :title="item.title"
              class="h-7 min-w-[26px] px-1.5 rounded-lg border border-transparent text-text-primary hover:text-text-secondary hover:bg-surface-muted/80 flex items-center justify-center text-[11.5px] font-medium transition-colors duration-120 shrink-0"
              :class="[
                item.bold ? 'font-bold' : '',
                item.italic ? 'italic' : '',
                item.strike ? 'line-through' : '',
              ]"
            >
              <Icon v-if="item.icon" :icon="item.icon" class="w-3.5 h-3.5" />
              <span v-else>{{ item.label }}</span>
            </button>
          </template>
        </div>

        <!-- Writing Canvas -->
        <textarea
          ref="textareaRef"
          :value="modelValue"
          :placeholder="placeholder"
          spellcheck="false"
          @input="emit('update:modelValue', $event.target.value)"
          @keydown="handleKeydown"
          class="flex-1 w-full min-h-0 p-7 lg:p-9 bg-surface text-text-secondary placeholder:text-text-primary/40 font-sans text-[14.5px] leading-[1.8] resize-none focus:outline-none overflow-y-auto"
        />

        <!-- Editor Telemetry Footer -->
        <div
          class="h-9 px-5 border-t border-hairline/70 bg-background/50 flex items-center justify-between text-[11.5px] text-text-primary/70 shrink-0 select-none"
        >
          <span class="tabular-nums"
            >{{ lineCount }} {{ lineCount === 1 ? "line" : "lines" }} ·
            {{ wordCount }} {{ wordCount === 1 ? "word" : "words" }}</span
          >
          <span>Tab inserts 2 spaces · Ctrl+S to save</span>
        </div>
      </div>

      <!-- RIGHT PANE: Live Rendered Preview -->
      <div
        v-show="viewMode === 'preview' || viewMode === 'split'"
        class="flex flex-col min-h-0 h-full overflow-hidden bg-background/40"
      >
        <!-- Preview Sub-Header -->
        <div
          class="h-11 px-5 border-b border-hairline/80 bg-surface/70 flex items-center justify-between shrink-0 select-none"
        >
          <div class="flex items-center gap-2">
            <Icon icon="solar:eye-linear" class="w-4 h-4 text-primary" />
            <span
              class="text-[12.5px] font-medium text-text-secondary"
            >
              Live preview
            </span>
          </div>
          <span
            class="text-[11.5px] font-medium px-2.5 py-1 rounded-full bg-surface-muted/70 text-text-primary/80"
          >
            Sanitized Markdown
          </span>
        </div>

        <!-- Rendered Document Container -->
        <div class="flex-1 min-h-0 overflow-y-auto p-7 lg:p-9">
          <div
            v-if="renderedHtml"
            class="studio-prose max-w-[720px] select-text"
            v-html="renderedHtml"
          />

          <div
            v-else
            class="h-full flex flex-col items-center justify-center text-center select-none opacity-65"
          >
            <div
              class="w-11 h-11 rounded-full bg-surface-muted flex items-center justify-center mb-3 text-text-primary/60"
            >
              <Icon icon="solar:document-text-linear" class="w-5 h-5" />
            </div>
            <p class="text-[14px] font-medium text-text-secondary">
              Preview is empty
            </p>
            <p class="text-[12.5px] text-text-primary/70 mt-1 max-w-[260px]">
              Start writing on the left to see your formatted note here.
            </p>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
