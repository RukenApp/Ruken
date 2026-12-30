<script module lang="ts">
  export interface PageLook {
    bg: string;
    card: string;
    text: string;
    soft: string;
    accent: string;
    main: string;
    font: string;
    titleWeight: number;
  }
</script>

<script lang="ts">
  import type { Snippet } from "svelte";
  let { look, children }: { look?: PageLook | null; children: Snippet } = $props();
</script>

<div
  style:display="contents"
  style:--pg-bg={look?.bg}
  style:--pg-card={look?.card}
  style:--pg-text={look?.text}
  style:--pg-soft={look?.soft}
  style:--pg-accent={look?.accent}
  style:--pg-main={look?.main}
  style:--pg-font={look?.font}
  style:--pg-title-weight={look?.titleWeight}
>
  {@render children()}
</div>
