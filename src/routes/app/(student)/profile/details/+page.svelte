<script lang="ts">
  import { ArrowLeft, Camera, Check, ChevronDown, LoaderCircle } from 'lucide-svelte';
  import { initials } from '$lib/format';
  import { enhance } from '$app/forms';

  let { data, form } = $props();
  let photoPreview = $state('');
  let photoBusy = $state(false);

  function onPhotoPick(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (photoPreview.startsWith('blob:')) URL.revokeObjectURL(photoPreview);
    photoPreview = file ? URL.createObjectURL(file) : '';
  }
</script>

<svelte:head>
  <title>My Details · KitabSetu</title>
</svelte:head>

<div class="ks-screen">
  <div class="ks-scroll details-scroll">
    <div class="ks-topbar details-topbar">
      <a class="ks-back" href="/app/profile" aria-label="Back to profile"><ArrowLeft size={22} /></a>
      <span class="ks-topbar-title">My Details</span>
      <span class="ks-topbar-spacer"></span>
    </div>

    {#if !data.ready}
      <p class="ks-alert ks-alert-info">Your student profile is not linked yet. Contact your library team for help.</p>
    {:else}
      {@const profile = data.profile}
      {#if form?.photoError}
        <p class="ks-alert ks-alert-error details-alert" role="alert">{form.photoError}</p>
      {/if}
      {#if form?.photoSuccess}
        <p class="ks-alert ks-alert-success details-alert" role="status">{form.photoSuccess}</p>
      {/if}

      <form method="POST" action="?/updatePhoto" enctype="multipart/form-data" class="photo-form" use:enhance={() => {
        photoBusy = true;
        return async ({ update }) => { await update(); photoBusy = false; photoPreview = ''; };
      }}>
        <div class="photo-preview ks-avatar">
          {#if photoPreview}
            <img src={photoPreview} alt="New profile photo preview" />
          {:else if profile.photoId}
            <img src={`/app/media/${profile.photoId}`} alt={`${profile.name} profile photo`} />
          {:else}
            {initials(profile.name)}
          {/if}
        </div>
        <label class="photo-pick">
          <input type="file" name="photo" accept="image/jpeg,image/png" required onchange={onPhotoPick} aria-label="Choose profile photo" />
          <span><Camera size={15} /> Choose Photo</span>
        </label>
        <button class="ks-btn ks-btn-outline ks-btn-sm photo-upload" type="submit" disabled={photoBusy}>
          {#if photoBusy}<LoaderCircle size={16} class="spin" /> Uploading…{:else}Update Photo{/if}
        </button>
        <small class="photo-hint">JPG or PNG, up to 2 MB</small>
      </form>

      {#if form?.error}
        <p class="ks-alert ks-alert-error details-alert" role="alert">{form.error}</p>
      {/if}
      {#if form?.success}
        <p class="ks-alert ks-alert-success details-alert" role="status"><Check size={15} /> {form.success}</p>
      {/if}

      <form method="POST" action="?/updateProfile" class="details-form">
        <div class="ks-field-stack">
          <label class="ks-field ks-field-readonly">
            <span class="ks-field-inner">
              <span class="ks-field-label">Student ID</span>
              <input type="text" value={profile.membershipCode} readonly />
            </span>
          </label>

          <label class="ks-field">
            <span class="ks-field-inner">
              <span class="ks-field-label">Full Name <span class="req">*</span></span>
              <input name="name" type="text" autocomplete="name" value={profile.name} maxlength="100" required />
            </span>
          </label>

          <label class="ks-field">
            <span class="ks-field-inner">
              <span class="ks-field-label">Date of Birth</span>
              <input name="dateOfBirth" type="date" autocomplete="bday" max={new Date().toISOString().slice(0, 10)} value={profile.dateOfBirth} />
            </span>
          </label>

          <label class="ks-field ks-select-field">
            <span class="ks-field-inner">
              <span class="ks-field-label">Gender</span>
              <select name="gender" value={profile.gender}>
                <option value="">Select gender</option>
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
              </select>
            </span>
            <ChevronDown size={18} class="ks-field-select-chevron" />
          </label>

          <label class="ks-field ks-field-textarea">
            <span class="ks-field-inner">
              <span class="ks-field-label">Address <span class="req">*</span></span>
              <textarea name="address" rows="2" maxlength="300" required>{profile.address}</textarea>
            </span>
          </label>

          <label class="ks-field ks-field-readonly">
            <span class="ks-field-inner">
              <span class="ks-field-label">Mobile Number (sign in)</span>
              <input type="text" value={profile.mobile} readonly />
            </span>
          </label>

          <label class="ks-field">
            <span class="ks-field-inner">
              <span class="ks-field-label">Father’s / Guardian’s Name <span class="req">*</span></span>
              <input name="guardianName" type="text" value={profile.guardianName} maxlength="100" required />
            </span>
          </label>

          <label class="ks-field ks-select-field">
            <span class="ks-field-inner">
              <span class="ks-field-label">Relation <span class="req">*</span></span>
              <select name="guardianRelation" value={profile.guardianRelation} required>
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

          <label class="ks-field">
            <span class="ks-field-inner">
              <span class="ks-field-label">Father’s / Guardian’s Mobile <span class="req">*</span></span>
              <input name="guardianMobile" type="tel" inputmode="numeric" value={profile.guardianMobile} maxlength="14" required />
            </span>
          </label>

          <label class="ks-field ks-field-readonly">
            <span class="ks-field-inner">
              <span class="ks-field-label">Library</span>
              <input type="text" value={`${profile.libraryName}${profile.libraryPlace ? ` · ${profile.libraryPlace}` : ''}`} readonly />
            </span>
          </label>
        </div>

        <button class="ks-btn ks-btn-primary save-btn" type="submit">Save Changes</button>
      </form>
    {/if}
  </div>
</div>

<style>
  .details-scroll { padding-top: 4px; padding-bottom: 34px; }
  .details-topbar { padding-left: 0; }
  .details-alert { margin: 8px 0 0; }
  .photo-form {
    display: grid;
    grid-template-columns: auto 1fr;
    align-items: center;
    column-gap: 14px;
    row-gap: 8px;
    margin-top: 14px;
    padding: 16px;
    border: 1px solid var(--ks-line);
    border-radius: 18px;
    background: #fff;
  }
  .photo-preview { width: 78px; height: 78px; font-size: 24px; grid-row: span 2; border-width: 3px; }
  .photo-pick { position: relative; overflow: hidden; justify-self: start; }
  .photo-pick input { position: absolute; inset: 0; opacity: 0; cursor: pointer; width: 100%; height: 100%; }
  .photo-pick span {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 8px 11px;
    border: 1px solid #dbe6de;
    border-radius: 10px;
    background: #f5f9f6;
    font-size: 12px;
    font-weight: 700;
    color: #1e3828;
  }
  .photo-upload { justify-self: start; width: auto; min-height: 36px; padding: 7px 12px; font-size: 12px; }
  .photo-hint { grid-column: 2; font-size: 10.5px; color: #7b8b80; }
  .details-form { margin-top: 16px; }
  .details-form .ks-field-stack { margin-top: 0; }
  .ks-field-readonly { background: #f7faf8; }
  .ks-field-readonly input { color: #5f7065; }
  .save-btn { margin-top: 18px; }
  .spin { animation: ks-spin 0.9s linear infinite; }
  @keyframes ks-spin { to { transform: rotate(360deg); } }
</style>
