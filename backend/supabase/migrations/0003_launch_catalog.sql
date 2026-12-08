-- Catálogo público de lançamento, independente do seed de desenvolvimento.
-- O upsert preserva UUIDs, relações, especialidades e desativações feitas pelo admin.
begin;

with catalog as (
  insert into dailycards.areas (slug, group_key, name_key, sort) values
  ('software', 'technology', 'area.software', 10),
  ('ia-aplicada', 'technology', 'area.applied_ai', 20),
  ('infraestrutura-redes', 'technology', 'area.infrastructure', 30),
  ('cloud-devops', 'technology', 'area.cloud_devops', 40),
  ('ciberseguranca', 'technology', 'area.cybersecurity', 50),
  ('marketing-digital', 'business', 'area.digital_marketing', 60),
  ('social-media', 'business', 'area.social_media', 70),
  ('produto', 'business', 'area.product', 80),
  ('rh', 'business', 'area.hr', 90),
  ('corretor-imoveis', 'business', 'area.real_estate', 100),
  ('design-ux-ui', 'design', 'area.ux_ui', 110),
  ('professores', 'education', 'area.teachers', 120),
  ('odontologia', 'health', 'area.dentistry', 130),
  ('direito', 'law', 'area.law', 140),
  ('arquitetura', 'architecture_engineering', 'area.architecture', 150),
  ('engenharia-civil', 'architecture_engineering', 'area.civil_engineering', 160),
  ('nutricao', 'health', 'area.nutrition', 170),
  ('fisioterapia', 'health', 'area.physiotherapy', 180),
  ('educacao-fisica', 'health', 'area.physical_education', 190)
  on conflict (slug) do update set
    group_key = excluded.group_key,
    name_key = excluded.name_key,
    sort = excluded.sort
  returning id, slug
)
insert into dailycards.area_countries (area_id, country, layer)
select id, 'BR', case when slug in (
  'direito', 'arquitetura', 'engenharia-civil',
  'nutricao', 'fisioterapia', 'educacao-fisica'
) then 'career' else 'full' end
from catalog
on conflict (area_id, country) do update set layer = excluded.layer;

commit;
