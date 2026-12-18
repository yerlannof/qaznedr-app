-- Заказы справок по блоку (КОНВЕЙЕР, 18.12.2026; схема — docs/handoffs/relay/CONVEYOR_TO_TASKS_report_orders_server_2026-12-18.md
-- в репозитории youtube-transcribe). Кредиты — миграция САЙТА (credit_*; report_order_create, credits_capture, credits_release);
-- эта миграция раньше по дате, функции кредитов зовутся во время выполнения, не при создании.
--
-- Жизнь заказа:
--   new → building → review → ready → opened
--   building → hold                    (красный гейт, exit 2: к человеку; кредиты в резерве)
--   hold → review | new | stop         (человек: поправил и пересобрал | в очередь заново | отказ)
--   building → failed | stop           (сбой сборщика | нет данных, exit 4)        → credits_release
--   review   → rejected                (человек)                                   → credits_release
--   new | building | hold | review старше срока → expired                         → credits_release
--   ready                                                                          → credits_capture
-- Проверка человеком (слово Ерлана 18.12 через ЗАДАЧИ): первые 20 справок — ручная проверка (ПОРЯДОЧЕК), срок клиенту «в течение
-- рабочего дня»; если все 20 чистые — автовыдача по зелёным гейтам с выборочной проверкой глазами; любой красный гейт — к человеку.
-- Флаг и счётчик — report_review_settings; выключить ручную проверку можно только при clean_streak ≥ clean_needed и с адресом решения;
-- выборочная проверка «не чисто» включает ручную проверку обратно сама.
-- Статус меняют только функции ниже; прямого UPDATE/DELETE нет ни у кого, кроме владельца базы.
-- Контракт кредитов (САЙТ): credits_capture(order_id uuid) returns void, credits_release(order_id uuid, reason text) returns void;
-- EXECUTE на них — только владельцу этих функций (SECURITY DEFINER), списать/вернуть можно только переходом статуса.

create table if not exists public.report_orders (
  id uuid primary key default gen_random_uuid(),
  -- покупатель сайта = public.marketplace_accounts.id (вход next-auth, не Supabase Auth; САЙТ 18.12). Без CASCADE: журналы денег не стираются.
  user_id uuid not null references public.marketplace_accounts (id) on delete restrict,
  kind text not null default 'block_brief' check (kind in ('block_brief')),
  block_codes text[] not null check (
    cardinality(block_codes) between 1 and 20
    and array_position(block_codes, null) is null),
  status text not null default 'new' check (status in
    ('new', 'building', 'hold', 'review', 'ready', 'opened', 'failed', 'stop', 'rejected', 'expired')),
  credits_reserved integer not null check (credits_reserved > 0),
  idem_key text not null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  taken_at timestamptz,
  taken_by text,
  attempts integer not null default 0 check (attempts >= 0),
  review_at timestamptz,
  ready_at timestamptz,
  opened_at timestamptz,
  build_sha256 text check (build_sha256 is null or build_sha256 ~ '^[0-9a-f]{64}$'),
  file_key text,
  gate_summary jsonb,
  approval_ref text,
  reviewer text,
  review_clean boolean,          -- ручная проверка: true = без замечаний (идёт в счётчик), false = с правками
  sample_check boolean,          -- автовыдача: выбрана для выборочной проверки глазами
  postcheck_ok boolean,          -- итог выборочной проверки (null — не проверяли)
  error text
);
alter table public.report_orders drop constraint if exists report_orders_status_check;
alter table public.report_orders add constraint report_orders_status_check check (status in
  ('new', 'building', 'hold', 'review', 'ready', 'opened', 'failed', 'stop', 'rejected', 'expired'));
alter table public.report_orders add column if not exists review_clean boolean;
alter table public.report_orders add column if not exists sample_check boolean;
alter table public.report_orders add column if not exists postcheck_ok boolean;
-- Повтор (ЗАДАЧИ 18.12, черновик): тот же клиент, тот же набор блоков, данные блока не менялись (отпечаток входа сборщика)
-- в течение repeat_free_days → та же справка, кредиты назад.
alter table public.report_orders add column if not exists inputs_sha256 text
  check (inputs_sha256 is null or inputs_sha256 ~ '^[0-9a-f]{64}$');
