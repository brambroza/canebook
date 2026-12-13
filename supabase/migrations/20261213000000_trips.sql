-- เที่ยว: ทีมตัด คนคีบ ค่าแรงต่อตัน และน้ำมันที่จดพร้อมเที่ยว

-- ค่าแรงต่อตันตั้งต้นของทีมตัด/คนคีบ (0 = ไม่ได้คิดต่อตัน)
alter table public.people add column rate numeric(10,2) not null default 0 check (rate >= 0);

alter table public.entries
  add constraint entries_id_user_key unique (id, user_id),
  add column cutter_id uuid,
  add column loader_id uuid,
  add column cut_rate numeric(10,2) check (cut_rate >= 0),   -- ค่าตัดต่อตัน ณ วันที่จด
  add column load_rate numeric(10,2) check (load_rate >= 0), -- ค่าคีบต่อตัน ณ วันที่จด
  add column trip_id uuid,                                   -- น้ำมันที่จดพร้อมเที่ยว
  add column settle boolean not null default false,          -- ค่าแรงที่จ่ายเคลียร์ค่าตัด/คีบค้าง
  add foreign key (cutter_id, user_id) references public.people (id, user_id),
  add foreign key (loader_id, user_id) references public.people (id, user_id),
  add foreign key (trip_id, user_id) references public.entries (id, user_id) on delete cascade,
  add constraint entry_crew check (
    type = 'in' or (cutter_id is null and loader_id is null and cut_rate is null and load_rate is null)),
  add constraint entry_crew_rate check ((cutter_id is null) = (cut_rate is null) and (loader_id is null) = (load_rate is null)),
  add constraint entry_trip check (trip_id is null or (type = 'out' and cat = 'fuel')),
  add constraint entry_settle check (not settle or type = 'wage');

create index on public.entries (cutter_id, user_id);
create index on public.entries (loader_id, user_id);
create unique index on public.entries (trip_id) where trip_id is not null;
