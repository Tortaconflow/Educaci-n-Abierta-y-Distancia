-- Tabla para sincronizar el Cuaderno EAD entre dos personas (versión GitHub Pages).
-- Ejecútalo una vez en Supabase → SQL Editor.
create table if not exists public.ead_docs (
  workspace text not null,
  col text not null,
  id text not null,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (workspace, col, id)
);
alter table public.ead_docs enable row level security;
-- Acceso con la clave pública (anon). El "código de espacio" funciona como contraseña compartida:
-- usa uno largo y difícil de adivinar.
create policy "ead lectura" on public.ead_docs for select using (true);
create policy "ead alta" on public.ead_docs for insert with check (true);
create policy "ead cambio" on public.ead_docs for update using (true);
create policy "ead baja" on public.ead_docs for delete using (true);