alter table public.report_orders add column if not exists reused_from uuid references public.report_orders (id);
-- Бесплатный повтор проверяется ДО резерва (ЗАДАЧИ 18.12: клиент с нулём на счету тоже получает положенную справку):
-- repeat_of — прежняя справка-кандидат; credits_held=false — резерва нет. Если при сборке данные блока изменились —
-- очередь ставит резерв сама (credits_hold по цене credits_reserved), нет кредитов → stop.
alter table public.report_orders add column if not exists repeat_of uuid references public.report_orders (id);
alter table public.report_orders add column if not exists credits_held boolean not null default true;

-- Настройки очереди (одна строка): флаг ручной проверки, счётчик чистых, числа ЗАДАЧ 18.12 — настройками, не кодом.
create table if not exists public.report_review_settings (
  id boolean primary key default true check (id),
  manual_review boolean not null default true,
  clean_needed integer not null default 20 check (clean_needed >= 1),
  clean_streak integer not null default 0 check (clean_streak >= 0),
  sample_rate numeric not null default 0.2 check (sample_rate >= 0 and sample_rate <= 1),
  order_ttl interval not null default interval '24 hours' check (order_ttl >= interval '1 hour'),
  build_timeout interval not null default interval '15 minutes' check (build_timeout >= interval '1 minute'),
  max_attempts integer not null default 2 check (max_attempts between 1 and 5),
  repeat_free_days integer not null default 30 check (repeat_free_days between 0 and 365),
  updated_at timestamptz not null default now(),
  updated_by text not null default 'system',
  decision_ref text
);
alter table public.report_review_settings add column if not exists order_ttl interval not null default interval '24 hours';
alter table public.report_review_settings add column if not exists build_timeout interval not null default interval '15 minutes';
alter table public.report_review_settings add column if not exists max_attempts integer not null default 2;
alter table public.report_review_settings add column if not exists repeat_free_days integer not null default 30;
insert into public.report_review_settings (id) values (true) on conflict (id) do nothing;

create table if not exists public.report_review_settings_events (
  id bigserial primary key,
  at timestamptz not null default now(),
  actor text not null,
  what text not null,
  manual_review boolean not null,
  clean_streak integer not null,
  order_id uuid,
  decision_ref text
);
create index if not exists report_orders_queue_idx on public.report_orders (status, created_at);
create index if not exists report_orders_user_idx on public.report_orders (user_id, created_at desc);

-- Формат кода блока проверяется при каждой записи — как app/server/block_card.py code_from_minutes (латиница):
-- ряд K..N, колонна 38..45, лист 1:100 000 1..144, (10[abvgde]-5[abvg]-1..25), например M-43-87-(10e-5b-25).
create or replace function public.report_block_code_ok(c text) returns boolean
language sql immutable as $$
  select c ~ '^[KLMN]-(3[89]|4[0-5])-([1-9]|[1-9][0-9]|1[0-3][0-9]|14[0-4])-\(10[abvgde]-5[abvg]-([1-9]|1[0-9]|2[0-5])\)$'
$$;
alter table public.report_orders drop constraint if exists report_orders_block_codes_fmt;
create or replace function public.report_block_codes_ok(a text[]) returns boolean
language sql immutable as $$
  select coalesce(bool_and(public.report_block_code_ok(x)), false) from unnest(a) x
$$;
alter table public.report_orders add constraint report_orders_block_codes_fmt check (public.report_block_codes_ok(block_codes));

create table if not exists public.report_order_events (
  id bigserial primary key,
  order_id uuid not null references public.report_orders (id) on delete restrict,
  at timestamptz not null default now(),
  from_status text,
  to_status text not null,
  actor text not null,
  note jsonb
);
create index if not exists report_order_events_order_idx on public.report_order_events (order_id, id);

create table if not exists public.report_opens (
  id bigserial primary key,
  order_id uuid not null references public.report_orders (id) on delete restrict,
  user_id uuid not null,
  at timestamptz not null default now()
);
create index if not exists report_opens_order_idx on public.report_opens (order_id, at desc);

-- Журналы только дописываются.
create or replace function public.report_append_only() returns trigger
language plpgsql as $$
begin
  raise exception 'append-only: % на % запрещён', tg_op, tg_table_name using errcode = 'P0001';
end $$;
drop trigger if exists report_order_events_append_only on public.report_order_events;
create trigger report_order_events_append_only before update or delete on public.report_order_events
  for each row execute function public.report_append_only();
