-- CaneBook: 1 บัญชีผู้ใช้ = 1 กิจการ ทุกตารางแยกข้อมูลด้วย user_id + RLS

create table public.jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 120),
  owner text not null default '',
  mill text not null default '',
  rate numeric(10,2) not null default 0 check (rate >= 0),
  done boolean not null default false,
  created_at timestamptz not null default now(),
  unique (id, user_id)
);

create table public.people (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 120),
  role text not null default '',
  created_at timestamptz not null default now(),
  unique (id, user_id)
);

create table public.trucks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 60),
  kind text not null default 'รถ 10 ล้อ' check (kind in ('รถ 10 ล้อ', 'รถพ่วง')),
  created_at timestamptz not null default now(),
  unique (id, user_id)
);

-- type: in รายรับ | out รายจ่าย | adv เบิกล่วงหน้า | wage ค่าแรง | ret คืนเงินเบิก
-- adv/ret ไม่นับเป็นรายจ่าย ค่าแรงนับเต็มจำนวนที่ wage แล้วหักเงินเบิกด้วย deduct
create table public.entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  type text not null check (type in ('in', 'out', 'adv', 'wage', 'ret')),
  cat text,
  date date not null,
  amount numeric(12,2) not null check (amount > 0),
  job_id uuid,
  truck_id uuid,
  person_id uuid,
  note text not null default '',
  tons numeric(10,3) check (tons >= 0),
  rate numeric(10,2) check (rate >= 0),        -- บาท/ตัน (in) หรือ บาท/ลิตร (น้ำมัน)
  liters numeric(10,2) check (liters >= 0),
  odo numeric(10,1) check (odo >= 0),          -- เลขไมล์ กม.
  part text,                                   -- หมวดงานซ่อม
  parts numeric(12,2) check (parts >= 0),      -- ค่าอะไหล่
  labor numeric(12,2) check (labor >= 0),      -- ค่าแรงช่าง
  shop text,                                   -- ปั๊ม / อู่
  deduct numeric(12,2) not null default 0,
  created_at timestamptz not null default now(),
  -- FK คู่กับ user_id กันการอ้างถึงข้อมูลของผู้ใช้อื่น
  foreign key (job_id, user_id) references public.jobs (id, user_id),
  foreign key (truck_id, user_id) references public.trucks (id, user_id),
  foreign key (person_id, user_id) references public.people (id, user_id),
  constraint entry_person check (type not in ('adv', 'wage', 'ret') or person_id is not null),
  constraint entry_cat check (
    (type = 'in' and cat in ('ค่าตัด+ขน', 'ค่าขน', 'ค่าตัด', 'อื่น ๆ'))
    or (type = 'out' and cat in ('fuel', 'fix', 'food', 'lease', 'etc'))
    or (type in ('adv', 'wage', 'ret') and cat is null)),
  constraint entry_cat_present check (type not in ('in', 'out') or cat is not null),
  constraint entry_truck check (cat is null or cat not in ('fuel', 'fix') or truck_id is not null),
  constraint entry_deduct check (deduct >= 0 and deduct <= amount and (type = 'wage' or deduct = 0))
);

create index on public.jobs (user_id);
create index on public.people (user_id);
create index on public.trucks (user_id);
create index on public.entries (user_id, date desc);
create index on public.entries (job_id, user_id);
create index on public.entries (truck_id, user_id);
create index on public.entries (person_id, user_id);

do $$
declare t text;
begin
  foreach t in array array['jobs', 'people', 'trucks', 'entries'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy own_rows on public.%I for all to authenticated
      using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;
