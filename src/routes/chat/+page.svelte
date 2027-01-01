<script lang="ts">
  import { onMount } from 'svelte';
  import { supabase } from '$lib/supabaseClient';
  import { t, languageState } from '$lib/language.svelte';

  let chatId = $state('');
  let userId = $state('');
  let messages: { id: string; senderId: string; text: string; createdAt: string }[] = $state([]);
  let draft = $state('');
  let loading = $state(true);
  let sending = $state(false);
  let refreshing = $state(false);
  let error = $state('');

  async function callChat(body: Record<string, unknown>) {
    const { data, error: invokeError } = await supabase.functions.invoke('trace-chat', { body });
    if (invokeError) throw new Error(invokeError.message);
    if (data?.error) throw new Error(data.error);
    return data;
  }

  async function refresh() {
    if (!chatId || refreshing) return;
    refreshing = true;
    error = '';
    try {
      const data = await callChat({ action: 'list', chatId });
      messages = data.messages ?? [];
    } catch (e) {
      error = e instanceof Error ? `${t('refreshFailed')}${e.message}` : t('refreshFailed');
    } finally {
      refreshing = false;
    }
  }

  onMount(async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error(t('chatLogin'));
      userId = user.id;
      const params = new URLSearchParams(window.location.search);
      const missingPostId = params.get('missing');
      const foundPostId = params.get('found');
      if (!missingPostId || !foundPostId) throw new Error(t('incompleteChat'));
      const opened = await callChat({ action: 'open', missingPostId, foundPostId });
      chatId = opened.chatId;
      await refresh();
    } catch (e) {
      error = e instanceof Error ? e.message : t('chatUnavailable');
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
  <div class="flex items-center justify-between border-b border-outline px-4 py-3">
    <div><h1 class="text-lg font-semibold text-charcoal">{t('traceConnect')}</h1><p class="mt-0.5 text-xs text-gray-500">{t('privateConversation')}</p></div>
    <span class="text-xs text-gray-500">AES-256-GCM · HTTPS</span>
  </div>
  {#if loading}
    <div class="p-8 text-center text-gray-500">{t('openingChat')}</div>
  {:else if error && !chatId}
    <div class="p-6 text-sm text-red-700">{error}</div>
  {:else}
    <div class="max-h-[60vh] min-h-64 space-y-2 overflow-y-auto bg-paper p-3 sm:p-4">
      {#if messages.length === 0}
        <p class="py-8 text-center text-sm text-gray-500">{t('noMessages')}</p>
      {/if}
      {#each messages as message (message.id)}
        <div class="flex {message.senderId === userId ? 'justify-end' : 'justify-start'}">
          <div class="max-w-[85%] rounded-lg border border-outline px-3 py-2 shadow-sm {message.senderId === userId ? 'bg-white text-charcoal' : 'bg-gray-100 text-charcoal'}">
            <p class="whitespace-pre-wrap break-words text-sm">{message.text}</p>
            <p class="mt-1 text-right text-[10px] opacity-70">{new Date(message.createdAt).toLocaleString(({en:'en-IN',ml:'ml-IN',hi:'hi-IN',ta:'ta-IN',kn:'kn-IN',te:'te-IN'} as const)[languageState.value])}</p>
          </div>
        </div>
      {/each}
    </div>
    <form class="flex gap-2 border-t border-outline p-3" onsubmit={(event) => { event.preventDefault(); send(); }}>
      <input bind:value={draft} maxlength="4000" placeholder={t("writeMessage")} class="min-w-0 flex-1 rounded-md border border-outline px-3 py-2 text-sm" />
      <button type="submit" disabled={sending || !draft.trim()} class="rounded-md bg-charcoal px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{sending ? t('sending') : t('send')}</button>
    </form>
    {#if error}<p class="px-4 pb-4 text-sm text-red-700">{error}</p>{/if}
    <div class="flex justify-end border-t border-outline px-4 py-3">
      <button type="button" disabled={refreshing} class="inline-flex items-center justify-center rounded-md border border-outline px-3 py-2 text-sm font-semibold text-charcoal hover:bg-paper disabled:cursor-wait disabled:opacity-50" onclick={refresh}>{refreshing ? t('refreshing') : t('refreshMessages')}</button>
    </div>
  {/if}
</div>
