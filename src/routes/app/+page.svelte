<script lang="ts">
  import { ArrowRight } from 'lucide-svelte';
  import Logo from '$lib/components/app/Logo.svelte';
</script>

<svelte:head>
  <title>KitabSetu · Library Management</title>
  <meta name="description" content="KitabSetu — a simple and smart library app for students. Join your library, pay fees, access documents and more." />
</svelte:head>

<div class="onboarding">
  <div class="scene" aria-hidden="true">
    <svg viewBox="0 0 480 820" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id="ob-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#03200f" />
          <stop offset="48%" stop-color="#07391c" />
          <stop offset="100%" stop-color="#042412" />
        </linearGradient>
        <radialGradient id="ob-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#fff2a8" stop-opacity="0.95" />
          <stop offset="38%" stop-color="#ffd76a" stop-opacity="0.42" />
          <stop offset="100%" stop-color="#ffd76a" stop-opacity="0" />
        </radialGradient>
        <linearGradient id="ob-top-shade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#021708" stop-opacity="0.6" />
          <stop offset="100%" stop-color="#021708" stop-opacity="0" />
        </linearGradient>
        <linearGradient id="ob-bottom-shade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#021708" stop-opacity="0" />
          <stop offset="55%" stop-color="#021708" stop-opacity="0.72" />
          <stop offset="100%" stop-color="#021708" stop-opacity="0.92" />
        </linearGradient>
        <linearGradient id="ob-desk" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#15502c" />
          <stop offset="100%" stop-color="#082f19" />
        </linearGradient>
        <radialGradient id="ob-warm" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#ffe089" stop-opacity="0.75" />
          <stop offset="100%" stop-color="#ffe089" stop-opacity="0" />
        </radialGradient>
      </defs>

      <rect width="480" height="820" fill="url(#ob-bg)" />

      <!-- Bookshelf on the right -->
      <g opacity="0.9">
        <rect x="286" y="112" width="210" height="520" fill="#052d16" />
        <rect x="286" y="112" width="12" height="520" fill="#0c4722" />
        <g fill="#0d4d26">
          <rect x="298" y="128" width="198" height="6" />
          <rect x="298" y="228" width="198" height="7" />
          <rect x="298" y="328" width="198" height="7" />
          <rect x="298" y="428" width="198" height="7" />
          <rect x="298" y="528" width="198" height="7" />
        </g>
        <!-- Row 1 books -->
        <g>
          <rect x="312" y="158" width="17" height="70" rx="2" fill="#0a3e1f" />
          <rect x="331" y="148" width="21" height="80" rx="2" fill="#12582e" />
          <rect x="354" y="164" width="14" height="64" rx="2" fill="#1a6938" />
          <rect x="370" y="152" width="20" height="76" rx="2" fill="#0b4623" />
          <rect x="392" y="168" width="16" height="60" rx="2" fill="#166034" />
          <rect x="410" y="145" width="23" height="83" rx="2" fill="#0d4d26" />
          <rect x="435" y="160" width="16" height="68" rx="2" fill="#1c6d3b" />
          <rect x="453" y="150" width="22" height="78" rx="2" fill="#0a3c1e" />
        </g>
        <!-- Row 2 books -->
        <g>
          <rect x="310" y="256" width="22" height="72" rx="2" fill="#12582e" />
          <rect x="334" y="244" width="16" height="84" rx="2" fill="#0a3e1f" />
          <rect x="352" y="264" width="22" height="64" rx="2" fill="#196838" />
          <rect x="376" y="250" width="18" height="78" rx="2" fill="#0d4d26" />
          <rect x="396" y="260" width="24" height="68" rx="2" fill="#0a3c1e" />
          <rect x="422" y="242" width="17" height="86" rx="2" fill="#146032" />
          <rect x="441" y="258" width="22" height="70" rx="2" fill="#0c4624" />
        </g>
        <!-- Row 3 books -->
        <g>
          <rect x="314" y="356" width="18" height="72" rx="2" fill="#0b4623" />
          <rect x="334" y="344" width="23" height="84" rx="2" fill="#146032" />
          <rect x="359" y="362" width="16" height="66" rx="2" fill="#0a3e1f" />
          <rect x="377" y="350" width="20" height="78" rx="2" fill="#1a6938" />
          <rect x="399" y="366" width="18" height="62" rx="2" fill="#0d4d26" />
          <rect x="419" y="348" width="22" height="80" rx="2" fill="#0a3c1e" />
          <rect x="443" y="360" width="20" height="68" rx="2" fill="#176336" />
        </g>
        <!-- Row 4 books (behind lamp glow) -->
        <g>
          <rect x="308" y="454" width="20" height="74" rx="2" fill="#0c4624" />
          <rect x="330" y="444" width="18" height="84" rx="2" fill="#156033" />
          <rect x="350" y="462" width="22" height="66" rx="2" fill="#0a3d1f" />
          <rect x="374" y="450" width="17" height="78" rx="2" fill="#12582e" />
          <rect x="393" y="460" width="22" height="68" rx="2" fill="#0b4522" />
          <rect x="417" y="442" width="20" height="86" rx="2" fill="#1a6938" />
          <rect x="439" y="456" width="22" height="72" rx="2" fill="#0a3c1e" />
        </g>
        <!-- Row 5 books -->
        <g>
          <rect x="312" y="554" width="22" height="66" rx="2" fill="#0a3d1f" />
          <rect x="336" y="546" width="17" height="74" rx="2" fill="#146032" />
          <rect x="355" y="560" width="20" height="60" rx="2" fill="#0d4d26" />
          <rect x="377" y="550" width="23" height="70" rx="2" fill="#0a3e1f" />
          <rect x="402" y="558" width="17" height="62" rx="2" fill="#176336" />
          <rect x="421" y="544" width="22" height="76" rx="2" fill="#0b4623" />
          <rect x="445" y="556" width="18" height="64" rx="2" fill="#12582e" />
        </g>
      </g>

      <!-- Desk -->
      <path d="M0 588 L480 548 L480 820 L0 820 Z" fill="url(#ob-desk)" />
      <path d="M0 588 L480 548 L480 572 L0 614 Z" fill="#1b5b33" opacity="0.55" />

      <!-- Warm lamp light -->
      <ellipse cx="168" cy="560" rx="215" ry="175" fill="url(#ob-warm)" />
      <ellipse cx="168" cy="500" rx="125" ry="110" fill="url(#ob-glow)" />

      <!-- Desk lamp -->
      <g>
        <ellipse cx="170" cy="592" rx="48" ry="11" fill="#0a3f20" />
        <ellipse cx="170" cy="587" rx="34" ry="8" fill="#146033" />
        <path d="M170 584 L170 492 Q170 458 138 454" fill="none" stroke="#1d6e3d" stroke-width="7" stroke-linecap="round" />
        <path d="M108 470 Q112 422 166 416 Q214 420 218 470 Q194 492 108 470 Z" fill="#0c4f29" stroke="#1f7240" stroke-width="2" />
        <ellipse cx="164" cy="470" rx="47" ry="12" fill="#f7d978" />
        <ellipse cx="164" cy="472" rx="30" ry="7" fill="#fff5c4" />
      </g>

      <!-- Stack of books on the desk -->
      <g>
        <ellipse cx="106" cy="604" rx="86" ry="12" fill="#021a0c" opacity="0.45" />
        <rect x="42" y="578" width="128" height="22" rx="3" fill="#cbb58b" />
        <rect x="46" y="581" width="118" height="16" rx="2" fill="#f1e3c2" />
        <rect x="42" y="578" width="15" height="22" rx="3" fill="#b79d6c" />
        <rect x="51" y="554" width="116" height="22" rx="3" fill="#d6c094" />
        <rect x="56" y="558" width="104" height="14" rx="2" fill="#f7ecd2" />
        <rect x="51" y="554" width="14" height="22" rx="3" fill="#a98c5b" />
        <rect x="64" y="532" width="94" height="20" rx="3" fill="#c8a972" />
        <rect x="70" y="536" width="82" height="12" rx="2" fill="#f4e5c3" />
        <rect x="64" y="532" width="13" height="20" rx="3" fill="#9f814e" />
      </g>

      <!-- Chair silhouette -->
      <g opacity="0.9">
        <path d="M330 610 Q355 574 402 580 L454 590 Q474 594 472 620 L452 746 Q446 772 420 774 L350 778 Q326 778 322 752 L310 650 Q306 622 330 610 Z" fill="#06351a" stroke="#155b31" stroke-width="3" />
        <path d="M344 736 Q390 720 448 734 L438 820 L352 820 Z" fill="#052a14" />
      </g>

      <!-- Soft vignette for readability -->
      <rect width="480" height="360" fill="url(#ob-top-shade)" />
      <rect y="360" width="480" height="460" fill="url(#ob-bottom-shade)" />
    </svg>
  </div>

  <div class="onboarding-content">
    <div class="brand-block ks-fade-up">
      <Logo size={66} variant="white" />
      <h1>KitabSetu</h1>
      <p>Library Management</p>
    </div>

    <div class="bottom-block ks-fade-up">
      <h2>Study · Join · Manage</h2>
      <p class="lead">A simple and smart library app for students. Join your library, pay fees, access documents and more.</p>
      <div class="dots" aria-hidden="true"><span class="active"></span><span></span><span></span></div>
      <a class="cta" href="/app/get-started">Get Started <ArrowRight size={18} strokeWidth={2.5} /></a>
    </div>
  </div>
