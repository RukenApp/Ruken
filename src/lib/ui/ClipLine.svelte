<!-- How far along a clip is: a line, and the time beside it where there is room (game.html .vbar and .vctl). It only
     follows the video; Pause and Sound are the ClipPlayer's own. Reference: Instagram Reels. -->
<script lang="ts">
  let { video, time = false }: { video?: HTMLVideoElement; time?: boolean } = $props();

  let at = $state(0),
    length = $state(0);
  $effect(() => {
    const clip = video;
    if (!clip) return;
    const look = () => {
      at = clip.currentTime;
      length = Number.isFinite(clip.duration) ? clip.duration : 0;
    };
    const events = ["timeupdate", "durationchange", "seeked", "ended"];
    for (const event of events) clip.addEventListener(event, look);
    look();
    return () => {
      for (const event of events) clip.removeEventListener(event, look);
    };
  });
  const clock = (seconds: number) => Math.floor(seconds / 60) + ":" + String(Math.floor(seconds % 60)).padStart(2, "0");
</script>

<div class="line" aria-hidden="true">
  <span class="track"><span class="done" style:scale={(length ? Math.min(1, at / length) : 0) + " 1"}></span></span>
  {#if time}<small>{clock(at)} / {clock(length)}</small>{/if}
</div>

<style>
  .line {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    color: var(--chalk);
    pointer-events: none;
  }
  .track {
    flex: 1;
    height: var(--clip-line);
    overflow: hidden;
    border-radius: var(--radius-box);
    background: var(--quiet-line);
  }
  .done {
    display: block;
    height: 100%;
    background: currentColor;
    transform-origin: left;
  }
  small {
    white-space: nowrap;
    font: var(--weight-strong) var(--text-sm) / 1 var(--font-text);
    font-variant-numeric: tabular-nums;
    text-shadow: var(--glass-ink);
  }
</style>