drop trigger if exists report_review_settings_events_append_only on public.report_review_settings_events;
create trigger report_review_settings_events_append_only before update or delete on public.report_review_settings_events
  for each row execute function public.report_append_only();
drop trigger if exists report_opens_append_only on public.report_opens;
create trigger report_opens_append_only before update or delete on public.report_opens
  for each row execute function public.report_append_only();

-- Удалять заказы нельзя никому (кредиты и журналы ссылаются на id).
create or replace function public.report_orders_no_delete() returns trigger
language plpgsql as $$
begin
  raise exception 'report_orders: DELETE запрещён' using errcode = 'P0001';
end $$;
drop trigger if exists report_orders_no_delete on public.report_orders;
create trigger report_orders_no_delete before delete on public.report_orders
  for each row execute function public.report_orders_no_delete();

-- Первая строка журнала — при создании заказа (кем бы он ни был создан: report_order_create САЙТА).
create or replace function public.report_orders_created_event() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  insert into public.report_order_events (order_id, from_status, to_status, actor, note)
  values (new.id, null, new.status, 'system', jsonb_build_object('credits_reserved', new.credits_reserved,
          'block_codes', to_jsonb(new.block_codes)));
  return new;
end $$;
drop trigger if exists report_orders_created_event on public.report_orders;
create trigger report_orders_created_event after insert on public.report_orders
  for each row execute function public.report_orders_created_event();

-- Прежняя справка, которую этот клиент может получить бесплатно: тот же набор блоков (порядок не важен), выдана
-- не раньше repeat_free_days, выборочная проверка не «не чисто», сама не повтор, отпечаток входа есть. null — нет такой.
create or replace function public.report_repeat_candidate(p_user uuid, p_block_codes text[])
returns uuid
language sql stable security definer set search_path = public, pg_temp as $$
  select r.id from public.report_orders r, public.report_review_settings s
   where s.id and s.repeat_free_days > 0
     and r.user_id = p_user and r.status in ('ready', 'opened') and r.reused_from is null
     and r.inputs_sha256 is not null and r.postcheck_ok is not false
     and r.ready_at > now() - make_interval(days => s.repeat_free_days)
     and (select array_agg(distinct x order by x) from unnest(r.block_codes) x)
       = (select array_agg(distinct x order by x) from unnest(p_block_codes) x)
   order by r.ready_at desc limit 1
$$;

-- Строка заказа — из report_order_create САЙТА (резерв кредитов и заказ в одной транзакции; цену считает база).
-- Неверный код блока → исключение → вся транзакция САЙТА (и резерв) откатывается.
-- p_repeat_of (из report_repeat_candidate) — заказ без резерва; p_credits — цена, если данные блока окажутся новыми.
-- p_idem — ключ клиента: idem_key = 'order:'||p_idem (у бесплатного заказа строки резерва нет, повтор нажатия ловит он).
drop function if exists public.report_order_new(uuid, uuid, text[], integer);
create or replace function public.report_order_new(p_id uuid, p_user uuid, p_block_codes text[], p_credits integer,
                                                   p_repeat_of uuid default null, p_idem text default null)
returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if p_repeat_of is not null and p_repeat_of is distinct from public.report_repeat_candidate(p_user, p_block_codes) then
    raise exception 'report_order_new: % не годится как бесплатный повтор', p_repeat_of using errcode = '22023';
  end if;
  insert into public.report_orders (id, user_id, block_codes, credits_reserved, idem_key, repeat_of, credits_held)
  values (p_id, p_user, p_block_codes, p_credits, coalesce('order:' || p_idem, p_id::text), p_repeat_of, p_repeat_of is null);
end $$;

-- Разрешённые переходы.
create or replace function public.report_transition_ok(f text, t text) returns boolean
language sql immutable as $$
  select (f, t) in (('new', 'building'), ('new', 'expired'),
                    ('building', 'review'), ('building', 'failed'), ('building', 'stop'), ('building', 'expired'),
                    ('building', 'new'), ('building', 'hold'),
                    ('hold', 'review'), ('hold', 'new'), ('hold', 'stop'), ('hold', 'expired'),
                    ('review', 'ready'), ('review', 'rejected'), ('review', 'expired'),
                    ('ready', 'opened'))
$$;