</div>

<style>
  .onboarding {
    position: relative;
    display: flex;
    flex-direction: column;
    flex: 1;
    min-height: 100vh;
    min-height: 100dvh;
    overflow: hidden;
    background: #042412;
    color: #fff;
  }
  @media (min-width: 560px) {
    .onboarding { min-height: calc(100vh - 40px); }
  }
  .scene { position: absolute; inset: 0; }
  .scene svg { width: 100%; height: 100%; display: block; }
  .onboarding-content {
    position: relative;
    z-index: 1;
    display: flex;
    flex: 1;
    flex-direction: column;
    padding: clamp(40px, 10vh, 94px) 22px calc(24px + env(safe-area-inset-bottom));
  }
  .brand-block { text-align: center; }
  .brand-block :global(svg) { margin: 0 auto 8px; filter: drop-shadow(0 6px 14px rgba(0, 0, 0, 0.35)); }
  .brand-block h1 {
    margin: 0;
    font-size: 33px;
    font-weight: 800;
    letter-spacing: -0.02em;
    line-height: 1.1;
    text-shadow: 0 2px 14px rgba(0, 0, 0, 0.35);
  }
  .brand-block p {
    margin: 6px 0 0;
    font-size: 15px;
    font-weight: 500;
    letter-spacing: 0.01em;
    color: rgba(255, 255, 255, 0.88);
  }
  .bottom-block { margin-top: auto; padding-top: 34px; text-align: center; }
  .bottom-block h2 {
    margin: 0;
    font-size: 22px;
    font-weight: 800;
    letter-spacing: -0.01em;
  }
  .lead {
    max-width: 330px;
    margin: 10px auto 0;
    font-size: 12.5px;
    line-height: 1.58;
    color: rgba(255, 255, 255, 0.86);
  }
  .dots { display: flex; align-items: center; justify-content: center; gap: 7px; margin: 16px 0 18px; }
  .dots span { width: 7px; height: 7px; border-radius: 999px; background: rgba(255, 255, 255, 0.32); }
  .dots span.active { width: 8px; height: 8px; background: #fff; }
  .cta {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    width: 100%;
    min-height: 52px;
    border-radius: 14px;
    background: #f7fcf8;
    color: #093b1d;
    font-size: 15px;
    font-weight: 800;
    text-decoration: none;
    box-shadow: 0 10px 24px rgba(1, 18, 9, 0.35);
  }
  .cta:active { transform: scale(0.992); }
</style>
