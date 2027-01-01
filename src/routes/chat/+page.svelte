<script lang="ts">
  import { onMount } from 'svelte';
  import { supabase } from '$lib/supabaseClient';

  let chatId = $state('');
  let userId = $state('');
  let messages: { id: string; senderId: string; text: string; createdAt: string }[] = $state([]);
  let draft = $state('');
  let loading = $state(true);
  let sending = $state(false);
  let error = $state('');

  async function callChat(body: Record<string, unknown>) {
    const { data, error: invokeError } = await supabase.functions.invoke('trace-chat', { body });
    if (invokeError) throw new Error(invokeError.message);
    if (data?.error) throw new Error(data.error);
    return data;
  }

  async function refresh() {
    if (!chatId) return;
    const data = await callChat({ action: 'list', chatId });
    messages = data.messages ?? [];
  }

  onMount(async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Please log in to use secure chat.');
      userId = user.id;
      const params = new URLSearchParams(window.location.search);
      const missingPostId = params.get('missing');
      const foundPostId = params.get('found');
      if (!missingPostId || !foundPostId) throw new Error('This chat link is incomplete.');
      const opened = await callChat({ action: 'open', missingPostId, foundPostId });
      chatId = opened.chatId;
      await refresh();
    } catch (e) {
      error = e instanceof Error ? e.message : 'Unable to open chat.';
    } finally {
      loading = false;
    }
  });

  async function send() {
    if (!draft.trim() || sending || !chatId) return;
    sending = true;
    error = '';
    const message = draft.trim();
    try {
      await callChat({ action: 'send', chatId, message });
      draft = '';
      await refresh();
    } catch (e) {
      error = e instanceof Error ? e.message : 'Message could not be sent.';
    } finally {
      sending = false;
    }
  }
</script>

<svelte:head><title>TRACE</title></svelte:head>

<div class="mx-auto max-w-3xl overflow-hidden rounded-lg border border-outline bg-white shadow-sm">
  <div class="border-b border-outline p-5">
    <h1 class="text-2xl font-bold text-charcoal">Secure reporter chat</h1>
    <p class="mt-1 text-sm text-gray-600">Private conversation for a possible missing/found report match.</p>
    <p class="mt-2 text-xs text-gray-500">Messages are encrypted with AES-256-GCM before storage and transmitted over HTTPS/TLS.</p>
  </div>
  {#if loading}
    <div class="p-8 text-center text-gray-500">Opening secure chat…</div>
  {:else if error && !chatId}
    <div class="p-6 text-sm text-red-700">{error}</div>
  {:else}
    <div class="max-h-[55vh] min-h-64 space-y-3 overflow-y-auto bg-paper p-5">
      {#if messages.length === 0}
        <p class="py-8 text-center text-sm text-gray-500">No messages yet. You can start the conversation.</p>
      {/if}
      {#each messages as message (message.id)}
        <div class="flex {message.senderId === userId ? 'justify-end' : 'justify-start'}">
          <div class="max-w-[85%] rounded-lg px-4 py-3 {message.senderId === userId ? 'bg-charcoal text-white' : 'border border-outline bg-white text-charcoal'}">
            <p class="whitespace-pre-wrap break-words text-sm">{message.text}</p>
            <p class="mt-1 text-right text-[10px] opacity-70">{new Date(message.createdAt).toLocaleString('en-IN')}</p>
          </div>
        </div>
      {/each}
    </div>
    <form class="flex gap-2 border-t border-outline p-4" onsubmit={(event) => { event.preventDefault(); send(); }}>
      <input bind:value={draft} maxlength="4000" placeholder="Write a message…" class="min-w-0 flex-1 rounded-md border border-outline px-3 py-2 text-sm" />
      <button type="submit" disabled={sending || !draft.trim()} class="rounded-md bg-charcoal px-5 py-2 text-sm font-semibold text-white disabled:opacity-50">{sending ? 'Sending…' : 'Send'}</button>
    </form>
    {#if error}<p class="px-4 pb-4 text-sm text-red-700">{error}</p>{/if}
    <div class="flex justify-end border-t border-outline px-4 py-3">
      <button class="text-sm font-semibold text-charcoal underline" onclick={refresh}>Refresh messages</button>
    </div>
  {/if}
</div>