-- Один переход: сверка ожидаемого статуса, запись, строка журнала, кредиты — одной транзакцией.
-- p jsonb (необязательные поля): build_sha256, file_key, gate_summary, approval_ref, reviewer, error.
create or replace function public.report_order_step(p_order uuid, p_from text, p_to text, p_actor text, p jsonb default '{}'::jsonb)
returns text
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  o public.report_orders%rowtype;
  st public.report_review_settings%rowtype;
  prev public.report_orders%rowtype;
  auto_ok boolean := false;
  repeat_of uuid;
  h jsonb;
begin
  if p_actor is null or length(p_actor) = 0 or length(p_actor) > 80 then
    raise exception 'report_order_step: actor обязателен' using errcode = '22023';
  end if;
  select * into o from public.report_orders where id = p_order for update;
  if not found then
    raise exception 'report_order_step: заказа % нет', p_order using errcode = 'P0002';
  end if;
  if o.status = p_to then
    return 'noop';                                  -- повтор того же шага ничего не меняет
  end if;
  if o.status <> p_from then
    raise exception 'report_order_step: статус %, ожидался %', o.status, p_from using errcode = '40001';
  end if;
  if not public.report_transition_ok(p_from, p_to) then
    raise exception 'report_order_step: переход % → % запрещён', p_from, p_to using errcode = '22023';
  end if;

  if p_to = 'review' then
    if coalesce(p->>'build_sha256', '') !~ '^[0-9a-f]{64}$' or coalesce(p->>'file_key', '') = ''
       or jsonb_typeof(p->'gate_summary') is distinct from 'object' then
      raise exception 'report_order_step: review без build_sha256 / file_key / gate_summary' using errcode = '22023';
    end if;
    if (p->'gate_summary'->>'stop') is distinct from 'false' then
      raise exception 'report_order_step: review при stop≠false в gate_summary' using errcode = '22023';
    end if;
    if p ? 'inputs_sha256' and coalesce(p->>'inputs_sha256', '') !~ '^[0-9a-f]{64}$' then
      raise exception 'report_order_step: inputs_sha256 не sha256' using errcode = '22023';
    end if;
    -- заказ без резерва (бесплатный повтор): данные те же → та же справка; изменились → резерв сейчас, нет кредитов → stop
    if not o.credits_held then
      select * into prev from public.report_orders where id = o.repeat_of;
      if found and prev.status in ('ready', 'opened') and prev.postcheck_ok is not false
         and p->>'inputs_sha256' is not null and prev.inputs_sha256 = p->>'inputs_sha256' then
        repeat_of := prev.id;
      else
        h := public.credits_hold(o.user_id, 'block_brief', 'order', o.id::text, o.credits_reserved,
                                 'order-late:' || o.id::text, 'conveyor');
        if coalesce((h->>'ok')::boolean, false) then
          update public.report_orders set credits_held = true where id = p_order;
          p := p || jsonb_build_object('late_hold', o.credits_reserved);
        else
          update public.report_orders set status = 'stop', updated_at = now(), error = 'no_credits_after_update',
            inputs_sha256 = p->>'inputs_sha256', gate_summary = p->'gate_summary'
          where id = p_order;
          insert into public.report_order_events (order_id, from_status, to_status, actor, note)
          values (p_order, p_from, 'stop', p_actor, jsonb_build_object('error', 'no_credits_after_update', 'hold', h));
          return 'no_credits';
        end if;
      end if;
    end if;
    update public.report_orders set status = 'review', review_at = now(), updated_at = now(),
      build_sha256 = p->>'build_sha256', file_key = p->>'file_key', gate_summary = p->'gate_summary',
      inputs_sha256 = p->>'inputs_sha256'
    where id = p_order;
    select * into st from public.report_review_settings where id for update;
    -- повтор у оплаченного заказа (кандидат появился после резерва): та же справка, резерв назад
    if repeat_of is null and o.credits_held and p->>'inputs_sha256' is not null and st.repeat_free_days > 0 then
      select r.id into repeat_of from public.report_orders r
       where r.user_id = o.user_id and r.id <> o.id and r.status in ('ready', 'opened') and r.reused_from is null
         and r.inputs_sha256 = p->>'inputs_sha256'
         and r.ready_at > now() - make_interval(days => st.repeat_free_days)
         and r.postcheck_ok is not false
         and (select array_agg(x order by x) from unnest(r.block_codes) x)
           = (select array_agg(x order by x) from unnest(o.block_codes) x)
       order by r.ready_at desc limit 1;
    end if;
    -- автовыдача: ручная проверка выключена И ни одного гейта с ok≠true; иначе — ждёт человека
    auto_ok := repeat_of is null and not st.manual_review
      and jsonb_typeof(p->'gate_summary'->'gates') = 'array'
      and jsonb_array_length(p->'gate_summary'->'gates') > 0
      and not exists (select 1 from jsonb_array_elements(p->'gate_summary'->'gates') g
                       where (g->>'ok') is distinct from 'true');
  elsif p_to = 'hold' then
    if jsonb_typeof(p->'gate_summary') is distinct from 'object' then
      raise exception 'report_order_step: hold без gate_summary' using errcode = '22023';
    end if;
    update public.report_orders set status = 'hold', updated_at = now(), gate_summary = p->'gate_summary',
      error = coalesce(p->>'error', error), build_sha256 = coalesce(p->>'build_sha256', build_sha256),
      file_key = coalesce(p->>'file_key', file_key)
    where id = p_order;
  elsif p_to = 'ready' then
    if p_actor <> 'repeat' and (coalesce(p->>'approval_ref', '') = '' or (p_actor <> 'auto' and coalesce(p->>'reviewer', '') = '')) then
      raise exception 'report_order_step: ready без approval_ref / reviewer' using errcode = '22023';
    end if;
    if o.build_sha256 is null or o.file_key is null then
      raise exception 'report_order_step: ready без файла' using errcode = '22023';
    end if;
    select * into st from public.report_review_settings where id for update;
    if p_actor = 'repeat' then
      select * into prev from public.report_orders where id = (p->>'reused_from')::uuid;
      if not found or prev.user_id <> o.user_id or prev.status not in ('ready', 'opened')
         or prev.inputs_sha256 is distinct from o.inputs_sha256 then
        raise exception 'report_order_step: повтор без годной прежней справки' using errcode = '22023';
      end if;
      update public.report_orders set status = 'ready', ready_at = now(), updated_at = now(), reviewer = 'repeat',
        approval_ref = 'repeat: ' || prev.id::text || ' (' || coalesce(prev.approval_ref, '') || ')',
        reused_from = prev.id, file_key = prev.file_key, build_sha256 = prev.build_sha256
      where id = p_order;
      if o.credits_held then
        perform public.credits_release(p_order, 'repeat_free');   -- та же справка — бесплатно
      end if;
    elsif p_actor = 'auto' then
      if st.manual_review then
        raise exception 'report_order_step: автовыдача при включённой ручной проверке' using errcode = '22023';
      end if;
      if jsonb_typeof(o.gate_summary->'gates') is distinct from 'array' or jsonb_array_length(o.gate_summary->'gates') = 0
         or exists (select 1 from jsonb_array_elements(o.gate_summary->'gates') g where (g->>'ok') is distinct from 'true') then
        raise exception 'report_order_step: автовыдача при красном или пустом гейте' using errcode = '22023';
      end if;
      update public.report_orders set status = 'ready', ready_at = now(), updated_at = now(),
        approval_ref = p->>'approval_ref', reviewer = 'auto', sample_check = (random() < st.sample_rate)
      where id = p_order;
    else
      if (p->>'clean') is null or (p->>'clean') not in ('true', 'false') then
        raise exception 'report_order_step: ready человеком без clean=true|false' using errcode = '22023';
      end if;
      update public.report_orders set status = 'ready', ready_at = now(), updated_at = now(),
        approval_ref = p->>'approval_ref', reviewer = p->>'reviewer', review_clean = (p->>'clean')::boolean
      where id = p_order;
      update public.report_review_settings set
        clean_streak = case when (p->>'clean')::boolean then clean_streak + 1 else 0 end,
        updated_at = now(), updated_by = p_actor
      where id returning * into st;
      insert into public.report_review_settings_events (actor, what, manual_review, clean_streak, order_id)
      values (p_actor, case when (p->>'clean')::boolean then 'clean' else 'not_clean' end, st.manual_review, st.clean_streak, p_order);
    end if;
    if p_actor <> 'repeat' then
      if not o.credits_held then
        raise exception 'report_order_step: выдача без резерва' using errcode = '22023';
      end if;
      perform public.credits_capture(p_order);
    end if;
  elsif p_to = 'opened' then
    update public.report_orders set status = 'opened', opened_at = now(), updated_at = now() where id = p_order;
  elsif p_to = 'new' then                           -- возврат в очередь после сбоя забирателя (повтор)
    update public.report_orders set status = 'new', updated_at = now(), taken_at = null, taken_by = null,
      error = p->>'error'
    where id = p_order;
  else                                              -- failed | stop | rejected | expired: кредиты назад
    update public.report_orders set status = p_to, updated_at = now(),
      error = coalesce(p->>'error', error), reviewer = coalesce(p->>'reviewer', reviewer),
      gate_summary = coalesce(p->'gate_summary', gate_summary)
    where id = p_order;
    if p_to = 'rejected' then                       -- отказ человеком — справка не чистая, счётчик с нуля
      update public.report_review_settings set clean_streak = 0, updated_at = now(), updated_by = p_actor
      where id returning * into st;
      insert into public.report_review_settings_events (actor, what, manual_review, clean_streak, order_id)
      values (p_actor, 'rejected', st.manual_review, st.clean_streak, p_order);
    end if;
    if o.credits_held then
      perform public.credits_release(p_order, p_to);
    end if;
  end if;

  insert into public.report_order_events (order_id, from_status, to_status, actor, note)
  values (p_order, p_from, p_to, p_actor, nullif(p - 'gate_summary', '{}'::jsonb));
  if repeat_of is not null then
    perform public.report_order_step(p_order, 'review', 'ready', 'repeat', jsonb_build_object('reused_from', repeat_of));
    return 'repeat_ready';
  end if;
  if auto_ok then
    perform public.report_order_step(p_order, 'review', 'ready', 'auto',
      jsonb_build_object('approval_ref', 'auto: зелёные гейты, ручная проверка выключена (' || coalesce(st.decision_ref, '') || ')'));
    return 'auto_ready';
  end if;
  return 'ok';
