<script lang="ts">
  import { Download } from 'lucide-svelte';
  import { formatDate, formatFileSize } from '$lib/format';

  type Doc = {
    id: string;
    title: string;
    originalName?: string;
    mimeType: string;
    sizeBytes: number;
    createdAt: string;
  };
  let { doc }: { doc: Doc } = $props();
  const displayName = $derived(
    doc.mimeType === 'application/pdf' && !/\.pdf$/i.test(doc.title)
      ? `${doc.title}.pdf`
      : (doc.title || doc.originalName || 'Document'),
  );
  const href = $derived(`/app/documents/${encodeURIComponent(doc.id)}/download`);
</script>

<div class="ks-doc-row">
  <span class="ks-pdf-badge" aria-hidden="true">PDF</span>
  <div class="ks-doc-title">
    <strong title={displayName}>{displayName}</strong>
    <small>{formatFileSize(doc.sizeBytes)} · {formatDate(doc.createdAt)}</small>
  </div>
  <a class="ks-doc-download" {href} download aria-label={`Download ${displayName}`}>
    <Download size={18} strokeWidth={2.1} />
  </a>
</div>
