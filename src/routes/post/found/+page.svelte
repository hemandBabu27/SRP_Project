<script lang="ts">
  import { goto } from '$app/navigation';
  import { onMount } from 'svelte';
  import { supabase } from '$lib/supabaseClient';
  import Button from '$lib/components/Button.svelte';
  import Input from '$lib/components/Input.svelte';
  import LocationPicker from '$lib/components/LocationPicker.svelte';

  let loading = $state(false);
  let userId = $state('');
  let errorMessage = $state('');
  let locationLatitude = $state<number | null>(null);
  let locationLongitude = $state<number | null>(null);

  onMount(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      userId = user.id;
    }
  });

  const formatDateInput = (event: Event) => {
    const input = event.currentTarget as HTMLInputElement;
    const digits = input.value.replace(/\D/g, '').slice(0, 8);
    let formatted = digits;
    if (digits.length > 4) formatted = `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
    else if (digits.length > 2) formatted = `${digits.slice(0, 2)}/${digits.slice(2)}`;
    input.value = formatted;
  };

  const parseIndianDate = (value: string): string | null => {
    const digits = value.replace(/\D/g, '');
    if (digits.length !== 8) return null;
    const day = Number(digits.slice(0, 2));
    const month = Number(digits.slice(2, 4));
    const year = Number(digits.slice(4, 8));
    const date = new Date(year, month - 1, day);
    if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
    return new Date(Date.UTC(year, month - 1, day)).toISOString();
  };

  const handleSubmit = async (e: Event) => {
    e.preventDefault();
    loading = true;
    errorMessage = '';

    if (!userId) {
      errorMessage = 'You must be logged in to post.';
      loading = false;
      return;
    }

    const form = e.target as HTMLFormElement;
    const formData = new FormData(form);
    
    const fullName = formData.get('full_name')?.toString();
    const age = parseInt(formData.get('age')?.toString() || '0');
    const height = formData.get('height')?.toString();
    const weight = formData.get('weight')?.toString();
    const lastSeenDate = formData.get('last_seen_date')?.toString();
    const lastSeenLocation = formData.get('last_seen_location')?.toString();
    const description = formData.get('description')?.toString();
    const image = formData.get('image') as File | null;
    const faceConsent = formData.get('face_processing_consent') === 'on';
    const lastSeenISO = parseIndianDate(lastSeenDate || '');
    if (!lastSeenISO) {
      errorMessage = 'Enter the date in DD/MM/YYYY format.';
      loading = false;
      return;
    }

    let image_url = '';
    let privateEvidencePath = '';
    
    // Upload image if provided
    if (image && image.size > 0) {
      if (image.size > 10 * 1024 * 1024) {
        errorMessage = 'Photographs must be 10 MB or smaller.';
        loading = false;
        return;
      }
      const fileExt = image.name.split('.').pop()?.toLowerCase() || 'jpg';
      const fileName = `${crypto.randomUUID()}.${fileExt}`;
      const filePath = `found/${fileName}`;
      
      const { error: uploadError } = await supabase.storage
        .from('images')
        .upload(filePath, image);
        
      if (uploadError) {
        errorMessage = 'Failed to upload image: ' + uploadError.message;
        loading = false;
        return;
      }
      
      const { data: urlData } = supabase.storage
        .from('images')
        .getPublicUrl(filePath);
        
      image_url = urlData.publicUrl;

      // Store private evidence only when explicit face-processing consent is given.
      if (faceConsent) {
        privateEvidencePath = `${userId}/found/${Date.now()}-${fileName}`;
        const { error: evidenceError } = await supabase.storage
          .from('case-evidence')
          .upload(privateEvidencePath, image, { upsert: false });
        if (evidenceError) {
          errorMessage = 'Private evidence upload failed: ' + evidenceError.message;
          loading = false;
          return;
        }
      }
    }

    // Insert post
    const { data: createdPost, error: insertError } = await supabase
      .from('posts')
      .insert({
        user_id: userId,
        post_type: 'FOUND',
        full_name: fullName,
        age,
        height,
        weight,
        last_seen_date: lastSeenISO,
        last_seen_location: lastSeenLocation,
      location_latitude: locationLatitude,
      location_longitude: locationLongitude,
        description,
        image_url,
        status: 'ACTIVE',
        face_processing_consent: faceConsent,
        private_evidence_path: privateEvidencePath || null
      })
      .select('id')
      .single();

    if (insertError) {
      errorMessage = insertError.message;
      loading = false;
    } else {
      if (privateEvidencePath && createdPost?.id) {
        const { error: metadataError } = await supabase.functions.invoke('extract-image-metadata', {
          body: { postId: createdPost.id, storagePath: privateEvidencePath }
        });
        if (metadataError) console.warn('Image metadata extraction will need retry:', metadataError.message);
      }
      goto('/dashboard');
    }
  };
</script>

<div class="max-w-2xl mx-auto bg-white p-8 rounded-lg border border-outline shadow-sm">
  <div class="mb-8 border-l-4 border-functional-green pl-4">
    <h1 class="text-3xl font-bold text-charcoal">Report Found Person</h1>
    <p class="text-gray-600 mt-2">Submit details to help reunite them with their family.</p>
  </div>

  <form onsubmit={handleSubmit} class="space-y-6">
    {#if !userId}
      <div class="text-functional-amber text-sm font-medium p-3 bg-red-50 rounded-md">
        You must be logged in to submit a report.
      </div>
    {/if}

    <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
      <Input name="full_name" type="text" label="Full Name (if known, else 'Unknown')" required />
      <Input name="age" type="number" label="Approximate Age" required />
      <Input name="height" type="number" min="0" step="0.1" inputmode="decimal" label="Approximate Height (cm)" placeholder="e.g. 170" />
      <Input name="weight" type="number" min="0" step="0.1" inputmode="decimal" label="Approximate Weight (kg)" placeholder="e.g. 65" />
    </div>

    <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
      <Input name="last_seen_date" type="text" inputmode="numeric" autocomplete="off" oninput={formatDateInput} placeholder="DD/MM/YYYY" pattern="\d{2}/\d{2}/\d{4}" label="Date Found (DD/MM/YYYY)" required />
      <Input name="last_seen_location" type="text" label="Location Found" required />
    </div>

    <LocationPicker bind:latitude={locationLatitude} bind:longitude={locationLongitude} />

    <div class="flex flex-col gap-1.5 w-full">
      <label for="description" class="text-sm font-medium text-charcoal">Description, Condition & Current Location</label>
      <textarea 
        id="description" 
        name="description" 
        rows="4" 
        class="px-3 py-2 bg-white border border-outline rounded-md text-charcoal focus:outline-none focus:ring-2 focus:ring-charcoal focus:ring-offset-1 transition-shadow"
        required
      ></textarea>
    </div>

    <div class="flex flex-col gap-1.5 w-full">
      <label for="image" class="text-sm font-medium text-charcoal">Photograph of the found person</label>
      <input 
        type="file" 
        id="image" 
        name="image" 
        accept="image/*"
        class="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-medium file:bg-paper file:text-charcoal hover:file:bg-outline/20"
      />
    </div>
    
    <label class="flex items-start gap-3 rounded-lg border border-outline bg-paper p-3 text-sm text-gray-700">
      <input type="checkbox" name="face_processing_consent" class="mt-1" />
      <span>I am authorized to submit this image and consent to optional face-comparison processing to identify possible missing-person reports. I understand that any result is only a lead for human review.</span>
    </label>

    {#if errorMessage}
      <div class="text-functional-amber text-sm font-medium p-3 bg-red-50 rounded-md">
        {errorMessage}
      </div>
    {/if}

    <Button type="submit" class="w-full !bg-functional-green hover:!opacity-90" disabled={loading || !userId}>
      {loading ? 'Submitting Report...' : 'Submit Found Person Report'}
    </Button>
  </form>
</div>
