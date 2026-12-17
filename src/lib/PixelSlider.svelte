<script lang="ts">
  // A slider of ten pixel blocks, filled with honey up to its value: click or drag along it, or use the arrow keys.
  let { value, label, onchange, onrelease }: { value: number; label: string; onchange: (v: number) => void; onrelease?: () => void } = $props()

  const BLOCKS = 10
  let bar: HTMLDivElement
  let dragging = false

  function set(e: PointerEvent) {
    const r = bar.getBoundingClientRect()
    const v = Math.round(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * BLOCKS) / BLOCKS
    if (v !== value) onchange(v)
  }
  function down(e: PointerEvent) {
    dragging = true
    bar.setPointerCapture(e.pointerId)
    set(e)
  }
  function up() {
    if (dragging) onrelease?.()
    dragging = false
  }
  function key(e: KeyboardEvent) {
    const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]
    const to = e.key === 'Home' ? 0 : e.key === 'End' ? 1 : by ? Math.round((value + by / BLOCKS) * BLOCKS) / BLOCKS : undefined
    if (to === undefined) return
    e.preventDefault()
    e.stopPropagation()
    onchange(Math.max(0, Math.min(1, to)))
    onrelease?.()
  }
</script>

<div bind:this={bar} class="slider" role="slider" tabindex="0" aria-label={label} aria-valuemin={0} aria-valuemax={100}
  aria-valuenow={Math.round(value * 100)} onpointerdown={down} onpointermove={(e) => dragging && set(e)} onpointerup={up}
  onpointercancel={up} onkeydown={key}>
  {#each { length: BLOCKS } as _, k (k)}
    <span class:full={k < Math.round(value * BLOCKS)}></span>
  {/each}
</div>

<style>
  .slider {
    display: flex;
    gap: var(--p);
    padding: var(--p);
    background: var(--ink);
    cursor: var(--cursor-point);
    touch-action: none;
    user-select: none;
  }
  .slider:focus-visible {
    outline: var(--p) solid var(--accent);
    outline-offset: var(--p);
  }
  span {
    flex: 1;
    height: calc(5 * var(--p));
    background: var(--paper-shade);
    box-shadow: inset 0 var(--p) 0 0 #00000025;
  }
  span.full {
    background: #ffc21a;
    box-shadow:
      inset 0 var(--p) 0 0 #ffe89a,
      inset 0 calc(-1 * var(--p)) 0 0 #d08a10;
  }
</style>
