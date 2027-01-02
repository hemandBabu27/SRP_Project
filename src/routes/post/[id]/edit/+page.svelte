<script lang="ts">
  import { onMount } from 'svelte';
  import { page } from '$app/state';
  import { goto } from '$app/navigation';
  import { supabase } from '$lib/supabaseClient';
  import { t } from '$lib/language.svelte';
  import { prepareTraceImage } from '$lib/traceImage';

  let loading = $state(true);
  let saving = $state(false);
  let errorMessage = $state('');
  let post = $state<any>(null);
  let fullName = $state('');
  let age = $state('');
  let height = $state('');
  let weight = $state('');
  let date = $state('');
  let location = $state('');
  let description = $state('');
  let currentPhotoUrl = $state('');
  let selectedImage: File | null = $state(null);
  let selectedImageName = $state('');
  let photoPreviewUrl = $state('');

  onMount(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      errorMessage = 'Please log in to edit this report.';
      loading = false;
      return;
    }
    const { data, error } = await supabase.from('posts')
      .select('id,user_id,post_type,full_name,age,height,weight,last_seen_date,last_seen_location,description,status,face_processing_consent')
      .eq('id', page.params.id).eq('user_id', user.id).single();
    if (error || !data) {
      errorMessage = error?.message ?? 'Report not found or you do not own it.';
    } else {
      post = data;
      fullName = data.full_name ?? '';
      age = data.age?.toString() ?? '';
      height = data.height ?? '';
      weight = data.weight ?? '';
      const d = new Date(data.last_seen_date);
      date = [String(d.getDate()).padStart(2,'0'), String(d.getMonth()+1).padStart(2,'0'), d.getFullYear()].join('/');
      location = data.last_seen_location ?? '';
      description = data.description ?? '';
      const { data: photoPath } = await supabase.rpc('get_my_trace_photo_path', { p_post_id: data.id });
      if (photoPath) {
        const { data: signed } = await supabase.storage.from('case-evidence').createSignedUrl(photoPath, 900);
        currentPhotoUrl = signed?.signedUrl ?? '';
      }
    }
    loading = false;
  });

  function handlePhotoChange(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    selectedImage = input.files?.[0] ?? null;
    selectedImageName = selectedImage?.name ?? '';
    photoPreviewUrl = '';
    if (selectedImage) {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(selectedImage.type)) {
        errorMessage = t('imageTypes');
        selectedImage = null;
        selectedImageName = '';
        input.value = '';
        return;
      }
      photoPreviewUrl = URL.createObjectURL(selectedImage);
    }
  }

  function formatDate(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const digits = input.value.replace(/\D/g, '').slice(0, 8);
    input.value = digits.length > 4 ? digits.slice(0,2)+'/'+digits.slice(2,4)+'/'+digits.slice(4)
      : digits.length > 2 ? digits.slice(0,2)+'/'+digits.slice(2) : digits;
    date = input.value;
  }

  function toISO(value: string): string | null {
    const digits = value.replace(/\D/g, '');
    if (digits.length !== 8) return null;
    const day = Number(digits.slice(0,2)), month = Number(digits.slice(2,4)), year = Number(digits.slice(4));
    const d = new Date(year, month-1, day);
    if (d.getFullYear() !== year || d.getMonth() !== month-1 || d.getDate() !== day) return null;
    return new Date(Date.UTC(year, month-1, day)).toISOString();
  }

  async function save(event: SubmitEvent) {
    event.preventDefault();
    if (!post) return;
    const isoDate = toISO(date);
    if (!isoDate) {
      errorMessage = t('validDate');
      return;
    }
    saving = true;
    errorMessage = '';
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      errorMessage = t('sessionExpired');
      saving = false;
      return;
    }
    let newEvidencePath: string | null = null;
    if (selectedImage) {
      if (selectedImage.size > 10 * 1024 * 1024) {
        errorMessage = t('uploadLimit');
        saving = false;
        return;
      }
      try {
        const optimized = await prepareTraceImage(selectedImage);
        const fileName = crypto.randomUUID() + '.' + optimized.extension;
        newEvidencePath = `${user.id}/${post.post_type === 'MISSING' ? 'missing' : 'found'}/${fileName}`;
        const { error: uploadError } = await supabase.storage.from('case-evidence').upload(newEvidencePath, optimized.file, {
          contentType: optimized.contentType, cacheControl: '31536000', upsert: false
        });
        if (uploadError) throw uploadError;
      } catch (uploadError) {
        errorMessage = t('uploadFailed') + (uploadError instanceof Error ? uploadError.message : String(uploadError));
        saving = false;
        return;
      }
    }
    const { error } = await supabase.from('posts').update({
      full_name: fullName.trim(),
      age: Number(age),
      height: height.trim() || null,
      weight: weight.trim() || null,
      last_seen_date: isoDate,
      last_seen_location: location.trim(),
      description: description.trim(),
      ...(newEvidencePath ? { private_evidence_path: newEvidencePath, image_url: null } : {})
    }).eq('id', post.id).eq('user_id', user.id);
    if (error) {
      errorMessage = error.message;
      saving = false;
      return;
    }
    if (newEvidencePath && post.face_processing_consent) {
      void Promise.allSettled([
        supabase.functions.invoke('extract-image-metadata', { body: { postId: post.id, storagePath: newEvidencePath } }),
        supabase.functions.invoke('compare-case-images', { body: { postId: post.id } })
      ]);
    }
    goto('/dashboard');
  }
