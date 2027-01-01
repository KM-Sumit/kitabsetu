<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import {
    ArrowLeft, ArrowRight, BookOpen, CalendarDays, Check, ChevronDown, Eye, EyeOff,
    LibraryBig, LoaderCircle, LockKeyhole, MapPin, Phone, ShieldCheck, Upload, UserRound,
  } from 'lucide-svelte';
  import { formatCurrency } from '$lib/format';

  let { data } = $props();

  type StepNumber = 1 | 2 | 3 | 4;
  type UploadKind = 'aadhaar_front' | 'aadhaar_back' | 'photo';
  type UploadState = {
    id: string;
    name: string;
    sizeBytes: number;
    preview: string;
    uploading: boolean;
    error: string;
  };

  const steps = [
    { n: 1 as const, label: 'Personal Details' },
    { n: 2 as const, label: 'Documents' },
    { n: 3 as const, label: 'Contact & Guardian' },
    { n: 4 as const, label: 'Fees' },
  ];

  const phonePattern = /^(?:(?:\+91|91|0)[ -]?)?[6-9]\d{9}$/;

  let step = $state<StepNumber>(1);
  let registrationId = $state('');
  let showPassword = $state(false);
  let submitting = $state(false);
  let verifying = $state(false);
  let errorMessage = $state('');
  let infoMessage = $state('');
  let fieldErrors = $state<Record<string, string>>({});
  let manualResult = $state<{ name: string; message: string } | null>(null);

  let fullName = $state('');
  let dateOfBirth = $state('');
  let gender = $state('');
  let address = $state('');
  let aadhaarNumber = $state('');
  let mobile = $state('');
  let guardianMobile = $state('');
  let guardianName = $state('');
  let guardianRelation = $state('');
  let libraryId = $state('');
  let password = $state('');
  let privacyAccepted = $state(false);
  let ageConfirmed = $state(false);

  let uploads = $state<Record<UploadKind, UploadState>>({
    aadhaar_front: { id: '', name: '', sizeBytes: 0, preview: '', uploading: false, error: '' },
    aadhaar_back: { id: '', name: '', sizeBytes: 0, preview: '', uploading: false, error: '' },
    photo: { id: '', name: '', sizeBytes: 0, preview: '', uploading: false, error: '' },
  });

  const uploadCards: Array<{ kind: UploadKind; title: string; hint: string; maxLabel: string; maxBytes: number; optional?: boolean }> = [
    { kind: 'aadhaar_front', title: 'Aadhaar Card', hint: 'Front side (JPG/PNG)', maxLabel: 'Max 5 MB', maxBytes: 5 * 1024 * 1024 },
    { kind: 'aadhaar_back', title: 'Aadhaar Card (Back)', hint: 'Back side (JPG/PNG)', maxLabel: 'Max 5 MB', maxBytes: 5 * 1024 * 1024, optional: true },
    { kind: 'photo', title: 'Your Photo', hint: 'Passport size (JPG/PNG)', maxLabel: 'Max 2 MB', maxBytes: 2 * 1024 * 1024 },
  ];

  onMount(() => {
    registrationId = crypto.randomUUID();
  });

  onDestroy(() => {
    for (const upload of Object.values(uploads)) {
      if (upload.preview.startsWith('blob:')) URL.revokeObjectURL(upload.preview);
    }
  });

  const feeLabel = $derived(formatCurrency(data.fee));
  const selectedLibrary = $derived(data.libraries.find((library) => library.id === libraryId));

  function firstError(errors: Record<string, string>) {
    return Object.values(errors)[0] ?? '';
  }

  function errorsForStep(target: StepNumber): Record<string, string> {
    const errors: Record<string, string> = {};
    if (target === 1) {
      if (fullName.trim().length < 2) errors.fullName = 'Enter your full name.';
      if (dateOfBirth) {
        const dob = new Date(`${dateOfBirth}T12:00:00`);
        if (Number.isNaN(dob.getTime()) || dob.getTime() > Date.now()) errors.dateOfBirth = 'Enter a valid date of birth.';
      }
      if (!gender) errors.gender = 'Select your gender.';
      if (address.trim().length < 5) errors.address = 'Enter your full address.';
    }
    if (target === 2) {
      for (const card of uploadCards) {
        const upload = uploads[card.kind];
        if (upload.uploading) errors[card.kind] = `Wait for ${card.title} to finish uploading.`;
        else if (!card.optional && !upload.id) errors[card.kind] = `Upload ${card.title.toLowerCase()}.`;
      }
      if (!/^\d{12}$/.test(aadhaarNumber.replace(/\s/g, ''))) errors.aadhaarNumber = 'Enter the 12 digit Aadhaar number.';
    }
    if (target === 3) {
      if (!phonePattern.test(mobile.trim())) errors.mobile = 'Enter a valid 10 digit mobile number.';
      if (!phonePattern.test(guardianMobile.trim())) errors.guardianMobile = 'Enter a valid guardian mobile number.';
      if (guardianName.trim().length < 2) errors.guardianName = 'Enter your guardian’s name.';
      if (!guardianRelation) errors.guardianRelation = 'Select your guardian’s relation.';
      if (!libraryId) errors.libraryId = 'Choose your library.';
      if (password.length < 6) errors.password = 'Create a password with at least 6 characters.';
    }
    if (target === 4) {
      if (!privacyAccepted) errors.privacyAccepted = 'Accept the Privacy Policy and Terms to continue.';
      if (!ageConfirmed) errors.ageConfirmed = 'Confirm the age or guardian authorization.';
    }
    return errors;
  }

  function goToStep(target: StepNumber) {
    step = target;
    errorMessage = '';
    fieldErrors = {};
    infoMessage = '';
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function next() {
    const errors = errorsForStep(step);
    fieldErrors = errors;
    if (Object.keys(errors).length) {
      errorMessage = firstError(errors);
      return;
    }
    infoMessage = '';
    if (step < 4) goToStep((step + 1) as StepNumber);
  }

  function back() {
    errorMessage = '';
    fieldErrors = {};
    infoMessage = '';
    if (step > 1) goToStep((step - 1) as StepNumber);
    else window.location.assign('/app/get-started');
  }

  function stepForField(field: string): StepNumber {
    if (['fullName', 'dateOfBirth', 'gender', 'address'].includes(field)) return 1;
    if (['uploads', 'aadhaarNumber', 'aadhaar_front', 'aadhaar_back', 'photo'].includes(field)) return 2;
    if (['mobile', 'guardianMobile', 'guardianName', 'guardianRelation', 'libraryId', 'password'].includes(field)) return 3;
    return 4;
  }

  async function uploadFile(kind: UploadKind, event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    const card = uploadCards.find((item) => item.kind === kind)!;
    if (!['image/jpeg', 'image/png'].includes(file.type)) {
      uploads[kind] = { ...uploads[kind], error: 'Choose a JPG or PNG image.' };
      return;
    }
    if (file.size > card.maxBytes) {
      uploads[kind] = { ...uploads[kind], error: `File is too large. ${card.maxLabel}.` };
      return;
    }
    if (!registrationId) {
      uploads[kind] = { ...uploads[kind], error: 'Upload session is not ready. Please wait a moment.' };
      return;
    }
    if (uploads[kind].preview.startsWith('blob:')) URL.revokeObjectURL(uploads[kind].preview);
    const preview = URL.createObjectURL(file);
    uploads[kind] = { id: '', name: file.name, sizeBytes: file.size, preview, uploading: true, error: '' };
    fieldErrors = { ...fieldErrors, [kind]: '' };
    try {
      const body = new FormData();
      body.set('registrationId', registrationId);
      body.set('kind', kind);
      body.set('file', file);
      const response = await fetch('/app/register/upload', { method: 'POST', body });
      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.id) throw new Error(result?.message || result?.error || 'Could not upload this file.');
      uploads[kind] = { id: result.id, name: result.name || file.name, sizeBytes: result.sizeBytes || file.size, preview, uploading: false, error: '' };
    } catch (cause) {
      uploads[kind] = {
        ...uploads[kind],
        uploading: false,
        error: cause instanceof Error ? cause.message : 'Could not upload this file. Try again.',
      };
    }
  }

  function loadRazorpay(): Promise<void> {
    return new Promise((resolve, reject) => {
      const existing = document.querySelector<HTMLScriptElement>('script[data-razorpay-checkout]');
      if (existing && (existing.dataset.loaded === 'true' || (window as unknown as { Razorpay?: unknown }).Razorpay)) {
        resolve();
        return;
      }
      if (existing) {
        existing.addEventListener('load', () => resolve(), { once: true });
        existing.addEventListener('error', () => reject(new Error('Could not load the payment window.')), { once: true });
        return;
      }
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.async = true;
      script.dataset.razorpayCheckout = 'true';
      script.onload = () => { script.dataset.loaded = 'true'; resolve(); };
      script.onerror = () => reject(new Error('Could not load the payment window. Check your connection and try again.'));
      document.head.appendChild(script);
    });
  }

  async function openCheckout(order: Record<string, unknown>) {
    try {
      await loadRazorpay();
    } catch (cause) {
      submitting = false;
      errorMessage = cause instanceof Error ? cause.message : 'Could not load the payment window.';
      return;
    }
    const RazorpayCtor = (window as unknown as {
      Razorpay?: new (options: Record<string, unknown>) => {
        open: () => void;
        on: (event: string, handler: () => void) => void;
      };
    }).Razorpay;
    if (!RazorpayCtor) {
      submitting = false;
      errorMessage = 'Could not open the payment window. Please try again.';
      return;
    }
    const checkout = new RazorpayCtor({
      key: order.keyId,
      amount: order.amount,
      currency: order.currency,
      order_id: order.orderId,
      name: order.name,
      description: order.description,
      prefill: order.prefill,
      notes: order.notes,
      theme: { color: '#0b7a38' },
      handler: async (response: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) => {
        verifying = true;
        errorMessage = '';
        try {
          const verify = await fetch('/app/register/verify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(response),
          });
          const result = await verify.json().catch(() => null);
          if (!verify.ok || !result?.ok) throw new Error(result?.message || result?.error || 'Payment could not be verified.');
          window.location.assign(result.redirect || '/app/registration-complete');
        } catch (cause) {
          verifying = false;
          submitting = false;
          errorMessage = cause instanceof Error ? cause.message : 'Payment could not be verified. Please try again.';
        }
      },
      modal: {
        ondismiss: () => {
          if (verifying) return;
          submitting = false;
          infoMessage = 'Payment was cancelled. You can tap Pay to try again.';
        },
      },
    });
    checkout.on('payment.failed', () => {
      verifying = false;
      submitting = false;
      errorMessage = 'The payment did not go through. Please try again.';
    });
    checkout.open();
  }

  async function pay() {
    if (submitting) return;
    const allErrors: Record<string, string> = {};
    for (const target of [1, 2, 3, 4] as StepNumber[]) {
      const errors = errorsForStep(target);
      if (Object.keys(errors).length) {
        Object.assign(allErrors, errors);
        step = target;
        break;
      }
    }
    fieldErrors = allErrors;
    if (Object.keys(allErrors).length) {
      errorMessage = firstError(allErrors);
      return;
    }
    errorMessage = '';
    infoMessage = '';
    submitting = true;
    try {
      const response = await fetch('/app/register/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          registrationId,
          fullName: fullName.trim(),
          dateOfBirth,
          gender,
          address: address.trim(),
          aadhaarNumber: aadhaarNumber.replace(/\s/g, ''),
          mobile: mobile.trim(),
          guardianMobile: guardianMobile.trim(),
          guardianName: guardianName.trim(),
          guardianRelation,
          libraryId,
          password,
          uploads: {
            aadhaar_front: uploads.aadhaar_front.id,
            ...(uploads.aadhaar_back.id ? { aadhaar_back: uploads.aadhaar_back.id } : {}),
            photo: uploads.photo.id,
          },
          privacyAccepted,
          ageConfirmed,
        }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.ok) {
        const errors = result?.errors && typeof result.errors === 'object' ? result.errors as Record<string, string> : {};
        if (Object.keys(errors).length) {
          fieldErrors = errors;
          const firstField = Object.keys(errors)[0];
          step = stepForField(firstField);
          errorMessage = firstError(errors);
        } else {
          errorMessage = result?.message || result?.error || 'Registration could not be completed. Please try again.';
        }
        submitting = false;
        return;
      }
      if (result.mode === 'razorpay') {
        await openCheckout(result as Record<string, unknown>);
        return;
      }
      manualResult = { name: result.name || fullName.trim(), message: result.message || 'Registration saved.' };
      submitting = false;
    } catch {
      errorMessage = 'Could not connect to the server. Check your internet connection and try again.';
      submitting = false;
    }
  }