end $$;

-- Взять один заказ в сборку. Два забирателя не возьмут один заказ (skip locked).
create or replace function public.report_order_take(p_worker text, p_max_attempts integer default null)
returns table (id uuid, block_codes text[], attempts integer)
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  o public.report_orders%rowtype;
  lim integer;
begin
  select coalesce(p_max_attempts, s.max_attempts) into lim from public.report_review_settings s where s.id;
  select * into o from public.report_orders r
   where r.status = 'new' and r.attempts < lim
   order by r.created_at
   for update skip locked
   limit 1;
  if not found then
    return;
  end if;
  update public.report_orders r set status = 'building', taken_at = now(), taken_by = p_worker,
    attempts = r.attempts + 1, updated_at = now()
  where r.id = o.id;
  insert into public.report_order_events (order_id, from_status, to_status, actor, note)
  values (o.id, 'new', 'building', p_worker, jsonb_build_object('attempt', o.attempts + 1));
  return query select o.id, o.block_codes, o.attempts + 1;
end $$;

-- Сроки: building дольше p_build (упал забиратель) → снова new, если попытки есть, иначе failed;
-- new/building/hold/review старше p_total → expired. Без аргументов — числа из report_review_settings. Возвращает число тронутых.
create or replace function public.report_order_expire(p_build interval default null, p_total interval default null,
                                                      p_max_attempts integer default null)
