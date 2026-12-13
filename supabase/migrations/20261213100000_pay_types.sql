-- วิธีจ้าง (รายวัน / เหมาต่อตัน / เหมาต่อวัน) และการลงวันทำงาน

alter table public.people add column pay text not null default 'day' check (pay in ('day', 'ton', 'cday'));
update public.people set pay = 'ton' where rate > 0;

-- วันทำงาน: 1 แถวต่อ 1 คนต่อ 1 วัน ค่าแรง = days × rate (ค่าแรงต่อวัน ณ วันที่จด)
alter table public.entries add column days numeric(4,1) check (days > 0);

alter table public.entries
  drop constraint entries_type_check,
  add constraint entries_type_check check (type in ('in', 'out', 'adv', 'wage', 'ret', 'work')),
  drop constraint entry_person,
  add constraint entry_person check (type not in ('adv', 'wage', 'ret', 'work') or person_id is not null),
  drop constraint entry_cat,
  add constraint entry_cat check (
    (type = 'in' and cat in ('ค่าตัด+ขน', 'ค่าขน', 'ค่าตัด', 'อื่น ๆ'))
    or (type = 'out' and cat in ('fuel', 'fix', 'food', 'lease', 'etc'))
    or (type in ('adv', 'wage', 'ret', 'work') and cat is null)),
  add constraint entry_work check ((type = 'work') = (days is not null) and (type <> 'work' or rate is not null));