</script>

<svelte:head>
  <title>Create Student Account · KitabSetu</title>
</svelte:head>

{#if manualResult}
  <div class="ks-screen ks-screen-white">
    <div class="ks-topbar">
      <a class="ks-back" href="/app" aria-label="Back to home"><ArrowLeft size={22} /></a>
      <span class="ks-topbar-title">Registration Submitted</span>
      <span class="ks-topbar-spacer"></span>
    </div>
    <div class="success-wrap ks-fade-up">
      <div class="success-icon"><Check size={44} strokeWidth={3} /></div>
      <h1>Registration Saved!</h1>
      <p class="ks-page-subtitle center">{manualResult.message}</p>
      <div class="ks-card ks-card-pad ks-card-soft next-card">
        <h2 class="ks-section-title">What happens next?</h2>
        <ul class="next-list">
          <li><span>1</span><span>Your library team reviews your details and documents.</span></li>
          <li><span>2</span><span>They confirm your fee and activate your student account.</span></li>
          <li><span>3</span><span>Sign in with your mobile number and password to access the app.</span></li>
        </ul>
      </div>
      <a class="ks-btn ks-btn-primary" href="/app/login">Go to Sign In <ArrowRight size={18} /></a>
      <a class="ks-btn ks-btn-light" href="/app">Back to Home</a>
    </div>
  </div>
{:else}
  <div class="ks-screen ks-screen-white">
    <div class="ks-topbar">
      <button type="button" class="ks-back" onclick={back} aria-label={step === 1 ? 'Back to get started' : 'Previous step'}>
        <ArrowLeft size={22} />
      </button>
      <span class="ks-topbar-title">Create Student Account</span>
      <span class="ks-topbar-spacer"></span>
    </div>

    <div class="ks-scroll register-scroll">
      <div class="ks-stepper" aria-label="Registration progress">
        {#each steps as item}
          <div class:active={step === item.n} class="ks-step" aria-current={step === item.n ? 'step' : undefined}>
            <span class="ks-step-dot">{item.n}</span>
            <span class="ks-step-label">{item.label}</span>
          </div>
        {/each}
      </div>

      {#if errorMessage}
        <p class="ks-alert ks-alert-error step-alert" role="alert">{errorMessage}</p>
      {/if}
      {#if infoMessage}
        <p class="ks-alert ks-alert-info step-alert" role="status">{infoMessage}</p>
      {/if}

      {#if step === 1}
        <section class="step-body ks-fade-up">
          <h1 class="step-heading">Personal Details</h1>
          <p class="step-sub">Enter your basic information</p>

          <div class="ks-field-stack">
            <label class="ks-field" class:has-error={fieldErrors.fullName}>
              <span class="ks-field-icon"><UserRound size={19} /></span>
              <span class="ks-field-inner">
                <span class="ks-field-label">Full Name <span class="req">*</span></span>
                <input name="fullName" type="text" autocomplete="name" placeholder="Enter your full name" bind:value={fullName} maxlength="100" />
              </span>
            </label>

            <label class="ks-field">
              <span class="ks-field-icon"><CalendarDays size={19} /></span>
              <span class="ks-field-inner">
                <span class="ks-field-label">Date of Birth</span>
                <input name="dateOfBirth" type="date" autocomplete="bday" max={new Date().toISOString().slice(0, 10)} bind:value={dateOfBirth} />
              </span>
            </label>

            <div class="gender-block">
              <span class="ks-label">Gender <span class="req">*</span></span>
              <div class="ks-radio-row" role="radiogroup" aria-label="Gender">
                <label class="ks-radio">
                  <input type="radio" name="gender" value="male" bind:group={gender} />
                  <span class="ks-radio-dot"></span>Male
                </label>
                <label class="ks-radio">
                  <input type="radio" name="gender" value="female" bind:group={gender} />
                  <span class="ks-radio-dot"></span>Female
                </label>
                <label class="ks-radio">
                  <input type="radio" name="gender" value="other" bind:group={gender} />
                  <span class="ks-radio-dot"></span>Other
                </label>
              </div>
            </div>

            <label class="ks-field ks-field-textarea" class:has-error={fieldErrors.address}>
              <span class="ks-field-icon"><MapPin size={19} /></span>
              <span class="ks-field-inner">
                <span class="ks-field-label">Address <span class="req">*</span></span>
                <textarea name="address" rows="2" autocomplete="street-address" placeholder="House / area, city, state" bind:value={address} maxlength="300"></textarea>
              </span>
            </label>
          </div>

          <div class="step-actions">
            <button type="button" class="ks-btn ks-btn-primary" onclick={next}>Next <ArrowRight size={18} /></button>
          </div>
        </section>
      {:else if step === 2}
        <section class="step-body ks-fade-up">
          <h1 class="step-heading">Upload Documents</h1>
          <p class="step-sub">Upload clear and valid documents</p>

          <div class="upload-list">
            {#each uploadCards as card}
              {@const upload = uploads[card.kind]}
              <div class="upload-wrap">
                <label class="upload-card" class:error={upload.error || fieldErrors[card.kind]}>
                  <input class="upload-input" type="file" accept="image/jpeg,image/png" onchange={(event) => uploadFile(card.kind, event)} aria-label={`Upload ${card.title}`} />
                  <span class="upload-icon"><BookOpen size={21} strokeWidth={2.1} /></span>
                  <span class="upload-copy">
                    <strong>
                      {card.title}
                      {#if card.optional}<span class="optional-tag">Optional</span>{:else}<span class="req">*</span>{/if}
                    </strong>
                    <small>{card.hint}</small>
                    <small>{card.maxLabel}</small>
                  </span>
                  <span class="upload-preview" class:done={Boolean(upload.id)}>
                    {#if upload.uploading}
                      <LoaderCircle size={22} class="spin" />
                    {:else if upload.preview}
                      <img src={upload.preview} alt="" />
                    {:else}
                      <Upload size={20} />
                    {/if}
                    {#if upload.id}
                      <span class="upload-check" aria-label="Uploaded"><Check size={12} strokeWidth={3.2} /></span>
                    {/if}
                  </span>
                </label>
                {#if upload.error || fieldErrors[card.kind]}
                  <p class="field-error" role="alert">{upload.error || fieldErrors[card.kind]}</p>
                {:else if upload.id}
                  <p class="upload-done"><Check size={13} strokeWidth={3} /> {upload.name} uploaded</p>
                {/if}
              </div>
            {/each}
          </div>

          <div class="ks-field-stack aadhaar-field">
            <label class="ks-field" class:has-error={fieldErrors.aadhaarNumber}>
              <span class="ks-field-icon"><ShieldCheck size={19} /></span>
              <span class="ks-field-inner">
                <span class="ks-field-label">Aadhaar Number <span class="req">*</span></span>
                <input
                  name="aadhaarNumber"
                  type="text"
                  inputmode="numeric"
                  autocomplete="off"
                  placeholder="12 digit Aadhaar number"
                  maxlength="12"
                  bind:value={aadhaarNumber}
                />
              </span>
            </label>
            <p class="field-help">Your Aadhaar number is encrypted and stored securely. Only the last 4 digits are ever shown.</p>
          </div>

          <div class="step-actions step-actions-row">
            <button type="button" class="ks-btn ks-btn-light" onclick={back}><ArrowLeft size={18} /> Back</button>
            <button type="button" class="ks-btn ks-btn-primary" onclick={next}>Next <ArrowRight size={18} /></button>
          </div>
        </section>
      {:else if step === 3}
        <section class="step-body ks-fade-up">
          <h1 class="step-heading">Contact Information</h1>
          <p class="step-sub">Add your mobile numbers</p>

          <div class="ks-field-stack">
            <label class="ks-field" class:has-error={fieldErrors.mobile}>
              <span class="ks-field-icon"><Phone size={19} /></span>
              <span class="ks-field-inner">
                <span class="ks-field-label">Your Mobile Number <span class="req">*</span></span>
                <input name="mobile" type="tel" inputmode="numeric" autocomplete="tel" placeholder="9876543210" maxlength="14" bind:value={mobile} />
              </span>
            </label>

            <label class="ks-field" class:has-error={fieldErrors.guardianMobile}>
              <span class="ks-field-icon"><Phone size={19} /></span>
              <span class="ks-field-inner">
                <span class="ks-field-label">Father’s / Guardian’s Mobile <span class="req">*</span></span>
                <input name="guardianMobile" type="tel" inputmode="numeric" placeholder="9821234567" maxlength="14" bind:value={guardianMobile} />
              </span>
            </label>
          </div>

          <h2 class="step-heading section-gap">Guardian Details</h2>

          <div class="ks-field-stack">
            <label class="ks-field" class:has-error={fieldErrors.guardianName}>
              <span class="ks-field-icon"><UserRound size={19} /></span>
              <span class="ks-field-inner">
                <span class="ks-field-label">Father’s / Guardian’s Name <span class="req">*</span></span>
                <input name="guardianName" type="text" placeholder="Enter guardian’s name" maxlength="100" bind:value={guardianName} />
              </span>
            </label>

            <label class="ks-field ks-select-field" class:has-error={fieldErrors.guardianRelation}>
              <span class="ks-field-icon"><UserRound size={19} /></span>
              <span class="ks-field-inner">
                <span class="ks-field-label">Relation <span class="req">*</span></span>
                <select name="guardianRelation" bind:value={guardianRelation} required>
                  <option value="" disabled>Select relation</option>
                  <option value="father">Father</option>
                  <option value="mother">Mother</option>
                  <option value="guardian">Guardian</option>
                  <option value="brother">Brother</option>
                  <option value="sister">Sister</option>
                  <option value="other">Other</option>
                </select>
              </span>
              <ChevronDown size={18} class="ks-field-select-chevron" />
            </label>

            <label class="ks-field ks-select-field" class:has-error={fieldErrors.libraryId}>
              <span class="ks-field-icon"><LibraryBig size={19} /></span>
              <span class="ks-field-inner">
                <span class="ks-field-label">Choose Your Library <span class="req">*</span></span>
                <select name="libraryId" bind:value={libraryId} required>
                  <option value="" disabled>Select your library</option>
                  {#each data.libraries as library}
                    <option value={library.id}>{library.name} · {library.place}</option>
                  {/each}
                </select>
              </span>
              <ChevronDown size={18} class="ks-field-select-chevron" />
            </label>
            {#if !data.libraries.length}
              <p class="ks-alert ks-alert-warn" role="status">No library is accepting online registrations yet. Please try again later.</p>
            {/if}

            <label class="ks-field" class:has-error={fieldErrors.password}>
              <span class="ks-field-icon"><LockKeyhole size={19} /></span>
              <span class="ks-field-inner">
                <span class="ks-field-label">Create Password <span class="req">*</span></span>
                <input
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autocomplete="new-password"
                  placeholder="At least 6 characters"
                  bind:value={password}
                />
              </span>
              <button type="button" class="ks-field-action" onclick={() => (showPassword = !showPassword)} aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword}>
                {#if showPassword}<EyeOff size={19} />{:else}<Eye size={19} />{/if}
              </button>
            </label>
            <p class="field-help">You will use your mobile number and this password to sign in.</p>
          </div>

          <div class="step-actions step-actions-row">
            <button type="button" class="ks-btn ks-btn-light" onclick={back}><ArrowLeft size={18} /> Back</button>
            <button type="button" class="ks-btn ks-btn-primary" onclick={next}>Next <ArrowRight size={18} /></button>
          </div>
        </section>
      {:else}
        <section class="step-body ks-fade-up">
          <h1 class="step-heading">Pay Library Fees</h1>
          <p class="step-sub">Complete your registration by paying the library fee.</p>

          <div class="fee-card">
            <div class="fee-head">
              <span class="fee-icon"><BookOpen size={24} strokeWidth={2} /></span>
              <div>
                <div class="fee-title">Library Fee</div>
                <div class="fee-amount">{feeLabel}</div>
                <div class="fee-valid">Valid for 1 Month</div>
              </div>
            </div>
            <div class="fee-divider"></div>
            <ul class="fee-benefits">
              <li><span><Check size={13} strokeWidth={3} /></span>Library access</li>
              <li><span><Check size={13} strokeWidth={3} /></span>Seat allocation</li>
              <li><span><Check size={13} strokeWidth={3} /></span>Attendance tracking</li>
              <li><span><Check size={13} strokeWidth={3} /></span>Documents &amp; notices</li>
            </ul>
          </div>

          {#if selectedLibrary}
            <p class="selected-library">Joining <strong>{selectedLibrary.name}</strong>{selectedLibrary.place ? ` · ${selectedLibrary.place}` : ''}</p>
          {/if}

          {#if !data.razorpayConfigured}
            <p class="ks-alert ks-alert-info pay-note" role="status">
              Online payment is not available right now. Submitting will save your registration and send it to your library team to confirm your fee.
            </p>
          {/if}

          <div class="consent-stack">
            <label class="ks-check">
              <input type="checkbox" bind:checked={privacyAccepted} />
              <span class="ks-check-box"><Check size={12} strokeWidth={3.4} /></span>
              <span>I have read and agree to the <a class="ks-link" href="/privacy" target="_blank" rel="noopener">Privacy Policy</a> and Terms.</span>
            </label>
            <label class="ks-check">
              <input type="checkbox" bind:checked={ageConfirmed} />
              <span class="ks-check-box"><Check size={12} strokeWidth={3.4} /></span>
              <span>I meet the applicable age requirement, or my parent/guardian has reviewed and authorized this account.</span>
            </label>
          </div>

          <div class="step-actions final-actions">
            <button type="button" class="ks-btn ks-btn-primary pay-btn" onclick={pay} disabled={submitting}>
              {#if submitting}
                <LoaderCircle size={18} class="spin" /> {verifying ? 'Verifying payment…' : 'Please wait…'}
              {:else}
                {data.razorpayConfigured ? `Pay ${feeLabel}` : 'Submit Registration'}
              {/if}
            </button>
            <button type="button" class="ks-btn ks-btn-light" onclick={back} disabled={submitting}>
              <ArrowLeft size={18} /> Back
            </button>
          </div>
        </section>
      {/if}
    </div>
  </div>
{/if}

<style>
  .register-scroll { padding-top: 4px; }
  .step-alert { margin: 10px 0 0; }
  .step-body { padding-top: 22px; }
  .step-heading { margin: 0; font-size: 22px; line-height: 1.18; font-weight: 800; letter-spacing: -0.025em; color: #111c15; }
  .step-sub { margin: 5px 0 0; font-size: 13.5px; line-height: 1.45; color: #65746a; }
  .step-body .ks-field-stack { margin-top: 20px; }
  .section-gap { margin-top: 24px; }
  .gender-block { padding: 2px 2px 0; }
  .ks-field.has-error { border-color: #e08a8a; box-shadow: 0 0 0 3px rgba(192, 57, 43, 0.08); }
  .ks-field.ks-field-textarea { align-items: flex-start; padding-top: 10px; }
  .ks-field.ks-field-textarea .ks-field-icon { margin-top: 3px; }
  .ks-field.ks-field-textarea textarea { min-height: 40px; line-height: 1.4; }
  .ks-select-field select { color: #111c15; }
  .ks-select-field select:has(option[value='']:checked) { color: #9ca8a0; }
  .step-actions { display: grid; gap: 12px; margin-top: 26px; padding-bottom: 10px; }
  .step-actions-row { grid-template-columns: 0.72fr 1.28fr; }
  .field-error { margin: 7px 4px 0; font-size: 11.5px; font-weight: 600; color: #c0392b; }
  .field-help { margin: -4px 4px 0; font-size: 11.5px; line-height: 1.45; color: #6d7d72; }
  .upload-list { display: grid; gap: 13px; margin-top: 20px; }
  .upload-wrap { display: grid; gap: 0; }
  .upload-card {
    position: relative;
    display: flex;
    align-items: center;
    gap: 12px;
    min-height: 92px;
    padding: 13px 13px;
    border: 1px solid #e0e8e2;
    border-radius: 16px;
    background: #fff;
    box-shadow: 0 2px 8px rgba(10, 48, 25, 0.035);
    cursor: pointer;
    transition: border-color 0.15s ease, box-shadow 0.15s ease;
  }
  .upload-card:hover { border-color: #b9d8c4; }
  .upload-card:focus-within { border-color: #2c9c55; box-shadow: 0 0 0 3px rgba(26, 146, 71, 0.12); }
  .upload-card.error { border-color: #e08a8a; }
  .upload-input { position: absolute; width: 1px; height: 1px; opacity: 0; overflow: hidden; pointer-events: none; }
  .upload-icon {
    display: grid;
    place-items: center;
    width: 46px;
    height: 46px;
    flex: none;
    border-radius: 13px;
    background: #e7f5ea;
    color: #0c7a39;
  }
  .upload-copy { display: flex; flex-direction: column; gap: 2px; min-width: 0; flex: 1; }
  .upload-copy strong { font-size: 13.5px; font-weight: 800; color: #16271c; line-height: 1.25; }
  .upload-copy strong .req { color: #d54646; }
  .upload-copy strong .optional-tag {
    margin-left: 4px;
    padding: 1px 6px;
    border-radius: 999px;
    background: #eef5f0;
    color: #4d6b57;
    font-size: 10px;
    font-weight: 700;
    letter-spacing: 0.02em;
    vertical-align: 1px;
  }
  .upload-copy small { font-size: 11px; line-height: 1.38; color: #6b7a6f; }
  .upload-preview {
    position: relative;
    display: grid;
    place-items: center;
    width: 78px;
    height: 62px;
    flex: none;
    overflow: visible;
    border: 1px solid #e2e9e4;
    border-radius: 10px;
    background: #f3f7f4;
    color: #68796d;
  }
  .upload-preview img { width: 100%; height: 100%; object-fit: cover; border-radius: 9px; display: block; }
  .upload-preview.done { border-color: #9fd3ae; }
  .upload-check {
    position: absolute;
    top: -8px;
    right: -8px;
    display: grid;
    place-items: center;
    width: 22px;
    height: 22px;
    border: 2px solid #fff;
    border-radius: 999px;
    background: #0e8a3f;
    color: #fff;
    box-shadow: 0 3px 8px rgba(14, 138, 63, 0.28);
  }
  .upload-done {
    display: flex;
    align-items: center;
    gap: 5px;
    margin: 7px 4px 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 11px;
    font-weight: 600;
    color: #0a6a31;
  }
  .aadhaar-field { margin-top: 20px; }
  .fee-card {
    margin-top: 20px;
    padding: 18px 18px 16px;
    border: 1px solid #d6ecdc;
    border-radius: 20px;
    background: linear-gradient(155deg, #f1faf3 0%, #eaf6ee 100%);
    box-shadow: 0 8px 22px rgba(10, 78, 36, 0.05);
  }
  .fee-head { display: flex; align-items: center; gap: 13px; }
  .fee-icon {
    display: grid;
    place-items: center;
    width: 48px;
    height: 48px;
    flex: none;
    border-radius: 14px;
    background: #e0f3e5;
    color: #0b7a38;
  }
  .fee-title { font-size: 13.5px; font-weight: 700; color: #1a2e20; }
  .fee-amount { margin-top: 1px; font-size: 27px; line-height: 1.1; font-weight: 800; letter-spacing: -0.03em; color: #0b2716; }
  .fee-valid { margin-top: 3px; font-size: 11.5px; font-weight: 500; color: #5c6f62; }
  .fee-divider { height: 1px; margin: 14px 0 13px; background: #d9eadf; }
  .fee-benefits { display: grid; gap: 11px; margin: 0; padding: 0 2px; list-style: none; }
  .fee-benefits li { display: flex; align-items: center; gap: 10px; font-size: 13px; font-weight: 500; color: #24392b; }
  .fee-benefits li span {
    display: grid;
    place-items: center;
    width: 20px;
    height: 20px;
    flex: none;
    border-radius: 999px;
    background: #0f8c41;
    color: #fff;
  }
  .selected-library { margin: 13px 4px 0; font-size: 12px; color: #65746a; }
  .selected-library strong { color: #1b3324; font-weight: 700; }
  .pay-note { margin: 14px 0 0; }
  .consent-stack { display: grid; gap: 11px; margin-top: 18px; padding: 0 2px; }
  .final-actions { margin-top: 20px; }
  .pay-btn { min-height: 54px; font-size: 15.5px; }
  .spin { animation: ks-spin 0.9s linear infinite; }
  @keyframes ks-spin { to { transform: rotate(360deg); } }
  .success-wrap {
    display: flex;
    flex-direction: column;
    align-items: center;
    flex: 1;
    gap: 14px;
    padding: 34px 22px calc(30px + env(safe-area-inset-bottom));
  }
  .success-icon {
    display: grid;
    place-items: center;
    width: 92px;
    height: 92px;
    margin-top: 12px;
    border-radius: 999px;
    background: linear-gradient(160deg, #18a24d, #0a6f34);
    color: #fff;
    box-shadow: 0 14px 34px rgba(11, 122, 56, 0.3);
  }
  .success-wrap h1 { margin: 8px 0 0; font-size: 25px; font-weight: 800; letter-spacing: -0.025em; color: #111c15; }
  .success-wrap .center { text-align: center; margin: 0; max-width: 320px; }
  .next-card { width: 100%; margin-top: 10px; }
  .next-list { display: grid; gap: 11px; margin: 13px 0 0; padding: 0; list-style: none; }
  .next-list li { display: flex; align-items: flex-start; gap: 10px; font-size: 12.5px; line-height: 1.45; color: #3d5344; }
  .next-list li > span:first-child {
    display: grid;
    place-items: center;
    width: 22px;
    height: 22px;
    flex: none;
    border-radius: 999px;
    background: #0b7a38;
    color: #fff;
    font-size: 11px;
    font-weight: 800;
  }
  .success-wrap .ks-btn { width: 100%; }
</style>