returns integer
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  r record;
  n integer := 0;
  s public.report_review_settings%rowtype;
begin
  select * into s from public.report_review_settings where id;
  p_build := coalesce(p_build, s.build_timeout);
  p_total := coalesce(p_total, s.order_ttl);
  p_max_attempts := coalesce(p_max_attempts, s.max_attempts);
  for r in select id, status, attempts, taken_at, created_at from public.report_orders
            where status in ('new', 'building', 'hold', 'review') order by created_at for update skip locked loop
    if r.created_at < now() - p_total then
      perform public.report_order_step(r.id, r.status, 'expired', 'system',
        jsonb_build_object('error', 'срок заказа ' || p_total::text));
      n := n + 1;
    elsif r.status = 'building' and r.taken_at < now() - p_build then
      if r.attempts < p_max_attempts then
        perform public.report_order_step(r.id, 'building', 'new', 'system',
          jsonb_build_object('error', 'сборка дольше ' || p_build::text));
      else
        perform public.report_order_step(r.id, 'building', 'failed', 'system',
          jsonb_build_object('error', 'сборка дольше ' || p_build::text || ', попыток ' || r.attempts));
      end if;
      n := n + 1;
    end if;
  end loop;
  return n;
end $$;

-- Флаг ручной проверки. Включить — всегда. Выключить — только при clean_streak ≥ clean_needed и с адресом решения (слово Ерлана).
create or replace function public.report_review_set(p_manual boolean, p_actor text, p_decision_ref text)
returns text
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  st public.report_review_settings%rowtype;
begin
  if coalesce(p_actor, '') = '' then
    raise exception 'report_review_set: actor обязателен' using errcode = '22023';
  end if;
  select * into st from public.report_review_settings where id for update;
  if st.manual_review = p_manual then
    return 'noop';
  end if;
  if not p_manual then
    if st.clean_streak < st.clean_needed then
      raise exception 'report_review_set: чистых подряд %, нужно %', st.clean_streak, st.clean_needed using errcode = '22023';
    end if;
    if coalesce(p_decision_ref, '') = '' then
      raise exception 'report_review_set: выключение без адреса решения' using errcode = '22023';
    end if;
  end if;
  update public.report_review_settings set manual_review = p_manual, updated_at = now(), updated_by = p_actor,
    decision_ref = coalesce(nullif(p_decision_ref, ''), decision_ref)
  where id returning * into st;
  insert into public.report_review_settings_events (actor, what, manual_review, clean_streak, decision_ref)
  values (p_actor, case when p_manual then 'manual_on' else 'manual_off' end, st.manual_review, st.clean_streak, p_decision_ref);
  return 'ok';