</script>

<svelte:head><title>Edit Report | TRACE</title></svelte:head>

<div class="max-w-2xl mx-auto bg-white p-6 sm:p-8 rounded-lg border border-outline shadow-sm">
  <h1 class="text-2xl font-bold text-charcoal mb-2">Edit {post?.post_type === 'MISSING' ? 'Missing' : 'Found'} Report</h1>
  <p class="text-sm text-gray-600 mb-6">{t('updateReport')}</p>
  {#if loading}
    <p class="text-gray-500 py-8 text-center">{t('loadingReport')}</p>
  {:else if errorMessage && !post}
    <div class="bg-red-50 text-red-800 rounded p-3">{errorMessage}</div>
  {:else if post}
    <form onsubmit={save} class="space-y-4">
      <div>
        <label class="block text-sm font-medium mb-1" for="full-name">{t('fullName')}</label>
        <input id="full-name" bind:value={fullName} required class="w-full rounded-md border border-outline p-3" />
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div><label class="block text-sm font-medium mb-1" for="age">{t('ageLabel')}</label><input id="age" type="number" min="0" bind:value={age} required class="w-full rounded-md border border-outline p-3" /></div>
        <div><label class="block text-sm font-medium mb-1" for="height">{t('height')}</label><input id="height" bind:value={height} class="w-full rounded-md border border-outline p-3" /></div>
        <div><label class="block text-sm font-medium mb-1" for="weight">{t('weight')}</label><input id="weight" bind:value={weight} class="w-full rounded-md border border-outline p-3" /></div>
        <div><label class="block text-sm font-medium mb-1" for="date">{t('date')} (DD/MM/YYYY)</label><input id="date" value={date} oninput={formatDate} inputmode="numeric" autocomplete="off" placeholder="DD/MM/YYYY" required class="w-full rounded-md border border-outline p-3" /></div>
      </div>
      <div><label class="block text-sm font-medium mb-1" for="location">{t('location')}</label><input id="location" bind:value={location} required class="w-full rounded-md border border-outline p-3" /></div>
      <div><label class="block text-sm font-medium mb-1" for="description">{t('description')}</label><textarea id="description" bind:value={description} rows="5" required class="w-full rounded-md border border-outline p-3"></textarea></div>
      <div class="space-y-2">
        <label class="block text-sm font-medium" for="case-photo">Update case photo</label>
        {#if photoPreviewUrl || currentPhotoUrl}
          <img src={photoPreviewUrl || currentPhotoUrl} alt="Case photo preview" class="h-44 w-36 rounded-md border border-outline bg-paper object-cover" />
        {:else}
          <p class="text-sm text-gray-500">No photo uploaded for this case.</p>
        {/if}
        <input id="case-photo" type="file" accept="image/jpeg,image/png,image/webp" onchange={handlePhotoChange} class="block w-full text-sm text-gray-600 file:mr-3 file:rounded-md file:border file:border-outline file:bg-paper file:px-3 file:py-2 file:text-sm file:font-medium" />
        <p class="text-xs text-gray-500">{selectedImageName || 'Optional: choose a replacement photo (JPG, PNG or WebP; max 10 MB).'}</p>
      </div>
      {#if errorMessage}<div class="bg-red-50 text-red-800 rounded p-3 text-sm">{errorMessage}</div>{/if}
      <div class="flex gap-3">
        <button type="submit" disabled={saving} class="rounded-md bg-charcoal text-white px-5 py-2.5 font-medium disabled:opacity-50">{saving ? t('saving') : t('saveChanges')}</button>
        <button type="button" onclick={() => goto('/dashboard')} class="rounded-md border border-outline px-5 py-2.5">{t('cancel')}</button>
      </div>
    </form>
  {/if}
</div>
