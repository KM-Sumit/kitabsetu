<script lang="ts">
  let { size = 44, variant = 'green' }: { size?: number; variant?: 'green' | 'white' } = $props();
  const book = $derived(variant === 'white' ? '#ffffff' : '#0b7a38');
  const check = $derived(variant === 'white' ? '#5fe07d' : '#16a34a');
</script>

<svg viewBox="0 0 64 56" width={size} height={Math.round(size * 0.875)} fill="none" aria-hidden="true">
  <path d="M31 15C25 11 16 9 7 11V44C16 42 25 44 31 48C37 44 46 42 55 44V11C46 9 37 11 31 15Z" stroke={book} stroke-width="4.2" stroke-linejoin="round" stroke-linecap="round" />
  <path d="M31 15V48" stroke={book} stroke-width="4.2" stroke-linecap="round" />
  <circle cx="48" cy="25" r="12" fill={variant === 'white' ? '#063b1d' : '#ffffff'} />
  <path d="M42.5 25.5L46.3 29.3L54 20.7" stroke={check} stroke-width="4.6" stroke-linecap="round" stroke-linejoin="round" />
</svg>