end $$;

-- Числа очереди (ЗАДАЧИ). null — оставить как есть. Каждое изменение — строка в журнале с адресом решения.
create or replace function public.report_settings_set(p_actor text, p_decision_ref text,
  p_order_ttl interval default null, p_build_timeout interval default null, p_max_attempts integer default null,
  p_sample_rate numeric default null, p_repeat_free_days integer default null)
returns text
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  st public.report_review_settings%rowtype;
begin
  if coalesce(p_actor, '') = '' or coalesce(p_decision_ref, '') = '' then
    raise exception 'report_settings_set: actor и адрес решения обязательны' using errcode = '22023';
  end if;
  update public.report_review_settings set
    order_ttl = coalesce(p_order_ttl, order_ttl), build_timeout = coalesce(p_build_timeout, build_timeout),
    max_attempts = coalesce(p_max_attempts, max_attempts), sample_rate = coalesce(p_sample_rate, sample_rate),
    repeat_free_days = coalesce(p_repeat_free_days, repeat_free_days),
    updated_at = now(), updated_by = p_actor
  where id returning * into st;
  insert into public.report_review_settings_events (actor, what, manual_review, clean_streak, decision_ref)
  values (p_actor, 'settings: ttl=' || st.order_ttl || ' build=' || st.build_timeout || ' attempts=' || st.max_attempts
          || ' sample=' || st.sample_rate || ' repeat_days=' || st.repeat_free_days,
          st.manual_review, st.clean_streak, p_decision_ref);
  return 'ok';
end $$;

-- Выборочная проверка автовыданной справки. «Не чисто» → ручная проверка включается обратно, счётчик с нуля.
create or replace function public.report_order_postcheck(p_order uuid, p_ok boolean, p_actor text, p_note text default null)
returns text
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  o public.report_orders%rowtype;
  st public.report_review_settings%rowtype;
begin
  if coalesce(p_actor, '') = '' or p_ok is null then
    raise exception 'report_order_postcheck: actor и итог обязательны' using errcode = '22023';
  end if;
  select * into o from public.report_orders where id = p_order for update;
  if not found or o.reviewer is distinct from 'auto' or o.status not in ('ready', 'opened') then
    raise exception 'report_order_postcheck: это не автовыданная справка' using errcode = '22023';
  end if;
  update public.report_orders set postcheck_ok = p_ok, updated_at = now() where id = p_order;
  insert into public.report_order_events (order_id, from_status, to_status, actor, note)
  values (p_order, o.status, o.status, p_actor, jsonb_build_object('postcheck_ok', p_ok, 'note', p_note));
  if not p_ok then
    update public.report_review_settings set manual_review = true, clean_streak = 0, updated_at = now(), updated_by = p_actor
    where id returning * into st;
    insert into public.report_review_settings_events (actor, what, manual_review, clean_streak, order_id)
    values (p_actor, 'postcheck_fail_manual_on', st.manual_review, st.clean_streak, p_order);
  end if;
  return 'ok';
