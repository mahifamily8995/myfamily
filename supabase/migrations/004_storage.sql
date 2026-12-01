-- =============================================================================
-- VALVIYAZH · 004_storage.sql
-- Private storage bucket for children's documents. Run FOURTH.
-- Files are stored as:  <child_id>/<random-id>-<file name>
-- Access follows the same rules as the child record itself.
-- =============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'child-docs', 'child-docs', false, 10485760,   -- 10 MB per file
  array['application/pdf','image/jpeg','image/png','image/webp','image/heic',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/vnd.ms-excel',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'text/plain']
)
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists child_docs_select on storage.objects;
create policy child_docs_select on storage.objects
  for select to authenticated
  using (
    bucket_id = 'child-docs'
    and exists (
      select 1 from public.children c
      where c.id::text = (storage.foldername(name))[1]
        and public.can_read_record('children', c.owner_id, c.visibility, c.shared_with)
    )
  );

drop policy if exists child_docs_insert on storage.objects;
create policy child_docs_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'child-docs'
    and exists (
      select 1 from public.children c
      where c.id::text = (storage.foldername(name))[1]
        and public.can_write_record('children', c.owner_id)
    )
  );

drop policy if exists child_docs_update on storage.objects;
create policy child_docs_update on storage.objects
  for update to authenticated
  using (
    bucket_id = 'child-docs'
    and exists (
      select 1 from public.children c
      where c.id::text = (storage.foldername(name))[1]
        and public.can_write_record('children', c.owner_id)
    )
  );

drop policy if exists child_docs_delete on storage.objects;
create policy child_docs_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'child-docs'
    and exists (
      select 1 from public.children c
      where c.id::text = (storage.foldername(name))[1]
        and public.can_write_record('children', c.owner_id)
    )
  );
