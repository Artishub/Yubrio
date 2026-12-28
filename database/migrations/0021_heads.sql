-- Figures are ready-made heads now: two digits for the head, one for the skin, one for the background.
-- Everyone keeps the closest one to what they had: hair style or beard, skin and background color.
alter table public.profiles drop constraint profiles_figure_check;
update public.profiles set figure =
  case when figure ~ '1.$' then '14' else (array['10', '05', '01', '04', '00', '08', '13', '06'])[left(figure, 1)::int + 1] end
  || substr(figure, 3, 1)
  || translate(substr(figure, 5, 1), '0123456', '5013641')
where figure is not null;
alter table public.profiles add constraint profiles_figure_check check (figure ~ '^(0[0-9]|1[0-5])[0-4][0-6]$');