end $$;

-- Отдача: владелец, статус ready/opened → строка в report_opens, первый раз ready → opened. Ссылку выдаёт маршрут сайта.
create or replace function public.report_order_open(p_order uuid, p_user uuid)
returns text
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  o public.report_orders%rowtype;
begin
  select * into o from public.report_orders where id = p_order for update;
  if not found or o.user_id <> p_user then
    return null;                                    -- чужой и несуществующий заказ неразличимы
  end if;
  if o.status not in ('ready', 'opened') then
    return null;
  end if;
  insert into public.report_opens (order_id, user_id) values (p_order, p_user);
  if o.status = 'ready' then
    perform public.report_order_step(p_order, 'ready', 'opened', 'user');
  end if;
  return o.file_key;
end $$;

-- Доступ: только сервер сайта (service_role). Забиратель ходит в узкие маршруты сайта /api/reports/worker/{take,step,upload-url}
-- со своим токеном (на сервере хеш); маршруты зовут функции ниже. Своей роли Postgres и JWT у забирателя нет (САЙТ 18.12).
alter table public.report_orders enable row level security;
alter table public.report_order_events enable row level security;
alter table public.report_opens enable row level security;
alter table public.report_review_settings enable row level security;
alter table public.report_review_settings_events enable row level security;
revoke all on public.report_orders, public.report_order_events, public.report_opens,
              public.report_review_settings, public.report_review_settings_events from public, anon, authenticated;
revoke all on sequence public.report_order_events_id_seq, public.report_opens_id_seq,
                       public.report_review_settings_events_id_seq from public, anon, authenticated;
-- У Supabase service_role по умолчанию получает ВСЕ права на новые таблицы — запись снимаем явно: статус только функциями.
revoke insert, update, delete, truncate on public.report_orders, public.report_order_events, public.report_opens,
              public.report_review_settings, public.report_review_settings_events from service_role;
grant select on public.report_orders, public.report_order_events, public.report_opens,
             public.report_review_settings, public.report_review_settings_events to service_role;

revoke all on function public.report_order_step(uuid, text, text, text, jsonb),
                       public.report_order_take(text, integer),
                       public.report_order_expire(interval, interval, integer),
                       public.report_order_open(uuid, uuid),
                       public.report_order_new(uuid, uuid, text[], integer, uuid, text),
                       public.report_repeat_candidate(uuid, text[]),
                       public.report_review_set(boolean, text, text),
                       public.report_settings_set(text, text, interval, interval, integer, numeric, integer),
                       public.report_order_postcheck(uuid, boolean, text, text) from public, anon, authenticated;
grant execute on function public.report_order_step(uuid, text, text, text, jsonb) to service_role;
grant execute on function public.report_order_take(text, integer) to service_role;
grant execute on function public.report_order_expire(interval, interval, integer) to service_role;
grant execute on function public.report_order_open(uuid, uuid) to service_role;
-- report_order_new — только владельцу (зовёт report_order_create САЙТА, SECURITY DEFINER): без резерва заказ не создать.
revoke all on function public.report_order_new(uuid, uuid, text[], integer, uuid, text) from service_role;
-- кандидат бесплатного повтора: зовёт report_order_create; service_role — показать в кабинете «повтор бесплатно» до заказа.
grant execute on function public.report_repeat_candidate(uuid, text[]) to service_role;
grant execute on function public.report_review_set(boolean, text, text) to service_role;
grant execute on function public.report_settings_set(text, text, interval, interval, integer, numeric, integer) to service_role;
grant execute on function public.report_order_postcheck(uuid, boolean, text, text) to service_role;
-- Служебные функции (триггеры, проверки формата) наружу не нужны.
revoke all on function public.report_append_only(), public.report_orders_no_delete(), public.report_orders_created_event()
  from public, anon, authenticated, service_role;

-- Хранилище готовых справок: приватный бакет, ссылки — короткие подписанные из маршрута сайта.
-- (Блок для Supabase; на голом Postgres схемы storage нет — тест пропускает.)
do $$ begin
  if exists (select 1 from pg_namespace where nspname = 'storage') then
    insert into storage.buckets (id, name, public, file_size_limit)
    values ('report-files', 'report-files', false, 52428800)
    on conflict (id) do nothing;
  end if;
end $$;
