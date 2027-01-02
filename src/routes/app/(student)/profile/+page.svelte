<script lang="ts">
  import {
    ArrowLeft, ChevronRight, CircleHelp, FolderOpen, IndianRupee, LogOut, Pencil,
    LockKeyhole, Settings, UserRound, Wallet,
  } from 'lucide-svelte';
  import { initials } from '$lib/format';

  let { data } = $props();

  const links = [
    { href: '/app/profile/details', label: 'My Details', icon: UserRound },
    { href: '/app/documents', label: 'My Documents', icon: FolderOpen },
    { href: '/app/fee', label: 'My Fee', icon: IndianRupee },
    { href: '/app/settings', label: 'Change Password', icon: LockKeyhole },
    { href: '/app/settings', label: 'Settings & Notifications', icon: Settings },
    { href: '/app/support', label: 'Help & Support', icon: CircleHelp },
  ];
</script>

<svelte:head>
  <title>My Profile · KitabSetu</title>
</svelte:head>

<div class="ks-screen profile-screen">
  <div class="ks-scroll ks-scroll-with-nav profile-scroll">
    <div class="ks-topbar profile-topbar">
      <a class="ks-back" href="/app/home" aria-label="Back to home"><ArrowLeft size={22} /></a>
      <span class="ks-topbar-title">My Profile</span>
      <span class="ks-topbar-spacer"></span>
    </div>

    {#if !data.ready}
      <div class="profile-empty">
        <Wallet size={28} />
        <strong>Membership setup in progress</strong>
        <span>Your profile will be available once your student profile is linked.</span>
      </div>
    {:else}
      <section class="profile-head">
        <div class="avatar-wrap">
          <div class="ks-avatar">
            {#if data.photoId}
              <img src={`/app/media/${data.photoId}`} alt={`${data.name} profile photo`} />
            {:else}
              {initials(data.name)}
            {/if}
          </div>
          <a class="avatar-edit" href="/app/profile/details" aria-label="Edit profile photo"><Pencil size={15} strokeWidth={2.4} /></a>
        </div>
        <h1>{data.name}</h1>
        <p>Student · ID: {data.membershipCode}</p>
        <span class="profile-library">{data.libraryName}</span>
      </section>

      <nav class="ks-card ks-list-card profile-list" aria-label="Profile options">
        {#each links as link}
          <a class="ks-list-link" href={link.href}>
            <link.icon size={19} strokeWidth={1.9} />
            <span>{link.label}</span>
            <ChevronRight size={18} class="ks-list-chevron" />
          </a>
        {/each}
      </nav>

      <form method="POST" action="/api/logout" class="signout-form">
        <input type="hidden" name="next" value="/app/login" />
        <button type="submit" class="ks-btn ks-btn-danger-soft signout-btn">
          <LogOut size={18} strokeWidth={2.1} /> Sign Out
        </button>
      </form>
    {/if}
  </div>
</div>

<style>
  .profile-scroll { padding-top: 4px; }
  .profile-topbar { padding-left: 0; }
  .profile-head { display: flex; flex-direction: column; align-items: center; padding: 14px 0 6px; text-align: center; }
  .avatar-wrap { position: relative; width: 98px; height: 98px; }
  .avatar-wrap .ks-avatar { width: 98px; height: 98px; }
  .avatar-edit {
    position: absolute;
    right: -2px;
    bottom: 2px;
    display: grid;
    place-items: center;
    width: 30px;
    height: 30px;
    border: 2.5px solid #fff;
    border-radius: 999px;
    background: #e5f5ea;
    color: #0d7a3a;
    text-decoration: none;
    box-shadow: 0 4px 10px rgba(10, 70, 33, 0.16);
  }
  .profile-head h1 { margin: 14px 0 0; font-size: 20px; font-weight: 800; letter-spacing: -0.02em; color: #111c15; }
  .profile-head p { margin: 4px 0 0; font-size: 12.5px; color: #65746a; }
  .profile-library { margin-top: 7px; padding: 3px 10px; border-radius: 999px; background: #edf7f0; font-size: 10.5px; font-weight: 700; color: #0b6b31; }
  .profile-list { margin-top: 22px; }
  .profile-list .ks-list-link :global(svg:first-child) { color: #1b3324; }
  .signout-form { margin-top: 18px; }
  .signout-btn { background: #fdf0ef; border-color: #f9dede; }
  .profile-empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    margin-top: 30px;
    padding: 36px 20px;
    border: 1px dashed #d6e3da;
    border-radius: 18px;
    background: #fbfdfb;
    text-align: center;
    color: #7b8b80;
  }
  .profile-empty strong { font-size: 14px; font-weight: 800; color: #263c2e; }
  .profile-empty span { max-width: 250px; font-size: 12px; line-height: 1.45; }
</style>
